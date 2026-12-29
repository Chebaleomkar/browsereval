import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import type { Driver } from "../types.ts";
import { cliActions, inPackage, packageVersion, VIEWPORT } from "./shared.ts";

const SCRIPT = inPackage("chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools.js");
const NOT_BROWSER = new Set(["start", "stop", "status"]);

function run(args: string[], cwd: string, env: Record<string, string>) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, ...args], { cwd, env: { ...process.env, ...env }, encoding: "utf8", timeout: 30_000 });
  if (status !== 0) throw new Error(`chrome-devtools ${args[0]}: ${stdout}${stderr}`);
}

export const chromeDevtoolsCli: Driver = {
  id: "chrome-devtools-cli", package: "chrome-devtools-mcp", version: packageVersion("chrome-devtools-mcp"),
  interface: "cli", homepage: "https://github.com/ChromeDevTools/chrome-devtools-mcp",
  note: "The command-line tool from the chrome-devtools-mcp package. It has no window size option, so Chrome is started and resized before the run, which saves it the browser start-up time.",
  async prepare({ workspace, stateDir, runId }) {
    const env = {
      CHROME_DEVTOOLS_SESSION_ID: createHash("sha256").update(runId).digest("hex").slice(0, 32),
      CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: "1",
      XDG_RUNTIME_DIR: stateDir, // Where it records its background process. OpenCode runs have another temp folder than this function.
    };
    run(["start", "--headless", "--isolated", "--no-usage-statistics", "--no-performance-crux"], workspace, env);
    run(["resize_page", "1", String(VIEWPORT.width), String(VIEWPORT.height)], workspace, env);
    return { skills: [inPackage("chrome-devtools-mcp/skills/chrome-devtools-cli")], mcpServers: {}, shellCommand: "chrome-devtools", env };
  },
  async cleanup({ workspace }, setup) { run(["stop"], workspace, setup.env); },
  actions: (use) => cliActions(use, "chrome-devtools").filter((a) => !NOT_BROWSER.has(a)),
  reportsFailure: (text) => /^Error: /m.test(text),
  diagnostic: new Set(["list_console_messages", "get_console_message", "list_network_requests", "get_network_request"]),
  smoke: [{ shell: 'chrome-devtools navigate_page 1 --url "{url}"' }, { shell: "chrome-devtools take_snapshot 1" }],
};
