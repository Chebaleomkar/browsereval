import { driverName, num, percentRange, usd } from "../report.ts";
import type { DriverRow, TrackSummary } from "../report.ts";
import { escapeHtml as h } from "./style.ts";

type Box = { x: number; y: number; w: number; h: number };
type Point = { x: number; y: number };
export type Size = { width: number; height: number; font: number };
export const WIDE: Size = { width: 1000, height: 480, font: 16 };
export const NARROW: Size = { width: 360, height: 460, font: 13 };

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by });
const nearest = (b: Box, p: Point): Point => ({ x: Math.min(Math.max(p.x, b.x), b.x + b.w), y: Math.min(Math.max(p.y, b.y), b.y + b.h) });
const turn = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const crosses = (a: Point, b: Point, c: Point, d: Point) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
const cuts = (a: Point, b: Point, box: Box) =>
  crosses(a, b, { x: box.x, y: box.y }, { x: box.x + box.w, y: box.y + box.h }) || crosses(a, b, { x: box.x + box.w, y: box.y }, { x: box.x, y: box.y + box.h });

type Label = Box & { leader: Point | null };
type Placed = { box: Box; from: Point; to: Point; cost: number; away: number };

/**
 * Labels never cover a dot or each other; a line joins those that had to move away from their dot.
 * Placing one label can box in the next, so several orders are tried and the least tangled one is kept.
 */
export function placeLabels(points: (Point & { text: string })[], area: Box, font: number): Label[] {
  const dots = points.map((p) => ({ x: p.x - 9, y: p.y - 9, w: 18, h: 18 })), height = font * 1.25;
  // Spots that miss every dot don't depend on the order, so they are found once.
  const spots = points.map((p, i) => {
    const w = p.text.length * font * 0.56, free: Placed[] = [];
    for (let y = area.y; y <= area.y + area.h - height; y += font / 2) {
      for (let x = area.x; x <= area.x + area.w - w; x += font / 2) {
        const box = { x, y, w, h: height }, to = nearest(box, p), away = Math.hypot(to.x - p.x, to.y - p.y);
        if (dots.some((d) => overlaps(box, d))) continue;
        const rangesCovered = points.filter((o) => o.x > x - 3 && o.x < x + w + 3).length;
        const dotsCrossed = dots.filter((d, j) => j !== i && cuts(p, to, d)).length;
        free.push({ box, from: p, to, away, cost: away + Math.abs(y + height / 2 - p.y) * 0.3 + rangesCovered * 6 + dotsCrossed * 150 });
      }
    }
    return free.sort((a, b) => a.cost - b.cost);
  });
  const attempt = (order: number[]) => {
    const placed = new Map<number, Placed>();
    // The later rounds move each label again, now that all the others are known.
    for (const i of [...order, ...order, ...order]) {
      placed.delete(i);
      let best: Placed | null = null;
      for (const spot of spots[i]!) {
        if (best && spot.cost >= best.cost) break;
        const others = [...placed.values()];
        if (others.some((o) => overlaps(grow(spot.box, 2), o.box))) continue;
        const tangles = others.filter((o) => cuts(spot.from, spot.to, o.box) || cuts(o.from, o.to, spot.box) || crosses(spot.from, spot.to, o.from, o.to)).length;
        const cost = spot.cost + tangles * 400;
        if (!best || cost < best.cost) best = { ...spot, cost };
      }
      if (!best) return null;
      placed.set(i, best);
    }
    return { placed, cost: [...placed.values()].reduce((sum, p) => sum + p.cost, 0) };
  };
  const byX = points.map((_, i) => i).sort((a, b) => points[a]!.x - points[b]!.x);
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const orders = [byX, byX.toReversed(), ...Array.from({ length: 60 }, () => byX.map((i) => ({ i, at: random() })).sort((a, b) => a.at - b.at).map((o) => o.i))];
  const best = orders.map(attempt).filter((a) => a !== null).sort((a, b) => a.cost - b.cost)[0];
  if (!best) throw new Error(`No room for ${points.length} chart labels`);
  return points.map((_, i) => { const p = best.placed.get(i)!; return { ...p.box, leader: p.away > 16 ? p.to : null }; });
}

function niceStep(max: number, count: number): number {
  const raw = max / count, power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw)!;
}
const compact = (v: number) => (v >= 1e6 ? `${+(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${+(v / 1e3).toFixed(1)}K` : num(v));

export const perSuccess = (r: DriverRow, unit: TrackSummary["unit"]) => (unit === "cost" ? r.costPerSuccess : r.tokensPerSuccess);
export const formatUnit = (v: number | null, unit: TrackSummary["unit"]) => (unit === "cost" ? usd(v) : `${num(v)} tokens`);

/** When success rates are within 10 points, a success axis is a flat line, so time is shown instead. */
export function showsTime(t: TrackSummary): boolean {
  const rates = t.rows.map((r) => r.passes / r.runs);
  return Math.max(...rates) - Math.min(...rates) <= 0.1;
}

/** The middle half of a driver's run times, in seconds. */
export function middleHalf(r: DriverRow): [number, number] {
  const s = r.records.map((run) => run.metrics.wallMs / 1000).sort((a, b) => a - b);
  const at = (q: number) => { const i = q * (s.length - 1), low = Math.floor(i); return s[low]! + (s[Math.ceil(i)]! - s[low]!) * (i - low); };
  return [at(0.25), at(0.75)];
}

export function renderChart(t: TrackSummary, interfaces: Record<string, string>, size: Size, className: string): string {
  const rows = t.rows.filter((r) => perSuccess(r, t.unit) !== null);
  if (!rows.length) return "";
  const { width, height, font } = size, left = font * 3.2, right = width - font * 1.2, top = font * 2.2, bottom = height - font * 3.6;
  const max = Math.max(...rows.map((r) => perSuccess(r, t.unit)!)) * 1.08, step = niceStep(max, width > 600 ? 6 : 3), end = Math.ceil(max / step) * step;
  const x = (v: number) => left + (v / end) * (right - left), byTime = showsTime(t);
  const slowest = Math.max(...rows.map((r) => Math.max(r.medianSeconds, middleHalf(r)[1]))) * 1.05, yStep = byTime ? niceStep(slowest, 5) : 0.25, yEnd = byTime ? Math.ceil(slowest / yStep) * yStep : 1;
  const y = (v: number) => bottom - (v / yEnd) * (bottom - top);
  const digits = Math.max(2, -Math.floor(Math.log10(step)));
  const tick = (v: number) => (t.unit === "cost" ? `$${v.toFixed(digits)}` : compact(v));
  const points = rows.map((r) => ({ x: x(perSuccess(r, t.unit)!), y: y(byTime ? r.medianSeconds : r.passes / r.runs), text: driverName(r, t.rows) }));
  const labels = placeLabels(points, { x: left + 4, y: 2, w: right - left - 4, h: bottom - 6 }, font);
  const xs = Array.from({ length: Math.round(end / step) + 1 }, (_, i) => i * step);

  const grid = Array.from({ length: Math.round(yEnd / yStep) + 1 }, (_, i) => i * yStep).map((rate) => `<line x1="${left}" x2="${right}" y1="${y(rate)}" y2="${y(rate)}" class="${rate ? "grid" : "axis"}"/><text x="${left - 8}" y="${y(rate) + font * 0.35}" text-anchor="end" class="tick">${byTime ? `${num(rate)} s` : `${rate * 100}%`}</text>`).join("") +
    xs.map((v, i) => `<text x="${x(v)}" y="${bottom + font * 1.4}" text-anchor="${i === xs.length - 1 ? "end" : "middle"}" class="tick">${tick(v)}</text>`).join("");
  const n = (v: number) => v.toFixed(1);
  const marks = rows.map((r, i) => {
    const p = points[i]!, cli = interfaces[r.driver] === "cli";
    const [low, high] = byTime ? middleHalf(r) : r.range;
    const tip = [`${formatUnit(perSuccess(r, t.unit), t.unit)} per successful task`, `${r.passes}/${r.runs} passed, 95% range ${percentRange(r.range)}${byTime ? `. Median time ${num(r.medianSeconds)} s, middle half ${num(low)}–${num(high)} s` : ""}`, driverName(r, t.rows)];
    const shape = cli ? `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="7" class="cli"/>` : `<rect x="${n(p.x - 6.5)}" y="${n(p.y - 6.5)}" width="13" height="13" rx="2" class="mcp"/>`;
    return `<g class="dot" tabindex="0" role="img" aria-label="${h([tip[2], tip[1], tip[0]].join(", "))}" data-tip="${h(tip.join("\n"))}"><line x1="${n(p.x)}" x2="${n(p.x)}" y1="${n(y(high))}" y2="${n(y(low))}" class="range"/><circle cx="${n(p.x)}" cy="${n(p.y)}" r="14" class="hit"/>${shape}</g>`;
  }).join("");
  const leaders = labels.map((l, i) => (l.leader ? `<line x1="${n(points[i]!.x)}" y1="${n(points[i]!.y)}" x2="${n(l.leader.x)}" y2="${n(l.leader.y)}" class="leader"/>` : "")).join("");
  const names = labels.map((l, i) => {
    // Text narrower than estimated stays against its dot or line.
    const toLeft = l.x + l.w / 2 < points[i]!.x;
    return `<text x="${n(toLeft ? l.x + l.w : l.x)}" y="${n(l.y + font)}" text-anchor="${toLeft ? "end" : "start"}" class="label${t.leaders.includes(rows[i]!) && t.leaders.length < t.rows.length ? " top" : ""}">${h(points[i]!.text)}</text>`;
  }).join("");
  return `<svg class="chart ${className}" viewBox="0 0 ${width} ${height}" font-size="${font}" role="group" aria-label="${byTime ? "Median time" : "Success rate"} against ${t.unit} per successful task, one mark per driver">${grid}<text x="${(left + right) / 2}" y="${height - font * 0.5}" text-anchor="middle" class="tick">${t.unit === "cost" ? "Cost per successful task, US dollars" : "Tokens per successful task, input and output"}</text>${leaders}${marks}${names}</svg>`;
}
