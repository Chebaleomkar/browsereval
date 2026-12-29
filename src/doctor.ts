import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { killTree } from "./drivers/shared.ts";
import { childEnv, gitBash, runAgent } from "./harness/shared.ts";
import type { Driver, DriverContext, DriverSetup, McpServer } from "./types.ts";

const MARKER = "Doctor check page 7391";

function mcpClient(server: McpServer, cwd: string, env: NodeJS.ProcessEnv) {
  const child: ChildProcess = spawn(server.command, server.args, { cwd, env: { ...env, ...server.env }, windowsHide: true, detached: process.platform !== "win32" });
  const waiting = new Map<number, (message: any) => void>();
  let id = 0, stderr = "";
  child.stderr!.on("data", (c) => (stderr = (stderr + c).slice(-1500)));
  createInterface({ input: child.stdout! }).on("line", (line) => {
    if (!line.startsWith("{")) return;
    const message = JSON.parse(line);
    if (message.method === "roots/list") child.stdin!.write(JSON.stringify({ jsonrpc: "2.0", id: message.id, result: { roots: [] } }) + "\n");
    else waiting.get(message.id)?.(message);
  });
  const call = (method: string, params: unknown) => new Promise<any>((resolve, reject) => {
    const mine = ++id;
    const timer = setTimeout(() => reject(new Error(`${method} timed out. ${stderr}`)), 60_000);
    waiting.set(mine, (m) => { clearTimeout(timer); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); });
    child.stdin!.write(JSON.stringify({ jsonrpc: "2.0", id: mine, method, params }) + "\n");
  });
  return {
    call, pid: child.pid!,
    notify: (method: string) => child.stdin!.write(JSON.stringify({ jsonrpc: "2.0", method }) + "\n"),
    close: () => new Promise<void>((resolve) => {
      if (child.exitCode !== null) return resolve();
      const timer = setTimeout(() => killTree(child.pid!), 8_000);
      child.once("exit", () => { clearTimeout(timer); resolve(); });
      child.stdin!.end();
    }),
  };
}

/** Automation browsers and driver daemons only. The user's own Chrome comes and goes and must not be reported. */
function browserProcesses(): Map<number, string> {
  const list = process.platform === "win32"
    ? spawnSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'driver|agent-browser|vibium|dev-browser|browser-use' -or ($_.Name -match 'python|kimi' -and $_.CommandLine -match 'browsereval') -or ($_.Name -match 'chrom' -and $_.CommandLine -match 'headless|remote-debugging|enable-automation|browsereval') } | ForEach-Object { \"$($_.ProcessId) $($_.Name)\" }"], { encoding: "utf8" }).stdout
    : spawnSync("sh", ["-c", "ps -eo pid=,args= | grep -iE 'headless|remote-debugging|enable-automation|chromedriver|agent-browser|vibium|dev-browser|browser-use' | grep -v grep"], { encoding: "utf8" }).stdout;
  return new Map(list.split("\n").map((l) => l.trim().split(/\s+/)).filter((p) => p[0]).map(([pid, name]) => [Number(pid), name ?? ""]));
}

/** Drives a page with the driver exactly as an agent would, but without a model. */
export async function checkDriver(driver: Driver): Promise<{ ok: boolean; note: string }> {
  const agents = new Set<string>();
  const server = http.createServer((req, res) => {
    if (req.url === "/") agents.add(req.headers["user-agent"] ?? "");
    res.writeHead(200, { "content-type": "text/html" }).end(`<title>Doctor</title><h1>${MARKER}</h1><p id=size></p><script>size.textContent="window "+innerWidth+"x"+innerHeight</script>`);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://localhost:${(server.address() as AddressInfo).port}/`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "browsereval-doctor-"));
  const ctx: DriverContext = { runId: `doctor-${path.basename(dir).slice(-6)}`, workspace: path.join(dir, "workspace"), stateDir: path.join(dir, "state") };
  fs.mkdirSync(ctx.workspace); fs.mkdirSync(ctx.stateDir);
  const before = browserProcesses();
  let setup: DriverSetup | undefined, output = "", problem = "";
  const start = Date.now();
  try {
    setup = await driver.prepare(ctx);
    for (const skill of setup.skills) if (!fs.existsSync(path.join(skill, "SKILL.md"))) throw new Error(`No SKILL.md in ${skill}`);
    const env = childEnv(setup);
    const servers = Object.values(setup.mcpServers).map((s) => mcpClient(s, ctx.workspace, env));
    try {
      for (const client of servers) {
        await client.call("initialize", { protocolVersion: "2025-06-18", capabilities: { roots: {} }, clientInfo: { name: "browsereval", version: "0" } });
        client.notify("notifications/initialized");
      }
      for (const step of driver.smoke) {
        const filled = JSON.parse(JSON.stringify(step).replaceAll("{url}", url));
        if ("shell" in filled) {
          const run = await runAgent(gitBash(), ["-c", filled.shell], { cwd: ctx.workspace, env, input: "", timeoutMs: 90_000 });
          const printed = run.lines.map((l) => l.line).join("\n") + run.stderr;
          output += printed;
          if (run.exitCode !== 0 || driver.reportsFailure(printed)) throw new Error(`"${filled.shell}" exited ${run.exitCode}: ${printed}`.slice(0, 900));
        } else {
          const reply = await servers[0]!.call("tools/call", { name: filled.tool, arguments: filled.input });
          const text = reply.content.map((c: any) => c.text ?? `[${c.type}]`).join("\n");
          output += text;
          if (reply.isError || driver.reportsFailure(text)) throw new Error(`${filled.tool}: ${text}`.slice(0, 900));
        }
      }
    } finally { await Promise.all(servers.map((s) => s.close())); }
  } catch (error) { problem = String(error); }
  if (setup) await driver.cleanup(ctx, setup).catch((e) => (problem ||= `cleanup: ${e}`));
  server.closeAllConnections(); server.close();
  await new Promise((r) => setTimeout(r, 1500));
  const left = [...browserProcesses()].filter(([pid]) => !before.has(pid)).map(([, name]) => name);
  if (!problem && !output.includes(MARKER)) problem = `page text missing from output: ${output.slice(0, 500)}`;
  if (!problem && left.length) problem = `processes left behind: ${left.join(", ")}`;
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { problem ||= `workspace still locked: ${e}`; }
  const seen = [...agents].map((a) => /(Headless)?Chrome\/[\d.]+/.exec(a)?.[0] ?? a).join(", ");
  return { ok: !problem, note: problem || `${seen}; ${/window \d+x\d+/.exec(output)?.[0] ?? "window size not shown"}; ${((Date.now() - start) / 1000).toFixed(0)}s` };
}
