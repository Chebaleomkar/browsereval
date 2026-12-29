import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PRIVATE_PLACES, TEXT_TOOLS } from "../shell-policy.ts";
import type { AgentEvent, Harness, ToolUse, Usage } from "../types.ts";
import { keyedProvider, startRelay } from "./key-relay.ts";
import { agentCommand, childEnv, copySkills, gitBash, parseLine, runAgent } from "./shared.ts";

const BUILTIN = new Set(["read", "edit", "write", "patch", "glob", "grep", "skill", "subagent", "question", "webfetch", "websearch", "todowrite", "execute"]);
const DENIED = /permission|not allowed|denied|cannot analyze command/i;

function toUse(name: string, input: Record<string, unknown>): ToolUse {
  if (name === "shell" || name === "bash") return { kind: "shell", command: String(input["command"] ?? "") };
  const mcp = BUILTIN.has(name) ? null : /^([^_]+)_(.+)$/.exec(name);
  return mcp ? { kind: "mcp", server: mcp[1]!, tool: mcp[2]!, input } : { kind: "other", name, input };
}

const toUsage = (t: any): Usage => ({
  freshInput: t?.input ?? 0, cacheRead: t?.cache?.read ?? 0, cacheWrite: t?.cache?.write ?? 0,
  output: (t?.output ?? 0) + (t?.reasoning ?? 0),
});

const rule = (action: string, resource: string, effect: "allow" | "deny") => ({ action, resource, effect });

export const openCode: Harness = {
  id: "opencode", fixedEffort: "model default",
  version: () => {
    const { command, prefix } = agentCommand("opencode");
    return spawnSync(command, [...prefix, "--version"], { encoding: "utf8" }).stdout.trim().split(" ").at(-1)!.replace(/^v/, "");
  },

  async launch({ prompt, model, workspace, stateDir, setup, timeoutMs }) {
    // Its rules match text, so they could not keep such a command to its one address.
    if (setup.shellCommand?.includes(" ")) throw new Error("This driver runs only with Claude Code, which can limit it to its own address");
    const provider = keyedProvider(), relay = provider && await startRelay(provider);
    const [providerId, ...modelId] = model.split("/");
    copySkills(setup, path.join(workspace, ".opencode", "skills"));
    const servers = Object.entries(setup.mcpServers);
    fs.writeFileSync(path.join(workspace, "opencode.json"), JSON.stringify({
      $schema: "https://opencode.ai/config.json", update: false, share: "disabled", snapshots: false,
      // The last matching rule wins.
      permissions: [
        rule("*", "*", "deny"), rule("read", "*", "allow"), rule("skill", "*", "allow"),
        ...(setup.shellCommand ? [setup.shellCommand, ...TEXT_TOOLS].map((name) => rule("shell", `${name} *`, "allow")) : []),
        ...PRIVATE_PLACES.flatMap((parts) => ["/", "\\", "\\\\"].map((sep) => rule("shell", `*${parts.join(sep)}*`, "deny"))),
        rule("shell", "*APPDATA*", "deny"), rule("shell", "*../..*", "deny"),
        ...servers.map(([name]) => rule(`${name}_*`, "*", "allow")),
      ],
      ...(relay && { provider: { [providerId!]: {
        npm: "@ai-sdk/openai-compatible", name: providerId, options: { baseURL: relay.url, apiKey: "added-by-the-relay" }, models: { [modelId.join("/")]: {} },
      } } }),
      // Without Code Mode each browser action is its own tool call, as in the other harness.
      mcp: { servers: Object.fromEntries(servers.map(([name, s]) => [name, {
        type: "local", command: [s.command, ...s.args], environment: s.env ?? {}, codemode: false,
      }])) },
    }, null, 2));

    // A private home keeps the user's own skills, instructions and accounts out. The free models need no account.
    const home = path.join(stateDir, "opencode-home");
    const temp = path.join(stateDir, "tmp");
    // Chrome refuses to be automated when the profile folders are missing.
    for (const dir of [temp, path.join(home, "AppData/Local"), path.join(home, "AppData/Roaming")]) fs.mkdirSync(dir, { recursive: true });
    // Added to the setup, because a driver's cleanup finds its background processes through the same folders.
    Object.assign(setup.env, {
      HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: path.join(home, ".config"), XDG_DATA_HOME: path.join(home, ".local/share"),
      XDG_CACHE_HOME: path.join(home, ".cache"), XDG_STATE_HOME: path.join(home, ".local/state"), SHELL: gitBash(),
      LOCALAPPDATA: path.join(home, "AppData/Local"), APPDATA: path.join(home, "AppData/Roaming"), TEMP: temp, TMP: temp, TMPDIR: temp,
    });
    const { command, prefix } = agentCommand("opencode");
    const result = await runAgent(command, [...prefix, "run", "--standalone", "--format", "json", "--model", model], {
      cwd: workspace, input: prompt, timeoutMs,
      env: childEnv(setup),
    }).finally(() => relay?.stop());
    return provider ? { ...result, stderr: relay!.summary() + result.stderr.replaceAll(provider.key, "[key]"), lines: result.lines.map((l) => ({ ...l, line: l.line.replaceAll(provider.key, "[key]") })) } : result;
  },

  parse(lines) {
    const events: AgentEvent[] = [];
    const startedAt = new Map<string, number>();
    const total: Usage = { freshInput: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
    let costUsd = 0, lastMessage = "", text = "", failed = false, finalAt = 0;
    for (const { t, line } of lines) {
      const event = parseLine(line);
      if (!event) continue;
      const { type, part, error } = event;
      finalAt = t;
      if (type === "step_start") startedAt.set(part.messageID, t);
      else if (type === "step_finish") {
        const usage = toUsage(part.tokens);
        // Reported after the step's tools have run, so dated back to when the request began.
        events.push({ kind: "model", t: startedAt.get(part.messageID) ?? t, requestId: part.messageID, usage });
        for (const key of Object.keys(total) as (keyof Usage)[]) total[key] += usage[key];
        costUsd += part.cost ?? 0;
        failed = false;
      } else if (type === "tool_use") {
        const { status, input, output, error: message, time } = part.state;
        const isError = status === "error", result = String((isError ? message : output) ?? "");
        events.push({ kind: "tool_call", t: time?.start ?? t, callId: `${part.messageID} ${part.callID}`, use: toUse(part.tool, input ?? {}) });
        events.push({ kind: "tool_result", t: time?.end ?? t, callId: `${part.messageID} ${part.callID}`, isError, denied: isError && DENIED.test(result), text: result });
      } else if (type === "text") {
        text = part.messageID === lastMessage ? `${text}\n${part.text}` : part.text;
        lastMessage = part.messageID;
      } else if (type === "error") {
        failed = true;
        const message = `${error?.type ?? ""} ${error?.message ?? ""}`.trim();
        // Outgrowing the context window is the driver's and model's doing. Other provider errors are not.
        if (/^provider\./.test(message) && !/context|too (large|long)/i.test(message)) events.push({ kind: "infra_error", t, message });
      }
    }
    if (startedAt.size) events.push({ kind: "final", t: finalAt, text, isError: failed, usage: total, costUsd });
    return events.sort((a, b) => a.t - b.t);
  },
};
