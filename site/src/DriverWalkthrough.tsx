import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useRef, useState } from "react";
import { checkName, data, isCli, NAMES, secs, usd, type Story } from "./data.ts";
import { dot, Item, Panel, Reveal, Segmented, SPRING, useMedia } from "./ui.tsx";

const STAGES = [
  { key: "open", name: "Open the page", about: "The agent opens the sign-in page. Some commands also read it in the same call." },
  { key: "read", name: "Turn it into text", about: "The agent mostly works from text. It gets whatever the driver returns, and pays for all of it. This is the same issue page from each driver." },
  { key: "act", name: "Act on it", about: "The agent has to add one label. Some drivers give each element a short handle to click. With browser-use, the agent wrote one script that also set the assignee and milestone, so its time covers all three." },
  { key: "check", name: "Check the server", about: "No model grades the work. The grader reads what the server saved, and also checks that nothing else changed." },
] as const satisfies { key: keyof Story; name: string; about: string }[];
type StageInfo = (typeof STAGES)[number];

function Excerpt({ story, stage }: { story: Story; stage: StageInfo }) {
  const part = story[stage.key], run = data.runs.find((r) => r.id === story.run)!;
  if (stage.key === "check") return <div className="p-3.5 text-sm"><ul className="grid gap-1.5">{part.text.split("\n").map((l) => <li key={l}><span className="text-good">{l.startsWith("pass") ? "✓" : "✕"}</span> {checkName(l.slice(6))}</li>)}</ul>
    <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-4">{[["Time", secs(run.ms / 1000)], ["Cost", usd(run.cost)], ["Model turns", String(run.turns)], ["Failed actions", String(run.failed)]].map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd className="font-mono text-lg tabular-nums">{v}</dd></div>)}</dl></div>;
  const code = "p-3.5 font-mono text-[11.5px] leading-relaxed break-words whitespace-pre-wrap text-soft";
  return <><pre className={code}>{part.text}</pre>{part.reply && <><p className="border-t border-line px-3.5 pt-2.5 text-[13px]">What came back</p><pre className={code}>{part.reply}</pre></>}</>;
}
function Card({ story, stage, fixed }: { story: Story; stage: StageInfo; fixed: boolean }) {
  const part = story[stage.key];
  return <Panel className="flex min-h-0 flex-col overflow-hidden">
    <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-2.5 text-sm"><a href={`#run=${story.run}`} className="flex items-center gap-2 text-ink no-underline hover:underline">{dot(isCli(story.driver))}{NAMES[story.driver]}</a>
      {part.ms !== null && <span className="font-mono text-xs text-soft tabular-nums">+{part.ms.toLocaleString("en-US")} ms</span>}</div>
    {fixed ? <div className="relative min-h-0 flex-1 overflow-hidden"><AnimatePresence mode="popLayout" initial={false}><motion.div key={stage.key} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={SPRING} tabIndex={0} role="group" aria-label={`${NAMES[story.driver]}: ${stage.name}`} className="absolute inset-0 overflow-y-auto"><Excerpt story={story} stage={stage} /></motion.div></AnimatePresence></div>
      : <Excerpt story={story} stage={stage} />}
    {stage.key !== "check" && <p className="border-t border-line px-3.5 py-2 text-[13px]">{part.note}</p>}
  </Panel>;
}

const INTRO = "Real excerpts from each driver's middle run of the same job. Times cover the whole command, but not time spent waiting behind an earlier call.";
/** Four stages scrubbed by scrolling. Needs a window tall and wide enough to show four cards at once. */
function Scrubbed() {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end end"] }), smooth = useSpring(scrollYProgress, { stiffness: 380, damping: 50, mass: 0.8 });
  useMotionValueEvent(scrollYProgress, "change", (v) => setAt(Math.min(STAGES.length - 1, Math.floor(v * STAGES.length))));
  const go = (i: number) => { const el = box.current!, top = el.getBoundingClientRect().top + scrollY; scrollTo({ top: top + ((i + 0.3) / STAGES.length) * (el.offsetHeight - innerHeight) }); };
  return <div ref={box} className="relative h-[380vh]"><div className="sticky top-14 grid h-[calc(100dvh-3.5rem)] grid-cols-[20rem_minmax(0,1fr)] gap-10 py-6">
    <div className="self-center">
      <h2>One label, four ways to add it</h2><p className="mt-2 text-sm text-soft">{INTRO}</p>
      <div className="relative mt-5 pl-5"><span className="absolute inset-y-1 left-0 w-px bg-white/10" /><motion.span className="absolute inset-y-1 left-0 w-px origin-top bg-ink" style={{ scaleY: still ? scrollYProgress : smooth }} />
        <ol className="grid gap-4">{STAGES.map((s, i) => <li key={s.key}><button type="button" onClick={() => go(i)} aria-current={i === at ? "step" : undefined} className="block text-left"><b className={`font-semibold transition-colors ${i === at ? "text-ink" : "text-soft"}`}>{s.name}</b>{i === at && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={SPRING} className="mt-1 block text-sm text-soft">{s.about}</motion.span>}</button></li>)}</ol></div>
    </div>
    <div className="grid min-h-0 grid-cols-2 grid-rows-2 gap-3">{data.stories.map((s) => <Card key={s.driver} story={s} stage={STAGES[at]!} fixed />)}</div>
  </div></div>;
}
/** The same stages one below another, for phones, short windows and zoomed text. */
function Stacked() {
  const [driver, setDriver] = useState(data.stories[0]!.driver), story = data.stories.find((s) => s.driver === driver)!;
  return <><h2>One label, four ways to add it</h2><p className="mt-2 mb-5 max-w-[68ch] text-soft">{INTRO}</p>
    <Segmented compact label="Driver" options={data.stories.map((s) => [s.driver, NAMES[s.driver]!] as const)} value={driver} onChange={setDriver} />
    <ol className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8">{STAGES.map((s) => <li key={s.key}><Reveal amount={0.1}><Item><h3>{s.name}</h3><p className="mt-1 mb-3 text-sm text-soft">{s.about}</p></Item><Item><Card story={story} stage={s} fixed={false} /></Item></Reveal></li>)}</ol></>;
}
export function DriverWalkthrough() {
  return <section id="walkthrough" className="pt-20 sm:pt-28">{useMedia("(min-width: 64rem) and (min-height: 43rem)") ? <Scrubbed /> : <Stacked />}</section>;
}
