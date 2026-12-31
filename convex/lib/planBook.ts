// The question book cut from Teach's list (31 Dec 2026, the founder: "question book ... only 4 skill ... in the teach tab you
// can see 10 skills. That's big problem. Why that's not sync"; "right now I don't have features like types, and new
// questions also not appear there"; "instead one by one, each skill separately"). Teach's plan (lib/teachStages.ts) is the
// one list of a unit's skills and Types; the question book is made from it, by this code alone (no AI), as often as Teach
// changes.
// - **Level n = Teach's skill n.** Inside a level the questions stand by Type (Type 1, Type 2 …), inside a Type in the plan's
//   own order: what is done in class (`d`: past papers and ours as they stand there), then the extra ones (`e`).
// - A question whose parts ask two Types of one skill stands once, at the last of them. A question whose parts belong to two
//   skills or more goes, whole, to the last level, **Mixed** (his answer: "a last sheet, Mixed"): fewer skills first, then
//   fewer marks, then the old order.
// - **Ours are questions of the book like the past papers'** (lib/ownQuestion.ts writes them as the engine prints one): a short
//   question of the grade, 2 marks unless the plan says other. The plan keeps their number (`OwnItem.n`), the book's `was`
//   says 0 for them, and every cut throws the book's own ones away and writes them again from the plan.
// - Numbered 1, 2, 3 …; a big level in strips of about 20 marks ("3·1", "3·2": `levelParts`), as every skill book.
// - The plan's numbers are those of the book as it is now, a workbook by levels or a skill book cut before; they come back
//   in the new numbers. Nothing else of the plan changes.
// Pure: the server (convex/skillBook.ts, convex/link.ts), the chat's tool (scripts/workbook.ts) and the tests run this same
// code, so what is said before a cut is what the cut does.

import { firstQuestion, checkMaster, isOurs, levelOfQ, outOf, partOf, partsForGrade, type MasterData, type MasterLevel } from "./book";
import { checkKey, kindProblem, lastQuestion, slotProblem, type KeyAnswer } from "./key";
import { ownAnswer, ownHtml } from "./ownQuestion";
import { QUESTION_HTML_MAX, unsafeHtml } from "./questions";
import { bookLevels, keepExamples, levelParts, mixedOrder, noMarks, partName, partRuns, TUTE_LEVELS, type SkillLevel } from "./skillBook";
import { byTag, MIX_EN, MIX_TA, sameName, severalSkills, skillId, skillsProblem, type KnownSkill, type Skill, type SkillTag } from "./skills";
import { textWords } from "./stageText";
import { isBook, placesProblems, type BookItem, type OwnItem, type StageItem, type StageType, type TeachPlan } from "./teachStages";

export type Printed = { q: number; html: string };
/** A unit's book as it is now. */
export type BookNow = { data: MasterData; answers: KeyAnswer[]; items: Printed[] };
/** The book a plan becomes (what the server writes; `since` is stamped there). */
export type CutBook = {
  data: MasterData;
  answers: KeyAnswer[];
  items: Printed[];
  /** Teach's skills, each with its Types, then Mixed when a question needs several. A skill without `k` gets a key at the save. */
  skills: Skill[];
  tags: SkillTag[];
  /** The plan in the book's new numbers, our own questions' numbers written in it. */
  plan: TeachPlan;
  /** Old number → new: every past paper's question, and ours that stood in the book already. */
  map: Map<number, number>;
  levels: SkillLevel[];
};

/** A type's questions in the order the book asks them: done in class, then the extra ones. */
const asked = (t: StageType): StageItem[] => [...t.d, ...(t.e ?? [])];
/** Every question of a plan with its place: skill, type and its place in the type (all from 0). */
function eachItem(plan: TeachPlan, see: (x: StageItem, i: number, j: number, k: number, t: StageType) => void) {
  plan.skills.forEach((s, i) => s.types.forEach((t, j) => asked(t).forEach((x, k) => see(x, i, j, k, t))));
}

/** The tags the plan gives the book's own numbers: a question named whole one, a question named by its parts one a part. `ids` = the skills' ids in order. */
export function planTags(plan: TeachPlan, ids: readonly string[]): SkillTag[] {
  const out: SkillTag[] = [];
  eachItem(plan, (x, i, j) => {
    const tag = { s: ids[i], t: j + 1 };
    if (!isBook(x)) return void (x.n !== undefined && out.push({ q: x.n, ...tag }));
    if (x.p) for (const p of x.p) out.push({ q: x.q, p, ...tag });
    else out.push({ q: x.q, ...tag });
  });
  return out.sort(byTag);
}

/** Every check a skill book passes before it is written, whoever made it ("" = fine): its shape, its key, the slots its questions print, its skills. */
export function madeProblem(unitKey: string, b: Pick<CutBook, "data" | "answers" | "items" | "skills" | "tags">, known: Map<string, KnownSkill> = new Map()): string {
  const bad = checkMaster(b.data)[0] ?? checkKey(b.answers, b.data)[0];
  if (bad) return bad;
  const html = new Map(b.items.map((it) => [it.q, it.html]));
  for (const k of b.answers) {
    const h = html.get(k.q);
    const wrong = h === undefined ? "it is not here as printed." : slotProblem(k, h);
    if (wrong) return `Question ${k.q}: ${wrong}`;
  }
  return skillsProblem(unitKey, b.data, b.answers, { skills: b.skills, tags: b.tags }, known);
}

/** Why a question of ours can't stand in the book ("" = it can): its drawing, its blanks against its kind, its kind. */
function ownProblem(x: OwnItem, t: StageType): string {
  const html = ownHtml(t, x, 1);
  if (html.length > QUESTION_HTML_MAX) return "its drawing is too big to print.";
  const bad = unsafeHtml(html) || (x.k ? kindProblem(x.k) : "");
  return bad ? `${bad}.` : slotProblem(ownAnswer(x, 1), html);
}

/**
 * A unit's question book cut from Teach's plan, or plain words saying the first thing that stops it. `before` = the unit's
 * skills until now: a skill whose English name is the same keeps its permanent key (its videos and its lesson), no other does.
 */
export function cutBook(unit: { key: string; grade: number }, book: BookNow, said: TeachPlan, before: readonly Skill[] = []): CutBook | string {
  const { data } = book;
  const plan = numbersIn(said, data);
  if (firstQuestion(data) !== 1) return TUTE_LEVELS;
  const off = placesProblems(plan, data, book.answers);
  if (off.length) return `Teach's list doesn't fit this book: ${off.slice(0, 3).join(" ")}${off.length > 3 ? ` … ${off.length} things in all.` : ""}`;
  // Every past paper's question comes along whole: its marks, its answer, its printed words.
  const key = new Map(book.answers.map((k) => [k.q, k]));
  const html = new Map(book.items.map((it) => [it.q, it.html]));
  for (let q = 1; q <= lastQuestion(data); q++) {
    if (isOurs(data, q)) continue;
    if (outOf(data, q) === null) return noMarks(q);
    if (!key.has(q)) return `Q${q} has no answer in the app's key: the question book needs every answer.`;
    if (!html.get(q)?.trim()) return `Q${q} is not in the app as printed: the question book prints every question.`;
  }

  // Where each question stands: in its skill's level, or in Mixed when its parts belong to two skills or more.
  const ids = plan.skills.map((_, i) => skillId(unit.key, i + 1));
  const past = planTags(plan, ids).filter((t) => !isOurs(data, t.q));
  const several = severalSkills(unit.key, past);
  const stands = new Map<number, [number, number, number]>();
  let wrong = "";
  eachItem(plan, (x, i, j, k, t) => {
    if (isBook(x)) {
      const had = stands.get(x.q);
      if (!had || had[0] !== i || had[1] !== j) stands.set(x.q, [i, j, k]);
    } else if (!wrong) {
      const bad = ownProblem(x, t);
      if (bad) wrong = `Skill ${i + 1}, type ${j + 1}, our question “${textWords(x.ask).slice(0, 40)}”: ${bad}`;
    }
  });
  if (wrong) return wrong;
  type Row = { q: number } | { own: OwnItem; type: StageType; at: string; tag: Pick<SkillTag, "s" | "t"> };
  const levels: Row[][] = plan.skills.map(() => []);
  eachItem(plan, (x, i, j, k, type) => {
    if (!isBook(x)) levels[i].push({ own: x, type, at: `${i}|${j}|${k}`, tag: { s: ids[i], t: j + 1 } });
    else if (!several.has(x.q) && stands.get(x.q)!.join("|") === `${i}|${j}|${k}`) levels[i].push({ q: x.q });
  });
  if (several.size) levels.push(mixedOrder(unit.key, data, past, several).map((q) => ({ q })));

  // Numbered 1, 2, 3 … through the levels.
  const rows = levels.flat();
  const map = new Map<number, number>();
  const ownNo = new Map<string, number>();
  rows.forEach((r, i) => {
    if ("q" in r) map.set(r.q, i + 1);
    else {
      ownNo.set(r.at, i + 1);
      if (r.own.n !== undefined) map.set(r.own.n, i + 1);
    }
  });
  const re = (q: number) => map.get(q)!;
  const each = data.parts.find((p) => p.kind === "short")?.each ?? 2;
  const short = { id: partsForGrade(unit.grade).find((p) => p.kind === "short")!.id, kind: "short" as const, each };
  const marks: Record<string, number> = {};
  rows.forEach((r, i) => {
    const m = "q" in r ? data.marks?.[String(r.q)] : r.own.m;
    if (m !== undefined) marks[String(i + 1)] = m;
  });
  const free = (data.free ?? []).filter((q) => map.has(q)).map(re).sort((a, b) => a - b);
  const mixNo = plan.skills.length + 1;
  const made: MasterData = {
    kind: "master",
    parts: partRuns(rows.map((r) => ("q" in r ? partOf(data, r.q)! : short))),
    levels: [],
    ...(Object.keys(marks).length ? { marks } : {}),
    ...(free.length ? { free } : {}),
    skills: true,
    was: rows.map((r) => ("q" in r ? r.q : 0)),
  };
  let next = 1;
  levels.forEach((list, i) => {
    if (!list.length) return;
    const qs = list.map(() => next++);
    const strips = levelParts(made, qs);
    strips.forEach((p, k) => {
      const l: MasterLevel = { n: made.levels.length + 1, from: p.qs[0], to: p.qs[p.qs.length - 1], max: p.max ?? 0, name: partName(i + 1, k + 1, strips.length), skill: skillId(unit.key, i + 1) };
      made.levels.push(i + 1 === mixNo ? { ...l, mix: true } : l);
    });
  });

  // The key, the printed questions and the tags in the new numbers, ours written from the plan.
  const answers: KeyAnswer[] = rows.map((r, i) => ("q" in r ? { ...key.get(r.q)!, q: i + 1 } : ownAnswer(r.own, i + 1)));
  const items: Printed[] = rows.map((r, i) => ({ q: i + 1, html: "q" in r ? html.get(r.q)! : ownHtml(r.type, r.own, i + 1) }));
  const tags: SkillTag[] = [...past.map((t) => ({ ...t, q: re(t.q) })), ...rows.flatMap((r, i) => ("q" in r ? [] : [{ q: i + 1, ...r.tag }]))].sort(byTag);

  // Teach's skills under this unit's ids. A key stays only with the same skill: its videos are of that lesson, not of a number.
  const keys = new Set<string>();
  const same = (en: string) => {
    const b = before.find((x) => x.k && !keys.has(x.k) && sameName(x.en, en));
    if (b) keys.add(b.k!);
    return b;
  };
  const skills = plan.skills.map((s, i): Skill => {
    const en = textWords(s.en);
    const was = same(en);
    const eg = was?.eg === undefined ? undefined : map.get(was.eg);
    return { id: ids[i], ta: textWords(s.ta), en, ...(eg !== undefined ? { eg } : {}), ...(was ? { k: was.k } : {}), types: s.types.map((t) => ({ ta: t.ta.trim(), en: t.en.trim() })) };
  });
  const mix = several.size ? same(MIX_EN) : undefined;
  const all: Skill[] = [...keepExamples(skills, tags), ...(several.size ? [{ id: skillId(unit.key, mixNo), ta: MIX_TA, en: MIX_EN, ...(mix ? { k: mix.k } : {}), mix: true as const }] : [])];

  const moved = (b: BookItem): BookItem => ({ ...b, q: re(b.q) });
  const planNow: TeachPlan = {
    ...plan,
    skills: plan.skills.map((s, i) => ({
      ...s,
      types: s.types.map((t, j) => ({
        ...t,
        d: t.d.map((x, k): StageItem => (isBook(x) ? moved(x) : { ...x, n: ownNo.get(`${i}|${j}|${k}`)! })),
        ...(t.e ? { e: t.e.map(moved) } : {}),
      })),
    })),
  };
  const bad = madeProblem(unit.key, { data: made, answers, items, skills: all, tags });
  if (bad) return bad;
  return { data: made, answers, items, skills: all, tags, plan: planNow, map, levels: bookLevels(unit.key, made, tags, all).levels };
}

/** The skill an old one became. `same` = it is the same skill still (its English name), whatever its number. */
export type Became = { id: string; same: boolean };
/**
 * Where each skill the unit had went in the cut: to the one of its name, else to the one that took most of its questions (the
 * first, when two took as many). Another unit's question may carry an old one, and the lessons a student got name them: an id
 * must never point to another skill, or to none, without anybody choosing it.
 */
export function becameOf(row: { skills: readonly Skill[]; tags: readonly SkillTag[] } | null, made: Pick<CutBook, "skills" | "tags" | "map">): Map<string, Became> {
  const out = new Map<string, Became>();
  for (const s of row?.skills ?? []) {
    if (s.mix) continue;
    const same = made.skills.find((x) => !x.mix && sameName(x.en, s.en));
    const took = made.skills.map((x) => ({ id: x.id, n: 0 }));
    for (const t of row!.tags) {
      if (t.s !== s.id && !t.x?.includes(s.id)) continue;
      for (const n of made.tags) if (n.q === made.map.get(t.q) && (t.p === undefined || n.p === undefined || n.p === t.p)) took.find((x) => x.id === n.s)!.n++;
    }
    out.set(s.id, same ? { id: same.id, same: true } : { id: took.reduce((a, b) => (b.n > a.n ? b : a)).id, same: false });
  }
  return out;
}

/** An object's words with its fields in one order (the database keeps them in its own). */
const canon = (x: unknown): string =>
  JSON.stringify(x, (_, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
/** What of a question of ours stands in the book: change any of it in Teach, and the book's is another question. */
const inBook = (x: OwnItem) => canon([x.ask, x.fig ?? "", x.a, x.m ?? 0, x.mm ?? -1, x.k ?? null]);

/**
 * A plan about to be saved, each question of ours with its number in the book: only the app knows it, so whatever a chat
 * wrote there goes, and a question word for word as before keeps the one it had. A new or changed one has none: it is not in
 * the book until the next cut (`apart` says so).
 */
export function withNumbers(plan: TeachPlan, before: TeachPlan | null, data: MasterData | null): TeachPlan {
  const had = new Map<string, number>();
  if (before && data) eachItem(before, (x) => void (!isBook(x) && x.n !== undefined && isOurs(data, x.n) && had.set(inBook(x), x.n)));
  const own = (x: StageItem): StageItem => {
    if (!x || isBook(x)) return x;
    const { n: _said, ...rest } = x;
    const n = had.get(inBook(x));
    return n === undefined ? rest : { ...rest, n };
  };
  if (!Array.isArray(plan?.skills)) return plan; // not a plan: the save's own check says so
  return { ...plan, skills: plan.skills.map((s) => (Array.isArray(s?.types) ? { ...s, types: s.types.map((t) => (Array.isArray(t?.d) ? { ...t, d: t.d.map(own) } : t)) } : s)) };
}

/** A plan with only the numbers this book really has for our questions (another book took its place since: the old numbers mean nothing in it). */
export function numbersIn(plan: TeachPlan, data: MasterData | null): TeachPlan {
  return withNumbers(plan, plan, data);
}

const several = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * "" when the book is the cut of this plan: the same skills with the same Types, every question and part in the Type and the
 * level the plan says, every question of ours in it with Teach's answer. Else a few words for the T page and a chat: "Teach has 10 skills,
 * this book has 4.", "3 of Teach's new questions are not in this book." `row` = the book's skills and tags.
 */
export function apart(said: TeachPlan | null, key: readonly KeyAnswer[] | null, row: { skills: readonly Skill[]; tags: readonly SkillTag[] } | null, data: MasterData): string {
  if (!said) return "";
  const plan = numbersIn(said, data);
  const own = (row?.skills ?? []).filter((s) => !s.mix);
  const n = plan.skills.length;
  if (own.length !== n) return `Teach has ${several(n, "skill", "skills")}, this book has ${own.length || "none"}.`;
  const names = plan.skills.filter((s, i) => textWords(s.en) !== own[i].en || textWords(s.ta) !== own[i].ta).length;
  if (names) return `${several(names, "skill has another name", "skills have other names")} in Teach.`;
  if (own.every((s) => !s.types)) return "This book has no Types yet.";
  for (const [i, s] of plan.skills.entries()) {
    const mine = own[i].types ?? [];
    if (mine.length !== s.types.length) return `Skill ${i + 1} has ${several(s.types.length, "Type", "Types")} in Teach, ${mine.length || "none"} in this book.`;
    if (s.types.some((t, j) => t.en.trim() !== mine[j].en || t.ta.trim() !== mine[j].ta)) return `A Type of skill ${i + 1} has another name in Teach.`;
  }
  const off = placesProblems(plan, data, key);
  if (off.length) return `Teach's list doesn't fit this book: ${off[0]}`;
  const here = new Set<number>();
  let missing = 0;
  let changed = 0;
  eachItem(plan, (x) => {
    if (isBook(x)) return;
    if (x.n === undefined || here.has(x.n)) return void missing++;
    here.add(x.n);
    const { q: _q, ...is } = ownAnswer(x, x.n);
    const { q: _k, ...has } = key?.find((k) => k.q === x.n) ?? { q: 0 };
    if (canon(is) !== canon(has) || (x.m !== undefined && x.m !== outOf(data, x.n))) changed++;
  });
  if (missing) return `${missing} of Teach's new questions ${missing === 1 ? "is" : "are"} not in this book.`;
  if (changed) return `${several(changed, "new question has", "new questions have")} another answer in Teach.`;
  const last = lastQuestion(data);
  let left = 0;
  for (let q = firstQuestion(data); q <= last; q++) if (isOurs(data, q) && !here.has(q)) left++;
  if (left) return `${several(left, "question", "questions")} of this book ${left === 1 ? "is" : "are"} not in Teach any more.`;
  // Each question's and part's skill and Type, and the level it stands in (its skill's, or Mixed).
  const line = (t: SkillTag) => `${t.p ?? ""}|${[t.s, ...(t.x ?? [])].join("+")}|${t.t ?? 0}`;
  const by = (tags: readonly SkillTag[]) => {
    const out = new Map<number, SkillTag[]>();
    for (const t of tags) out.set(t.q, [...(out.get(t.q) ?? []), t]);
    return out;
  };
  const want = by(planTags(plan, own.map((s) => s.id)));
  const have = by(row!.tags);
  let moved = 0;
  for (let q = firstQuestion(data); q <= last; q++) {
    const w = want.get(q) ?? [];
    const l = levelOfQ(data, q);
    const mix = new Set(w.map((t) => t.s)).size > 1;
    if (w.map(line).sort().join() !== (have.get(q) ?? []).map(line).sort().join() || !l || (mix ? !l.mix : l.skill !== w[0]?.s)) moved++;
  }
  if (moved && data.skills) return `${several(moved, "question stands", "questions stand")} elsewhere in Teach.`;
  return data.skills ? "" : "This book still has its old levels.";
}
