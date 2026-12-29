import http from "node:http";
import type { AddressInfo } from "node:net";
import { now } from "../clock.ts";
import type { Fault, ProxyEntry } from "../types.ts";

/** Sits between the browser and the app: records every request and injects faults the same way for every driver. */
export async function startProxy(targetPort: number, port: number, fault?: Fault) {
  const log: ProxyEntry[] = [];
  let remaining = fault ? fault.times ?? Infinity : 0;
  const server = http.createServer((req, res) => {
    const entry: ProxyEntry = {
      t: now(), method: req.method!, path: req.url!, status: 0, faulted: false, userAgent: req.headers["user-agent"] ?? "",
    };
    log.push(entry);
    if (fault && remaining > 0 && req.method === fault.method && fault.path.test(req.url!)) {
      remaining--;
      entry.faulted = true;
      entry.status = fault.status;
      // The app never sees a faulted request, so retrying it cannot create duplicates.
      req.resume().on("end", () => res.writeHead(fault.status, { "content-type": fault.contentType ?? "text/plain" }).end(fault.body));
      return;
    }
    const upstream = http.request(
      { host: "127.0.0.1", port: targetPort, method: req.method, path: req.url, headers: req.headers },
      (reply) => {
        entry.status = reply.statusCode!;
        if (fault?.until && req.method === fault.until.method && fault.until.path.test(req.url!) && reply.statusCode! < 400) remaining = 0;
        res.writeHead(reply.statusCode!, reply.headers);
        reply.pipe(res);
      },
    );
    upstream.on("error", () => { entry.status = 502; res.headersSent ? res.destroy() : res.writeHead(502).end(); });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  });
  await new Promise<void>((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  return {
    port: (server.address() as AddressInfo).port, log,
    stop: () => new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections(); }),
  };
}
