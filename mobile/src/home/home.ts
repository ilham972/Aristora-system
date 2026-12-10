// Learn as Home (5 Dec 2026, his ask: "remove the home page ... make the learn page as the home page", the units "with
// illustration ... exactly like Brilliant", "the small card below ... so they don't have to press again inside the
// map", the terms as a filter, "as a default ... the term that what is lastly they did"). Pure: what the chips say,
// where Learn opens, and what each Stage's card says and does, from the server's answer (family:me) only. Nothing here
// decides what is open or played: the server did.

import type { FamilyMe, World } from "../lib/today";
import type { StageLesson, StageLessons } from "../stage/layout";
import { levelsDone, nextPlay } from "../lib/today";
import { coachWords, focusOf, shutBy, withBooks, worldGroups, type WorldGroup } from "./map";

export type { WorldGroup };

const PART_SHORT: Record<number, string> = { 1: "1A", 2: "1B", 3: "2A", 4: "2B" };
const SK_SHORT: Record<number, string> = { 1: "Numbers", 2: "Algebra", 3: "Geometry" };

/** A World's chip: short, English game words (World 1, 1A, Prediction). */
export function chipOf(me: FamilyMe, g: WorldGroup): string {
  if (g.key === "pp") return "Prediction";
  if (g.key === "other") return g.en || "More";
  const term = g.stages[0]?.term ?? 0;
  const skOl = me.ol && g.stages.every((w) => w.sk);
  if (skOl) return SK_SHORT[term] ?? `World ${g.no}`;
  if (me.ol) return PART_SHORT[term] ?? `World ${g.no}`;
  return `World ${g.no}`;
}

/** Every Stage of the World done (the chip's ✓). */
export const worldDone = (g: WorldGroup) => g.stages.some((w) => w.book) && g.stages.every((w) => !w.book || w.allDone);

/**
 * Where Learn opens (his rule: the World of what he did last): the Stage he last played or opened, kept on the phone,
 * while it is still on his map and not finished; else the Stage of his next Level (his Stage now first: the family
 * app's Continue); else the first Stage of his first World.
 */
export function startOf(me: FamilyMe, groups: WorldGroup[], last: string | null): { g: number; i: number } {
  const at = (unitId: string | undefined) => {
    if (!unitId) return null;
    for (let g = 0; g < groups.length; g++) {
      const i = groups[g].stages.findIndex((w) => w.unitId === unitId);
      if (i >= 0) return { g, i };
    }
    return null;
  };
  const kept = last ? me.worlds.find((w) => w.unitId === last) : undefined;
  if (kept && !kept.allDone) {
    const p = at(kept.unitId);
    if (p) return p;
  }
  const focus = focusOf(me, nextPlay(me));
  return at(focus?.unitId) ?? (kept ? at(kept.unitId) : null) ?? { g: 0, i: 0 };
}

/** Where a World opens when he picks its chip: its Stage he is on, else its first unfinished open one, else its first. */
export function openIn(me: FamilyMe, g: WorldGroup): number {
  const focus = focusOf(me, nextPlay(me));
  const f = focus ? g.stages.findIndex((w) => w.unitId === focus.unitId) : -1;
  if (f >= 0) return f;
  const open = g.stages.findIndex((w) => w.book && w.open && !w.allDone);
  return open >= 0 ? open : 0;
}

export type LevelState = World["levels"][number]["s"];
type Lv = World["levels"][number];

/** A Level's name on the road and the card (the book's own: "3", "3·2"; a tute's ladder its letter's number). */
export const lvName = (l: Lv) => String(l.nm ?? l.d ?? l.n);

/** The family app's words for a Level's state (map.tsx STATE_WORDS), shortened where a card has little room. */
export const STATE_WORDS: Record<LevelState, string> = {
  done: "Done ✓",
  check: "phone சரிபார்த்தது: ஆசிரியர் உன் தாளைப் பார்ப்பார்",
  class: "ஆசிரியரிடம் உள்ளது",
  pre: "app க்கு முன் முடித்தது",
  play: "Now",
  later: "முந்தைய Level ஐ முடி",
};

/** The label over a Stage's name: "STAGE 4 · NOW", "STAGE 3 · ✓", "STAGE 6 · SOON". */
export type Tag = { text: string; tone: "brand" | "gold" | "done" | "grey" };
export function tagOf(me: FamilyMe, w: World, focus: World | null): Tag {
  const no = w.pp ? "PAPER" : `STAGE ${w.no}`;
  if (!w.book) return { text: `${no} · SOON`, tone: "grey" };
  if (w.pay) return { text: `${no} · 🔒`, tone: "grey" };
  if (w.allDone) return { text: `${no} · DONE ✓`, tone: "done" };
  if (focus && focus.unitId === w.unitId) return { text: `${no} · NOW`, tone: "gold" };
  if (!w.open) return { text: `${no} · 🔒`, tone: "grey" };
  const d = levelsDone(w);
  return { text: d > 0 ? `${no} · ${d}/${w.levels.length}` : no, tone: "brand" };
}

/** One row of a Stage's card: a Level (or the Stage's end). */
export type Row = { key: string; n: number | null; name: string; sub: string; look: "now" | "next" | "done" | "wait" | "lock" | "end"; xp?: string };

/** What the card's button does. */
export type Act =
  | { k: "start"; n: number; label: string }
  | { k: "book"; n: number; label: string }
  | { k: "map" }
  | { k: "stage"; unitId: string; no: number }
  | { k: "pay" }
  | { k: "cert" }
  | { k: "redo"; redo: number };

/** A Stage's card under its picture (Brilliant's "small card": his next Level and the one after it, and START). */
export type Card = {
  kind: "play" | "done" | "lock" | "soon" | "pay" | "wait" | "paper";
  rows: Row[];
  note: string | null;
  act: Act | null;
  /** A second, quieter way in (the map). */
  map: boolean;
  /** Something waiting on him in this Stage: photos to send, a teacher's answer (its Level's book). */
  flag: { n: number; text: string } | null;
};

const rowOf = (l: Lv, look: Row["look"]): Row => ({
  key: String(l.n),
  n: l.n,
  name: `Level ${lvName(l)}`,
  sub: look === "now" ? `${l.max} XP` : l.got !== undefined ? `${l.got}/${l.max} XP` : l.s === "later" ? "" : STATE_WORDS[l.s],
  look,
  ...(l.got !== undefined ? { xp: `${l.got}/${l.max}` } : {}),
});

/** The Stage before this one with a workbook (the one to finish first). */
function before(me: FamilyMe, w: World): World | undefined {
  const mine = me.worlds.filter((x) => !x.other && !x.pp);
  const at = mine.findIndex((x) => x.unitId === w.unitId);
  return at > 0 ? mine.slice(0, at).reverse().find((x) => x.book) : undefined;
}

export function cardOf(me: FamilyMe, w: World): Card {
  const base = { rows: [] as Row[], note: null as string | null, act: null as Act | null, map: true, flag: null as Card["flag"] };
  // Photos still to send, or a teacher's answer he hasn't opened: its Level's book (the family app's tags on the road).
  const owe = w.levels.find((l) => (l.ph ?? 0) > 0) ?? w.levels.find((l) => (l.nw ?? 0) > 0);
  const flag = owe ? { n: owe.n, text: (owe.ph ?? 0) > 0 ? `📷 Level ${lvName(owe)}: ${owe.ph} படங்கள் அனுப்ப வேண்டும்` : `💬 Level ${lvName(owe)}: ஆசிரியரின் பதில்` } : null;

  if (!w.book) return { ...base, kind: "soon", map: false, note: "இந்த Stage விரைவில் app இல் வரும். அதுவரை வகுப்பில் செய்." };
  if (w.pay) return { ...base, kind: "pay", note: "Rs 500 செலுத்தினா இந்த Stage திறக்கும்.", act: { k: "pay" } };
  if (!w.open) {
    const shut = shutBy(me, w);
    if (shut) {
      return {
        ...base,
        kind: "lock",
        note: `Stage ${shut.no} இல் 75% வேண்டும் (உனக்கு ${shut.gate?.pct ?? 0}%).`,
        act: { k: "stage", unitId: shut.unitId, no: shut.no },
      };
    }
    const prev = before(me, w);
    return {
      ...base,
      kind: "lock",
      note: "இந்த Stage பூட்டப்பட்டுள்ளது: முன்னுள்ள Stage ஐ முடி, அல்லது வகுப்பில் கேள்.",
      act: prev ? { k: "stage", unitId: prev.unitId, no: prev.no } : null,
    };
  }
  if (w.allDone) {
    const marked = w.levels.filter((l) => l.got !== undefined);
    const got = marked.reduce((a, l) => a + (l.got ?? 0), 0);
    const max = marked.reduce((a, l) => a + l.max, 0);
    const pct = max ? Math.round((got / max) * 100) : null;
    const end: Row = { key: "end", n: null, name: `Stage ${w.no} முடிந்தது!`, sub: `${w.levels.length} Levels${max ? ` · ${got}/${max} XP` : ""}${pct !== null ? ` · ${pct}%` : ""}`, look: "end" };
    if (w.gate) {
      return {
        ...base,
        kind: "done",
        rows: [end],
        flag,
        note: `அடுத்த Stage திறக்க 75% வேண்டும். உனக்கு ${w.gate.pct}%.${w.gate.cls > 0 ? ` ${w.gate.cls} கேள்விகள்: வகுப்பில் விளக்கம்.` : ""}`,
        act: w.gate.redo > 0 ? { k: "redo", redo: w.gate.redo } : null,
      };
    }
    return { ...base, kind: "done", rows: [end], flag, act: { k: "cert" } };
  }
  const i = w.levels.findIndex((l) => l.s === "play");
  if (i >= 0 && w.phone) {
    const l = w.levels[i];
    const next = w.levels[i + 1];
    const rows = [rowOf(l, "now"), next ? rowOf(next, "next") : { key: "cup", n: null, name: "FINAL 🏆", sub: "இதுவே கடைசி Level", look: "end" as const }];
    return { ...base, kind: "play", rows, flag, act: { k: "start", n: l.n, label: lvName(l) } };
  }
  if (i >= 0 && !w.phone) {
    const l = w.levels[i];
    return { ...base, kind: "paper", rows: [rowOf(l, "wait")], flag, note: "இந்த Stage விரைவில் phone இல்: இப்போது தாளை வகுப்பில் கொடு.", act: { k: "map" } };
  }
  // Nothing to play now: what waits (with the teacher, checked by the phone), then what comes after it.
  const waiting = [...w.levels].reverse().find((l) => l.s === "class" || l.s === "check");
  const after = waiting ? w.levels[w.levels.indexOf(waiting) + 1] : undefined;
  const rows = waiting ? [rowOf(waiting, "wait"), ...(after ? [rowOf(after, "next")] : [])] : [];
  const home = waiting?.hm ? { k: "book" as const, n: waiting.n, label: lvName(waiting) } : null;
  return { ...base, kind: "wait", rows, flag, note: rows.length ? null : "உன் ஆசிரியர் வகுப்பில் அடுத்த Level ஐத் தருவார்.", act: home ?? { k: "map" } };
}

/**
 * His map (an older server's Stages without `book` have their workbook: withBooks), its Worlds in the chips' order, his
 * Stage now (focus), and the owl's line on the card while today's flame isn't lit (the old map's coach: "do one Level
 * today ... don't let the flame go out").
 */
export function learnView(raw: FamilyMe, now: number) {
  const me = withBooks(raw);
  const groups = worldGroups(me);
  const next = nextPlay(me);
  const focus = focusOf(me, next);
  const coach = coachWords(me, focus, next?.n ?? null, now);
  return { me, groups, focus, flame: !me.streak.today && coach.flame ? coach.text : null };
}

/**
 * The lesson on Learn's card (5 Dec 2026): the one right before his Level now (the card's START), not finished yet; none
 * on a card without START (done, locked, soon, pay, paper). Optional, his rule: START still goes straight to the Level.
 */
export function cardLesson(w: World, ls: StageLessons | null): StageLesson | null {
  const now = w.levels.find((l) => l.s === "play");
  if (!ls || !now || !w.book || !w.open || !w.phone || w.pay || now.pay) return null;
  return ls.at.find((x) => x.n === now.n && !x.done) ?? null;
}
