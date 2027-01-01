// Skills (13 Nov 2026, the founder: "instead of find common questions, we have to find the common skills ... if someone
// getting wrong for same skill again and again, we don't need to teach again and again that question. We just teach the
// skill"). Every question of a workbook (or each part of a long one) carries the skill that decides it: a method a
// teacher can teach in a few minutes with one example; and, since a past-paper question often needs more than one (his
// words the same day: "some questions have one or two or three skills ... based on that we have to do the tagging"), up
// to two more that its solution uses. The first is the main one. A unit's skills and its questions' tags are one row (`skillTags`),
// saved through the Claude link (convex/link.ts, `tell` op "skills") by a chat that read the questions: no AI runs in the
// app. A skill's id is its home unit's key and a number ("G8-U05-S3"); a question that needs a skill of an earlier unit
// carries that unit's id, so one skill is taught once, wherever its questions are. This file is the rules only (pure:
// the tagging tool, scripts/skills.ts, runs the same check before it sends anything).

import type { MasterData } from "./book";
import { firstQuestion } from "./book";
import { lastQuestion, type KeyAnswer } from "./key";
import { textProblem } from "./stageText";

/**
 * A skill: its id ("G8-U05-S3"), its name in Tamil and in English, and the question that shows it best (a lesson's
 * example). `k` = its permanent key (23 Nov 2026, the videos: "skill 2 will become skill 3"): the id carries the skill's
 * number, which may change; the key never does, so a video (and anything else attached to a skill) follows the skill.
 */
export type Skill = {
  id: string;
  ta: string;
  en: string;
  eg?: number;
  k?: string;
  /** Its Types, in the T page's order (31 Dec 2026: the question book is cut from Teach's own list, lib/planBook.ts). */
  types?: SkillType[];
  /** The unit's last entry, "Mixed": no tag carries it; its level holds the questions that need two of the unit's skills or more. */
  mix?: true;
};
export type SkillType = { ta: string; en: string };
/**
 * A question's skills: `s` = the main one (the step that decides it), `x` = the others its solution uses (two at most);
 * `p` = one part of a long question (the key's label), when its parts need different skills.
 * `t` = its Type (1, 2 …) in that main skill.
 */
export type SkillTag = { q: number; p?: string; s: string; x?: string[]; t?: number };
export type SkillFile = { skills: Skill[]; tags: SkillTag[] };
/** A skill another unit owns, as a question here may carry it. */
export type KnownSkill = { unit: string; ta: string; en: string };

/** The skills a unit's questions may carry besides its own: every other unit's, of its grade or an earlier one (never a "Mixed": no skill). */
export function knownFor(
  unit: { _id: string; grade: number },
  rows: readonly { unitId: string; skills: readonly { id: string; ta: string; en: string; mix?: true }[] }[],
  units: readonly { _id: string; key: string; grade: number }[],
): Map<string, KnownSkill> {
  const byId = new Map(units.map((u) => [u._id, u]));
  const known = new Map<string, KnownSkill>();
  for (const r of rows) {
    const u = byId.get(r.unitId);
    if (!u || u._id === unit._id || u.grade > unit.grade) continue;
    for (const s of r.skills) if (!s.mix) known.set(s.id, { unit: u.key, ta: s.ta, en: s.en });
  }
  return known;
}

/** A unit's own skills, at most. */
export const SKILLS_MAX = 40;
export const SKILL_NAME_MAX = 80;
/** The skills one question (or one part) carries, at most: the main one and two more. */
export const SKILLS_A_TAG = 3;
/** A skill's Types, at most, and a name's letters as Teach writes it (31 Dec 2026; lib/teachStages.ts takes both from here). */
export const TYPES_A_SKILL = 8;
export const TEACH_NAME_MAX = 90;
/** The Mixed level's two names (31 Dec 2026, his answer: long questions that need several skills go to "a last sheet, Mixed"). */
export const MIX_EN = "Mixed: questions that need several skills";
export const MIX_TA = "கலந்த வினாக்கள்";

const words = (x: unknown) => (typeof x === "string" ? x.trim() : x) as string;
/**
 * A skill as it is kept: its own fields only, its names trimmed. Every save copies a skill through here (and a tag through
 * `tagKept`), so a field added later is added in one place and never lost on the way.
 */
export function skillKept(s: Skill): Skill {
  return {
    id: s?.id,
    ta: words(s?.ta),
    en: words(s?.en),
    ...(s?.eg !== undefined ? { eg: s.eg } : {}),
    ...(s?.k !== undefined ? { k: s.k } : {}),
    ...(s?.types !== undefined ? { types: Array.isArray(s.types) ? s.types.map((t) => ({ ta: words(t?.ta), en: words(t?.en) })) : s.types } : {}),
    ...(s?.mix !== undefined ? { mix: s.mix } : {}),
  };
}
export function tagKept(t: SkillTag): SkillTag {
  return {
    q: t?.q,
    ...(t?.p !== undefined ? { p: t.p } : {}),
    s: t?.s,
    ...(Array.isArray(t?.x) ? (t.x.length ? { x: [...t.x] } : {}) : t?.x !== undefined ? { x: t.x } : {}),
    ...(t?.t !== undefined ? { t: t.t } : {}),
  };
}
/** Tags in the book's order: question by question, a question's parts by their labels. */
export const byTag = (a: SkillTag, b: SkillTag) => a.q - b.q || (a.p ?? "").localeCompare(b.p ?? "");

export const skillId = (unitKey: string, n: number) => `${unitKey}-S${n}`;

// ---- Permanent keys (23 Nov 2026) ----

/** The meta row counting the keys given so far: a key is "k" + the next number in base 36, never given twice. */
export const SKILL_SEQ_KEY = "skillSeq";
export const skillKeyOf = (n: number) => `k${n.toString(36)}`;
export const isSkillKey = (k: unknown): k is string => typeof k === "string" && /^k[0-9a-z]{1,10}$/.test(k);

export type KeyCarry = {
  skills: Skill[];
  /** Keys the unit had that no skill carries now (their skills are gone, or were merged). */
  gone: string[];
  /** Skills that took the key of the same id without saying so (a chat that didn't send the keys). */
  byId: Set<string>;
};

/**
 * Every skill keeps its permanent key across a save (23 Nov 2026): a key sent with the skill wins (the chat read it with
 * the skills: a skill that moved to another number keeps its key, so its videos follow it); else the key of the same id
 * before; else a new key (`fresh`). A key must be one of this unit's, once. Plain words when one is wrong.
 * `cut` (31 Dec 2026): skills cut from Teach's list bring the keys they keep (by their names: lib/planBook.ts); one without a key
 * is a new skill, whatever the skill of its number was.
 */
export function carryKeys(before: readonly Skill[], next: readonly Skill[], fresh: () => string, cut = false): KeyCarry | string {
  const had = new Map(before.filter((s) => s.k).map((s) => [s.k as string, s]));
  const claimed = new Set<string>();
  for (const s of next) {
    if (s.k === undefined) continue;
    if (!isSkillKey(s.k) || !had.has(s.k)) return `Skill ${s.id}: key "${s.k}" is not one of this unit's skills (read the unit again, or send the skill without a key).`;
    if (claimed.has(s.k)) return `Key ${s.k} is on two skills: one skill, one key.`;
    claimed.add(s.k);
  }
  const byId = new Set<string>();
  const skills = next.map((s): Skill => {
    if (s.k !== undefined) return s;
    const same = cut ? undefined : before.find((b) => b.id === s.id && b.k && !claimed.has(b.k));
    if (same?.k) {
      claimed.add(same.k);
      byId.add(s.id);
      return { ...s, k: same.k };
    }
    return { ...s, k: fresh() };
  });
  return { skills, gone: [...had.keys()].filter((k) => !claimed.has(k)), byId };
}

/** The same skill in other words? (a skill keeping its key by its id: its English name may change only a little). */
export function sameName(a: string, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return norm(a) === norm(b);
}
/** The unit that owns a skill id ("G8-U05-S3" → "G8-U05"); null when it is not an id. */
export function skillHome(id: string): string | null {
  const m = /^((?:G\d{1,2}|OL)-[A-Za-z0-9]{1,8})-S([1-9]\d?)$/.exec(id);
  return m ? m[1] : null;
}

const isName = (s: unknown, max = SKILL_NAME_MAX) => typeof s === "string" && s.trim() !== "" && s.length <= max;

/** What is wrong with a skill's Types ("" = fine): one to eight, each with both names, in words the app can draw. */
function typesProblem(s: Skill): string {
  if (s.types === undefined) return "";
  if (!Array.isArray(s.types) || !s.types.length || s.types.length > TYPES_A_SKILL) return `Skill ${s.id}: 1 to ${TYPES_A_SKILL} Types.`;
  for (const [i, t] of s.types.entries()) {
    const bad = textProblem(t?.ta, TEACH_NAME_MAX) || textProblem(t?.en, TEACH_NAME_MAX);
    if (bad) return `Skill ${s.id}, Type ${i + 1}: its Tamil and its English name (${bad}).`;
  }
  return "";
}

/**
 * What is wrong with a unit's skills ("" = fine), in plain words, before anything is saved:
 * - its own skills are "<unit>-S<n>", each once, each with a Tamil and an English name, each used by a question;
 * - every question of the book has its skills: for the whole question, or for each part the key names; three at most,
 *   none twice, the main one first;
 * - a skill of another unit must be in the app already (`known`);
 * - a skill's Types (31 Dec 2026) are 1 to 8 with both names, and a tag's Type (`t`) is one of its main skill's;
 * - the Mixed entry (`mix`) is the last one, once, only when a question needs two of the unit's own skills, and no question
 *   carries it: a question carries the skills it needs.
 */
export function skillsProblem(unitKey: string, data: MasterData, answers: KeyAnswer[] | null, file: SkillFile, known: Map<string, KnownSkill>): string {
  if (!file || !Array.isArray(file.skills) || !Array.isArray(file.tags)) return "The skills file needs skills and tags.";
  if (file.skills.length === 0) return "No skills.";
  if (file.skills.length > SKILLS_MAX) return `${file.skills.length} skills: ${SKILLS_MAX} at most in one unit.`;
  const first = firstQuestion(data);
  const last = lastQuestion(data);
  const own = new Map<string, Skill>();
  for (const [i, s] of file.skills.entries()) {
    if (!s || typeof s.id !== "string" || skillHome(s.id) !== unitKey) return `Skill "${s?.id}": this unit's skills are ${skillId(unitKey, 1)}, ${skillId(unitKey, 2)} …`;
    if (own.has(s.id)) return `Skill ${s.id} comes twice.`;
    own.set(s.id, s);
    // A skill cut from Teach's list keeps the whole of Teach's name.
    const max = s.types === undefined ? SKILL_NAME_MAX : TEACH_NAME_MAX;
    if (!isName(s.ta, max) || !isName(s.en, max)) return `Skill ${s.id} needs a Tamil name and an English name (${max} letters at most).`;
    const badTypes = typesProblem(s);
    if (badTypes) return badTypes;
    if (s.mix !== undefined) {
      if (s.mix !== true) return `Skill ${s.id}: "mix" is true, or not there.`;
      if (i !== file.skills.length - 1) return `Skill ${s.id}: Mixed is the last one, once.`;
      if (s.types !== undefined || s.eg !== undefined) return `Skill ${s.id}: Mixed has no Types and no example of its own.`;
    }
    if (s.eg !== undefined && (!Number.isInteger(s.eg) || s.eg < first || s.eg > last)) return `Skill ${s.id}: its example, question ${s.eg}, is not in this book (${first} to ${last}).`;
  }
  const key = new Map((answers ?? []).map((k) => [k.q, k]));
  const whole = new Map<number, string>();
  const parts = new Map<number, Map<string, string>>();
  for (const t of file.tags) {
    if (!t || !Number.isInteger(t.q) || t.q < first || t.q > last) return `A tag for question ${t?.q}: the book has ${first} to ${last}.`;
    if (t.x !== undefined && (!Array.isArray(t.x) || t.x.length === 0 || t.x.length > SKILLS_A_TAG - 1)) return `Question ${t.q}: ${SKILLS_A_TAG} skills at most (the main one and two more).`;
    const all = [t.s, ...(t.x ?? [])];
    for (const id of all) {
      if (typeof id === "string" && (own.has(id) || known.has(id))) continue;
      const home = typeof id === "string" ? skillHome(id) : null;
      return home && home !== unitKey ? `Question ${t.q}: skill ${id} is not in the app (tag ${home} first, or give the question a skill of this unit).` : `Question ${t.q}: skill "${id}" is not one of this unit's skills.`;
    }
    if (new Set(all).size !== all.length) return `Question ${t.q}: a skill comes twice.`;
    if (all.some((id) => own.get(id)?.mix)) return `Question ${t.q} carries Mixed: a question carries the skills it needs.`;
    if (t.t !== undefined) {
      const types = own.get(t.s)?.types?.length ?? 0;
      if (!Number.isInteger(t.t) || t.t < 1 || t.t > types) return `Question ${t.q}${t.p === undefined ? "" : ` part ${t.p}`}: skill ${t.s} has ${types ? `Types 1 to ${types}` : "no Types"}, not Type ${t.t}.`;
    }
    if (t.p === undefined) {
      if (whole.has(t.q)) return `Question ${t.q} is tagged twice.`;
      whole.set(t.q, t.s);
    } else {
      if (typeof t.p !== "string" || !t.p.trim()) return `Question ${t.q}: a part's tag needs the part's label.`;
      const labels = (key.get(t.q)?.parts ?? []).map((x) => x.p);
      if (!labels.includes(t.p)) return `Question ${t.q}: the key has no part "${t.p}"${labels.length ? ` (its parts: ${labels.join(", ")})` : " (tag the whole question)"}.`;
      const m = parts.get(t.q) ?? new Map<string, string>();
      if (m.has(t.p)) return `Question ${t.q} part ${t.p} is tagged twice.`;
      m.set(t.p, t.s);
      parts.set(t.q, m);
    }
  }
  for (let q = first; q <= last; q++) {
    const m = parts.get(q);
    if (whole.has(q) && m) return `Question ${q}: one skill for the whole question, or one for each part, not both.`;
    if (!whole.has(q) && !m) return `Question ${q} has no skill.`;
    if (m) {
      const missing = (key.get(q)?.parts ?? []).map((x) => x.p).filter((p) => !m.has(p));
      if (missing.length) return `Question ${q}: part ${missing.join(", ")} has no skill.`;
    }
  }
  const used = new Set(file.tags.flatMap((t) => [t.s, ...(t.x ?? [])]));
  for (const s of file.skills) {
    if (s.mix) {
      if (!severalSkills(unitKey, file.tags).size) return `Skill ${s.id} (${s.en}) has no question: each one needs one skill of this unit.`;
      continue;
    }
    if (!used.has(s.id)) return `Skill ${s.id} (${s.en}) has no question.`;
    // A lesson's example shows this skill first: the question's (or one part's) main skill.
    if (s.eg !== undefined && whole.get(s.eg) !== s.id && ![...(parts.get(s.eg)?.values() ?? [])].includes(s.id)) return `Skill ${s.id}: its example, question ${s.eg}, carries another skill first.`;
  }
  return "";
}

/** The questions that need two of the unit's own skills or more: the Mixed level's (31 Dec 2026). */
export function severalSkills(unitKey: string, tags: readonly SkillTag[]): Set<number> {
  const need = new Map<number, Set<string>>();
  for (const t of tags) {
    const mine = need.get(t.q) ?? new Set<string>();
    for (const id of [t.s, ...(t.x ?? [])]) if (skillHome(id) === unitKey) mine.add(id);
    need.set(t.q, mine);
  }
  return new Set([...need].filter(([, ids]) => ids.size > 1).map(([q]) => q));
}

/** The skills of a question, or of one part of it (the part's own tag first, then the whole question's), the main one first; [] = none. */
export function skillsOf(tags: readonly SkillTag[], q: number, p?: string): string[] {
  let whole: SkillTag | null = null;
  for (const t of tags) {
    if (t.q !== q) continue;
    if (t.p === undefined) whole = t;
    else if (p !== undefined && t.p === p) return [t.s, ...(t.x ?? [])];
  }
  return whole ? [whole.s, ...(whole.x ?? [])] : [];
}

/** The main skill of a question, or of one part of it; null = none. */
export function skillOf(tags: readonly SkillTag[], q: number, p?: string): string | null {
  return skillsOf(tags, q, p)[0] ?? null;
}

/**
 * How many questions carry each skill as their main one, or (`also`) only as another skill their solution uses. A
 * question with parts counts once per skill.
 */
export function skillCounts(tags: readonly SkillTag[], also = false): Map<string, number> {
  const main = new Set(tags.map((t) => `${t.s} ${t.q}`));
  const seen = new Set<string>();
  const out = new Map<string, number>();
  for (const t of tags) {
    for (const id of also ? (t.x ?? []) : [t.s]) {
      const k = `${id} ${t.q}`;
      if (seen.has(k) || (also && main.has(k))) continue;
      seen.add(k);
      out.set(id, (out.get(id) ?? 0) + 1);
    }
  }
  return out;
}
