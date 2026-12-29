import type { Page } from "playwright-core";

/** Kept as four fields because each is billed differently; adding them up hides caching. */
export type Usage = { freshInput: number; cacheRead: number; cacheWrite: number; output: number };

/** A tool call in terms no harness owns, so drivers never see harness-specific tool names. */
export type ToolUse =
  | { kind: "shell"; command: string }
  | { kind: "mcp"; server: string; tool: string; input: Record<string, unknown> }
  | { kind: "other"; name: string; input: Record<string, unknown> };

/** What every harness transcript is reduced to. All metrics are computed from this, never from raw output. */
export type AgentEvent =
  | { kind: "model"; t: number; requestId: string; usage: Usage }
  | { kind: "tool_call"; t: number; callId: string; use: ToolUse }
  | { kind: "tool_result"; t: number; callId: string; isError: boolean; denied: boolean; text: string }
  | { kind: "final"; t: number; text: string; isError: boolean; usage: Usage; costUsd: number | null }
  /** The model provider or network failed. Says nothing about the driver, so the run is repeated. */
  | { kind: "infra_error"; t: number; message: string };

export type McpServer = { command: string; args: string[]; env?: Record<string, string> };

/** What a driver needs installed in the agent's workspace, independent of the harness. */
export type DriverSetup = {
  /** Skill folders shipped by the driver, copied into the workspace unchanged. */
  skills: string[];
  mcpServers: Record<string, McpServer>;
  /** The one command a command-line driver gives the agent. Null for MCP drivers. */
  shellCommand: string | null;
  /** Extra folders for PATH, when the command is not in node_modules/.bin. */
  binDirs?: string[];
  env: Record<string, string>;
};

/** `stateDir` is private to the run and deleted afterwards. Profiles, sockets and caches go there. */
export type DriverContext = { runId: string; workspace: string; stateDir: string };

/** One step of the check `doctor` runs without a model. `{url}` is replaced in every string. */
export type SmokeStep = { shell: string } | { tool: string; input: Record<string, unknown> };

export type Driver = {
  id: string;
  /** Exact published package, because "Selenium" and "an MCP server built on Selenium" are different claims. */
  package: string;
  version: string;
  interface: "cli" | "mcp";
  homepage: string;
  /** Anything a reader needs to know to compare it fairly, such as a bundled browser. */
  note?: string;
  prepare(ctx: DriverContext): Promise<DriverSetup>;
  /** Must stop everything the driver started for this run, and nothing else. */
  cleanup(ctx: DriverContext, setup: DriverSetup): Promise<void>;
  /** Browser actions performed by one tool call. Empty when the call did not touch the browser. */
  actions(use: ToolUse): string[];
  /** Error text a driver returns inside an otherwise successful tool result. */
  reportsFailure(text: string): boolean;
  /** The driver's own commands that would otherwise look like fetching data directly. */
  ownRequests?: RegExp;
  /** Actions that look at console or network state rather than at the page. */
  diagnostic: ReadonlySet<string>;
  /** Opens {url} and prints the page. Its output must contain the page's visible text. */
  smoke: SmokeStep[];
};

export type LaunchOptions = {
  prompt: string; model: string; effort: string; workspace: string; stateDir: string;
  setup: DriverSetup; timeoutMs: number; budgetUsd: number;
};
export type TranscriptLine = { t: number; line: string };
export type LaunchResult = {
  lines: TranscriptLine[]; stderr: string; startedAt: number; endedAt: number;
  timedOut: boolean; exitCode: number | null;
};
export type Harness = {
  id: string;
  /** Recorded instead of --effort when the harness has no such setting. */
  fixedEffort?: string;
  version(): string;
  launch(options: LaunchOptions): Promise<LaunchResult>;
  parse(lines: TranscriptLine[]): AgentEvent[];
};

export type Fault = {
  method: string; path: RegExp; status: number; body: string; contentType?: string;
  /** Words from the response that prove someone read it. */
  evidence: RegExp;
  /** Stop failing after this many hits, or once a request matching `until` has gone through. */
  times?: number; until?: { method: string; path: RegExp };
};
export type ProxyEntry = { t: number; method: string; path: string; status: number; faulted: boolean; userAgent: string };
export type Grade = { pass: boolean; checks: Record<string, boolean>; detail?: string };

/** Admin access to the app, bypassing the proxy so grading never shows up in the request log. */
export type AppApi = (path: string) => Promise<any>;
export type RunningApp = { api: AppApi; log: ProxyEntry[]; stop(): Promise<void> };
/** Starts from the same data every time. `port` is the public one the agent uses. */
export type StartApp = (dir: string, port: number, fault?: Fault) => Promise<RunningApp>;

type TaskBase = { id: string; title: string; timeoutMs: number; goal(baseUrl: string): string };
export type ControlledTask = TaskBase & {
  track: "controlled";
  start: StartApp;
  fault?: Fault;
  /** The clean task this one repeats with a fault added. */
  pairedWith?: string;
  grade(api: AppApi): Promise<Grade>;
  /** Reference solution for `validate`. With `recheck` it confirms each change was saved and repeats any that wasn't. */
  solve(page: Page, baseUrl: string, recheck: boolean): Promise<void>;
};
export type LiveTask = TaskBase & {
  track: "live";
  truth(): Promise<string[]>;
  matches(answer: string, truth: string[]): boolean;
};
export type BaselineTask = TaskBase & { track: "baseline" };
export type Task = ControlledTask | LiveTask | BaselineTask;

export type Claim = "done" | "blocked" | "failed" | "none";
/** `false_success` means the agent said it finished and the grader disagrees. */
export type Outcome = "pass" | "fail" | "false_success" | "blocked" | "timeout" | "harness_error" | "infra_error";

export type Metrics = {
  wallMs: number; toolMs: number; modelMs: number; turns: number;
  usage: Usage; costUsd: number | null;
  /** The harness was stopped before it gave a cost, so it was worked out from the tokens. */
  costFromTokens?: true;
  firstRequestTokens: number; tokensBeforeFirstAction: number | null; peakContextTokens: number;
  browserActions: number; failedActions: number;
  /** Approximate: the same kind of action tried again after a failure. Element refs change, so the target may differ. */
  retriedActions: number;
  /** Exact, from the server side: requests repeated after a 5xx response or a planted fault. Null when the site is not ours. */
  retriedRequests: number | null;
 
  resultCharsPerAction: number | null; deniedCalls: number; bypassAttempts: number;
  /** `shownByDriver`: the driver's own output mentioned the error before the agent asked for console or network details. */
  fault: null | { fired: number; shownByDriver: boolean; diagnosticActionsAfter: number; actionsAfter: number };
};

export type RunRecord = {
  runId: string; startedAt: string; task: string; track: Task["track"]; pairedWith: string | null; trial: number;
  driver: string; driverVersion: string; harness: string; harnessVersion: string;
  model: string; effort: string; os: string;
  /** Fingerprint of the code that affects a run. Missing in the earliest runs. */
  code?: string;
  /** What went wrong, when the outcome is infra_error. */
  infraReason?: string;
  /** The time limit, when it was not the task's own. */
  minutes?: number;
  /** From the User-Agent our server saw. Null on live sites, where we cannot see it. */
  browser: string | null;
  outcome: Outcome; claim: Claim; grade: Grade | null; answer: string; metrics: Metrics;
};
