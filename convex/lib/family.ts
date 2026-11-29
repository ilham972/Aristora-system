// The family app's view of one student: the whole syllabus of his grade (every unit, by term), each level's state, his
// points and his streak. The same numbers the teachers see: a level marked in class or at home is one level.
// - On his screens (3 Nov 2026, his voice note): a term is a World, a unit a Stage, its workbook's levels are Levels,
//   marks are XP (1 mark = 1 XP). A unit with no workbook in the app yet is in the map too ("coming soon").
// - A Stage (unit; the type is still called World here) is open when the teachers opened it for him (his unit now, a
//   book given, levels done there), when the one before it is done (every level handed in or marked) AND passed the
//   unit gate (75 %, or every lost question explained: `gateOf`, 10 Nov 2026), or when "Open every Stage" is on for him.
// - The O/L map (4 Nov 2026, his ask: "who will see the O level syllabus, and who will see the Grade 11 syllabus?"):
//   a Grade 10 or 11 student the teachers ticked (Settings → Students → O/L map) sees the O/L syllabus instead: each
//   paper part a World (Paper I A, I B, II A, II B), each O/L topic a Stage numbered as on his sheet, the first topic in
//   the app open to start. The books he has from the other syllabus (O/L books on a grade's map, his grade's books on
//   the O/L map: his book now, books given, books he started) follow as one more World, so nothing he does is hidden.
// - Only the level he is on can be played (the first with no record): the paper book is the truth, level by level.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { outOf, type MasterData } from "./book";
import { allPhone, boxCount, phoneKey, type KeyQ } from "./phone";
import { DAY_MS, slDayNo, slWeekStart } from "./day";
import { isFree } from "./free";
import { computeMaster, EMPTY_MASTER, type MState } from "./master";
import { keyRow } from "./backend";
import { OL, olNumber } from "./syllabus";
import { ladderOf, secDone } from "./ladder";
import { examOn, plainNames, realGrade, skbFits, skGrade, SK_TITLE, skUnitsOf } from "./sakarath";
import { PRED_TITLE, predInfo } from "./predPaper";

export type LevelState =
  /** Marked (in class, or at home and checked). */
  | "done"
  /** Marked at home by the phone; the corrector will look at his working. */
  | "check"
  /** Handed in: with the corrector. */
  | "class"
  /** Done on paper before the app. */
  | "pre"
  /** His level now: the one to play. */
  | "play"
  | "later";

/**
 * One level: its marks, its state; hm = marked at home (its book opens from the Stage), ph = photos it still owes, nw =
 * the teacher's answers he hasn't opened (4 Nov 2026).
 */
export type WorldLevel = {
  n: number;
  max: number;
  got?: number;
  s: LevelState;
  ph?: number;
  nw?: number;
  hm?: true;
  /** Its number on the road when it differs from n (a topic tute: its ladder's Levels come first). */
  d?: number;
  /** A ladder Level (n < 0): its section's letter and Tamil title. */
  lb?: string;
  lt?: string;
  /** A skill workbook's level name (23 Nov 2026): "3", "3·2", as its book prints it. */
  nm?: string;
  /** Locked until his family pays (29 Nov 2026: a trial online student; the prediction paper after its Level 1). */
  pay?: true;
};

/** One unit of his grade (the phone shows it as a Stage of its term's World). */
export type World = {
  unitId: Id<"units">;
  /** The unit's number: Stage 1 is U01. */
  no: number;
  ta: string;
  en: string;
  /** Its school term (1–3; 0 = an extra book): the phone's World. */
  term: number;
  /** Its workbook is in the app (else it is in the syllabus only: "coming soon", nothing to play). */
  book: boolean;
  /** He can play it. */
  open: boolean;
  /** The phone can mark it (its answer key is in the app). */
  phone: boolean;
  /** His unit now (the teachers' "book now"). */
  now: boolean;
  /** Its questions as printed are in the app: a student without his book can read them on the phone (3 Nov 2026). */
  q: boolean;
  levels: WorldLevel[];
  /** Every level handed in or marked. */
  allDone: boolean;
  /** Finished below PASS_PCT with questions still to explain: the next Stage stays shut (10 Nov 2026). */
  gate?: Gate;
  /**
   * From the other syllabus (an O/L book on his grade's map, or his grade's book on the O/L map): the phone puts these in
   * one more World after the others. Only books he is on now, was given or started; always open.
   */
  other?: true;
  /** When the teachers gave him this workbook (Books given): the newest comes first for the phone's Continue. */
  given?: number;
  /**
   * Exam mode (17 Nov 2026, lib/sakarath.ts): this Stage is its unit's Sakarath book (unitId = the Sakarath unit; no,
   * ta and term are its unit's, so the map stays the syllabus map). On the O/L map with exam mode OL (19 Nov 2026): the
   * O/L book's own unit (its own number and names; term = its part, 1–3).
   */
  sk?: true;
  /** Locked until his family pays (29 Nov 2026: a trial online student's Stages after the first). */
  pay?: true;
  /** The O/L Prediction Paper 2026 (29 Nov 2026, lib/predPaper.ts): its own World, first on an online student's map. */
  pp?: true;
};

/** His phone shows the O/L syllabus (Settings → Students → O/L map): Grade 10 and 11 students only. */
export function olMapOn(s: Pick<Doc<"students">, "grade" | "olMap">): boolean {
  return !!s.olMap && (s.grade === 10 || s.grade === 11);
}

/** "U08" → 8. */
export function unitNumber(code: string): number {
  return Number(code.replace(/\D/g, "")) || 0;
}

export function levelStates(m: MState, book: MasterData): WorldLevel[] {
  const play = computeMaster(m, book).current?.n;
  return book.levels.map((l): WorldLevel => {
    const lv = m.lv[String(l.n)];
    const base = { n: l.n, max: l.max, ...(l.name ? { nm: l.name } : {}) };
    if (lv?.fixed) return { ...base, got: lv.got ?? 0, s: lv.home && !lv.hc ? "check" : "done", ...(lv.home ? { hm: true as const } : {}) };
    if (lv?.done) return { ...base, s: "class" };
    if (lv?.pre) return { ...base, s: "pre" };
    return { ...base, s: l.n === play ? "play" : "later" };
  });
}

// ---- Questions that come back (4 Nov 2026, his idea: "even after explanation they will forget, so the same question
// that they got wrong will come again in their path; if they do it correctly, bonus points") ----

/** A wrong question comes back this many levels later... */
export const RETRY_GAP = 2;
/** ...at most this many in one level (the oldest first), so a level stays a level. */
export const RETRY_PER_LEVEL = 3;

/**
 * The questions that come back in level n: ones he lost marks on (at home or in class) in a level at least 2 before
 * it, of this book, that the phone can mark entirely and that haven't come back yet. One second chance each.
 */
export function retryPool(m: MState, book: MasterData, keys: Map<number, KeyQ>, n: number): { q: number; from: number; lost: number }[] {
  const out: { q: number; from: number; lost: number }[] = [];
  for (const l of book.levels) {
    if (l.n > n - RETRY_GAP) break;
    for (let q = l.from; q <= l.to && out.length < RETRY_PER_LEVEL; q++) {
      const r = m.q[String(q)];
      const k = keys.get(q);
      if (!r?.lost || r.rt !== undefined || !k || !allPhone(k) || boxCount(k) === 0 || isFree(book, q)) continue;
      out.push({ q, from: l.n, lost: Math.max(0, halfMarks(k.max) - (r.got ?? 0)) });
    }
  }
  return out;
}

/**
 * A question he lost marks on that is still to come back (his rule, 4 Nov 2026: "they can go back to Level 1 and get
 * the answer from there"): the same test as `retryPool`, and a level at least 2 after its own not handed in yet. Its
 * solution stays hidden on the phone until his second try (or until the book is finished, if it never came back).
 */
export function comesBack(m: MState, book: MasterData, keys: Map<number, KeyQ>, q: number): boolean {
  const r = m.q[String(q)];
  const k = keys.get(q);
  if (!r?.lost || r.rt !== undefined || !k || !allPhone(k) || boxCount(k) === 0 || isFree(book, q)) return false;
  const own = book.levels.find((l) => q >= l.from && q <= l.to);
  if (!own) return false;
  // The redo of a finished book below PASS_PCT (10 Nov 2026): no solution until he tries it again.
  if (redoable(m, book, keys, q) && allHandedIn(m, book) && !gatePasses(m, book)) return true;
  return book.levels.some((l) => {
    const lv = m.lv[String(l.n)];
    return l.n >= own.n + RETRY_GAP && !(lv?.done || lv?.fixed || lv?.pre);
  });
}

// ---- The unit gate (10 Nov 2026, his rule: "if they get below 75, they can't go to the next unit until they get the
// explanation for the wrong questions"): no limit inside a unit; the next Stage opens on the phone when this one scored
// PASS_PCT or more, or when every question he lost marks on was explained (Evaluation in class, Theory, or right again
// on his phone: the redo). The class always wins: a teacher who puts him on the next unit (or gives the book) opens it. ----

/**
 * A wrong question right on its second try (the redo, or a question that came back in a level; 10 Nov 2026, his rule):
 * half its marks, a whole number (rounded down, at least 1), never less than he had. Explained at once (`x`: Evaluation
 * skips it). His first marks stay in `got`; what the second try added is `rh`, added to the level's marks too (Progress,
 * the gate, the reports) and counted as XP the day he won it (`xpItems`). Returns the marks added.
 */
/** Second tries before this (10 Nov 2026, ~2 PM Sri Lanka) kept the old XP rule: the marks he won back, as XP only. */
export const HALF_FROM = Date.UTC(2026, 10, 10, 8, 30);

export function halfMarks(max: number): number {
  return Math.max(1, Math.floor(max / 2));
}

/** The parts of a question the phone marked and found wrong (their labels; a short question has none). */
export function wrongParts(k: KeyQ, parts: (number | null)[]): string[] {
  return k.parts.filter((p, i) => !!p.p && parts[i] !== null && parts[i]! < p.m).map((p) => p.p);
}

export function secondTry(m: MState, book: MasterData, q: number, max: number, again: number, now: number, wrong: string[] = []): number {
  const { rp: _rp, ...before } = m.q[String(q)];
  const right = again >= max;
  const add = right ? Math.max(0, halfMarks(max) - (before.got ?? 0)) : 0;
  // `wrong` (13 Nov 2026, teaching by skill): the parts still wrong, so his lesson is the one those parts need.
  m.q[String(q)] = { ...before, rt: now, rg: again, ...(right && !before.x ? { x: now } : {}), ...(add ? { rh: add } : {}), ...(!right && wrong.length ? { rp: wrong } : {}) };
  const l = book.levels.find((x) => q >= x.from && q <= x.to);
  const lv = l ? m.lv[String(l.n)] : undefined;
  if (add && lv?.fixed) lv.got = (lv.got ?? 0) + add;
  return add;
}

/** The score that opens the next Stage by itself. */
export const PASS_PCT = 75;

/**
 * His score on a book for the gate: the marked levels' marks over their marks, leaving out a home level's questions still
 * waiting for a teacher (a drawing he sent: not his fault she hasn't marked it yet). Levels done before the app count
 * nothing. Null when nothing is marked.
 */
export function gatePct(m: MState, book: MasterData): number | null {
  let got = 0;
  let max = 0;
  for (const l of book.levels) {
    const lv = m.lv[String(l.n)];
    if (!lv?.fixed) continue;
    got += lv.got ?? 0;
    max += l.max;
    // A home level the class hasn't checked: a question with no marks yet is a teacher's part still to mark.
    if (lv.home && !lv.hc) for (let q = l.from; q <= l.to; q++) if (!m.q[String(q)] && !isFree(book, q)) max -= outOf(book, q) ?? 0;
  }
  return max > 0 ? Math.round((got / max) * 100) : null;
}

/** A question he can redo on the phone while the gate is shut: lost, not explained, not with Theory, never tried again. */
function redoable(m: MState, book: MasterData, keys: Map<number, KeyQ>, q: number): boolean {
  const r = m.q[String(q)];
  const k = keys.get(q);
  return !!r?.lost && !r.x && !r.th && r.rt === undefined && !!k && allPhone(k) && boxCount(k) > 0 && !isFree(book, q);
}

/** Does this finished book open the next Stage? (75 % or more, or nothing left to explain.) */
export function gatePasses(m: MState, book: MasterData): boolean {
  const pct = gatePct(m, book);
  if (pct === null || pct >= PASS_PCT) return true;
  const st = computeMaster(m, book);
  return st.pending.length === 0 && st.theory.length === 0;
}

/**
 * The redo (n = 0 on the phone): every question he can still try again in a book he finished below PASS_PCT, in book
 * order. One try each: right = explained (`x`), wrong = only the class can explain it now.
 */
export function redoPool(m: MState, book: MasterData, keys: Map<number, KeyQ>): { q: number; from: number; lost: number }[] {
  if (!allHandedIn(m, book) || gatePasses(m, book)) return [];
  const out: { q: number; from: number; lost: number }[] = [];
  for (const l of book.levels) {
    if (!m.lv[String(l.n)]?.fixed) continue;
    for (let q = l.from; q <= l.to; q++) {
      if (redoable(m, book, keys, q)) out.push({ q, from: l.n, lost: Math.max(0, halfMarks(keys.get(q)!.max) - (m.q[String(q)]!.got ?? 0)) });
    }
  }
  return out;
}

/** Why a finished Stage keeps the next one shut: his score, how many he can redo, how many only the class can explain. */
export type Gate = { pct: number; redo: number; cls: number };

export function gateOf(m: MState, book: MasterData, keys: Map<number, KeyQ>): Gate | null {
  if (!allHandedIn(m, book) || gatePasses(m, book)) return null;
  const st = computeMaster(m, book);
  const redo = redoPool(m, book, keys).length;
  return { pct: gatePct(m, book) ?? 0, redo, cls: st.pending.length + st.theory.length - redo };
}

/** Every level handed in, marked or done before the app. */
export function allHandedIn(m: MState, book: MasterData): boolean {
  return book.levels.length > 0 && book.levels.every((l) => {
    const lv = m.lv[String(l.n)];
    return !!(lv?.done || lv?.fixed || lv?.pre);
  });
}

/** Has he done anything in this book (a level handed in, marked or done before the app)? */
function started(m: MState): boolean {
  return Object.values(m.lv).some((lv) => lv.done || lv.fixed || lv.pre);
}

/** A workbook's key as the phone marks it (the same as homeWork's `phoneKeyFor`: the key with the owner's fixes). */
export async function keysFor(ctx: QueryCtx, unitId: Id<"units">, data: MasterData): Promise<Map<number, KeyQ>> {
  const key = await keyRow(ctx, unitId, "master");
  if (!key) return new Map();
  const rows = await ctx.db
    .query("phoneFixes")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .collect();
  return phoneKey(key.answers, data, new Map(rows.map((r) => [`${r.q}|${r.p}`, r.a])));
}

/** A grade's units in book order; the O/L topics by paper part, each part in his sheet's order. */
async function unitsOf(ctx: QueryCtx, grade: number): Promise<Doc<"units">[]> {
  const list = await ctx.db
    .query("units")
    .withIndex("by_grade", (q) => q.eq("grade", grade))
    .collect();
  return list.sort((a, b) => (grade === OL ? a.term - b.term : 0) || a.order - b.order);
}

/**
 * The whole syllabus of his map, with what is open (3 Nov 2026, his ask: "put the whole syllabus"): his grade's, or the
 * O/L syllabus when he is ticked for it (olMapOn). A unit without a workbook is listed with no levels and never open;
 * the "next opens when this one is done" chain passes over it. Then the other syllabus's books he has (`other`).
 * Exam mode on for his grade (17 Nov 2026, lib/sakarath.ts): the same map, each Stage its unit's Sakarath book, every one
 * open; a unit without one is "soon". On the O/L map the switch is OL's (19 Nov 2026), and the map is the O/L book's own:
 * its units in its parts, every one open (none of them lines up with one of the 53 topics). `exam` forces it either way
 * (his trophies count both).
 */
export async function worldsOf(ctx: QueryCtx, student: Doc<"students">, opts: { exam?: boolean } = {}): Promise<World[]> {
  if (typeof student.grade !== "number") return [];
  const ol = olMapOn(student);
  const exam = opts.exam ?? (student.online ? true : await examOn(ctx, ol ? OL : student.grade));
  // O/L books are for Grade 10 and 11 students only (students.checkOl): no one else has an O/L side.
  const olUnits = student.grade === 10 || student.grade === 11 ? await unitsOf(ctx, OL) : [];
  const gradeUnits = await unitsOf(ctx, student.grade);
  const rows = await ctx.db
    .query("progress")
    .withIndex("by_student", (q) => q.eq("studentId", student._id))
    .collect();
  // His workbooks given (the newest hand-out of each).
  const given = new Map<string, number>();
  for (const h of await ctx.db
    .query("handouts")
    .withIndex("by_student", (q) => q.eq("studentId", student._id))
    .collect()) {
    if (h.stage === "master") given.set(h.unitId, Math.max(given.get(h.unitId) ?? 0, h.at));
  }
  const workbook = async (unit: Doc<"units">) => {
    const book = await ctx.db
      .query("books")
      .withIndex("by_unit_stage", (q) => q.eq("unitId", unit._id).eq("stage", "master"))
      .first();
    return book && book.data.kind === "master" ? { row: book, data: book.data } : null;
  };
  const stage = async (unit: Doc<"units">, book: { row: Doc<"books">; data: MasterData }, open: boolean): Promise<World> => {
    const p = rows.find((r) => r.unitId === unit._id && r.stage === "master");
    const m = p?.m ?? EMPTY_MASTER;
    const at = given.get(unit._id);
    let levels = levelStates(m, book.data);
    let allDone = allHandedIn(m, book.data);
    let phone = (book.row.keyCount ?? 0) > 0;
    // A topic tute: its ladder's sections come first on the road, numbered on from 1 (4 Nov 2026, his ask).
    const lad = await ladderOf(ctx, unit._id, book.row);
    if (lad) {
      const fp = rows.find((r) => r.unitId === unit._id && r.stage === "fighter");
      let playing = false;
      const first: WorldLevel[] = lad.secs.map((sec, i) => {
        const max = sec.teach.concat(sec.solo).reduce((a, q) => a + (lad.keys.get(q)?.max ?? 1), 0);
        const home = fp?.lh?.[sec.id];
        const done = secDone(sec, fp);
        const st: LevelState = done ? "done" : playing ? "later" : "play";
        if (!done) playing = true;
        return { n: -(i + 1), d: i + 1, max: home?.max ?? max, s: st, lb: sec.badge || sec.id, lt: sec.tamil, ...(home ? { got: home.got } : {}) };
      });
      // The past papers wait for the ladder, unless he already started them (in class, or before this).
      if (playing && !started(m)) levels = levels.map((l) => (l.s === "play" ? { ...l, s: "later" as const } : l));
      levels = [...first, ...levels.map((l) => ({ ...l, d: l.n + first.length }))];
      allDone = allDone && !playing;
      phone = phone || lad.keys.size > 0;
    }
    // The unit gate: a finished book below PASS_PCT with questions still to explain (the keys only then: the redo count).
    const gate = allDone && !gatePasses(m, book.data) ? gateOf(m, book.data, await keysFor(ctx, unit._id, book.data)) : null;
    return {
      unitId: unit._id,
      no: unit.grade === OL ? olNumber(unit, olUnits) : unitNumber(unit.code),
      ta: unit.ta,
      en: unit.en,
      term: unit.term,
      book: true,
      open: open || !!student.openAll || student.unitId === unit._id || at !== undefined || started(m),
      phone,
      now: student.unitId === unit._id,
      q: (book.row.qCount ?? 0) > 0,
      levels,
      allDone,
      ...(gate ? { gate } : {}),
      ...(at !== undefined ? { given: at } : {}),
    };
  };

  const out: World[] = [];
  // The O/L Prediction Paper 2026 (29 Nov 2026): the first World of the student whose family bought it (his booking's
  // own student: never a younger brother or a gifted cousin), when its book is in the app. Its unit is never a Stage
  // anywhere else (its key is the settings', lib/predPaper.ts).
  const pred = await predInfo(ctx);
  const predUnit = await ctx.db
    .query("units")
    .withIndex("by_key", (q) => q.eq("key", pred.key))
    .first();
  const predBook = predUnit ? await workbook(predUnit) : null;
  if (predUnit && predBook) {
    // Whose it is: the online family who bought it (his booking's own student, never a younger brother or a gifted
    // cousin), and — free — every student of the hall in the grade the paper is written for (29 Nov 2026, his answer
    // "hall students too, free": they already pay the class fee, and the paper is why they came). The paper's own unit
    // grade says which grade that is (OLS-… = the O/L paper: Grades 10 and 11), so next year's Grade 8 paper needs no
    // change here.
    const mine = student.online ? (student.bk ? (await ctx.db.get(student.bk))?.sid === student._id : false) : skbFits(realGrade(predUnit.grade), student.grade);
    // Its names without the Sakarath book's mark: the link saves the paper as a Sakarath unit of its own, and the
    // phone's World already says what it is.
    const name = plainNames(predUnit);
    if (mine) out.push({ ...(await stage(predUnit, predBook, true)), no: 1, ta: name.ta || PRED_TITLE.ta, en: name.en || PRED_TITLE.en, term: 0, now: false, pp: true });
  }
  // The chain: a Stage opens when the one before it is done. The O/L map opens its first topic in the app by itself
  // (his answer, 4 Nov 2026: "one by one"): the class may not have put him on any O/L book yet.
  let prevDone = ol;
  if (ol && exam) {
    // The O/L Sakarath book's own map (19 Nov 2026): each of its units a Stage of its part, open, in the book's order.
    for (const sk of await unitsOf(ctx, skGrade(OL))) {
      if (sk.key === pred.key) continue;
      const skBook = await workbook(sk);
      if (!skBook) continue;
      const name = plainNames(sk);
      out.push({ ...(await stage(sk, skBook, true)), no: unitNumber(sk.code), ta: name.ta, en: `${SK_TITLE} · ${name.en}`, term: sk.term, now: false, sk: true });
    }
  }
  const sks = exam && !ol ? await skUnitsOf(ctx, student.grade) : null;
  for (const unit of ol && exam ? [] : ol ? olUnits : gradeUnits) {
    if (unit.key === pred.key) continue;
    if (sks) {
      // Exam mode: its Sakarath book, open; its own number, name and term (the syllabus map stays as it is).
      const sk = sks.get(unit.key);
      const skBook = sk ? await workbook(sk) : null;
      if (sk && skBook) {
        const w = await stage(sk, skBook, true);
        out.push({ ...w, no: unitNumber(unit.code), ta: unit.ta, en: `${SK_TITLE} · ${unit.en}`, term: unit.term, now: student.unitId === unit._id, sk: true });
        continue;
      }
    }
    const book = sks ? null : await workbook(unit);
    if (!book) {
      out.push({
        unitId: unit._id,
        no: unit.grade === OL ? olNumber(unit, olUnits) : unitNumber(unit.code),
        ta: unit.ta,
        en: unit.en,
        term: unit.term,
        book: false,
        open: false,
        phone: false,
        now: student.unitId === unit._id,
        q: false,
        levels: [],
        allDone: false,
      });
      continue;
    }
    const w = await stage(unit, book, prevDone);
    out.push(w);
    prevDone = w.allDone && !w.gate;
  }
  // The other syllabus: only what he has there (his book now, a book given, levels done), always open.
  for (const unit of ol ? gradeUnits : olUnits) {
    if (unit.key === pred.key) continue;
    const has = student.unitId === unit._id || given.has(unit._id) || rows.some((r) => r.unitId === unit._id && r.stage === "master" && r.m && started(r.m));
    if (!has) continue;
    const book = await workbook(unit);
    if (book) out.push({ ...(await stage(unit, book, true)), other: true });
  }
  return student.online && student.trial ? trialLocks(out) : out;
}

/**
 * A trial online student (29 Nov 2026, the founder's plan: "the product before purchase, with locks"): his family hasn't
 * paid yet. Open: the first Stage of his map (the O/L Sakarath book's first unit, all its levels) and Level 1 of the
 * prediction paper (its free questions); everything else shows its lock, and the server refuses it (`pay`).
 */
export function trialLocks(worlds: World[]): World[] {
  const first = worlds.find((w) => !w.pp && w.book);
  return worlds.map((w) => {
    if (w.pp) return { ...w, levels: w.levels.map((l, i) => (i === 0 ? l : { ...l, s: l.s === "play" ? ("later" as const) : l.s, pay: true as const })) };
    if (w === first || !w.book) return w;
    return { ...w, open: false, pay: true as const, levels: w.levels.map((l) => ({ ...l, s: l.s === "play" ? ("later" as const) : l.s })) };
  });
}

/**
 * The Stages his trophies count (17 Nov 2026): his map's; in exam mode the Sakarath books' and his map's without it, so
 * a trophy won on the past papers never goes while exam mode is on.
 */
export async function trophyWorlds(ctx: QueryCtx, student: Doc<"students">, shown?: World[]): Promise<World[]> {
  const now = shown ?? (await worldsOf(ctx, student));
  if (!now.some((w) => w.sk)) return now;
  return [...now.filter((w) => w.sk), ...(await worldsOf(ctx, student, { exam: false }))];
}

/** His workbook rows (every unit). */
export async function masterRows(ctx: QueryCtx, studentId: Id<"students">): Promise<Doc<"progress">[]> {
  const rows = await ctx.db
    .query("progress")
    .withIndex("by_student", (q) => q.eq("studentId", studentId))
    .collect();
  return rows.filter((r) => r.stage === "master" && r.m);
}

/**
 * His rows that make XP, days in a row and levels: his workbooks, and his theory books (a tute's ladder done at home,
 * `lh`; since 7 Nov 2026 the questions the class marked too).
 */
export async function xpRows(ctx: QueryCtx, studentId: Id<"students">): Promise<Doc<"progress">[]> {
  const rows = await ctx.db
    .query("progress")
    .withIndex("by_student", (q) => q.eq("studentId", studentId))
    .collect();
  return rows.filter(xpRow);
}

/** A row that makes XP (xpRows). */
export const xpRow = (r: Doc<"progress">) => (r.stage === "master" && !!r.m) || r.stage === "fighter";

/**
 * A theory book's questions he did in class (7 Nov 2026, his voice note: "if they did the question from the classroom
 * or from the home, whatever, they are progressing"): each circle the class marked, with its state and when. Not the
 * ones a ladder check at home wrote (those count in `lh`: its moment, or a question of a section checked at home).
 */
export function classCircles(r: Doc<"progress">): { s: string; t: number }[] {
  if (r.stage !== "fighter") return [];
  const homeT = new Set<number>();
  const homeQ = new Set<number>();
  for (const x of Object.values(r.lh ?? {})) {
    homeT.add(x.t);
    for (const q of x.q ?? []) homeQ.add(q);
  }
  const out: { s: string; t: number }[] = [];
  for (const [q, mk] of Object.entries(r.marks ?? {})) if (!homeT.has(mk.t) && !homeQ.has(Number(q))) out.push(mk);
  return out;
}

/**
 * Every XP he won, and when: a level's marks when he finished it (handed in or marked at home; marked in class or at
 * home; with the marks it has now: the corrector's check can change them), and the marks he won back when a wrong
 * question came back (4 Nov 2026: counted the day he won them back, never more than he had lost). A theory book's
 * question the class marked right: 1 XP the moment it was marked (7 Nov 2026; at home a ladder section counts its parts).
 * Being taught or explained is never XP: XP = marks, so nobody wins XP by getting things wrong.
 * `pay` (10 Nov 2026, the Shop's coins: convex/lib/coins.ts): the XP that pays coins, the same without a workbook Level he
 * checked at home that no teacher has checked in class yet.
 */
export function xpItems(rows: Doc<"progress">[], pay = false): { t: number; xp: number }[] {
  const out: { t: number; xp: number }[] = [];
  for (const r of rows) {
    for (const lv of Object.values(r.m?.lv ?? {})) if (lv.fixed && !(pay && lv.home && !lv.hc)) out.push({ t: lv.done ?? lv.fixed, xp: lv.got ?? 0 });
    // The book before the skill workbook (23 Nov 2026): his XP from it stays.
    for (const x of r.m?.x0 ?? []) if (!(pay && x.np)) out.push({ t: x.t, xp: x.xp });
    // A tute's ladder section checked at home (4 Nov 2026): its parts right.
    for (const x of Object.values(r.lh ?? {})) out.push({ t: x.t, xp: x.got });
    for (const x of Object.values(r.m?.q ?? {})) {
      if (x.rt === undefined) continue;
      if (x.rh !== undefined) {
        // Half marks on a second try (10 Nov 2026): in the level's marks now, but won the day of the second try.
        out.push({ t: x.rt, xp: x.rh }, { t: x.t, xp: -x.rh });
      } else if ((x.rg ?? 0) > (x.got ?? 0) && x.rt < HALF_FROM) out.push({ t: x.rt, xp: (x.rg ?? 0) - (x.got ?? 0) });
    }
    for (const c of classCircles(r)) if (c.s === "right") out.push({ t: c.t, xp: 1 });
  }
  return out;
}

/**
 * A workbook row's XP and learning days, kept as plain items when its book becomes the skill workbook (23 Nov 2026: the
 * levels and marks go with the old numbers; his XP, days in a row and the race stay). The same items `xpItems` and
 * `levelDays` read from the levels and marks.
 */
export function xpBefore(m: NonNullable<Doc<"progress">["m"]>): { t: number; xp: number; d?: boolean; np?: boolean }[] {
  const out = [...(m.x0 ?? [])];
  for (const lv of Object.values(m.lv)) {
    const t = lv.done ?? lv.fixed;
    if (t === undefined || (!lv.fixed && lv.pre)) continue;
    out.push({ t, xp: lv.fixed ? (lv.got ?? 0) : 0, ...(lv.pre ? {} : { d: true }), ...(lv.fixed && lv.home && !lv.hc ? { np: true } : {}) });
  }
  for (const x of Object.values(m.q)) {
    if (x.rt === undefined) continue;
    if (x.rh !== undefined) out.push({ t: x.rt, xp: x.rh }, { t: x.t, xp: -x.rh });
    else if ((x.rg ?? 0) > (x.got ?? 0) && x.rt < HALF_FROM) out.push({ t: x.rt, xp: (x.rg ?? 0) - (x.got ?? 0) });
  }
  return out;
}

/** XP since a time (levels finished and marks won back since then). */
export function xpSince(rows: Doc<"progress">[], since: number): number {
  return xpItems(rows).reduce((a, i) => (i.t >= since ? a + i.xp : a), 0);
}

/** XP this week (Monday 00:00 in Sri Lanka). */
export function weekXp(rows: Doc<"progress">[], now: number): number {
  return xpSince(rows, slWeekStart(now));
}

/**
 * Every day (Sri Lanka day number) he finished a level: handed in, or marked in class or at home (never "before the
 * app"); and since 7 Nov 2026 a day the class marked his theory-book questions (his own work: right, wrong or a slip).
 */
export function levelDays(rows: Doc<"progress">[]): Set<number> {
  const days = new Set<number>();
  for (const r of rows) {
    for (const x of Object.values(r.lh ?? {})) days.add(slDayNo(x.t));
    for (const lv of Object.values(r.m?.lv ?? {})) {
      const t = lv.done ?? lv.fixed;
      if (t !== undefined && !lv.pre) days.add(slDayNo(t));
    }
    for (const x of r.m?.x0 ?? []) if (x.d) days.add(slDayNo(x.t));
    for (const c of classCircles(r)) if (c.s === "right" || c.s === "wrong" || c.s === "slip") days.add(slDayNo(c.t));
  }
  return days;
}

/**
 * Days in a row with a level finished (handed in, or marked in class or at home), up to today. Before he finishes one
 * today, yesterday's streak still stands (today = false: he can keep it). `kept` (14 Nov 2026, the flame shield:
 * convex/lib/quests.ts `shieldDays`) = days a shield kept: they count as days in the row (never as a Level done).
 */
export function streakOf(rows: Doc<"progress">[], now: number, kept: Iterable<number> = []): { days: number; today: boolean } {
  const days = levelDays(rows);
  for (const d of kept) days.add(d);
  const today = slDayNo(now);
  const has = days.has(today);
  let d = has ? today : today - 1;
  let n = 0;
  while (days.has(d)) {
    n++;
    d--;
  }
  return { days: n, today: has };
}

/** His longest run of days in a row with a level finished, ever. */
export function bestStreak(days: Set<number>): number {
  let best = 0;
  for (const d of days) {
    if (days.has(d - 1)) continue; // not the first day of a run
    let n = 1;
    while (days.has(d + n)) n++;
    best = Math.max(best, n);
  }
  return best;
}

/** This week, Monday to Sunday (Sri Lanka): did he finish a level that day? */
export function weekDays(days: Set<number>, now: number): boolean[] {
  const monday = slDayNo(slWeekStart(now));
  return Array.from({ length: 7 }, (_, i) => days.has(monday + i));
}

/** This week, Monday to Sunday: the XP of the levels he finished each day (the progress page's bars). */
export function weekDayXp(rows: Doc<"progress">[], now: number): number[] {
  const monday = slDayNo(slWeekStart(now));
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const i of xpItems(rows)) {
    const d = slDayNo(i.t) - monday;
    if (d >= 0 && d < 7) out[d] += i.xp;
  }
  return out;
}

/** Levels he finished (handed in, or marked in class or at home; never "before the app") since a time. */
export function levelsSince(rows: Doc<"progress">[], since: number): number {
  let n = 0;
  for (const r of rows) {
    for (const x of Object.values(r.lh ?? {})) if (x.t >= since) n++;
    for (const lv of Object.values(r.m?.lv ?? {})) {
      const t = lv.done ?? lv.fixed;
      if (t !== undefined && !lv.pre && t >= since) n++;
    }
  }
  return n;
}

/** His best week ever: the most XP he made between a Monday and the next. */
export function bestWeekXp(rows: Doc<"progress">[]): number {
  const weeks = new Map<number, number>();
  for (const i of xpItems(rows)) {
    const w = slWeekStart(i.t);
    weeks.set(w, (weeks.get(w) ?? 0) + i.xp);
  }
  return Math.max(0, ...weeks.values());
}

// ---- Trophies (3 Nov 2026, his voice note: "addicted to winning the trophy"): earned once, kept for good ----

/** Every trophy, in the order the phone shows them. The rules are below; the names and pictures are the phone's. */
export const TROPHIES = ["first", "streak3", "streak7", "streak30", "perfect", "perfect5", "world", "xp100", "xp300"] as const;
export type Trophy = (typeof TROPHIES)[number];

/** A level he finished with every mark (marked in class, or at home and not yet checked). */
function perfect(l: WorldLevel): boolean {
  return (l.s === "done" || l.s === "check") && l.max > 0 && l.got === l.max;
}

/**
 * His trophies, from what the teachers see: his first level, 3 / 7 / 30 days in a row (his best run), a level with every
 * mark, five of them, a whole World finished (at least one level of it in the app), 100 and 300 XP in one week.
 */
export function trophiesOf(rows: Doc<"progress">[], worlds: World[], kept: Iterable<number> = []): Trophy[] {
  const days = levelDays(rows);
  // The days a flame shield kept (14 Nov 2026) are in his runs, as on his flame.
  for (const d of kept) days.add(d);
  const best = bestStreak(days);
  const perfects = worlds.reduce((n, w) => n + w.levels.filter(perfect).length, 0);
  const world = worlds.some((w) => w.allDone && w.levels.some((l) => l.s !== "pre"));
  const week = bestWeekXp(rows);
  const has: Record<Trophy, boolean> = {
    first: days.size > 0,
    streak3: best >= 3,
    streak7: best >= 7,
    streak30: best >= 30,
    perfect: perfects >= 1,
    perfect5: perfects >= 5,
    world,
    xp100: week >= 100,
    xp300: week >= 300,
  };
  return TROPHIES.filter((t) => has[t]);
}

// ---- Index numbers and codes (his answer, 1 Nov 2026): he signs in with both, on his phone and his parent's ----

/** The first index number; then 1002, 1003… Never reused, even after a student is removed. */
export const FIRST_INDEX = 1001;
/** Wrong codes in a row before the lock, and how long it lasts (a classmate can't guess 4 digits). */
export const CODE_FAILS = 5;
export const CODE_LOCK_MS = 15 * 60_000;

/** His index number: his own, or the next one (kept for good). */
export async function giveIndex(ctx: MutationCtx, s: Doc<"students">): Promise<number> {
  if (typeof s.index === "number") return s.index;
  const meta = await ctx.db
    .query("meta")
    .withIndex("by_key", (q) => q.eq("key", "nextIndex"))
    .first();
  const n = Math.max(FIRST_INDEX, Number(meta?.value ?? FIRST_INDEX));
  await ctx.db.patch(s._id, { index: n });
  if (meta) await ctx.db.patch(meta._id, { value: n + 1 });
  else await ctx.db.insert("meta", { key: "nextIndex", value: n + 1 });
  return n;
}

/** A code too easy to guess: 1111, 1234, 9876 (the phone makes another). */
export function weakCode(code: string): boolean {
  return /^(\d)\1{3}$/.test(code) || "0123456789".includes(code) || "9876543210".includes(code);
}

export async function codeRow(ctx: QueryCtx, studentId: Id<"students">): Promise<Doc<"familyCodes"> | null> {
  return await ctx.db
    .query("familyCodes")
    .withIndex("by_student", (q) => q.eq("studentId", studentId))
    .first();
}


// ---- His classes (3 Nov 2026, his voice note: the app is also the institute's student app: the class schedule,
// today's class, what he did in class and at home). Built from what the class already records: attendance, calls to a
// teacher, workbook levels. Never his waiting time (that is the centre's job, not his). ----

/** One grade's class hours per weekday, Monday first: minutes after midnight (Sri Lanka), or null = no class. */
export type Hours = ({ from: number; to: number } | null)[];
export const NO_HOURS: Hours = [null, null, null, null, null, null, null];
/** The grades with class hours (OL students are in Grade 10 or 11). */
export const HOUR_GRADES = [6, 7, 8, 9, 10, 11];
/** Each grade its own hours (3 Nov 2026, his words: "different grades have different time schedules"), by "6"…"11". */
export type GradeHours = Record<string, Hours>;

const isHours = (v: unknown): v is Hours => Array.isArray(v) && v.length === 7;

/** A day's number from its Sri Lanka date ("2026-11-03"). */
export function dayNoOf(day: string): number {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
}

/** Monday = 0 … Sunday = 6, for a day number. */
export function weekdayOf(dayNo: number): number {
  return (new Date(dayNo * DAY_MS).getUTCDay() + 6) % 7;
}

/** The weekdays he usually comes (Monday = 0): one he came on in at least 2 of the last 4 weeks. */
export function usualDays(days: string[], now: number): number[] {
  const today = slDayNo(now);
  const weeks = new Map<number, Set<number>>();
  for (const d of new Set(days)) {
    const no = dayNoOf(d);
    if (no > today || no <= today - 28) continue;
    const wd = weekdayOf(no);
    if (!weeks.has(wd)) weeks.set(wd, new Set());
    weeks.get(wd)!.add(Math.floor((today - no) / 7));
  }
  return [...weeks.entries()]
    .filter(([, w]) => w.size >= 2)
    .map(([d]) => d)
    .sort((a, b) => a - b);
}

/** One thing in his day, for the timeline (class and home). */
export type DayItem =
  | { k: "in" | "out"; at: number }
  | { k: "level"; at: number; unitId: Id<"units">; no: number; ta: string; n: number; how: "handed" | "marked" | "home"; got: number | null; max: number }
  | {
      k: "room";
      at: number;
      to: number | null;
      room: "theory" | "evaluation";
      teacher: string | null;
      no: number | null;
      ta: string | null;
      section: string | null;
      /** Questions explained (Evaluation) or taught (Theory) while he was with her. */
      qs: number[];
    };

/** A level's moment in a day: marked at home, marked in class, or handed in (waiting for the corrector). */
export function levelMoment(
  lv: { done?: number; fixed?: number; got?: number; pre?: number; home?: number },
  from: number,
  to: number,
): { at: number; how: "handed" | "marked" | "home"; got: number | null } | null {
  if (lv.pre !== undefined) return null;
  const inDay = (t: number | undefined): t is number => t !== undefined && t >= from && t < to;
  if (inDay(lv.home)) return { at: lv.home, how: "home", got: lv.got ?? null };
  if (inDay(lv.fixed)) return { at: lv.fixed, how: "marked", got: lv.got ?? null };
  if (inDay(lv.done) && lv.fixed === undefined) return { at: lv.done, how: "handed", got: null };
  return null;
}

/**
 * Every grade's class hours (owner: Settings → Class hours; meta "classHours" = { "6": Hours, … }). The first evening
 * they were one list for every grade: such a list still counts for each grade until that grade gets its own.
 */
export async function gradeHoursOf(ctx: QueryCtx): Promise<GradeHours> {
  const row = await ctx.db
    .query("meta")
    .withIndex("by_key", (q) => q.eq("key", "classHours"))
    .first();
  const v = row?.value as unknown;
  const out: GradeHours = {};
  for (const g of HOUR_GRADES) {
    const x = isHours(v) ? v : v && typeof v === "object" ? (v as Record<string, unknown>)[String(g)] : undefined;
    out[String(g)] = isHours(x) ? x : NO_HOURS;
  }
  return out;
}

/** His grade's class hours; none set = no class shown. */
export async function hoursOf(ctx: QueryCtx, grade: number | null | undefined): Promise<Hours> {
  if (typeof grade !== "number") return NO_HOURS;
  return (await gradeHoursOf(ctx))[String(grade)] ?? NO_HOURS;
}
