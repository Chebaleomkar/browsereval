import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { renderLeaderboard } from "../src/leaderboard.ts";
import { NARROW, placeLabels, WIDE } from "../src/leaderboard/chart.ts";
import { createRedactor, publish, scanFolder } from "../src/publish.ts";
import type { Identity } from "../src/publish.ts";
import { loadBatch, renderReport, summarize } from "../src/report.ts";
import type { Outcome, RunRecord } from "../src/types.ts";

const id: Identity = { user: "jordanq", home: "C:\\Users\\jordanq", host: "BENCH-PC77", temp: "C:\\Users\\jordanq\\AppData\\Local\\Temp", root: "E:\\work\\browsereval" };
const { text: redact, deep } = createRedactor(id);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "publish-test-"));
after(() => fs.rmSync(temp, { recursive: true, force: true }));

const UUID = "3fa768fc-53c4-4a03-b841-252ad038606f";
const JWT = `eyJhbGciOiJIUzI1NiJ9.${"eyJzdWIiOiIxMjM0In0"}.abc123def456`;
const PRIVATE: Record<string, string> = {
  "Windows home": String.raw`saved to C:\Users\jordanq\notes.txt`, "forward slashes": "C:/Users/jordanq/notes.txt", "Git Bash home": "/c/Users/jordanq/notes.txt",
  "escaped home": String.raw`{"cwd":"C:\\Users\\jordanq\\x"}`, "twice escaped home": String.raw`"C:\\\\Users\\\\jordanq\\\\x"`, "URL-encoded home": "file=C%3A%5CUsers%5Cjordanq%5Cx",
  "short name": String.raw`C:\Users\JORDAN~1\AppData\Local\Temp\x`, "project folder": String.raw`.claude\projects\C--Users-jordanq-AppData-Local-Temp-agent-v5Oohb-workspace\a.txt`,
  "another person's home": String.raw`C:\Users\Sam Lee\file`, "Mac home": "/Users/samlee/file", "Linux home": "cat /home/samlee/file",
  "workspace": String.raw`C:\Users\jordanq\AppData\Local\Temp\agent-v5Oohb\workspace\page.yml`, "repository": "E:/work/browsereval/node_modules/x",
  "user name": "Hello JordanQ!", "host name": "ran on bench-pc77.", "email": "write to jordan.q+x@example.org", "encoded email": "?u=jordan%40example.org", "lookalike email": "a@acme.example.evil.com",
  "session id": `session ${UUID}`, "named session": '"session_id":"abcdef"', "message id": "msg_011CiViv4F6jMEJKJETLGeMy", "request id": "req_011CiViv4F6jMEJKJETLGeMy", "tool id": "toolu_01RSEF2bC9u7EWm1BZzpMAxs",
  "organisation": '\\"organizationUuid\\":\\"abc-def\\"', "account": "accountName=Jordan", "credential expiry": '"expiresAt": 1798547400', "rate limit": '"resetsAt":1798547400', "memory path": '"memory_paths":"x"',
  "Anthropic key": "sk-ant-api03-abcdefghij0123456789", "GitHub token": `ghp_${"a1".repeat(18)}`, "AWS key": "AKIAABCDEFGHIJKLMNOP", "JWT": JWT, "bearer": "Bearer abcdefghijklmnop1234", "cookie": "Cookie: a=b; c=d", "access token": "access_token=zzz",
  "private key": "-----BEGIN PRIVATE KEY-----\nMIIabc\n-----END PRIVATE KEY-----",
};

/** Words from the samples that must be gone afterwards. */
const LEAKS = /jordan|bench-pc|sam ?lee|v5Oohb|E:\/work|@example|%40example|evil|3fa768fc|011Ci|01RSEF|abcdef|abc-def|1798547400|AKIA|eyJ|a=b|zzz|MIIabc|a1a1|:"x"/i;

test("every kind of private text is removed and stays removed", () => {
  for (const [kind, sample] of Object.entries(PRIVATE)) {
    const clean = redact(sample);
    assert.doesNotMatch(clean, LEAKS, `${kind}: ${clean}`);
    assert.equal(redact(clean), clean, `${kind} changes when redacted twice`);
  }
  assert.deepEqual(deep({ user_id: 42, Cookie: "a", nested: [{ path: id.home }] }), { user_id: "[removed]", Cookie: "[removed]", nested: [{ path: "[home]" }] });
});

test("public test data and ordinary page text are kept", () => {
  for (const kept of ["maya@acme.example.", "fill e2 maya-Pw-4821", "@playwright/cli@0.1.27", "commit ec296d3cf0c16b9895fb914c9b48ddd0f2bcc29e", "mcp__chrome-devtools__take_snapshot",
    "http://localhost:3300/users/dana", "Cookie notice reappears", "triage-issue-playwright-cli-1-bba698", "issues/milestone?issue_ids=10"]) assert.equal(redact(kept), kept);
  assert.equal(redact(PRIVATE["workspace"]!), "[workspace]\\page.yml");
});

test("the scan throws for every kind, in every file type, without repeating the value", () => {
  const dir = path.join(temp, "scan");
  const scan = (name: string, content: string) => {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, name), content);
    scanFolder(dir, id);
  };
  const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
  for (const [kind, sample] of Object.entries(PRIVATE)) {
    for (const [name, content] of [["a.md", sample], ["a.jsonl", JSON.stringify({ text: sample })], ["a.html", `<pre>${escape(sample)}</pre>`]] as const) {
      assert.throws(() => scan(name, content), (e: Error) => /Refusing to publish/.test(e.message) && e.message.includes(name) && !LEAKS.test(e.message), `${kind} in ${name}`);
      assert.doesNotThrow(() => scan(name, name === "a.jsonl" ? JSON.stringify({ text: redact(sample) }) : name === "a.html" ? escape(redact(sample)) : redact(sample)), `clean ${kind} in ${name}`);
    }
  }
  assert.throws(() => scan("jordanq.md", "fine"));
  assert.throws(() => scan("a.json", '{"jordanq":{"a":1}}'));
});

const START = Date.parse("2026-01-01T00:00:00Z");
function record(over: Partial<RunRecord> & { task: string; driver: string; outcome?: Outcome }): RunRecord {
  const trial = over.trial ?? 1, model = over.model ?? "model-a";
  return {
    runId: `${over.task}-${over.driver}-${trial}-${model}`, startedAt: new Date(START).toISOString(), track: "controlled", pairedWith: null, trial, driverVersion: "1.0.0", harness: "claude-code", harnessVersion: "2", model,
    effort: "medium", os: "win32", browser: "Chrome/1", outcome: "pass", claim: "done", grade: { pass: true, checks: { saved: true } }, answer: "",
    metrics: { wallMs: 9000, toolMs: 1, modelMs: 1, turns: 3, usage: { freshInput: 10, cacheRead: 80, cacheWrite: 10, output: 5 }, costUsd: 0.1, firstRequestTokens: 1, tokensBeforeFirstAction: 1, peakContextTokens: 1, browserActions: 1, failedActions: 0, retriedActions: 0, retriedRequests: 0, resultCharsPerAction: 1, deniedCalls: 0, bypassAttempts: 0, fault: null },
    ...over,
  };
}

function writeBatch(name: string, resultText: string) {
  const dir = path.join(temp, name);
  const run = record({ task: "triage-quiet-fault", driver: "playwright-cli" });
  run.metrics.fault = { fired: 0, shownByDriver: false, diagnosticActionsAfter: 0, actionsAfter: 0 };
  const line = (t: number, event: unknown) => JSON.stringify({ t: START + t, line: JSON.stringify(event) });
  const stream = [
    line(0, { type: "system", subtype: "init", cwd: id.temp, session_id: UUID, memory_paths: { auto: id.home } }),
    line(1, { type: "rate_limit_event", rate_limit_info: { resetsAt: 1798547400 } }),
    line(1000, { type: "assistant", session_id: UUID, message: { id: "msg_011CiViv4F6jMEJKJETLGeMy", usage: { input_tokens: 10, cache_read_input_tokens: 90 }, content: [{ type: "tool_use", id: "toolu_01RSEF2bC9u7EWm1BZzpMAxs", name: "Bash", input: { command: "playwright-cli click e1" } }] } }),
    line(3000, { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "toolu_01RSEF2bC9u7EWm1BZzpMAxs", content: resultText }] } }),
    line(4000, { type: "result", subtype: "success", result: "Saved.\nSTATUS: DONE", total_cost_usd: 0.1, usage: { input_tokens: 10, cache_read_input_tokens: 90 }, session_id: UUID }),
  ];
  fs.mkdirSync(path.join(dir, run.runId), { recursive: true });
  fs.writeFileSync(path.join(dir, "runs.jsonl"), JSON.stringify({ ...run, account_email: "x@example.org" }) + "\n");
  fs.writeFileSync(path.join(dir, "infra-errors.jsonl"), JSON.stringify({ ...run, runId: "infra-1", outcome: "infra_error" }) + "\n");
  fs.writeFileSync(path.join(dir, run.runId, "transcript.jsonl"), stream.join("\n"));
  fs.writeFileSync(path.join(dir, run.runId, "requests.jsonl"), JSON.stringify({ t: START + 2000, method: "POST", path: "/save", status: 500, faulted: true, userAgent: "" }));
  return { dir, runId: run.runId };
}

test("publish writes a clean folder with readable traces", () => {
  const { dir, runId } = writeBatch("batch", `${Object.values(PRIVATE).join("\n")}\n<script>alert(1)</script>`);
  const out = path.join(temp, "out");
  publish([dir, dir], out, id);
  publish([dir], out, id); // Publishing again replaces the earlier output.
  assert.deepEqual(fs.readdirSync(out).sort(), ["index.html", "leaderboard.html", "leaderboard.md", "results.json", "traces"]);
  const all = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => fs.readFileSync(path.join(e.parentPath, e.name), "utf8")).join("\n");
  assert.doesNotMatch(all, /jordanq|011Ci|01RSEF|3fa768fc|rate_limit_event|account_email/i);

  const results = JSON.parse(fs.readFileSync(path.join(out, "results.json"), "utf8"));
  assert.equal(results.runs.length, 1);
  assert.equal(results.infraErrorsExcluded, 1);
  assert.equal(results.runs[0].metrics.fault.fired, 1, "metrics are recomputed");
  const steps = fs.readFileSync(path.join(out, "traces", `${runId}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(steps.map((s) => [s.type, s.atMs]), [["model_turn", 1000], ["tool_call", 1000], ["server_request", 2000], ["tool_result", 3000], ["final", 4000], ["grade", 4000]]);
  const html = fs.readFileSync(path.join(out, "traces", `${runId}.html`), "utf8");
  assert.match(html, /Planted fault/);
  assert.ok(html.includes("&lt;script&gt;alert(1)") && !html.includes("<script>alert(1)"));
});

test("publish deletes its output when the scan fails, and never touches a folder it did not make", () => {
  // The page itself contains the word "driver", which no redaction of run data can remove.
  const { dir } = writeBatch("leaky", "ok"), out = path.join(temp, "leaky-out");
  assert.throws(() => publish([dir], out, { ...id, user: "driver" }), /Refusing to publish/);
  assert.deepEqual(fs.readdirSync(out), []);
  const mine = path.join(temp, "mine");
  fs.mkdirSync(mine);
  fs.writeFileSync(path.join(mine, "keep.txt"), "keep");
  assert.throws(() => publish([dir], mine, id), /not empty/);
  assert.deepEqual(fs.readdirSync(mine), ["keep.txt"]);
});

const many = (driver: string, task: string, passes: number, total: number, over: Partial<RunRecord> = {}) =>
  Array.from({ length: total }, (_, i) => record({ driver, task, trial: i + 1, outcome: i < passes ? "pass" : "fail", ...over }));

test("models are never pooled, and drivers are compared only on shared tasks", () => {
  const records = [...many("a", "one", 5, 5), ...many("b", "one", 0, 5), ...many("a", "two", 0, 5), ...many("a", "one", 0, 5, { model: "model-b" })];
  const infra = [record({ driver: "b", task: "two", outcome: "infra_error" })];
  const [first, second] = summarize(records, infra);
  const t = first!.tracks[0]!;
  assert.equal(second!.model, "model-b");
  assert.deepEqual(t.comparedTasks, ["one"]);
  assert.deepEqual(t.rows.map((r) => [r.driver, r.passes, r.runs]), [["a", 5, 5], ["b", 0, 5]]);
  assert.match(t.coverage[0]!, /^two is left out .* from b\.$/);
  assert.deepEqual(first!.infraErrors, { b: 1 });
  assert.match(renderReport(records, infra), /excluded: 1 \(b 1\)/);
});

test("a winner is named only when no other range overlaps", () => {
  const track = (records: RunRecord[]) => summarize(records, [])[0]!.tracks[0]!;
  const clear = track([...many("a", "one", 20, 20), ...many("b", "one", 2, 20)]);
  assert.deepEqual(clear.leaders.map((r) => r.driver), ["a"]);
  const tie = track([...many("a", "one", 20, 20), ...many("b", "one", 18, 20), ...many("c", "one", 1, 20)]);
  assert.deepEqual(tie.leaders.map((r) => r.driver), ["a", "b"]);
  assert.match(tie.verdict, /^2 of 3 drivers tie/);
  assert.equal(track([...many("a", "one", 0, 5), ...many("b", "one", 0, 5)]).verdict, "No driver passed a run.");
  assert.match(track([...many("a", "one", 5, 5), ...many("b", "two", 5, 5)]).verdict, /cannot be compared/);
});

test("the page handles missing prices, no passes and hostile text", () => {
  const drivers = Object.fromEntries(["a", "b"].map((d) => [d, { package: d, interface: "cli" as const, homepage: "https://example.com", note: "<img src=x>" }]));
  const free = many("a", "one", 3, 3).map((r) => ({ ...r, metrics: { ...r.metrics, costUsd: null } }));
  const html = renderLeaderboard({ records: [...free, ...many("b", "one", 0, 3)], infraErrors: [], drivers, titles: { one: "<b>One</b>" } });
  assert.match(html, /Success rate against tokens.*?3 of 6 runs ended without a price/s);
  assert.match(html, /because nothing passed: b \(0\/3 passed\)/);
  assert.match(html, /Provisional/);
  assert.doesNotMatch(html, /<img|<b>One|NaN|undefined/);
  assert.doesNotMatch(html, /(?:src|@import|url\()\s*=?\s*["']?https?:/);
});

test("the chart compares time only when success rates are close", () => {
  const page = (passes: number) => renderLeaderboard({ records: [...many("a", "one", 5, 5), ...many("b", "one", passes, 5)], infraErrors: [], titles: {},
    drivers: Object.fromEntries(["a", "b"].map((d) => [d, { package: d, interface: "cli" as const, homepage: "https://example.com" }])) });
  assert.match(page(5), /Median time against cost/);
  assert.match(page(3), /Success rate against cost/);
});

test("chart labels never overlap, even when dots pile up", () => {
  const names = ["playwright-cli", "playwright-mcp", "chrome-devtools-mcp", "agent-browser", "browser-use", "dev-browser", "selenium-mcp", "puppeteer-mcp", "wdio-mcp", "vibium"];
  for (const { width, height, font } of [WIDE, NARROW]) {
    const points = names.map((text, i) => ({ text, x: 60 + (i % 3) * 5, y: 40 + (i % 2) * 6 }));
    const labels = placeLabels(points, { x: 50, y: 2, w: width - 60, h: height - 60 }, font);
    labels.forEach((a, i) => labels.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)));
  }
});

test("a saved run that lost its connection is excluded when it is loaded", () => {
  const { dir, runId } = writeBatch("outage", "ok");
  assert.equal(loadBatch(dir).runs.length, 1);
  fs.appendFileSync(path.join(dir, runId, "transcript.jsonl"), "\n" + JSON.stringify({ t: START + 5000, line: JSON.stringify({ type: "system", subtype: "api_retry", error: "unknown" }) }));
  const { runs, infraErrors } = loadBatch(dir);
  assert.deepEqual([runs.length, infraErrors.map((r) => r.runId)], [0, ["infra-1", runId]]);
});

test("a key whose prefix comes before sk_ is removed", () => {
  const { text } = createRedactor({ user: "someone", home: "/home/someone", host: "machine", temp: "/tmp", root: "/repo" });
  assert.ok(!text("key dl_sk_abc123def456ghi789jkl").includes("abc123"));
});
