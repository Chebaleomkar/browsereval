import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NODE_MODULES } from "../paths.ts";
import type { ToolUse } from "../types.ts";

/** Every driver gets the same window size, headless, with an empty profile. */
export const VIEWPORT = { width: 1280, height: 720 };

export const packageVersion = (name: string): string =>
  JSON.parse(fs.readFileSync(path.join(NODE_MODULES, name, "package.json"), "utf8")).version;
export const inPackage = (...parts: string[]) => path.join(NODE_MODULES, ...parts);

/** Subcommands of `binary` in a shell command, including chained, piped and looped ones. */
/**
 * Agents shorten a command with a shell variable or function, such as ab(){ agent-browser --session t1 "$@"; }.
 * This writes the full command back wherever the short form is used, with its first argument in place.
 */
export function expandHelpers(script: string): string {
  let text = script;
  for (const [definition, name, double, single] of script.matchAll(/(?<=^|[;&\s])(\w+)=(?:"(\w[^"]* [^"]*)"|'(\w[^']* [^']*)')/g)) {
    text = text.replace(definition, "").replace(new RegExp(`\\$(?:${name}|\\{${name}\\})(?=\\s)`, "g"), () => (double ?? single)!);
  }
  const helper = /(?<=^|[;&\s])(\w+)\s*\(\)\s*\{([\s\S]*?)(?:;|\n)\s*\}/;
  for (let found = helper.exec(text); found; found = helper.exec(text)) {
    const [definition, name, body] = found;
    const call = new RegExp(`(^|[;&|(\\n]\\s*|\\b(?:do|then|else)\\s+)${name}(?:[ \\t]+('[^']*'|"(?:\\\\.|[^"\\\\])*"|[^\\s;&|)]+))?(?=[\\s;&|)]|$)`, "g");
    text = text.replace(definition, "").replace(call, (_, before: string, first = "") =>
      before + body!.trim().replace(/(?:(?<!\\)")?\$(?:1|@|\*)"?|\$\{1\}/g, () => first.replace(/^(['"])([\s\S]*)\1$/, "$2")));
  }
  return text;
}

export function cliActions(use: ToolUse, binary: string): string[] {
  if (use.kind !== "shell") return [];
  const pattern = new RegExp(`(?:^|[;&|(\\n]\\s*|\\b(?:do|then|else)\\s+)${binary}(?:\\.exe)?\\s+((?:-\\S+\\s+)*)([a-z][\\w-]*)`, "g");
  return [...expandHelpers(use.command).matchAll(pattern)].map((m) => m[2]!);
}
export const mcpActions = (use: ToolUse, server: string): string[] => (use.kind === "mcp" && use.server === server ? [use.tool] : []);

/** Path of the installed stable Chrome. */
export function chromePath(): string {
  const candidates = process.platform === "win32"
    ? [process.env["PROGRAMFILES"], process.env["PROGRAMFILES(X86)"], process.env["LOCALAPPDATA"]].map((d) => path.join(d ?? "", "Google/Chrome/Application/chrome.exe"))
    : process.platform === "darwin" ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
      : ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/opt/google/chrome/chrome"];
  const found = candidates.find((c) => fs.existsSync(c));
  if (!found) throw new Error("Google Chrome is not installed");
  return found;
}

export function killTree(pid: number) {
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"]);
  else try { process.kill(-pid, "SIGKILL"); } catch { /* already exited */ }
}

/** A throwaway headless Chrome for drivers that can only attach. Never the user's own browser. */
export async function launchChrome(profileDir: string): Promise<{ pid: number; cdpUrl: string; wsUrl: string }> {
  fs.mkdirSync(profileDir, { recursive: true });
  const child = spawn(chromePath(), [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profileDir}`, "--no-first-run", "--no-default-browser-check",
    `--window-size=${VIEWPORT.width},${VIEWPORT.height}`, "about:blank",
  ], { stdio: "ignore", detached: process.platform !== "win32", windowsHide: true });
  const portFile = path.join(profileDir, "DevToolsActivePort");
  for (let i = 0; i < 150; i++) {
    const [port, wsPath] = fs.existsSync(portFile) ? fs.readFileSync(portFile, "utf8").split("\n") : [];
    if (port && wsPath) return { pid: child.pid!, cdpUrl: `http://127.0.0.1:${port}`, wsUrl: `ws://127.0.0.1:${port}${wsPath}` };
    await new Promise((r) => setTimeout(r, 100));
  }
  killTree(child.pid!);
  throw new Error("Chrome did not open a debugging port");
}
