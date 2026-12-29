import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { actsOf, elements, frames, type Step } from "../site/src/replay.ts";

const dir = path.resolve(import.meta.dirname, "../leaderboard/traces");
const { runs: all } = JSON.parse(fs.readFileSync(path.join(dir, "../results.json"), "utf8")) as { runs: { runId: string; harness: string; track: string; metrics: { failedActions: number } }[] };
const runs = all.filter((r) => r.harness === "claude-code" && r.track !== "baseline"), names = runs.map((r) => `${r.runId}.jsonl`);
const read = (name: string) => fs.readFileSync(path.join(dir, name), "utf8").trim().split("\n").map((l) => JSON.parse(l) as Step);

test("every published trace replays in order, with an answer for every call", () => {
  assert.equal(names.length, 440);
  for (const name of names) {
    const steps = read(name), list = frames(steps), calls = steps.filter((s) => s.type === "tool_call").map((s) => s.call);
    assert.ok(list.every((f, i) => i === 0 || f.at > list[i - 1]!.at), `${name}: frames out of order or sharing a moment`);
    assert.deepEqual(new Set(list.flatMap((f) => (f.type === "result" ? [f.call] : []))), new Set(calls), name);
    assert.deepEqual(new Set(list.flatMap((f) => (f.type === "act" ? [f.call] : []))), new Set(calls), name);
    assert.equal(list.filter((f) => f.type === "fault").length, steps.filter((s) => s.type === "server_request" && s.plantedFault).length, `${name}: planted fault not shown`);
    const end = list.at(-1)!, grade = steps.find((s) => s.type === "grade");
    assert.ok(end.type === "end" && grade?.type === "grade" && end.pass === (grade.outcome === "pass"), `${name}: wrong ending`);
  }
});

test("most element handles are found in what the driver had returned", () => {
  let handles = 0, found = 0;
  for (const name of names) for (const f of frames(read(name))) if (f.type === "act" && f.act.target && /^(@?e\d+|f\d+e\d+|\d+_\d+)$/.test(f.act.target)) {
    handles++;
    if (f.page.els[f.page.hit]!.role !== "ref") found++;
  }
  assert.ok(found / handles > 0.9, `${found} of ${handles}`);
});

test("reads elements in each driver's format", () => {
  const button = [{ ref: "e16", role: "button", name: "Sign In" }];
  assert.deepEqual(elements('- button "Sign In" [ref=e16]'), button);
  assert.deepEqual(elements('{"tree":[{"role":"button","name":"Sign In","ref":"@e16"}]}'), button);
  assert.deepEqual(elements('@e16 [button] "Sign In"'), button);
  assert.deepEqual(elements('uid=1_17 button "Sign In"'), [{ ref: "1_17", role: "button", name: "Sign In" }]);
});

test("reads several actions out of one command", () => {
  assert.deepEqual(actsOf("shell", "vibium fill @e5 maya && vibium click @e8"), [{ kind: "type", target: "@e5", value: "maya" }, { kind: "click", target: "@e8", value: null }]);
  assert.deepEqual(actsOf("puppeteer: puppeteer_fill", { selector: "#user_name", value: "maya" }), [{ kind: "type", target: "#user_name", value: "maya" }]);
});

test("a call that waited behind another one does not count the wait", () => {
  const steps: Step[] = [
    { type: "tool_call", atMs: 1000, call: 1, tool: "selenium: navigate", input: { url: "http://localhost/a" } }, { type: "tool_call", atMs: 1000, call: 2, tool: "selenium: execute_script", input: {} },
    { type: "tool_result", atMs: 4000, call: 1, durationMs: 3000, status: "ok", text: "" }, { type: "tool_result", atMs: 4500, call: 2, durationMs: 3500, status: "ok", text: "" },
  ];
  assert.deepEqual(frames(steps).flatMap((f) => (f.type === "result" ? [f.ms] : [])), [3000, 500]);
});

const LOCAL = "http://localhost:3000";
const call = (atMs: number, id: number, input: string): Step => ({ type: "tool_call", atMs, call: id, tool: "shell", input });
const answer = (atMs: number, id: number, status: "ok" | "error" | "denied", text: string, durationMs = 1000): Step => ({ type: "tool_result", atMs, call: id, durationMs, status, text });
const request = (atMs: number, path: string, plantedFault = false): Step => ({ type: "server_request", atMs, method: "POST", path, status: 200, plantedFault });

test("the page follows what the driver returned", () => {
  const list = frames([
    call(1000, 1, `vibium go ${LOCAL}/a && vibium map`), answer(2000, 1, "ok", '@e1 [button] "Save"'),
    call(3000, 2, "vibium click @e1 && vibium press Enter"), request(3200, "/save", true), answer(4000, 2, "ok", "Clicked element: button"),
    call(5000, 3, `vibium go ${LOCAL}/b`), answer(6000, 3, "ok", `Navigated to ${LOCAL}/b`),
    call(7000, 4, `vibium go ${LOCAL}/c`), answer(7010, 4, "denied", "BENCHMARK_DENIED"),
    call(8000, 5, "vibium click @e9"), answer(9000, 5, "ok", "Error: failed to click"),
  ]);
  const of = (type: string, id: number) => list.filter((f) => f.type === type && "call" in f && f.call === id), only = (id: number) => { const f = of("result", id)[0]!; assert.ok(f.type === "result"); return f; };
  assert.deepEqual(of("act", 2).map((f) => f.at), [3000, 3500], "actions in one command are spread over it");
  assert.equal(of("act", 2)[0]!.page.hit, 0);
  assert.deepEqual([...of("act", 2), only(2)].map((f) => f.lost), [null, "POST /save", "POST /save"], "a lost save stays visible until the command ends");
  assert.deepEqual([only(1).page.els.length, only(3).page.els.length], [1, 0], "a new page starts empty");
  assert.equal(only(4).page.url, `${LOCAL}/b`, "a refused command opens nothing");
  assert.deepEqual([1, 4, 5].map((id) => only(id).status), ["ok", "denied", "error"]);
});

test("failed calls add up to the published failed actions", () => {
  for (const run of runs) assert.equal(frames(read(`${run.runId}.jsonl`)).filter((f) => f.type === "result" && f.status === "error" && f.tool !== "Read").length, run.metrics.failedActions, run.runId);
});

test("sees through variables, helper functions, loops and files", () => {
  const kinds = (script: string, files?: Map<string, string>) => actsOf("shell", script, files).map((a) => [a.kind, a.target ?? a.value].join(" "));
  assert.deepEqual(kinds('S=t1; A="agent-browser --session $S"; $A fill @e1 maya && $A click @e2'), ["type @e1", "click @e2"]);
  assert.deepEqual(kinds('a(){ agent-browser --session t1 "$@"; }; a click @e2'), ["click @e2"]);
  assert.deepEqual(kinds("for r in 1 2; do vibium click @e$r; done"), ["click @e1", "click @e2"]);
  assert.deepEqual(kinds(`agent-browser find role tab click --name "Release history"`), ["click Release history"]);
  const files = new Map<string, string>(), body = `c(){ curl -s -d "{\\"action\\":\\"$1\\",\\"args\\":$2}"; }`;
  kinds(`cat > c.sh <<'EOF'\n${body}\nEOF`, files);
  assert.deepEqual(kinds(`. ./c.sh; c click '{"selector":"@e8"}'`, files), ["click @e8"]);
  assert.deepEqual(kinds(`browser-use <<'PY'\nfor n in (1,2):\n    goto_url(f"${LOCAL}/{n}")\nfill_input("#user", "maya")\nPY`), [`navigate ${LOCAL}/1`, `navigate ${LOCAL}/2`, "type #user"]);
});
