// A Level on the phone, natively (5 Dec 2026, his ask: "when I press this button, I'm seeing the questions and
// everything, but that's not native ... please build the native page for each level"). Pure, so the tests read it:
// - which Levels the app plays itself today (part 1: every answer a box he types with the pad, Check after every
//   question); any other Level still opens the family app's page, so nothing he had is lost;
// - the 3D bar (his ask: "each question we get 1 step, but that's not good. Psychologically ... this needs to be
//   unpredictable"): one bar, no steps, no count; each question moves it by its share of the marks, the early ones
//   more (a curve), so nobody counts what is left;
// - the keys and how a key changes his answer (the family app's own pad: src/family/play.tsx NUM_KEYS, exprKeys);
// - his answer for the eye (src/family/ui.tsx pretty, mathRuns: letters of the maths in italic).
// The server marks everything (convex/family.ts checkOne, check); the phone never has an answer.

import type { FamilyLevel, FamilyLock } from "../../../convex/family";
import type { Box } from "../../../convex/lib/phone";

export type { FamilyLevel, FamilyLock };
export type LevelQ = FamilyLevel["qs"][number];

/** Every box of a question, part after part (his answers are one list a question, in this order). */
export const boxesOf = (q: LevelQ): Box[] => q.parts.flatMap((p) => p.boxes ?? []);

/** A box he types into with the pad, in part 1 (a fraction drawn as cells and every tap answer come in part 5). */
const typed = (b: Box) => (b.k === "num" || b.k === "expr") && !b.f;

/**
 * Can the app play this Level itself (part 1)? Check after every question is on; no exam clock, no pay; not a tute's
 * ladder (its teacher questions and Learn steps); every part has boxes (a teacher's part asks for a photo) and every box
 * is typed with the pad; no gift question; nothing checked one sub-question at a time on the page before.
 */
export function nativeReady(form: FamilyLevel): boolean {
  if (!form.each || form.pay || form.tm || form.n <= 0 || !form.qs.length) return false;
  if ((form.locks ?? []).some((l) => l.ps)) return false;
  return form.qs.every((q) => !q.t && !q.free && q.parts.length > 0 && q.parts.every((p) => !!p.boxes?.length && (!p.ui || p.ui.k === "fill") && p.boxes.every(typed)));
}

/** The printed question has a blank for each of his boxes (the family app's slotsFit for "fill"): his answers go inside it. */
export function fits(q: LevelQ, html: string | undefined): boolean {
  if (!html) return false;
  const has = (html.match(/\sdata-fill(?=[\s=>/])/g) ?? []).length;
  return has > 0 && has === boxesOf(q).length;
}

/** How a check went: all of it, part of it, none. */
export type Verdict = "ok" | "pt" | "no";
export const verdictOf = (l: { got: number | null; phoneGot: number; max: number }): Verdict => {
  const got = l.got ?? l.phoneGot;
  return got >= l.max ? "ok" : got > 0 ? "pt" : "no";
};

/** Each box right or not after its Check, in his list's order (the lock's parts, flattened). */
export const marksOf = (l: FamilyLock): (boolean | null)[] => l.ok.flatMap((p) => (p === null ? [null] : p));

// ---- The 3D bar ----

/** Where the bar starts (a little filled already: begun is half done) and how it curves. */
export const BAR_START = 0.06;
const BAR_CURVE = 0.78;

/**
 * How full the bar is (0–1): the checked questions' share of the Level's marks, on a curve that moves early questions
 * more. Every Check moves it a different amount (marks differ, the curve flattens), and it is full exactly at the end.
 */
export function barOf(form: FamilyLevel, locks: Record<number, FamilyLock>): number {
  const total = form.qs.reduce((s, q) => s + Math.max(1, q.max), 0);
  if (!total) return 0;
  const done = form.qs.reduce((s, q) => s + (locks[q.q] ? Math.max(1, q.max) : 0), 0);
  if (done >= total) return 1;
  if (!done) return BAR_START;
  return BAR_START + (1 - BAR_START) * Math.pow(done / total, BAR_CURVE);
}

/** Right in a row from the last checked question back (the bar glows gold from 3). */
export const HOT_RUN = 3;

/** The XP he has made in this Level so far (his marks; a question that came back pays only when all of it is right). */
export function bankOf(form: FamilyLevel, locks: Record<number, FamilyLock>): number {
  return form.qs.reduce((s, q) => {
    const l = locks[q.q];
    if (!l) return s;
    if (q.re) return s + ((l.got ?? 0) >= l.max ? (q.rb ?? 0) : 0);
    return s + (l.got ?? l.phoneGot);
  }, 0);
}

/** The first question not checked yet (from `from`), or -1 when every one is. */
export function nextOpen(form: FamilyLevel, locks: Record<number, FamilyLock>, from = 0): number {
  for (let i = from; i < form.qs.length; i++) if (!locks[form.qs[i].q]) return i;
  for (let i = 0; i < from; i++) if (!locks[form.qs[i].q]) return i;
  return -1;
}

// ---- The pad (the family app's own keys, letter for letter: src/family/play.tsx) ----

export const NUM_KEYS = ["7", "8", "9", "⌫", "4", "5", "6", "/", "1", "2", "3", "-", ".", "0", " ", "→"];
/**
 * The pad of an answer in letters: v = the box's letters in the alphabet's order (one, or 2–3 since 5 Nov 2026). Every
 * key keeps its place: the 1st letter where the one-letter pad has it; a 2nd and 3rd letter take × and /'s places
 * (letters side by side multiply: 6xy needs no ×).
 */
export const exprKeys = (v: string, eq = false, power = false) => {
  const [a, b, c] = [...v];
  // A number in index form (no letter, 10 Nov 2026: 7³, 2⁶ × 3³): □ⁿ where the letter would be, × and / as always.
  const keys = ["7", "8", "9", "⌫", "4", "5", "6", a ?? "^", "1", "2", "3", "+", "0", "(", ")", "-", b ?? "*", c ?? "/", "^2"];
  // An equation (10 Nov 2026): "=" takes →'s place and → a row of its own under it: every other key stays put. A power
  // above 2 (x⁶, (2ab)³) puts □ⁿ there the same way (its exponent's digits follow it).
  const more = [...(eq ? ["="] : []), ...(power && a ? ["^"] : [])];
  return [...keys, ...more, "→"];
};
export const KEY_LABEL: Record<string, string> = { "-": "−", "*": "×", "^2": "x²", "^": "□ⁿ", " ": "␣", "⌫": "⌫", "→": "→" };

/** The keys for a box (none: only → works). */
export const keysOf = (b: Box | null): string[] => (b?.k === "expr" ? exprKeys(b.v, !!b.eq, !!b.p) : NUM_KEYS);

/** A key on his answer (as the family app's pad: ⌫ takes a whole "^2"; 30 letters at most). */
export function typeKey(cur: string, k: string): string {
  if (k === "⌫") return cur.endsWith("^2") ? cur.slice(0, -2) : cur.slice(0, -1);
  if (cur.length >= 30) return cur;
  return cur + k;
}

// ---- His answer for the eye (src/family/ui.tsx, letter for letter) ----

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** "x^6" → "x⁶" (any power: 10 Nov 2026, Indices); a "^" he just typed waits for its digits. */
export const pretty = (s: string) =>
  s
    .replace(/\^(\d+)/g, (_, d: string) => [...d].map((x) => SUP[x]).join(""))
    .replace(/\*/g, "×")
    .replace(/-/g, "−");

/** A unit written after a number ("44 cm", "42 m"): upright, never a letter of the maths. */
const UNIT_AFTER = /^(mm|cm|km|kg|mg|ml|min|rs|g|m|l|h|s)$/i;

/** Text cut into runs, true = letters of the maths (in italic, as the printed book sets them). */
export function mathRuns(s: string): [string, boolean][] {
  const parts = s.split(/([A-Za-z]+)/);
  const out: [string, boolean][] = [];
  parts.forEach((p, i) => {
    if (!p) return;
    const unit = UNIT_AFTER.test(p) && /\d\s$/.test(parts[i - 1] ?? "");
    const label = /^[ivx]+$/i.test(p) && (parts[i + 1] ?? "").startsWith(")");
    out.push([p, i % 2 === 1 && !unit && !label]);
  });
  return out;
}

// ---- The owl's words after a Check (the family app's verdict sheet, src/family/play.tsx) ----

export function verdictWords(v: Verdict, l: FamilyLock, q: LevelQ, run: number): { title: string; line: string } {
  if (v === "ok") return { title: q.re ? "வென்றுவிட்டாய்!" : "சரியான விடை!", line: q.re ? "பழைய கேள்வியை இப்போது சரியாகச் செய்தாய்." : run >= 2 ? `${run} சரி தொடர்ச்சியாக. அப்படியே தொடர்!` : "அருமை! அப்படியே தொடர்." };
  const got = l.got ?? l.phoneGot;
  return { title: v === "pt" ? "பாதி சரி!" : "பரவாயில்லை!", line: `${v === "pt" ? `${got} / ${l.max}. ` : "இந்த விடை சரியில்லை. "}${q.re ? "வகுப்பில் ஆசிரியர் விளக்குவார்." : "இது பின்னர் மீண்டும் வரும்: அப்போது வெல்!"}` };
}
