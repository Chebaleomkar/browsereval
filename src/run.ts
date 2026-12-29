import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { drivers } from "./drivers/index.ts";
import { ensureSeed } from "./env/gitea.ts";
import { claudeCode } from "./harness/claude-code.ts";
import { openCode } from "./harness/opencode.ts";
import { computeMetrics, inputTokens, parseAnswer, parseClaim } from "./metrics.ts";
import { RESULTS, ROOT, RUNS } from "./paths.ts";
import { promptFor, tasks } from "./tasks/index.ts";
import type { AgentEvent, Claim, Driver, Grade, Harness, Outcome, ProxyEntry, RunRecord, Task } from "./types.ts";

export const harnesses: Record<string, Harness> = { [claudeCode.id]: claudeCode, [openCode.id]: openCode };

export type BatchOptions = {
  drivers: string[]; tasks: string[]; trials: number; harness: string;
  model: string; effort: string; budgetUsd: number; name: string; port: number; minutes?: number;
};

function pickAll<T>(registry: Record<string, T>, ids: string[], what: string): T[] {
  return ids.map((id) => registry[id] ?? (() => { throw new Error(`Unknown ${what} "${id}". Available: ${Object.keys(registry).join(", ")}`); })());
}

export function decideOutcome(run: { timedOut: boolean; crashed: boolean; claim: Claim; pass: boolean; infra: boolean }): Outcome {
  // Checked first: waiting for a lost connection would count as the driver's time, even if the task was finished.
  if (run.infra) return "infra_error";
  if (run.pass) return "pass";
  if (run.timedOut) return "timeout";
  if (run.crashed) return "harness_error";
  if (run.claim === "blocked") return "blocked";
  return run.claim === "done" ? "false_success" : "fail";
}

/** The account has run out, so trying again soon can't work. Short throttling, which is "not your usage limit", can. */
export const outOfQuota = (reason: string) => /^provider\.quota|usage limit|hit your .*limit|limit reached|free-limit|credit balance|out of .*(usage|credits)/i.test(reason) && !/not your usage limit/i.test(reason);

/** Why the provider, not the driver, spoiled the run. Running out of quota wins, because the retries before it say nothing. */
export function infraReasonOf(events: AgentEvent[]): string | undefined {
  const reasons = events.filter((e) => e.kind === "infra_error").map((e) => e.message);
  return reasons.find(outOfQuota) ?? reasons[0] ?? (events.some((e) => e.kind === "model") ? undefined : "The model never answered");
}

/** The browser that made most requests, as our own server saw it. */
function browserSeen(log: ProxyEntry[]): string | null {
  const counts = new Map<string, number>();
  for (const { userAgent } of log) {
    const name = /(?:Headless)?Chrome\/[\d.]+|Firefox\/[\d.]+/.exec(userAgent)?.[0];
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Windows can hold a closed browser's files for a while, so folders that can't be deleted yet are retried after later runs. */
const leftovers = new Set<string>();
function sweep() {
  for (const dir of leftovers) {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); leftovers.delete(dir); } catch { /* retried by the next sweep */ }
  }
}

/** Everything that can change what an agent experiences, so runs made by different code can be told apart. */
const CODE = (() => {
  const files = fs.globSync(["src/{drivers,env,harness,tasks}/**/*.ts", "src/{run,shell-policy,clock}.ts", "package-lock.json", "browser-use-requirements.txt"], { cwd: ROOT }).sort();
  const hash = createHash("sha256");
  for (const file of files) hash.update(file.replaceAll("\\", "/")).update(fs.readFileSync(path.join(ROOT, file), "utf8").replaceAll("\r\n", "\n"));
  return hash.digest("hex").slice(0, 12);
})();

type Context = BatchOptions & { harnessImpl: Harness; harnessVersion: string; outDir: string };

async function runOne(task: Task, driver: Driver, trial: number, ctx: Context): Promise<RunRecord> {
  const runId = `${task.id}-${driver.id}-${trial}-${randomBytes(3).toString("hex")}`;
  // Outside the repository, so the agent cannot read the tasks and graders.
  fs.mkdirSync(RUNS, { recursive: true });
  const dir = fs.mkdtempSync(path.join(RUNS, "agent-"));
  const workspace = path.join(dir, "workspace"), stateDir = path.join(dir, "state");
  fs.mkdirSync(workspace);
  fs.mkdirSync(stateDir);
  const driverCtx = { runId, workspace, stateDir };
  const baseUrl = `http://localhost:${ctx.port}`;
  const runDir = path.join(ctx.outDir, runId);
  fs.mkdirSync(runDir, { recursive: true });
  const app = task.track === "controlled" ? await task.start(path.join(dir, "app"), ctx.port, task.fault) : null;
  try {
    const truthBefore = task.track === "live" ? await task.truth() : [];
    const setup = await driver.prepare(driverCtx);
    const result = await ctx.harnessImpl.launch({
      prompt: promptFor(task, baseUrl), model: ctx.model, effort: ctx.effort, workspace, stateDir, setup, timeoutMs: ctx.minutes ? ctx.minutes * 60_000 : task.timeoutMs, budgetUsd: ctx.budgetUsd,
    }).finally(() => driver.cleanup(driverCtx, setup));

    fs.writeFileSync(path.join(runDir, "transcript.jsonl"), result.lines.map((l) => JSON.stringify(l)).join("\n"));
    if (result.stderr) fs.writeFileSync(path.join(runDir, "stderr.txt"), result.stderr);
    if (app) fs.writeFileSync(path.join(runDir, "requests.jsonl"), app.log.map((e) => JSON.stringify(e)).join("\n"));

    const events = ctx.harnessImpl.parse(result.lines);
    const final = events.findLast((e) => e.kind === "final");
    const text = final?.text ?? "";
    const claim = parseClaim(text), answer = parseAnswer(text);
    let grade: Grade | null = null;
    if (task.track === "controlled") grade = await task.grade(app!.api);
    if (task.track === "live") {
      // The page may change mid-run, so the answer from either end of the run is right.
      const truth = [...new Set([...truthBefore, ...(await task.truth())])];
      grade = { pass: task.matches(answer, truth), checks: { answer: task.matches(answer, truth) }, detail: `expected ${truth.join(" or ")}` };
    }
    const metrics = computeMetrics(events, driver, result, app?.log ?? null, (task.track === "controlled" && task.fault) || null);
    const infraReason = infraReasonOf(events);
    const record: RunRecord = {
      runId, startedAt: new Date(result.startedAt).toISOString(), task: task.id, track: task.track,
      pairedWith: task.track === "controlled" ? task.pairedWith ?? null : null, trial,
      driver: driver.id, driverVersion: driver.version, harness: ctx.harnessImpl.id, harnessVersion: ctx.harnessVersion,
      model: ctx.model, effort: ctx.harnessImpl.fixedEffort ?? ctx.effort, code: CODE, browser: app ? browserSeen(app.log) : null, os: `${os.platform()} ${os.release()}`,
      outcome: decideOutcome({ timedOut: result.timedOut, crashed: !final || final.isError, claim, pass: grade?.pass ?? claim === "done", infra: !!infraReason }),
      claim, grade, answer, metrics, ...(infraReason && { infraReason }), ...(ctx.minutes && { minutes: ctx.minutes }),
    };
    fs.writeFileSync(path.join(runDir, "run.json"), JSON.stringify(record, null, 2));
    return record;
  } finally {
    await app?.stop();
    leftovers.add(dir);
    sweep();
  }
}

const MAX_ATTEMPTS = 4;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Safe to rerun after an interruption: finished runs are skipped. */
export async function runBatch(options: BatchOptions): Promise<string> {
  const [harnessImpl] = pickAll(harnesses, [options.harness], "harness") as [Harness];
  const chosenDrivers = pickAll(drivers, options.drivers, "driver");
  const chosenTasks = pickAll(tasks, options.tasks, "task");
  await ensureSeed();
  const outDir = path.join(RESULTS, options.name);
  fs.mkdirSync(outDir, { recursive: true });
  const ctx: Context = { ...options, harnessImpl, harnessVersion: harnessImpl.version(), outDir };
  const runsFile = path.join(outDir, "runs.jsonl");
  const key = (r: Pick<RunRecord, "task" | "driver" | "trial" | "harness" | "model">) => [r.task, r.driver, r.trial, r.harness, r.model].join("|");
  const finished = new Set(fs.existsSync(runsFile)
    ? fs.readFileSync(runsFile, "utf8").split("\n").filter(Boolean).map((l) => key(JSON.parse(l))) : []);

  // One run at a time: parallel runs would compete for CPU and rate limits and spoil the timings.
  for (let trial = 1; trial <= options.trials; trial++) {
    for (const [index, task] of chosenTasks.entries()) {
      const shift = (trial + index * 3) % chosenDrivers.length;
      for (const driver of [...chosenDrivers.slice(shift), ...chosenDrivers.slice(0, shift)]) {
        if (finished.has(key({ task: task.id, driver: driver.id, trial, harness: options.harness, model: options.model }))) continue;
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          const record = await runOne(task, driver, trial, ctx);
          const { metrics: m } = record;
          console.log(`${record.outcome.padEnd(13)} ${task.id} / ${driver.id} #${trial}  ${(m.wallMs / 1000).toFixed(0)}s  ${m.turns} turns  ${inputTokens(m.usage)} in  ${m.usage.output} out  $${m.costUsd?.toFixed(3) ?? "?"}`);
          // A provider failure says nothing about the driver, so it is logged apart and the run is repeated.
          fs.appendFileSync(record.outcome === "infra_error" ? path.join(outDir, "infra-errors.jsonl") : runsFile, JSON.stringify(record) + "\n");
          if (record.outcome !== "infra_error") break;
          if (outOfQuota(record.infraReason ?? "")) throw new Error(`Stopped: ${record.infraReason}\nRun the same command again later. Finished runs are kept.`);
          if (attempt < MAX_ATTEMPTS) await pause(60_000 * attempt);
        }
      }
    }
  }
  sweep();
  for (const dir of leftovers) console.warn(`Could not delete ${dir}`);
  return outDir;
}
