import fs from "node:fs";
import path from "node:path";
import { drivers } from "./drivers/index.ts";
import { computeMetrics, inputTokens } from "./metrics.ts";
import { harnesses } from "./run.ts";
import { tasks } from "./tasks/index.ts";
import type { AgentEvent, ProxyEntry, RunRecord, Usage } from "./types.ts";

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** 95% Wilson interval, which stays sensible at the small sample sizes used here. */
export function wilson(passes: number, n: number): [number, number] {
  const z = 1.96, p = passes / n, d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d, half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

const groupBy = <T>(items: T[], key: (item: T) => string) => {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
};
const unique = <T>(items: T[]) => [...new Set(items)];
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const present = (values: (number | null)[]) => values.filter((v) => v !== null);
const listed = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

export const PROVISIONAL_BELOW = 5;
export type Track = "controlled" | "live";
export type Cell = { task: string; runs: RunRecord[] };
export type DriverRow = {
  driver: string; version: string; browsers: string[]; runs: number; passes: number; range: [number, number];
  /** Null when nothing passed or the harness gave no cost. */
  costPerSuccess: number | null; tokensPerSuccess: number | null;
  medianSeconds: number; medianTurns: number; cachedInput: number; uncachedInput: number;
  failedActions: number; retriedActions: number; falseSuccesses: number; blocked: number;
  /** Planted faults that fired without the driver showing them, and how many of those runs still passed. */
  quietFaults: { recovered: number; reached: number };
  records: RunRecord[];
};
export type TrackSummary = {
  track: Track; tasks: string[];
  /** Tasks every driver has completed runs for. Only these are pooled. */
  comparedTasks: string[];
  rows: DriverRow[]; cells: { driver: string; version: string; cells: Cell[] }[];
  /** Drivers whose range overlaps the range of the highest success rate. */
  leaders: DriverRow[];
  /** Tokens when any run has no price, as with free models. */
  unit: "cost" | "tokens"; smallestCell: number; coverage: string[]; verdict: string;
};
export type SetupSummary = {
  harness: string; model: string; effort: string; harnessVersions: string[]; systems: string[];
  records: RunRecord[]; tracks: TrackSummary[]; infraErrors: Record<string, number>;
};

export const driverName = (r: { driver: string; version: string }, all: { driver: string; version: string }[]) =>
  all.some((o) => o.driver === r.driver && o.version !== r.version) ? `${r.driver} ${r.version}` : r.driver;
const driverKey = (r: RunRecord) => `${r.driver} ${r.driverVersion}`;
const setupKey = (r: RunRecord) => [r.harness, r.model, r.effort].join("|");

function summarizeDriver(runs: RunRecord[]): DriverRow {
  const passes = runs.filter((r) => r.outcome === "pass").length;
  const perSuccess = (pick: (r: RunRecord) => number) => (passes ? runs.reduce((sum, r) => sum + pick(r), 0) / passes : null);
  const quiet = runs.filter((r) => r.metrics.fault && r.metrics.fault.fired > 0);
  return {
    driver: runs[0]!.driver, version: runs[0]!.driverVersion, browsers: unique(runs.map((r) => r.browser).filter((b) => !!b)) as string[],
    runs: runs.length, passes, range: wilson(passes, runs.length),
    costPerSuccess: runs.some((r) => r.metrics.costUsd === null) ? null : perSuccess((r) => r.metrics.costUsd!),
    tokensPerSuccess: perSuccess((r) => inputTokens(r.metrics.usage) + r.metrics.usage.output),
    medianSeconds: median(runs.map((r) => r.metrics.wallMs / 1000))!, medianTurns: median(runs.map((r) => r.metrics.turns))!,
    cachedInput: mean(runs.map((r) => r.metrics.usage.cacheRead)), uncachedInput: mean(runs.map((r) => r.metrics.usage.freshInput + r.metrics.usage.cacheWrite)),
    failedActions: mean(runs.map((r) => r.metrics.failedActions)), retriedActions: mean(runs.map((r) => r.metrics.retriedActions)),
    falseSuccesses: runs.filter((r) => r.outcome === "false_success").length, blocked: runs.filter((r) => r.outcome === "blocked").length,
    quietFaults: { recovered: quiet.filter((r) => r.outcome === "pass").length, reached: quiet.length },
    records: runs,
  };
}

function verdict(rows: DriverRow[], leaders: DriverRow[], provisional: boolean): string {
  if (!rows.length) return "No task has completed runs from every driver, so these drivers cannot be compared yet.";
  const name = (r: DriverRow) => driverName(r, rows);
  const score = (r: DriverRow) => `${r.passes} of ${r.runs} runs`;
  if (rows.length === 1) return `Only ${name(rows[0]!)} was tested. It passed ${score(rows[0]!)}.`;
  if (!rows.some((r) => r.passes)) return "No driver passed a run.";
  const early = provisional ? " so far" : "";
  if (leaders.length === 1) return `${name(leaders[0]!)} has the highest success rate${early}: it passed ${score(leaders[0]!)}, and no other driver's 95% range overlaps its range.`;
  if (leaders.length === rows.length) return `Success rates don't separate these ${rows.length} drivers${early}.`;
  return `${leaders.length} of ${rows.length} drivers tie for the highest success rate${early}: ${listed(leaders.map(name))}.`;
}

function summarizeTrack(track: Track, runs: RunRecord[]): TrackSummary {
  const tasks = unique(runs.map((r) => r.task));
  const byDriver = [...groupBy(runs, driverKey).values()];
  const cells = byDriver.map((g) => ({
    driver: g[0]!.driver, version: g[0]!.driverVersion,
    cells: tasks.map((task) => ({ task, runs: g.filter((r) => r.task === task).sort((a, b) => a.trial - b.trial) })),
  }));
  const comparedTasks = tasks.filter((_, i) => cells.every((c) => c.cells[i]!.runs.length));
  const rows = (comparedTasks.length ? byDriver : []).map((g) => summarizeDriver(g.filter((r) => comparedTasks.includes(r.task))))
    .sort((a, b) => b.passes / b.runs - a.passes / a.runs || (a.costPerSuccess ?? 0) - (b.costPerSuccess ?? 0) || (a.tokensPerSuccess ?? 0) - (b.tokensPerSuccess ?? 0) || a.driver.localeCompare(b.driver));
  // Equal rates can come from different run counts. The narrowest range is the strictest one to compare with.
  const top = rows.filter((r) => r.passes / r.runs === rows[0]!.passes / rows[0]!.runs).sort((a, b) => b.range[0] - a.range[0])[0];
  const leaders = top ? rows.filter((r) => r.range[1] >= top.range[0]) : [];
  const counts = cells.flatMap((c) => c.cells.map((cell) => cell.runs.length)).filter((n) => n > 0);
  const smallestCell = Math.min(...counts);

  const coverage = tasks.filter((t) => !comparedTasks.includes(t)).map((task) => {
    const missing = cells.filter((c) => !c.cells.find((cell) => cell.task === task)!.runs.length).map((c) => driverName(c, cells));
    return `${task} is left out of the comparison because it has no completed runs from ${listed(missing)}.`;
  });
  const compared = cells.flatMap((c) => c.cells.filter((cell) => comparedTasks.includes(cell.task)).map((cell) => cell.runs.length));
  if (new Set(compared).size > 1) coverage.push(`Drivers have between ${Math.min(...compared)} and ${Math.max(...compared)} runs per task, so tasks do not count equally for every driver.`);

  return {
    track, tasks, comparedTasks, rows, cells, leaders, smallestCell, coverage,
    unit: rows.every((r) => r.records.every((x) => x.metrics.costUsd !== null && x.metrics.costUsd > 0)) ? "cost" : "tokens",
    verdict: verdict(rows, leaders, smallestCell < PROVISIONAL_BELOW),
  };
}

/** One entry per harness, model and effort. Nothing is ever pooled across entries. */
export function summarize(records: RunRecord[], infraErrors: RunRecord[]): SetupSummary[] {
  return [...groupBy(records, setupKey).values()].map((runs) => {
    const { harness, model, effort } = runs[0]!;
    const infra = groupBy(infraErrors.filter((r) => setupKey(r) === setupKey(runs[0]!)), (r) => r.driver);
    return {
      harness, model, effort, records: runs,
      harnessVersions: unique(runs.map((r) => r.harnessVersion)), systems: unique(runs.map((r) => r.os)),
      infraErrors: Object.fromEntries([...infra].map(([driver, g]) => [driver, g.length])),
      tracks: (["controlled", "live"] as const).filter((t) => runs.some((r) => r.track === t)).map((t) => summarizeTrack(t, runs.filter((r) => r.track === t))),
    };
  });
}

export type FaultRow = { task: string; driver: string; version: string; runs: number; reached: number; recovered: number; falseSuccesses: number; shown: number; checked: number; retried: number; extraSeconds: number | null; extraInput: number | null };
export function faultRows(setup: SetupSummary): FaultRow[] {
  return [...groupBy(setup.records.filter((r) => r.metrics.fault), (r) => `${r.task}|${driverKey(r)}`).values()].map((g) => {
    const { task, driver, driverVersion: version, pairedWith } = g[0]!;
    const clean = setup.records.filter((r) => r.task === pairedWith && r.driver === driver && r.driverVersion === version);
    const reached = g.filter((r) => r.metrics.fault!.fired > 0), count = (test: (r: RunRecord) => boolean) => reached.filter(test).length;
    const extra = (pick: (r: RunRecord) => number) => {
      const a = median(reached.map(pick)), b = median(clean.map(pick));
      return a === null || b === null ? null : a - b;
    };
    return {
      task, driver, version, runs: g.length, reached: reached.length, recovered: count((r) => r.outcome === "pass"),
      falseSuccesses: count((r) => r.outcome === "false_success"), shown: count((r) => r.metrics.fault!.shownByDriver),
      checked: count((r) => r.metrics.fault!.diagnosticActionsAfter > 0), retried: count((r) => r.metrics.retriedRequests! > 0),
      extraSeconds: extra((r) => r.metrics.wallMs / 1000), extraInput: extra((r) => inputTokens(r.metrics.usage)),
    };
  });
}

const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => "---"), ...rows].map((r) => `| ${r.map((c) => c.replaceAll("|", "\\|")).join(" | ")} |`).join("\n");
export const num = (v: number | null, digits = 0) => (v === null ? "n/a" : v.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits }));
export const usd = (v: number | null) => (v === null ? "n/a" : `$${v.toFixed(3)}`);
export const percentRange = ([low, high]: [number, number]) => `${Math.round(low * 100)}–${Math.round(high * 100)}%`;
const med = (runs: RunRecord[], pick: (r: RunRecord) => number | null) => num(median(present(runs.map(pick))));
const avg = (runs: RunRecord[], pick: (r: RunRecord) => number | null) => {
  const values = present(runs.map(pick));
  return num(values.length ? mean(values) : null, 1);
};

export const infraNote = (setup: SetupSummary) => {
  const counts = Object.entries(setup.infraErrors), total = counts.reduce((sum, [, n]) => sum + n, 0);
  return `Infrastructure errors excluded: ${total}${total ? ` (${counts.map(([driver, n]) => `${driver} ${n}`).join(", ")})` : ""}.`;
};
/** The most runs that were ever going at the same moment. */
export function mostAtOnce(runs: RunRecord[]): number {
  const edges = runs.flatMap((r) => { const start = Date.parse(r.startedAt); return [[start, 1], [start + r.metrics.wallMs, -1]] as const; })
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let now = 0, most = 0;
  for (const [, change] of edges) most = Math.max(most, now += change);
  return most;
}
export const setupWarnings = (setup: SetupSummary) => [
  ...(setup.harnessVersions.length > 1 ? [`These runs mix ${setup.harness} versions ${listed(setup.harnessVersions)}, so differences between drivers may come from that.`] : []),
  ...(new Set(setup.records.map((r) => r.code)).size > 1 ? ["These runs were made by more than one version of the benchmark code, so differences between drivers may come from that."] : []),
  ...(setup.systems.length > 1 ? [`These runs mix operating systems (${listed(setup.systems)}), so differences between drivers may come from that.`] : []),
  ...(setup.records.some((r) => r.metrics.costFromTokens) ? [`${setup.records.filter((r) => r.metrics.costFromTokens).length} of ${setup.records.length} runs were stopped before the agent gave a cost, so theirs was worked out from their tokens at the same prices.`] : []),
  ...(setup.records.some((r) => r.minutes) ? [`These runs had up to ${Math.max(...setup.records.map((r) => r.minutes ?? 0))} minutes instead of the task's own limit, because the model provider was often slow. Don't compare their times.`] : []),
  ...(mostAtOnce(setup.records) > 1 ? [`Up to ${mostAtOnce(setup.records)} runs shared this computer at the same time, so read small differences in time with care. Cost and tokens are affected much less.`] : []),
];
export const provisionalNote = (t: TrackSummary) => (t.smallestCell < PROVISIONAL_BELOW
  ? `Provisional: the smallest group has ${t.smallestCell} run${t.smallestCell === 1 ? "" : "s"} per task and driver. Fewer than ${PROVISIONAL_BELOW} is too few to rank drivers.` : null);

const defaultLink = (runId: string) => `./${runId}/transcript.jsonl`;

export function renderReport(records: RunRecord[], infraErrors: RunRecord[] = [], link: (runId: string) => string = defaultLink): string {
  const out: string[] = ["# BrowseEval report", "", `Infrastructure errors excluded in total: ${infraErrors.length}. A model provider or network failure says nothing about the driver.`, ""];
  for (const setup of summarize(records, infraErrors)) {
    out.push(`## ${setup.harness} with ${setup.model}`, "",
      `Setup: ${setup.harness} ${setup.harnessVersions.join(", ")}, effort ${setup.effort}, ${setup.systems.join(", ")}.`, "", infraNote(setup), "");
    for (const warning of setupWarnings(setup)) out.push(`**${warning}**`, "");
    for (const t of setup.tracks) out.push(...trackSection(t));
    out.push(...faultSection(setup), ...baselineSection(setup), ...runSection(setup, link));
  }
  out.push("Values are medians unless they are counts or marked as a mean. Input tokens add up every model request, including tokens read from cache. " +
    "Cost is what the harness reports at list price. A possible bypass is a tool call that looks like it fetched data directly; check its transcript.", "");
  return out.join("\n");
}

function trackSection(t: TrackSummary): string[] {
  const out = [`### ${t.track === "controlled" ? "Controlled apps" : "Live websites"}`, "", t.verdict, ""];
  const provisional = provisionalNote(t);
  if (provisional) out.push(`**${provisional}**`, "");
  for (const note of t.coverage) out.push(`**${note}**`, "");
  if (!t.rows.length) return out;
  const name = (r: DriverRow) => `${r.driver} ${r.version}`;
  const share = (r: DriverRow, pick: (u: RunRecord["metrics"]["usage"]) => number) => num(mean(r.records.map((x) => pick(x.metrics.usage))));
  out.push(`Tasks compared: ${t.comparedTasks.join(", ")}.`, "",
    table(["Driver", "Success (95% range)", "False success", "Blocked", "Cost per success", "Tokens per success", "Time (s)", "Input tokens", "Output tokens", "Turns"],
      t.rows.map((r) => [name(r), `${r.passes}/${r.runs} (${percentRange(r.range)})`, String(r.falseSuccesses), String(r.blocked),
        usd(r.costPerSuccess), num(r.tokensPerSuccess), num(r.medianSeconds), med(r.records, (x) => inputTokens(x.metrics.usage)),
        med(r.records, (x) => x.metrics.usage.output), num(r.medianTurns)])), "",
    "Why:", "",
    table(["Driver", "Context before first action", "Peak context", "Browser actions", "Characters returned per action", "Failed actions (mean)", "Retried actions (mean, approx.)", "Retried requests (mean)", "Browser time (s)", "Model time (s)"],
      t.rows.map((r) => [name(r), med(r.records, (x) => x.metrics.tokensBeforeFirstAction), med(r.records, (x) => x.metrics.peakContextTokens),
        med(r.records, (x) => x.metrics.browserActions), med(r.records, (x) => x.metrics.resultCharsPerAction), num(r.failedActions, 1),
        num(r.retriedActions, 1), avg(r.records, (x) => x.metrics.retriedRequests), med(r.records, (x) => x.metrics.toolMs / 1000), med(r.records, (x) => x.metrics.modelMs / 1000)])), "",
    "Where the tokens go, mean per run. Cache writes cost the most and cache reads the least, so fewer tokens does not always mean a lower cost.", "",
    table(["Driver", "Written to cache", "Read from cache", "Not cached", "Output", "Cost"],
      t.rows.map((r) => [name(r), share(r, (u) => u.cacheWrite), share(r, (u) => u.cacheRead), share(r, (u) => u.freshInput), share(r, (u) => u.output),
        usd(r.records.some((x) => x.metrics.costUsd === null) ? null : mean(r.records.map((x) => x.metrics.costUsd!)))])), "");
  return out;
}

function faultSection(setup: SetupSummary): string[] {
  const rows = faultRows(setup);
  if (!rows.length) return [];
  return ["### Recovering from a planted fault", "",
    table(["Task", "Driver", "Fault reached", "Recovered", "False success", "Driver showed the reason", "Agent checked console or network", "Retried the failed request", "Extra time (s)", "Extra input tokens"],
      rows.map((r) => [r.task, `${r.driver} ${r.version}`, `${r.reached}/${r.runs}`, `${r.recovered}/${r.reached}`, String(r.falseSuccesses),
        `${r.shown}/${r.reached}`, `${r.checked}/${r.reached}`, `${r.retried}/${r.reached}`, num(r.extraSeconds), num(r.extraInput)])), ""];
}

function baselineSection(setup: SetupSummary): string[] {
  const baseline = setup.records.filter((r) => r.track === "baseline");
  if (!baseline.length) return [];
  return ["### Overhead of doing nothing", "", table(["Driver", "Input tokens"],
    [...groupBy(baseline, driverKey)].map(([driver, g]) => [driver, med(g, (r) => r.metrics.firstRequestTokens)])), ""];
}

function runSection(setup: SetupSummary, link: (runId: string) => string): string[] {
  return ["### Every run", "", table(["Run", "Outcome", "Failed checks", "Time (s)", "Input tokens", "Cost", "Denied calls", "Possible bypasses"],
    setup.records.map((r) => [`[${r.runId}](${link(r.runId)})`, r.outcome,
      Object.entries(r.grade?.checks ?? {}).filter(([, ok]) => !ok).map(([k]) => k).join(", ") || "none",
      num(r.metrics.wallMs / 1000), num(inputTokens(r.metrics.usage)), usd(r.metrics.costUsd), String(r.metrics.deniedCalls), String(r.metrics.bypassAttempts)])), ""];
}

const readLines = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

export type LoadedRun = { record: RunRecord; events: AgentEvent[]; requests: ProxyEntry[] };

/** US dollars per million tokens, as charged in Claude Code's own cost figures for this benchmark (one-hour cache writes). */
const PRICES: Record<string, Record<keyof Usage, number>> = {
  "claude-sonnet-5-6": { freshInput: 2, cacheRead: 0.1, cacheWrite: 4, output: 10 },
};
export function costFromTokens(model: string, usage: Usage): number | null {
  const price = PRICES[model];
  return price ? (Object.keys(price) as (keyof Usage)[]).reduce((sum, k) => sum + (usage[k] * price[k]) / 1e6, 0) : null;
}

function plantedFault(id: string) {
  const task = tasks[id];
  return (task?.track === "controlled" && task.fault) || null;
}

/** Metrics are recomputed from the saved transcript, so improving a metric also updates earlier runs. */
function loadRun(dir: string, record: RunRecord): LoadedRun {
  const harness = harnesses[record.harness], driver = drivers[record.driver];
  if (!harness || !driver) throw new Error(`${record.runId}: unknown ${harness ? `driver "${record.driver}"` : `harness "${record.harness}"`}`);
  const transcript = path.join(dir, record.runId, "transcript.jsonl");
  if (!fs.existsSync(transcript)) throw new Error(`${record.runId}: transcript.jsonl is missing`);
  const events = harness.parse(readLines(transcript));
  const requests = readLines(path.join(dir, record.runId, "requests.jsonl")) as ProxyEntry[];
  const startedAt = Date.parse(record.startedAt);
  // Time ends at the agent's final answer. Its process can stay open longer when a driver leaves something running.
  const endedAt = events.findLast((e) => e.kind === "final")?.t ?? startedAt + record.metrics.wallMs;
  const metrics = computeMetrics(events, driver, { startedAt, endedAt }, record.track === "controlled" ? requests : null, plantedFault(record.task));
  if (metrics.costUsd === null) {
    const cost = costFromTokens(record.model, metrics.usage);
    if (cost !== null) Object.assign(metrics, { costUsd: cost, costFromTokens: true });
  }
  // Runs saved before lost connections were detected are corrected here too.
  const outcome = events.some((e) => e.kind === "infra_error") ? "infra_error" : record.outcome;
  return { record: { ...record, metrics, outcome }, events, requests };
}

export function loadBatch(dir: string): { runs: LoadedRun[]; infraErrors: RunRecord[] } {
  const file = path.join(dir, "runs.jsonl");
  if (!fs.existsSync(file)) throw new Error(`${dir} has no runs.jsonl`);
  const all = (readLines(file) as RunRecord[]).map((r) => loadRun(dir, r)), lost = all.filter((r) => r.record.outcome === "infra_error");
  return { runs: all.filter((r) => !lost.includes(r)), infraErrors: [...readLines(path.join(dir, "infra-errors.jsonl")), ...lost.map((r) => r.record)] };
}

export function writeReport(dir: string): string {
  const { runs, infraErrors } = loadBatch(dir);
  const file = path.join(dir, "report.md");
  fs.writeFileSync(file, renderReport(runs.map((r) => r.record), infraErrors));
  return file;
}
