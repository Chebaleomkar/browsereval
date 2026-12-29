import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { now } from "../clock.ts";
import { killTree } from "../drivers/shared.ts";
import { BIN } from "../paths.ts";
import type { DriverSetup, LaunchResult } from "../types.ts";

/** What programs need to run. Everything else stays out, because an agent can print its variables and the output goes to the model provider. */
const NEEDED = /^(PATH|PATHEXT|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC|OS|PROGRAM(FILES|DATA|W6432).*|COMMONPROGRAM.*|(LOCAL)?APPDATA|ALLUSERSPROFILE|PUBLIC|USERPROFILE|HOME|HOMEDRIVE|HOMEPATH|USER|USERNAME|LOGNAME|TEMP|TMP|TMPDIR|LANG|LC_.*|TERM|SHELL|MSYSTEM|PROCESSOR_.*|NUMBER_OF_PROCESSORS|DISPLAY|WAYLAND_DISPLAY|XDG_.*|(HTTPS?|NO|ALL)_PROXY|SSL_CERT_.*|NODE_EXTRA_CA_CERTS)$/i;

export function childEnv(setup: DriverSetup, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => NEEDED.test(key)));
  const pathKey = Object.keys(env).find((key) => key.toUpperCase() === "PATH") ?? "PATH";
  return { ...env, ...setup.env, ...extra, [pathKey]: [...(setup.binDirs ?? []), BIN, env[pathKey] ?? ""].join(path.delimiter) };
}

/** On Windows plain `bash` can resolve to WSL, which has none of the drivers. */
export function gitBash(): string {
  if (process.platform !== "win32") return "bash";
  const git = spawnSync("where", ["git"], { encoding: "utf8" }).stdout.split(/\r?\n/)[0] ?? "";
  const found = [path.resolve(git, "../../bin/bash.exe"), "C:/Program Files/Git/bin/bash.exe"].find((p) => fs.existsSync(p));
  if (!found) throw new Error("Git Bash not found");
  return found;
}

/** npm installs commands on Windows as .cmd files, which cannot be started without a shell. Finds the program behind one. */
export function agentCommand(name: string): { command: string; prefix: string[] } {
  if (process.platform !== "win32") return { command: name, prefix: [] };
  const found = spawnSync("where", [name], { encoding: "utf8" }).stdout.split(/\r?\n/);
  const exe = found.find((f) => f.endsWith(".exe"));
  if (exe) return { command: exe, prefix: [] };
  const shim = found.find((f) => f.endsWith(".cmd"));
  const target = shim && /"%(?:~dp0|dp0%)\\([^"]+\.(exe|c?js))"/.exec(fs.readFileSync(shim, "utf8"));
  if (!shim || !target) throw new Error(`${name} is not installed`);
  const file = path.join(path.dirname(shim), target[1]!);
  return target[2] === "exe" ? { command: file, prefix: [] } : { command: process.execPath, prefix: [file] };
}

/** Null for anything that isn't a whole JSON object, such as the last line of a run that was cut off. */
export function parseLine(line: string): any {
  try { return line.startsWith("{") ? JSON.parse(line) : null; } catch { return null; }
}

export function copySkills(setup: DriverSetup, skillsDir: string) {
  for (const skill of setup.skills) fs.cpSync(skill, path.join(skillsDir, path.basename(skill)), { recursive: true });
}

export function runAgent(command: string, args: string[], options: { cwd: string; env: NodeJS.ProcessEnv; input: string; timeoutMs: number }): Promise<LaunchResult> {
  return new Promise((resolve, reject) => {
    const startedAt = now();
    const child = spawn(command, args, { cwd: options.cwd, env: options.env, detached: process.platform !== "win32", windowsHide: true });
    const lines: { t: number; line: string }[] = [];
    let stderr = "", timedOut = false;
    createInterface({ input: child.stdout }).on("line", (line) => lines.push({ t: now(), line }));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    const timer = setTimeout(() => { timedOut = true; killTree(child.pid!); }, options.timeoutMs);
    child.on("error", reject);
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({ lines, stderr, startedAt, endedAt: now(), timedOut, exitCode });
    });
    child.stdin.end(options.input);
  });
}
