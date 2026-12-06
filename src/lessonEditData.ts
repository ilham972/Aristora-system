// The rules of a lesson's Edit (6 Dec 2026; the sheet: src/lessonEdit.tsx): when each line plays, its feelings, where a
// new feeling may go, and the problem with a changed line as he types (the server's own editScript, then THE check).

import { parseLine, type Script, type Step } from "../convex/lib/lessonCore";
import { editScript, LINE_CHARS_MAX } from "../convex/lib/lessons";

/** The feelings to pick (the voice reads them in English), his lessons' own first; any other can be typed. */
export const FEELINGS: readonly (readonly [string, string])[] = [
  ["warm", "🤗"],
  ["happy", "😊"],
  ["excited", "🤩"],
  ["curious", "🤔"],
  ["intrigued", "🧐"],
  ["confident", "😎"],
  ["proud", "🥳"],
  ["satisfied", "😌"],
  ["surprised", "😮"],
  ["playfully", "😜"],
  ["mischievously", "😏"],
  ["thoughtful", "💭"],
  ["gently", "🕊️"],
  ["encouraging", "💪"],
  ["laughs", "😂"],
  ["whispers", "🤫"],
];
export const faceOf = (t: string) => FEELINGS.find(([n]) => n === t)?.[1] ?? "🎭";

export type Role = { step: number; kind: "say" | "right" | "miss" | "wrong" | "show"; what?: string };

/** What a usual mistake answered, in words: his boxes' answers, the chip he picked, the cell he tapped. */
function missWhat(st: Step, is: unknown): string {
  if (st.ask?.k === "pick" && typeof is === "number") return st.ask.opts[is] ?? String(is);
  if (is && typeof is === "object") return Object.values(is as Record<string, string>).join(" · ");
  return String(is);
}

/** When each line plays: line id → its places in the lesson (step 1 = the first). */
export function rolesOf(s: Pick<Script, "steps">): Map<string, Role[]> {
  const out = new Map<string, Role[]>();
  const add = (id: string | undefined, r: Role) => {
    if (!id) return;
    out.set(id, [...(out.get(id) ?? []), r]);
  };
  s.steps.forEach((st, k) => {
    const step = k + 1;
    add(st.say, { step, kind: "say" });
    add(st.right, { step, kind: "right" });
    for (const m of st.miss ?? []) add(m.say, { step, kind: "miss", what: missWhat(st, m.is) });
    add(st.wrong, { step, kind: "wrong" });
    add(st.show, { step, kind: "show" });
  });
  return out;
}

/** A place in words, for him. */
export function roleWords(r: Role): string {
  if (r.kind === "say") return r.step === 1 ? "the first line" : "the step's line";
  if (r.kind === "right") return "✓ when he is right";
  if (r.kind === "miss") return `✗ when he answers ${r.what}`;
  if (r.kind === "wrong") return "↻ another wrong answer";
  return "◉ the answer shown";
}

/** The feelings in a line: each one's name and where it starts. */
export function tagsIn(text: string): { name: string; at: number }[] {
  const out: { name: string; at: number }[] = [];
  for (const m of text.matchAll(/\[([^\][{}|]{1,30})\]/g)) out.push({ name: m[1].trim(), at: m.index ?? 0 });
  return out;
}

/** Where a new feeling may go near the cursor: before the word it is in, and never inside a {shown|spoken} group. */
export function feelingSpot(text: string, at: number): number {
  let i = Math.max(0, Math.min(text.length, at));
  const open = text.lastIndexOf("{", i - 1);
  if (open >= 0 && text.indexOf("}", open) >= i) i = open;
  while (i > 0 && !/[\s}\]]/.test(text[i - 1])) i--;
  return i;
}

/** The line with a feeling changed (at = where a feeling starts; name null = take it out), or one added at `spot`. */
export function withFeeling(text: string, name: string | null, at: number | null, spot = 0): string {
  let next: string;
  if (at !== null) {
    const m = /^\[[^\][{}|]{1,30}\]\s?/.exec(text.slice(at));
    next = text.slice(0, at) + (name ? `[${name}] ` : "") + text.slice(at + (m ? m[0].length : 0));
  } else {
    if (!name) return text;
    const i = feelingSpot(text, spot);
    next = `${text.slice(0, i)}[${name}] ${text.slice(i)}`;
  }
  return next.replace(/ {2,}/g, " ").replace(/^ /, "");
}

export const squeeze = (s: string) => s.replace(/\s+/g, " ").trim();

export type Draft = { v: number; ta: Record<string, string> };
const draftKey = (id: string) => `aristora.lessonEdit.${id}`;
export function readDraft(id: string): Draft | null {
  try {
    const x = JSON.parse(localStorage.getItem(draftKey(id)) ?? "null") as Draft | null;
    return x && typeof x.v === "number" && x.ta && typeof x.ta === "object" ? x : null;
  } catch {
    return null;
  }
}
export function writeDraft(id: string, d: Draft | null) {
  try {
    if (!d || !Object.keys(d.ta).length) localStorage.removeItem(draftKey(id));
    else localStorage.setItem(draftKey(id), JSON.stringify(d));
  } catch {
    /* a phone that keeps nothing: the changes live until the sheet closes */
  }
}

/** The problem with one changed line as he types (the same checks as the server's, line by line), or "". */
export function lineProblem(script: Script, id: string, text: string): string {
  const r = editScript(script, [{ id, ta: text }]);
  if ("error" in r) {
    const t = r.error.replace(/^Line \S+( \(step \d+\))?: /, "");
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const t = squeeze(text);
  if (!t) return "Write something: a line can't be empty.";
  if (t.length > LINE_CHARS_MAX) return `${LINE_CHARS_MAX} letters at most (now ${t.length}).`;
  try {
    if (!parseLine(t).words.length) return "It says nothing: only feelings.";
  } catch {
    /* editScript said it */
  }
  return "";
}
