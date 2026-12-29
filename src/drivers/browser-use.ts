import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { CACHE, ROOT } from "../paths.ts";
import type { Driver, ToolUse } from "../types.ts";
import { killTree, launchChrome, VIEWPORT } from "./shared.ts";

const VENV = path.join(CACHE, "browser-use");
const BIN_DIR = path.join(VENV, process.platform === "win32" ? "Scripts" : "bin");
const distInfo = fs.globSync("{Lib,lib/python*}/site-packages/browser_use-*.dist-info", { cwd: VENV })[0];
const site = distInfo && path.join(VENV, path.dirname(distInfo));
const chromes = new Map<string, number>();

/** Installs the pinned Python packages with uv. The other drivers come from npm. */
export function installBrowserUse() {
  if (site) return;
  const uv = (...args: string[]) => {
    const { status, error } = spawnSync("uv", args, { stdio: "inherit" });
    if (status !== 0) throw new Error(`uv ${args[0]} failed${error ? ". Install uv from https://docs.astral.sh/uv/ and run setup again." : ""}`);
  };
  uv("venv", "--clear", "--python", "3.12", VENV);
  uv("pip", "install", "--python", VENV, "-r", path.join(ROOT, "browser-use-requirements.txt"));
}

const INVOKED = /(?:^|[;&|(\n]\s*|\b(?:do|then|else|time)\s+)(?:\w+=\S*\s+)*browser-use(?:\.exe)?(?:\s+--debug-clicks)?\s*(?=$|[<>|;&)\n]|\d>)/;
const HELPERS = ["new_tab", "goto_url", "close_tab", "switch_tab", "activate_tab", "release_tabs", "list_tabs", "current_tab",
  "ensure_real_tab", "iframe_target", "page_info", "capture_screenshot", "click_at_xy", "type_text", "fill_input", "press_key",
  "dispatch_key", "scroll", "upload_file", "js", "wait_for_load", "wait_for_element", "wait_for_network_idle", "drain_events"];
const CALLS = new RegExp(String.raw`(?<![\w.])(?:cdp\(\s*["']([\w.]+)["']|(${HELPERS.join("|")})\()`, "g");

/**
 * Starts the daemon. --window-size includes the window frame, so the window is grown until the page itself has the right size.
 * The tab is shown because headless Chrome never answers a hidden tab's screenshot, which would cost the agent 10 seconds.
 */
const START = `
tab = activate_tab(current_tab())
frame = js("[outerWidth - innerWidth, outerHeight - innerHeight]")
cdp("Browser.setWindowBounds", windowId=cdp("Browser.getWindowForTarget", targetId=tab)["windowId"],
  bounds={"width": ${VIEWPORT.width} + frame[0], "height": ${VIEWPORT.height} + frame[1]})
print(list_browsers())
`;

/** One action per helper call in the script text, so a call inside a loop counts once. `cdp` calls are named by CDP method. */
function scriptActions(use: ToolUse): string[] {
  if (use.kind !== "shell" || !INVOKED.test(use.command)) return [];
  const found = [...use.command.replace(/^\s*#.*$/gm, "").matchAll(CALLS)].map((m) => (m[1] ?? m[2])!);
  return found.length ? found : ["script"];
}

export const browserUse: Driver = {
  id: "browser-use", package: "browser-use",
  version: site ? /^Version: (.+)$/m.exec(fs.readFileSync(path.join(VENV, distInfo, "METADATA"), "utf8"))![1]!.trim() : "not installed",
  interface: "cli", homepage: "https://github.com/browser-use/browser-use",
  note: "Attached to a separate headless Chrome that is already running, instead of the user's own Chrome, which is its default. The window is resized over CDP before the agent starts. The first screenshot in each tab after the first takes about 10 seconds, because the tab is hidden.",
  async prepare({ runId, workspace, stateDir }) {
    if (!site) throw new Error(`browser-use is not installed in ${VENV}`);
    const chrome = await launchChrome(path.join(stateDir, "chrome"));
    chromes.set(runId, chrome.pid);
    const env = {
      BU_CDP_WS: chrome.wsUrl, BH_OWNER: "default",
      BH_HOME: path.join(stateDir, "harness"), BROWSER_USE_CONFIG_DIR: path.join(stateDir, "config"),
      BH_RUNTIME_DIR: stateDir, // Holds a Unix socket, whose path must stay short.
      BH_TMP_DIR: path.join(workspace, ".browser-use"), // Screenshots go here, and the agent can only read its workspace.
      ANONYMIZED_TELEMETRY: "false", BROWSER_USE_NO_UPDATE_CHECK: "1", BROWSER_USE_API_KEY: "",
      BROWSER_USE_CLOUD_API_URL: "http://127.0.0.1:9", // A closed port, so that `login` fails instead of opening a sign-in page.
      BU_MODEL_CODE: "1", // The skill asks for a feedback message after every use, which is sent even with telemetry off.
    };
    const started = spawnSync(path.join(BIN_DIR, "browser-use"), {
      cwd: workspace, env: { ...process.env, ...env }, input: START, encoding: "utf8", timeout: 60_000, windowsHide: true,
    });
    if (!started.stdout?.includes(`'endpoint': '${new URL(chrome.cdpUrl).host}'`)) {
      killTree(chrome.pid);
      throw new Error(`browser-use did not attach to its own Chrome: ${started.error ?? started.stdout + started.stderr}`);
    }
    return {
      skills: [path.join(site, "browser_use/skills/browser-use")], mcpServers: {}, shellCommand: "browser-use", binDirs: [BIN_DIR],
      // Without a running daemon the CLI looks for the user's own Chrome. This makes it fail instead.
      env: { ...env, BH_REQUIRE_EXISTING_DAEMON: "1" },
    };
  },
  async cleanup({ runId }) {
    killTree(chromes.get(runId)!); // The daemon exits when its browser connection closes.
    chromes.delete(runId);
  },
  actions: scriptActions,
  reportsFailure: (text) => /^Traceback \(most recent call last\):|^browser-use: /m.test(text),
  diagnostic: new Set(["drain_events", "Log.enable", "Runtime.enable", "Network.enable", "Network.getResponseBody", "Network.getRequestPostData"]),
  smoke: [{ shell: `browser-use <<'PY'\nnew_tab("{url}")\nwait_for_load()\nprint(js("document.body.innerText"))\nPY` }],
};
