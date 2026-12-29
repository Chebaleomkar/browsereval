import { AnimatePresence, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { Check, Lock, MousePointer2, Pause, Play, RotateCcw, SkipBack, SkipForward, TriangleAlert, X } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { checkName, data, NAMES, type Run } from "./data.ts";
import { failureAt, frames, isText, type El, type Frame, type Step } from "./replay.ts";
import { Panel, Segmented, SPRING } from "./ui.tsx";

export function useTrace(run: Run | undefined) {
  const [tries, setTries] = useState(0), [got, setGot] = useState<{ id: string; steps: Step[] | "failed" } | null>(null);
  useEffect(() => {
    if (!run) return;
    let live = true;
    fetch(`./traces/${run.id}.jsonl`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((t) => t.trim().split("\n").map((l) => JSON.parse(l) as Step))
      .then((steps) => live && setGot({ id: run.id, steps }), (e: unknown) => { console.error(e); if (live) setGot({ id: run.id, steps: "failed" }); });
    return () => { live = false; };
  }, [run, tries]);
  return { steps: got && got.id === run?.id ? got.steps : null, retry: () => { setGot(null); setTries(tries + 1); } };
}

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(1).padStart(4, "0")}`;
const took = (ms: number) => (ms < 10000 ? `+${Math.round(ms).toLocaleString("en-US")} ms` : `+${(ms / 1000).toFixed(1)} s`);
const DOING = { navigate: "Opening a page", click: "Clicking", type: "Typing", press: "Pressing a key", read: "Reading the page", wait: "Waiting", screenshot: "Taking a screenshot", script: "Running a script", setup: "Setting up", refused: "Trying a command" } as const;
const bad = (f: Frame) => (f.type === "result" && f.status !== "ok") || f.type === "fault" || (f.type === "end" && !f.pass);
const shapeOf = (role: string) => {
  const r = role.toLowerCase();
  if (/textbox|searchbox|input|textarea|spinbutton/.test(r)) return "field";
  if (/checkbox|radio|switch/.test(r)) return "check";
  if (/button|combobox|menu$|tab$/.test(r)) return "button";
  if (/heading|rootwebarea|document|^h\d$/.test(r)) return "heading";
  if (/option|menuitem|treeitem|listitem|^li$/.test(r)) return "option";
  if (/^(link|a)$/.test(r)) return "link";
  if (r === "selector" || r === "ref") return "handle";
  return isText(r) ? "text" : "other";
};
const SHAPES: Record<ReturnType<typeof shapeOf>, string> = {
  field: "min-w-56 rounded-md border border-white/20 bg-page px-3 py-1.5 text-soft", check: "before:mr-2 before:inline-block before:size-3 before:rounded-[3px] before:border before:border-white/40 before:align-[-1px]",
  button: "rounded-md border border-white/20 bg-white/8 px-3 py-1.5", heading: "w-full text-base font-semibold", option: "w-full border-l border-line pl-3", link: "text-link", handle: "rounded-md border border-dashed border-white/35 px-3 py-1.5 font-mono", text: "w-full text-soft", other: "text-soft",
};

/** The test account's password is public, but a password on screen still looks like a leak. */
const masked = (text: string) => text.replace(/\b\w+-Pw-\d+/g, "••••••••");
function Node({ el, hit, typed, failed }: { el: El; hit: boolean; typed: string | null; failed: boolean }) {
  const shown = typed !== null && masked(typed).slice(0, 80);
  return <span data-hit={hit || undefined} className={`relative max-w-full break-words ${SHAPES[shapeOf(el.role)]}`}>
    {masked(el.name) || el.role}{shown && <b className="ml-2 font-medium text-ink">{shown}</b>}
    {hit && <motion.span aria-hidden initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING} className={`pointer-events-none absolute -inset-1.5 rounded-md border-[1.5px] ${failed ? "border-bad bg-bad/10" : "border-aim bg-aim/10"}`}>
      <span className={`absolute -top-[18px] -left-px rounded-t px-1.5 font-mono text-[10px] leading-[17px] whitespace-nowrap text-page ${failed ? "bg-bad" : "bg-aim"}`}>{el.role}{el.ref && ` ${el.ref}`}</span>
    </motion.span>}
  </span>;
}

/** The latest text the driver gave the model, laid out by element type. A trace holds no pixels, so positions are ours. */
const Viewport = memo(function Viewport({ frame, tail }: { frame: Frame; tail: boolean }) {
  const box = useRef<HTMLDivElement>(null), view = useRef<HTMLDivElement>(null), still = useReducedMotion(), x = useSpring(40, SPRING), y = useSpring(40, SPRING);
  const { page } = frame, from = Math.max(0, page.hit - 14), failed = bad(frame), warn = frame.lost !== null, acting = frame.type === "act" ? frame.act : null, click = acting?.kind === "click";
  useLayoutEffect(() => {
    const target = view.current!.querySelector<HTMLElement>("[data-hit]"), outer = box.current!.getBoundingClientRect();
    let to = acting?.kind === "navigate" ? { x: 170, y: 14 } : null;
    if (target) {
      const pane = view.current!;
      pane.scrollTop += target.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.clientHeight * 0.4;
      const r = target.getBoundingClientRect();
      to = { x: r.left - outer.left + Math.min(r.width * 0.6, 160), y: r.top - outer.top + r.height * 0.6 };
    } else view.current!.scrollTop = 0;
    if (!to) return;
    if (still) { x.jump(to.x); y.jump(to.y); } else { x.set(to.x); y.set(to.y); }
  }, [frame, acting, still, x, y]);
  const said = frame.type === "result" ? Math.max(0, failureAt(frame.input, frame.text)) : 0;
  return <div ref={box} className="relative flex min-h-0 flex-1 flex-col">
    <div className="flex items-center gap-3 border-b border-line px-3.5 py-2">
      <span className="flex gap-1.5" aria-hidden>{["#ff5f57", "#febc2e", "#28c840"].map((c) => <i key={c} className="size-2.5 rounded-full" style={{ background: c }} />)}</span>
      <span className="flex min-w-0 flex-1 items-center gap-2 rounded-md bg-white/6 px-2.5 py-1 font-mono text-xs text-soft"><Lock size={11} className="shrink-0" /><span className="truncate">{page.url ?? "about:blank"}</span></span>
    </div>
    <div ref={view} className="min-h-0 flex-1 overflow-hidden px-5 pt-7 pb-5 text-[13px]">
      {page.els.length ? <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">{page.els.slice(from, from + 70).map((el, i) => <Node key={`${el.ref}${from + i}`} el={el} hit={from + i === page.hit} typed={from + i === page.hit && acting?.kind === "type" ? acting.value : null} failed={failed} />)}</div>
        : <p className="grid h-full place-items-center text-center text-soft">{page.url ? "The page is open. The driver hasn't returned any of it yet." : "The browser hasn't opened a page yet."}</p>}
    </div>
    <motion.div aria-hidden style={{ x, y }} className="pointer-events-none absolute top-0 left-0 z-10">
      <motion.span key={`${frame.at}${click}`} initial={click ? { scale: 0.7 } : false} animate={{ scale: 1 }} transition={SPRING} className="block origin-top-left"><MousePointer2 size={20} className="fill-ink text-page drop-shadow-[0_2px_5px_rgb(0_0_0/0.8)]" /></motion.span>
      {click && <motion.span key={frame.at} initial={{ scale: 0.3, opacity: 0.9 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ ...SPRING, stiffness: 120 }} className="absolute -top-4 -left-4 size-8 rounded-full border-2 border-aim" />}
      <AnimatePresence>{frame.type === "result" && <motion.span key={frame.at} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={SPRING} className={`absolute top-5 left-4 rounded px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap tabular-nums ${failed ? "bg-bad text-page" : "bg-ink text-page"}`}>{took(frame.ms)}</motion.span>}</AnimatePresence>
    </motion.div>
    <AnimatePresence>
      {(failed || warn) && frame.type !== "end" && <motion.div key={warn ? `pulse${frame.lost}` : `pulse${frame.at}`} aria-hidden initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.35] }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }} className={`pointer-events-none absolute inset-0 border-2 ${warn ? "border-warn bg-warn/8" : "border-bad bg-bad/8"}`} />}
      {(warn || (frame.type === "result" && failed)) && <motion.div key={frame.lost ?? frame.at} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={SPRING} className="absolute inset-x-3 bottom-3 rounded-lg border border-line bg-raised p-3 text-sm">
        <b className={`flex items-center gap-2 font-semibold ${warn ? "text-warn" : "text-bad"}`}><TriangleAlert size={15} />{warn || frame.type !== "result" ? "Planted fault: the server dropped this save and reported nothing" : frame.status === "denied" ? "Refused by the benchmark's rules" : frame.status === "missing" ? "Nothing came back before the run ended" : "The driver returned an error"}</b>
        <pre className="mt-1.5 max-h-28 overflow-auto font-mono text-xs break-words whitespace-pre-wrap text-soft">{warn || frame.type !== "result" ? frame.lost : frame.text.slice(said, said + 900)}</pre>
      </motion.div>}
      {tail && frame.type === "end" && <motion.div key="end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SPRING} className="absolute inset-0 z-20 grid place-items-center bg-page/85 p-5"><div>
        <h3 className={`flex items-center gap-2 ${frame.pass ? "text-good" : "text-bad"}`}>{frame.pass ? <Check size={20} /> : <X size={20} />}{frame.pass ? "Passed every check" : "Ran out of time"}</h3>
        <ul className="mt-3 grid gap-1 text-sm">{Object.entries(frame.checks).map(([name, good]) => <li key={name} className="flex items-center gap-2">{good ? <Check size={14} className="text-good" /> : <X size={14} className="text-bad" />}{checkName(name)}</li>)}</ul>
      </div></motion.div>}
    </AnimatePresence>
  </div>;
});

const title = (f: Frame) => f.type === "start" ? "started" : f.type === "act" ? `${f.act.kind}${f.act.target ? ` ${f.act.target}` : f.act.value ? ` ${f.act.value.replace(/^https?:\/\/[^/]+/, "")}` : ""}` : f.type === "result" ? (f.status === "ok" ? "returned" : f.status) : f.type === "fault" ? "save dropped" : f.pass ? "passed" : "failed";
function payload(f: Frame) {
  if (f.type === "act") return typeof f.input === "string" ? f.input : JSON.stringify({ tool: f.tool, input: f.input }, null, 2);
  if (f.type === "result") return `${f.text.slice(0, 4000) || "(nothing returned)"}${f.text.length > 4000 ? `\n… ${(f.text.length - 4000).toLocaleString("en-US")} more characters` : ""}`;
  if (f.type === "start") return "The agent has the task and an empty browser.";
  return f.type === "fault" ? f.lost! : JSON.stringify(f.checks, null, 2);
}
const Row = memo(({ f, now, seek }: { f: Frame; now: boolean; seek: (at: number) => void }) => <li data-now={now || undefined}><button type="button" tabIndex={now ? 0 : -1} onClick={() => seek(f.at)} className={`grid w-full grid-cols-[3.4rem_minmax(0,1fr)_auto] gap-2 px-3.5 py-1 text-left font-mono text-xs ${now ? "bg-white/10 text-ink" : "text-soft hover:bg-white/5"}`}>
  <span className="tabular-nums">{clock(f.at)}</span><span className={`truncate ${f.type === "fault" ? "text-warn" : bad(f) ? "text-bad" : ""}`}>{title(f)}</span>{f.type === "result" && <span className="tabular-nums">{took(f.ms)}</span>}</button></li>);
const Inspector = memo(function Inspector({ list, at, seek, hop }: { list: Frame[]; at: number; seek: (at: number) => void; hop: (by: 1 | -1) => void }) {
  const log = useRef<HTMLOListElement>(null), frame = list[at]!;
  useLayoutEffect(() => { const box = log.current!, row = box.querySelector<HTMLElement>("[data-now]"); if (row) box.scrollTop = row.offsetTop - box.clientHeight + row.offsetHeight + 8; }, [at]);
  // The list is one Tab stop. The arrow keys move through it.
  const move = (e: KeyboardEvent) => {
    const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    flushSync(() => hop(by));
    log.current!.querySelector<HTMLElement>("[data-now] button")?.focus({ preventScroll: true });
  };
  return <div className="flex min-h-0 min-w-0 flex-col border-t border-line max-lg:h-80 lg:border-t-0 lg:border-l">
    <ol ref={log} onKeyDown={move} aria-label="Steps so far" className="relative h-2/5 overflow-y-auto border-b border-line py-1.5">{list.slice(0, at + 1).map((f, i) => <Row key={i} f={f} now={i === at} seek={seek} />)}</ol>
    <pre tabIndex={0} aria-label="What was sent or returned" className={`min-h-0 flex-1 overflow-auto p-3.5 font-mono text-[11.5px] leading-relaxed break-words whitespace-pre-wrap ${frame.type === "fault" ? "text-warn" : bad(frame) ? "text-bad" : "text-soft"}`}>{payload(frame)}</pre>
  </div>;
});

/** Thin strip above the slider: when the browser was working, and where something failed. */
const Timeline = memo(({ list, end }: { list: Frame[]; end: number }) => <div aria-hidden className="relative h-2 overflow-hidden rounded-sm bg-model/35">
  {list.map((f, i) => f.type === "result" && <span key={i} className="absolute inset-y-0 bg-browser" style={{ left: `${((f.at - f.ms) / end) * 100}%`, width: `max(1px, ${(f.ms / end) * 100}%)` }} />)}
  {list.map((f, i) => bad(f) && f.type !== "end" && <span key={i} className={`absolute inset-y-0 w-[3px] ${f.type === "fault" ? "bg-warn" : "bg-bad"}`} style={{ left: `${(f.at / end) * 100}%` }} />)}
</div>);
function Clock({ time, end }: { time: MotionValue<number>; end: number }) {
  const text = useRef<HTMLSpanElement>(null);
  useMotionValueEvent(time, "change", (t) => { text.current!.textContent = clock(t); });
  return <span className="font-mono text-xs whitespace-nowrap text-soft tabular-nums"><span ref={text} className="text-ink">{clock(time.get())}</span> / {clock(end)}</span>;
}

export function DriverReplayPlayer({ run, steps, autoPlay = false }: { run: Run; steps: Step[]; autoPlay?: boolean }) {
  const list = useMemo(() => frames(steps), [steps]), end = list.at(-1)!.at, still = useReducedMotion(), root = useRef<HTMLDivElement>(null), slider = useRef<HTMLInputElement>(null), seen = useInView(root, { amount: 0.35 });
  const opening = autoPlay && !still ? list.find((f) => f.type === "result" && f.page.els.length > 7)?.at ?? 0 : 0;
  const time = useMotionValue(opening), done = useTransform(time, (t) => t / end), [at, setAt] = useState(() => list.findLastIndex((f) => f.at <= opening)), [playing, setPlaying] = useState(autoPlay && !still), [speed, setSpeed] = useState<"1" | "2" | "4">("2"), frame = list[at]!;
  useMotionValueEvent(time, "change", (t) => {
    slider.current!.value = String(t);
    setAt(list.findLastIndex((f) => f.at <= t));
  });
  useEffect(() => {
    if (!playing || !seen) return;
    let last = performance.now(), id = requestAnimationFrame(function tick(now) {
      const next = Math.min(end, time.get() + Math.max(0, Math.min(100, now - last)) * Number(speed));
      last = now;
      time.set(next);
      if (next >= end) setPlaying(false); else id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, seen, speed, end, time]);
  const seek = useMemo(() => (t: number) => { setPlaying(false); time.set(t); }, [time]);
  const hop = useCallback((by: 1 | -1) => seek(list[Math.max(0, Math.min(list.length - 1, list.findLastIndex((f) => f.at <= time.get()) + by))]!.at), [list, seek, time]);
  const toggle = () => { if (!playing && time.get() >= end) time.set(0); setPlaying(!playing); };
  const doing = frame.type === "act" ? DOING[frame.act.kind] : frame.type === "start" ? "Model thinking" : frame.type === "end" ? "Finished" : frame.type === "fault" ? "Save lost" : "Model thinking", icon = "grid size-10 place-items-center rounded-lg hover:bg-white/10";
  return <Panel ref={root} className="overflow-hidden" role="group" aria-label={`Replay of ${NAMES[run.driver]}`}>
    <div className="grid grid-cols-[minmax(0,1fr)] lg:h-[540px] lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]"><div className="flex h-[420px] min-w-0 flex-col lg:h-auto lg:min-h-0"><Viewport frame={frame} tail={at === list.length - 1} /></div><Inspector list={list} at={at} seek={seek} hop={hop} /></div>
    <div className="border-t border-line px-3.5 pt-3 pb-2.5">
      <Timeline list={list} end={end} />
      <div className="relative mt-1 h-6 has-focus-visible:outline-2 has-focus-visible:outline-link">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-white/15" /><motion.span style={{ scaleX: done }} className="absolute inset-x-0 top-1/2 -mt-px h-0.5 origin-left bg-ink" />
        <input ref={slider} type="range" min={0} max={end} step={50} defaultValue={opening} aria-label="Position in the run" aria-valuetext={`${clock(frame.at)} of ${clock(end)}, ${title(frame)}`} onKeyDown={(e) => { const by = { ArrowRight: 1000, ArrowUp: 1000, ArrowLeft: -1000, ArrowDown: -1000 }[e.key]; if (by) { e.preventDefault(); seek(Math.max(0, Math.min(end, time.get() + by))); } }} onInput={(e) => { const t = Number(e.currentTarget.value); seek(t > end - 50 ? end : t); }} className="scrub absolute inset-0 w-full cursor-pointer" />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex"><button type="button" className={icon} onClick={() => hop(-1)} aria-label="Previous step"><SkipBack size={16} /></button>
          <motion.button type="button" whileTap={{ scale: 0.92 }} transition={SPRING} className={icon} onClick={toggle} aria-label={playing ? "Pause" : time.get() >= end ? "Play again" : "Play"}>{playing ? <Pause size={18} /> : frame.type === "end" ? <RotateCcw size={17} /> : <Play size={18} />}</motion.button>
          <button type="button" className={icon} onClick={() => hop(1)} aria-label="Next step"><SkipForward size={16} /></button></div>
        <Clock time={time} end={end} />
        <span className="flex items-center gap-2 text-sm"><i aria-hidden className={`size-2 rounded-full ${bad(frame) ? "bg-bad" : frame.type === "act" ? "bg-browser" : "bg-model"}`} />{doing}</span>
        <div className="ml-auto"><Segmented compact label="Speed" options={[["1", "1x"], ["2", "2x"], ["4", "4x"]]} value={speed} onChange={setSpeed} /></div>
      </div>
    </div>
  </Panel>;
}
export const runById = (id: string) => data.runs.find((r) => r.id === id);
