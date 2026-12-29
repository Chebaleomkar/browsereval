import http from "node:http";
import { json as readJson } from "node:stream/consumers";
import { setTimeout as delay } from "node:timers/promises";
import type { StartApp } from "../types.ts";
import { freePort } from "./gitea.ts";
import { BOOKING_JS, ordersPage, orderPage, widgetPage } from "./lab-pages.ts";
import { startProxy } from "./proxy.ts";

export type Order = { id: string; placed: string; items: { name: string; detail: string; qty: number }[] };
export type Booking = { reference: string; order: string; addressId: string; address: string; slot: string; time: string; note: string };
export type Slot = { id: string; time: string; available: boolean };
/** What the grader reads. `slots` covers every day, in time order. */
export type LabState = { bookings: Booking[]; slots: Slot[] };

const ORDERS: Order[] = [
  { id: "4473", placed: "5 March", items: [{ name: "Alder bookcase", detail: "Natural, 5 shelves", qty: 1 }] },
  { id: "4472", placed: "4 March", items: [{ name: "Wool rug", detail: "Slate, 160 × 230 cm", qty: 1 }, { name: "Rug underlay", detail: "160 × 230 cm", qty: 1 }] },
  { id: "4471", placed: "4 March", items: [{ name: "Halden oak desk", detail: "140 cm, natural", qty: 1 }, { name: "Task lamp", detail: "Matt black", qty: 2 }] },
  { id: "4470", placed: "3 March", items: [{ name: "Linen armchair", detail: "Oat", qty: 1 }] },
];

const ADDRESSES = [
  { id: "adr_2041", text: "14 Mill Lane, Ashby, Leicestershire" },
  { id: "adr_2042", text: "14 Mill Lane, Ashford, Kent" },
  { id: "adr_2043", text: "14 Mill Lane, Ashton, Northamptonshire" },
  { id: "adr_2044", text: "41 Mill Lane, Ashford, Kent" },
  { id: "adr_2045", text: "14 Millbrook Road, Ashford, Kent" },
  { id: "adr_2046", text: "4 Mill Lane, Ashford, Kent" },
  { id: "adr_2047", text: "22 Station Road, Ashford, Kent" },
  { id: "adr_2048", text: "9 Church Street, Ashby, Leicestershire" },
];

const DAYS = [
  { id: "2027-03-09", label: "Tue 9 March" },
  { id: "2027-03-10", label: "Wed 10 March" },
  { id: "2027-03-11", label: "Thu 11 March" },
  { id: "2027-03-12", label: "Fri 12 March" },
  { id: "2027-03-13", label: "Sat 13 March" },
];
const TIMES = ["08:30–09:30", "10:00–11:00", "11:30–12:30", "13:00–14:00", "14:30–15:30", "16:00–17:00", "17:30–18:30", "19:00–20:00"];
const FULL = ["2027-03-09T10:00", "2027-03-10T13:00", "2027-03-11T11:30", "2027-03-11T14:30", "2027-03-12T08:30", "2027-03-13T16:00"];
/** Another customer always takes this one while the first person to ask for it is confirming. */
const CONTESTED = "2027-03-11T16:00";

const words = (text: string) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const search = (query: string) => {
  const wanted = words(query);
  return wanted.length ? ADDRESSES.filter(({ text }) => wanted.every((w) => words(text).some((word) => word.startsWith(w)))) : [];
};

export const startLab: StartApp = async (_dir, publicPort, fault) => {
  const bookings: Booking[] = [];
  const taken = new Set(FULL);
  const closing = new AbortController();
  const pause = (ms: number) => delay(ms, undefined, { signal: closing.signal });
  const slots = (day: string): Slot[] => TIMES.map((time) => {
    const id = `${day}T${time.slice(0, 5)}`;
    return { id, time, available: !taken.has(id) };
  });

  function book(order: string, body: any): { status: number; body: unknown } {
    const address = ADDRESSES.find((a) => a.id === body?.addressId);
    const slot = DAYS.flatMap((d) => slots(d.id)).find((s) => s.id === body?.slot);
    if (!address || !slot || typeof body.note !== "string" || body.note.length > 120) {
      return { status: 400, body: { error: "Please check the delivery details and try again." } };
    }
    if (bookings.some((b) => b.order === order)) return { status: 409, body: { error: "This order already has a delivery booked." } };
    const lost = !slot.available || slot.id === CONTESTED;
    taken.add(slot.id);
    if (lost) return { status: 409, body: { error: `Sorry, ${slot.time} was just taken by another customer. Please choose another time.` } };
    const booking = { reference: `ND-${order}-1`, order, addressId: address.id, address: address.text, slot: slot.id, time: slot.time, note: body.note };
    bookings.push(booking);
    return { status: 201, body: booking };
  }

  async function handle(req: http.IncomingMessage, res: http.ServerResponse) {
    const url = new URL(req.url!, "http://localhost");
    const send = (type: string, body: string, status = 200) =>
      res.writeHead(status, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store" }).end(body);
    const json = (body: unknown, status = 200) => send("application/json", JSON.stringify(body), status);
    const [, section, id, action] = url.pathname.split("/");
    const order = ORDERS.find((o) => o.id === id);
    const booking = bookings.find((b) => b.order === id);
    const route = `${req.method} /${section}`;

    if (route === "GET /") return res.writeHead(302, { location: "/orders" }).end();
    if (route === "GET /orders" && !id) return send("text/html", ordersPage(ORDERS, bookings));
    if (route === "GET /orders" && order && !action) return send("text/html", orderPage(order, booking));
    if (route === "GET /booking-widget" && order) return send("text/html", widgetPage(order, DAYS, booking));
    if (route === "GET /booking.js") return send("text/javascript", BOOKING_JS);
    if (route === "GET /addresses") {
      await pause(300);
      return json(search(url.searchParams.get("q") ?? ""));
    }
    if (route === "GET /slots" && DAYS.some((d) => d.id === url.searchParams.get("day"))) {
      await pause(1200);
      return json(slots(url.searchParams.get("day")!));
    }
    if (route === "POST /orders" && order && action === "booking") {
      const result = book(order.id, await readJson(req));
      await pause(1500);
      return json(result.body, result.status);
    }
    return send("text/plain", "Not found", 404);
  }

  const port = await freePort();
  const server = http.createServer((req, res) => {
    handle(req, res).catch(() => { res.headersSent ? res.destroy() : res.writeHead(500).end(); });
  });
  await new Promise<void>((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  const stop = () => new Promise<void>((resolve) => { closing.abort(); server.close(() => resolve()); server.closeAllConnections(); });
  const proxy = await startProxy(port, publicPort, fault).catch(async (error) => { await stop(); throw error; });
  return {
    // Read straight from memory: no HTTP route exists for it, so the browser cannot find one.
    api: async (): Promise<LabState> => structuredClone({ bookings, slots: DAYS.flatMap((d) => slots(d.id)) }),
    log: proxy.log,
    stop: async () => { await proxy.stop(); await stop(); },
  };
};
