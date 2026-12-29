import { CLIENT_JS, PAGE_CSS } from "./leaderboard/assets.ts";
import { formatUnit, NARROW, perSuccess, renderChart, showsTime, WIDE } from "./leaderboard/chart.ts";
import { BASE_CSS, escapeHtml as h } from "./leaderboard/style.ts";
import { OUTCOMES } from "./leaderboard/trace.ts";
import { driverName, faultRows, infraNote, median, num, percentRange, provisionalNote, setupWarnings, summarize, usd } from "./report.ts";
import type { DriverRow, SetupSummary, TrackSummary } from "./report.ts";
import type { Outcome, RunRecord } from "./types.ts";

export type DriverInfo = { package: string; interface: "cli" | "mcp"; homepage: string; note?: string };
export type LeaderboardInput = { records: RunRecord[]; infraErrors: RunRecord[]; drivers: Record<string, DriverInfo>; titles: Record<string, string> };

const TRACKS = { controlled: "Controlled apps", live: "Live websites" };
const INTERFACES = { cli: "Command line", mcp: "MCP server" };

const scroller = (label: string, table: string) => `<div class="scroll" tabindex="0" role="region" aria-label="${h(label)}">${table}</div>`;

/** Facts, not a ranking: cost and time have no test for whether a difference is real. */
function facts(t: TrackSummary): string {
  const rows = (t.leaders.length > 1 ? t.leaders : t.rows).filter((r) => r.passes);
  if (rows.length < 2 || provisionalNote(t)) return "";
  const least = (pick: (r: DriverRow) => number) => rows.reduce((a, b) => (pick(b) < pick(a) ? b : a));
  const cheap = least((r) => perSuccess(r, t.unit)!), fast = least((r) => r.medianSeconds);
  const scope = t.leaders.length > 1 && t.leaders.length < t.rows.length ? "Within that group" : "In these runs";
  const who = cheap === fast ? "it also" : driverName(fast, t.rows);
  return `${scope}, ${driverName(cheap, t.rows)} used the ${t.unit === "cost" ? "least money" : "fewest tokens"} per successful task (${formatUnit(perSuccess(cheap, t.unit), t.unit)}) and ${who} had the shortest median time (${num(fast.medianSeconds)} s).`;
}

function resultsTable(t: TrackSummary, input: LeaderboardInput): string {
  const columns: { head: string; value: (r: DriverRow) => number | null; show: (r: DriverRow) => string; first?: "descending" }[] = [
    { head: "Success", value: (r) => r.passes / r.runs, first: "descending", show: (r) => `<b>${r.passes}/${r.runs}</b><svg class="bar" viewBox="0 0 100 10" aria-hidden="true"><rect y="4" width="100" height="2" class="track"/><rect x="${r.range[0] * 100}" y="3" width="${(r.range[1] - r.range[0]) * 100}" height="4" class="span"/><circle cx="${Math.min(96, Math.max(4, (r.passes / r.runs) * 100))}" cy="5" r="4"/></svg><span class="muted">${percentRange(r.range)}</span>` },
    { head: "Cost per success", value: (r) => r.costPerSuccess, show: (r) => usd(r.costPerSuccess) },
    { head: "Tokens per success", value: (r) => r.tokensPerSuccess, show: (r) => num(r.tokensPerSuccess) },
    { head: "Median time", value: (r) => r.medianSeconds, show: (r) => `${num(r.medianSeconds)} s` },
    { head: "Input tokens, cached", value: (r) => r.cachedInput, show: (r) => num(r.cachedInput) },
    { head: "Input tokens, uncached", value: (r) => r.uncachedInput, show: (r) => num(r.uncachedInput) },
    { head: "Median turns", value: (r) => r.medianTurns, show: (r) => num(r.medianTurns, r.medianTurns % 1 ? 1 : 0) },
    { head: "Failed actions", value: (r) => r.failedActions, show: (r) => num(r.failedActions, 1) },
    { head: "Retried actions", value: (r) => r.retriedActions, show: (r) => num(r.retriedActions, 1) },
    { head: "False successes", value: (r) => r.falseSuccesses, show: (r) => `${r.falseSuccesses}` },
    { head: "Quiet faults recovered", value: (r) => (r.quietFaults.reached ? r.quietFaults.recovered / r.quietFaults.reached : null), first: "descending", show: (r) => (r.quietFaults.reached ? `${r.quietFaults.recovered}/${r.quietFaults.reached}` : "none seen") },
  ];
  const ranked = t.leaders.length < t.rows.length;
  const top = t.leaders.length > 1 ? "Tied for highest success" : "Highest success";
  return scroller("Results by driver", `<table class="results"><thead><tr><th scope="col">Driver</th>${
    columns.map((c, i) => `<th scope="col"${i === 0 ? ` aria-sort="descending"` : ""}><button type="button" data-first="${c.first ?? "ascending"}">${c.head}</button></th>`).join("")}</tr></thead><tbody>${
    t.rows.map((r) => `<tr><th scope="row">${h(driverName(r, t.rows))}<small>${INTERFACES[input.drivers[r.driver]!.interface]}</small>${ranked && t.leaders.includes(r) ? `<small class="tie">${top}</small>` : ""}</th>${
      columns.map((c) => `<td data-value="${c.value(r) ?? ""}">${c.show(r)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
}

function taskGrid(t: TrackSummary, titles: Record<string, string>): string {
  const outcomes = [...new Set(t.cells.flatMap((c) => c.cells.flatMap((cell) => cell.runs.map((r) => r.outcome))))];
  const mark = (outcome: Outcome) => `mark ${outcome === "pass" ? "ok" : "no"}`;
  return `<p class="legend">${outcomes.map((o) => `<span><i class="${mark(o)}" aria-hidden="true">${OUTCOMES[o].mark}</i>${OUTCOMES[o].label}</span>`).join("")}</p>${
    scroller("Runs by driver and task", `<table class="grid"><thead><tr><th scope="col">Driver</th>${t.tasks.map((task) => `<th scope="col">${titles[task] ? `${h(titles[task])}<small>${h(task)}</small>` : h(task)}</th>`).join("")}</tr></thead><tbody>${
      t.cells.map((c) => `<tr><th scope="row">${h(driverName(c, t.cells))}</th>${c.cells.map(({ task, runs }) => (runs.length
        ? `<td><b>${runs.filter((r) => r.outcome === "pass").length}/${runs.length}</b><span class="marks">${runs.map((r) => `<a class="${mark(r.outcome)}" href="traces/${h(r.runId)}.html" aria-label="${h(`${driverName(c, t.cells)}, ${titles[task] ?? task}, trial ${r.trial}: ${OUTCOMES[r.outcome].label}. Open the trace`)}" title="${h(`Trial ${r.trial}: ${OUTCOMES[r.outcome].label}`)}">${OUTCOMES[r.outcome].mark}</a>`).join("")}</span></td>`
        : `<td class="muted">no runs</td>`)).join("")}</tr>`).join("")}</tbody></table>`)}`;
}

function faults(setup: SetupSummary, titles: Record<string, string>): string {
  const rows = faultRows(setup);
  if (!rows.length) return "";
  return `<section><h3>When the site breaks</h3><p>Some tasks make the server fail or lose a save on purpose. This shows whether the driver put the server's reason in its output without being asked, whether the agent looked for it, and whether it still finished.</p>${
    scroller("Recovery from planted faults", `<table class="faults"><thead><tr>${["Driver", "Task", "Reached the fault", "Driver showed the reason", "Agent checked console or network", "Recovered", "False successes"].map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${
      rows.map((r) => `<tr><th scope="row">${h(driverName(r, rows))}</th><td>${h(titles[r.task] ?? r.task)}</td>${[`${r.reached}/${r.runs}`, `${r.shown}/${r.reached}`, `${r.checked}/${r.reached}`, `${r.recovered}/${r.reached}`, `${r.falseSuccesses}`].map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`)}</section>`;
}

function driverDetails(setup: SetupSummary, t: TrackSummary, input: LeaderboardInput): string {
  return `<section><h3>What was tested</h3><dl class="drivers">${t.cells.map((c) => {
    const d = input.drivers[c.driver]!, runs = setup.records.filter((r) => r.driver === c.driver && r.driverVersion === c.version);
    const browsers = [...new Set(runs.map((r) => r.browser).filter(Boolean))].join(", ") || "not recorded";
    const idle = median(runs.filter((r) => r.track === "baseline").map((r) => r.metrics.firstRequestTokens));
    return `<div><dt>${h(driverName(c, t.cells))}</dt><dd><a href="${h(d.homepage)}">${h(d.package)}</a> ${h(c.version)}, used as ${d.interface === "cli" ? "a command-line tool" : "an MCP server"}. Browser seen: ${h(browsers)}.${
      idle === null ? "" : ` Input tokens for a run with nothing to do: ${num(idle)}.`} Infrastructure errors excluded: ${setup.infraErrors[c.driver] ?? 0}.${d.note ? ` ${h(d.note)}` : ""}</dd></div>`;
  }).join("")}</dl></section>`;
}

function renderView(setup: SetupSummary, t: TrackSummary, index: number, input: LeaderboardInput): string {
  const provisional = provisionalNote(t), interfaces = Object.fromEntries(Object.entries(input.drivers).map(([id, d]) => [id, d.interface]));
  const unplotted = t.rows.filter((r) => perSuccess(r, t.unit) === null).map((r) => `${driverName(r, t.rows)} (${r.passes}/${r.runs} passed)`);
  const shown = new Set(t.rows.map((r) => interfaces[r.driver]!));
  const compared = t.rows.flatMap((r) => r.records), unpriced = compared.filter((r) => !r.metrics.costUsd).length;
  const why = unpriced === compared.length ? "Tokens are used because these runs have no price." : `Tokens are used because ${unpriced} of ${compared.length} runs ended without a price, for example after running out of time.`;
  const notes = [...setupWarnings(setup), ...t.coverage];
  const comparison = t.rows.length ? `
<section><h3>${showsTime(t) ? "Median time" : "Success rate"} against ${t.unit === "cost" ? "cost" : "tokens"}</h3>
<p>${showsTime(t) ? "Success rates are within 10 points of each other, so this compares speed and price. Down and to the left is better. Vertical lines show the middle half of each driver's run times. The tasks differ in length, so these lines are long." : "Up and to the left is better. Vertical lines show the 95% range for each success rate."}${t.unit === "tokens" ? ` ${why}` : ""}</p>
<p class="legend">${(["cli", "mcp"] as const).filter((k) => shown.has(k)).map((k) => `<span><i class="key ${k}" aria-hidden="true"></i>${INTERFACES[k]}</span>`).join("")}</p>
${renderChart(t, interfaces, WIDE, "wide")}${renderChart(t, interfaces, NARROW, "narrow")}
${unplotted.length ? `<p>Not on the chart, because nothing passed: ${h(unplotted.join(", "))}.</p>` : ""}</section>
<section><h3>Results by driver</h3><p>Pooled over ${t.comparedTasks.length} task${t.comparedTasks.length === 1 ? "" : "s"} that every driver ran. Select a column heading to sort.</p>${resultsTable(t, input)}</section>` : "";
  return `<article class="view" data-setup="${index}" data-track="${t.track}">
<h2>${h(setup.harness)} with ${h(setup.model)}, ${TRACKS[t.track].toLowerCase()}</h2>
<div class="answer"><p class="verdict">${h(t.verdict)}</p><p>${h(facts(t))}</p>
${provisional ? `<p class="note">${h(provisional)}</p>` : ""}${notes.map((n) => `<p class="note">${h(n)}</p>`).join("")}</div>
${comparison}
<section><h3>Every run</h3><p>Each mark is one run. Select it to read what the agent did, step by step.</p>${taskGrid(t, input.titles)}</section>
${t.track === "controlled" ? faults(setup, input.titles) : ""}
${driverDetails(setup, t, input)}
<p class="muted">${h(setup.harness)} ${h(setup.harnessVersions.join(", "))}, ${h(setup.effort)} effort, ${h(setup.systems.join(", "))}. ${h(infraNote(setup))}</p>
</article>`;
}

export function renderLeaderboard(input: LeaderboardInput): string {
  const setups = summarize(input.records, input.infraErrors).filter((s) => s.tracks.length);
  const tracks = (["controlled", "live"] as const).filter((t) => setups.some((s) => s.tracks.some((x) => x.track === t)));
  const label = (s: SetupSummary) => `${s.harness} with ${s.model}, ${s.effort} effort`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Which browser driver should your coding agent use, and why?</title><style>${BASE_CSS}${PAGE_CSS}</style></head><body><main>
<header><h1>Which browser driver should your coding agent use, and why?</h1>
<p>BrowseEval gives the same tasks to the same agent and model, and changes only the tool that drives the browser.</p></header>
<form class="filters" hidden>${setups.length > 1 ? `<label>Agent and model<select name="setup">${setups.map((s, i) => `<option value="${i}">${h(label(s))}</option>`).join("")}</select></label>` : ""}${
    tracks.length > 1 ? `<fieldset><legend>Tasks</legend>${tracks.map((t, i) => `<label><input type="radio" name="track" value="${t}"${i ? "" : " checked"}><span>${TRACKS[t]}</span></label>`).join("")}</fieldset>` : ""}</form>
<div aria-live="polite" class="empty" hidden><p>This agent and model has no runs on these tasks. Choose the other task group.</p></div>
${setups.map((s, i) => s.tracks.map((t) => renderView(s, t, i, input)).join("\n")).join("\n")}
<section class="method"><h2>How to read this</h2><dl>
<dt>Success</dt><dd>The grader checks the app's final state, or the site's own API for live sites. What the agent says doesn't count. The 95% range is a Wilson interval, which treats runs as independent. Runs of the same task are not fully independent, so real uncertainty is larger.</dd>
<dt>Ties</dt><dd>Every driver whose range overlaps the range of the highest success rate is in the tie. Cost and time don't break a tie. Drivers with the same success rate are listed from cheapest to most expensive.</dd>
<dt>Controlled apps and live websites</dt><dd>Controlled apps run locally and start from the same data every time. Live sites change, so the two are never added together.</dd>
<dt>Cost per success</dt><dd>The cost of all runs, failed ones included, divided by the runs that passed. The agent program reports cost at list price. Tokens per success works the same way.</dd>
<dt>Cached and uncached input</dt><dd>Mean per run, summed over every model request. Uncached includes tokens written to the cache. Cached tokens cost much less.</dd>
<dt>Failed and retried actions</dt><dd>Mean per run. Retries are estimated: the same kind of action tried again after a failure.</dd>
<dt>False successes</dt><dd>Runs where the agent said it finished and the grader found it had not.</dd>
<dt>Quiet faults recovered</dt><dd>Of the runs where the server silently dropped a save, how many still ended with everything saved. Runs that never met the fault are left out.</dd>
</dl><p>Get the data: <a href="results.json">every run as JSON</a>, or <a href="leaderboard.md">the full tables as Markdown</a>.</p></section>
</main><div id="tip" role="tooltip" hidden></div><script>${CLIENT_JS}</script></body></html>`;
}
