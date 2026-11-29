// Master (the past-paper workbook): where a student stands. Pure functions shared by the backend and the phones.
//
// The book is cut into levels (the contents page and the marks box at the end of each level). The student does a
// level alone. When he hands it in, Correction taps "Level done" (the waiting clock starts) and later corrects it,
// or corrects it at once: marks for each question when the workbook knows them, else the level's total and which
// questions lost marks. He goes straight on to the next level. The marks table: level marks, part totals, the unit
// total out of the book's marks, and percentage = total × 100 ÷ the book's marks.
//
// Who teaches a lost question (Master's order is Correction → Evaluation → Theory, only when needed):
// - lost marks wait for Evaluation, who explains them;
// - Theory gets a question when it is sent there: Correction marks "?" (he couldn't start it), or sends a level's
//   lost marks to Theory (when the corrector picks it: he forgot the theory), or Evaluation finds he needs theory. He keeps
//   working; Theory calls him when ready (never pushed into a busy room) and marks the questions taught.

import { bookTotal, partOf, type MasterData, type MasterLevel, type PartId } from "./book";
import { EVAL_READY_MS } from "./status";

/**
 * One corrected question. got/max when the workbook knows its marks; lost = it lost marks. x = explained at.
 * th = sent to Theory at (tb = by which tab), tt = Theory taught it at, dk = "?": he couldn't start it (the whole
 * question, 0 marks; or, with dkp, only those parts: the parts he answered keep their marks).
 */
export interface MQ {
  got?: number;
  max?: number;
  lost: boolean;
  t: number;
  x?: number;
  th?: number;
  tb?: string;
  tt?: number;
  dk?: boolean;
  dkp?: string[];
  /** It came back on his phone 2 levels later (4 Nov 2026): answered again at rt, with rg marks. */
  rt?: number;
  rg?: number;
  /** Right on that second try (10 Nov 2026): the marks it added (half the question's, `secondTry`), in the level's marks. */
  rh?: number;
  /**
   * Teaching by skill (13 Nov 2026, convex/lib/path.ts): rp = the parts still wrong at his last try (the key's labels;
   * none = the whole question); lt = he tried it again after his lesson, at; rb = `rt` as it was before that try was
   * right (taking the try back puts it back). Wrong after the lesson (lt and no x) = one-to-one.
   */
  rp?: string[];
  lt?: number;
  rb?: number;
  /** Free marks (out of the syllabus, lib/free.ts): the row as it was before; "none" = there was no row. */
  fr?: Omit<MQ, "fr"> | "none";
}

/** Waiting for Theory: sent there and not taught yet. */
export function forTheory(r: MQ | undefined): boolean {
  return !!r?.th && !r.tt;
}

/**
 * What the teachers did with a corrected question that lost marks (or was "?"): waiting for Evaluation, explained by
 * her, sent to Theory (not taught yet), taught by Theory. Null = nothing to do (full marks, or not corrected).
 */
export type TeachState = "eval" | "explained" | "theory" | "taught";
export function teachState(r: MQ | undefined): TeachState | null {
  if (!r) return null;
  if (r.th) return r.tt ? "taught" : "theory";
  if (!r.lost) return null;
  return r.x ? "explained" : "eval";
}

/** A corrected level's questions still waiting for a teacher (Evaluation, Theory). */
export function levelWaits(m: MState, l: { from: number; to: number }): { evaluation: number; theory: number } {
  let evaluation = 0;
  let theory = 0;
  for (let q = l.from; q <= l.to; q++) {
    const t = teachState(m.q[String(q)]);
    if (t === "eval") evaluation++;
    else if (t === "theory") theory++;
  }
  return { evaluation, theory };
}
/**
 * One level (key = its number): done = handed in (waiting since), fixed = corrected, got = its marks. pre = done on
 * paper before the app (a later level was handed in or corrected while this one had no record): it counts as done,
 * with no marks in the app.
 */
export interface MLevel {
  done?: number;
  fixed?: number;
  by?: string;
  got?: number;
  pre?: number;
  /** Marked at home by the phone (the family app); hc = the corrector checked his working in class. */
  home?: number;
  hc?: number;
  /** Who checked it in class (her name): his phone shows it. */
  cn?: string;
  /** Marked at home: the times he left the app while it was open (`Away`). */
  aw?: Away;
  /**
   * Marked at home on the prediction paper: the seconds his exam clock ran (29 Nov 2026, his answer "build it my way").
   * His phone counts it, so like `aw` it is a hint for the teacher and never a mark.
   */
  tk?: number;
}

/**
 * The times he left the family app while a level was open at home (29 Nov 2026, his report: students screenshot a
 * question, ask an AI and type its answer; no website can block a screenshot, but going to an AI app means leaving
 * ARISTORA): n times, s seconds away in all, q = the questions on his screen then. His phone counts it
 * (src/family/away.ts), so it is a hint for the teacher, never a mark: a WhatsApp reply counts too.
 */
export interface Away {
  n: number;
  s: number;
  q: number[];
}

/** What his phone sent, made safe: whole numbers, at most 99 times of 30 minutes, 20 questions; nothing = never left. */
export function awayIn(a: Away | undefined): Away | null {
  const n = Math.min(99, Math.floor(a?.n ?? 0));
  if (!a || !(n > 0)) return null;
  const s = Math.min(n * 1800, Math.floor(a.s));
  return { n, s: s > 0 ? s : 0, q: [...new Set(a.q.filter((x) => Number.isInteger(x) && x > 0 && x < 1000))].slice(0, 20) };
}

/**
 * What his phone sent, made safe: whole seconds, at most 12 hours; nothing = no clock ran (any Level but the prediction
 * paper's, or a paper with its minutes set to 0).
 */
export function tookIn(s: number | undefined): number | null {
  const n = Math.floor(s ?? 0);
  return n > 0 ? Math.min(n, 12 * 3600) : null;
}

/**
 * "took 31 min" — how long his exam clock ran on a prediction-paper Level (the class's words). He watched the time left
 * count down as he worked, so the comparison with the paper's own pace is his; hers is the number.
 */
export function tookWords(took: number): string {
  return `took ${took < 60 ? `${took} s` : `${Math.round(took / 60)} min`}`;
}

/** "left the app 3× · 4 min · Q5, Q7" (the class's words). */
export function awayWords(a: Away): string {
  return `left the app ${a.n}× · ${a.s < 60 ? `${a.s} s` : `${Math.round(a.s / 60)} min`}${a.q.length ? ` · ${a.q.map((x) => `Q${x}`).join(", ")}` : ""}`;
}

/** A level marked at home that the corrector hasn't checked yet (⌂ on Correction). */
export function homeToCheck(lv: MLevel | undefined): boolean {
  return !!lv?.home && !!lv.fixed && !lv.hc;
}
export interface MState {
  q: Record<string, MQ>;
  lv: Record<string, MLevel>;
  /** Correction or Evaluation asked Theory to teach this unit again. */
  reteach?: { at: number; by?: string };
  /** The skill lessons he got while this book had a question waiting for them: skill id → when (convex/lib/path.ts). */
  sk?: Record<string, number>;
  /** XP from the book before the skill workbook (23 Nov 2026): kept when its levels and marks went (lib/family.ts xpItems). */
  x0?: { t: number; xp: number; d?: boolean; np?: boolean }[];
}

export const EMPTY_MASTER: MState = { q: {}, lv: {} };

/**
 * A workbook state to change: its rows and levels are replaced, never changed in place. Every field goes along (13 Nov
 * 2026: four files had their own copy, each naming q, lv and reteach; the skill lessons, `sk`, would have been lost at
 * the next correction).
 */
export function copyState(m: MState): MState {
  return {
    ...m,
    q: { ...m.q },
    lv: Object.fromEntries(Object.entries(m.lv).map(([k, x]) => [k, { ...x }])),
    ...(m.reteach ? { reteach: { ...m.reteach } } : {}),
    ...(m.sk ? { sk: { ...m.sk } } : {}),
  };
}

export type MNeed = "correction" | "evaluation" | "theory";

export interface Score {
  got: number;
  max: number;
  /** got × 100 ÷ max, rounded; null when max is 0. */
  pct: number | null;
}

export interface MStatus {
  levels: MasterLevel[];
  /** The level he works on now (the first one not handed in). */
  current: MasterLevel | null;
  /** Handed in, waiting for correction (oldest first). */
  waiting: MasterLevel[];
  waitingSince: number | null;
  corrected: number;
  /** Levels done on paper before the app (no marks here). */
  pre: number;
  /** Question numbers that lost marks and wait for Evaluation (not explained, not sent to Theory). */
  pending: number[];
  /** When the oldest of those was corrected. */
  pendingAt: number | null;
  /** Question numbers sent to Theory and not taught yet. */
  theory: number[];
  /** When the oldest of those was sent. */
  theoryAt: number | null;
  /** The corrected levels: marks got ÷ their marks (how well he does). */
  sofar: Score;
  /** The marks table's line: total ÷ the whole book's marks (the unit's final percentage). */
  unit: Score;
  byPart: Partial<Record<PartId, Score>>;
  byLevel: Record<string, Score>;
  /** Nothing to work on, not finished. */
  dry: boolean;
  needs: MNeed[];
  finished: boolean;
  /** Theory has something for him: questions sent there, or the whole unit (`wholeUnit`). */
  reteach: boolean;
  wholeUnit: boolean;
}

export function score(got: number, max: number): Score {
  return { got, max, pct: max > 0 ? Math.round((got / max) * 100) : null };
}

export function computeMaster(m: MState, book: MasterData): MStatus {
  const levels = book.levels;
  let current: MasterLevel | null = null;
  const waiting: MasterLevel[] = [];
  let corrected = 0;
  const pending: number[] = [];
  let pendingAt: number | null = null;
  const theory: number[] = [];
  let theoryAt: number | null = null;
  let got = 0;
  let max = 0;
  const parts: Partial<Record<PartId, { got: number; max: number }>> = {};
  const byLevel: Record<string, Score> = {};

  let pre = 0;
  for (const l of levels) {
    const s = m.lv[String(l.n)];
    const before = !!s?.pre && !s.done && !s.fixed;
    if (before) pre++;
    if (!s?.done && !s?.fixed && !before && !current) current = l;
    if (s?.done && !s.fixed) waiting.push(l);
    if (!s?.fixed) continue;
    corrected++;
    const lg = s.got ?? 0;
    byLevel[String(l.n)] = score(lg, l.max);
    got += lg;
    max += l.max;
    const pid = partOf(book, l.from)?.id;
    if (pid) {
      const p = (parts[pid] ??= { got: 0, max: 0 });
      p.got += lg;
      p.max += l.max;
    }
    for (let q = l.from; q <= l.to; q++) {
      const r = m.q[String(q)];
      if (forTheory(r)) {
        theory.push(q);
        if (theoryAt === null || r!.th! < theoryAt) theoryAt = r!.th!;
      } else if (r?.lost && !r.x && !r.th) {
        pending.push(q);
        if (pendingAt === null || r.t < pendingAt) pendingAt = r.t;
      }
    }
  }
  waiting.sort((a, b) => (m.lv[String(a.n)]?.done ?? 0) - (m.lv[String(b.n)]?.done ?? 0));
  const waitingSince = waiting.length ? (m.lv[String(waiting[0].n)]?.done ?? null) : null;
  const finished = levels.length > 0 && corrected + pre === levels.length && pending.length === 0 && theory.length === 0;
  const dry = !finished && current === null;
  const needs: MNeed[] = [];
  if (dry) {
    if (waiting.length) needs.push("correction");
    if (pending.length) needs.push("evaluation");
    if (theory.length || m.reteach) needs.push("theory");
  }
  const byPart: Partial<Record<PartId, Score>> = {};
  for (const [id, v] of Object.entries(parts)) byPart[id as PartId] = score(v!.got, v!.max);
  return {
    levels,
    current,
    waiting,
    waitingSince,
    corrected,
    pre,
    pending,
    pendingAt,
    theory,
    theoryAt,
    sofar: score(got, max),
    unit: score(got, bookTotal(book)),
    byPart,
    byLevel,
    dry,
    needs,
    finished,
    reteach: !!m.reteach || theory.length > 0,
    wholeUnit: !!m.reteach,
  };
}

export type MUrgency = "red" | "ready" | "wait";

/** Evaluation list colour for a Master student: red when he has nothing else to do, ready after 10 minutes. */
export function masterEvalUrgency(s: MStatus, now: number): MUrgency {
  if (s.pending.length === 0) return "wait";
  if (s.dry) return "red";
  if (s.pendingAt !== null && now - s.pendingAt >= EVAL_READY_MS) return "ready";
  return "wait";
}

/** Part totals of the whole book (the marks table's "மொத்தம்" column): / 74, / 72 … */
export function partTotals(book: MasterData): Partial<Record<PartId, number>> {
  const out: Partial<Record<PartId, number>> = {};
  for (const l of book.levels) {
    const pid = partOf(book, l.from)?.id;
    if (pid) out[pid] = (out[pid] ?? 0) + l.max;
  }
  return out;
}

/**
 * A level is handed in or corrected (in class or at home): the levels before it that have no record at all were done
 * on paper before the app (he started this unit before 28 Oct 2026, or the corrector skipped them). They count as done
 * (`pre` = now), so the app doesn't think he is still on Level 1. Returns their numbers.
 */
export function markBefore(m: MState, book: MasterData, n: number, now: number): number[] {
  const out: number[] = [];
  for (const l of book.levels) {
    if (l.n >= n) break;
    const lv = m.lv[String(l.n)];
    if (lv && (lv.done || lv.fixed || lv.pre)) continue;
    m.lv[String(l.n)] = { pre: now };
    out.push(l.n);
  }
  return out;
}
