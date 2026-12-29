import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Driver } from "../types.ts";
import { chromePath, cliActions, expandHelpers, inPackage, packageVersion, VIEWPORT } from "./shared.ts";

/** Chrome's window frame on Windows, which counts toward --window-size. `set viewport` would only cover one session. */
const FRAME = process.platform === "win32" ? { width: 18, height: 96 } : { width: 0, height: 0 };
/** Subcommands that print help or manage the tool and never reach a page. */
const NOT_BROWSER = new Set(["skills", "session", "doctor", "install", "profiles", "help"]);

export const agentBrowser: Driver = {
  id: "agent-browser", package: "agent-browser", version: packageVersion("agent-browser"),
  interface: "cli", homepage: "https://github.com/vercel-labs/agent-browser",
  note: "The installed skill is a short stub that tells the agent to load the real guide with `agent-browser skills get core`. Uses installed Chrome; its default is Chrome for Testing.",
  async prepare({ workspace, stateDir, runId }) {
    // An explicit config file replaces the user's ~/.agent-browser/config.json.
    const config = path.join(stateDir, "agent-browser.json");
    fs.writeFileSync(config, "{}");
    return {
      skills: [inPackage("agent-browser/skills/agent-browser")], mcpServers: {}, shellCommand: "agent-browser",
      env: {
        AGENT_BROWSER_CONFIG: config,
        AGENT_BROWSER_SOCKET_DIR: path.join(stateDir, "agent-browser"),
        // The skill tells agents to pick their own --session name. On Windows the daemon's port comes from that name plus the namespace.
        AGENT_BROWSER_NAMESPACE: runId,
        AGENT_BROWSER_SESSION: runId,
        AGENT_BROWSER_EXECUTABLE_PATH: chromePath(),
        AGENT_BROWSER_ARGS: `--window-size=${VIEWPORT.width + FRAME.width},${VIEWPORT.height + FRAME.height}`,
        AGENT_BROWSER_FLOWS_DIR: path.join(stateDir, "flows"),
        // The default is in the home folder, where the agent may not read.
        AGENT_BROWSER_SCREENSHOT_DIR: path.join(workspace, "screenshots"),
        AGENT_BROWSER_NO_VERSION_CHECK: "1",
        AI_GATEWAY_API_KEY: "",
      },
    };
  },
  async cleanup({ workspace }, setup) {
    // Every session, because the agent names its own. The socket folder limits this to the run.
    spawnSync(process.execPath, [inPackage("agent-browser/bin/agent-browser.js"), "close", "--all"], {
      cwd: workspace, env: { ...process.env, ...setup.env }, timeout: 20_000,
    });
  },
  actions(use) {
    if (use.kind !== "shell") return [];
    // `--session <name>` would otherwise be read as the subcommand.
    const command = expandHelpers(use.command).replace(/\s--(?:session|namespace|engine)(?:=|\s+)(?:"[^"]*"|'[^']*'|\S+)/g, "");
    return cliActions({ kind: "shell", command }, "agent-browser").filter((a) => !NOT_BROWSER.has(a));
  },
  // `errors` lists the page's own errors as "✗ Error: ...". Those are findings, not failed commands.
  reportsFailure: (text) => /^(?:✗ (?!\w*Error\b)|Unknown command: )/m.test(text),
  diagnostic: new Set(["console", "errors", "network"]),
  smoke: [{ shell: "agent-browser open {url}" }, { shell: "agent-browser snapshot" }],
};
