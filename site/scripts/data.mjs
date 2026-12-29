// Turns the published leaderboard into the two things the site loads: one summary file and the traces.
import fs from "node:fs";
import path from "node:path";

const from = path.resolve(import.meta.dirname, "../../leaderboard"), to = path.resolve(import.meta.dirname, "../public");
const { runs, drivers } = JSON.parse(fs.readFileSync(path.join(from, "results.json"), "utf8"));
const graded = runs.filter((r) => r.track !== "baseline");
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

fs.writeFileSync(path.join(to, "summary.json"), JSON.stringify({
  drivers: Object.fromEntries(Object.entries(drivers).map(([id, d]) => [id, { ...d, version: graded.find((r) => r.driver === id).driverVersion }])),
  races,
  idle: Object.fromEntries(Object.keys(drivers).map((id) => [id, runs.filter((r) => r.track === "baseline" && r.driver === id).map((r) => r.metrics.firstRequestTokens).sort((a, b) => a - b)[1]])),
  runs: graded.map(({ runId, task, track, trial, driver, outcome, metrics: m }) => ({
    id: runId, task, track, trial, driver, outcome, cost: m.costUsd, ms: m.wallMs, toolMs: m.toolMs, modelMs: m.modelMs, turns: m.turns,
    fresh: m.usage.freshInput, read: m.usage.cacheRead, write: m.usage.cacheWrite, output: m.usage.output, failed: m.failedActions, chars: m.resultCharsPerAction,
  })),
}));
fs.rmSync(path.join(to, "traces"), { recursive: true, force: true });
fs.mkdirSync(path.join(to, "traces"));
for (const run of graded) fs.copyFileSync(path.join(from, "traces", `${run.runId}.jsonl`), path.join(to, "traces", `${run.runId}.jsonl`));
fs.copyFileSync(path.join(from, "results.json"), path.join(to, "results.json"));
