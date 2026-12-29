import { useState } from "react";
import type { FocusEvent, JSX, KeyboardEvent, PointerEvent, ReactNode } from "react";
import { data, ids, isCli, kindName, mean, median, metric, NAMES, passed, ranked, runsOf, secs, TASKS, usd } from "./data.ts";

/** `big` draws for a 1600 pixel picture instead of the page. */
export type Draw = { width: number; big?: boolean };
type Row = (string | number)[];
export type Chart = { id: string; title: string; about: string; legend?: [string, string][]; Plot: (p: Draw) => JSX.Element; /** The same numbers as a table. Charts used only for pictures have none. */ head?: string[]; rows?: () => Row[] };

// ---- tooltip: one element, filled by whichever mark is pointed at or focused ----
const tipBox = () => document.getElementById("tip")!;
const place = (x: number, y: number, top = y) => {
  const box = tipBox();
  box.style.left = `${Math.max(8, Math.min(x + 14, window.innerWidth - box.offsetWidth - 8))}px`;
  box.style.top = `${y + box.offsetHeight + 24 > window.innerHeight ? top - box.offsetHeight - 14 : y + 16}px`;
};
export function tip(value: string, ...lines: string[]) {
  const fill = () => {
    const strong = document.createElement("b");
    strong.textContent = value;
    tipBox().replaceChildren(strong, ...lines.map((l) => { const p = document.createElement("span"); p.textContent = l; return p; }));
    tipBox().hidden = false;
  };
  const hide = () => { tipBox().hidden = true; };
  return {
    onPointerMove: (e: PointerEvent) => { fill(); place(e.clientX, e.clientY); }, onPointerLeave: hide,
    onFocus: (e: FocusEvent) => { fill(); const r = e.currentTarget.getBoundingClientRect(); place(r.left + r.width / 2, r.bottom, r.top); }, onBlur: hide,
    "aria-label": [value, ...lines].join(", "),
  };
}

// ---- shared drawing ----
export const KIND: [string, string][] = [["var(--cli)", "Command line"], ["var(--mcp)", "MCP server"]];
const color = (driver: string) => (isCli(driver) ? "var(--cli)" : "var(--mcp)");
const sizes = ({ width, big }: Draw) => {
  const font = big ? 21 : 14, small = !big && width < 560;
  return { font, small, row: big ? 51 : 36, bar: big ? 24 : 18, left: big ? 250 : small ? 0 : 172 };
};
function steps(max: number, count: number): number[] {
  const raw = max / count, power = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw * 0.999)!;
  return Array.from({ length: Math.ceil((max / step) * 0.999) + 1 }, (_, i) => i * step);
}
/** A bar with a square start and a rounded end. */
const bar = (x: number, y: number, w: number, h: number, round = true) => {
  const r = round ? Math.min(4, w) : 0;
  return `M${x} ${y}h${w - r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - r)}z`;
};

type RowsProps = Draw & { order: string[]; max: number; tick: (v: number) => string; right?: number; axis?: boolean; children: (driver: string, y: number, x: (v: number) => number, s: ReturnType<typeof sizes>) => ReactNode };
/** One row per driver along a shared horizontal axis. On phones the name sits above its row. */
function Rows({ order, max, tick, right = 0, axis = true, children, ...draw }: RowsProps) {
  const s = sizes(draw), pitch = s.small ? s.row + 14 : s.row, top = axis ? s.font * 1.9 : 4, ticks = steps(max, s.small ? 3 : 5), end = axis ? ticks.at(-1)! : max;
  const plot = draw.width - s.left - right - 10, x = (v: number) => s.left + (v / end) * plot, height = top + order.length * pitch;
  return <svg width={draw.width} height={height} fontSize={s.font}>
    {axis && ticks.map((t, i) => <g key={t}>
      <line x1={x(t)} x2={x(t)} y1={top - 4} y2={height} className={i ? "grid" : "base"} />
      <text x={x(t)} y={s.font} textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"} className="tick">{tick(t)}</text>
    </g>)}
    {order.map((d, i) => {
      const y = top + i * pitch + pitch / 2 + (s.small ? 9 : 0);
      return <g key={d}>
        <text x={s.small ? 0 : s.left - 12} y={s.small ? y - 15 : y + s.font * 0.35} textAnchor={s.small ? "start" : "end"} className="name">{NAMES[d]}</text>
        {children(d, y, x, s)}
      </g>;
    })}
  </svg>;
}

// ---- charts ----
export function MetricBars({ id, ...draw }: Draw & { id: string }) {
  const m = metric(id), order = ranked(m.value), max = m.value(order.at(-1)!);
  return <Rows {...draw} order={order} max={max} tick={m.show} axis={false} right={draw.big ? 130 : 84}>{(d, y, x, s) => {
    const v = m.value(d), w = Math.max(2, x(v) - s.left);
    return <g tabIndex={0} role="img" {...tip(m.show(v), NAMES[d]!, kindName(d), m.title)}>
      <rect x={0} y={y - s.row / 2} width={draw.width} height={s.row} fill="transparent" />
      <path d={bar(s.left, y - s.bar / 2, w, s.bar)} fill={color(d)} />
      <text x={s.left + w + 8} y={y + s.font * 0.35} className="value">{m.show(v)}</text>
    </g>;
  }}</Rows>;
}
const barChart = (id: string, title: string): Chart => ({
  id, title, about: metric(id).about, legend: KIND, Plot: (p) => <MetricBars id={id} {...p} />
});

/** Label side for each dot, chosen by hand because eleven names have to share a small space. */
const SIDE: Record<string, "left" | "right" | "above" | "below"> = {
  "selenium-mcp": "below", "agent-browser": "right", "playwright-cli": "right", "chrome-devtools-cli": "above", "browser-use": "above", "chrome-devtools-mcp": "below", "playwright-mcp": "below", "puppeteer-mcp": "right",
};
function CostTime({ width, big }: Draw) {
  const font = big ? 21 : 14, height = big ? 600 : 470, cost = metric("cost").value, time = metric("time").value;
  const left = font * 3.6, right = width - 12, top = font, bottom = height - font * 3.4, xs = steps(0.28, 6), ys = steps(90, 5);
  const x = (v: number) => left + (v / xs.at(-1)!) * (right - left), y = (v: number) => bottom - (v / ys.at(-1)!) * (bottom - top), r = big ? 11 : 7;
  return <svg width={width} height={height} fontSize={font}>
    {ys.map((t) => <g key={t}><line x1={left} x2={right} y1={y(t)} y2={y(t)} className={t ? "grid" : "base"} /><text x={left - 8} y={y(t) + font * 0.35} textAnchor="end" className="tick">{secs(t)}</text></g>)}
    {xs.map((t, i) => <text key={t} x={x(t)} y={bottom + font * 1.5} textAnchor={i === xs.length - 1 ? "end" : "middle"} className="tick">${t.toFixed(2)}</text>)}
    <text x={(left + right) / 2} y={height - 5} textAnchor="middle" className="tick">Cost per finished job</text>
    {ids.map((d) => {
      const px = x(cost(d)), py = y(time(d)), side = SIDE[d] ?? "right", flat = side === "left" || side === "right";
      return <g key={d} tabIndex={0} role="img" {...tip(`${usd(cost(d))}, ${secs(time(d))}`, NAMES[d]!, `${passed(runsOf(d))} of ${runsOf(d).length} runs passed`)}>
        <circle cx={px} cy={py} r={20} fill="transparent" />
        {isCli(d) ? <circle cx={px} cy={py} r={r} fill={color(d)} className="ring" /> : <rect x={px - r} y={py - r} width={2 * r} height={2 * r} rx={3} fill={color(d)} className="ring" />}
        <text x={px + (side === "right" ? r + 6 : side === "left" ? -r - 6 : 0)} y={py + (flat ? font * 0.35 : side === "above" ? -r - 6 : r + font + 1)} textAnchor={side === "right" ? "start" : side === "left" ? "end" : "middle"} className="name">{NAMES[d]}</text>
      </g>;
    })}
  </svg>;
}

/** One Tab stop per driver. The arrow keys move between that driver's runs. */
function alongRow(e: KeyboardEvent<SVGGElement>) {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, runs = [...e.currentTarget.querySelectorAll<SVGAElement>("a")], next = runs[runs.indexOf(document.activeElement as SVGAElement) + step];
  if (!step || !next) return;
  e.preventDefault();
  runs.forEach((run) => run.setAttribute("tabindex", run === next ? "0" : "-1"));
  next.focus();
}
function EveryRun(draw: Draw) {
  const order = ranked((d) => median(runsOf(d).map((r) => r.cost))), all = order.flatMap((d) => runsOf(d).map((r) => r.cost));
  return <Rows {...draw} order={order} max={Math.max(...all)} tick={(v) => `$${v.toFixed(2)}`}>{(d, y, x, s) => <>
    <g onKeyDown={alongRow}>{[...runsOf(d)].sort((a, b) => a.cost - b.cost).map((r, i) => <a key={r.id} href={`#run=${r.id}`} tabIndex={i ? -1 : 0} {...tip(usd(r.cost), `${NAMES[d]}, ${TASKS[r.task]!.name}, try ${r.trial}`, r.outcome === "pass" ? "Passed. Select to read this run" : "Ran out of time. Select to read this run")}>
      <circle cx={x(r.cost)} cy={y} r={draw.big ? 14 : 12} fill="transparent" />{isCli(d) ? <circle cx={x(r.cost)} cy={y} r={draw.big ? 8 : 5.5} fill={color(d)} fillOpacity={0.8} /> : <rect x={x(r.cost) - (draw.big ? 7 : 5)} y={y - (draw.big ? 7 : 5)} width={draw.big ? 14 : 10} height={draw.big ? 14 : 10} rx={2} fill={color(d)} fillOpacity={0.8} />}
    </a>)}</g>
    <line x1={x(median(runsOf(d).map((r) => r.cost)))} x2={x(median(runsOf(d).map((r) => r.cost)))} y1={y - s.bar / 2 - 2} y2={y + s.bar / 2 + 2} className="median" />
  </>}</Rows>;
}

const cellCost = (d: string, task: string) => mean(runsOf(d, task).map((r) => r.cost));
function TaskMap({ width, big }: Draw) {
  const font = big ? 20 : 13, tasks = Object.keys(TASKS), left = big ? 240 : 160, wide = Math.max(width, 800), gap = 2, w = (wide - left) / tasks.length, h = big ? 47 : 34, top = font * 3.8;
  const order = ranked(metric("cost").value), most = Math.max(...order.flatMap((d) => tasks.map((t) => cellCost(d, t))));
  return <svg width={wide} height={top + order.length * h} fontSize={font}>
    {tasks.map((t, i) => {
      const words = TASKS[t]!.name.split(" "), lines = words.reduce<string[]>((a, word) => { const last = a.at(-1); if (last !== undefined && (last + word).length < 11) a[a.length - 1] = `${last} ${word}`; else a.push(word); return a; }, []).slice(0, 3);
      return <text key={t} className="tick" textAnchor="middle">{lines.map((l, k) => <tspan key={k} x={left + i * w + w / 2} y={top - 9 - (lines.length - 1 - k) * font * 1.15}>{l}</tspan>)}</text>;
    })}
    {order.map((d, j) => <g key={d}><text x={left - 12} y={top + j * h + h / 2 + font * 0.35} textAnchor="end" className="name">{NAMES[d]}</text>
      {tasks.map((t, i) => {
        const v = cellCost(d, t), share = Math.round(6 + 94 * (v / most));
        return <g key={t} tabIndex={0} role="img" {...tip(usd(v), `${NAMES[d]}, ${TASKS[t]!.name}`, `Mean of 5 runs, ${passed(runsOf(d, t))} passed`)}>
          <rect x={left + i * w + gap / 2} y={top + j * h + gap / 2} width={w - gap} height={h - gap} rx={3} style={{ fill: `color-mix(in oklab, var(--heat) ${share}%, var(--surface))` }} />
          <text x={left + i * w + w / 2} y={top + j * h + h / 2 + font * 0.35} textAnchor="middle" style={{ fill: share > 64 ? "var(--on-heat)" : "var(--ink)" }}>{v.toFixed(2)}</text>
        </g>;
      })}</g>)}
  </svg>;
}

type Part = { name: string; fill: string; value: (d: string) => number };
function Stacked({ parts, show, tick, ...draw }: Draw & { parts: Part[]; show: (v: number) => string; tick: (v: number) => string }) {
  const total = (d: string) => parts.reduce((a, p) => a + p.value(d), 0), order = ranked(total);
  return <Rows {...draw} order={order} max={total(order.at(-1)!)} tick={tick}>{(d, y, x, s) => {
    let from = 0;
    return parts.map((p, i) => {
      const a = x(from), b = x((from += p.value(d))), last = i === parts.length - 1;
      return <g key={p.name} tabIndex={0} role="img" {...tip(show(p.value(d)), `${p.name}, ${NAMES[d]}`, `${Math.round((p.value(d) / total(d)) * 100)}% of ${show(total(d))}`)}>
        <path d={bar(a, y - s.bar / 2, Math.max(1, b - a - (last ? 0 : 2)), s.bar, last)} style={{ fill: p.fill }} />
      </g>;
    });
  }}</Rows>;
}
const stacked = (id: string, title: string, about: string, parts: Part[], show: (v: number) => string, tick: (v: number) => string): Chart => ({
  id, title, about, legend: parts.map((p) => [p.fill, p.name]), Plot: (p) => <Stacked parts={parts} show={show} tick={tick} {...p} />,
  head: ["Driver", ...parts.map((p) => p.name)], rows: () => ranked((d) => parts.reduce((a, p) => a + p.value(d), 0)).map((d) => [NAMES[d]!, ...parts.map((p) => show(p.value(d)))]),
});
const perRun = (f: (r: ReturnType<typeof runsOf>[number]) => number) => (d: string) => mean(runsOf(d).map(f));

const clean = (d: string) => median(runsOf(d, "triage-issue").map((r) => r.ms / 1000)), faulty = (d: string) => median(runsOf(d, "triage-quiet-fault").filter((r) => r.faults).map((r) => r.ms / 1000));
function Fault(draw: Draw) {
  const order = ranked((d) => faulty(d) - clean(d));
  return <Rows {...draw} order={order} max={Math.max(...order.map(faulty))} tick={secs} right={draw.big ? 90 : 60}>{(d, y, x, s) => <g tabIndex={0} role="img" {...tip(`${secs(faulty(d) - clean(d))} longer`, NAMES[d]!, `${secs(clean(d))} normally, ${secs(faulty(d))} with lost saves`)}>
    <rect x={s.left} y={y - s.row / 2} width={draw.width - s.left} height={s.row} fill="transparent" />
    <line x1={x(clean(d))} x2={x(faulty(d))} y1={y} y2={y} className="link" />
    <circle cx={x(clean(d))} cy={y} r={draw.big ? 9 : 6} className="ring" style={{ fill: "var(--quiet)" }} /><circle cx={x(faulty(d))} cy={y} r={draw.big ? 9 : 6} className="ring" style={{ fill: "var(--browser)" }} />
    <text x={x(faulty(d)) + (draw.big ? 18 : 12)} y={y + s.font * 0.35} className="value">+{Math.round(faulty(d) - clean(d))} s</text>
  </g>}</Rows>;
}

export function Race({ task, ...draw }: Draw & { task: string }) {
  const lanes = data.races[task]!, order = ranked((d) => lanes[d]!.ms);
  return <Rows {...draw} order={order} max={Math.max(...order.map((d) => lanes[d]!.ms / 1000))} tick={secs} right={draw.big ? 100 : 62}>{(d, y, x, s) => {
    const lane = lanes[d]!, end = x(lane.ms / 1000);
    return <a href={`#run=${lane.id}`} {...tip(lane.pass ? secs(lane.ms / 1000) : "Ran out of time", NAMES[d]!, `Browser working for ${secs(lane.browser.reduce((a, [p, q]) => a + q - p, 0) / 1000)}. Select to read this run`)}>
      <rect x={s.left} y={y - s.row / 2} width={draw.width - s.left} height={s.row} fill="transparent" />
      <rect x={s.left} y={y - s.bar / 2} width={end - s.left} height={s.bar} rx={3} style={{ fill: "var(--model)" }} />
      {lane.browser.map(([a, b]) => <rect key={a} x={x(a / 1000)} y={y - s.bar / 2} width={Math.max(1.5, x(b / 1000) - x(a / 1000))} height={s.bar} style={{ fill: "var(--browser)" }} />)}
      <text x={end + 8} y={y + s.font * 0.35} className="value">{lane.pass ? secs(lane.ms / 1000) : "Failed"}</text>
    </a>;
  }}</Rows>;
}
export const TIME_PARTS: [string, string][] = [["var(--model)", "Model thinking"], ["var(--browser)", "Browser working"]];

export const CHARTS: Chart[] = [
  {
    id: "cost-time", title: "Cheaper or faster: few drivers are both", about: "Each mark is one driver over 30 runs of the six controlled jobs. Lower left is better. Times were measured with up to four runs sharing the computer.", legend: KIND, Plot: CostTime,
  },
  {
    id: "every-run", title: "What every run cost", about: "Each dot is one of 330 runs, 30 per driver. The upright line is the driver's median. Select a dot to read that run. With a keyboard, the arrow keys move along a row.", legend: KIND, Plot: EveryRun,
    head: ["Driver", "Cheapest run", "Median", "Most expensive run"], rows: () => ranked((d) => median(runsOf(d).map((r) => r.cost))).map((d) => { const c = runsOf(d).map((r) => r.cost); return [NAMES[d]!, usd(Math.min(...c)), usd(median(c)), usd(Math.max(...c))]; }),
  },
  {
    id: "task-map", title: "No driver is cheapest at everything", about: "Mean cost in dollars for each job, five runs per square. Stronger color costs more. The last two jobs use live public websites.", Plot: TaskMap,
  },
  stacked("time-split", "Where the time goes", "Mean seconds per run. Two timed-out runs add about 25 s to Puppeteer MCP.",
    [{ name: "Model thinking", fill: "var(--model)", value: perRun((r) => r.modelMs / 1000) }, { name: "Browser working", fill: "var(--browser)", value: perRun((r) => r.toolMs / 1000) }], secs, secs),
  stacked("cost-split", "Most of the money goes on reading, not writing", "Mean cost per run. New text the model reads is the largest part for every driver. It includes page text, setup and the agent's own earlier steps.", [
    { name: "New text read", fill: "var(--part-1)", value: perRun((r) => (r.write * 4 + r.fresh * 2) / 1e6) }, { name: "Earlier text reread from cache", fill: "var(--part-2)", value: perRun((r) => (r.read * 0.1) / 1e6) }, { name: "Model's own writing", fill: "var(--part-3)", value: perRun((r) => (r.output * 10) / 1e6) },
  ], usd, (v) => `$${v.toFixed(2)}`),
  {
    id: "lost-save", title: "The price of a save that silently fails", about: "Median time for the same job on a normal server, and on one that drops label saves until a milestone is set. Every agent that met the fault noticed it. One Selenium MCP run never met it and is left out.", legend: [["var(--quiet)", "Normal"], ["var(--browser)", "Saves lost"]], Plot: Fault,
    head: ["Driver", "Normal", "Saves lost", "Extra time"], rows: () => ranked((d) => faulty(d) - clean(d)).map((d) => [NAMES[d]!, secs(clean(d)), secs(faulty(d)), secs(faulty(d) - clean(d))]),
  },
];
/** Everything that can be saved as a picture. */
export const PICTURES: Chart[] = [
  { id: "race", title: "The same job, eleven ways", about: `${TASKS["triage-issue"]!.about} Each bar is the driver's middle run of five.`, legend: TIME_PARTS, Plot: (p) => <Race task="triage-issue" {...p} /> },
  barChart("cost", "What each driver costs per finished job"), barChart("time", "How long each driver takes"), barChart("tokens", "Tokens per finished job"), barChart("failed", "Browser actions that failed, per run"),
  ...CHARTS,
];

export const Legend = ({ items }: { items: [string, string][] }) => <ul className="legend">{items.map(([fill, name]) => <li key={name}><i className="mark" style={{ background: fill, borderRadius: fill === "var(--cli)" ? "50%" : undefined }} />{name}</li>)}</ul>;
export function Numbers({ chart }: { chart: Chart }) {
  const [open, setOpen] = useState(false);
  if (!chart.head || !chart.rows) return null;
  return <details onToggle={(e) => setOpen(e.currentTarget.open)}><summary>Show the numbers</summary>
    {open && <div className="scroll" tabIndex={0} role="region" aria-label={`${chart.title}, as a table`}><table><thead><tr>{chart.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{chart.rows().map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>))}</tr>)}</tbody></table></div>}</details>;
}
