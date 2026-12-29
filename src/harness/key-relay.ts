import fs from "node:fs";
import type { AddressInfo } from "node:net";
import http from "node:http";
import https from "node:https";

/** A provider that needs a key, from BROWSEEVAL_BASE_URL and BROWSEEVAL_KEY_FILE. */
export function keyedProvider(): { baseUrl: string; key: string } | null {
  const baseUrl = process.env["BROWSEEVAL_BASE_URL"], file = process.env["BROWSEEVAL_KEY_FILE"];
  if (!baseUrl && !file) return null;
  if (!baseUrl || !file) throw new Error("Set both BROWSEEVAL_BASE_URL and BROWSEEVAL_KEY_FILE, or neither");
  const key = fs.readFileSync(file, "utf8").trim();
  if (!key) throw new Error("The file named in BROWSEEVAL_KEY_FILE is empty");
  return { baseUrl: baseUrl.replace(/\/$/, ""), key };
}

const CONNECT_MS = 3000, CONNECT_TRIES = 6;

/**
 * Adds the key to requests on their way out. An agent can print its settings and variables, so the key must not be in either.
 * A connection that fails is tried again at once, because the agent program would wait much longer and use up the run's time.
 */
export async function startRelay({ baseUrl, key }: { baseUrl: string; key: string }): Promise<{ url: string; summary(): string; stop(): void }> {
  const client = baseUrl.startsWith("https:") ? https : http, agent = new client.Agent({ keepAlive: true });
  let requests = 0, reconnects = 0, slowest = 0;
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [], startedAt = performance.now();
    for await (const chunk of req) chunks.push(chunk);
    requests++;
    const send = (tries: number) => {
      let connected = false;
      const out = client.request(baseUrl + req.url, {
        agent, method: req.method!,
        headers: { authorization: `Bearer ${key}`, "content-type": req.headers["content-type"] ?? "application/json", accept: req.headers.accept ?? "*/*", "content-length": Buffer.concat(chunks).length },
      });
      const timer = setTimeout(() => { if (!connected) out.destroy(new Error("connection timed out")); }, CONNECT_MS);
      const ready = () => { connected = true; clearTimeout(timer); };
      out.on("socket", (socket) => (socket.connecting ? socket.once(client === https ? "secureConnect" : "connect", ready) : ready()));
      out.on("response", (answer) => {
        slowest = Math.max(slowest, performance.now() - startedAt);
        res.writeHead(answer.statusCode!, { "content-type": answer.headers["content-type"] ?? "application/json" });
        answer.on("error", () => res.destroy()).pipe(res);
      });
      out.on("error", (error) => {
        clearTimeout(timer);
        // Once connected, the provider may have started work, so only the agent program may decide to repeat that.
        if (!connected && tries > 1) { reconnects++; send(tries - 1); return; }
        if (res.headersSent) { res.destroy(); return; }
        res.writeHead(502, { "content-type": "application/json" }).end(JSON.stringify({ error: { message: `The provider could not be reached: ${error.message}` } }));
      });
      res.on("close", () => out.destroy());
      out.end(Buffer.concat(chunks));
    };
    send(CONNECT_TRIES);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    summary: () => `relay: ${requests} requests, ${reconnects} failed connections retried, slowest first byte ${(slowest / 1000).toFixed(1)} s\n`,
    stop: () => { server.closeAllConnections(); server.close(); agent.destroy(); },
  };
}
