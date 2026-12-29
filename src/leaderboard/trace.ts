import { inputTokens } from "../metrics.ts";
import type { Outcome, RunRecord, Usage } from "../types.ts";
import { num, usd } from "../report.ts";
import { BASE_CSS, escapeHtml as h } from "./style.ts";

export type TraceStep = { atMs: number } & (
  | { type: "model_turn"; turn: number; usage: Usage }
  | { type: "tool_call"; call: number; tool: string; input: unknown }
  | { type: "tool_result"; call: number | null; durationMs: number | null; status: "ok" | "error" | "denied"; text: string }
  | { type: "server_request"; method: string; path: string; status: number; plantedFault: boolean }
  | { type: "final"; text: string }
  | { type: "grade"; outcome: Outcome; claim: string; checks: Record<string, boolean>; detail?: string }
);
type Request = Extract<TraceStep, { type: "server_request" }>;

export const OUTCOMES: Record<Outcome, { mark: string; label: string }> = {
  pass: { mark: "✓", label: "Passed" }, fail: { mark: "✕", label: "Failed" }, false_success: { mark: "!", label: "Said it was done, but it wasn't" },
  blocked: { mark: "B", label: "Blocked by the site" }, timeout: { mark: "T", label: "Ran out of time" },
  harness_error: { mark: "E", label: "The agent program crashed" }, infra_error: { mark: "?", label: "Infrastructure error" },
};

const CSS = `
main{max-width:62rem}h1{font-size:1.9rem;margin:1.2rem 0 .4rem}
.facts{display:flex;flex-wrap:wrap;gap:.3rem 1.6rem;margin:1rem 0 0;padding:0}.facts div{display:flex;gap:.4rem}.facts dt{color:var(--muted)}.facts dd{margin:0}
ol{list-style:none;margin:2rem 0 0;padding:0}
li{display:grid;grid-template-columns:4.2rem minmax(0,1fr);gap:0 1rem;padding:.45rem 0}
time{color:var(--muted);font-variant-numeric:tabular-nums;text-align:right}
pre{margin:.3rem 0 0;padding:.6rem .8rem;background:var(--soft);border-radius:4px;font:.875rem/1.45 ui-monospace,"Cascadia Mono",Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
summary{cursor:pointer;color:var(--link);width:fit-content;padding:.1rem 0}
.call{border-top:1px solid var(--line);margin-top:.5rem;padding-top:.9rem}
.bad>div,.fault>div{background:var(--bad-bg);color:var(--bad);padding:.5rem .8rem;border-radius:4px}.bad pre{background:var(--bg);color:var(--ink)}.bad summary{color:inherit;text-decoration:underline}
.turn,.requests{color:var(--muted);font-size:.95rem}.end{border-top:2px solid var(--ink);margin-top:1rem;padding-top:1rem}
.checks{list-style:none;margin:.4rem 0 0;padding:0}.checks li{display:block;padding:.1rem 0}
@media(max-width:600px){main{padding:1.5rem 1rem 3rem}li{grid-template-columns:minmax(0,1fr)}time{text-align:left;font-size:.875rem}}
`;

const LONG = 900, LIMIT = 20_000;
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${((ms % 60_000) / 1000).toFixed(1).padStart(4, "0")}`;

function block(text: string): string {
  if (!text.trim()) return `<p class="muted">Empty</p>`;
  if (text.length <= LONG) return `<pre>${h(text)}</pre>`;
  // Cutting at a space keeps placeholders such as [removed] whole.
  const cut = text.length > LIMIT ? text.slice(0, Math.max(text.lastIndexOf(" ", LIMIT), LIMIT / 2)) : text;
  return `<details><summary>Show ${num(text.length)} characters</summary><pre>${h(cut)}</pre>${cut === text ? "" : `<p>Cut here. The .jsonl file has the full text.</p>`}</details>`;
}

const row = (ms: number, className: string, content: string) => `<li class="${className}"><time>${clock(ms)}</time><div>${content}</div></li>`;

function renderStep(step: Exclude<TraceStep, Request>): string {
  switch (step.type) {
    case "model_turn":
      return row(step.atMs, "turn", `Model turn ${step.turn}: ${num(inputTokens(step.usage))} input tokens, ${num(step.usage.cacheRead)} of them cached`);
    case "tool_call":
      return row(step.atMs, "call", `<strong>Call ${step.call}: ${h(step.tool)}</strong>${block(typeof step.input === "string" ? step.input : JSON.stringify(step.input, null, 2))}`);
    case "tool_result": {
      const call = step.call === null ? "" : ` of call ${step.call}`, time = step.durationMs === null ? "" : ` after ${(step.durationMs / 1000).toFixed(1)} s`;
      const label = step.status === "denied" ? `The benchmark's rules denied call ${step.call ?? ""}` : `${step.status === "ok" ? "Result" : "Error"}${call}${time}`;
      return row(step.atMs, step.status === "ok" ? "result" : "bad", `${label}${block(step.text)}`);
    }
    case "final":
      return row(step.atMs, "end", `<strong>Final answer</strong><pre>${h(step.text || "None")}</pre>`);
    case "grade":
      return row(step.atMs, step.outcome === "pass" ? "end" : "end bad", `<strong>Grade: ${OUTCOMES[step.outcome].label}</strong><ul class="checks">${
        Object.entries(step.checks).map(([name, ok]) => `<li>${ok ? "✓ Passed" : "✕ Failed"}: ${h(name)}</li>`).join("")}</ul>${step.detail ? `<p>${h(step.detail)}</p>` : ""}<p>The agent's own status was “${h(step.claim)}”.</p>`);
  }
}

function renderRequests(group: Request[]): string {
  const list = group.map((r) => `${clock(r.atMs)}  ${r.method} ${r.path}  ${r.status || "no status"}`).join("\n");
  return row(group[0]!.atMs, "requests", `<details><summary>${group.length} server request${group.length === 1 ? "" : "s"}</summary><pre>${h(list)}</pre></details>`);
}

export function renderTrace(record: RunRecord, steps: TraceStep[], title: string): string {
  const rows: string[] = [];
  let group: Request[] = [];
  const flush = () => { if (group.length) rows.push(renderRequests(group)); group = []; };
  for (const step of steps) {
    if (step.type === "server_request" && !step.plantedFault) { group.push(step); continue; }
    flush();
    rows.push(step.type === "server_request"
      ? row(step.atMs, "fault", `<strong>Planted fault:</strong> the server answered ${step.status} to ${h(step.method)} ${h(step.path)} without doing it`) : renderStep(step));
  }
  flush();
  const m = record.metrics;
  const facts: [string, string][] = [["Outcome", OUTCOMES[record.outcome].label], ["Agent", `${record.harness} ${record.harnessVersion}`], ["Model", `${record.model}, ${record.effort} effort`],
    ["Browser", record.browser ?? "not recorded"], ["Time", `${num(m.wallMs / 1000)} s`], ["Turns", num(m.turns)], ["Input tokens", num(inputTokens(m.usage))], ["Cost", usd(m.costUsd)]];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(record.driver)}: ${h(title)}, trial ${record.trial}</title><style>${BASE_CSS}${CSS}</style></head><body><main>
<a href="../index.html">Back to the comparison</a>
<h1>${h(record.driver)} ${h(record.driverVersion)}: ${h(title)}, trial ${record.trial}</h1>
<p class="muted">Every step of one run. Times count from its start. The local user name, folder paths, ids and emails were removed. <a href="${h(record.runId)}.jsonl">Download as JSON lines</a></p>
<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${h(v)}</dd></div>`).join("")}</dl>
<ol>${rows.join("\n")}</ol></main></body></html>`;
}
