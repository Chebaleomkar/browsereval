import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { ensureSeed, freePort } from "./env/gitea.ts";
import { tasks } from "./tasks/index.ts";
import type { ControlledTask, Grade, LiveTask, RunningApp } from "./types.ts";

type Check = { name: string; ok: boolean; note: string };
const failing = (g: Grade) => Object.entries(g.checks).filter(([, ok]) => !ok).map(([name]) => name).join(", ") || "none";

async function controlled(task: ControlledTask, mode: "untouched" | "solved" | "no-recheck"): Promise<Check> {
  const name = `${task.id}: ${mode}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "browsereval-validate-"));
  const port = await freePort();
  let app: RunningApp | undefined;
  try {
    app = await task.start(path.join(dir, "app"), port, task.fault);
    if (mode !== "untouched") {
      const browser = await chromium.launch({ channel: "chrome" });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(15_000);
        await task.solve(page, `http://localhost:${port}`, mode === "solved");
      } finally { await browser.close(); }
    }
    const grade = await task.grade(app.api);
    const fired = app.log.filter((e) => e.faulted).length;
    const faultOk = mode === "untouched" ? fired === 0 : (task.fault ? fired > 0 && fired <= (task.fault.times ?? Infinity) : fired === 0);
    return { name, ok: grade.pass === (mode === "solved") && faultOk, note: `failing checks: ${failing(grade)}; faults fired: ${fired}` };
  } catch (error) {
    return { name, ok: false, note: String(error) };
  } finally {
    await app?.stop();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

async function live(task: LiveTask): Promise<Check> {
  try {
    const truth = await task.truth();
    const ok = truth.length > 0 && truth.every((t) => task.matches(t, truth)) && !task.matches("", truth) && !task.matches("wrong 0.0.0", truth);
    return { name: `${task.id}: answer check`, ok, note: `current answer: ${truth.join(" or ")}` };
  } catch (error) {
    return { name: `${task.id}: answer check`, ok: false, note: String(error) };
  }
}

/** Proves, without spending any model tokens, that each task is solvable and its grader tells right from wrong. */
export async function validate(): Promise<boolean> {
  await ensureSeed();
  const checks = await Promise.all(Object.values(tasks).flatMap((task) =>
    task.track === "live" ? [live(task)]
      : task.track === "controlled"
        ? [controlled(task, "untouched"), controlled(task, "solved"), ...(task.fault ? [controlled(task, "no-recheck")] : [])]
        : []));
  for (const { name, ok, note } of checks) console.log(`${ok ? "ok  " : "FAIL"} ${name} (${note})`);
  return checks.every((c) => c.ok);
}
