// The Focus tab's lists and rules: one person corrects, one question at a time, workbooks (Master: marks per
// question, saved per level) and theory books (Fighter: right / wrong / slip, saved per question).
// No screens here (src/focus.tsx draws them), so every rule can be tested on its own.
//
// The two mistakes it is built against:
// - marks on the wrong question: one question on screen at a time, its number huge, its answer beside it, every
//   question needs its own tap (full marks is one tap, never "untouched = full"), and a tap right after the screen
//   moves on is ignored (a double tap can't mark the next question);
// - marks on the wrong student: names A–Z that never move (tiny pills on top, the open one dark), the name huge over
//   the paper, and a saved level can be taken back for 30 minutes, its marks moving to the right student.
// A workbook level marked part of the way is kept on the server as a draft (convex/focus.ts) until it is saved.
// Since 30 Oct 2026 Focus is one page: the names stay on top while a paper is open; tapping another name keeps every
// mark (a level marked to the end saves itself); the level opens by itself (a draft, else the oldest handed in, else
// the one he is on) and the next level opens after each save; any level can be opened from the level bar.

import { levelOutOf, lvLabel, type Fighter, type MasterLevel, type SectionData } from "../convex/lib/book";
import { heldBy, type Claim } from "../convex/lib/claims";
import { slDay } from "../convex/lib/day";
import type { HallPaper } from "../convex/hallMarks";
import { sheetOf, sheetOn } from "../convex/lib/hallMarks";
import { withOther } from "../convex/lib/halls";
import type { KeyAnswer, KeyPart } from "../convex/lib/key";
import { homeToCheck, type MLevel, type MQ, type MState } from "../convex/lib/master";
import { isSkGrade } from "../convex/lib/sakarath";
import { waitingAll, type View } from "./derive";

/** How long after the screen moves on a tap is ignored (a double tap must not mark the next question). */
export const TAP_GUARD_MS = 350;
/** How long a saved level can be taken back (the server says the same: workbook.uncorrect). */
export const TAKE_BACK_MS = 30 * 60_000;
/** Marks taken back wait this long for the right student's name. */
export const CARRY_MS = 10 * 60_000;

const byName = (a: View, b: View) => a.s.name.localeCompare(b.s.name, undefined, { sensitivity: "base" });

/** How a name pill looks: what waits for the corrector there. */
export type PillTone =
  /** Nothing to do until his handed-in level is corrected. */
  | "red"
  /** A level handed in, waiting (the class of two halls: a practice sheet marked part of the way). */
  | "amber"
  /** Theory book with questions to mark. */
  | "th"
  /** No book in the app for his stage and unit (or Legend, Exam Sprint): tap to choose his unit. */
  | "nb"
  /** Gone home with handed-in levels. */
  | "home"
  | "";

export type Pill = { v: View; tone: PillTone; waiting: number; home: number };

/** Levels of this book marked at home that Correction hasn't checked (⌂). */
export function homeLevels(v: View): MasterLevel[] {
  return v.mb ? v.mb.levels.filter((l) => homeToCheck(v.mm.lv[String(l.n)])) : [];
}
/** ⌂ in all his books (he works on several at once; his printed Sakarath book's too). */
export function homeAll(v: View): number {
  return homeLevels(v).length + [...v.others, ...(v.sk ?? [])].reduce((a, b) => a + homeLevels(b).length, 0);
}

/** A made-up student of a rehearsal (the Halls page): his name stands in the row like any, he is never signed in, and he counts nowhere. */
export const rehearses = (v: Pick<View, "s" | "where">): boolean => !!v.s.demo && !!v.s.sheet && v.where === "absent";

/**
 * The name pills, in a fixed order (names never move under the finger): by grade, everyone signed in A–Z, then those
 * gone home with handed-in levels still to correct (their papers stayed). Every stage: the corrector may have to
 * change a student's unit or stage (his paper is from another unit).
 */
export function focusPills(views: View[], drafts?: readonly Draft[] | null): Pill[] {
  const here: View[] = [];
  const gone: View[] = [];
  for (const v of views) {
    if (v.where !== "absent" || rehearses(v)) here.push(v);
    else if (v.ms?.waiting.length || halfMarked(v, drafts).length) gone.push(v);
  }
  const pill = (v: View): Pill => {
    const waiting = waitingAll(v); // in all his books (he works on several at once)
    let tone: PillTone = "";
    if (v.where === "absent" && !rehearses(v)) tone = "home";
    else if (v.s.sheet) tone = halfMarked(v, drafts).length ? "amber" : ""; // the class of two halls: he never waits, her own half-marked sheet does
    else if (v.kind === "none" && !waiting) tone = "nb";
    else if (v.noWork && v.ms?.needs.includes("correction")) tone = "red";
    else if (waiting) tone = "amber";
    else if (v.st?.doable.length) tone = "th";
    return { v, tone, waiting, home: v.where === "absent" ? 0 : homeAll(v) };
  };
  const byGrade = (a: View, b: View) => (a.s.grade ?? 99) - (b.s.grade ?? 99);
  const order = (a: View, b: View) => byGrade(a, b) || Number(a.where === "absent") - Number(b.where === "absent") || byName(a, b);
  return [...here, ...gone].sort(order).map(pill);
}

/**
 * The grade whose names show (one grade at a time, one line, + first to sign its students in): the one chosen on this
 * phone, while that grade has students at all (even if none is in yet: + is how they come in); else the youngest
 * grade with someone in, else the youngest grade with students; null when there are no students.
 */
export function focusGrade(chosen: number | null, here: number[], all: number[]): number | null {
  if (chosen !== null && all.includes(chosen)) return chosen;
  if (here.length) return Math.min(...here);
  return all.length ? Math.min(...all) : null;
}

/** Red and amber per grade (what waits for the corrector there): the badges on the fixed grade pills 6–11. */
export function gradeNeeds(pills: Pill[], needs: Map<string, "red" | "amber">): Map<number, { red: number; amber: number }> {
  const out = new Map<number, { red: number; amber: number }>();
  for (const p of pills) {
    const g = p.v.s.grade;
    if (typeof g !== "number") continue;
    const c = out.get(g) ?? { red: 0, amber: 0 };
    const n = needs.get(p.v.s._id);
    if (n === "red") c.red++;
    else if (n === "amber") c.amber++;
    out.set(g, c);
  }
  return out;
}

/** Why there is nothing to mark for him now, in a few words. */
export function nothingWhy(v: View): string {
  const need = v.st?.needs ?? v.ms?.needs ?? [];
  if (v.st?.finished || v.ms?.finished) return "finished";
  if (v.st && need.includes("theory")) return `waits for ${v.st.nextTheory} theory`;
  if (need.includes("theory")) return "waits for Theory";
  if (need.includes("evaluation")) return "waits for Evaluation";
  return "nothing open";
}

/**
 * The levels his paper can be: handed in and waiting (oldest first), then the one he works on now (only while he
 * is in class). One = it opens at once; two or more = the corrector must say which (the question numbers decide).
 */
export function candidates(v: View): MasterLevel[] {
  const ms = v.ms;
  if (!ms) return [];
  const out = [...ms.waiting];
  if (v.where !== "absent" && ms.current && !out.some((l) => l.n === ms.current!.n)) out.push(ms.current);
  return out;
}

/** Every level not corrected yet, in book order ("Other level" when the paper is none of the usual ones). */
export function openLevels(v: View): MasterLevel[] {
  if (!v.mb) return [];
  return v.mb.levels.filter((l) => !v.mm.lv[String(l.n)]?.fixed);
}

/** The question numbers of a level, in order. */
export function questionsOf(l: MasterLevel): number[] {
  return Array.from({ length: l.to - l.from + 1 }, (_, i) => l.from + i);
}

/** Each question's marks of this level, or null when the workbook doesn't say (then: the Correction tab). */
export function marksOfLevel(v: View, l: MasterLevel): number[] | null {
  return v.mb ? levelOutOf(v.mb, l) : null;
}

/**
 * A Part II answer's parts, when each part has its marks and they add up to the question's marks: then the
 * corrector taps only the wrong part and the phone adds up (no sums in his head). Otherwise null.
 */
export function markedParts(k: KeyAnswer | undefined, max: number): KeyPart[] | null {
  const parts = k?.parts;
  if (!parts || parts.length < 2) return null;
  if (!parts.every((p) => typeof p.m === "number" && Number.isInteger(p.m) && p.m >= 0)) return null;
  return parts.reduce((a, p) => a + (p.m ?? 0), 0) === max ? parts : null;
}

/**
 * One question's mark on this phone: g marks, or "?" (dk: he couldn't start it, 0 marks: since 8 Nov 2026 a lost mark
 * like the others, explained by the Master teacher). With dkp, only those parts were left blank: the parts he answered
 * keep their marks (g).
 */
export type Given = { g: number; dk?: boolean; dkp?: string[] };

/** A question out of the syllabus in this workbook (the owner's free marks, 5 Nov 2026; convex/lib/free.ts). */
export const isFreeQ = (v: View, q: number) => !!v.mb?.free?.includes(q);

/**
 * A level's marks with its free questions in: their full marks, already given (his answer "Correction too": the
 * corrector never marks them, and the server gives them whatever is tapped).
 */
export function withFree(v: View, l: MasterLevel, given: Record<number, Given>): Record<number, Given> {
  const each = marksOfLevel(v, l);
  if (!each || !v.mb?.free?.length) return given;
  const out = { ...given };
  questionsOf(l).forEach((q, i) => {
    if (isFreeQ(v, q)) out[q] = { g: each[i] };
  });
  return out;
}

/** The marks a question counts for: 0 for a whole "?", else g (a part left blank counts 0 inside g). */
export const marksOf = (g: Given | undefined) => (!g ? 0 : g.dk && !g.dkp ? 0 : g.g);

/** After a question is marked: the next one not marked yet (after it, then from the start), or the summary. */
export function nextIndex(qs: number[], given: Record<number, Given>, from: number): number {
  for (let i = from + 1; i < qs.length; i++) if (!given[qs[i]]) return i;
  for (let i = 0; i <= from && i < qs.length; i++) if (!given[qs[i]]) return i;
  return qs.length;
}

/** The level's marks so far. */
export function sumOf(qs: number[], given: Record<number, Given>): number {
  return qs.reduce((a, q) => a + marksOf(given[q]), 0);
}

/**
 * Where the level's lost marks go: Evaluation, unless the corrector picks Theory (since 30 Oct 2026: a level under half
 * no longer goes to Theory by itself; those students vanished from the Evaluation page). "?" goes with them (8 Nov 2026).
 */
export function routeOf(to: "auto" | "evaluation" | "theory"): "evaluation" | "theory" {
  return to === "theory" ? "theory" : "evaluation";
}

/** What the server gets (workbook.correct): every question of the level. */
export function itemsOf(qs: number[], given: Record<number, Given>): { q: number; got: number; dk?: true; dkp?: string[] }[] {
  return qs.map((q) => {
    const g = given[q];
    if (g.dk && g.dkp?.length) return { q, got: g.g, dk: true as const, dkp: [...g.dkp] };
    return g.dk ? { q, got: 0, dk: true as const } : { q, got: g.g };
  });
}

/** "Q15, Q56 (ii)": the questions with a "?", for the summary. */
export function blankWords(qs: number[], given: Record<number, Given>): string {
  return qs
    .filter((q) => given[q]?.dk)
    .map((q) => (given[q].dkp?.length ? `Q${q} (${given[q].dkp!.join(", ")})` : `Q${q}`))
    .join(", ");
}

/** The level and its questions as they were before a save: what Take back puts back. */
export type Before = { lv?: MLevel; q: Record<string, MQ> };
export function beforeOf(mm: MState, l: MasterLevel): Before {
  const q: Record<string, MQ> = {};
  for (let n = l.from; n <= l.to; n++) {
    const r = mm.q[String(n)];
    if (r) q[String(n)] = { ...r };
  }
  const lv = mm.lv[String(l.n)];
  return lv ? { lv: { ...lv }, q } : { q };
}

/** Marks taken back from one student, waiting for the right one (the same unit and the same questions). */
export type Carry = {
  unitId: string;
  from: number;
  to: number;
  given: Record<number, Given>;
  /** Part marks tapped on Part II questions (shown again as they were). */
  parts?: Record<number, number[]>;
  fromName: string;
  at: number;
};

/** The level of this student the carried marks fit, if any: same workbook, same questions, one he can hand in. */
export function carryLevel(c: Carry | null, v: View, now: number): MasterLevel | null {
  if (!c || now - c.at > CARRY_MS || bookId(v) !== c.unitId) return null;
  return candidates(v).find((l) => l.from === c.from && l.to === c.to) ?? openLevels(v).find((l) => l.from === c.from && l.to === c.to) ?? null;
}

// ---- Theory books (Fighter): questions in book order, right / wrong / slip ----

/**
 * The questions to mark for a theory-book student, in book order: what he can do now (redo ones included). The paper
 * keeps this list while it is open; questions that open meanwhile (past papers after the ladder) join at the end.
 */
export function fighterQueue(v: View): number[] {
  return v.st ? [...v.st.doable] : [];
}
export function extendQueue(qs: number[], doable: number[]): number[] {
  const last = qs.length ? qs[qs.length - 1] : 0;
  const extra = doable.filter((q) => q > last && !qs.includes(q));
  return extra.length ? [...qs, ...extra] : qs;
}

// ---- A theory book in two rows (1 Nov 2026, his ask: the whole book in one row scrolled too far) ----
// Row 1 = the sections (A B C D E F, P = past papers, ★ = the final challenge), like a workbook's level bar;
// row 2 = the open section's questions only.

/** The letter a section shows on its button. */
export function sectionMark(sec: SectionData): string {
  return sec.kind === "ladder" ? sec.badge || sec.id : sec.kind === "past" ? sec.id : "★";
}

export type SecLook = "done" | "mixed" | "current" | "later";

/**
 * How a section of his theory book stands: every ladder question right = done (green), all marked with some not right
 * = mixed (amber), a question he can do now = current (outlined), else later (grey). `eval` = his wrong ones waiting
 * for Evaluation (a violet dot), `theory` = its teacher questions not all taught (a blue dot).
 */
export function sectionLook(
  sec: SectionData,
  marks: Readonly<Record<string, { s: string } | undefined>>,
  doable: readonly number[],
  pending: readonly number[],
): { look: SecLook; right: number; solo: number; eval: number; theory: boolean } {
  const solo = sec.solo;
  const right = solo.filter((q) => marks[String(q)]?.s === "right").length;
  const marked = solo.filter((q) => !!marks[String(q)]?.s).length;
  const doing = solo.some((q) => doable.includes(q));
  const look: SecLook = doing ? "current" : solo.length > 0 && marked === solo.length ? (right === solo.length ? "done" : "mixed") : "later";
  const theory = sec.teach.length > 0 && !sec.teach.every((q) => ["taught", "skip"].includes(marks[String(q)]?.s ?? ""));
  return { look, right, solo: solo.length, eval: solo.filter((q) => pending.includes(q)).length, theory };
}

/** The open question's section, and that section's questions out of the paper's (in book order). */
export function sectionQs(f: Fighter, qs: readonly number[], at: number): { sec: SectionData | null; list: number[] } {
  if (qs.length === 0) return { sec: null, list: [] };
  const sec = f.sectionOf(qs[Math.min(at, qs.length - 1)]);
  return { sec, list: qs.filter((q) => f.sectionOf(q).id === sec.id) };
}

/** Where a tap on a section opens: the first question he can do there, else the first not right, else its first. */
export function sectionStart(f: Fighter, sec: SectionData, qs: readonly number[], marks: Readonly<Record<string, { s: string } | undefined>>, doable: readonly number[]): number {
  const mine = qs.filter((q) => f.sectionOf(q).id === sec.id);
  const pick =
    mine.find((q) => doable.includes(q)) ?? mine.find((q) => f.typeOf(q) === "solo" && marks[String(q)]?.s !== "right") ?? mine[0];
  return pick === undefined ? -1 : qs.indexOf(pick);
}

// ---- Workbook drafts (convex/focus.ts): a level marked part of the way ----

export type DraftQ = { g: number; dk?: boolean; p?: number[]; dkp?: string[] };
export type Draft = { studentId: string; unitId: string; level: number; q: Record<string, DraftQ>; updatedAt: number; by?: string };

/** His draft for a level while it still counts: the same workbook, the level not corrected yet. */
export function draftOf(drafts: readonly Draft[] | null | undefined, v: View, level: number): Draft | null {
  if (!drafts || !v.mb || v.mm.lv[String(level)]?.fixed) return null;
  return drafts.find((d) => d.studentId === v.s._id && d.unitId === bookId(v) && d.level === level) ?? null;
}

/** A draft's marks as a paper keeps them. */
export function fromDraft(d: Draft | null): { given: Record<number, Given>; parts: Record<number, number[]> } {
  const given: Record<number, Given> = {};
  const parts: Record<number, number[]> = {};
  for (const [k, r] of Object.entries(d?.q ?? {})) {
    given[Number(k)] = r.dk && r.dkp?.length ? { g: r.g, dk: true, dkp: [...r.dkp] } : r.dk ? { g: 0, dk: true } : { g: r.g };
    if (r.p && (!r.dk || r.dkp?.length)) parts[Number(k)] = [...r.p];
  }
  return { given, parts };
}

// ---- Which level opens (the level bar, one page) ----

const fixedOrPre = (v: View, n: number) => {
  const lv = v.mm.lv[String(n)];
  return !!lv?.fixed || (!!lv?.pre && !lv.done);
};

/**
 * The level his paper opens on: one he was marking (a draft, the latest), else the oldest handed in, else the one he
 * works on now (while he is in class). Null: every level is corrected (or done before the app): the unit's marks.
 * `seat` = where he is in the class of two halls: then it is that sheet, whatever stands open before it.
 */
export function autoLevel(v: View, drafts: readonly Draft[] | null | undefined, skip?: number, seat?: HallPaper | null): MasterLevel | null {
  if (!v.ms || !v.mb) return null;
  const mine = (drafts ?? [])
    .filter((d) => d.studentId === v.s._id && d.unitId === bookId(v) && !fixedOrPre(v, d.level) && Object.keys(d.q).length)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const fromDraft = mine ? v.mb.levels.find((l) => l.n === mine.level) : undefined;
  if (fromDraft) return fromDraft;
  const his = seatSheet(v, seat);
  if (his) return his.find((l) => !fixedOrPre(v, l.n)) ?? his[0];
  if (v.ms.waiting.length) return v.ms.waiting[0];
  // Marked at home: his working to look at (he is here with his book), oldest first.
  const home = v.where !== "absent" ? homeLevels(v).find((l) => l.n !== skip) : undefined;
  if (home) return home;
  if (v.ms.current && v.where !== "absent") return v.ms.current;
  return v.mb.levels.find((l) => !fixedOrPre(v, l.n)) ?? null;
}

/**
 * After a level is saved (or handed in): the next level to open, the first after it not corrected (nor done before the
 * app), then one left earlier. `done` = levels the server has just closed (the board may not show them yet). Null:
 * the unit is finished.
 */
export function nextOpen(v: View, n: number, done: number[] = []): MasterLevel | null {
  if (!v.mb) return null;
  const open = (l: MasterLevel) => l.n !== n && !done.includes(l.n) && !fixedOrPre(v, l.n);
  return v.mb.levels.find((l) => l.n > n && open(l)) ?? v.mb.levels.find((l) => l.n < n && open(l)) ?? null;
}

/** Every level corrected or done before the app: the unit's marks are final (Focus shows them). */
export function unitDone(v: View, done: number[] = []): boolean {
  return !!v.mb && v.mb.levels.length > 0 && v.mb.levels.every((l) => done.includes(l.n) || fixedOrPre(v, l.n));
}

/** A level on the level bar. */
export type LevelLook = "fixed" | "waiting" | "draft" | "current" | "pre" | "later";
export function levelLook(v: View, l: MasterLevel, drafts: readonly Draft[] | null | undefined): LevelLook {
  const lv = v.mm.lv[String(l.n)];
  if (lv?.fixed) return "fixed";
  if (draftOf(drafts, v, l.n) && Object.keys(draftOf(drafts, v, l.n)!.q).length) return "draft";
  if (lv?.done) return "waiting";
  if (lv?.pre) return "pre";
  if (v.ms?.current?.n === l.n) return "current";
  return "later";
}

/** A corrected level's marks as a paper shows them (opened again from the level bar, to check or change). */
export function savedGiven(v: View, l: MasterLevel): Record<number, Given> {
  const out: Record<number, Given> = {};
  for (const q of questionsOf(l)) {
    const r = v.mm.q[String(q)];
    if (!r) continue;
    out[q] = r.dk && r.dkp?.length ? { g: r.got ?? 0, dk: true, dkp: [...r.dkp] } : r.dk ? { g: 0, dk: true } : { g: r.got ?? 0 };
  }
  return out;
}

/** Two sets of marks for the same questions are the same (nothing to save after looking at an old level). */
export function sameGiven(qs: number[], a: Record<number, Given>, b: Record<number, Given>): boolean {
  return qs.every((q) => {
    const x = a[q];
    const y = b[q];
    if (!x || !y) return !x && !y;
    return x.g === y.g && !!x.dk === !!y.dk && (x.dkp ?? []).join(",") === (y.dkp ?? []).join(",");
  });
}

/** A unit's number in its grade ("U04" → 4): the corrector picks units by number and Tamil name. */
export function unitNo(code: string): number {
  const n = Number(code.replace(/\D/g, ""));
  return Number.isFinite(n) ? n : 0;
}

type UnitLike = { _id: string; grade: number; term: number; order: number };

/** After a workbook's last level: the next workbook of that unit's term (in book order), else Legend (whole papers)
 *  after the term's last unit, the same as Class → Move. Nothing for a book outside the terms (term 0). */
export function nextBook<U extends UnitLike>(units: U[], unit: U | null | undefined): { stage: "master" | "legend"; unit: U } | null {
  if (!unit || !unit.term) return null;
  const list = units.filter((u) => u.grade === unit.grade && u.term === unit.term).sort((a, b) => a.order - b.order);
  const i = list.findIndex((u) => u._id === unit._id);
  if (i < 0) return null;
  return i + 1 < list.length ? { stage: "master", unit: list[i + 1] } : { stage: "legend", unit };
}

/** Where a paper opens: the first question not marked yet, or the level's marks when every one is. */
export function resumeAt(qs: number[], given: Record<number, Given>): number {
  return nextIndex(qs, given, -1);
}

/** One of his books on Correction's row: which unit and book, the one open now, levels handed in there. */
export type BookPill = { unitId: string; stage: "fighter" | "master"; now: boolean; waiting: number };

/**
 * Correction's row of his books (he works on several at once): his book now, every book given to him that he hasn't
 * finished, and any other book with a level handed in. One fixed order (unit number, theory book first), so nothing
 * moves under the finger. `no` = a unit's number.
 */
export function booksOf(v: View, no: (unitId: string) => number, tute?: (unitId: string, stage: "fighter" | "master") => boolean): BookPill[] {
  const out = new Map<string, BookPill>();
  const put = (unitId: string, stage: "fighter" | "master", now: boolean, waiting: number) => {
    const had = out.get(`${unitId}:${stage}`);
    out.set(`${unitId}:${stage}`, { unitId, stage, now: now || !!had?.now, waiting: Math.max(waiting, had?.waiting ?? 0) });
  };
  if (v.unit && (v.stage === "fighter" || v.stage === "master")) {
    put(v.unit._id, v.stage, true, v.ms?.waiting.length ?? 0);
    // A topic tute is one printed book: its other book (the ladder / the past papers) always sits beside it.
    const twin = v.stage === "fighter" ? "master" : "fighter";
    const tv = v.others.find((b) => b.unit?._id === v.unit!._id && b.stage === twin);
    if (tv || tute?.(v.unit._id, v.stage)) put(v.unit._id, twin, false, tv?.ms?.waiting.length ?? 0);
  }
  for (const g of v.given) if (!g.done) put(g.unitId, g.stage, false, 0);
  for (const b of v.others) if (b.unit && b.stage === "master" && b.ms?.waiting.length) put(b.unit._id, "master", false, b.ms.waiting.length);
  return [...out.values()].sort((a, b) => no(a.unitId) - no(b.unitId) || Number(a.stage === "master") - Number(b.stage === "master"));
}

// ---- One student, several books, several correctors (31 Oct 2026) ----

/** The book a view is about: his book now for his main view, that book for one of his other books. */
export function bookId(v: View): string | undefined {
  return (v.unit?._id ?? v.s.unitId) as string | undefined;
}

/**
 * Every book of his with a view: his book now, his other books with work, his printed Sakarath book's units. In the class of
 * two halls the question books of his practice sheets come first (his main view has no book).
 */
export function booksIn(v: View): View[] {
  return [...(v.hall ?? []), v, ...v.others, ...(v.sk ?? [])];
}

// ---- The printed Sakarath book on Correction (19 Nov 2026) ----

/** A view of one unit of a Sakarath book (grade 106 …: never his book now, never a room's). */
export const isSkView = (v: View): boolean => !!v.unit && isSkGrade(v.unit.grade);

/** How a unit of his printed Sakarath book looks on its units row (`none`: he has no row in it yet). */
export type SkLook = "none" | "later" | "current" | "waiting" | "home" | "fixed";
export function skLook(b: View | null | undefined): { look: SkLook; pct: number | null } {
  if (!b?.ms || !b.mb) return { look: "none", pct: null };
  if (b.ms.finished) return { look: "fixed", pct: b.ms.unit.pct };
  if (b.ms.waiting.length) return { look: "waiting", pct: null };
  if (b.where !== "absent" && homeLevels(b).length) return { look: "home", pct: null };
  if (Object.values(b.mm.lv).some((l) => l?.fixed || l?.done)) return { look: "current", pct: null };
  return { look: "later", pct: null };
}

/** The last moment a level of this book was handed in or corrected (0: never). */
const touched = (b: View) => Object.values(b.mm.lv).reduce((a, l) => Math.max(a, l?.fixed ?? 0, l?.done ?? 0), 0);

/**
 * The unit of his printed Sakarath book that opens from the S on his books row: one with a level handed in, else one
 * marked at home, else the one he was last corrected in and hasn't finished, else his unit now's, else the first he
 * hasn't finished, else the first. `units` = the book's units in its order; `now` = his unit now's Sakarath unit.
 */
export function skPick(v: View, units: readonly { _id: string }[], now: string | null): string | null {
  const mine = new Map((v.sk ?? []).map((b) => [bookId(b), b]));
  const list = units.map((u) => mine.get(u._id)).filter((b): b is View => !!b);
  const pick =
    list.find((b) => !!b.ms?.waiting.length) ??
    list.find((b) => b.where !== "absent" && homeLevels(b).length > 0) ??
    list.filter((b) => !b.ms?.finished && touched(b) > 0).sort((a, b) => touched(b) - touched(a))[0];
  if (pick) return bookId(pick) ?? null;
  if (now && units.some((u) => u._id === now) && !mine.get(now)?.ms?.finished) return now;
  return (units.find((u) => !mine.get(u._id)?.ms?.finished) ?? units[0])?._id ?? null;
}

/** The next unit of the book after this one that he hasn't finished (the unit's marks screen offers it), or null. */
export function skNext(v: View, units: readonly { _id: string }[], at: string): string | null {
  const mine = new Map((v.sk ?? []).map((b) => [bookId(b), b]));
  const i = units.findIndex((u) => u._id === at);
  if (i < 0) return null;
  return units.slice(i + 1).find((u) => !mine.get(u._id)?.ms?.finished)?._id ?? null;
}

// ---- The class of two halls on Correction (31 Dec 2026, convex/lib/hallMarks.ts) ----

/** A question book of a ticked student: its levels are his practice sheets. */
export const isHallView = (v: View): boolean => !!v.s.sheet && v.kind === "master";

/** No room takes this book's lost marks: a Sakarath book's stay on it; Hall 2 explains a practice sheet's. */
export const noRoom = (v: View): boolean => isSkView(v) || isHallView(v);

/** His practice sheets marked part of the way, the newest first: all that ever waits for her of a ticked student. */
export function halfMarked(v: View, drafts: readonly Draft[] | null | undefined): Draft[] {
  if (!v.s.sheet) return [];
  const open = (d: Draft) => (v.hall ?? []).some((b) => bookId(b) === d.unitId && b.mb!.levels.some((l) => l.n === d.level) && !b.mm.lv[String(d.level)]?.fixed);
  return (drafts ?? []).filter((d) => d.studentId === v.s._id && Object.keys(d.q).length > 0 && open(d)).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** The units of his with such a sheet (of a book that isn't here only the drafts can tell): amber on his row of units. */
export function halfUnits(v: View, drafts: readonly Draft[] | null | undefined): Set<string> {
  const here = new Set((v.hall ?? []).map(bookId));
  const away = (drafts ?? []).filter((d) => d.studentId === v.s._id && Object.keys(d.q).length > 0 && !here.has(d.unitId));
  return new Set([...halfMarked(v, drafts), ...away].map((d) => d.unitId));
}

/** The question book a tap on his name opens: one with a sheet marked part of the way, else his seat's unit, else the one he is in. */
export function hallToOpen(v: View, drafts: readonly Draft[] | null | undefined, seat?: HallPaper | null): View | null {
  const of = (unitId: string | null | undefined) => (unitId ? (v.hall ?? []).find((b) => bookId(b) === unitId) : undefined);
  return of(halfMarked(v, drafts)[0]?.unitId) ?? of(seat?.u) ?? of(v.hallAt) ?? null;
}

/** The practice sheet he is on in the halls, its strips in this book (null: no seat on a sheet of this unit). */
export function seatSheet(v: View, seat: HallPaper | null | undefined): MasterLevel[] | null {
  if (!seat || !v.mb || bookId(v) !== seat.u) return null;
  const l = v.mb.levels.find((x) => {
    const on = sheetOn(x);
    return on?.k === seat.k && on.s === seat.s;
  });
  return l ? sheetOf(v.mb, l) : null;
}

/** Who waits in Room 2 with his paper, first come first; `other` = the corrector who has him already. */
export type InRoom2 = { p: HallPaper; min: number; other: string | null };
export const inRoom2 = (seats: readonly HallPaper[] | null | undefined, me: string, now: number): InRoom2[] =>
  (seats ?? []).filter((x) => x.p === "hand").sort((a, b) => a.since - b.since).map((p) => ({ p, min: Math.max(0, Math.floor((now - p.since) / 60_000)), other: withOther(p, me, now) ? p.held!.by : null }));
/** The next paper for her: the one who waits longest and whom nobody else has (`not` = the one whose paper lies open). */
export const nextInRoom2 = (list: readonly InRoom2[], not?: string): InRoom2 | null => list.find((x) => !x.other && x.p.sid !== not) ?? null;

/** The first practice sheet of this unit still to correct, in order; `done` = levels just saved (the board may not show them yet). */
export function hallNext(v: View, done: readonly number[] = []): MasterLevel | null {
  return v.mb?.levels.find((l) => !done.includes(l.n) && !fixedOrPre(v, l.n)) ?? null;
}

/** The view a paper is on: his book now, or one of his other books (null: he left, or that book has nothing now). */
export function viewOfPaper(views: readonly View[], p: { studentId: string; unitId: string | null; kind?: string }): View | null {
  const v = views.find((x) => x.s._id === p.studentId);
  if (!v) return null;
  if (!p.unitId) return v;
  // A topic tute's two books share their unit: a paper of one never lands on the other (its kind says which).
  const stage = p.kind === "fighter" ? "fighter" : p.kind === "master" || p.kind === "over" || p.kind === "level" ? "master" : null;
  return booksIn(v).find((b) => bookId(b) === p.unitId && (!stage || b.stage === stage)) ?? null;
}

/**
 * Which of his books opens when his name is tapped, without moving him (each corrector's paper is her own): his book
 * now when it has something to correct, else another book with a level handed in, else one marked at home; a book
 * another corrector has open is skipped when another one has work. `held`: the only book with work is hers (ask her).
 * Nothing to correct anywhere: his book now (the level he is on, or the unit's marks). A student of the class of two halls:
 * the question book of his practice sheets (`hallToOpen`).
 */
export function bookToOpen(
  v: View,
  claims: readonly Claim[] | null | undefined,
  me: string | null | undefined,
  now: number,
  drafts?: readonly Draft[] | null,
  seat?: HallPaper | null,
): { view: View; held: Claim | null; skipped: Claim | null } {
  if (v.s.sheet) {
    const b = hallToOpen(v, drafts, seat);
    return { view: b ?? v, held: b ? heldBy(claims, me, v.s._id, bookId(b), now) : null, skipped: null };
  }
  const here = v.where !== "absent";
  const handedIn = (b: View) => !!b.ms?.waiting.length;
  const atHome = (b: View) => here && homeLevels(b).length > 0;
  const more = [...v.others, ...(v.sk ?? [])];
  const work = [...(handedIn(v) || atHome(v) ? [v] : []), ...more.filter(handedIn), ...more.filter((b) => !handedIn(b) && atHome(b))];
  const holder = (b: View) => heldBy(claims, me, v.s._id, bookId(b), now);
  const free = work.find((b) => !holder(b));
  if (free) return { view: free, held: null, skipped: work[0] !== free ? holder(work[0]) : null };
  if (work.length) return { view: work[0], held: holder(work[0]), skipped: null };
  return { view: v, held: holder(v), skipped: null };
}

/** Someone else has one of his books open: her claim (the names row shows her first letter). */
export function heldOne(v: View, claims: readonly Claim[] | null | undefined, me: string | null | undefined, now: number): Claim | null {
  for (const b of booksIn(v)) {
    const c = heldBy(claims, me, v.s._id, bookId(b), now);
    if (c) return c;
  }
  return null;
}

/** Pills: what waits for the corrector, student by student (red: he has nothing to do until it's corrected). */
export function focusNeeds(views: View[]): Map<string, "red" | "amber"> {
  const out = new Map<string, "red" | "amber">();
  for (const v of views) {
    if (v.where !== "absent" && v.noWork && v.ms?.needs.includes("correction")) out.set(v.s._id, "red");
    else if (waitingAll(v)) out.set(v.s._id, "amber");
  }
  return out;
}
