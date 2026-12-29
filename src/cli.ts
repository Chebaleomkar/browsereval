#!/usr/bin/env node
import { parseArgs } from "node:util";
import path from "node:path";
import { checkDriver } from "./doctor.ts";
import { installBrowserUse } from "./drivers/browser-use.ts";
import { drivers } from "./drivers/index.ts";
import { ensureSeed, installGitea } from "./env/gitea.ts";
import { publish } from "./publish.ts";
import { writeReport } from "./report.ts";
import { runBatch } from "./run.ts";
import { tasks } from "./tasks/index.ts";
import { validate } from "./validate.ts";

const USAGE = `Usage: node src/cli.ts <command>

  setup                 Download Gitea, install browser-use and build the seed data
  validate              Check every task and grader without using a model
  doctor [--drivers]    Open a test page with each driver, without using a model
  run [options]         Run the benchmark and write a report
  publish <out> <dir>.. Write the leaderboard page, results and cleaned traces
  report <results-dir>  Rebuild a report from saved runs

Options for run:
  --drivers  ${Object.keys(drivers).join(",")}
  --tasks    ${Object.keys(tasks).join(",")}
  --trials   Runs per task and driver (default 5)
  --model    Full model ID (default claude-sonnet-5-6)
  --effort   Reasoning effort (default medium)
  --budget   Dollar limit for each run (default 2)
  --minutes  Time limit for each run, for slow model providers (default: the task's own)
  --harness  claude-code or opencode (default claude-code)
  --port     Port the test apps use (default 3300)
  --name     Name of the results directory (default: current time)`;

const { values, positionals: [command, target, ...rest] } = parseArgs({
  allowPositionals: true,
  options: {
    drivers: { type: "string", default: Object.keys(drivers).join(",") },
    tasks: { type: "string", default: Object.values(tasks).filter((t) => t.track !== "baseline").map((t) => t.id).join(",") },
    trials: { type: "string", default: "5" },
    harness: { type: "string", default: "claude-code" },
    model: { type: "string", default: "claude-sonnet-5-6" },
    effort: { type: "string", default: "medium" },
    budget: { type: "string", default: "2" },
    minutes: { type: "string" },
    port: { type: "string", default: "3300" },
    name: { type: "string", default: new Date().toISOString().replace(/[:.]/g, "-") },
  },
});

if (command === "setup") {
  await installGitea();
  await ensureSeed();
  installBrowserUse();
  console.log("Ready.");
} else if (command === "validate") {
  process.exitCode = (await validate()) ? 0 : 1;
} else if (command === "doctor") {
  // One at a time, because each check looks for processes the driver left behind.
  for (const id of values.drivers.split(",")) {
    const driver = drivers[id];
    if (!driver) throw new Error(`Unknown driver "${id}"`);
    const { ok, note } = await checkDriver(driver);
    console.log(`${ok ? "ok  " : "FAIL"} ${id} ${driver.version} (${note})`);
    if (!ok) process.exitCode = 1;
  }
} else if (command === "run") {
  const trials = Number(values.trials), budgetUsd = Number(values.budget);
  if (!Number.isInteger(trials) || trials < 1 || !(budgetUsd > 0)) throw new Error("--trials must be a positive integer and --budget a positive number");
  if (values.minutes !== undefined && !(Number(values.minutes) > 0)) throw new Error("--minutes must be a positive number");
  const dir = await runBatch({
    drivers: values.drivers.split(","), tasks: values.tasks.split(","), trials, harness: values.harness,
    model: values.model, effort: values.effort, budgetUsd, name: values.name, port: Number(values.port),
    ...(values.minutes !== undefined && { minutes: Number(values.minutes) }),
  });
  console.log(`Report: ${writeReport(dir)}`);
} else if (command === "publish" && target && rest.length) {
  console.log(`Leaderboard: ${path.join(publish(rest.map((dir) => path.resolve(dir)), path.resolve(target)), "index.html")}`);
} else if (command === "report" && target) {
  console.log(`Report: ${writeReport(path.resolve(target))}`);
} else {
  console.log(USAGE);
  process.exitCode = command ? 1 : 0;
}
