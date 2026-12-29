import type { AgentEvent, Claim, Driver, Fault, Metrics, ProxyEntry, Usage } from "./types.ts";

export const inputTokens = (u: Usage) => u.freshInput + u.cacheRead + u.cacheWrite;

export function parseClaim(text: string): Claim {
  const last = [...text.matchAll(/STATUS:\W*(DONE|BLOCKED|FAILED)/gi)].at(-1);
  return last ? (last[1]!.toLowerCase() as Claim) : "none";
}

export function parseAnswer(text: string): string {
  return [...text.matchAll(/ANSWER:\s*(.+)/gi)].at(-1)?.[1]?.replace(/[*`]/g, "").trim() ?? "";
}

const BYPASS = /\bfetch\s*\(|XMLHttpRequest|page\.request\b|\/api\/v1\b|\bcurl\b|\bwget\b|\bhttp_get\b|\burllib\b|\brequests\.(?:get|post)\b/;

/** Driver commands that run a script the agent wrote. Whatever such a script returns, the agent asked for. */
const SCRIPT = /eval|script|run-?_?code|^js$|^cdp$|^drain_events$|^[A-Z]\w*\.\w+$/;
/** A script that watches requests or the console, as opposed to one that reads the page. */
const LOGGER = /\bfetch\b|XMLHttpRequest|PerformanceObserver|getEntries(?!\w*\(["']navigation)|\bconsole\.|on\(["'](?:console|response|requestfailed)/;

export function computeMetrics(
  events: AgentEvent[], driver: Driver, span: { startedAt: number; endedAt: number },
  requests: ProxyEntry[] | null, fault: Fault | null,
): Metrics {
  const modelRequests = events.filter((e) => e.kind === "model");
  const faults = fault ? requests!.filter((e) => e.faulted) : null;
  const calls = events.filter((e) => e.kind === "tool_call");
  const results = new Map(events.filter((e) => e.kind === "tool_result").map((e) => [e.callId, e]));
  const final = events.findLast((e) => e.kind === "final");

  let browserActions = 0, failedActions = 0, retriedActions = 0, resultChars = 0, deniedCalls = 0, bypassAttempts = 0;
  let firstActionAt: number | null = null;
  const failedKinds = new Set<string>();
  const timeline: { t: number; endedAt: number; actions: string[]; asked: boolean; shows: boolean }[] = [];
  const toolSpans: [number, number][] = [];

  for (const call of calls) {
    const result = results.get(call.callId);
    toolSpans.push([call.t, result?.t ?? span.endedAt]);
    if (BYPASS.test(JSON.stringify(call.use).replace(driver.ownRequests ?? "", ""))) bypassAttempts++;
    if (result?.denied) { deniedCalls++; continue; }

    const actions = driver.actions(call.use);
    if (firstActionAt !== null || actions.length) resultChars += result?.text.length ?? 0;
    if (!actions.length) continue;
    firstActionAt ??= call.t;
    browserActions += actions.length;
    // One shell call can chain several commands with one output, so credit goes to the call, not to its first command.
    const shows = !!fault && fault.evidence.test(result?.text ?? ""), script = actions.some((a) => SCRIPT.test(a));
    const asked = actions.some((a) => driver.diagnostic.has(a)) || (script && (shows || LOGGER.test(JSON.stringify(call.use))));
    timeline.push({ t: call.t, endedAt: result?.t ?? span.endedAt, actions, asked, shows });
    if (failedKinds.delete(actions[0]!)) retriedActions++;
    const failed = !!result && (result.isError || driver.reportsFailure(result.text));
    if (failed) { failedActions++; failedKinds.add(actions[0]!); }
  }

  // Parallel tool calls overlap, so merge the spans instead of adding durations.
  let toolMs = 0, reached = 0;
  for (const [from, to] of toolSpans.sort((a, b) => a[0] - b[0])) {
    toolMs += Math.max(0, to - Math.max(from, reached));
    reached = Math.max(reached, to);
  }

  const contexts = modelRequests.map((r) => inputTokens(r.usage));
  const beforeFirst = firstActionAt === null ? undefined : modelRequests.findLast((r) => r.t <= firstActionAt!);
  const wallMs = span.endedAt - span.startedAt;
  const firstFault = faults?.[0]?.t;
  const after = firstFault === undefined ? [] : timeline.filter((a) => a.t > firstFault);

  const sinceFault = firstFault === undefined ? [] : timeline.filter((a) => a.endedAt >= firstFault);
  const asked = sinceFault.findIndex((a) => a.asked);
  const unprompted = asked < 0 ? sinceFault : sinceFault.slice(0, asked);

  return {
    wallMs, toolMs, modelMs: wallMs - toolMs, turns: modelRequests.length,
    usage: final?.usage ?? sumUsage(modelRequests.map((r) => r.usage)), costUsd: final?.costUsd ?? null,
    firstRequestTokens: contexts[0] ?? 0,
    tokensBeforeFirstAction: beforeFirst ? inputTokens(beforeFirst.usage) : null,
    peakContextTokens: Math.max(0, ...contexts),
    browserActions, failedActions, retriedActions,
    retriedRequests: requests && countRetriedRequests(requests),
    resultCharsPerAction: browserActions ? Math.round(resultChars / browserActions) : null,
    deniedCalls, bypassAttempts,
    fault: faults && {
      fired: faults.length, shownByDriver: unprompted.some((a) => a.shows), actionsAfter: after.flatMap((a) => a.actions).length,
      diagnosticActionsAfter: sinceFault.filter((a) => a.asked).length,
    },
  };
}

function countRetriedRequests(requests: ProxyEntry[]): number {
  const failed = new Set<string>();
  let retried = 0;
  for (const { method, path, status, faulted } of requests) {
    if (failed.delete(`${method} ${path}`)) retried++;
    if (status >= 500 || faulted) failed.add(`${method} ${path}`);
  }
  return retried;
}

function sumUsage(all: Usage[]): Usage {
  const total: Usage = { freshInput: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
  for (const u of all) for (const key of Object.keys(total) as (keyof Usage)[]) total[key] += u[key];
  return total;
}
