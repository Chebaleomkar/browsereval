// Turns a published trace into frames a player can step through. Pure, so test/replay.test.ts can run it over every trace.
import { fromShell, kindOf, type Act, type Files } from "./shell.ts";

export type Step = { atMs: number } & (
  | { type: "model_turn"; turn: number } | { type: "tool_call"; call: number; tool: string; input: unknown }
  | { type: "tool_result"; call: number | null; durationMs: number | null; status: "ok" | "error" | "denied"; text: string }
  | { type: "server_request"; method: string; path: string; status: number; plantedFault: boolean }
  | { type: "final"; text: string } | { type: "grade"; outcome: string; checks: Record<string, boolean>; detail?: string }
);
/** One element or line of text that a driver returned. `ref` is the driver's own handle for it. */
export type El = { ref: string | null; role: string; name: string };
/** What the model had last been given: the address, and the elements in the driver's latest answer. */
export type Page = { url: string | null; els: El[]; /** Position of the target, or -1. A target missing from the answer is added at the top. */ hit: number };
export type Frame = { at: number; page: Page; /** A save the server dropped during this call. */ lost: string | null } & (
  | { type: "act"; call: number; tool: string; act: Act; input: unknown }
  | { type: "result"; call: number; tool: string; input: unknown; ms: number; status: "ok" | "error" | "denied" | "missing"; text: string }
  | { type: "start" } | { type: "fault" }
  | { type: "end"; pass: boolean; checks: Record<string, boolean> }
);

const TEXT_ROLES = new Set(["statictext", "text", "inlinetextbox", "generic", "div", "span", "strong", "paragraph"]);
export const isText = (role: string) => TEXT_ROLES.has(role.toLowerCase());
const tidy = (s: string) => s.replace(/\\[nrt]/g, " ").replace(/\\(["'/])/g, "$1").replace(/\s+/g, " ").trim();

/** Reads the elements out of any driver's answer. Drivers that return plain page text give one element per line. */
export function elements(text: string): El[] {
  const found: El[] = [];
  for (const [, role, name, rest] of text.matchAll(/\{"role":"([^"]+)"(?:,"name":"((?:[^"\\]|\\.)*)")?([^{}[\]]*)/g)) found.push({ ref: rest!.match(/"ref":"@(e\d+)"/)?.[1] ?? null, role: role!, name: tidy(name ?? "") });
  if (!found.length) for (const [, ref, tag, name, rest] of text.matchAll(/@(e\d+) \[([^\]]+)\](?: "([\s\S]*?)"(?=\n|$)|([^\n]*))/g)) found.push({ ref: ref!, role: tag!.split(" ")[0]!, name: tidy(name ?? rest ?? "") });
  if (!found.length) for (const line of text.split("\n")) {
    const uid = line.match(/^\s*uid=(\S+)(?: (\w+))?(?: "((?:[^"\\]|\\.)*)")?/);
    if (uid) { found.push({ ref: uid[1]!, role: uid[2] ?? "text", name: tidy(uid[3] ?? "") }); continue; }
    const item = line.match(/^\s*(?:\+ )?[-+] ([a-zA-Z]+)(?: "((?:[^"\\]|\\.)*)")?((?: \[[^\]]*\])*)[^:]*(?:: ?"?(.*?)"?)?$/);
    if (item && !item[0].includes("/url:")) found.push({ ref: item[3]!.match(/ref=([^\],\s]+)/)?.[1] ?? null, role: item[1]!, name: tidy(item[2] ?? item[4] ?? "") });
  }
  const named = found.filter((e) => e.name || (e.ref && !isText(e.role)));
  if (named.length) return named;
  const lines = text.replace(/\\[nr]/g, "\n").split(/\n| \| /).map((l) => tidy(l)).filter((l) => /[\p{L}\d]/u.test(l) && !CHATTER.test(l));
  const code = lines.filter((l) => /^[<{[]|^"[\w-]+":|[;{}]$/.test(l)).length > lines.length / 3;
  return lines.length > 5 && !code ? lines.map((name) => ({ ref: null, role: "text", name: name.slice(0, 160) })) : [];
}

const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : null);

function fromObject(name: string, input: Record<string, unknown>): Act[] {
  const many = input.fields ?? input.elements ?? input.actions;
  if (Array.isArray(many)) return many.flatMap((m: Record<string, unknown>) => fromObject(str(m.action) ?? "fill", m));
  const kind = kindOf(name), by = str(input.by);
  if (kind === "navigate") return [{ kind, target: null, value: str(input.url) ?? str(input.type) }];
  const target = by ? str(input.value) : str(input.target) ?? str(input.uid) ?? str(input.ref) ?? str(input.selector);
  return [{ kind, target: kind === "click" || kind === "type" ? target : null, value: str(input.text) ?? str(input.key) ?? (by ? null : str(input.value)) }];
}

export function actsOf(tool: string, input: unknown, files?: Files): Act[] {
  const name = tool.replace(/^.*: /, "").replace(/^(browser|puppeteer)_/, "");
  const acts = typeof input === "string" ? fromShell(input, files) : fromObject(tool === "selenium: send_keys" ? "type" : name, (input ?? {}) as Record<string, unknown>);
  return acts.length ? acts : [{ kind: tool === "shell" ? "setup" : kindOf(name), target: null, value: null }];
}

/** How each command-line driver reports a failure inside a command that itself ended normally. Same rules as `reportsFailure` in src/drivers. */
const FAILED: [RegExp, RegExp][] = [
  [/agent-browser /, /^(?:✗ (?!\w*Error\b)|Unknown command: )/m], [/browser-use/, /^Traceback \(most recent call last\):|^browser-use: /m], [/playwright-cli /, /^### Error/m],
  [/chrome-devtools |vibium /, /^Error: /m], [/curl |\.sh\b/, /^\{\s*"ok":\s*false|"timedOut":\s*true|^curl: \(\d+\)/m],
];
/** Where the driver's own failure message starts in an answer, or -1. */
export const failureAt = (input: unknown, text: string) => (typeof input === "string" ? text.search(FAILED.find(([uses]) => uses.test(input))?.[1] ?? /(?!)/) : -1);

/** What a driver says about its own actions. It is not page text. */
const CHATTER = /^(###|```|\[image\]|Exit code|Execution result:|Script ran on page|Filled |Clicked |Navigated to |Page loaded|Page reloaded|Slept for|Pressed |Typed |Successfully |Found \d+ match|=====|\w+ https?:\/\/|reqid=|\{'url':|new_tab:)/;

const lastUrl = (text: string) => [...text.matchAll(/(?:Page URL:|avigated to|Page:|^ {2}|RootWebArea "[^\n]*" url="|document "[^\n]*" url=|"data":\{(?:"\w+":(?:"[^"]*"|\w+),)*"url":")\s*(https?:[^\s"·]+)/gm)].at(-1)?.[1]?.replace(/\.$/, "");
const pathOf = (url: string | null) => url?.replace(/^https?:\/\/[^/]+|[?#].*$/g, "");
const isRef = (target: string) => /^(@?e\d+|f\d+e\d+|\d+_\d+)$/.test(target);

export function frames(steps: Step[]): Frame[] {
  const results = new Map(steps.flatMap((s) => (s.type === "tool_result" && s.call !== null ? [[s.call, s] as const] : [])));
  const grade = steps.find((s) => s.type === "grade"), last = steps.at(-1)!.atMs;
  const known = new Map<string, El>(), out: Frame[] = [];
  let url: string | null = null, els: El[] = [], free = 0, aimed: Page | null = null;
  const files: Files = new Map();
  const page = (target: string | null = null): Page => {
    if (!target) return { url, els, hit: -1 };
    if (isRef(target)) target = target.replace("@", "");
    const seen = known.get(target), hit = seen ? els.findIndex((e) => e.ref === target) : els.findIndex((e) => e.name === target.replace(/^(text=|aria\/)/, ""));
    return hit >= 0 ? { url, els, hit } : { url, els: [seen ?? { ref: null, role: isRef(target) ? "ref" : "selector", name: target }, ...els], hit: 0 };
  };
  out.push({ type: "start", at: 0, page: page(), lost: null });
  for (const s of steps) {
    if (s.type !== "tool_call") continue;
    const back = results.get(s.call), end = back?.atMs ?? last, queued = s.atMs < free, waited = free, denied = back?.status === "denied";
    const acts: Act[] = denied ? [{ kind: "refused", target: null, value: null }] : actsOf(s.tool, s.input, files);
    // Calls sent together run one after another. The short gap keeps the earlier answer on screen for a moment.
    const start = !queued ? s.atMs : Math.min(end, free + Math.min(400, Math.max(0, end - free) / 3));
    const seen = steps.filter((x) => x.type === "server_request" && x.atMs >= (queued ? waited : s.atMs) && x.atMs <= end), faults = seen.filter((x) => x.type === "server_request" && x.plantedFault);
    let lost: string | null = null;
    const reached = (to: string) => back?.status === "ok" || !/^https?:\/\/localhost/.test(to) || seen.some((x) => x.type === "server_request" && x.path.split("?")[0] === pathOf(to));
    const plan = [...acts.map((act, i) => ({ at: start + ((end - start) * i) / acts.length, act })), ...faults.map((x) => ({ at: Math.max(start, x.atMs), fault: x.type === "server_request" ? `${x.method} ${x.path}` : "" }))].sort((a, b) => a.at - b.at);
    for (const item of plan) {
      if ("fault" in item) { lost = item.fault; out.push({ type: "fault", at: item.at, page: aimed ?? page(), lost }); continue; }
      const { act, at } = item;
      if (act.kind === "navigate" && act.value && /^https?:[^${}']+$/.test(act.value) && reached(act.value)) { if (act.value !== url) els = []; url = act.value; }
      // A trace times whole calls, so the actions inside one command are spread evenly over it.
      out.push({ type: "act", at, page: (aimed = page(act.target)), lost, call: s.call, tool: s.tool, act, input: s.input });
    }
    // The trace counts time spent waiting behind an earlier call. Leave that out.
    const ms = queued && end > free ? end - free : back?.durationMs ?? end - start;
    free = Math.max(free, end);
    const told: string | null = back?.status === "ok" && !/^(Read|Skill|ToolSearch)$/.test(s.tool) ? lastUrl(back.text) ?? url : null;
    if (back && told) {
      const next = elements(back.text);
      if (next.length) els = next; else if (pathOf(told) !== pathOf(url)) els = [];
      url = told;
      for (const e of next) if (e.ref) known.set(e.ref, e);
    }
    const status = !back ? "missing" as const : back.status === "ok" && acts.some((a) => a.kind !== "setup") && failureAt(s.input, back.text) >= 0 ? "error" as const : back.status;
    out.push({ type: "result", at: end, page: back?.status === "ok" ? page() : aimed!, lost, call: s.call, tool: s.tool, input: s.input, ms, status, text: back?.text ?? "" });
  }
  out.sort((a, b) => a.at - b.at);
  // An unanswered call would share its time with the ending and never be seen, so the ending waits a moment.
  out.push({ type: "end", at: last + (out.at(-1)?.type === "result" && out.at(-1)!.at === last ? 600 : 0), page: page(), lost: null, pass: grade?.type === "grade" && grade.outcome === "pass", checks: grade?.type === "grade" ? grade.checks : {} });
  // Every frame gets its own moment, so that each one can be selected.
  out.forEach((f, i) => { if (i && f.at <= out[i - 1]!.at) f.at = out[i - 1]!.at + 1; });
  return out;
}
