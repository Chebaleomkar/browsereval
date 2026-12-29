import { spawn } from "node:child_process";
import fs from "node:fs";
import net, { type AddressInfo } from "node:net";
import path from "node:path";
import { chromium } from "playwright-core";
import { CACHE } from "../paths.ts";
import type { Driver } from "../types.ts";
import { expandHelpers, killTree, VIEWPORT } from "./shared.ts";

/** Copies of the program, the store extension (unpacked) and the official skill. Never the user's own install. */
const HOME = path.join(CACHE, "kimi-webbridge");
const DAEMON = path.join(HOME, "bin", process.platform === "win32" ? "kimi-webbridge.exe" : "kimi-webbridge");
const DAEMON_VERSION = "v2.0.41";
const EXTENSION = path.join(HOME, "extension");
const EXTENSION_ID = "fldmhceldgbpfpkbgopacenieobmligc";
const SKILL = path.join(HOME, "skill", "kimi-webbridge");
const chromeForTesting = fs.globSync("vibium/chrome-for-testing/*/chrome.exe", { cwd: CACHE })[0];
const manifest = fs.existsSync(path.join(EXTENSION, "manifest.json")) && JSON.parse(fs.readFileSync(path.join(EXTENSION, "manifest.json"), "utf8"));

/**
 * The user's own daemon listens on port 10086 and drives their signed-in browser. The extension dials that port whenever it
 * has no saved address, so this browser can't reach it at all. The other rules turn off the extension's usage reports and account service.
 */
const DEFAULT_ADDRESS = "127.0.0.1:10086";
const GUARD = "--host-resolver-rules=MAP *:10086 127.0.0.1:9,MAP *.volces.com ~NOTFOUND,MAP *.kimi.com ~NOTFOUND,MAP *.kimi.ai ~NOTFOUND";
const started = new Map<string, number[]>();

const stop = (runId: string) => {
  for (const pid of started.get(runId) ?? []) killTree(pid);
  started.delete(runId);
};
const freePort = () => new Promise<number>((resolve) => {
  const server = net.createServer().listen(0, "127.0.0.1", () => {
    const { port } = server.address() as AddressInfo;
    server.close(() => resolve(port));
  });
});
const chromeArgs = (extension: string) => ["--headless=new", GUARD, `--load-extension=${extension}`, `--disable-extensions-except=${extension}`];

/** Saves the daemon's address where the extension's settings page does, using an empty extension with the same id, before the real one first runs. */
async function saveAddress(profile: string, stateDir: string, address: string) {
  const empty = path.join(stateDir, "empty-extension");
  fs.mkdirSync(empty);
  fs.writeFileSync(path.join(empty, "empty.js"), ""); // Must not share the real worker's file name, or Chrome keeps running this one.
  fs.writeFileSync(path.join(empty, "manifest.json"), JSON.stringify({
    manifest_version: 3, name: "address", version: "0.1", key: manifest.key, permissions: ["storage"], background: { service_worker: "empty.js" },
  }));
  const browser = await chromium.launchPersistentContext(profile, {
    executablePath: path.join(CACHE, chromeForTesting!), headless: false, ignoreDefaultArgs: ["--disable-extensions"], args: chromeArgs(empty),
  });
  try {
    const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 15_000 });
    if (new URL(worker.url()).host !== EXTENSION_ID) throw new Error(`Wrong extension id: ${worker.url()}`);
    // @ts-expect-error `chrome` exists in the extension, not here.
    await worker.evaluate((url) => chrome.storage.local.set({ ws_should_connect: true, local_url: url }), `ws://${address}/ws`);
  } finally { await browser.close(); }
}

export const kimiWebbridge: Driver = {
  id: "kimi-webbridge", package: "kimi-webbridge",
  version: manifest ? `${DAEMON_VERSION.slice(1)} (extension ${manifest.version})` : "not installed",
  interface: "cli", homepage: "https://www.kimi.com/en/products/kimi-webbridge",
  note: "Made for the user's own signed-in browser. Here it runs in a separate headless Chrome for Testing, because stable Chrome no longer loads an unpacked extension, with its own daemon on another port. The daemon's address in its skill is changed to match. Usage reports are turned off. It has no console command.",
  async prepare({ runId, workspace, stateDir }) {
    if (!manifest?.key || !chromeForTesting || !fs.existsSync(DAEMON) || !fs.existsSync(SKILL)) throw new Error(`Kimi WebBridge is not installed in ${HOME}`);
    const address = `127.0.0.1:${await freePort()}`;
    const home = path.join(stateDir, "home"), profile = path.join(stateDir, "chrome"), logFile = path.join(stateDir, "daemon.log");
    // A folder in place of the file that holds the device id stops usage reports, which have no setting and ignore proxies.
    fs.mkdirSync(path.join(home, ".kimi-webbridge", "identity.json"), { recursive: true });
    fs.writeFileSync(path.join(home, ".kimi-webbridge", "config.json"), JSON.stringify({ addr: address }));
    const screenshots = path.join(workspace, ".kimi-webbridge"); // The agent can only read its workspace.
    fs.mkdirSync(screenshots);
    await saveAddress(profile, stateDir, address);

    const log = fs.openSync(logFile, "w");
    const daemon = spawn(DAEMON, ["start", "--foreground", "--addr", address], {
      cwd: workspace, stdio: ["ignore", log, log], windowsHide: true, detached: process.platform !== "win32",
      env: {
        SYSTEMROOT: process.env["SYSTEMROOT"], USERPROFILE: home, HOME: home, APPDATA: home, LOCALAPPDATA: home, TEMP: screenshots, TMP: screenshots, TMPDIR: screenshots,
        HTTPS_PROXY: "http://127.0.0.1:9", // A closed port, for its update check.
      },
    });
    fs.closeSync(log);
    started.set(runId, [daemon.pid!]);
    try {
      const status = async () => (await fetch(`http://${address}/status`)).json().catch(() => null) as Promise<any>;
      const until = async (what: string, ready: (s: any) => boolean) => {
        for (let i = 0; i < 100; i++) {
          const now = await status().catch(() => null);
          if (now && ready(now)) return;
          await new Promise((r) => setTimeout(r, 200));
        }
        throw new Error(`Kimi WebBridge: ${what}: ${JSON.stringify(await status().catch(String))} ${fs.readFileSync(logFile, "utf8").slice(-600)}`);
      };
      await until("daemon did not start", (s) => s.running && s.version === DAEMON_VERSION && !s.extension_connected);
      if (!fs.readFileSync(logFile, "utf8").includes("telemetry: load device_id failed")) throw new Error("Kimi WebBridge: usage reports are not off");
      const chrome = spawn(path.join(CACHE, chromeForTesting), [
        ...chromeArgs(EXTENSION), `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--silent-debugger-extension-api",
        // The size includes the window frame, which this fixed Chrome version draws 18 by 96 pixels large.
        `--window-size=${VIEWPORT.width + 18},${VIEWPORT.height + 96}`, "--disable-infobars", "about:blank",
      ], { stdio: "ignore", windowsHide: true, detached: process.platform !== "win32" });
      started.get(runId)!.unshift(chrome.pid!);
      await until("extension did not connect", (s) => s.extension_connected && s.extension_id === EXTENSION_ID && s.extension_version === manifest.version);
    } catch (error) { stop(runId); throw error; }

    const skill = path.join(stateDir, "skills", "kimi-webbridge");
    fs.cpSync(SKILL, skill, { recursive: true });
    for (const file of fs.globSync("**/*.md", { cwd: skill })) {
      const text = fs.readFileSync(path.join(skill, file), "utf8");
      fs.writeFileSync(path.join(skill, file), text.replaceAll(DEFAULT_ADDRESS, address));
    }
    // The address is part of the command, so that a policy that knows only command names refuses every curl instead of allowing any address.
    return { skills: [skill], mcpServers: {}, shellCommand: `curl http://${address}`, env: { KIMI_WEBBRIDGE_TEST_URL: `http://${address}` } };
  },
  async cleanup({ runId }) { stop(runId); },
  /** The action is in the request body. `cdp` calls are named by CDP method. */
  actions(use) {
    if (use.kind !== "shell" || !/\bcurl(?:\.exe)?\s[\s\S]*\/command\b/.test(use.command)) return [];
    const found = expandHelpers(use.command).split(/(?=\\?"action\\?"\s*:)/).flatMap((part) => {
      const action = /^\\?"action\\?"\s*:\s*\\?"(\w+)/.exec(part)?.[1];
      return action ? [action === "cdp" ? /"method\\?"\s*:\s*\\?"([\w.]+)/.exec(part)?.[1] ?? action : action] : [];
    });
    return found.length ? found : ["command"]; // The body is in a file written by an earlier call.
  },
  ownRequests: /\bcurl(?:\.exe)?(?=\s[^;|&]*http:\/\/127\.0\.0\.1:\d+\/(?:command|status))/g,
  /** A `wait` that ran out of time is reported inside a successful reply. */
  reportsFailure: (text) => /^\{\s*"ok":\s*false|"timedOut":\s*true|^curl: \(\d+\)/m.test(text),
  diagnostic: new Set(["network", "Log.enable", "Runtime.enable", "Network.enable", "Network.getResponseBody", "Network.getRequestPostData"]),
  smoke: [
    { shell: `curl -sS -X POST $KIMI_WEBBRIDGE_TEST_URL/command -d '{"action":"navigate","args":{"url":"{url}","newTab":true},"session":"doctor"}'` },
    { shell: `curl -sS -X POST $KIMI_WEBBRIDGE_TEST_URL/command -d '{"action":"read_page","args":{},"session":"doctor"}'` },
  ],
};
