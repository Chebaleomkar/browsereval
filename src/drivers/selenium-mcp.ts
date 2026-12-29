import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { CACHE } from "../paths.ts";
import type { Driver, McpServer } from "../types.ts";
import { inPackage, mcpActions, packageVersion } from "./shared.ts";

const DRIVER_CACHE = path.join(CACHE, "selenium");
const pidFile = (stateDir: string) => path.join(stateDir, "server.pid");

/** ChromeDriver for the installed Chrome. Selenium Manager downloads it here, before the run is timed. */
export function chromedriverPath(): string {
  const [dir, file] = process.platform === "win32" ? ["windows", "selenium-manager.exe"]
    : process.platform === "darwin" ? ["macos", "selenium-manager"]
      : [process.arch === "arm64" ? "linux-arm64" : "linux-x86_64", "selenium-manager"];
  const run = spawnSync(inPackage("selenium-webdriver/bin", dir!, file!),
    ["--browser", "chrome", "--skip-driver-in-path", "--cache-path", DRIVER_CACHE, "--avoid-stats", "--output", "json"], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(`Selenium Manager could not get ChromeDriver: ${run.stdout}${run.stderr}`);
  return JSON.parse(run.stdout).result.driver_path;
}

/** ChromeDriver puts each browser profile in the temp folder. Moving that into stateDir also marks this run's Chrome. */
export const headlessServer = (stateDir: string, script: string, env: Record<string, string>): McpServer => ({
  command: process.execPath, args: [path.join(import.meta.dirname, "force-headless.ts"), stateDir, script],
  env: { TEMP: stateDir, TMP: stateDir, TMPDIR: stateDir, ...env },
});

/** Processes of this run. Chrome and the server have stateDir on their command line; ChromeDriver is known by its parent. */
function runProcesses(stateDir: string): string[] {
  const server = fs.existsSync(pidFile(stateDir)) ? fs.readFileSync(pidFile(stateDir), "utf8") : "";
  const list = process.platform === "win32"
    ? spawnSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | ForEach-Object { \"$($_.ProcessId) $($_.ParentProcessId) $($_.CommandLine)\" }"], { encoding: "utf8", maxBuffer: 1 << 26 })
    : spawnSync("ps", ["-eo", "pid=,ppid=,args="], { encoding: "utf8", maxBuffer: 1 << 26 });
  if (list.status !== 0) throw new Error(`Could not list processes: ${list.stderr}`);
  const all = [...list.stdout.matchAll(/^\s*(\d+) +(\d+) (.*)/gm)].map(([, pid, parent, command]) => ({ pid: pid!, parent: parent!, command: command! }));
  // Windows soon gives a dead server's PID to another process, so a living parent has to be ours too.
  const reused = all.some((p) => p.pid === server && !p.command.includes(stateDir));
  return all.filter((p) => p.command.includes(stateDir) || (!reused && p.parent === server && p.command.includes(DRIVER_CACHE))).map((p) => p.pid);
}

/** The server, ChromeDriver and Chrome can all survive when the harness kills only the process it started. */
export async function stopWebDriver({ stateDir }: { stateDir: string }) {
  for (let i = 0; i < 10; i++) {
    const pids = runProcesses(stateDir);
    if (!pids.length) return;
    if (process.platform === "win32") spawnSync("taskkill", ["/F", ...pids.flatMap((pid) => ["/PID", pid])]);
    else for (const pid of pids) try { process.kill(Number(pid), "SIGKILL"); } catch { /* already exited */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Chrome or ChromeDriver of this run is still running");
}

export const seleniumMcp: Driver = {
  id: "selenium-mcp", package: "@angiejones/mcp-selenium", version: packageVersion("@angiejones/mcp-selenium"),
  interface: "mcp", homepage: "https://github.com/angiejones/mcp-selenium",
  note: "Installed Chrome, with ChromeDriver from Selenium Manager. The agent starts the browser; a pass-through forces headless and a 1280x720 page on that call, because the server has no setting for it, and ignores any profile folder the agent names.",
  async prepare({ stateDir }) {
    chromedriverPath();
    return {
      skills: [],
      mcpServers: {
        selenium: headlessServer(stateDir, inPackage("@angiejones/mcp-selenium/src/lib/server.js"), {
          SE_CACHE_PATH: DRIVER_CACHE, SE_SKIP_DRIVER_IN_PATH: "true", SE_OFFLINE: "true", SE_AVOID_STATS: "true",
        }),
      },
      shellCommand: null, env: {},
    };
  },
  cleanup: stopWebDriver,
  actions: (use) => mcpActions(use, "selenium"),
  reportsFailure: () => false,
  diagnostic: new Set(["diagnostics"]),
  smoke: [
    { tool: "start_browser", input: { browser: "chrome" } }, { tool: "navigate", input: { url: "{url}" } },
    { tool: "get_element_text", input: { by: "css", value: "body" } },
  ],
};
