import type { Task } from "../types.ts";
import { giteaTasks } from "./gitea.ts";
import { labTasks } from "./lab.ts";
import { liveTasks } from "./live.ts";
import { MINUTE } from "./shared.ts";

const noop: Task = { id: "noop", title: "Do nothing", track: "baseline", timeoutMs: 2 * MINUTE, goal: () => "There is nothing to do. Do not use any tools." };

export const tasks: Record<string, Task> = Object.fromEntries(
  [noop, ...giteaTasks, ...labTasks, ...liveTasks].map((t) => [t.id, t]),
);

/** Word-for-word the same for every driver. Anything driver-specific belongs in that driver's own skill or config. */
export const promptFor = (task: Task, baseUrl: string) => `Complete this task with the browser automation tool that is set up in this environment.

Task: ${task.goal(baseUrl)}

Rules:
- Work through the web pages, as a person using a browser would. Do not call the site's API or fetch its data from scripts.
- Do the task yourself without asking questions. Nobody is available to answer.
- End your last message with exactly one of these lines:
  STATUS: DONE (you completed the task)
  STATUS: BLOCKED (the site refused access, for example with a bot check)
  STATUS: FAILED (you could not complete it)`;
