// Turns the published leaderboard into the two things the site loads: one summary file and the traces.
import fs from "node:fs";
import path from "node:path";
import { failureAt, frames } from "../src/replay.ts";

const from = path.resolve(import.meta.dirname, "../../leaderboard"), to = path.resolve(import.meta.dirname, "../public");
const { runs, drivers } = JSON.parse(fs.readFileSync(path.join(from, "results.json"), "utf8"));
// Other harnesses use another model and fewer runs, so they never mix with these charts.
const graded = runs.filter((r) => r.harness === "claude-code" && r.track !== "baseline");
const steps = (id) => fs.readFileSync(path.join(from, "traces", `${id}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l));

/** The stretches of a run when a browser tool was working. The model was working the rest of the time. */
function browserTime(id) {
  const spans = [];
  for (const s of steps(id)) {
    if (s.type !== "tool_result" || !s.durationMs) continue;
    const start = s.atMs - s.durationMs, last = spans.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], s.atMs);
    else spans.push([start, s.atMs]);
  }
  return spans.filter(([a, b]) => b - a >= 50);
}

const races = {};
for (const run of graded) ((races[run.task] ??= {})[run.driver] ??= []).push(run);
for (const byDriver of Object.values(races)) for (const [driver, group] of Object.entries(byDriver)) {
  const middle = group.sort((a, b) => a.metrics.wallMs - b.metrics.wallMs)[group.length >> 1];
  byDriver[driver] = { id: middle.runId, ms: middle.metrics.wallMs, pass: middle.outcome === "pass", browser: browserTime(middle.runId) };
}

const REASONS = [
  [/strict mode|resolved to \d+ elements/i, "Matched more than one element"],
  [/no element|not found|(does|did) not match|no longer exists|unable to locate|not interactable|visible check|not visible|waiting for (element|selector)|no element found|no longer on the page|does not exist on/i, "Element not found or not usable"],
  [/tim(ed|e) ?out|did not finish|exceeded/i, "Timed out"],
  [/unknown key|does not support|invalid selector/i, "Input the driver doesn't accept"],
  [/script|traceback|syntaxerror|evaluat/i, "Script error"],
];
const short = (text) => text.replace(/\s+/g, " ").trim().slice(0, 220);
const failures = {}, refused = {};
for (const run of graded.filter((r) => r.track === "controlled")) {
  let failed = 0;
  for (const f of frames(steps(run.runId))) {
    if (f.type !== "result" || f.status === "ok" || f.tool === "Read") continue;
    if (f.status === "denied") { refused[run.driver] = (refused[run.driver] ?? 0) + 1; continue; }
    if (f.status === "error") failed++;
    // Judge the driver's own message, not the page text around it.
    const message = f.text.slice(Math.max(0, failureAt(f.input, f.text))).slice(0, 400);
    const kind = f.status === "missing" ? "No answer before the time limit" : REASONS.find(([test]) => test.test(message))?.[1] ?? "Other error";
    const list = (failures[run.driver] ??= []), seen = list.find((x) => x.kind === kind);
    if (seen) seen.count++;
    else list.push({ kind, count: 1, example: short(message) || "Nothing came back.", run: run.runId });
  }
  if (failed !== run.metrics.failedActions) throw new Error(`${run.runId}: found ${failed} failed calls, but results.json says ${run.metrics.failedActions}`);
}
for (const list of Object.values(failures)) list.sort((a, b) => b.count - a.count);

// The walkthrough quotes four drivers' middle runs of one job. Every excerpt is cut from the trace, never written by hand.
const around = (text, word, before, length) => { const at = Math.max(0, text.lastIndexOf("\n", Math.max(0, text.indexOf(word) - before))); const lines = text.slice(at, at + length).replace(/^\n+/, "").trimEnd().split("\n"), indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.search(/\S/))); return lines.map((l) => l.slice(indent)).join("\n"); };
const stories = ["playwright-mcp", "chrome-devtools-mcp", "vibium", "browser-use"].map((driver) => {
  const id = races["triage-issue"][driver].id, all = steps(id), play = frames(all), need = (value, what) => { if (!value) throw new Error(`${id}: no ${what}`); return value; };
  const input = (call) => { const s = all.find((x) => x.type === "tool_call" && x.call === call); return typeof s.input === "string" ? s.input : `${s.tool} ${JSON.stringify(s.input, null, 2)}`; };
  const result = (call) => play.find((f) => f.type === "result" && f.call === call);
  const open = need(play.find((f) => f.type === "act" && f.act.kind === "navigate"), "first page"), opened = result(open.call);
  const read = need(play.find((f) => f.type === "result" && f.status === "ok" && f.text.includes("10% voucher")), "issue page");
  const act = need(play.find((f) => f.type === "act" && f.at >= read.at && f.act.kind !== "read" && (f.page.els[f.page.hit]?.name.includes("priority/high") || /pick\("Labels"|click[^]*priority\/high/.test(input(f.call)))), "label click");
  // browser-use printed five pages in one answer, so only the part for this issue is counted.
  const parts = read.text.split(/^===== /m), one = parts.length > 1 ? parts.find((p) => p.includes("10% voucher")).replace(/^\d+\s*/, "") : read.text, answer = result(act.call).text;
  const grade = all.find((s) => s.type === "grade"), run = graded.find((r) => r.runId === id);
  return {
    driver, run: id,
    open: { text: input(open.call).slice(0, 420), reply: opened.text.trim().slice(0, 700), ms: opened.ms, note: `${all.filter((s) => s.type === "server_request" && s.atMs <= opened.at).length} requests reached the server` },
    read: { text: around(one, "10% voucher", 60, 900), ms: read.ms, note: `${one.length.toLocaleString("en-US")} characters for this page${parts.length > 1 ? `. The call read ${parts.length} pages` : ""}` },
    act: { text: around(input(act.call), input(act.call).includes('pick("Labels"') ? 'pick("Labels"' : "priority/high", 260, 520), reply: around(answer, answer.includes("priority/high") ? "priority/high" : answer.slice(0, 20), 120, 420), ms: result(act.call).ms, note: act.page.hit >= 0 ? `Target: ${act.page.els[act.page.hit].role} "${act.page.els[act.page.hit].name}"` : "Target found by a script" },
    check: { text: Object.entries(grade.checks).map(([name, good]) => `${good ? "pass" : "fail"}  ${name}`).join("\n"), ms: null, note: `Finished in ${Math.round(run.metrics.wallMs / 1000)} s and ${run.metrics.turns} model turns` },
  };
});

fs.writeFileSync(path.join(to, "summary.json"), JSON.stringify({
  failures, refused, stories,
  drivers: Object.fromEntries(Object.entries(drivers).map(([id, d]) => [id, { ...d, version: graded.find((r) => r.driver === id).driverVersion }])),
  races,
  idle: Object.fromEntries(Object.keys(drivers).map((id) => [id, runs.filter((r) => r.track === "baseline" && r.driver === id).map((r) => r.metrics.firstRequestTokens).sort((a, b) => a - b)[1]])),
  runs: graded.map(({ runId, task, track, trial, driver, outcome, metrics: m }) => ({
    id: runId, task, track, trial, driver, outcome, cost: m.costUsd, ms: m.wallMs, toolMs: m.toolMs, modelMs: m.modelMs, turns: m.turns,
    fresh: m.usage.freshInput, read: m.usage.cacheRead, write: m.usage.cacheWrite, output: m.usage.output, failed: m.failedActions, faults: m.fault?.fired ?? null, chars: m.resultCharsPerAction,
  })),
}));
fs.rmSync(path.join(to, "traces"), { recursive: true, force: true });
fs.mkdirSync(path.join(to, "traces"));
for (const run of graded) fs.copyFileSync(path.join(from, "traces", `${run.runId}.jsonl`), path.join(to, "traces", `${run.runId}.jsonl`));
fs.copyFileSync(path.join(from, "results.json"), path.join(to, "results.json"));
