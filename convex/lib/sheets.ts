// The sheets of the class of two halls (31 Dec 2026, the founder: "SOP is right, but now we have to build a system in the
// app"). Every student learns alone from sheets of paper, each at his own speed: for each skill of a unit a theory sheet
// (T) and a practice sheet (P), and for the unit a skill check (C) before it and a unit test (U) after it. Nothing is
// printed at the centre: the app says what to print, the printing shop prints one file (src/printPage.tsx).
// - A unit's sheets come from a chat through the Claude link (convex/link.ts "sheets"): `sheets.json` (every question,
//   answer and "why", for the pages of the halls later) and one PDF a sheet, with the teachers' three papers: the
//   evaluation card (E), the key for Hall 2 (KH), the key for Room 2 (KR). A version counts only once every file is in.
// - Its skills are the T page's (convex/lib/teachStages.ts), in that order, with as many Types each: `sheetsProblems`.
// - A sheet's name is printed on it: "7·05·3 T1" = Grade 7, Unit 5, skill 3, theory sheet, version 1.
// - What to print (`printList`, his SOP; run on 15 students for 24 classes in the computer first): for every student who
//   may come, his usual number of sheets in a class + 2, counted from the next sheet he gets, less what the racks hold.
// Pure: the server, the phones, the tests and the chat's tool (scripts/sheets.ts) read the same rules.

import { textProblem, textWords } from "./stageText";
import { gradeName, OL } from "./syllabus";
import { sameAsk } from "./teachStages";

/** Every paper of a unit: the students' (T, P a skill; C, U a unit), then the teachers' three. */
export const SHEET_KINDS = ["T", "P", "C", "U", "E", "KH", "KR"] as const;
export type SheetKind = (typeof SHEET_KINDS)[number];
/** The students' sheets: only these are printed for a class and counted in a rack. */
export type ClassKind = "T" | "P" | "C" | "U";
/** The next sheet he gets; N = he had the unit test too: the next unit. */
export type StepKind = ClassKind | "N";

export const KIND_NAMES: Record<SheetKind, string> = {
  T: "Theory sheet",
  P: "Practice sheet",
  C: "Skill check",
  U: "Unit test",
  E: "Evaluation card",
  KH: "Key for Hall 2",
  KR: "Key for Room 2",
};
/** Pages of each file (both sides of its papers); null = any even number (a card or a key grows with its unit). */
export const KIND_PAGES: Record<SheetKind, number | null> = { T: 4, P: 2, C: 2, U: 2, E: null, KH: null, KR: null };

/** One paper of a unit: `s` = its skill (1, 2 …) for a T or a P, 0 for a paper of the whole unit. */
export type SheetRef = { k: SheetKind; s: number };

export const isSheetKind = (k: unknown): k is SheetKind => typeof k === "string" && (SHEET_KINDS as readonly string[]).includes(k);
export const isClassKind = (k: unknown): k is ClassKind => k === "T" || k === "P" || k === "C" || k === "U";
/** A theory or a practice sheet: one a skill. */
export const bySkill = (k: string) => k === "T" || k === "P";
/** Papers (both sides) of so many pages. */
export const papersIn = (pages: number) => Math.ceil(Math.max(0, pages) / 2);
/** Papers of one copy of a student's sheet. */
export const papersOf = (k: ClassKind) => papersIn(KIND_PAGES[k] ?? 2);

/** Every file a unit of n skills comes with: T1 P1 T2 P2 …, then C U E KH KR. */
export function sheetsOf(n: number): SheetRef[] {
  const out: SheetRef[] = [];
  for (let s = 1; s <= n; s++) out.push({ k: "T", s }, { k: "P", s });
  for (const k of SHEET_KINDS) if (!bySkill(k)) out.push({ k, s: 0 });
  return out;
}

/** His road through a unit of n skills: the skill check, T1 P1 T2 P2 …, the unit test. */
export function roadOf(n: number): { k: ClassKind; s: number }[] {
  const out: { k: ClassKind; s: number }[] = [{ k: "C", s: 0 }];
  for (let s = 1; s <= n; s++) out.push({ k: "T", s }, { k: "P", s });
  out.push({ k: "U", s: 0 });
  return out;
}

/** Is this one of a unit of n skills' papers? */
export const refOk = (r: { k: string; s: number }, n: number) => isSheetKind(r.k) && Number.isInteger(r.s) && (bySkill(r.k) ? r.s >= 1 && r.s <= n : r.s === 0);

const unitNo = (code: string) => (code.replace(/\D/g, "") || code).padStart(2, "0");
/** "7·05·3 T1", "7·05 C1": the name printed on the sheet. */
export function sheetName(unit: { grade: number; code: string }, r: { k: string; s: number }, v: number): string {
  return `${gradeName(unit.grade)}·${unitNo(unit.code)}${bySkill(r.k) ? `·${r.s}` : ""} ${r.k}${v}`;
}
/**
 * Which sheet a file is, from its name (null: none of this unit's): "7-05-3 T1.pdf", as the sheets' tool writes the printed
 * name, or the app's own "G7_U05_3_T1.pdf".
 */
export function refOfFile(name: string, unit: { grade: number; code: string }): { k: SheetKind; s: number; v: number } | null {
  const m = /^G?(\d+|OL)[\s_.·-]+U?(\d+)(?:[\s_.·-]+(\d+))?[\s_.·-]+(KH|KR|[TPCUE])(\d+)\.pdf$/i.exec(name.trim());
  if (!m || m[1].toUpperCase() !== gradeName(unit.grade).toUpperCase() || Number(m[2]) !== Number(unitNo(unit.code))) return null;
  const k = m[4].toUpperCase() as SheetKind;
  const s = m[3] ? Number(m[3]) : 0;
  return bySkill(k) === s > 0 ? { k, s, v: Number(m[5]) } : null;
}
/** A file's name on a phone: "G7_U05_3_T1.pdf". */
export function sheetFile(unit: { grade: number; code: string }, r: { k: string; s: number }, v: number): string {
  return `G${gradeName(unit.grade)}_${unit.code}${bySkill(r.k) ? `_${r.s}` : ""}_${r.k}${v}.pdf`;
}
export const sheetKey = (u: string, r: { k: string; s: number }) => `${u}:${r.k}:${r.s}`;

// ---------------------------------------------------------------- sheets.json

export type SheetAsk = { type: number; q: string; a: string };
export type SheetSkill = {
  ta: string;
  en: string;
  /** Its Types' names, as many as the T page's. */
  types: string[];
  /** The guided questions' answers, in the sheet's order (the questions are on the theory sheet). */
  guided: { type: number; a: string; q?: string }[];
  /** The practice sheet: 5 on the front, every Type at least once; on the back 5 in pairs with them: the same Type at the
   *  same place, other numbers (front 3 wrong = back 3). */
  front: SheetAsk[];
  back: SheetAsk[];
  /** Room 1: its "why", a good answer and a wrong one, three new questions A, B, C. */
  card: { why: string; good: string; wrong: string; type?: number; ask: SheetAsk[] };
};
export type SheetsPlan = {
  v: 1;
  unit: string;
  version: number;
  skills: SheetSkill[];
  /** One question a skill. */
  check: { skill: number; q: string; a: string }[];
  /** Ten mixed questions; no Type is named on the paper. */
  test: { skill: number; type: number; q: string; a: string }[];
};

export const FRONT_N = 5;
export const ASK_N = 3;
export const TEST_N = 10;
export const VERSION_MAX = 99;
/** The most bytes of a unit's sheets.json (a Tamil letter is three; a row of the database holds a million). */
export const SHEETS_PLAN_MAX = 400_000;

const whole = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;
const plain = (t: string) => textWords(t).toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Everything wrong with a unit's sheets.json, in plain words (empty = nothing): refused whole. `stages` = the unit's
 * skills on the T page (their Tamil names and how many Types each): the sheets follow them, one for one.
 */
export function sheetsProblems(plan: SheetsPlan, unit: string, stages: readonly { ta: string; types: number }[] | null): string[] {
  const out: string[] = [];
  if (!plan || typeof plan !== "object" || plan.v !== 1 || !Array.isArray(plan.skills)) return ["Not a sheets.json (v 1, its skills)."];
  if (plan.unit !== unit) return [`This is ${String(plan.unit)}'s sheets.json, not ${unit}'s.`];
  if (!whole(plan.version, 1, VERSION_MAX)) return [`Its version: a whole number, 1 to ${VERSION_MAX}.`];
  if (!stages?.length) return [`${unit} has no skills on the T page yet: its teaching stages come first (the sheets follow them).`];
  if (plan.skills.length !== stages.length) return [`${plan.skills.length} skills here, ${stages.length} on the T page: the same skills, in the same order.`];
  const bytes = new TextEncoder().encode(JSON.stringify(plan)).length;
  if (bytes > SHEETS_PLAN_MAX) return [`Too much in one sheets.json: ${Math.ceil(bytes / 1000)} KB (${SHEETS_PLAN_MAX / 1000} at most).`];
  const words = (where: string, t: unknown, max?: number) => {
    const bad = textProblem(t, max);
    if (bad) out.push(`${where}: ${bad}.`);
  };
  plan.skills.forEach((s, i) => {
    const at = `Skill ${i + 1}`;
    if (!s || typeof s !== "object") return void out.push(`${at}: nothing in it.`);
    words(`${at}'s Tamil name`, s.ta, 120);
    words(`${at}'s English name`, s.en, 120);
    if (typeof s.ta === "string" && plain(s.ta) !== plain(stages[i].ta)) out.push(`${at} is "${textWords(s.ta)}" here and "${textWords(stages[i].ta)}" on the T page: the same skills, in the same order.`);
    const n = stages[i].types;
    if (!Array.isArray(s.types) || s.types.length !== n) return void out.push(`${at}: ${Array.isArray(s.types) ? s.types.length : 0} Types here, ${n} on the T page.`);
    s.types.forEach((t, j) => words(`${at}, Type ${j + 1}'s name`, t, 120));
    if (n > FRONT_N) out.push(`${at}: ${n} Types can't all be among the front's ${FRONT_N} questions: two skills.`);
    const type = (where: string, t: unknown) => {
      if (!whole(t, 1, n)) out.push(`${where}: its Type is 1 to ${n}, not ${String(t)}.`);
    };
    /** Every question of the skill a student meets: none may come twice (other numbers, new questions). */
    const met = new Map<string, string>();
    const asks = (name: string, list: unknown, want: { n?: number; most?: number; all?: boolean }) => {
      const where = `${at}, ${name}`;
      if (!Array.isArray(list) || (want.n !== undefined && list.length !== want.n) || !list.length || list.length > (want.most ?? 99)) {
        return void out.push(`${where}: ${want.n !== undefined ? `exactly ${want.n} questions` : `1 to ${want.most} questions`}, not ${Array.isArray(list) ? list.length : 0}.`);
      }
      list.forEach((x: SheetAsk, j) => {
        const here = `${where}, question ${j + 1}`;
        type(here, x?.type);
        words(here, x?.q);
        words(`${here}'s answer`, x?.a);
        if (typeof x?.q !== "string") return;
        const k = sameAsk(x.q);
        const had = met.get(k);
        if (k && had) out.push(`${here}: the same question as ${had} (other numbers).`);
        else met.set(k, `${name}, question ${j + 1}`);
      });
      if (want.all) for (let t = 1; t <= n; t++) if (!list.some((x: SheetAsk) => x?.type === t)) out.push(`${where}: no question of Type ${t}.`);
    };
    if (!Array.isArray(s.guided) || !s.guided.length || s.guided.length > 30) out.push(`${at}, guided questions: 1 to 30 answers.`);
    else
      s.guided.forEach((g, j) => {
        const here = `${at}, guided question ${j + 1}`;
        type(here, g?.type);
        words(`${here}'s answer`, g?.a);
        if (g?.q !== undefined) words(here, g.q);
      });
    asks("front", s.front, { n: FRONT_N, all: true });
    asks("back", s.back, { n: FRONT_N });
    // In pairs (31 Dec 2026, the sheets' own chat): front 3 wrong = back 3, so nobody has to look for the right one.
    const kinds = (l: unknown) => (Array.isArray(l) ? l.map((x: SheetAsk) => x?.type).join(" ") : "");
    if (s.front?.length === FRONT_N && s.back?.length === FRONT_N && kinds(s.front) !== kinds(s.back)) out.push(`${at}: front and back go in pairs: the Types are ${kinds(s.front)} on the front and ${kinds(s.back)} on the back.`);
    const c = s.card;
    if (!c || typeof c !== "object") return void out.push(`${at}: its evaluation card is missing.`);
    words(`${at}'s "why"`, c.why);
    words(`${at}'s good answer`, c.good);
    words(`${at}'s wrong answer`, c.wrong);
    if (c.type !== undefined) type(`${at}'s "why"`, c.type);
    asks("card (A, B, C)", c.ask, { n: ASK_N });
  });
  const n = plan.skills.length;
  if (!Array.isArray(plan.check) || plan.check.length !== n) out.push(`The skill check: one question a skill, ${n} in all.`);
  else
    plan.check.forEach((x, i) => {
      if (x?.skill !== i + 1) out.push(`The skill check's question ${i + 1} is for skill ${i + 1}, not ${String(x?.skill)}.`);
      words(`The skill check's question ${i + 1}`, x?.q);
      words(`The skill check's question ${i + 1}'s answer`, x?.a);
    });
  if (!Array.isArray(plan.test) || plan.test.length !== TEST_N) out.push(`The unit test: exactly ${TEST_N} questions.`);
  else
    plan.test.forEach((x, i) => {
      const where = `The unit test's question ${i + 1}`;
      if (!whole(x?.skill, 1, n)) out.push(`${where}: its skill is 1 to ${n}, not ${String(x?.skill)}.`);
      else if (!whole(x?.type, 1, stages[x.skill - 1].types)) out.push(`${where}: skill ${x.skill} has Types 1 to ${stages[x.skill - 1].types}, not ${String(x?.type)}.`);
      words(where, x?.q);
      words(`${where}'s answer`, x?.a);
      if (typeof x?.q === "string" && /\btype\s*\d/i.test(x.q)) out.push(`${where} names its Type: the paper must not.`);
    });
  return out;
}

// ---------------------------------------------------------------- one file on its way in (the Fighter book's road)

/** The raw bytes one part is cut to before it is turned into base64, and the most letters one part may carry. */
export const SHEET_CHUNK = 600_000;
export const SHEET_PART_MAX = 800_000;
export const SHEET_BYTES_MAX = 12_000_000;
export const SHEET_PARTS_MAX = 24;
export const SHEET_PAGES_MAX = 60;

/** One part of one file, as the Claude link brings it (`tell` "sheets" without a plan). */
export type SheetPart = { version: number; kind: SheetKind; skill: number; part: number; parts: number; n: number; b64: string; pages: number; bytes: number; sha: string };

const B64 = /^[A-Za-z0-9+/]*={0,2}$/;
const SHA = /^[0-9a-f]{64}$/;
/** How many bytes a padded base64 string carries (-1: it is not padded base64). */
const carries = (b64: string) => (b64.length === 0 || b64.length % 4 !== 0 ? -1 : (b64.length / 4) * 3 - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0));

/** What is wrong with a file's pages ("" = nothing): copies one after another print right only on whole papers. */
export function pagesProblem(k: SheetKind, pages: number): string {
  const want = KIND_PAGES[k];
  if (want !== null && pages !== want) return `a ${KIND_NAMES[k].toLowerCase()} has ${want} pages, not ${pages}`;
  if (pages < 2 || pages % 2 !== 0 || pages > SHEET_PAGES_MAX) return `${pages} pages: an even number, 2 to ${SHEET_PAGES_MAX} (both sides of every paper)`;
  return "";
}

/** What is wrong with a part ("" = nothing); `n` = the unit's skills in the version it belongs to. */
export function sheetPartProblem(p: Partial<SheetPart>, n: number): string {
  if (!isSheetKind(p.kind)) return `Which sheet? One of ${SHEET_KINDS.join(", ")}.`;
  if (!refOk({ k: p.kind, s: p.skill as number }, n)) return bySkill(p.kind) ? `Which skill? 1 to ${n}.` : `The ${KIND_NAMES[p.kind].toLowerCase()} is the whole unit's: skill 0.`;
  if (!whole(p.version, 1, VERSION_MAX)) return "Which version?";
  if (!whole(p.parts, 1, SHEET_PARTS_MAX)) return `A file comes in 1 to ${SHEET_PARTS_MAX} parts.`;
  if (!whole(p.part, 0, p.parts - 1)) return `Part ${String(p.part)} is not one of this file's ${p.parts} parts.`;
  if (!whole(p.pages, 1, 999)) return "How many pages has it?";
  const bad = pagesProblem(p.kind, p.pages);
  if (bad) return `${bad[0].toUpperCase()}${bad.slice(1)}.`;
  if (!whole(p.bytes, 1, SHEET_BYTES_MAX)) return `A sheet weighs at most ${Math.round(SHEET_BYTES_MAX / 1_000_000)} MB.`;
  if (!whole(p.n, 1, SHEET_CHUNK * 2)) return "That part carries nothing, or far too much.";
  if (typeof p.b64 !== "string" || !B64.test(p.b64) || p.b64.length > SHEET_PART_MAX) return `A part is base64, at most ${SHEET_PART_MAX} letters.`;
  if (carries(p.b64) !== p.n) return `Part ${p.part}: those letters do not carry ${p.n} bytes (pad the base64).`;
  if (p.n > p.bytes) return "A part carries more than the whole file.";
  if (typeof p.sha !== "string" || !SHA.test(p.sha)) return "The file needs its whole sha256, in hex (64 letters).";
  return "";
}

// ---------------------------------------------------------------- where a student stands, and what to print

/** A unit whose sheets are in the app: its skills and its version (`order`: its place in the syllabus). */
export type SheetUnit = { u: string; grade: number; code: string; n: number; v: number; order: number };
/** The next sheet he gets, in a unit. */
export type Step = { u: string; k: StepKind; s: number };

/** Its place on a road of n skills (N = after the unit test); -1 = not on it. */
export function placeOn(n: number, at: { k: StepKind; s: number }): number {
  const road = roadOf(n);
  return at.k === "N" ? road.length : road.findIndex((r) => r.k === at.k && r.s === at.s);
}

/** Before his third class, this many sheets a class (his SOP's "6 when new"). */
export const NEW_PACE = 6;
/** Two sheets more than his usual: one skill more than he needs. */
export const SPARE = 2;
/** How many of his last classes make his usual number. */
export const PACE_CLASSES = 3;

/**
 * His usual number of sheets (T and P) in a class: the average of his last 3 classes, rounded up; 6 when new. A tap that
 * covers more than one class (nobody tapped him the time before) counts as that many classes, alike.
 * `taps` oldest first: n = the sheets he got since the tap before (unset: his first), c = his classes since then.
 */
export function paceOf(taps: readonly { n?: number; c?: number }[]): number {
  const each: number[] = [];
  for (const t of taps) {
    if (t.n === undefined) continue;
    const c = Math.max(1, t.c ?? 1);
    for (let i = 0; i < c; i++) each.push(Math.max(1, t.n / c));
  }
  const last = each.slice(-PACE_CLASSES);
  return last.length ? Math.ceil(last.reduce((a, x) => a + x, 0) / last.length - 1e-9) : NEW_PACE;
}

/**
 * The sheets he got between two taps: from the one he was to get next up to the new one (not it). Back on the road (a
 * wrong tap put right, a skill again) = none. Another unit = the rest of the first and the start of the new one.
 */
export function sheetsBetween(from: Step, to: Step, skills: (u: string) => number): { u: string; k: ClassKind; s: number }[] {
  const of = (u: string, a: number, b: number) => roadOf(skills(u)).slice(Math.max(0, a), Math.max(0, b)).map((r) => ({ u, ...r }));
  const a = placeOn(skills(from.u), from);
  const b = placeOn(skills(to.u), to);
  if (a < 0 || b < 0) return [];
  return from.u === to.u ? of(from.u, a, b) : [...of(from.u, a, 999), ...of(to.u, 0, b)];
}

/**
 * His first tap: the sheets he can have got in one class, the last ones before the next (6 + 2, with the check or test among
 * them). He may have begun before the app counted: those sheets left the racks long ago.
 */
export function firstClass<T extends { k: string }>(got: readonly T[]): T[] {
  const out: T[] = [];
  let left = NEW_PACE + SPARE;
  for (const x of [...got].reverse()) {
    if (bySkill(x.k) && left-- <= 0) break;
    out.unshift(x);
  }
  return out;
}

/** One student for the print list. `had`: the units he has been in; `skip`: the skills of his unit signed on its check. */
export type SheetKid = { id: string; name: string; grade: number; at: Step | null; had: readonly string[]; skip?: readonly number[]; pace: number };

/** The units with sheets he goes through: the one he is in, then those of his grade he hasn't had, in the syllabus' order. */
export function unitsFor(kid: Pick<SheetKid, "grade" | "at" | "had">, units: readonly SheetUnit[]): SheetUnit[] {
  const now = kid.at ? units.find((x) => x.u === kid.at!.u) : undefined;
  const his = units.filter((x) => x.grade === kid.grade || (x.grade === OL && kid.grade >= 10));
  const rest = his.filter((x) => x.u !== now?.u && !kid.had.includes(x.u)).sort((a, b) => a.order - b.order);
  return now ? [now, ...rest] : rest;
}

/** His road from the next sheet on, unit after unit; a skill signed on the skill check needs no theory sheet. */
function ahead(kid: SheetKid, units: readonly SheetUnit[]): { u: SheetUnit; k: ClassKind; s: number }[] {
  return unitsFor(kid, units).flatMap((x, i) => {
    const his = i === 0 && kid.at?.u === x.u;
    const from = his ? Math.max(0, placeOn(x.n, kid.at!)) : 0;
    return roadOf(x.n)
      .slice(from)
      .filter((r) => !(his && r.k === "T" && kid.skip?.includes(r.s)))
      .map((r) => ({ u: x, ...r }));
  });
}

/**
 * The sheets he may need at the next class: his usual number of T and P sheets + 2, in the road's order; the skill
 * checks and unit tests he passes on the way come with them (one paper each, not counted: they are no skill's sheet).
 */
export function needsOf(kid: SheetKid, units: readonly SheetUnit[]): { u: SheetUnit; k: ClassKind; s: number }[] {
  const out: ReturnType<typeof ahead> = [];
  let left = kid.pace + SPARE;
  for (const r of ahead(kid, units)) {
    if (left <= 0) break;
    out.push(r);
    if (bySkill(r.k)) left--;
  }
  return out;
}

/** The sheets in two racks: the manager's desk holds the theory sheets, Hall 2 everything written there. */
export type Rack = "desk" | "hall2";
export const RACK_NAMES: Record<Rack, string> = { desk: "The desk's rack", hall2: "Hall 2's rack" };
export const rackOf = (k: ClassKind): Rack => (k === "T" ? "desk" : "hall2");
/** The racks' order, and the print file's: the desk's rack, then Hall 2's; unit by unit; C, P1 … Pn, U. */
export function byRack<T extends { k: ClassKind; s: number }>(order: (x: T) => number) {
  const place = (x: T) => (x.k === "C" ? 0 : x.k === "U" ? 999 : x.s);
  return (a: T, b: T) => (rackOf(a.k) === rackOf(b.k) ? order(a) - order(b) || place(a) - place(b) : rackOf(a.k) === "desk" ? -1 : 1);
}

export type PrintLine = {
  key: string;
  u: SheetUnit;
  k: ClassKind;
  s: number;
  /** The students who may need it, by name. */
  who: string[];
  /** In the rack, and at the shop already. */
  have: number;
  coming: number;
  /** Copies to print. */
  n: number;
};

/** What to print, by sheet, in the racks' order: a copy for each student who may need it, less the rack's and the shop's. */
export function printList(kids: readonly SheetKid[], units: readonly SheetUnit[], have: (key: string) => number, coming: (key: string) => number): PrintLine[] {
  const by = new Map<string, PrintLine>();
  for (const kid of kids) {
    for (const r of needsOf(kid, units)) {
      const key = sheetKey(r.u.u, r);
      const line = by.get(key) ?? { key, u: r.u, k: r.k, s: r.s, who: [], have: Math.max(0, have(key)), coming: Math.max(0, coming(key)), n: 0 };
      line.who.push(kid.name);
      by.set(key, line);
    }
  }
  for (const l of by.values()) l.n = Math.max(0, l.who.length - l.have - l.coming);
  return [...by.values()].sort(byRack((l) => l.u.order));
}

/** A unit is about ten days of work to make: said this many classes before the first student stands without sheets. */
export const SOON_CLASSES = 3;
export type RoadEnd = { grade: number; /** The last unit with sheets on their road (null: the grade has none). */ after: SheetUnit | null; kids: { name: string; classes: number }[] };

/**
 * Where the sheets end: for each grade, the students whose road runs out within a few classes at their own pace, the
 * first first (0 classes = he has no sheet now).
 */
export function roadEnds(kids: readonly SheetKid[], units: readonly SheetUnit[]): RoadEnd[] {
  const by = new Map<string, RoadEnd>();
  for (const kid of kids) {
    const left = ahead(kid, units).filter((r) => bySkill(r.k)).length;
    const classes = Math.ceil(left / Math.max(1, kid.pace));
    if (classes > SOON_CLASSES) continue;
    const his = unitsFor(kid, units);
    const after = his[his.length - 1] ?? null;
    const key = `${kid.grade}:${after?.u ?? ""}`;
    const row = by.get(key) ?? { grade: kid.grade, after, kids: [] };
    row.kids.push({ name: kid.name, classes });
    by.set(key, row);
  }
  for (const r of by.values()) r.kids.sort((a, b) => a.classes - b.classes || a.name.localeCompare(b.name));
  return [...by.values()].sort((a, b) => a.kids[0].classes - b.kids[0].classes || a.grade - b.grade);
}

/** Papers and rupees of a list. */
export function costOfList(items: readonly { k: ClassKind; n: number }[], paperRs: number): { copies: number; papers: number; pages: number; rs: number } {
  const copies = items.reduce((a, x) => a + x.n, 0);
  const papers = items.reduce((a, x) => a + x.n * papersOf(x.k), 0);
  const pages = items.reduce((a, x) => a + x.n * (KIND_PAGES[x.k] ?? 2), 0);
  return { copies, papers, pages, rs: papers * paperRs };
}

/** The most copies of one sheet, lines and pages of one print file. */
export const COPIES_MOST = 200;
export const LINES_MOST = 300;
export const PRINT_PAGES_MOST = 4000;

/** Someone is counted for the next class when he came in the last 14 days. */
export const MAY_COME_DAYS = 14;
/** Nobody has tapped him yet (a class about to begin, the holidays before it): counted when he came in the last 60 days,
 *  or has never come at all. */
export const NEW_COME_DAYS = 60;
