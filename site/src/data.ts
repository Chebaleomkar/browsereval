export type Run = {
  id: string; task: string; track: "controlled" | "live"; trial: number; driver: string; outcome: string;
  cost: number; ms: number; toolMs: number; modelMs: number; turns: number;
  fresh: number; read: number; write: number; output: number; failed: number; chars: number | null;
};
export type Lane = { id: string; ms: number; pass: boolean; browser: [number, number][] };
type Driver = { package: string; interface: "cli" | "mcp"; homepage: string; note?: string; version: string };
type Summary = { drivers: Record<string, Driver>; races: Record<string, Record<string, Lane>>; idle: Record<string, number>; runs: Run[] };

export const data: Summary = await fetch("./summary.json").then((r) => {
  if (!r.ok) throw new Error(`summary.json: ${r.status}`);
  return r.json();
});

export const NAMES: Record<string, string> = {
  "browser-use": "browser-use", "chrome-devtools-cli": "Chrome DevTools CLI", "selenium-mcp": "Selenium MCP", vibium: "Vibium",
  "agent-browser": "Agent Browser", "playwright-cli": "Playwright CLI", "playwright-mcp": "Playwright MCP", "wdio-mcp": "WebdriverIO MCP",
  "kimi-webbridge": "Kimi WebBridge", "chrome-devtools-mcp": "Chrome DevTools MCP", "puppeteer-mcp": "Puppeteer MCP",
};
export const TASKS: Record<string, { name: string; about: string }> = {
  "triage-issue": { name: "Triage an issue", about: "Find the right issue among similar ones, then set its label, assignee and milestone." },
  "triage-quiet-fault": { name: "Triage after a lost save", about: "The same job, but the server silently drops one save. The agent has to notice." },
  "bulk-milestone": { name: "Update several issues", about: "Repeat one change across several issues." },
  "repo-settings": { name: "Change settings", about: "Work through long settings forms." },
  "config-pull-request": { name: "Open a pull request", about: "Edit a file in a code editor, then open a pull request." },
  "embedded-booking": { name: "Book an appointment", about: "Use a booking form inside an iframe, where a time slot gets taken." },
  "pypi-newest-release": { name: "Compare PyPI releases", about: "Find which of three packages was released last, on the live site." },
  "wikipedia-history": { name: "Read a Wikipedia history", about: "Find a value that changes over time, on the live site." },
};

const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
export const mean = (v: number[]) => sum(v) / v.length;
export const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b), mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};
export const ids = Object.keys(NAMES);
export const runsOf = (driver: string, task?: string) => data.runs.filter((r) => r.driver === driver && (task ? r.task === task : r.track === "controlled"));
export const isCli = (driver: string) => data.drivers[driver]!.interface === "cli";
export const passed = (runs: Run[]) => runs.filter((r) => r.outcome === "pass").length;
const tokens = (r: Run) => r.fresh + r.read + r.write + r.output;

export const usd = (v: number) => `$${v.toFixed(3)}`;
export const secs = (v: number) => `${Math.round(v)} s`;
export const whole = (v: number) => Math.round(v).toLocaleString("en-US");
const one = (v: number) => v.toFixed(1);

export type Metric = { id: string; label: string; title: string; about: string; value: (driver: string) => number; show: (v: number) => string };
const pooled = (f: (runs: Run[]) => number) => (d: string) => f(runsOf(d));
export const METRICS: Metric[] = [
  { id: "cost", label: "Cost", title: "Cost per finished job", about: "All spending, failed runs included, divided by the runs that passed. Prices are what Claude Code reports.", value: pooled((r) => sum(r.map((x) => x.cost)) / passed(r)), show: usd },
  { id: "time", label: "Time", title: "Median time per run", about: "From starting the agent to its final answer. Up to four runs shared the computer, so small gaps mean little.", value: pooled((r) => median(r.map((x) => x.ms / 1000))), show: secs },
  { id: "tokens", label: "Tokens", title: "Tokens per finished job", about: "Input and output, cached input included, divided by the runs that passed.", value: pooled((r) => sum(r.map(tokens)) / passed(r)), show: whole },
  { id: "turns", label: "Model turns", title: "Median model turns per run", about: "How many times the agent had to stop and think.", value: pooled((r) => median(r.map((x) => x.turns))), show: (v) => (v % 1 ? one(v) : whole(v)) },
  { id: "failed", label: "Failed actions", title: "Failed browser actions per run", about: "Mean number of calls the driver reported as errors, such as clicking something that isn't there.", value: pooled((r) => mean(r.map((x) => x.failed))), show: one },
  { id: "chars", label: "Text per action", title: "Text sent to the model per browser action", about: "Median characters. Less text usually costs less, but the agent may see less of the page.", value: pooled((r) => median(r.flatMap((x) => (x.chars === null ? [] : [x.chars])))), show: whole },
  { id: "idle", label: "Setup size", title: "Tokens used before doing anything", about: "Median input tokens of a run with nothing to do: the driver's instructions and tool list, plus Claude Code's own.", value: (d) => data.idle[d]!, show: whole },
];
export const metric = (id: string) => METRICS.find((m) => m.id === id)!;
export const ranked = (value: (driver: string) => number) => [...ids].sort((a, b) => value(a) - value(b));
