import { useState } from "react";
import { checkName, data, NAMES, TASKS, usd, whole } from "./data.ts";
import { DriverReplayPlayer, runById, useTrace } from "./DriverReplayPlayer.tsx";

const clock = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

function Long({ text }: { text: string }) {
  const [open, setOpen] = useState(false), long = text.length > 700;
  return <>
    <pre tabIndex={open ? 0 : undefined} role={open ? "group" : undefined} aria-label={open ? "Full text" : undefined}>{long && !open ? `${text.slice(0, 600)}…` : text || "(nothing returned)"}</pre>
    {long && <button type="button" onClick={() => setOpen(!open)}>{open ? "Show less" : `Show all ${whole(text.length)} characters`}</button>}
  </>;
}

export function Trace({ id }: { id: string }) {
  const run = runById(id), { steps, retry } = useTrace(run), [server, setServer] = useState(false);
  if (!run) return <section className="trace"><h1>There is no run with this name</h1><p><a href="#runs">Choose a run</a></p></section>;

  const same = data.runs.filter((r) => r.driver === run.driver && r.task === run.task).sort((a, b) => a.trial - b.trial), ok = run.outcome === "pass";
  const list = Array.isArray(steps) ? steps : [], results = new Map(list.flatMap((s) => (s.type === "tool_result" && s.call !== null ? [[s.call, s] as const] : [])));
  const grade = list.find((s) => s.type === "grade"), requests = list.filter((s) => s.type === "server_request").length;
  return <section className="trace">
    <p><a href="#runs">All runs</a></p>
    <h1>{NAMES[run.driver]}: {TASKS[run.task]!.name}</h1>
    <p>{TASKS[run.task]!.about}</p>
    <div className="tries">{same.map((r) => <a key={r.id} href={`#run=${r.id}`} aria-current={r.id === id ? "page" : undefined}>Try {r.trial}</a>)}</div>
    <dl className="facts">{[["Result", ok ? "Passed" : "Ran out of time"], ["Time", clock(run.ms)], ["Cost", usd(run.cost)], ["Model turns", whole(run.turns)], ["Tokens", whole(run.fresh + run.read + run.write + run.output)], ["Failed actions", whole(run.failed)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {grade?.type === "grade" && <ul className="checks">{Object.entries(grade.checks).map(([name, good]) => <li key={name} className={good ? "ok" : "no"}>{good ? "✓" : "✕"} {checkName(name)}</li>)}</ul>}
    {list.length > 0 && <div className="mt-6"><DriverReplayPlayer run={run} steps={list} /></div>}
    {list.length > 0 && <h2 className="mt-10">Every step in full</h2>}
    {requests > 0 && <label className="toggle"><input type="checkbox" checked={server} onChange={() => setServer(!server)} /> Show the {whole(requests)} requests the server received</label>}
    {steps === null && <p>Loading the run…</p>}
    {steps === "failed" && <p>This run didn't load. <button type="button" className="text-link underline" onClick={retry}>Try again</button></p>}
    <ol className="steps">{list.map((s, i) => {
      if (s.type === "tool_call") {
        const back = results.get(s.call);
        return <li key={i}><time>{clock(s.atMs)}</time><div><h2>{s.tool}</h2><Long text={typeof s.input === "string" ? s.input : JSON.stringify(s.input, null, 2)} />
          {back ? <div className={`back ${back.status}`}><p>{back.status === "ok" ? "Returned" : back.status === "error" ? "Returned an error" : "Refused by the benchmark's rules"}{back.durationMs !== null && ` after ${clock(back.durationMs)}`}</p><Long text={back.text} /></div> : <p className="back error">Nothing came back before the run ended.</p>}</div></li>;
      }
      if (s.type === "server_request" && (server || s.plantedFault)) return <li key={i} className={s.plantedFault ? "request fault" : "request"}><time>{clock(s.atMs)}</time><div>{s.plantedFault && <b>Planted fault: the server dropped this save. </b>}<code>{s.method} {s.path}</code> {s.status}</div></li>;
      if (s.type === "final") return <li key={i}><time>{clock(s.atMs)}</time><div><h2>Final answer</h2><Long text={s.text} /></div></li>;
      return null;
    })}</ol>
  </section>;
}
