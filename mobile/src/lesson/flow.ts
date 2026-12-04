// A lesson, step by step (4 Dec 2026): what the screen shows and what he may do, as a pure state that the lesson
// screen (Lesson.tsx) follows. No React, no sound: the tests walk it (tests/lessonFlow.test.ts).
// - say: the owl says the step's line; then Next (a step that only teaches) or his turn (a check).
// - ask: he fills the tool's boxes on the pad, picks a chip, or taps a cell; Check.
// - right: blue, the owl's reply; Next. wrong: rose, the owl's reply to that usual mistake (or any other wrong answer),
//   his wrong boxes stay rose until he types again; after his second wrong try the owl shows the answer (shown).
// - end: every step done.
// The tool's moves during a line (a step's `at`) are the screen's (they follow the voice); once the line ends the
// tool is as the check needs it (askStateOf).

import { applyPatch, askStateOf, blankOf, blanksIn, fillBlanks, judge, missOf, statesOf, type PatternState, type Script } from "./core";

/** Wrong tries before the owl shows the answer. */
export const TRIES = 2;
/** The most a box holds. */
const BOX_MAX = 12;

export type Phase = "say" | "ready" | "ask" | "right" | "wrong" | "shown" | "end";
export type CheckLog = { s: number; t: number; ok: boolean; m?: string };

export type Flow = {
  k: number;
  phase: Phase;
  /** The line in the owl's bubble (playing, or played). */
  line: string;
  /** Lines still to play after it (a wrong answer's reply, then the owl showing the answer). */
  queue: string[];
  tool: PatternState;
  /** What he typed in each box. */
  given: Record<string, string>;
  /** The box he types into. */
  sel: string | null;
  pick: number | null;
  tap: string | null;
  /** Wrong tries at this check. */
  tries: number;
  /** The first usual mistake he made at this check (its reply line). */
  miss: string | null;
  /** After Check: each box right or wrong (a pick or a tap: "it"). */
  marks: Record<string, "ok" | "no">;
  /** Checks finished in this lesson (for `seen`). */
  log: CheckLog[];
};

/** Step k as it opens: its line playing, the tool as the line starts. */
export function begin(script: Script, k = 0, log: CheckLog[] = []): Flow {
  const st = script.steps[k];
  return { k, phase: "say", line: st.say, queue: [], tool: statesOf(script)[k], given: {}, sel: null, pick: null, tap: null, tries: 0, miss: null, marks: {}, log };
}

/** The boxes of the tool now, in order (the first is where he types first). */
export function boxesOf(f: Flow): string[] {
  return [...blanksIn(f.tool).keys()];
}

/** The line in the bubble ended. */
export function lineEnded(script: Script, f: Flow): Flow {
  const st = script.steps[f.k];
  if (f.queue.length) {
    const [line, ...queue] = f.queue;
    // His second wrong try: the reply has been said; now the owl shows the answer.
    if (f.phase === "wrong" && f.tries >= TRIES) return reveal(script, { ...f, line, queue });
    return { ...f, line, queue };
  }
  if (f.phase === "say") {
    if (!st.ask) return { ...f, phase: "ready", tool: askStateOf(script, f.k) };
    const tool = askStateOf(script, f.k);
    const boxes = [...blanksIn(tool).keys()];
    return { ...f, phase: "ask", tool, sel: boxes[0] ?? null };
  }
  if (f.phase === "wrong") return f.tries >= TRIES ? reveal(script, f) : { ...f, phase: "ask" };
  return f;
}

/** The owl shows the answer: every box filled with it, the check logged as missed. */
function reveal(script: Script, f: Flow): Flow {
  const ask = script.steps[f.k].ask;
  const tool = ask?.k === "fill" ? fillBlanks(f.tool, ask.want) : f.tool;
  const marks: Flow["marks"] = ask?.k === "fill" ? Object.fromEntries(Object.keys(ask.want).map((id) => [id, "ok" as const])) : { it: "ok" };
  return {
    ...f,
    phase: "shown",
    tool,
    sel: null,
    given: ask?.k === "fill" ? { ...ask.want } : f.given,
    pick: ask?.k === "pick" ? ask.ok : f.pick,
    tap: ask?.k === "tap" ? ask.at : f.tap,
    marks,
    log: [...f.log, { s: f.k, t: f.tries, ok: false, ...(f.miss ? { m: f.miss } : {}) }],
  };
}

/** May he answer now? (his turn, or while the owl answers his wrong try). */
export const answering = (f: Flow) => f.phase === "ask" || (f.phase === "wrong" && f.tries < TRIES);

/** A key of the pad into the selected box ("⌫" takes one back). */
export function press(f: Flow, key: string): Flow {
  if (!answering(f) || !f.sel) return f;
  const was = f.marks[f.sel] === "no" ? "" : (f.given[f.sel] ?? "");
  const next = key === "⌫" ? was.slice(0, -1) : (was + key).slice(0, BOX_MAX);
  const { [f.sel]: _gone, ...marks } = f.marks;
  return { ...f, phase: "ask", given: { ...f.given, [f.sel]: next }, marks };
}

/** He taps a box to type in it. */
export function select(f: Flow, id: string): Flow {
  if (!answering(f) || !boxesOf(f).includes(id)) return f;
  return { ...f, sel: id };
}

/** He taps a chip. */
export function choose(f: Flow, i: number): Flow {
  if (!answering(f)) return f;
  return { ...f, phase: "ask", pick: i, marks: {} };
}

/** He taps a cell of the tool (a tap check), "t3". */
export function tapCell(script: Script, f: Flow, at: string): Flow {
  if (!answering(f) || script.steps[f.k].ask?.k !== "tap") return f;
  return { ...f, phase: "ask", tap: at, marks: {} };
}

/** Check is ready: every box has something, a chip or a cell chosen. */
export function canCheck(script: Script, f: Flow): boolean {
  const ask = script.steps[f.k].ask;
  if (!ask || f.phase !== "ask") return false;
  if (ask.k === "pick") return f.pick !== null;
  if (ask.k === "tap") return f.tap !== null;
  return Object.keys(ask.want).every((id) => (f.given[id] ?? "").trim() !== "" && f.marks[id] !== "no");
}

/** Check: right (blue, the reply), or wrong (rose, the reply to his mistake; the second time the owl shows it). */
export function check(script: Script, f: Flow): Flow {
  const st = script.steps[f.k];
  const ask = st.ask;
  if (!ask || !canCheck(script, f)) return f;
  const given = ask.k === "fill" ? f.given : ask.k === "pick" ? (f.pick as number) : (f.tap as string);
  const r = judge(ask, given);
  if (r.ok) {
    const tool = ask.k === "fill" ? fillBlanks(f.tool, ask.want) : f.tool;
    const marks: Flow["marks"] = ask.k === "fill" ? Object.fromEntries(Object.keys(ask.want).map((id) => [id, "ok" as const])) : { it: "ok" };
    return { ...f, phase: "right", line: st.right ?? f.line, queue: [], tool, sel: null, marks, log: [...f.log, { s: f.k, t: f.tries + 1, ok: f.tries === 0, ...(f.miss ? { m: f.miss } : {}) }] };
  }
  const m = missOf(st, given);
  const tries = f.tries + 1;
  const marks: Flow["marks"] = r.boxes ? Object.fromEntries(Object.entries(r.boxes).map(([id, ok]) => [id, ok ? ("ok" as const) : ("no" as const)])) : { it: "no" };
  const firstWrong = r.boxes ? (Object.keys(r.boxes).find((id) => !r.boxes![id]) ?? null) : null;
  const reply = m?.say ?? st.wrong ?? f.line;
  return {
    ...f,
    phase: "wrong",
    line: reply,
    queue: tries >= TRIES && st.show ? [st.show] : [],
    tool: m?.tool ? applyPatch(f.tool, m.tool) : f.tool,
    tries,
    miss: f.miss ?? m?.say ?? null,
    marks,
    sel: firstWrong ?? f.sel,
  };
}

/** Next: the next step, or the end. */
export function next(script: Script, f: Flow): Flow {
  if (f.phase !== "ready" && f.phase !== "right" && f.phase !== "shown") return f;
  if (f.k + 1 >= script.steps.length) return { ...f, phase: "end", queue: [] };
  return begin(script, f.k + 1, f.log);
}

/** How far through the lesson (0 to 1) for the bar at the top: a step counts once its line is done. */
export function progress(script: Script, f: Flow): number {
  if (f.phase === "end") return 1;
  const n = script.steps.length;
  const done = f.phase === "say" ? f.k : f.k + (f.phase === "ask" || f.phase === "wrong" ? 0.5 : 1);
  return Math.max(0, Math.min(1, done / n));
}

/** A box's id from a cell ("?a" → "a"); null if it isn't one. */
export const boxOf = blankOf;
