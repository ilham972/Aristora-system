// The class of two halls on the Correction page (31 Dec 2026, the founder: "if you look at the correction tab, that's also
// sync with this practice sheet. If not, you have to fix that"). A ticked student (`students.sheet`) learns alone from
// sheets of paper. His practice sheets ARE the levels of his unit's question book (the workbook by skill: Level 3 = skill
// 3's practice sheet, a big skill's in strips 3·1, 3·2, the last level Mixed), and the correction teacher in Room 2 marks
// them on the Correction page, with the answers shown there, as any workbook.
// - The board carries one book for him, the question book of the unit he is in (convex/hallMarks.ts `hallOf`, state.ts `hall`),
//   beside the other fields as the printed Sakarath book's `sk`, never as `more`: every other page leaves him alone.
// - No room takes his lost marks: Hall 2's teacher explains them on the sheet itself and signs it.
// - His whole sheet corrected (`sheetMarks`: every strip of it) moves him in the halls too, and what she tells him (`hallSaid`)
//   is made from the same numbers by the same save: the words and his seat can't disagree.
// - A level only his phone marked at home is not a practice sheet corrected: he does the sheet alone, with no help, like an
//   exam. On Correction it is still to be marked (`inClass`, `classOnly`), and its marks of home stay until then.
// Pure: the server, the phones and the tests read the same rules.

import type { Doc, Id } from "../_generated/dataModel";
import { lvLabel, type MasterData, type MasterLevel } from "./book";
import { RED_PCT, type On } from "./halls";
import { homeToCheck, markBefore, type MLevel, type MState } from "./master";
import { skillLabel } from "./skillBook";
import type { SkillTag } from "./skills";
import { OL } from "./syllabus";

type QuestionBook = Doc<"books"> & { data: MasterData };

/** A unit's question book: its workbook once it is the book by skill (a workbook with its old levels is no practice sheet's). */
export const isQuestionBook = (b: Doc<"books"> | null | undefined): b is QuestionBook =>
  !!b && b.stage === "master" && b.data.kind === "master" && !!b.data.skills && !b.sk;

/** A made-up student of the teachers' rehearsal (convex/halls.ts): he is in no number and no history. */
export const rehearsed = (s: Pick<Doc<"students">, "demo" | "sheet">): boolean => !!s.demo && !!s.sheet;

/** A unit a student of this grade may have practice sheets of: his grade's; Grade 10 and 11 the O/L topics too (as on Print). */
export const forHall = (unitGrade: number, grade: number | undefined): boolean => unitGrade === grade || (unitGrade === OL && (grade ?? 0) >= 10);

type OnRoad = { grade: number; term: number; order: number };
/** The syllabus' order, as the Print page has it: term by term, the units outside the terms last, the O/L topics after his own. */
export const byRoad = (a: OnRoad, b: OnRoad): number => {
  const place = (u: OnRoad) => (u.grade === OL ? 1_000_000 : 0) + (u.term || 99) * 1000 + u.order;
  return place(a) - place(b);
};

/** The levels of one practice sheet: the strips of that level's skill (3·1, 3·2; the Mixed sheet's 11·1, 11·2). */
export function sheetOf(book: Pick<MasterData, "levels">, l: Pick<MasterLevel, "n" | "skill">): MasterLevel[] {
  return book.levels.filter((x) => (l.skill ? x.skill === l.skill : x.n === l.n));
}

/** Corrected by a teacher in class (his phone's own marks at home don't count until a teacher looked). */
export const inClass = (lv: MLevel | undefined): boolean => !!lv?.fixed && !homeToCheck(lv);

/** His work in a question book as Correction sees a ticked student: without the levels only his phone marked at home. */
export function classOnly(m: MState, book: Pick<MasterData, "levels">): MState {
  const home = book.levels.filter((l) => homeToCheck(m.lv[String(l.n)]));
  if (!home.length) return m;
  const lv = { ...m.lv };
  const q = { ...m.q };
  for (const l of home) {
    delete lv[String(l.n)];
    for (let n = l.from; n <= l.to; n++) delete q[String(n)];
  }
  return { ...m, lv, q };
}

/** Nothing left to correct on it: corrected in class, or done before the app counted. */
const closed = (m: MState, l: MasterLevel): boolean => inClass(m.lv[String(l.n)]) || (!!m.lv[String(l.n)]?.pre && !m.lv[String(l.n)]!.done);
/** Every practice sheet of the unit corrected in class (or done before the app): the next unit is his. */
export const bookDone = (m: MState, book: Pick<MasterData, "levels">): boolean => book.levels.length > 0 && book.levels.every((l) => closed(m, l));

/** Which of the unit's sheets a level belongs to, as the halls name it: skill 3's practice sheet, or Mixed (null: a book not by skill). */
export function sheetOn(l: Pick<MasterLevel, "skill" | "mix">): { k: On; s: number } | null {
  if (l.mix) return { k: "M", s: 0 };
  const n = Number(/-S(\d+)$/.exec(l.skill ?? "")?.[1]);
  return n > 0 ? { k: "S", s: n } : null;
}

/**
 * His practice sheet as far as it is corrected: `next` = the strip of it still to mark (null: the whole sheet is corrected), his
 * wrong questions on all of it, and percent of its marks. The sheet is one paper of one sitting, so every strip counts, also
 * one marked the day before.
 */
export type SheetMarks = { next: MasterLevel | null; wrong: number[]; pct: number };
export function sheetMarks(m: MState, book: Pick<MasterData, "levels">, l: MasterLevel): SheetMarks {
  const strips = sheetOf(book, l);
  const wrong: number[] = [];
  let got = 0;
  let max = 0;
  for (const x of strips) {
    const lv = m.lv[String(x.n)];
    if (!inClass(lv)) continue;
    got += lv?.got ?? 0;
    max += x.max;
    for (let q = x.from; q <= x.to; q++) if (m.q[String(q)]?.lost) wrong.push(q);
  }
  return { next: strips.find((x) => !closed(m, x)) ?? null, wrong, pct: max ? Math.round((100 * got) / max) : 100 };
}

/** What she tells him once a level is saved, in his class's words; `next` = the strip of the same sheet that opens now. */
export type HallSaid = { good: boolean; red?: true; text: string; next: number | null };
export function hallSaid(m: MState, book: Pick<MasterData, "levels">, l: MasterLevel, r: SheetMarks = sheetMarks(m, book, l)): HallSaid {
  const good = r.wrong.length === 0;
  const lost = `Wrong: ${r.wrong.map((q) => `Q${q}`).join(", ")}.`;
  if (r.next) return { good, text: `${good ? "All right." : lost} Now Level ${lvLabel(r.next)}.`, next: r.next.n };
  if (!good && !l.mix && r.pct <= RED_PCT) return { good, red: true, text: `RED, ${r.pct}%: write RED on his sheet. ${lost} To Hall 2.`, next: null };
  if (!good) return { good, text: `${r.pct}%: Hall 2 explains. ${lost}`, next: null };
  const after = book.levels.find((x) => x.n > l.n && x.skill !== l.skill);
  const then = after ? (after.mix ? "now the Mixed sheet" : "the next theory sheet") : bookDone(m, book) ? "the unit is finished" : "";
  return { good, text: then ? `100%: ${then}.` : "100%.", next: null };
}

/** What his corrected sheet means for him: on he goes, Hall 2 explains, or red (null: not corrected whole yet). */
export function sheetMeans(m: MState, book: Pick<MasterData, "levels">, l: MasterLevel): "good" | "no" | "red" | null {
  const r = sheetMarks(m, book, l);
  if (r.next) return null;
  const said = hallSaid(m, book, l, r);
  return said.red ? "red" : said.good ? "good" : "no";
}

/**
 * A practice sheet is corrected: which sheets before it were done before the app counted (their numbers). Only his first
 * one here says so (he joined the class in the middle of a unit). Later on a sheet passed over is one still to be marked:
 * it opens by itself next time. The strips of the same sheet are never "before".
 */
export function hallBefore(m: MState, book: MasterData, l: MasterLevel, now: number): number[] {
  if (book.levels.some((x) => x.n !== l.n && inClass(m.lv[String(x.n)]))) return [];
  return markBefore(m, book, sheetOf(book, l)[0]?.n ?? l.n, now);
}

/**
 * He is marked in this unit: where he is now (`hall`). The unit he was marked in before stays on the board a while
 * (`hallSee`): another corrector may have it open.
 */
export const hallMoved = (s: Pick<Doc<"students">, "hall">, u: Id<"units">, now: number): Pick<Doc<"students">, "hall" | "hallSee"> => ({
  hall: { u, at: now },
  ...(s.hall && s.hall.u !== u ? { hallSee: { u: s.hall.u, at: now } } : {}),
});

/**
 * Unticked: what he lost on practice sheets since `since` was explained in Hall 2, so no room of the old class finds it
 * waiting. The questions of levels corrected in class only; null = nothing to change.
 */
export function hallExplained(m: MState, book: Pick<MasterData, "levels">, since: number, now: number): MState | null {
  const q = { ...m.q };
  let n = 0;
  for (const l of book.levels) {
    const lv = m.lv[String(l.n)];
    if (!inClass(lv) || (lv?.fixed ?? 0) < since) continue;
    for (let i = l.from; i <= l.to; i++) {
      const r = q[String(i)];
      if (!r?.lost || r.x || r.th) continue;
      q[String(i)] = { ...r, x: now };
      n++;
    }
  }
  return n ? { ...m, q } : null;
}

// ---- Words ----

/** The Types of this skill a question asks (its parts may ask several), in order: what Hall 2 circles on his theory sheet. */
export const typesOfQ = (tags: readonly SkillTag[], q: number, skill: string): number[] => [...new Set(tags.filter((t) => t.q === q && t.s === skill && t.t !== undefined).map((t) => t.t as number))].sort((a, b) => a - b);

/**
 * The Type of a question on his theory sheet, for the teacher in Hall 2 ("look at Type 2"): `all` = the question's, `part` =
 * a part's own, only where the parts differ. In the Mixed level a Type needs its skill: "S2 · Type 4". "" = no Types.
 */
export function typeWords(unitKey: string, tags: readonly SkillTag[], l: Pick<MasterLevel, "skill" | "mix">, q: number): { all: string; part: (p: string) => string } {
  const mine = tags.filter((t) => t.q === q && t.t !== undefined);
  const one = (t: SkillTag) => `${l.mix || t.s !== l.skill ? `${skillLabel(unitKey, t.s)} · ` : ""}Type ${t.t}`;
  const kinds = [...new Set(mine.map(one))];
  if (kinds.length < 2) return { all: kinds[0] ?? "", part: () => "" };
  const own = !l.mix && mine.every((t) => t.s === l.skill);
  return {
    all: own ? `Types ${[...new Set(mine.map((t) => t.t as number))].sort((a, b) => a - b).join(", ")}` : [...new Set(mine.map((t) => skillLabel(unitKey, t.s)))].join(", "),
    part: (p) => {
      const t = mine.find((x) => x.p === p);
      return t ? one(t) : "";
    },
  };
}
