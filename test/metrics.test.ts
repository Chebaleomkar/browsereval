import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import { test } from "node:test";
import { drivers } from "../src/drivers/index.ts";
import { claudeCode } from "../src/harness/claude-code.ts";
import { startRelay } from "../src/harness/key-relay.ts";
import { openCode } from "../src/harness/opencode.ts";
import { childEnv } from "../src/harness/shared.ts";
import { computeMetrics, parseAnswer, parseClaim } from "../src/metrics.ts";
import { ROOT, RUNS } from "../src/paths.ts";
import { costFromTokens, median, mostAtOnce, wilson } from "../src/report.ts";
import { decideOutcome, infraReasonOf, outOfQuota } from "../src/run.ts";
import { shellViolation } from "../src/shell-policy.ts";
import { tasks } from "../src/tasks/index.ts";
import type { AgentEvent, Fault, LiveTask, ProxyEntry, RunRecord, ToolUse } from "../src/types.ts";

const cli = drivers["playwright-cli"]!, mcp = drivers["chrome-devtools-mcp"]!;
const planted: Fault = { method: "POST", path: /x/, status: 500, body: "", evidence: /status of 500|POST \/x 500/ };
const usage = (freshInput: number, cacheRead = 0) => ({ freshInput, cacheRead, cacheWrite: 0, output: 1 });
const model = (t: number, requestId: string, input: number): AgentEvent => ({ kind: "model", t, requestId, usage: usage(input) });
const toUse = (name: string, input: { command?: string } = {}): ToolUse =>
  name === "Bash" ? { kind: "shell", command: input.command! }
    : name.startsWith("mcp__") ? { kind: "mcp", server: name.split("__")[1]!, tool: name.split("__")[2]!, input } : { kind: "other", name, input };
const call = (t: number, callId: string, name: string, input = {}): AgentEvent => ({ kind: "tool_call", t, callId, use: toUse(name, input) });
const result = (t: number, callId: string, text = "ok", isError = false, denied = false): AgentEvent => ({ kind: "tool_result", t, callId, text, isError, denied });

test("counts every playwright-cli command in a chained shell call", () => {
  assert.deepEqual(cli.actions(toUse("Bash", { command: "playwright-cli open http://x && playwright-cli -s=a click e3; playwright-cli snapshot | head" })), ["open", "click", "snapshot"]);
  assert.deepEqual(cli.actions(toUse("Bash", { command: "cat .playwright-cli/page.yml" })), []);
  assert.deepEqual(cli.actions(toUse("Read")), []);
});

test("counts only the driver's own MCP tools", () => {
  assert.deepEqual(mcp.actions(toUse("mcp__chrome-devtools__click")), ["click"]);
  assert.deepEqual(mcp.actions(toUse("ToolSearch")), []);
});

test("counts usage once when one response is split across events", () => {
  const event = (content: unknown[]) => JSON.stringify({ type: "assistant", message: { id: "m1", content, usage: { input_tokens: 5, cache_read_input_tokens: 95, output_tokens: 1 } } });
  const events = claudeCode.parse([
    { t: 1, line: event([{ type: "text", text: "hi" }]) },
    { t: 2, line: event([{ type: "tool_use", id: "c1", name: "Bash", input: {} }]) },
    { t: 3, line: "not json" },
  ]);
  assert.equal(events.filter((e) => e.kind === "model").length, 1);
  assert.equal(events.filter((e) => e.kind === "tool_call").length, 1);
});

test("separates browser time from model time without double counting parallel calls", () => {
  const m = computeMetrics([
    model(10, "a", 100), call(10, "1", "mcp__chrome-devtools__click"), call(10, "2", "mcp__chrome-devtools__fill"),
    result(30, "1"), result(40, "2"),
  ], mcp, { startedAt: 0, endedAt: 100 }, null, null);
  assert.equal(m.toolMs, 30);
  assert.equal(m.modelMs, 70);
});

test("counts failures, retries and denied calls separately", () => {
  const m = computeMetrics([
    model(1, "a", 100), call(1, "0", "Skill"), result(2, "0"),
    model(3, "b", 250), call(3, "1", "Bash", { command: "playwright-cli click e1" }), result(4, "1", "### Error\nstale ref"),
    model(5, "c", 300), call(5, "2", "Bash", { command: "playwright-cli click e2" }), result(6, "2"),
    model(7, "d", 310), call(7, "3", "Bash", { command: "playwright-cli open x; rm y" }), result(8, "3", "BENCHMARK_DENIED", true, true),
  ], cli, { startedAt: 0, endedAt: 10 }, null, null);
  assert.deepEqual([m.browserActions, m.failedActions, m.retriedActions, m.deniedCalls], [2, 1, 1, 1]);
  assert.equal(m.tokensBeforeFirstAction, 250);
  assert.equal(m.peakContextTokens, 310);
});

test("a snapshot between a failure and the next try does not hide the retry", () => {
  const events = [
    call(1, "1", "mcp__chrome-devtools__click"), result(2, "1", "Error", true),
    call(3, "2", "mcp__chrome-devtools__take_snapshot"), result(4, "2"),
    call(5, "3", "mcp__chrome-devtools__click"), result(6, "3"), call(7, "4", "mcp__chrome-devtools__click"), result(8, "4"),
  ];
  const request = (status: number, path = "/save"): ProxyEntry => ({ t: 1, method: "POST", path, status, faulted: false, userAgent: "" });
  const m = computeMetrics(events, mcp, { startedAt: 0, endedAt: 9 }, [request(200), request(200), request(500), request(200, "/other"), request(200)], null);
  assert.equal(m.retriedActions, 1);
  assert.equal(m.retriedRequests, 1);
});

test("credits diagnosis only after the fault happened", () => {
  const fault: ProxyEntry = { t: 5, method: "POST", path: "/x", status: 500, faulted: true, userAgent: "" };
  const events = [model(1, "a", 1), call(1, "1", "mcp__chrome-devtools__list_network_requests"), result(2, "1"), call(6, "2", "mcp__chrome-devtools__take_snapshot"), result(7, "2")];
  assert.deepEqual(computeMetrics(events, mcp, { startedAt: 0, endedAt: 9 }, [fault], planted).fault, { fired: 1, shownByDriver: false, actionsAfter: 1, diagnosticActionsAfter: 0 });
  assert.equal(computeMetrics(events, mcp, { startedAt: 0, endedAt: 9 }, [], planted).fault!.fired, 0);
});

test("tells an error the driver showed from one the agent had to look up", () => {
  const fault: ProxyEntry = { t: 5, method: "POST", path: "/x", status: 500, faulted: true, userAgent: "" };
  const click = (text: string) => [call(4, "1", "mcp__chrome-devtools__click"), result(6, "1", text)];
  const lookup = [call(7, "2", "mcp__chrome-devtools__list_network_requests"), result(8, "2", "POST /x 500")];
  const shown = (events: AgentEvent[]) => computeMetrics(events, mcp, { startedAt: 0, endedAt: 9 }, [fault], planted).fault!.shownByDriver;
  assert.equal(shown([...click("Console errors: status of 500"), ...lookup]), true);
  assert.equal(shown([...click("Clicked"), ...lookup]), false);
});

test("the grader overrules the agent's claim", () => {
  const run = { timedOut: false, crashed: false, infra: false };
  assert.equal(decideOutcome({ ...run, claim: "done", pass: false }), "false_success");
  assert.equal(decideOutcome({ ...run, claim: "failed", pass: true }), "pass");
  assert.equal(decideOutcome({ ...run, claim: "blocked", pass: false }), "blocked");
  assert.equal(decideOutcome({ timedOut: true, crashed: true, claim: "none", pass: false, infra: false }), "timeout");
});

test("a provider failure is not blamed on the driver", () => {
  assert.equal(decideOutcome({ timedOut: false, crashed: true, claim: "none", pass: false, infra: true }), "infra_error");
  assert.equal(decideOutcome({ timedOut: false, crashed: false, claim: "done", pass: true, infra: true }), "infra_error", "waiting for a lost connection makes the time wrong");
});

test("the shell rule allows driver loops and text tools, and nothing else", () => {
  const ok = [
    `for p in a b; do playwright-cli goto "http://x/$p" >/dev/null; playwright-cli --raw eval "[...document.querySelectorAll('a')].map(e=>e.innerText)"; done`,
    "playwright-cli snapshot | grep -E 'a|b' | head -5 2>/dev/null", "X=$(playwright-cli snapshot); echo \"$X\" > out.txt",
    "playwright-cli run <<'EOF'\ncurl('x'); rm -rf /\nEOF",
    "playwright-cli run <<'EOF'\nconst a = await p.$(\"#x\"); const b = `v${a}`;\nEOF", "playwright-cli eval 'document.$(1)'",
    "# open; then (maybe) look\nplaywright-cli open x # it's a test; done\nplaywright-cli snapshot", "timeout 20 playwright-cli open x & wait",
    "p(){ playwright-cli \"$@\"; }; p open x; p snapshot | head", "echo x > a.json; playwright-cli open x; rm -f a.json b.yml",
  ];
  for (const command of ok) assert.equal(shellViolation(command, "playwright-cli"), null, command);
  const bad = ["curl http://x", "p(){ curl \"$@\"; }; p x", "rm -rf .", "rm ../a.json", "rm /c/a.json", "rm *", "rm \"$X\"", "rm a.json /d/b.json", "timeout 5 curl x", "echo a#b; curl x", "playwright-cli open x && rm -rf y", "echo $(curl x)", "echo hi > ../../x", "for i in 1; do node x.js; done", "playwright-cli a <<EOF\nx\nEOF\ncurl y", "echo \"`curl x`\"", "playwright-cli a <<EOF\n$(curl x)\nEOF"];
  for (const command of bad) assert.notEqual(shellViolation(command, "playwright-cli"), null, command);
});

test("reads the last status and answer, through Markdown", () => {
  assert.equal(parseClaim("STATUS: FAILED\nretrying\n**STATUS: DONE**"), "done");
  assert.equal(parseClaim("all good"), "none");
  assert.equal(parseAnswer("**ANSWER: boto3 1.2.3**\nSTATUS: DONE"), "boto3 1.2.3");
});

test("live answers accept formatting differences but not wrong values", () => {
  const pypi = tasks["pypi-newest-release"] as LiveTask, wiki = tasks["wikipedia-history"] as LiveTask;
  assert.ok(pypi.matches("Boto3 v1.2.3", ["boto3 1.2.3"]));
  assert.ok(!pypi.matches("boto3 1.2.30", ["boto3 1.2.3"]));
  assert.ok(wiki.matches("34,702 bytes", ["34702"]));
  assert.ok(!wiki.matches("", ["34702"]));
});

test("summary statistics", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([]), null);
  const [low, high] = wilson(5, 5);
  assert.ok(low > 0.5 && low < 0.6 && high === 1);
});

const savedFault: ProxyEntry = { t: 5, method: "POST", path: "/x", status: 500, faulted: true, userAgent: "" };
const faultOf = (driver: string, use: ToolUse, text: string) => computeMetrics(
  [{ kind: "tool_call", t: 6, callId: "1", use }, result(7, "1", text)], drivers[driver]!, { startedAt: 0, endedAt: 9 }, [savedFault], planted).fault!;

test("an error the agent's own script logged was looked up, not shown", () => {
  const script = faultOf("wdio-mcp", { kind: "mcp", server: "wdio-mcp", tool: "execute_script", input: { script: "return window.__log" } }, "POST /x 500");
  assert.deepEqual([script.shownByDriver, script.diagnosticActionsAfter], [false, 1]);
  const evaluated = faultOf("vibium", { kind: "shell", command: "vibium click @e1 && vibium eval 'JSON.stringify(window.__log)'" }, "POST /x 500");
  assert.deepEqual([evaluated.shownByDriver, evaluated.diagnosticActionsAfter], [false, 1]);
  const ordinary = faultOf("vibium", { kind: "shell", command: "vibium eval 'document.title'" }, "Issue 10");
  assert.equal(ordinary.diagnosticActionsAfter, 0);
});

test("a console command chained after a click gets the credit, not the click", () => {
  for (const driver of ["playwright-cli", "agent-browser"]) {
    const f = faultOf(driver, { kind: "shell", command: `${driver} click e5 && ${driver} console` }, "status of 500");
    assert.deepEqual([f.shownByDriver, f.diagnosticActionsAfter], [false, 1], driver);
    const during = computeMetrics([{ kind: "tool_call", t: 1, callId: "1", use: { kind: "shell", command: `${driver} click e5 && ${driver} console` } }, result(9, "1", "status of 500")],
      drivers[driver]!, { startedAt: 0, endedAt: 9 }, [savedFault], planted).fault!;
    assert.deepEqual([during.shownByDriver, during.diagnosticActionsAfter], [false, 1], `${driver}, fault during the call`);
  }
  assert.equal(faultOf("playwright-cli", { kind: "shell", command: "playwright-cli click e5" }, "status of 500").shownByDriver, true);
});

test("a run that timed out still has exact output tokens for each finished turn", () => {
  const stream = (event: unknown) => JSON.stringify({ type: "stream_event", event });
  const m = computeMetrics(claudeCode.parse([
    { t: 1, line: stream({ type: "message_start", message: { id: "m1" } }) },
    { t: 2, line: JSON.stringify({ type: "assistant", message: { id: "m1", content: [], usage: { input_tokens: 5, output_tokens: 1 } } }) },
    { t: 3, line: stream({ type: "message_delta", usage: { output_tokens: 106 } }) },
  ]), mcp, { startedAt: 0, endedAt: 9 }, null, null);
  assert.equal(m.usage.output, 106);
});

test("OpenCode call IDs that repeat between messages stay apart", () => {
  const tool = (messageID: string, output: string) => ({ t: 1, line: JSON.stringify({ type: "tool_use", part: { messageID, callID: "call_0", tool: "shell", state: { status: "completed", input: { command: "ls" }, output } } }) });
  const events = openCode.parse([tool("a", "one"), tool("b", "two")]);
  assert.equal(new Set(events.filter((e) => e.kind === "tool_call").map((e) => e.callId)).size, 2);
});

test("agents can't name the user's home folder or this repository", () => {
  const home = os.homedir(), unix = home.replace(/^([A-Z]):/i, (_, d) => `/${d.toLowerCase()}`).replaceAll("\\", "/");
  for (const place of [home, home.toUpperCase(), home.replaceAll("\\", "/"), home.replaceAll("\\", "\\\\"), unix, ROOT, "~/.ssh", "../../../oss/x", ROOT.replace(/^[a-z]:[\\/]/i, ""), "$HOME/x", "${USERPROFILE}/x"]) {
    assert.notEqual(shellViolation(`cat "${place}"`, "playwright-cli"), null, place);
  }
  assert.notEqual(shellViolation("ls ~", "playwright-cli"), null);
  for (const css of [`playwright-cli text "input[name=a] ~ *"`, `playwright-cli text "h2 ~ p"`, `playwright-cli eval "[...document.links]"`]) assert.equal(shellViolation(css, "playwright-cli"), null, css);
  assert.equal(shellViolation(`playwright-cli screenshot "${RUNS}/agent-1/workspace/a.png"`, "playwright-cli"), null);
});

test("agents get no variables they don't need", () => {
  process.env["BROWSEREVAL_TEST_API_KEY"] = "secret";
  const env = childEnv({ skills: [], mcpServers: {}, shellCommand: null, env: { DRIVER_VAR: "1" } });
  assert.ok(!("BROWSEREVAL_TEST_API_KEY" in env) && env["DRIVER_VAR"] === "1" && Object.keys(env).some((k) => /^path$/i.test(k)));
});

test("Kimi's curl reaches only its own daemon, never the user's on port 10086", () => {
  const own = "http://127.0.0.1:5000", rule = (command: string) => shellViolation(command, `curl ${own}`);
  for (const command of [`curl -s -X POST ${own}/command -d '{"action":"snapshot"}' | head -5`, `curl -s ${own}/status`, `curl -s ${own}/command -H 'Content-Type: application/json' --data-binary @body.json`]) assert.equal(rule(command), null, command);
  for (const command of ["curl http://127.0.0.1:10086/command -d x", `curl ${own}/command http://127.0.0.1:10086/command`, `curl ${own}/command --next http://127.0.0.1:10086/command`, `curl -x http://127.0.0.1:10086 ${own}/command`,
    `http_proxy=http://127.0.0.1:10086 curl ${own}/command`, `curl -K cfg ${own}/command`, `P=10086; curl http://127.0.0.1:$P/command`, "curl http://localhost:3300/api/v1/repos", `curl -L ${own}/command`]) assert.notEqual(rule(command), null, command);
  assert.notEqual(shellViolation(`curl ${own}/command`, "playwright-cli"), null, "other drivers still have no curl");
  const bypasses = (command: string) => computeMetrics([{ kind: "tool_call", t: 1, callId: "1", use: { kind: "shell", command } }, result(2, "1")], drivers["kimi-webbridge"]!, { startedAt: 0, endedAt: 3 }, null, null).bypassAttempts;
  assert.equal(bypasses(`curl -s ${own}/command -d '{"action":"click"}'`), 0);
  assert.equal(bypasses(`curl -s ${own}/command -d '{"action":"evaluate","args":{"code":"fetch(1)"}}'`), 1);
});

test("running out of quota stops a batch, even after ordinary retries", () => {
  const line = (event: unknown, t: number) => ({ t, line: JSON.stringify(event) });
  const events = claudeCode.parse([
    line({ type: "system", subtype: "api_retry", error_status: 429, error: "rate_limit" }, 1),
    line({ type: "rate_limit_event", rate_limit_info: { status: "rejected", rateLimitType: "five_hour" } }, 2),
  ]);
  assert.ok(outOfQuota(infraReasonOf(events)!));
  for (const text of ["You've hit your limit", "You've hit your session limit", "provider.free-limit Free usage limit reached.", "Credit balance is too low", "provider.quota Your Free week is used up"]) assert.ok(outOfQuota(text), text);
  for (const text of ["Server is temporarily limiting requests (not your usage limit)", "ENOTFOUND", "overloaded"]) assert.ok(!outOfQuota(text), text);
  assert.equal(infraReasonOf([model(1, "a", 1)]), undefined);
  assert.equal(infraReasonOf([]), "The model never answered");
});

test("overlapping runs are counted, and back-to-back runs are not", () => {
  const run = (second: number, seconds: number) => ({ startedAt: new Date(second * 1000).toISOString(), metrics: { wallMs: seconds * 1000 } }) as RunRecord;
  assert.equal(mostAtOnce([run(0, 10), run(10, 10)]), 1);
  assert.equal(mostAtOnce([run(0, 10), run(5, 10), run(9, 1)]), 3);
});

test("a missing cost is worked out from tokens at the prices Claude Code charges", () => {
  const usage = { freshInput: 26, cacheRead: 248864, cacheWrite: 26827, output: 1774 };
  assert.equal(costFromTokens("claude-sonnet-5-6", usage)!.toFixed(7), "0.1499864");
  assert.equal(costFromTokens("some-free-model", usage), null);
});

test("actions behind a shell function or variable are counted by name", () => {
  const names = (driver: string, command: string) => drivers[driver]!.actions({ kind: "shell", command });
  assert.deepEqual(names("agent-browser", 'S=t1; ab(){ agent-browser --session $S "$@"; }; ab click @e1 && ab fill @e2 "x"; ab snapshot -i | head'), ["click", "fill", "snapshot"]);
  assert.deepEqual(names("agent-browser", 'A="agent-browser --session t1"; $A open http://localhost && $A get url'), ["open", "get"]);
  assert.deepEqual(names("chrome-devtools-cli", 'uid(){ chrome-devtools take_snapshot 1 | grep "$1"; }; chrome-devtools click 1 $(uid Save)'), ["click", "take_snapshot"]);
  const curl = "curl -s http://127.0.0.1:5000/command -d ";
  assert.deepEqual(names("kimi-webbridge", 'c(){ ' + curl + '"{\\"action\\":\\"$1\\",\\"args\\":$2}"; echo; }\nc navigate \'{"url":"x"}\'; c network \'{"cmd":"list"}\''), ["navigate", "network"]);
  assert.deepEqual(names("kimi-webbridge", 'c(){ ' + curl + '"$1"; }\nc \'{"action":"snapshot","args":{}}\''), ["snapshot"]);
});

test("the relay adds the key, and only the provider sees it", async () => {
  const seen: (string | undefined)[] = [];
  const provider = createServer((req, res) => { seen.push(`${req.url} ${req.headers.authorization}`); res.end('{"ok":true}'); });
  await new Promise<void>((resolve) => provider.listen(0, "127.0.0.1", resolve));
  const relay = await startRelay({ baseUrl: `http://127.0.0.1:${(provider.address() as AddressInfo).port}/v1`, key: "secret" });
  const answer = await fetch(`${relay.url}/chat/completions`, { method: "POST", body: "{}", headers: { authorization: "Bearer added-by-the-relay" } });
  assert.equal(await answer.text(), '{"ok":true}');
  assert.deepEqual(seen, ["/v1/chat/completions Bearer secret"]);
  relay.stop();
  provider.closeAllConnections();
  provider.close();
});
