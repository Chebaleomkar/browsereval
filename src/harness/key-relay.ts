import fs from "node:fs";
import type { AddressInfo } from "node:net";
import { createServer } from "node:http";
import { Readable } from "node:stream";

/** A provider that needs a key, from BROWSEEVAL_BASE_URL and BROWSEEVAL_KEY_FILE. */
export function keyedProvider(): { baseUrl: string; key: string } | null {
  const baseUrl = process.env["BROWSEEVAL_BASE_URL"], file = process.env["BROWSEEVAL_KEY_FILE"];
  if (!baseUrl && !file) return null;
  if (!baseUrl || !file) throw new Error("Set both BROWSEEVAL_BASE_URL and BROWSEEVAL_KEY_FILE, or neither");
  const key = fs.readFileSync(file, "utf8").trim();
  if (!key) throw new Error("The file named in BROWSEEVAL_KEY_FILE is empty");
  return { baseUrl: baseUrl.replace(/\/$/, ""), key };
}

/** Adds the key to requests on their way out. An agent can print its settings and variables, so the key must not be in either. */
export async function startRelay({ baseUrl, key }: { baseUrl: string; key: string }): Promise<{ url: string; stop(): void }> {
  const server = createServer(async (req, res) => {
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk);
      const answer = await fetch(baseUrl + req.url, {
        method: req.method!, ...(chunks.length && { body: Buffer.concat(chunks) }),
        headers: { authorization: `Bearer ${key}`, "content-type": req.headers["content-type"] ?? "application/json", accept: req.headers.accept ?? "*/*" },
      });
      res.writeHead(answer.status, { "content-type": answer.headers.get("content-type") ?? "application/json" });
      if (answer.body) Readable.fromWeb(answer.body as any).on("error", () => res.destroy()).pipe(res); else res.end();
    } catch (error) {
      const cause = (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).message;
      res.writeHead(502, { "content-type": "application/json" }).end(JSON.stringify({ error: { message: `The provider could not be reached: ${cause}` } }));
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, stop: () => { server.closeAllConnections(); server.close(); } };
}
