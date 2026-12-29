import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Driver, ToolUse } from "../types.ts";
import { chromePath, inPackage, packageVersion } from "./shared.ts";

const INVOKED = /(?:^|[;&|(\n]\s*|\b(?:do|then|else|time)\s+)(?:\w+=\S*\s+)*dev-browser(?=\s|$)/;
const RUNS_SCRIPT = /\bdev-browser\b[^|;&\n]*(?:<|\s(?:-e|--eval|run)\b)/;
/** Puppeteer calls that only read or set local state. */
const LOCAL = new Set(["url", "off", "isClosed", "viewport", "browser", "frames", "mainFrame", "setDefaultTimeout", "setDefaultNavigationTimeout"]);

/** One action per call on a page object in the script text, so a call inside a loop counts once. */
function scriptActions(use: ToolUse): string[] {
  if (use.kind !== "shell" || !INVOKED.test(use.command)) return [];
  const pages = [...use.command.matchAll(/(\w+)\s*=\s*await\s+browser\.(?:getPage|newPage)\(/g)].map((m) => m[1]);
  const receivers = [...pages, String.raw`browser\.(?:getPage|newPage)\([^)]*\)\)`].join("|");
  const calls = new RegExp(String.raw`(?<![\w.])(?:(?:${receivers})\.(?:(?:keyboard|mouse)\.)?([\w$]+)\(\s*(?:["'](\w+)["'])?|browser\.(listPages|closePage)\()`, "g");
  const found = [...use.command.matchAll(calls)].flatMap(([, method, argument, browserCall]) => {
    if (browserCall) return [browserCall];
    if (method === "on" || method === "once") return argument && argument !== "dialog" ? [`on:${argument}`] : [];
    return LOCAL.has(method!) ? [] : [method!];
  });
  return found.length || !RUNS_SCRIPT.test(use.command) ? found : ["script"];
}

export const devBrowser: Driver = {
  id: "dev-browser", package: "dev-browser", version: packageVersion("dev-browser"),
  interface: "cli", homepage: "https://github.com/SawyerHood/dev-browser",
  note: "No Windows build. Uses the installed Chrome.",
  async prepare({ workspace, stateDir }) {
    // Checked here so that a missing binary fails before any model is paid for.
    if (!fs.existsSync(inPackage("dev-browser/bin/dev-browser-bin"))) {
      throw new Error("dev-browser has no binary installed. It supports macOS and glibc Linux only; there, run `npm rebuild dev-browser`.");
    }
    // Screenshots are saved under this folder, and the agent can only read files in its workspace.
    const home = path.join(workspace, ".dev-browser");
    fs.mkdirSync(home);
    // The skill's commands do not pass --headless and the default is headed. Headless is always 1280x720.
    fs.writeFileSync(path.join(home, "config.json"), JSON.stringify({ headless: true, chrome: chromePath() }));
    return {
      skills: [inPackage("dev-browser/skills/dev-browser")], mcpServers: {}, shellCommand: "dev-browser",
      env: { DEV_BROWSER_HOME: home, DEV_BROWSER_SOCKET: path.join(stateDir, "daemon.sock") },
    };
  },
  async cleanup({ workspace }, setup) {
    spawnSync(process.execPath, [inPackage("dev-browser/bin/dev-browser.cjs"), "stop"], {
      cwd: workspace, env: { ...process.env, ...setup.env }, timeout: 20_000,
    });
  },
  actions: scriptActions,
  reportsFailure: (text) => /^\w*Error: [\s\S]*?^(?: +at <stdin>|\[page[ \]])/m.test(text),
  diagnostic: new Set(["on:console", "on:pageerror", "on:request", "on:requestfailed", "on:requestfinished", "on:response"]),
  smoke: [{ shell: `dev-browser <<'EOF'\nconst page = await browser.getPage("main");\nawait page.goto("{url}");\nawait page.snapshot()\nEOF` }],
};
