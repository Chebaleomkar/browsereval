// Photographs each chart card of the built site into public/charts. Run `npm run build` first, and again after.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { preview } from "vite";

const root = path.resolve(import.meta.dirname, ".."), out = path.join(root, "public/charts");
fs.mkdirSync(out, { recursive: true });
const server = await preview({ root, preview: { port: 4179 } }), browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, colorScheme: "light" });
  for (const id of ["race", "cost", "time", "tokens", "failed", "cost-time", "every-run", "task-map", "time-split", "cost-split", "lost-save"]) {
    await page.goto(`http://localhost:4179/#card=${id}`);
    await page.reload();
    await page.waitForSelector(".card svg");
    await page.evaluate(() => document.fonts.ready);
    const spill = await page.evaluate(() => { const c = document.querySelector(".card"), p = c.querySelector(".plot"); return Math.max(c.scrollHeight - 900, p.scrollHeight - p.clientHeight, c.scrollWidth - 1600); });
    if (spill > 0) throw new Error(`${id} is ${spill}px too big for its picture`);
    await page.screenshot({ path: path.join(out, `${id}.png`) });
  }
} finally { await browser.close(); await server.close(); }
