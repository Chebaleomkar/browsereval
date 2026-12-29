import { AnimatePresence, motion } from "motion/react";
import { RotateCcw } from "lucide-react";
import { useState, useMemo } from "react";
import { KIND, Legend, PICTURES, tip } from "./charts.tsx";
import { best, ids, isCli, kindName, MEASURES, measure, NAMES, passed, quantile, runsOf, TASKS, type Metric } from "./data.ts";
import { dot, Item, Num, Panel, Reveal, Section, Segmented, SPRING, useWidth } from "./ui.tsx";

type Job = "all" | keyof typeof TASKS & string;
type Mark = { driver: string; value: number; low: number; high: number; note: string };
const JOBS: [Job, string][] = [["all", "Six controlled jobs"], ...Object.entries(TASKS).filter(([id]) => id !== "triage-quiet-fault").map(([id, t]) => [id, t.name] as [Job, string])];
const runsFor = (driver: string, job: Job) => runsOf(driver, job === "all" ? undefined : job);

/** The middle 80% of single runs, or all five when one job is chosen. */
function markFor(m: Metric, driver: string, job: Job): Mark {
  const runs = runsFor(driver, job), value = m.of(runs, driver), each = m.each ? runs.map(m.each).filter((v) => v !== null) : [], wide = runs.length > 5;
  const low = each.length ? quantile(each, wide ? 0.1 : 0) : value, high = each.length ? quantile(each, wide ? 0.9 : 1) : value;
  return { driver, value, low, high, note: each.length ? `${wide ? "Middle 80% of runs" : "All five runs"}: ${m.show(low)} to ${m.show(high)}` : m.id === "idle" ? "Median of three runs with nothing to do" : `${passed(runs)} of ${runs.length} runs passed` };
}

type Focus = { focus: string | null; setFocus: (driver: string | null) => void };
function Bars({ m, marks, focus, setFocus }: { m: Metric; marks: Mark[] } & Focus) {
  const [box, width] = useWidth<HTMLUListElement>(), names = width < 440 ? 0 : 188, track = width - names, room = track - 78;
  const max = Math.max(...marks.map((k) => Math.max(k.value, k.high))) || 1, x = (v: number) => (v / max) * room;
  return <ul ref={box}><AnimatePresence mode="popLayout" initial={false}>{width > 0 && marks.map((k) => {
    const hint = tip(m.show(k.value), NAMES[k.driver]!, kindName(k.driver), m.title, k.note), dim = focus !== null && focus !== k.driver;
    return <motion.li key={k.driver} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SPRING}>
      <div tabIndex={0} role="img" {...hint} onPointerEnter={() => setFocus(k.driver)} onPointerLeave={() => { hint.onPointerLeave(); setFocus(null); }} className={names ? "flex h-9 items-center" : "flex h-14 flex-col justify-center"}>
        <span className={`flex shrink-0 items-center gap-2 text-sm whitespace-nowrap ${names ? "justify-end pr-3" : ""}`} style={{ width: names || undefined }}>{NAMES[k.driver]}{dot(isCli(k.driver))}</span>
        <span className="relative block h-5" style={{ width: track }}>
          <motion.span animate={{ opacity: dim ? 0.35 : 1 }} transition={SPRING} className="absolute inset-y-0 left-0 overflow-hidden rounded-r-[4px]" style={{ width: room }}>
            <motion.span initial={{ x: -room }} animate={{ x: x(k.value) - room }} transition={SPRING} className={`mark absolute inset-0 rounded-r-[4px] ${isCli(k.driver) ? "bg-cli" : "bg-mcp"}`} />
          </motion.span>
          {m.each && <>
            <motion.span initial={false} animate={{ x: x(k.low), scaleX: (x(k.high) - x(k.low)) / room }} transition={SPRING} className="mark absolute top-1/2 left-0 -mt-px h-0.5 origin-left bg-white shadow-[0_1px_0_#09090b,0_-1px_0_#09090b]" style={{ width: room }} />
            {[k.low, k.high].map((v, i) => <motion.span key={i} initial={false} animate={{ x: x(v) - 1 }} transition={SPRING} className="mark absolute top-1/2 left-0 -mt-[5px] h-2.5 w-0.5 bg-white shadow-[0_0_0_1px_#09090b]" />)}
          </>}
          <motion.span initial={{ x: 8 }} animate={{ x: x(Math.max(k.value, k.high)) + 10 }} transition={SPRING} className="absolute top-1/2 left-0 text-[13px]" style={{ y: "-50%" }}><Num value={k.value} show={m.show} /></motion.span>
        </span>
      </div>
    </motion.li>;
  })}</AnimatePresence></ul>;
}

function ticks(max: number) {
  const raw = max / 4, power = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw)!;
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
}
type Spot = { driver: string; x: number; y: number };
type Box = [number, number, number, number];
type Label = { x: number; y: number; /** Where the line back to the mark ends, when the name is too far away to do without one. */ line: [number, number] | null };
const ANGLES = [0, 180, 270, 90, 315, 225, 45, 135, 340, 200, 20, 160, 290, 250, 70, 110].map((a) => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)] as const);
const inside = (x: number, y: number, b: Box) => x > b[0] && x < b[2] && y > b[1] && y < b[3];
function place(order: Spot[], spots: Spot[], width: number, floor: number) {
  const marks = spots.map((s): Box => [s.x - 9, s.y - 9, s.x + 9, s.y + 9]), names: Box[] = [], lines: [number, number][] = [], out = new Map<string, Label>();
  let cost = 0;
  for (const s of order) {
    const w = NAMES[s.driver]!.length * 6.7 + 2, others = marks.filter((_, i) => spots[i] !== s);
    search: for (const away of [0, 10, 20, 32, 46, 62, 80, 100]) for (const [h, v] of ANGLES) {
      const x = s.x + h * (12 + away + w / 2) - w / 2, y = s.y + v * (18 + away) - 8, b: Box = [x, y, x + w, y + 16];
      if (x < 54 || b[2] > width - 4 || y < 0 || b[3] > floor || [...marks, ...names].some((t) => b[2] + 5 >= t[0] && x - 5 <= t[2] && b[3] >= t[1] && y <= t[3]) || lines.some(([a, c]) => inside(a, c, b))) continue;
      const end: [number, number] = [Math.max(x, Math.min(s.x, b[2])), Math.max(y, Math.min(s.y, b[3]))], path = away ? [0.2, 0.35, 0.5, 0.65, 0.8, 0.95].map((k): [number, number] => [s.x + (end[0] - s.x) * k, s.y + (end[1] - s.y) * k]) : [];
      if (path.some(([a, c]) => [...others, ...names].some((t) => inside(a, c, t)))) continue;
      names.push(b); lines.push(...path); cost += away;
      out.set(s.driver, { x: x - s.x, y: y + 12 - s.y, line: away ? [end[0] - s.x, end[1] - s.y] : null });
      break search;
    }
  }
  return { out, cost: cost + (spots.length - out.size) * 1000 };
}
/** Finds each name a place that touches no other name, mark or line. The result depends on who goes first, so it tries several orders and keeps the best. */
function labels(spots: Spot[], width: number, floor: number) {
  const near = (s: Spot) => spots.filter((o) => Math.hypot(o.x - s.x, o.y - s.y) < 90).length, keys: ((s: Spot) => number)[] = [near, (s) => s.x, (s) => s.y, (s) => s.x + s.y, (s) => s.x - s.y, (s) => NAMES[s.driver]!.length];
  return keys.flatMap((key) => [1, -1].map((sign) => place([...spots].sort((a, b) => sign * (key(a) - key(b))), spots, width, floor))).sort((a, b) => a.cost - b.cost)[0]!.out;
}
function Scatter({ m, job, drivers, focus, setFocus }: { m: Metric; job: Job; drivers: string[] } & Focus) {
  const [box, width] = useWidth<HTMLDivElement>(), cost = measure("cost"), left = 52, bottom = 336, top = 12, right = width - 20;
  const at = drivers.map((d) => ({ d, x: cost.of(runsFor(d, job), d), y: m.of(runsFor(d, job), d) }));
  const mx = Math.max(...at.map((p) => p.x)) * 1.08 || 1, my = Math.max(...at.map((p) => p.y)) * 1.1 || 1, sx = (v: number) => left + (v / mx) * (right - left), sy = (v: number) => bottom - (v / my) * (bottom - top);
  const spots = at.map((p) => ({ driver: p.d, x: sx(p.x), y: sy(p.y) })), named = useMemo(() => labels(spots, width, bottom - 3), [m, job, drivers.join(), width]);
  // Too crowded for every name: number the marks from left to right and list the names underneath.
  const key = named.size < spots.length ? [...spots].sort((a, b) => a.x - b.x || a.y - b.y).map((s) => s.driver) : null;
  const short = (v: number) => (v >= 10000 ? `${Math.round(v / 1000)}k` : m.show(v)), fade = { exit: { opacity: 0 }, transition: SPRING };
  return <div ref={box}>{width > 0 && <svg width={width} height={380} fontSize={12.5}>
    <AnimatePresence initial={false}>
      {ticks(my).map((t) => <motion.g key={`${m.id}${t}`} {...fade} animate={{ opacity: 1, y: sy(t) }} initial={{ opacity: 0, y: sy(t) }}><line x1={left} x2={right} className={t ? "grid" : "base"} /><text x={left - 8} y={4} textAnchor="end" className="tick">{short(t)}</text></motion.g>)}
      {ticks(mx).map((t) => <motion.text key={`x${t}`} {...fade} animate={{ opacity: 1, x: sx(t) }} initial={{ opacity: 0, x: sx(t) }} y={bottom + 20} textAnchor="middle" className="tick">${t.toFixed(2)}</motion.text>)}
    </AnimatePresence>
    <text x={(left + right) / 2} y={374} textAnchor="middle" className="tick">Cost per finished job</text>
    <AnimatePresence initial={false}>{at.map((p, i) => {
      const spot = spots[i]!, hint = tip(`${cost.show(p.x)}, ${m.show(p.y)}`, NAMES[p.d]!, kindName(p.d), `Cost, then ${m.title.toLowerCase()}`), name = named.get(p.d);
      return <motion.g key={p.d} initial={{ opacity: 0, x: spot.x, y: spot.y }} animate={{ opacity: 1, x: spot.x, y: spot.y }} exit={{ opacity: 0 }} transition={SPRING}
        tabIndex={0} role="img" {...hint} onPointerEnter={() => setFocus(p.d)} onPointerLeave={() => { hint.onPointerLeave(); setFocus(null); }}>
        <circle r={18} fill="transparent" />
        {!key && name?.line && <line x2={name.line[0]} y2={name.line[1]} className="base" />}
        <motion.g animate={{ opacity: focus !== null && focus !== p.d ? 0.35 : 1 }} transition={SPRING}>{isCli(p.d) ? <circle r={key ? 9 : 6.5} className="ring fill-cli" /> : <rect x={key ? -8.5 : -6.5} y={key ? -8.5 : -6.5} width={key ? 17 : 13} height={key ? 17 : 13} rx={3} className="ring fill-mcp" />}{key && <text y={4} textAnchor="middle" fontSize={11} fontWeight={700} className="on-mark">{key.indexOf(p.d) + 1}</text>}</motion.g>
        {!key && name && <motion.text className="halo" initial={false} animate={{ x: name.x, y: name.y }} transition={SPRING}>{NAMES[p.d]}</motion.text>}
      </motion.g>;
    })}</AnimatePresence>
  </svg>}{key && <ol aria-label="Names of the numbered marks" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">{key.map((d, i) => <li key={d} className="flex items-center gap-1.5"><span className="font-mono text-soft tabular-nums">{i + 1}</span>{NAMES[d]}{dot(isCli(d))}</li>)}</ol>}</div>;
}

export function EvaluationCharts() {
  const [id, setId] = useState("cost"), [base, setJob] = useState<Job>("all"), [lost, setLost] = useState(false), [off, setOff] = useState<Set<string>>(new Set()), [focus, setFocus] = useState<string | null>(null);
  const job: Job = base === "triage-issue" && lost ? "triage-quiet-fault" : base, m = measure(id), shown = ids.filter((d) => !off.has(d)), value = (d: string) => m.of(runsFor(d, job), d);
  const marks = best(m, shown, value).map((d) => markFor(m, d, job)), across = m.id === "cost" || m.id === "pass" ? measure("time") : m;
  const only = (keep: (d: string) => boolean) => setOff(new Set(ids.filter((d) => !keep(d)))), toggle = (d: string) => setOff((was) => { const next = new Set(was); if (!next.delete(d)) next.add(d); return next; });
  const group = off.size === 0 ? "all" : ids.every((d) => off.has(d) !== isCli(d)) ? "cli" : ids.every((d) => off.has(d) === isCli(d)) ? "mcp" : "custom";
  const picture = job === "all" && !off.size && PICTURES.some((p) => p.id === id);
  return <Section id="compare" title="Compare the drivers" about="Every number is measured, and all but the setup size come from the 440 published runs. Change the measure, the job or the drivers, and both charts follow.">
    <Reveal className="mt-6 grid gap-3">
      <Item><Segmented label="Measure" pill="activeMetricPill" options={MEASURES.map((x) => [x.id, x.label] as const)} value={id} onChange={setId} /></Item>
      <Item className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-soft">Job <select className="ml-1.5" value={base} onChange={(e) => setJob(e.target.value)}>{JOBS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        <Segmented compact label="Interface" options={[["all", "All drivers"], ["cli", "Command line"], ["mcp", "MCP server"]] as [string, string][]} value={group} onChange={(v) => only((d) => v === "all" || isCli(d) === (v === "cli"))} />
        <AnimatePresence mode="popLayout">{base === "triage-issue" && <motion.div key="fault" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={SPRING}>
          <Segmented compact label="Server" options={[["clean", "Normal server"], ["lost", "Label saves silently lost"]]} value={lost ? "lost" : "clean"} onChange={(v) => setLost(v === "lost")} />
        </motion.div>}</AnimatePresence>
      </Item>
      <Item className="flex flex-wrap items-center gap-1.5">
        {ids.map((d) => <motion.button key={d} data-chip type="button" whileTap={{ scale: 0.96 }} transition={SPRING} aria-pressed={!off.has(d)} onClick={() => toggle(d)} className={`flex min-h-8 items-center gap-2 rounded-full border border-line px-3 text-[13px] transition-opacity ${off.has(d) ? "text-soft" : "bg-surface"}`}>{off.has(d) ? <i aria-hidden className="size-2.5 rounded-full border border-soft" /> : dot(isCli(d))}{NAMES[d]}</motion.button>)}
      </Item>
    </Reveal>
    <Reveal className="mt-5 grid gap-4 lg:grid-cols-2" amount={0.02}>
      <Item className="min-w-0"><Panel className="h-full p-4 sm:p-6">
        <h3>{m.title}</h3><p className="mt-1 mb-3 min-h-15 text-sm text-soft">{m.about} {m.better === "low" ? "Lower is better." : "Higher is better."}{m.each && ` The thin line spans ${job === "all" ? "the middle 80% of single runs" : "all five runs"}.`}</p>
        <div className="mb-3 text-sm"><Legend items={KIND} /></div>
        <Bars m={m} marks={marks} focus={focus} setFocus={setFocus} />
        {!shown.length && <button type="button" onClick={(e) => { e.currentTarget.closest("section")!.querySelector<HTMLElement>("[data-chip]")?.focus(); setOff(new Set()); }} className="flex items-center gap-2 text-link"><RotateCcw size={15} /> Show all drivers again</button>}
      </Panel></Item>
      <Item className="min-w-0"><Panel className="h-full p-4 sm:p-6">
        <h3>Cost against {across.label.toLowerCase()}</h3><p className="mt-1 mb-3 min-h-15 text-sm text-soft">Lower left is better. Point at or tap a mark for its details. {across.id === "time" && "Up to four runs shared the computer, so small time gaps mean little."}{job === "triage-quiet-fault" && " One Selenium MCP run set the milestone first, so it lost no saves."}</p>
        <div className="mb-3 text-sm"><Legend items={KIND} /></div>
        {shown.length > 0 && <Scatter m={across} job={job} drivers={shown} focus={focus} setFocus={setFocus} />}
      </Panel></Item>
    </Reveal>
    <div className="mt-3 flex flex-wrap items-start justify-between gap-3 text-sm">
      <details className="min-w-0 flex-1"><summary>Show the numbers</summary><div className="scroll" tabIndex={0} role="region" aria-label="Every measure as a table"><table><thead><tr><th scope="col">Driver</th>{MEASURES.map((x) => <th key={x.id} scope="col">{x.label}</th>)}</tr></thead>
        <tbody>{marks.map((k) => <tr key={k.driver}><th scope="row">{NAMES[k.driver]}</th>{MEASURES.map((x) => <td key={x.id}>{x.show(x.of(runsFor(k.driver, job), k.driver))}</td>)}</tr>)}</tbody></table></div></details>
      {picture && <a className="save" href={`./charts/${id}.png`} download={`browsereval-${id}.png`}>Download as picture</a>}
    </div>
  </Section>;
}
