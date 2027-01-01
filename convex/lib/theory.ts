// A unit's theory sheets and interview cards, kept as words (31 Dec 2026, the founder: "in the sheets tab, you have to put the
// theory sheet. Same like I want downloadable or print feature that whatever I change I can download or edit", and "add another
// tab ... interview, and inside that put this teacher card"). Settings → Books → T → Sheets and Interview; written by a chat, sent
// through the Claude link, changed by him on the page; every PDF is made from what is here now (src/theoryPrint.ts).
//
// - One sheet a skill of Teach (lib/teachStages.ts: the same skills, the same Types, in the same order). A student learns from it
//   **alone** in Hall 1. His second note the same evening made its form: "sometimes you explaining in a very short way ... so many
//   boxes left and right and bottom and top, so student will confuse which one I want to read first". So a sheet is **one road**: stops
//   numbered 1, 2, 3 … one under the other, one small thing each, never two side by side; the only boxes on it are the ones his
//   pencil fills.
// - A stop is something to look at (`see`), something to do (`do`: every box is written with its answer in it, "$[7]$"; the paper prints
//   it empty and the answer goes into the strip he folds back), or the mistake everybody makes (`no`).
// - Then the guided questions (he checks them himself in the fold), and two signs: 1 the interview teacher's for the theory, 2 the
//   Hall 1 teacher's for the guided questions (his answer of 1 Jan 2027: who signs stands beside each number).
// - The interview card of the skill: the "why" the sheet has told him to practise, a good answer, a wrong one, three new questions.
// - `off: true` = he took that piece out on the page: it stays here, no paper prints it.
// The words are lib/stageText.ts's signs, and beside them: a box may hold its answer, also one for words ("[பத்தின்] வலு").
// Pure: the server, the page, the print and the chat's tools read the same rules.

import { textProblem, textWords } from "./stageText";
import { unsafeHtml } from "./questions";
import { sameAsk } from "./teachStages";

/** One thing inside a stop. p = words · big = one line, large, in the middle · key = the rule to keep · steps = a worked example,
 *  line by line: what is written, and beside it why · chain = a repeated number with its copies counted · cols = each piece, an
 *  arrow down, what becomes of it · fig = a drawing (SVG). */
export type SheetBlock =
  | { k: "p" | "big" | "key"; t: string }
  | { k: "steps"; s: { m: string; w?: string }[] }
  | { k: "chain"; c: string[]; op?: string; to?: string }
  | { k: "cols"; c: { a: string; b: string; w?: string }[]; op?: string }
  | { k: "fig"; svg: string };

export type SheetStop =
  | { k: "see"; b: SheetBlock[]; off?: true }
  | { k: "do"; q: string[]; off?: true }
  | { k: "no"; bad: string; why: string; off?: true };

export type SheetType = {
  /** Its name as he would say it in class. */
  say: string;
  /** The exam's own words for it. */
  asked?: string;
  stops: SheetStop[];
};

export type GuidedAsk = { type: number; q: string; a: string; /** Room to write, mm. */ mm?: number; fig?: string; off?: true };
export type CardAsk = { type: number; q: string; a: string };

export type TheorySkill = {
  /** The sheet's title, as he would say it. */
  say: string;
  /** Minutes for the theory. */
  min: number;
  hook: SheetBlock[];
  types: SheetType[];
  /** The owl's homework: the student is the teacher. `fix` = the right one, beside a wrong one. */
  check: { q: string; ok: boolean; fix?: string }[];
  /** What the interview teacher asks; the sheet's last stop tells him to say it aloud. */
  why: string;
  /** The stop that holds the reason (its number when none is taken out): "don't you know? look at 8 again". */
  whyAt?: number;
  guided: GuidedAsk[];
  card: { good: string; wrong: string; /** The Type to send him back to when the "why" is wrong. */ type?: number; ask: CardAsk[] };
};

export type TheoryPlan = { v: 2; unit: string; version: number; skills: TheorySkill[] };

/** What a sheet follows: Teach's skills, their names and their Types'. */
export type TheoryOf = { ta: string; en: string; types: { ta: string; en: string }[] };

/** A sheet made before its skill changed on Teach: the skill has another name now, or another number of Types. (`types` is not there on a line from before 1 Jan 2027.) */
export const sheetOld = (line: { name: string; types?: number }, of: { ta: string; types: number }): boolean => line.name !== textWords(of.ta) || (line.types !== undefined && line.types !== of.types);

export const THEORY_VERSION_MAX = 99;
/** The most bytes of one skill's sheet (a Tamil letter is three; the Claude link opens about this much in its second). */
export const SHEET_MAX = 90_000;
/** The most stops of one sheet: more is not a sheet a student finishes alone. */
export const STOPS_MOST = 22;
export const ASK_N = 3;
const SVG_MAX = 16_000;

// ---------------------------------------------------------------- boxes with their answers in them

/** Where a word's box stood, once its answer is taken out: a letter no text has. */
export const LINE_MARK = "\uE000";
const closes = (s: string, i: number) => {
  let deep = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "[") deep++;
    else if (s[j] === "]" && --deep === 0) return j;
  }
  return -1;
};

/**
 * A text with its boxes emptied, and what goes into them, in order: maths boxes as maths ("$8$"), a word's box as its word.
 * "$[9]^[2]$ : [பத்தின்] வலு" → "$[ ]^[ ]$ : ‹line› வலு" and ["$9$", "$2$", "பத்தின்"].
 */
export function blanks(text: string): { show: string; answers: string[]; /** Letters of each answer: how wide its box must be. */ size: number[] } {
  const answers: string[] = [];
  const pieces = text.split("$").map((piece, n) => {
    let out = "";
    for (let i = 0; i < piece.length; ) {
      if (piece[i] === "[" && piece[i + 1] === "[" && n % 2) {
        const j = piece.indexOf("]]", i); // a matrix
        out += piece.slice(i, j < 0 ? undefined : j + 2);
        i = j < 0 ? piece.length : j + 2;
        continue;
      }
      const j = piece[i] === "[" ? closes(piece, i) : -1;
      if (j < 0) {
        out += piece[i++];
        continue;
      }
      const inner = piece.slice(i + 1, j).trim();
      // A division ladder and a column sum hold numbers without dollars ("@ladder 2:12 2:[6]"): their boxes are maths too.
      const from = piece.lastIndexOf("\n", i) + 1;
      const maths = n % 2 === 1 || ((n === 0 || from > 0) && /^@(?:ladder|sum)\b/.test(piece.slice(from, i)));
      if (inner) answers.push(maths ? `$${inner}$` : inner);
      else answers.push("");
      out += maths ? "[ ]" : LINE_MARK;
      i = j + 1;
    }
    return out;
  });
  return { show: pieces.join("$"), answers, size: answers.map((a) => [...textWords(a)].filter((c) => !/[\s\u0B82\u0BBE-\u0BCD\u0BD7]/.test(c)).length) };
}

/** A number or a sign and its Tamil ending ("5 ஐ", "$x^2$ இன்", "2 ஆல") are one word to a reader: never on two lines. */
const ENDING = /([\d$)\]}\uE000]) (?=(?:ஐ|ஐயும்|ஐயே|ஐத்|ஐச்|ஐப்|ஐக்|இன்|இனை|இனது|இல்|இலும்|ஆல|ஆல்|ஆலயும்|ஆலும்|க்கு|க்கும்|க்குள்ள|க்குத்தான்|ட|ல|லயும்|லேயும்|லயே|ங்கிற|ங்கிறது|ங்கிறதுல|ன்னு|ன்னும்|ன்னா|ன்னே|ன்னாதான்|உம்|ஆம்|ஆவது|ஆ|தான்|வது)(?![\u0B80-\u0BFF]))/g;
export const glued = (text: string) => text.replace(ENDING, "$1\u00A0");

/** The text with its answers in the boxes: for the app's own screens and the checks. */
export const filled = (text: string) => text.replace(/\[([^[\]]*)\]/g, (_, x: string) => (x.trim() ? x.trim() : "□"));

/** A guided question's room to write, mm: its own, or a line's worth under a question with boxes and three under one without. */
export const roomOf = (g: Pick<GuidedAsk, "q" | "mm">) => g.mm ?? (blanks(g.q).answers.length ? 5 : 13);

// ---------------------------------------------------------------- what is wrong with a unit's sheets

const whole = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;

/** What is wrong with a text of a sheet ("" = nothing); its words' boxes are read as words. */
export const sheetTextProblem = (t: unknown, max?: number) => (typeof t === "string" ? textProblem(blanks(t).show.replaceAll(LINE_MARK, "—"), max) : "no words");

function blockProblems(where: string, b: SheetBlock, out: string[]) {
  const words = (at: string, t: unknown, max?: number) => {
    const bad = sheetTextProblem(t, max);
    if (bad) out.push(`${at}: ${bad}.`);
    else if (typeof t === "string" && blanks(t).answers.length && b.k !== "steps" && b.k !== "cols" && b.k !== "p" && b.k !== "big") out.push(`${at}: a box outside "his turn".`);
  };
  const list = (at: string, x: unknown, lo: number, hi: number): x is unknown[] => {
    if (Array.isArray(x) && x.length >= lo && x.length <= hi) return true;
    out.push(`${at}: ${lo} to ${hi} of them.`);
    return false;
  };
  switch (b?.k) {
    case "p":
    case "big":
    case "key":
      return words(where, b.t);
    case "steps":
      if (list(`${where}, its lines`, b.s, 1, 9))
        b.s.forEach((x, i) => {
          words(`${where}, line ${i + 1}`, x?.m);
          if (x?.w !== undefined) words(`${where}, line ${i + 1}'s why`, x.w);
        });
      return;
    case "chain":
      if (list(`${where}, the chain`, b.c, 2, 12)) b.c.forEach((x) => words(where, `$${x}$`));
      if (b.to !== undefined) words(where, `$${b.to}$`);
      return;
    case "cols":
      if (list(`${where}, its pieces`, b.c, 1, 5))
        b.c.forEach((x, i) => {
          words(`${where}, piece ${i + 1}`, x?.a);
          words(`${where}, piece ${i + 1}`, x?.b);
          if (x?.w !== undefined) words(`${where}, piece ${i + 1}`, x.w);
        });
      return;
    case "fig":
      if (typeof b.svg !== "string" || !/^<svg[\s>]/.test(b.svg) || !b.svg.trim().endsWith("</svg>") || b.svg.length > SVG_MAX) out.push(`${where}: one SVG drawing of up to ${SVG_MAX} letters.`);
      else if (unsafeHtml(b.svg)) out.push(`${where}: ${unsafeHtml(b.svg)}.`);
      return;
    default:
      out.push(`${where}: a kind the app doesn't know.`);
  }
}

/**
 * Everything wrong with one skill's sheet and card, in plain words (empty = nothing): refused whole. `of` = the skill on Teach (`no` =
 * its number): every Type taught, tried and among the guided questions, nothing asked twice.
 */
export function sheetProblems(s: TheorySkill, no: number, of: TheoryOf): string[] {
  const out: string[] = [];
  const at = `Skill ${no}`;
  if (!s || typeof s !== "object") return [`${at}: nothing in it.`];
  const bytes = new TextEncoder().encode(JSON.stringify(s)).length;
  if (bytes > SHEET_MAX) return [`${at}: too much in one sheet: ${Math.ceil(bytes / 1000)} KB (${SHEET_MAX / 1000} at most): fewer or simpler drawings.`];
  const words = (where: string, t: unknown, max?: number) => {
    const bad = sheetTextProblem(t, max);
    if (bad) out.push(`${at}, ${where}: ${bad}.`);
  };
  const n = of.types.length;
  words("its title", s.say, 90);
  if (!whole(s.min, 3, 60)) out.push(`${at}: its minutes, 3 to 60.`);
  if (!Array.isArray(s.hook) || !s.hook.length || s.hook.length > 5) out.push(`${at}: its opening, 1 to 5 pieces.`);
  else s.hook.forEach((b, j) => blockProblems(`${at}, opening ${j + 1}`, b, out));
  if (!Array.isArray(s.types) || s.types.length !== n) return [...out, `${at}: ${Array.isArray(s.types) ? s.types.length : 0} Types here, ${n} on Teach.`];
  let stops = 0;
  /** Every question he meets on this sheet or in the interview: none may come twice. */
  const met = new Map<string, string>();
  const once = (where: string, q: unknown) => {
    if (typeof q !== "string") return;
    const k = sameAsk(filled(q));
    const had = met.get(k);
    if (k && had) out.push(`${at}, ${where}: the same question as ${had}.`);
    else met.set(k, where);
  };
  s.types.forEach((t, j) => {
    const here = `Type ${j + 1}`;
    words(`${here}'s name`, t?.say, 90);
    if (t?.asked !== undefined) words(`${here}, the exam's words`, t.asked, 200);
    if (!Array.isArray(t?.stops) || !t.stops.length || t.stops.length > 9) return void out.push(`${at}, ${here}: 1 to 9 stops.`);
    const on = t.stops.filter((x) => !x?.off);
    stops += on.length;
    if (!on.some((x) => x.k === "see")) out.push(`${at}, ${here}: nothing to look at.`);
    if (!on.some((x) => x.k === "do")) out.push(`${at}, ${here}: nothing for his pencil.`);
    t.stops.forEach((x, k) => {
      const w = `${here}, stop ${k + 1}`;
      if (x?.k === "see") {
        if (!Array.isArray(x.b) || !x.b.length || x.b.length > 6) out.push(`${at}, ${w}: 1 to 6 pieces.`);
        else x.b.forEach((b, m) => blockProblems(`${at}, ${w}, piece ${m + 1}`, b, out));
      } else if (x?.k === "do") {
        if (!Array.isArray(x.q) || !x.q.length || x.q.length > 6) return void out.push(`${at}, ${w}: 1 to 6 questions.`);
        x.q.forEach((q, m) => {
          words(`${w}, question ${m + 1}`, q);
          if (typeof q === "string" && !blanks(q).answers.some(Boolean)) out.push(`${at}, ${w}, question ${m + 1}: no box with its answer in it.`);
          once(`${w}, question ${m + 1}`, q);
        });
      } else if (x?.k === "no") {
        words(`${w}, the mistake`, x.bad);
        words(`${w}, why it is wrong`, x.why);
      } else out.push(`${at}, ${w}: a kind the app doesn't know.`);
    });
  });
  if (stops > STOPS_MOST) out.push(`${at}: ${stops} stops, ${STOPS_MOST} at most: a student alone won't finish it.`);
  if (!Array.isArray(s.check) || s.check.length < 2 || s.check.length > 6) out.push(`${at}: the owl's homework, 2 to 6 lines.`);
  else {
    s.check.forEach((c, j) => {
      words(`homework ${j + 1}`, c?.q);
      if (typeof c?.ok !== "boolean") out.push(`${at}, homework ${j + 1}: right or wrong?`);
      if (c?.ok === false) words(`homework ${j + 1}, the right one`, c.fix);
    });
    if (s.check.every((c) => c?.ok) || s.check.every((c) => c?.ok === false)) out.push(`${at}: the owl's homework needs right ones and wrong ones.`);
  }
  words(`the "why"`, s.why);
  if (s.whyAt !== undefined && !whole(s.whyAt, 1, stops)) out.push(`${at}: the "why" points at stop ${String(s.whyAt)}; its stops are 1 to ${stops}.`);
  const type = (where: string, t: unknown) => {
    if (!whole(t, 1, n)) out.push(`${at}, ${where}: its Type is 1 to ${n}, not ${String(t)}.`);
  };
  const asks = (name: string, list: unknown, lo: number, hi: number) => {
    if (!Array.isArray(list) || list.length < lo || list.length > hi) return void out.push(`${at}, ${name}: ${lo === hi ? lo : `${lo} to ${hi}`} questions, not ${Array.isArray(list) ? list.length : 0}.`);
    list.forEach((x: GuidedAsk, j) => {
      const w = `${name}, question ${j + 1}`;
      type(w, x?.type);
      words(w, x?.q);
      words(`${w}'s answer`, x?.a);
      if (x?.mm !== undefined && !whole(x.mm, 0, 120)) out.push(`${at}, ${w}: room to write, 0 to 120 mm.`);
      if (x?.fig !== undefined) blockProblems(`${at}, ${w}`, { k: "fig", svg: x.fig }, out);
      once(w, `${x?.q ?? ""}${x?.fig ?? ""}`);
    });
  };
  asks("guided questions", s.guided, 1, 20);
  if (Array.isArray(s.guided)) for (let t = 1; t <= n; t++) if (!s.guided.some((g) => g?.type === t && !g.off)) out.push(`${at}, guided questions: none of Type ${t}.`);
  const c = s.card;
  if (!c || typeof c !== "object") return [...out, `${at}: its interview card is missing.`];
  words("the card's good answer", c.good);
  words("the card's wrong answer", c.wrong);
  if (c.type !== undefined) type(`the "why"`, c.type);
  asks("card (A, B, C)", c.ask, ASK_N, ASK_N);
  return out;
}

/** Everything wrong with a unit's sheets (`sheetProblems` of each): one a skill of Teach, in the same order. */
export function theoryProblems(plan: TheoryPlan, unit: string, of: readonly TheoryOf[] | null): string[] {
  if (!plan || typeof plan !== "object" || plan.v !== 2 || !Array.isArray(plan.skills)) return ["Not a unit's theory sheets (v 2, its skills)."];
  if (plan.unit !== unit) return [`These are ${String(plan.unit)}'s sheets, not ${unit}'s.`];
  if (!whole(plan.version, 1, THEORY_VERSION_MAX)) return [`Their version: a whole number, 1 to ${THEORY_VERSION_MAX}.`];
  if (!of?.length) return [`${unit} has no skills on Teach yet: its teaching stages come first (the sheets follow them).`];
  if (plan.skills.length !== of.length) return [`${plan.skills.length} sheets here, ${of.length} skills on Teach: one a skill, in the same order.`];
  return plan.skills.flatMap((s, i) => sheetProblems(s, i + 1, of[i]));
}

// ---------------------------------------------------------------- his changes on the page

/** Where a piece of a unit's sheets stands: "3.types.0.stops.2.why" = skill 4, its first Type, third stop, why. */
export type SheetPath = string;
/** One change of his: the words before and after (`off` = taken out or put back). Kept so that a chat never writes over it. */
export type SheetEdit = { at: number; by: string; path: SheetPath; was: string | number | boolean; now: string | number | boolean };

const STEP = /^(?:\d{1,2}|say|asked|hook|types|stops|b|t|s|m|w|c|a|q|bad|why|check|fix|guided|card|good|wrong|ask|min|off|mm)$/;

/** The piece at a path (undefined: there is none). */
export function pieceAt(plan: TheoryPlan, path: SheetPath): unknown {
  let x: unknown = plan.skills;
  for (const step of path.split(".")) {
    if (!STEP.test(step) || x === null || typeof x !== "object") return undefined;
    x = (x as Record<string, unknown>)[step];
  }
  return x;
}

/** The plan with one piece changed: words for words, a number for a number, `off` on or off. Plain words when it can't be. */
export function changeAt(plan: TheoryPlan, path: SheetPath, value: string | number | boolean): TheoryPlan | string {
  const steps = path.split(".");
  if (steps.length < 2 || steps.length > 9 || !steps.every((s) => STEP.test(s))) return "That is not a piece of a sheet.";
  const next = structuredClone(plan);
  let x: unknown = next.skills;
  for (const step of steps.slice(0, -1)) {
    x = x !== null && typeof x === "object" ? (x as Record<string, unknown>)[step] : undefined;
    if (x === null || typeof x !== "object") return "That piece isn't on the sheet any more.";
  }
  const last = steps[steps.length - 1];
  const at = x as Record<string, unknown>;
  if (last === "off") {
    if (!["see", "do", "no"].includes(String(at.k)) && !(steps[1] === "guided" && steps.length === 4)) return "Only a stop or a guided question can be taken out.";
    if (value) at.off = true;
    else delete at.off;
    return next;
  }
  if (last === "mm" && steps[1] === "guided" && steps.length === 4 && typeof value === "number") {
    at.mm = value; // room to write: a question may have none of its own yet
    return next;
  }
  if (at[last] === undefined || typeof at[last] !== typeof value || typeof value === "boolean") return "That piece isn't on the sheet any more.";
  at[last] = value;
  return next;
}
