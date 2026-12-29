import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { drivers } from "./drivers/index.ts";
import { renderLeaderboard } from "./leaderboard.ts";
import type { DriverInfo } from "./leaderboard.ts";
import { renderTrace } from "./leaderboard/trace.ts";
import type { TraceStep } from "./leaderboard/trace.ts";
import { ROOT } from "./paths.ts";
import { loadBatch, renderReport } from "./report.ts";
import type { LoadedRun } from "./report.ts";
import { tasks } from "./tasks/index.ts";
import type { AgentEvent, ProxyEntry, RunRecord, ToolUse } from "./types.ts";

/** What must never appear in a published file. Injected so tests don't depend on the machine they run on. */
export type Identity = { user: string; home: string; host: string; temp: string; root: string };
const currentIdentity = (): Identity => ({ user: os.userInfo().username, home: os.homedir(), host: os.hostname(), temp: os.tmpdir(), root: ROOT });

type Rule = { what: string; pattern: RegExp; replacement: string };

const SEP = String.raw`(?:[\\/]|%5C|%2F)+`, COLON = "(?::|%3A)";
const NAME = String.raw`[^\\/\s"'${"`"}<>|:*?%&,;()\[\]]+`;
/** One folder name. Up to two spaces, but only when another folder follows, so prose after a path survives. */
const FOLDER = String.raw`(?:${NAME}(?: ${NAME}){1,2}(?=[\\/])|${NAME})`;
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches a folder however a shell, URL or JSON string writes it. */
function folderPattern(folder: string): string | null {
  const [first = "", ...rest] = folder.split(/[\\/]+/).filter(Boolean);
  if (!first) return null;
  const drive = /^([A-Za-z]):$/.exec(first)?.[1];
  const start = drive ? `(?:\\b${drive}${COLON}|${SEP}(?:mnt${SEP}|cygdrive${SEP})?${drive}(?=${SEP}))` : SEP + escapeRegex(first);
  return `${[start, ...rest.map(escapeRegex)].join(SEP)}(?![A-Za-z0-9])`;
}

/** Short names only match whole words, or a user called "al" would match half the page. */
const namePattern = (name: string) => (name.length < 5 ? `(?<![A-Za-z0-9])${escapeRegex(name)}(?![A-Za-z0-9])` : escapeRegex(name));

const PRIVATE_KEY = "(?:set-)?cookies?|(?:proxy-)?authorization|x-api-key|api_?key|(?:access|refresh|auth|id)_?token|client_?secret|credentials?\\w*|" +
  "session_?(?:uu)?id|(?:organi[sz]ation|org|account|user|request|message)_?(?:uu)?id|expires_?at|resets_?at|rate_?limit\\w*|overage\\w*|" +
  "memory_?paths?|subscription_?type|email_?address|account_?(?:name|email)";
const isPrivateKey = new RegExp(`^(?:${PRIVATE_KEY})$`, "i");

function rules(id: Identity): Rule[] {
  const literal = (what: string, pattern: string | null, replacement: string) => (pattern ? [{ what, pattern: new RegExp(pattern, "gi"), replacement }] : []);
  return [
    ...literal("home folder", folderPattern(id.home), "[home]"),
    { what: "home folder", pattern: new RegExp(`(?:\\b[A-Za-z]${COLON}|/[a-z](?=/))${SEP}Users${SEP}${FOLDER}`, "gi"), replacement: "[home]" },
    { what: "home folder", pattern: new RegExp(`(?:/|%2F)Users(?:/|%2F)${FOLDER}|(?<![\\w.:-])/home/${FOLDER}`, "g"), replacement: "[home]" },
    // Claude Code names project folders after the path, with every separator turned into a dash.
    { what: "home folder", pattern: /\b[A-Za-z]--Users-[\w.-]*/gi, replacement: "[home]" },
    ...literal("temp folder", folderPattern(id.temp), "[temp]"),
    { what: "temp folder", pattern: new RegExp(`\\[home\\]${SEP}AppData${SEP}Local${SEP}Temp|/(?:private/)?var/folders/\\w+/\\w+/T`, "gi"), replacement: "[temp]" },
    { what: "run folder", pattern: new RegExp(`(?:\\[temp\\]|/tmp)${SEP}agent-\\w{6}`, "g"), replacement: "[run]" },
    { what: "run folder", pattern: new RegExp(`\\[run\\]${SEP}workspace`, "g"), replacement: "[workspace]" },
    ...literal("repository folder", folderPattern(id.root), "[repo]"),
    { what: "short folder name", pattern: /\b[A-Z0-9_]{1,6}~\d\b/g, replacement: "[folder]" },
    { what: "private key", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, replacement: "[token]" },
    { what: "token", pattern: /(?:\b|(?<=_))(?:sk|pk|rk)[-_](?=[\w-]*\d)[\w-]{16,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bglpat-[\w-]{16,}|\bnpm_\w{30,}|\bhf_\w{30,}|\bpypi-[\w-]{50,}|\bxox[abeprs]-[\w-]{10,}|\bA(?:KIA|SIA)[0-9A-Z]{16}\b|\bAIza[\w-]{30,}/g, replacement: "[token]" },
    { what: "token", pattern: /\beyJ[\w-]{8,}\.[\w-]{8,}(?:\.[\w-]*)?/g, replacement: "[token]" },
    { what: "token", pattern: /\b(Bearer|Basic)\s+[\w.~+/=-]{16,}/gi, replacement: "$1 [token]" },
    { what: "private field", pattern: /\b((?:set-)?cookie|(?:proxy-)?authorization)(\\*"?\s*:\s*(?:\[\s*)?\\*"?)(?!\[?removed\])[^\s"\\[<&][^\r\n"\\<]*/gi, replacement: "$1$2[removed]" },
    { what: "private field", pattern: new RegExp(`\\b(${PRIVATE_KEY})(\\\\*"?\\s*[:=]\\s*(?:\\[\\s*)?\\\\*"?)(?!\\[?removed\\])[^\\s"\\\\\\[<&{,;}]+`, "gi"), replacement: "$1$2[removed]" },
    { what: "id", pattern: /\b(?:msg|req|toolu|srvtoolu|ses|prt|org|acct|user|call|resp|chatcmpl)[_-](?=[A-Za-z]*\d)[A-Za-z0-9]{16,}/g, replacement: "[id]" },
    { what: "id", pattern: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, replacement: "[id]" },
    // A top-level domain has letters, so package@1.2.3 is left alone.
    { what: "email", pattern: /[\w.+-]+(?:@|%40)(?!acme\.example(?![\w-]|\.\w))[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}\b/g, replacement: "[email]" },
    ...literal("user name", namePattern(id.user), "[user]"),
    ...literal("host name", namePattern(id.host), "[host]"),
  ];
}

export function createRedactor(id: Identity) {
  const all = rules(id);
  const text = (value: string) => all.reduce((s, { pattern, replacement }) => s.replace(pattern, replacement), value);
  // Only a tool's input has keys we didn't choose. Renaming our own would break the file for a user called "model".
  const deep = (value: unknown, inInput = false): unknown => {
    if (typeof value === "string") return text(value);
    if (Array.isArray(value)) return value.map((v) => deep(v, inInput));
    if (value === null || typeof value !== "object") return value;
    return Object.fromEntries(Object.entries(value).map(([key, v]) => [inInput ? text(key) : key, isPrivateKey.test(key) ? "[removed]" : deep(v, inInput || key === "input")]));
  };
  return { text, deep: <T>(value: T) => deep(value) as T };
}

const filesIn = (dir: string) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));

/** Undo each format's escaping, so the scan sees the same text the redaction saw. */
function plainText(file: string, content: string): string {
  if (/\.jsonl?$/.test(file)) {
    const found: string[] = [];
    const walk = (value: unknown, key = "") => {
      if (value !== null && typeof value === "object") for (const [k, v] of Object.entries(value)) {
        if (!Array.isArray(value)) found.push(k);
        walk(v, Array.isArray(value) ? "" : k);
      }
      else found.push(key ? `${key}: ${value}` : String(value));
    };
    for (const part of file.endsWith("l") ? content.split("\n").filter(Boolean) : [content]) walk(JSON.parse(part));
    return found.join("\n");
  }
  return file.endsWith(".html") ? content.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&") : content;
}

/** Throws if any file still holds something private. The error names the file and the kind, never the value. */
export function scanFolder(dir: string, id: Identity = currentIdentity()): void {
  const all = rules(id), problems: string[] = [];
  for (const file of filesIn(dir)) {
    const name = path.relative(dir, file), content = fs.readFileSync(file, "utf8");
    const plain = `${name}\n${plainText(file, content)}`;
    for (const what of new Set(all.filter((r) => plain.search(r.pattern) >= 0).map((r) => r.what))) problems.push(`${name}: ${what}`);
  }
  if (problems.length) throw new Error(`Refusing to publish. Private data is still present in ${problems.length} place(s):\n  ${problems.slice(0, 20).join("\n  ")}`);
}

const describeUse = (use: ToolUse): { tool: string; input: unknown } =>
  use.kind === "shell" ? { tool: "shell", input: use.command } : use.kind === "mcp" ? { tool: `${use.server}: ${use.tool}`, input: use.input } : { tool: use.name, input: use.input };

/** An allow-list: ids, session details and provider messages are never copied, so there is nothing to scrub. */
export function traceSteps(record: RunRecord, events: AgentEvent[], requests: ProxyEntry[]): TraceStep[] {
  const start = Date.parse(record.startedAt), at = (t: number) => Math.max(0, t - start);
  const calls = new Map<string, { call: number; t: number }>();
  const steps: TraceStep[] = [];
  let turn = 0;
  for (const e of events) {
    if (e.kind === "model") steps.push({ type: "model_turn", atMs: at(e.t), turn: ++turn, usage: e.usage });
    if (e.kind === "tool_call") {
      calls.set(e.callId, { call: calls.size + 1, t: e.t });
      steps.push({ type: "tool_call", atMs: at(e.t), call: calls.size, ...describeUse(e.use) });
    }
    if (e.kind === "tool_result") {
      const from = calls.get(e.callId);
      steps.push({ type: "tool_result", atMs: at(e.t), call: from?.call ?? null, durationMs: from ? e.t - from.t : null, status: e.denied ? "denied" : e.isError ? "error" : "ok", text: e.text });
    }
    if (e.kind === "final") steps.push({ type: "final", atMs: at(e.t), text: e.text });
  }
  for (const r of requests) steps.push({ type: "server_request", atMs: at(r.t), method: r.method, path: r.path, status: r.status, plantedFault: r.faulted });
  steps.sort((a, b) => a.atMs - b.atMs);
  steps.push({ type: "grade", atMs: record.metrics.wallMs, outcome: record.outcome, claim: record.claim, checks: record.grade?.checks ?? {}, ...(record.grade?.detail ? { detail: record.grade.detail } : {}) });
  return steps;
}

const publicRecord = (r: RunRecord): RunRecord => ({
  runId: r.runId, startedAt: r.startedAt, task: r.task, track: r.track, pairedWith: r.pairedWith, trial: r.trial,
  driver: r.driver, driverVersion: r.driverVersion, harness: r.harness, harnessVersion: r.harnessVersion,
  model: r.model, effort: r.effort, os: r.os, browser: r.browser ?? null, outcome: r.outcome, claim: r.claim,
  grade: r.grade && { pass: r.grade.pass, checks: r.grade.checks, ...(r.grade.detail ? { detail: r.grade.detail } : {}) },
  answer: r.answer, metrics: r.metrics, ...(r.minutes && { minutes: r.minutes }),
});

const GENERATOR = "browsereval publish";
const OUTPUTS = ["index.html", "leaderboard.html", "leaderboard.md", "results.json", "traces"];

function prepare(outDir: string) {
  if (fs.existsSync(outDir) && fs.readdirSync(outDir).length) {
    const results = path.join(outDir, "results.json");
    if (!fs.existsSync(results) || JSON.parse(fs.readFileSync(results, "utf8")).generator !== GENERATOR) throw new Error(`${outDir} is not empty and was not made by publish. Choose another folder.`);
    clear(outDir);
  }
  fs.mkdirSync(path.join(outDir, "traces"), { recursive: true });
}
const clear = (outDir: string) => { for (const name of OUTPUTS) fs.rmSync(path.join(outDir, name), { recursive: true, force: true }); };

/** Writes a folder that can be published as it is. If the final scan finds private data, the output is deleted and this throws. */
export function publish(batchDirs: string[], outDir: string, id: Identity = currentIdentity()): string {
  const batches = batchDirs.map(loadBatch);
  const byId = <T>(items: T[], runId: (item: T) => string) => [...new Map(items.map((item) => [runId(item), item])).values()];
  const runs: LoadedRun[] = byId(batches.flatMap((b) => b.runs), (r) => r.record.runId);
  const infraErrors = byId(batches.flatMap((b) => b.infraErrors), (r) => r.runId);
  if (!runs.length) throw new Error("These batches have no finished runs.");
  const unsafe = runs.find((r) => !/^[\w.-]+$/.test(r.record.runId));
  if (unsafe) throw new Error(`Run id "${unsafe.record.runId}" cannot be used as a file name.`);

  const redactor = createRedactor(id);
  const records = runs.map((r) => redactor.deep(publicRecord(r.record)));
  const info: Record<string, DriverInfo> = Object.fromEntries([...new Set(runs.map((r) => r.record.driver))].map((name) => {
    const d = drivers[name]!;
    return [name, { package: d.package, interface: d.interface, homepage: d.homepage, ...(d.note ? { note: d.note } : {}) }];
  }));
  const titles = Object.fromEntries(Object.values(tasks).map((t) => [t.id, t.title]));

  prepare(outDir);
  try {
    const write = (name: string, content: string) => fs.writeFileSync(path.join(outDir, name), content);
    const page = renderLeaderboard({ records, infraErrors, drivers: info, titles });
    write("index.html", page);
    write("leaderboard.html", page);
    write("leaderboard.md", renderReport(records, infraErrors, (runId) => `traces/${runId}.html`));
    write("results.json", JSON.stringify({ generator: GENERATOR, infraErrorsExcluded: infraErrors.length, drivers: info, runs: records }, null, 2));
    for (const [i, run] of runs.entries()) {
      const steps = redactor.deep(traceSteps(run.record, run.events, run.requests));
      write(`traces/${run.record.runId}.jsonl`, steps.map((s) => JSON.stringify(s)).join("\n") + "\n");
      write(`traces/${run.record.runId}.html`, renderTrace(records[i]!, steps, titles[run.record.task] ?? run.record.task));
    }
    scanFolder(outDir, id);
  } catch (error) {
    clear(outDir);
    throw error;
  }
  return outDir;
}
