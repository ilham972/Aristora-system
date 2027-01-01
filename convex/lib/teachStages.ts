// The three stages of teaching a skill (22 Dec 2026, the founder's voice note: "each skill have different types of
// questions ... if I missed to teach any type, the students will get the problem ... stage one the theory, the worked
// example ... stage two the guided questions, they have to do by themselves ... stage three they never need to call me,
// because I covered everything"). Settings → Books → T → Teach (src/teachStages.tsx); written by a chat, saved through
// the Claude link, printed as sheets.
// - A unit's plan = its skills in teaching order, separated for teaching. Since 31 Dec 2026 it is **the one list**: the unit's
//   question book is cut from it (lib/planBook.ts: Level n = skill n, inside it the Types in order), after his "question book
//   ... only 4 skill ... in the teach tab you can see 10 skills. That's big problem. Why that's not sync" (until then: its own
//   list, "not need to sync").
// - A skill = its notes and its **types**: every different kind of question the skill is asked in. The test of a type: a
//   student who knows the types before it would still stop at this one and call the teacher.
// - Each type is taught in Stage 1 (worked examples, and the mistake to warn about), tried in Stage 2 (they do it alone,
//   then it is done on the board; nothing is corrected) and practised in Stage 3 (corrected; nobody should need help).
//   A type missing from a stage is refused: that is the whole promise of Stage 3.
// - Stage 3 is balanced (his second note the same day: "we can't distribute the questions equally ... some type of
//   question have appeared once ... you can put government book questions also, just changing the number ... too much
//   questions ... not efficient"): a few of each type to do in class (`d`: past-paper questions, and the government
//   book's own kind with other numbers where the papers have few); the past-paper questions left over are the type's
//   extra ones (`e`). Together every question of the workbook has exactly one place, so none is forgotten.
// - Any unit of any grade (23 Dec 2026, his next ask: "I want to do the same task for other units of other grades"): an
//   example, a question, a step or an answer may carry a drawing (geometry, sets, graphs), and a unit with no past-paper
//   workbook in the app yet is made from the government book alone (its questions with other numbers).
// Pure rules, shared by the server, the page, the print and the chat's tools (the private repo teach-stages: docs/making-changes.md).

import { firstQuestion, isOurs, type MasterData } from "./book";
import { kindProblem, type Ans, type KeyAnswer } from "./key";
import { unsafeHtml } from "./questions";
import { TEACH_NAME_MAX, TYPES_A_SKILL } from "./skills";
import { textProblem, textWords } from "./stageText";

// Drawings are SVG, safe to show (`unsafeHtml`): `fig` with a question or a step, `afig` when the answer is a drawing.
/** One line of a working: what goes on the board, and why (small beside it). */
export type StageStep = { m: string; w?: string; fig?: string };
/** Stage 1: a worked example. */
export type StageExample = { q: string; fig?: string; s: StageStep[]; a: string; afig?: string };
/** Stage 2: one they do alone; `s` = its working for the board, when it is more than the answer. */
export type StageTry = { q: string; fig?: string; a: string; afig?: string; s?: StageStep[] };
/**
 * Stage 3: a question of the unit's workbook by its number; `p` = only these parts of it (the key's labels), `lead` = with
 * the words before its first part, for a later part that leans on them ("read this", "the expression above"); its first
 * part always keeps them.
 */
export type BookItem = { q: number; p?: string[]; lead?: true };
/** Stage 3: a question of our own; `g` = the government book's exercise it follows, with other numbers. */
export type OwnItem = {
  ask: string;
  fig?: string;
  a: string;
  afig?: string;
  s?: StageStep[];
  g?: string;
  /** In the question book (31 Dec 2026, lib/planBook.ts): its marks (else a short question's), the room to write (mm; else
   *  worked out), how the phone takes its answer, and its number there (`n` is written by the cut, never by a chat). */
  m?: number;
  mm?: number;
  k?: Ans;
  n?: number;
};
export type StageItem = BookItem | OwnItem;

export type StageType = {
  ta: string;
  en: string;
  /** Stage 1: its worked examples, and the mistake to warn about. */
  ex: StageExample[];
  no: string;
  /** Stage 2: they try it. */
  t: StageTry[];
  /** Stage 3: to do in class, easy → hard. */
  d: StageItem[];
  /** Stage 3: the past-paper questions left over (a fast student, home, revision). */
  e?: BookItem[];
};

/** A line of the notes: p = words, key = the rule in a box, eg = its example in the middle, fig = a drawing (SVG). */
export type StageNote = { k: "p" | "key" | "eg"; t: string } | { k: "fig"; svg: string };

export type StageSkill = { ta: string; en: string; n: StageNote[]; types: StageType[] };
export type TeachPlan = { v: 1; skills: StageSkill[] };

export const SKILLS_MOST = 20;
export const TYPES_MOST = TYPES_A_SKILL;
/** The fewest questions of a type in class: one can be luck. */
export const DO_LEAST = 2;
/** The most of one type in class (his "minimal time"): more = extra. */
export const DO_MOST = 5;
const NAME_MAX = TEACH_NAME_MAX;
const SVG_MAX = 12_000;
/** One of ours in the question book: the most marks it may carry, and the most room to write (mm). */
export const OWN_MARKS_MAX = 10;
export const OWN_ROOM_MAX = 120;
/** The most bytes a plan may take (a Tamil letter is three; a row of the database holds a million). */
export const PLAN_MAX = 400_000;
/** The most bytes of one skill: the Claude link reads a plan back a skill at a time, and an answer has a second to seal itself. */
export const SKILL_MAX = 110_000;

export const isBook = (x: StageItem): x is BookItem => (x as BookItem).q !== undefined;

/** A division ladder needs this much room (mm). */
export const LADDER_MM = 28;
/** A type worked with a division ladder: its questions need the room, a past paper's too (the book leaves them 8 mm). */
export const divides = (t: StageType) => t.ex.some((x) => x.s.some((s) => s.m.startsWith("@ladder")));

/** How a type is spread over the stages; `papers` = how many past-paper questions ask it. */
export function typeCounts(t: StageType): { ex: number; tries: number; todo: number; extra: number; papers: number } {
  const book = t.d.filter(isBook).length;
  return { ex: t.ex.length, tries: t.t.length, todo: t.d.length, extra: t.e?.length ?? 0, papers: book + (t.e?.length ?? 0) };
}

export function skillCounts(s: StageSkill): ReturnType<typeof typeCounts> {
  const out = { ex: 0, tries: 0, todo: 0, extra: 0, papers: 0 };
  for (const t of s.types) {
    const c = typeCounts(t);
    for (const k of Object.keys(out) as (keyof typeof out)[]) out[k] += c[k];
  }
  return out;
}

/** "Q48 iii", "Q1", "Q52 iii (a), iii (b)" */
export const itemLabel = (b: BookItem) => `Q${b.q}${b.p?.length ? ` ${b.p.join(", ")}` : ""}`;

const partsOf = (key: readonly KeyAnswer[] | null, q: number) => key?.find((k) => k.q === q)?.parts?.map((p) => p.p) ?? [];

/**
 * Every question of the workbook has exactly one place in the plan (a long one, each of its parts): what is missing,
 * twice or not in the book. Asked again whenever the plan is shown: a book saved anew may number its questions otherwise.
 * `data` null = the unit has no workbook: then no question of one may be named. Our own questions in the book need no place:
 * the plan holds their words, and the next cut writes them again from there (lib/planBook.ts).
 */
export function placesProblems(plan: TeachPlan, data: MasterData | null, key: readonly KeyAnswer[] | null): string[] {
  const out: string[] = [];
  const named = plan.skills.some((s) => s.types.some((t) => t.d.some(isBook) || t.e?.length));
  if (!data) return named ? ["The unit has no workbook now."] : [];
  // Made from the government book alone, and its past papers came later: one line, not every question's.
  if (!named) return ["The unit has past papers now, and none of them is in these stages yet."];
  const first = firstQuestion(data);
  const last = data.parts.length ? data.parts[data.parts.length - 1].to : first - 1;
  const at = new Map<string, string>();
  plan.skills.forEach((s, i) =>
    s.types.forEach((t, j) => {
      const here = `skill ${i + 1}, type ${j + 1}`;
      for (const b of [...t.d.filter(isBook), ...(t.e ?? [])]) {
        if (!Number.isInteger(b.q) || b.q < first || b.q > last) {
          out.push(`${here}: the workbook has no question ${b.q}.`);
          continue;
        }
        if (isOurs(data, b.q)) {
          out.push(`${here}: Q${b.q} is one of our own questions, not a past paper's (its words stand in the plan itself).`);
          continue;
        }
        const all = partsOf(key, b.q);
        const mine = b.p ?? (all.length ? all : [""]);
        if (b.p && !b.p.length) out.push(`${here}: Q${b.q} with no part named.`);
        if (b.lead !== undefined && (b.lead !== true || !b.p)) out.push(`${here}: Q${b.q}: "lead" is true, and only beside its parts.`);
        for (const p of mine) {
          if (b.p && !all.includes(p)) {
            out.push(`${here}: Q${b.q} has no part "${p}" (its parts: ${all.join(", ") || "none"}).`);
            continue;
          }
          const k = `${b.q}|${p}`;
          const had = at.get(k);
          if (had) out.push(`Q${b.q}${p ? ` ${p}` : ""} has two places: ${had}, and ${here}.`);
          else at.set(k, here);
        }
      }
    }),
  );
  for (let q = first; q <= last; q++) {
    if (isOurs(data, q)) continue;
    const all = partsOf(key, q);
    const left = (all.length ? all : [""]).filter((p) => !at.has(`${q}|${p}`));
    if (left.length === (all.length || 1)) out.push(`Q${q} is in no type.`);
    else if (left.length) out.push(`Q${q} ${left.join(", ")}: in no type.`);
  }
  return out;
}

/** Two questions that are the same to a student: their letters and signs, nothing else. */
export const sameAsk = (s: string) =>
  textWords(s)
    .toLowerCase()
    .replace(/(\d) (?=\d+\/)/g, "$1&") // 2 3/4 is not 23/4
    .replace(/[^0-9a-zα-ω\u0B80-\u0BFF×÷+−=<>≤≥≠□⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ^/.,:;%°√∛∪∩∈()&]/g, "")
    .replace(/[.,:;]+$/, "");

/** Everything wrong with a plan, in plain words: its shape, its words, a stage a type is missing from, its places. */
export function stagesProblems(plan: TeachPlan, data: MasterData | null, key: readonly KeyAnswer[] | null): string[] {
  const out: string[] = [];
  if (!plan || typeof plan !== "object" || plan.v !== 1 || !Array.isArray(plan.skills)) return ["Not a plan of stages (v 1, its skills)."];
  if (!plan.skills.length || plan.skills.length > SKILLS_MOST) return [`1 to ${SKILLS_MOST} skills.`];
  const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length;
  if (bytes(plan) > PLAN_MAX) return [`Too much in one plan: ${Math.ceil(bytes(plan) / 1000)} KB (${PLAN_MAX / 1000} at most): fewer or simpler drawings.`];
  plan.skills.forEach((s, i) => bytes(s) > SKILL_MAX && out.push(`Skill ${i + 1}: ${Math.ceil(bytes(s) / 1000)} KB (${SKILL_MAX / 1000} at most): fewer or simpler drawings.`));
  const words = (where: string, s: unknown, max?: number) => {
    const bad = textProblem(s, max);
    if (bad) out.push(`${where}: ${bad}.`);
  };
  const drawing = (where: string, svg: unknown) => {
    if (typeof svg !== "string" || !/^<svg[\s>]/.test(svg) || !svg.trim().endsWith("</svg>") || svg.length > SVG_MAX) out.push(`${where}: one SVG drawing of up to ${SVG_MAX} letters.`);
    else if (unsafeHtml(svg)) out.push(`${where}: ${unsafeHtml(svg)}.`);
  };
  const steps = (where: string, s: unknown) => {
    if (!Array.isArray(s) || !s.length || s.length > 12) return void out.push(`${where}: 1 to 12 steps.`);
    s.forEach((x: StageStep, i) => {
      words(`${where}, step ${i + 1}`, x?.m);
      if (x?.w !== undefined) words(`${where}, step ${i + 1}'s why`, x.w);
      if (x?.fig !== undefined) drawing(`${where}, step ${i + 1}'s drawing`, x.fig);
    });
  };
  const names = new Map<string, number>();
  const asked = new Map<string, string>();
  /** A question's words and drawing, and its answer's: the same words with another drawing is another question. */
  const ask = (where: string, q: unknown, x: { fig?: unknown; afig?: unknown } | undefined) => {
    words(where, q);
    if (x?.fig !== undefined) drawing(`${where}'s drawing`, x.fig);
    if (x?.afig !== undefined) drawing(`${where}'s answer's drawing`, x.afig);
    if (typeof q !== "string") return;
    const k = `${sameAsk(q)}${typeof x?.fig === "string" ? x.fig : ""}`;
    const had = asked.get(k);
    if (had) out.push(`${where}: the same question as ${had}.`);
    else asked.set(k, where);
  };
  plan.skills.forEach((s, i) => {
    const at = `Skill ${i + 1}`;
    if (!s || typeof s !== "object") return void out.push(`${at}: nothing in it.`);
    words(`${at}'s Tamil name`, s.ta, NAME_MAX);
    words(`${at}'s English name`, s.en, NAME_MAX);
    const had = names.get(s.ta);
    if (had) out.push(`${at} has the same name as skill ${had}.`);
    names.set(s.ta, i + 1);
    if (!Array.isArray(s.n) || !s.n.length || s.n.length > 14) out.push(`${at}: its notes, 1 to 14 lines.`);
    else
      s.n.forEach((n, j) => {
        const where = `${at}, note ${j + 1}`;
        if (n?.k === "fig") drawing(where, n.svg);
        else if (n?.k === "p" || n?.k === "key" || n?.k === "eg") words(where, n.t);
        else out.push(`${where}: a kind the app doesn't know.`);
      });
    if (!Array.isArray(s.types) || !s.types.length || s.types.length > TYPES_MOST) return void out.push(`${at}: 1 to ${TYPES_MOST} types.`);
    s.types.forEach((t, j) => {
      const here = `${at}, type ${j + 1}`;
      words(`${here}'s Tamil name`, t?.ta, NAME_MAX);
      words(`${here}'s English name`, t?.en, NAME_MAX);
      // The promise of Stage 3: every type taught, tried, then practised.
      if (!Array.isArray(t?.ex) || !t.ex.length || t.ex.length > 4) out.push(`${here}: Stage 1 needs 1 to 4 worked examples of it.`);
      else
        t.ex.forEach((x, k) => {
          const where = `${here}, worked example ${k + 1}`;
          ask(where, x?.q, x);
          steps(where, x?.s);
          words(`${where}'s answer`, x?.a);
        });
      words(`${here}'s warning`, t?.no);
      if (!Array.isArray(t?.t) || !t.t.length || t.t.length > 4) out.push(`${here}: Stage 2 needs 1 to 4 questions of it.`);
      else
        t.t.forEach((x, k) => {
          const where = `${here}, Stage 2 question ${k + 1}`;
          ask(where, x?.q, x);
          words(`${where}'s answer`, x?.a);
          if (x?.s !== undefined) steps(where, x.s);
        });
      if (!Array.isArray(t?.d) || t.d.length < DO_LEAST || t.d.length > DO_MOST) out.push(`${here}: Stage 3 needs ${DO_LEAST} to ${DO_MOST} questions of it in class (more go to its extra ones).`);
      if (Array.isArray(t?.d))
        t.d.forEach((x, k) => {
          if (isBook(x)) return;
          const where = `${here}, Stage 3 question ${k + 1}`;
          ask(where, x?.ask, x);
          words(`${where}'s answer`, x?.a);
          if (x?.s !== undefined) steps(where, x.s);
          if (x?.g !== undefined && (typeof x.g !== "string" || !x.g.trim() || x.g.length > 40)) out.push(`${where}: the government book's exercise in a few letters.`);
          // In the question book (31 Dec 2026): its marks, its room to write, how the phone takes its answer.
          if (x?.m !== undefined && (!Number.isInteger(x.m) || x.m < 1 || x.m > OWN_MARKS_MAX)) out.push(`${where}: its marks are 1 to ${OWN_MARKS_MAX}.`);
          if (x?.mm !== undefined && (typeof x.mm !== "number" || !(x.mm >= 0 && x.mm <= OWN_ROOM_MAX))) out.push(`${where}: its room to write is 0 to ${OWN_ROOM_MAX} mm.`);
          if (x?.k !== undefined && kindProblem(x.k)) out.push(`${where}: ${kindProblem(x.k)}.`);
        });
      if (t?.e !== undefined && (!Array.isArray(t.e) || t.e.some((x) => !isBook(x)))) out.push(`${here}: its extra ones are the workbook's questions.`);
    });
  });
  if (!out.length) out.push(...placesProblems(plan, data, key));
  return out;
}
