import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { best, data, ids, isCli, MEASURES, measure, NAMES, passed, runsOf, TASKS, type Metric } from "./data.ts";
import { dot, Item, Num, Panel, Reveal, Section, Segmented, SPRING } from "./ui.tsx";

const SHOWN = ["cost", "time", "tokens", "failed", "pass"] as const;
type RunRecord = { runId: string } & Record<string, unknown>;
let records: Promise<Map<string, RunRecord>> | undefined;
/** results.json is 680 kB, so it is fetched only when someone asks for raw records. */
const loadRecords = () => (records ??= fetch("./results.json").then((r) => { if (!r.ok) throw new Error(`results.json: ${r.status}`); return r.json() as Promise<{ runs: RunRecord[] }>; })
  .then(({ runs }) => new Map(runs.map((r) => [r.runId, r])), (e: unknown) => { records = undefined; throw e; }));

/** Which driver is ahead, and by what share of the larger value. */
function gap(m: Metric, a: number, b: number) {
  if (a === b) return { ahead: null, share: 0 };
  return { ahead: (m.better === "low" ? a < b : a > b) ? "a" as const : "b" as const, share: Math.abs(a - b) / Math.max(a, b) };
}
function Delta({ m, a, b }: { m: Metric; a: string; b: string }) {
  const va = m.value(a), vb = m.value(b), { ahead, share } = gap(m, va, vb), shown = (v: number) => Number(m.show(v).replace(/[^\d.]/g, "")), away = Math.abs(shown(va) - shown(vb));
  return <li className="grid grid-cols-[4.75rem_minmax(0,1fr)_4.75rem] items-center gap-3 border-t border-line py-2.5 text-sm sm:grid-cols-[7rem_minmax(0,1fr)_7rem]">
    <span className={`text-right ${ahead === "a" ? "text-ink" : "text-soft"}`}><span className="sr-only">{NAMES[a]} </span><Num value={va} show={m.show} /></span>
    <div className="min-w-0">
      <div className="mb-1.5 flex flex-wrap justify-center gap-x-2 text-center"><span>{m.label}</span><span className="text-soft">{ahead ? <>{NAMES[ahead === "a" ? a : b]} {m.better === "low" ? "lower" : "higher"} by <span className="font-mono tabular-nums">{m.show(away)}</span></> : "the same"}</span></div>
      <div className="grid h-1.5 grid-cols-2 gap-0.5" aria-hidden>{(["a", "b"] as const).map((side) => <span key={side} className={`relative overflow-hidden bg-white/6 ${side === "a" ? "rounded-l-full" : "rounded-r-full"}`}>
        <motion.span initial={{ x: side === "a" ? "100%" : "-100%" }} animate={{ x: `${(side === "a" ? 1 : -1) * (100 - (ahead === side ? share * 100 : 0))}%` }} transition={SPRING} className={`mark absolute inset-0 ${isCli(side === "a" ? a : b) ? "bg-cli" : "bg-mcp"}`} />
      </span>)}</div>
    </div>
    <span className={ahead === "b" ? "text-ink" : "text-soft"}><span className="sr-only">{NAMES[b]} </span><Num value={vb} show={m.show} /></span>
  </li>;
}

function Failures({ driver }: { driver: string }) {
  const list = data.failures[driver] ?? [];
  return <div className="min-w-0"><h4 className="flex items-center gap-2 font-semibold">{dot(isCli(driver))}{NAMES[driver]}</h4>
    {list.length ? <ul className="mt-2 grid gap-3">{list.map((f) => <li key={f.kind} className="text-sm"><div className="flex justify-between gap-3"><span>{f.kind}</span><span className="font-mono tabular-nums">{f.count}</span></div>
      <a href={`#run=${f.run}`} className="mt-0.5 line-clamp-2 font-mono text-xs break-words text-soft no-underline hover:text-ink">{f.example}</a></li>)}</ul> : <p className="mt-2 text-sm text-soft">No call failed in 30 runs.</p>}
    {data.refused[driver] && <p className="mt-3 text-sm text-soft">The benchmark's own rules also refused {data.refused[driver]} commands. Those are not counted as failures.</p>}
  </div>;
}

function Raw({ drivers }: { drivers: string[] }) {
  const [task, setTask] = useState("triage-issue"), [trial, setTrial] = useState("1"), [all, setAll] = useState<Map<string, RunRecord> | "failed" | null>(null), [again, setAgain] = useState(0);
  useEffect(() => { let live = true; loadRecords().then((r) => live && setAll(r), (e: unknown) => { console.error(e); if (live) setAll("failed"); }); return () => { live = false; }; }, [again]);
  return <div className="mt-3">
    <div className="flex flex-wrap items-center gap-3"><select aria-label="Job" value={task} onChange={(e) => setTask(e.target.value)}>{Object.entries(TASKS).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}</select>
      <Segmented compact label="Try" options={["1", "2", "3", "4", "5"].map((n) => [n, `Try ${n}`] as const)} value={trial} onChange={setTrial} /></div>
    {all === null && <p className="mt-3 text-sm text-soft">Loading the records…</p>}
    {all === "failed" && <p className="mt-3 text-sm">The records didn't load. <button type="button" className="text-link underline" onClick={(e) => { e.currentTarget.closest("details")!.querySelector("select")!.focus(); setAll(null); setAgain(again + 1); }}>Try again</button></p>}
    {all instanceof Map && <div className="mt-3 grid gap-3 md:grid-cols-2">{drivers.map((d) => {
      const run = runsOf(d, task).find((r) => r.trial === Number(trial))!;
      return <pre key={d} tabIndex={0} aria-label={`${NAMES[d]}, raw record`} className="max-h-96 min-w-0 overflow-auto rounded-lg border border-line bg-page p-3 font-mono text-xs leading-relaxed">{JSON.stringify(all.get(run.id), null, 2)}</pre>;
    })}</div>}
  </div>;
}

function Diff({ a, b, close }: { a: string; b: string; close: () => void }) {
  const [raw, setRaw] = useState(false);
  return <Panel className="relative p-4 sm:p-6">
    <button type="button" onClick={close} aria-label="Close the comparison" className="absolute top-2 right-2 grid size-9 place-items-center rounded-lg text-soft hover:bg-white/10 hover:text-ink"><X size={17} /></button>
    <h3 className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-8"><span className="flex items-center gap-2">{dot(isCli(a))}{NAMES[a]}</span>{" "}<span className="text-sm font-normal text-soft">against</span>{" "}<span className="flex items-center gap-2">{dot(isCli(b))}{NAMES[b]}</span></h3>
    <p className="mt-1 mb-3 text-center text-sm text-soft">Six controlled jobs, 30 runs each. Setup size comes from separate runs. The bar points to the better driver.</p>
    <ul>{MEASURES.map((m) => <Delta key={m.id} m={m} a={a} b={b} />)}</ul>
    <div className="border-t border-line pt-5"><h3>What went wrong along the way</h3><p className="mt-1 mb-4 text-sm text-soft">Browser calls each driver reported as failed, or never answered, in those runs. Agents recovered from nearly all of them.</p>
      <div className="grid gap-6 md:grid-cols-2"><Failures driver={a} /><Failures driver={b} /></div></div>
    <details className="mt-5 border-t border-line pt-4" onToggle={(e) => setRaw(e.currentTarget.open)}><summary>Compare the raw records</summary>{raw && <Raw drivers={[a, b]} />}</details>
  </Panel>;
}

export function BenchmarkMatrix() {
  const [id, setId] = useState<string>("cost"), [pick, setPick] = useState<string[]>(["browser-use", "playwright-mcp"]), m = measure(id), tasks = Object.keys(TASKS);
  const cell = (d: string, t: string) => m.of(runsOf(d, t), d), order = best(m, ids, m.value), values = ids.flatMap((d) => tasks.map((t) => cell(d, t))), low = Math.min(...values), high = Math.max(...values);
  const choose = (d: string) => setPick((was) => (was.includes(d) ? was.filter((x) => x !== d) : [...was, d].slice(-2)));
  const heat = (v: number) => Math.round(5 + 85 * (high === low ? 0 : m.better === "low" ? (v - low) / (high - low) : (high - v) / (high - low)));
  return <Section id="matrix" title="Every driver on every job" about="Each square is five runs of one job. Stronger color is worse. Choose any two drivers to compare them side by side.">
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><Segmented label="Measure for the grid" options={SHOWN.map((x) => [x as string, measure(x).label] as const)} value={id} onChange={setId} />
      <p className="text-sm text-soft" aria-live="polite">{pick.length === 2 ? "Choosing another driver replaces the older choice." : pick.length === 1 ? "Choose one more driver." : "Choose two drivers."}</p></div>
    <Reveal amount={0.05}><Item><Panel className="mt-4 overflow-x-auto p-2 sm:p-4"><table className="w-full min-w-[860px] table-fixed border-separate border-spacing-0.5 text-[13px]">
      <thead><tr><th scope="col" className="w-48 border-0">Driver</th>{tasks.map((t) => <th key={t} scope="col" className="border-0 px-1 text-center">{TASKS[t]!.name}</th>)}</tr></thead>
      <tbody>{order.map((d) => { const on = pick.includes(d); return <motion.tr key={d} layout="position" transition={SPRING}>
        <th scope="row" className="border-0 p-0"><motion.button type="button" data-driver={d} whileTap={{ scale: 0.98 }} transition={SPRING} aria-pressed={on} onClick={() => choose(d)} className={`flex h-9 w-full items-center gap-2 rounded-md border px-2.5 text-left font-normal ${on ? "border-white/30 bg-white/10 text-ink" : "border-transparent text-soft hover:bg-white/5 hover:text-ink"}`}>{dot(isCli(d))}{NAMES[d]}</motion.button></th>
        {tasks.map((t) => { const v = cell(d, t), share = heat(v), runs = runsOf(d, t); return <td key={t} onClick={() => choose(d)} title={`${NAMES[d]}, ${TASKS[t]!.name}: ${m.show(v)}, ${passed(runs)} of ${runs.length} passed`} className={`mark h-9 cursor-pointer rounded-md border-0 p-0 text-center font-mono tabular-nums transition-[background-color,box-shadow] duration-200 ${on ? "shadow-[inset_0_0_0_1px_rgb(255_255_255/0.35)]" : ""}`} style={{ background: `color-mix(in oklab, var(--heat) ${share}%, var(--surface))`, color: share > 58 ? "#000" : "#fff" }}>{m.show(v)}</td>; })}
      </motion.tr>; })}</tbody>
    </table></Panel></Item></Reveal>
    <div className="mt-4"><AnimatePresence mode="popLayout" initial={false}>{pick.length === 2 && <motion.div key="diff" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={SPRING}><Diff a={pick[0]!} b={pick[1]!} close={() => { document.querySelector<HTMLElement>(`[data-driver="${pick[0]}"]`)?.focus(); setPick([]); }} /></motion.div>}</AnimatePresence></div>
  </Section>;
}
