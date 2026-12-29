// Usage: node force-headless.ts <state-dir> <server.js>
// Runs an MCP server unchanged, except for the tool calls that start a browser. They always ask for headless and the shared
// window size, and never use a profile or a running Chrome chosen by the agent, which could be the user's. Neither server
// has a setting for this, and only the agent makes those calls.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { VIEWPORT } from "./shared.ts";

/** Window frame plus, for Selenium, the "controlled by automated software" bar. Measured on Windows, so that the page itself gets the shared size. */
const frame = (width: number, height: number) => process.platform === "win32" ? { width: VIEWPORT.width + width, height: VIEWPORT.height + height } : VIEWPORT;
const WDIO = frame(18, 96), SELENIUM = frame(18, 152);

const [stateDir, script] = process.argv.slice(2) as [string, string];
// Both servers ignore the extra argument. It lets cleanup recognise the process.
const server = spawn(process.execPath, [script, stateDir], { stdio: ["pipe", "inherit", "inherit"], windowsHide: true });
fs.writeFileSync(path.join(stateDir, "server.pid"), String(server.pid));
server.on("exit", (code) => process.exit(code ?? 1));
server.stdin.on("error", () => {}); // The exit handler above reports a server that died.

const isObject = (value: unknown) => typeof value === "object" && value !== null && !Array.isArray(value);

/** Chrome then gets a new profile in stateDir, which is also how cleanup finds it. */
const dropProfile = (args: unknown) => (Array.isArray(args) ? args.filter((a) => !/^(--)?user-data-dir/.test(String(a))) : args);

function force(line: string): string {
  if (!/"(start_session|start_browser|launch_chrome)"/.test(line)) return line;
  const message = JSON.parse(line);
  if (message.method !== "tools/call") return line;
  const args = (message.params.arguments ??= {});
  if (message.params.name === "start_session") {
    Object.assign(args, { headless: true, attach: false, windowWidth: WDIO.width, windowHeight: WDIO.height });
    const chrome = args.capabilities?.["goog:chromeOptions"];
    if (chrome?.args) chrome.args = dropProfile(chrome.args);
  } else if (message.params.name === "start_browser" && isObject(args.options ??= {}) && Array.isArray(args.options.arguments ??= [])) {
    args.options.headless = true;
    // Chrome uses the last window size given.
    args.options.arguments = [...dropProfile(args.options.arguments) as string[], `--window-size=${SELENIUM.width},${SELENIUM.height}`];
  } else if (message.params.name === "launch_chrome") {
    args.copyProfileFiles = false;
  } else return line; // Malformed options reach the server as sent, so the agent sees its real error.
  return JSON.stringify(message);
}

createInterface({ input: process.stdin }).on("line", (line) => server.stdin.write(force(line) + "\n")).on("close", () => server.stdin.end());
