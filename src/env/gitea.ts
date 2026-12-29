import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { CACHE } from "../paths.ts";
import type { AppApi, StartApp } from "../types.ts";
import { startProxy } from "./proxy.ts";
import { ADMIN, seed, USERS } from "./seed.ts";

const VERSION = "29.0.0";
const SHA256: Record<string, string> = {
  "darwin-amd64": "9dee902924a392d5274c52ad0b012aed937cab61269386c318b218b9b7526c48",
  "darwin-arm64": "aea449bbf879b5744689b0dcb2e111b719694b8ac71b5c676eb4097a6b7c53a9",
  "linux-amd64": "b06f598f712f598d0939f25eeb2899a94b301a304f3371ee2b1d842948493503",
  "linux-arm64": "70d718e3a59fa846e4f5f049cc60af6c1ac1a17a08f0edcf1fa6835f317eca1a",
  "windows-amd64.exe": "45b3c9d039dc47b81ede1ac5678054d6715fe10db780ecd93e0eb34cffd87f3c",
  "windows-arm64.exe": "996d3e3396756a4bfe3cfd8b4b8d85d345728c6b758271aa1484285423b5834b",
};

function binary(): { file: string; url: string; sha256: string } {
  const os = process.platform === "win32" ? "windows" : process.platform;
  const target = `${os}-${process.arch === "x64" ? "amd64" : process.arch}${os === "windows" ? ".exe" : ""}`;
  const sha256 = SHA256[target];
  if (!sha256) throw new Error(`No pinned Gitea build for ${target}`);
  const name = `gitea-${VERSION}-${target}`;
  return { file: path.join(CACHE, "gitea", name), sha256, url: `https://github.com/go-gitea/gitea/releases/download/v${VERSION}/${name}` };
}

export async function installGitea() {
  const { file, url, sha256 } = binary();
  if (!fs.existsSync(file)) {
    console.log(`Downloading Gitea ${VERSION} (about 125 MB)...`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const partial = `${file}.partial`;
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(`Download failed: HTTP ${response.status}`);
    await pipeline(response.body, fs.createWriteStream(partial));
    fs.renameSync(partial, file);
  }
  const hash = createHash("sha256");
  await pipeline(fs.createReadStream(file), hash);
  if (hash.digest("hex") !== sha256) {
    fs.rmSync(file);
    throw new Error("Gitea checksum mismatch. The file was removed; run setup again.");
  }
  fs.chmodSync(file, 0o755);
}

function writeConfig(dir: string, port: number, publicPort: number) {
  const slash = (p: string) => p.replaceAll("\\", "/");
  const conf = path.join(dir, "app.ini");
  fs.writeFileSync(conf, `
APP_NAME = Acme Git
RUN_MODE = prod
WORK_PATH = ${slash(dir)}
[server]
HTTP_ADDR = 127.0.0.1
HTTP_PORT = ${port}
ROOT_URL = http://localhost:${publicPort}/
DISABLE_SSH = true
; Without these two, Gitea rewrites the real ~/.ssh/authorized_keys on every start, even with SSH disabled.
SSH_ROOT_PATH = ${slash(path.join(dir, "ssh"))}
SSH_CREATE_AUTHORIZED_KEYS_FILE = false
OFFLINE_MODE = true
[database]
DB_TYPE = sqlite3
PATH = ${slash(path.join(dir, "gitea.db"))}
[repository]
ROOT = ${slash(path.join(dir, "repos"))}
[security]
INSTALL_LOCK = true
SECRET_KEY = browsereval-local-only
[service]
DISABLE_REGISTRATION = true
[mailer]
ENABLED = false
[cron]
ENABLED = false
[log]
LEVEL = Error
ROOT_PATH = ${slash(path.join(dir, "log"))}
`);
  return conf;
}

export const freePort = () => new Promise<number>((resolve) => {
  const probe = createServer().listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo;
    probe.close(() => resolve(port));
  });
});

/** Gitea and its git get a home inside the run folder, so nothing they write can reach the user's own. */
function giteaEnv(dir: string): NodeJS.ProcessEnv {
  const home = path.join(dir, "home");
  fs.mkdirSync(home, { recursive: true });
  return { ...process.env, GITEA_WORK_DIR: dir, HOME: home, USERPROFILE: home };
}

function cli(dir: string, ...args: string[]) {
  const result = spawnSync(binary().file, [...args, "--config", path.join(dir, "app.ini")], {
    encoding: "utf8", env: giteaEnv(dir),
  });
  if (result.status !== 0) throw new Error(`gitea ${args.join(" ")} failed:\n${result.stdout}${result.stderr}`);
}

async function boot(dir: string, publicPort: number) {
  const port = await freePort();
  const conf = writeConfig(dir, port, publicPort);
  const child = spawn(binary().file, ["web", "--config", conf], {
    env: giteaEnv(dir), stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
  let output = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => (output = (output + chunk).slice(-2000)));
  const deadline = Date.now() + 60_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`Gitea exited with code ${child.exitCode}:\n${output}`);
    if (await fetch(`http://127.0.0.1:${port}/api/healthz`).then((r) => r.ok, () => false)) break;
    if (Date.now() > deadline) { await stop(child); throw new Error("Gitea did not start within 60 seconds"); }
    await new Promise((r) => setTimeout(r, 200));
  }
  return { port, child };
}

const stop = (child: ChildProcess) => new Promise<void>((resolve) => {
  if (child.exitCode !== null) return resolve();
  child.once("exit", () => resolve());
  child.kill();
});

export function api(port: number) {
  const authorization = `Basic ${Buffer.from(`${ADMIN.name}:${ADMIN.password}`).toString("base64")}`;
  return async (route: string, method = "GET", body?: unknown): Promise<any> => {
    const response = await fetch(`http://127.0.0.1:${port}/api/v1${route}`, {
      method, headers: { authorization, "content-type": "application/json" }, body: body ? JSON.stringify(body) : null,
    });
    if (!response.ok) throw new Error(`${method} ${route}: HTTP ${response.status} ${await response.text()}`);
    return response.status === 204 ? null : response.json();
  };
}

function seedDir(): string {
  const key = createHash("sha256").update(VERSION).update(fs.readFileSync(path.join(import.meta.dirname, "seed.ts"))).digest("hex");
  return path.join(CACHE, `seed-${key.slice(0, 12)}`);
}

/** Built once, then copied for each run so every run starts from identical data. */
export async function ensureSeed() {
  const target = seedDir();
  if (fs.existsSync(target)) return;
  const building = `${target}.building`;
  fs.rmSync(building, { recursive: true, force: true });
  fs.mkdirSync(building, { recursive: true });
  writeConfig(building, 0, 0);
  cli(building, "migrate");
  for (const user of [ADMIN, ...USERS]) {
    cli(building, "admin", "user", "create", "--username", user.name, "--password", user.password,
      "--email", `${user.name}@acme.example`, "--must-change-password=false", ...(user === ADMIN ? ["--admin"] : []));
  }
  const { port, child } = await boot(building, 0);
  try { await seed(api(port)); } finally { await stop(child); }
  fs.renameSync(building, target);
}

export const startGitea: StartApp = async (dir, publicPort, fault) => {
  fs.cpSync(seedDir(), dir, { recursive: true });
  const { port, child } = await boot(dir, publicPort);
  const proxy = await startProxy(port, publicPort, fault).catch(async (error) => { await stop(child); throw error; });
  const read: AppApi = api(port);
  return { api: read, log: proxy.log, stop: async () => { await proxy.stop(); await stop(child); } };
};
