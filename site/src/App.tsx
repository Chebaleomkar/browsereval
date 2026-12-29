import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { ReactNode } from "react";
import { BenchmarkMatrix } from "./BenchmarkMatrix.tsx";
import { CHARTS, Legend, Numbers, PICTURES, Race, TIME_PARTS } from "./charts.tsx";
import type { Chart, Draw } from "./charts.tsx";
import { data, ids, NAMES, passed, runsOf, TASKS } from "./data.ts";
import { DriverReplayPlayer, runById, useTrace } from "./DriverReplayPlayer.tsx";
import { DriverWalkthrough } from "./DriverWalkthrough.tsx";
import { EvaluationCharts } from "./EvaluationCharts.tsx";
import { Trace } from "./Trace.tsx";
import { Item, Panel, Reveal, Section, SPRING, useWidth } from "./ui.tsx";

const REPO = "https://github.com/Chebaleomkar/browsereval";
const AUTHOR = { name: "Omkar Chebale", site: "https://omkarchebale.vercel.app/", github: "https://github.com/Chebaleomkar", x: "https://x.com/omkarchebale" };
const Byline = () => <>Built by <a className="font-semibold text-ink underline decoration-white/30 underline-offset-4 hover:decoration-white" href={AUTHOR.site} rel="author">{AUTHOR.name}</a></>;

/** The tab icon's three bars, next to the name. */
const Brand = () => <a href="#" aria-label="BrowseEval, back to the top" className="group flex shrink-0 items-center gap-2.5 text-[17px] font-bold tracking-tight">
  <span className="grid size-8 place-items-center rounded-lg border border-white/10 bg-raised transition-colors group-hover:border-white/25"><svg width={16} height={16} viewBox="0 0 32 32" aria-hidden="true" className="mark">
    {[[3, 32, "fill-cli"], [13, 20, "fill-mcp"], [23, 26, "fill-cli"]].map(([y, w, fill], i) => <rect key={y} y={y} width={w} height={7} rx={2} style={{ transitionDelay: `${i * 40}ms` }} className={`${fill} origin-left transition-transform duration-300 motion-safe:group-hover:scale-x-75`} />)}
  </svg></span>
  <span className="text-ink">Browse<span className="text-soft transition-colors group-hover:text-ink">Eval</span></span>
</a>;

/** Draws at the real pixel width, so text never scales. */
function Fit({ children }: { children: (width: number) => ReactNode }) {
  const [box, width] = useWidth<HTMLDivElement>();
  return <div className="fit" ref={box}>{width > 0 && children(width)}</div>;
}

const Picture = ({ id }: { id: string }) => <a className="save" href={`./charts/${id}.png`} download={`browsereval-${id}.png`}>Download as picture</a>;

function Figure({ chart }: { chart: Chart }) {
  return <Reveal className="figure" id={chart.id}>
    <Item><h2>{chart.title}</h2></Item><Item><p className="mt-2 max-w-[68ch] text-soft">{chart.about}</p></Item>
    <Item><Panel className="mt-5 p-4 sm:p-6">{chart.legend && <div className="mb-4 text-sm"><Legend items={chart.legend} /></div>}
      <Fit>{(width) => <chart.Plot width={width} />}</Fit></Panel>
      <footer className="text-sm"><Numbers chart={chart} /><Picture id={chart.id} /></footer></Item>
  </Reveal>;
}

const FACTS: [number, string][] = [[data.runs.length, "graded runs"], [passed(data.runs), "of them passed"], [ids.length, "browser drivers"], [Object.keys(TASKS).length, "different jobs"]];
function Hero() {
  const [task, setTask] = useState("triage-issue"), [go, setGo] = useState(0);
  return <section className="pt-12 sm:pt-20">
    <Reveal amount={0.1}>
      <Item><h1 className="max-w-[22ch] leading-[1.14] text-soft">Which <span className="relative inline-block whitespace-nowrap text-ink">browser driver<motion.span aria-hidden="true" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...SPRING, delay: 0.35 }} className="mark absolute inset-x-0 -bottom-[0.08em] h-[0.08em] origin-left rounded-full bg-cli" /></span> should your coding agent use?</h1></Item>
      <Item><p className="mt-5 text-soft"><Byline /></p></Item>
      <Item className="mt-6 grid max-w-[62rem] gap-x-12 gap-y-4 text-lg text-soft md:grid-cols-2">
        <p>One coding agent did the same eight jobs through eleven browser drivers, five times each. Almost every run passed, so the choice comes down to cost and speed.</p>
        <p><b className="font-semibold text-ink">browser-use</b> cost the least, at $0.104 per finished job. <b className="font-semibold text-ink">Playwright MCP</b> was the fastest, with a median of 32 seconds.</p>
      </Item>
      <dl className="mt-9 grid grid-cols-2 gap-y-5 border-y border-line py-5 md:grid-cols-4">{FACTS.map(([n, name]) => <Item key={name} className="flex flex-col-reverse"><dt className="text-sm text-soft">{name}</dt><dd className="font-mono text-3xl tracking-tight tabular-nums">{n}</dd></Item>)}</dl>
    </Reveal>
    <Panel className="mt-8 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3"><div><h2 className="text-xl">The same job, eleven ways</h2><p className="mt-1 max-w-[60ch] text-sm text-soft">{TASKS[task]!.about} Each bar is the driver's middle run of five.</p></div>
        <label className="text-sm text-soft">Job <select className="ml-1.5" value={task} onChange={(e) => { setTask(e.target.value); setGo(go + 1); }}>{Object.entries(TASKS).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}</select></label></div>
      <div className="mt-4 mb-3 flex flex-wrap items-center justify-between gap-3 text-sm"><Legend items={TIME_PARTS} /><motion.button type="button" whileTap={{ scale: 0.96 }} transition={SPRING} onClick={() => setGo(go + 1)} className="flex min-h-9 items-center gap-2 rounded-lg border border-line px-3 hover:bg-white/5"><RotateCcw size={14} />Run again</motion.button></div>
      <Fit>{(width) => <div className="run" key={go}><Race task={task} width={width} /></div>}</Fit>
    </Panel>
  </section>;
}

const middle = (driver: string, task: string) => data.races[task]![driver]!.id;
/** Runs worth watching first. The timed-out one is looked up, because the middle run may have passed. */
const PICKS: [string, string][] = [["A clean pass", middle("playwright-mcp", "triage-issue")], ["Lost saves, noticed and repeated", middle("chrome-devtools-mcp", "triage-quiet-fault")], ["A run that timed out", data.runs.find((r) => r.outcome === "timeout")!.id]];
function Replay() {
  const [id, setId] = useState(PICKS[0]![1]), run = runById(id)!, { steps, retry } = useTrace(run);
  const choose = (driver: string, task: string) => setId(middle(driver, task));
  return <Section id="replay" title="Watch a run" about="Replayed from the published trace, with its real timing. The window shows the text the driver gave the model, not a recording. Traces hold no screenshots or coordinates, so the layout and cursor path are illustrative.">
    <div className="mt-6 mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm">
      <label className="text-soft">Driver <select className="ml-1.5" value={run.driver} onChange={(e) => choose(e.target.value, run.task)}>{ids.map((d) => <option key={d} value={d}>{NAMES[d]}</option>)}</select></label>
      <label className="text-soft">Job <select className="ml-1.5" value={run.task} onChange={(e) => choose(run.driver, e.target.value)}>{Object.entries(TASKS).map(([t, { name }]) => <option key={t} value={t}>{name}</option>)}</select></label>
      <div className="flex flex-wrap gap-1.5">{PICKS.map(([name, pick]) => <motion.button key={name} type="button" whileTap={{ scale: 0.96 }} transition={SPRING} aria-pressed={pick === id} onClick={() => setId(pick)} className={`min-h-9 rounded-full border px-3 ${pick === id ? "border-white/30 bg-white/10" : "border-line text-soft hover:text-ink"}`}>{name}</motion.button>)}</div>
      <a href={`#run=${id}`}>Read it step by step</a>
    </div>
    <div className="min-h-[885px] sm:min-h-[841px] lg:min-h-[641px]"><AnimatePresence mode="popLayout" initial={false}><motion.div key={Array.isArray(steps) ? id : "wait"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SPRING}>
      {Array.isArray(steps) ? <DriverReplayPlayer run={run} steps={steps} autoPlay /> : <p className="text-soft">{steps === "failed" ? <>This run didn't load. <button type="button" className="text-link underline" onClick={retry}>Try again</button></> : "Loading the run…"}</p>}
    </motion.div></AnimatePresence></div>
  </Section>;
}

function Runs() {
  const [driver, setDriver] = useState("browser-use"), d = data.drivers[driver]!;
  return <section className="figure" id="runs"><Reveal amount={0.1}><Item>
    <h2>Read any run</h2>
    <p>Every action the agent took, what came back, and how the run was graded.</p>
    <label className="mt-4 mb-2 block text-sm text-soft">Driver <select className="ml-1.5" value={driver} onChange={(e) => setDriver(e.target.value)}>{ids.map((id) => <option key={id} value={id}>{NAMES[id]}</option>)}</select></label>
    <p className="about"><a href={d.homepage}>{d.package}</a> {d.version}, used as {d.interface === "cli" ? "a command-line tool" : "an MCP server"}.{d.note ? ` ${d.note}` : ""}</p>
    <ul className="tasks">{Object.entries(TASKS).map(([task, t]) => <li key={task}><div><b>{t.name}</b><span>{t.about}</span></div>
      <div className="tries">{runsOf(driver, task).sort((a, b) => a.trial - b.trial).map((r) => <a key={r.id} href={`#run=${r.id}`} className={r.outcome === "pass" ? "ok" : "no"} aria-label={`Try ${r.trial}, ${r.outcome === "pass" ? "passed" : "ran out of time"}, ${Math.round(r.ms / 1000)} seconds`}>{r.outcome === "pass" ? "✓" : "✕"} {Math.round(r.ms / 1000)} s</a>)}</div></li>)}</ul>
  </Item></Reveal></section>;
}

const Method = () => <section className="figure" id="method"><Reveal amount={0.1}><Item>
  <h2>How it was measured</h2>
  <ul className="notes">
    <li><b>The driver is what changes.</b> Claude Code with claude-sonnet-5-6 at medium effort, the same task text and an empty browser profile. Each driver got its own official setup. Vibium and Kimi WebBridge used Chrome for Testing 157, the others installed Chrome.</li>
    <li><b>No model grades the work.</b> Six jobs run on local apps, where the grader reads the server's final state. Two use live public sites and are checked against the site's own API.</li>
    <li><b>Averages use the six local jobs.</b> Live sites change, so they are shown separately. That gives 30 runs per driver.</li>
    <li><b>Treat time with care.</b> Up to four runs shared one Windows 11 computer. Cost and tokens are affected much less.</li>
    <li><b>Success doesn't separate the drivers.</b> The two failures were both Puppeteer MCP on the same job. Its browser stopped responding after the agent left a page with unsaved edits.</li>
    <li><b>Kimi WebBridge ran outside its usual setting.</b> It is made for a person's own signed-in browser. Here it ran in a separate, empty one.</li>
    <li><b>Other models may differ.</b> These results are for one model and one agent, on 29 December 2026.</li>
  </ul>
  <p>Read the <a href={`${REPO}/blob/master/docs/method.md`}>full method and its limits</a>, get <a href="./results.json">every run as JSON</a>, or <a href={REPO}>run it yourself from GitHub</a>.</p>
</Item></Reveal></section>;

/** Only used by scripts/images.mjs, which photographs it. */
function Card({ chart }: { chart: Chart }) {
  const size: Draw = { width: 1480, big: true };
  return <div className="card"><h1>{chart.title}</h1><p>{chart.about.replace(/ Select a dot.*/, "")}</p>{chart.legend && <Legend items={chart.legend} />}<div className="plot"><chart.Plot {...size} /></div>
    <footer><b>BrowseEval</b> Claude Code with Sonnet 5.6, 29 December 2026. By {AUTHOR.name}, browsereval.vercel.app</footer></div>;
}

const isRun = (hash: string) => hash.startsWith("run=");
const settled = (then: () => void) => requestAnimationFrame(() => requestAnimationFrame(then));
/** The page named in the address. Charts take their height a frame after they mount, so positions are set once that has settled. */
function useHash() {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    let now = location.hash.slice(1), home = 0, clicked = false;
    const click = (e: MouseEvent) => { clicked = !!(e.target as Element).closest?.('a[href^="#"]'); setTimeout(() => { clicked = false; }, 200); };
    const hide = () => { const tip = document.getElementById("tip"); if (tip) tip.hidden = true; }, key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    // Tabbing to a mark can scroll the page. Its tooltip follows it; one opened by the pointer closes.
    const scrolled = () => { const mark = document.activeElement?.closest("[role=img]:focus-visible, #every-run a:focus-visible"); if (mark) mark.dispatchEvent(new FocusEvent("focusin", { bubbles: true })); else hide(); };
    const read = () => {
      const from = now, linked = clicked;
      now = location.hash.slice(1); clicked = false;
      hide();
      if (isRun(now) && !isRun(from)) home = scrollY;
      flushSync(() => setHash(now));
      if (!isRun(from) && !isRun(now)) return;
      settled(() => {
        const back = !isRun(now) && !linked, spot = isRun(now) ? document.querySelector<HTMLElement>("main h1") : back ? document.querySelector<HTMLElement>(`a[href="#${from}"]`) : document.getElementById(now);
        if (isRun(now)) scrollTo({ top: 0, behavior: "instant" });
        else if (back) scrollTo({ top: home, behavior: "instant" });
        else if (spot) spot.scrollIntoView({ behavior: "instant" });
        else scrollTo({ top: 0, behavior: "instant" });
        if (spot && !back) spot.tabIndex = -1;
        spot?.focus({ preventScroll: true });
      });
    };
    if (now && !isRun(now)) settled(() => document.getElementById(now)?.scrollIntoView({ behavior: "instant" }));
    addEventListener("hashchange", read); addEventListener("click", click, true); addEventListener("scroll", scrolled, { passive: true }); addEventListener("keydown", key);
    return () => { removeEventListener("hashchange", read); removeEventListener("click", click, true); removeEventListener("scroll", scrolled); removeEventListener("keydown", key); };
  }, []);
  return hash;
}

const TITLE = document.title;
export function App() {
  const hash = useHash(), [page, id = ""] = hash.split("="), card = page === "card" && PICTURES.find((c) => c.id === id), run = page === "run" ? runById(id) : undefined;
  useEffect(() => { document.title = run ? `${NAMES[run.driver]}: ${TASKS[run.task]!.name}, try ${run.trial} | BrowseEval` : TITLE; }, [run]);
  if (card) return <Card chart={card} />;
  return <MotionConfig reducedMotion="user" transition={SPRING}>
    <header className="sticky top-0 z-30 border-b border-line bg-page/85 backdrop-blur-md"><nav className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 sm:gap-6 text-sm sm:px-8 [&_a]:no-underline [&_div_a]:text-soft [&_div_a:hover]:text-ink"><Brand /><div className="flex gap-3.5 whitespace-nowrap sm:gap-5"><a href="#compare">Compare</a><a className="max-[429px]:hidden" href="#matrix">Matrix</a><a href="#replay">Replay</a><a className="max-sm:hidden" href="#runs">Runs</a><a className="max-sm:hidden" href="#method">Method</a><a className="max-[359px]:hidden" href={REPO}>GitHub</a></div></nav></header>
    <main className="mx-auto max-w-[1200px] px-4 pb-24 sm:px-8">{page === "run" ? <Trace key={id} id={id} /> : <><Hero /><EvaluationCharts /><DriverWalkthrough /><BenchmarkMatrix /><Replay />{CHARTS.filter((c) => !["cost-time", "task-map"].includes(c.id)).map((c) => <Figure key={c.id} chart={c} />)}<Runs /><Method /></>}</main>
    <footer className="border-t border-line"><div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-8 text-sm text-soft sm:px-8"><p><Byline /></p>
      <p className="flex gap-5 [&_a]:text-soft [&_a]:no-underline [&_a:hover]:text-ink"><a href="/blog/which-browser-driver/">Blog</a><a href={AUTHOR.site}>Website</a><a href={AUTHOR.github} aria-label={`${AUTHOR.name} on GitHub`}>GitHub</a><a href={AUTHOR.x} aria-label={`${AUTHOR.name} on X`}>X</a></p></div></footer>
    <div id="tip" role="tooltip" hidden />
  </MotionConfig>;
}
