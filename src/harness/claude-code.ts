import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { json } from "node:stream/consumers";
import path from "node:path";
import type { AgentEvent, Harness, ToolUse, Usage } from "../types.ts";
import { shellViolation } from "../shell-policy.ts";
import { childEnv, copySkills, parseLine, runAgent } from "./shared.ts";

const DENIED = /BENCHMARK_DENIED|permission to use|requires approval|has been denied|was denied/i;
const INFRA = /API Error|usage limit|rate limit|overloaded|Unable to connect|certificate|ECONN|authentication/i;

function toUse(name: string, input: Record<string, unknown>): ToolUse {
  if (name === "Bash") return { kind: "shell", command: String(input["command"] ?? "") };
  if (name === "ReadMcpResourceTool") return { kind: "mcp", server: String(input["server"]), tool: `resource ${input["uri"]}`, input };
  const mcp = /^mcp__(.+?)__(.+)$/.exec(name);
  return mcp ? { kind: "mcp", server: mcp[1]!, tool: mcp[2]!, input } : { kind: "other", name, input };
}

const toUsage = (u: any): Usage => ({
  freshInput: u?.input_tokens ?? 0, cacheRead: u?.cache_read_input_tokens ?? 0,
  cacheWrite: u?.cache_creation_input_tokens ?? 0, output: u?.output_tokens ?? 0,
});

const contentText = (content: unknown): string =>
  typeof content === "string" ? content
    : Array.isArray(content) ? content.map((part) => part.text ?? `[${part.type}]`).join("\n") : "";

/** Answers Claude Code's permission hook from this process. Starting a script per command would slow every CLI driver. */
async function startPolicyServer(driverCommand: string) {
  const server = http.createServer(async (req, res) => {
    const { tool_input } = (await json(req)) as { tool_input: { command: string } };
    const bad = shellViolation(tool_input.command, driverCommand);
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse", permissionDecision: bad ? "deny" : "allow",
        permissionDecisionReason: bad ? `BENCHMARK_DENIED: "${bad}" is not allowed. Use ${driverCommand} and text tools such as grep, head and sed.` : "",
      },
    }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, stop: () => { server.closeAllConnections(); server.close(); } };
}

export const claudeCode: Harness = {
  id: "claude-code",
  version: () => spawnSync("claude", ["--version"], { encoding: "utf8" }).stdout.trim().split(" ")[0]!,

  async launch({ prompt, model, effort, workspace, setup, timeoutMs, budgetUsd }) {
    copySkills(setup, path.join(workspace, ".claude", "skills"));
    fs.writeFileSync(path.join(workspace, "mcp.json"), JSON.stringify({ mcpServers: setup.mcpServers }));
    // A normal install has the resource tools. Some servers offer the console or page tree only as a resource.
    const resources = Object.keys(setup.mcpServers).length ? ["ListMcpResourcesTool", "ReadMcpResourceTool"] : [];
    const tools = ["Read", "Skill", "ToolSearch", ...resources, ...(setup.shellCommand ? ["Bash"] : [])];
    const allowed = ["Read(./**)", "Skill", "ToolSearch", ...resources,
      ...Object.keys(setup.mcpServers).map((name) => `mcp__${name}`)];
    const policy = setup.shellCommand ? await startPolicyServer(setup.shellCommand) : null;
    const settings = policy ? { hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "http", url: policy.url, timeout: 10 }] }] } } : {};
    const args = [
      "-p", "--model", model, "--effort", effort,
      "--setting-sources", "project", "--settings", JSON.stringify(settings), "--strict-mcp-config", "--mcp-config", "mcp.json", "--no-chrome",
      "--tools", tools.join(","), "--allowedTools", allowed.join(","),
      "--permission-mode", "dontAsk", "--no-session-persistence", "--exclude-dynamic-system-prompt-sections",
      "--max-budget-usd", String(budgetUsd), "--output-format", "stream-json", "--verbose", "--include-partial-messages",
    ];

    return runAgent("claude", args, {
      cwd: workspace, input: prompt, timeoutMs,
      env: childEnv(setup, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1", DISABLE_AUTOUPDATER: "1" }),
    }).then((r) => ({ ...r, lines: r.lines.filter(({ line }) => !line.includes('"type":"stream_event"') || /"type":"message_(start|delta)"/.test(line)) }))
      .finally(() => policy?.stop());
  },

  parse(lines) {
    const events: AgentEvent[] = [];
    const seen = new Map<string, Usage>();
    let current = "";
    for (const { t, line } of lines) {
      const event = parseLine(line);
      if (!event) continue;
      if (event.type === "assistant") {
        // One API response arrives as several events that repeat the same usage.
        if (!seen.has(event.message.id)) {
          const usage = toUsage(event.message.usage);
          seen.set(event.message.id, usage);
          events.push({ kind: "model", t, requestId: event.message.id, usage });
        }
        for (const part of event.message.content) {
          if (part.type === "tool_use") events.push({ kind: "tool_call", t, callId: part.id, use: toUse(part.name, part.input) });
        }
      } else if (event.type === "user" && Array.isArray(event.message?.content)) {
        for (const part of event.message.content) {
          if (part.type === "tool_result") {
            const text = contentText(part.content), isError = part.is_error === true;
            events.push({ kind: "tool_result", t, callId: part.tool_use_id, isError, denied: isError && DENIED.test(text), text });
          }
        }
      } else if (event.type === "stream_event") {
        // Assistant events carry the output count from when the response began. Only this one has the final count.
        if (event.event.type === "message_start") current = event.event.message.id;
        const usage = seen.get(current);
        if (event.event.type === "message_delta" && usage) usage.output = event.event.usage.output_tokens;
      } else if (event.type === "system" && event.subtype === "api_retry") {
        events.push({ kind: "infra_error", t, message: `Model request failed and was sent again: ${event.error_status ?? ""} ${event.error}` });
      } else if (event.type === "rate_limit_event" && event.rate_limit_info?.status === "rejected") {
        events.push({ kind: "infra_error", t, message: `Claude usage limit reached (${event.rate_limit_info.rateLimitType})` });
      } else if (event.type === "result") {
        if (event.api_error_status || INFRA.test(event.is_error ? event.result ?? "" : "")) {
          events.push({ kind: "infra_error", t, message: `${event.api_error_status ?? ""} ${event.result ?? ""}`.trim() });
        }
        events.push({
          kind: "final", t, text: event.result ?? "", isError: event.is_error === true || event.subtype !== "success",
          usage: toUsage(event.usage), costUsd: event.total_cost_usd ?? null,
        });
      }
    }
    return events;
  },
};
