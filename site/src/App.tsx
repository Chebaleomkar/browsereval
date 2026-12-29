import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CHARTS, explorer, Legend, Numbers, PICTURES, Race, TIME_PARTS } from "./charts.tsx";
import type { Chart, Draw } from "./charts.tsx";
import { data, ids, METRICS, NAMES, runsOf, TASKS } from "./data.ts";
import { Trace } from "./Trace.tsx";

const REPO = "https://github.com/Chebaleomkar/browsereval";

/** Draws at the real pixel width, so text never scales. */
function Fit({ children }: { children: (width: number) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  return <div className="fit" ref={box}>{width > 0 && children(width)}</div>;
}

const Picture = ({ id }: { id: string }) => <a className="save" href={`./charts/${id}.png`} download={`browsereval-${id}.png`}>Download as picture</a>;

function Figure({ chart }: { chart: Chart }) {
  return <section className="figure" id={chart.id}>
    <h2>{chart.title}</h2><p>{chart.about}</p>
    {chart.legend && <Legend items={chart.legend} />}
    <Fit>{(width) => <chart.Plot width={width} />}</Fit>
    <footer><Numbers chart={chart} /><Picture id={chart.id} /></footer>
  </section>;
}

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return <fieldset className="choice"><legend>{label}</legend>{options.map(([id, name]) => <label key={id}><input type="radio" name={label} checked={id === value} onChange={() => onChange(id)} /><span>{name}</span></label>)}</fieldset>;
}

function Hero() {
  const [task, setTask] = useState("triage-issue"), [go, setGo] = useState(0);
  return <section className="hero">
    <h1>Which browser driver should your coding agent use?</h1>
    <div className="lede">
      <p>One coding agent did the same eight jobs through eleven browser drivers, five times each. 438 of the 440 runs passed, so the choice comes down to cost and speed.</p>
      <p><b>browser-use</b> cost the least, at $0.104 per finished job. <b>Playwright MCP</b> was the fastest, with a median of 32 seconds.</p>
    </div>
    <div className="race">
      <header><div><h2>The same job, eleven ways</h2><p>{TASKS[task]!.about} Each bar is the driver's middle run of five.</p></div>
        <label className="pick">Job <select value={task} onChange={(e) => { setTask(e.target.value); setGo(go + 1); }}>{Object.entries(TASKS).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}</select></label></header>
      <div className="bar-row"><Legend items={TIME_PARTS} /><button type="button" onClick={() => setGo(go + 1)}>Replay</button></div>
      <Fit>{(width) => <div className="run" key={go}><Race task={task} width={width} /></div>}</Fit>
    </div>
  </section>;
}

function Explorer() {
  const [id, setId] = useState("cost"), chart = explorer(id), pictured = PICTURES.some((p) => p.id === id);
  return <section className="figure" id="compare">
    <h2>Compare the drivers</h2>
    <Choice label="Measure" options={METRICS.map((m) => [m.id, m.label])} value={id} onChange={setId} />
    <h3>{chart.title}</h3><p>{chart.about} Shorter bars are better.</p>
    <Legend items={chart.legend!} />
    <Fit>{(width) => <chart.Plot width={width} />}</Fit>
    <footer><Numbers chart={chart} />{pictured && <Picture id={id} />}</footer>
  </section>;
}

function Runs() {
  const [driver, setDriver] = useState("browser-use"), d = data.drivers[driver]!;
  return <section className="figure" id="runs">
    <h2>Read any run</h2>
    <p>Every action the agent took, what came back, and how the run was graded.</p>
    <label className="pick">Driver <select value={driver} onChange={(e) => setDriver(e.target.value)}>{ids.map((id) => <option key={id} value={id}>{NAMES[id]}</option>)}</select></label>
    <p className="about"><a href={d.homepage}>{d.package}</a> {d.version}, used as {d.interface === "cli" ? "a command-line tool" : "an MCP server"}.{d.note ? ` ${d.note}` : ""}</p>
    <ul className="tasks">{Object.entries(TASKS).map(([task, t]) => <li key={task}><div><b>{t.name}</b><span>{t.about}</span></div>
      <div className="tries">{runsOf(driver, task).sort((a, b) => a.trial - b.trial).map((r) => <a key={r.id} href={`#run=${r.id}`} className={r.outcome === "pass" ? "ok" : "no"} aria-label={`Try ${r.trial}, ${r.outcome === "pass" ? "passed" : "ran out of time"}, ${Math.round(r.ms / 1000)} seconds`}>{r.outcome === "pass" ? "✓" : "✕"} {Math.round(r.ms / 1000)} s</a>)}</div></li>)}</ul>
  </section>;
}

const Method = () => <section className="figure" id="method">
  <h2>How it was measured</h2>
  <ul className="notes">
    <li><b>Same everything, except the driver.</b> Claude Code with claude-sonnet-5-6 at medium effort, the same task text and an empty browser profile. Each driver got its own official setup.</li>
    <li><b>No model grades the work.</b> Six jobs run on local apps, where the grader reads the server's final state. Two use live public sites and are checked against the site's own API.</li>
    <li><b>Averages use the six local jobs.</b> Live sites change, so they are shown separately. That gives 30 runs per driver.</li>
    <li><b>Treat time with care.</b> Up to four runs shared one Windows 11 computer. Cost and tokens are affected much less.</li>
    <li><b>Success doesn't separate the drivers.</b> The two failures were both Puppeteer MCP on the same job. Its browser stopped responding after the agent left a page with unsaved edits.</li>
    <li><b>Kimi WebBridge ran outside its usual setting.</b> It is made for a person's own signed-in browser. Here it ran in a separate, empty one.</li>
    <li><b>Other models may differ.</b> These results are for one model and one agent, on 29 December 2026.</li>
  </ul>
  <p>Read the <a href={`${REPO}/blob/master/docs/method.md`}>full method and its limits</a>, get <a href="./results.json">every run as JSON</a>, or <a href={REPO}>run it yourself from GitHub</a>.</p>
</section>;

/** Only used by scripts/images.mjs, which photographs it. */
function Card({ chart }: { chart: Chart }) {
  const size: Draw = { width: 1480, big: true };
  return <div className="card"><h1>{chart.title}</h1><p>{chart.about.replace(" Select a dot to read that run.", "")}</p>{chart.legend && <Legend items={chart.legend} />}<div className="plot"><chart.Plot {...size} /></div>
    <footer><b>BrowseEval</b> Claude Code with Sonnet 5.6, 29 December 2026. browsereval.vercel.app</footer></div>;
}

function useHash() {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const read = () => { document.getElementById("tip")!.hidden = true; setHash(location.hash.slice(1)); };
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  return hash;
}

export function App() {
  const hash = useHash(), [page, id = ""] = hash.split("="), card = page === "card" && PICTURES.find((c) => c.id === id);
  useEffect(() => { if (page === "run") scrollTo(0, 0); else if (page) document.getElementById(page)?.scrollIntoView(); }, [hash]);
  if (card) return <Card chart={card} />;
  return <>
    <nav><a className="brand" href="#">BrowseEval</a><div><a href="#compare">Compare</a><a href="#runs">Runs</a><a href="#method">Method</a><a href={REPO}>GitHub</a></div></nav>
    <main>{page === "run" ? <Trace key={id} id={id} /> : <><Hero /><Explorer />{CHARTS.map((c) => <Figure key={c.id} chart={c} />)}<Runs /><Method /></>}</main>
    <div id="tip" role="tooltip" hidden />
  </>;
}
