// Learn's map as the family app draws it (src/family/map.tsx), in pure functions the tests can check: the Worlds (each
// school term, each O/L paper part, the Prediction Paper, the other syllabus's books), each Stage's state, where it sits
// on the road, the owl's line. Everything here is drawing from the server's answer (family:me): what is open, played or
// finished is the server's; nothing here decides it.

import type { FamilyMe, World } from "../lib/today";
import { flameAtRisk, levelsDone } from "../lib/today";

/** A Stage from an older server has no `book`: it has its workbook (the family app's fixWorlds, app.tsx). */
export function withBooks(me: FamilyMe): FamilyMe {
  return me.worlds.some((w) => w.book === undefined) ? { ...me, worlds: me.worlds.map((w) => (w.book === undefined ? { ...w, book: true } : w)) } : me;
}

/** A World: its key, its number, its Tamil name (the banner) and its English kicker. */
export type WorldGroup = { key: string; no: number; name: string; en: string; stages: World[] };

/** The family app's names (src/family/ui.tsx TERM_TA, PART_TA, SK_PART_TA; map.tsx PART_EN, SK_PART_EN). */
const TERM_TA: Record<number, string> = { 0: "கூடுதல்", 1: "முதலாம் தவணை", 2: "இரண்டாம் தவணை", 3: "மூன்றாம் தவணை" };
const PART_TA: Record<number, string> = { 1: "பகுதி 1A", 2: "பகுதி 1B", 3: "பகுதி 2A", 4: "பகுதி 2B" };
const SK_PART_TA: Record<number, string> = { 1: "எண்களும் அளவீடும்", 2: "அட்சரகணிதம்", 3: "கேத்திரகணிதம் · புள்ளிவிபரவியல் · நிகழ்தகவு" };
const PART_EN: Record<number, string> = { 1: "Part 1A", 2: "Part 1B", 3: "Part 2A", 4: "Part 2B" };
const SK_PART_EN: Record<number, string> = { 1: "Numbers", 2: "Algebra", 3: "Geometry & data" };

/** His map's Stages grouped as the family app groups them (map.tsx worldGroups). */
export function worldGroups(me: FamilyMe): WorldGroup[] {
  const pp = me.worlds.filter((w) => w.pp);
  const main = me.worlds.filter((w) => !w.other && !w.pp);
  const terms = [...new Set(main.map((w) => w.term ?? 0))].sort((a, b) => (a || 9) - (b || 9));
  const skOl = me.ol && main.length > 0 && main.every((w) => w.sk);
  const out: WorldGroup[] = pp.length ? [{ key: "pp", no: 1, name: "O/L Prediction Paper 2026", en: "Prediction", stages: pp }] : [];
  const first = out.length;
  out.push(
    ...terms.map((term, i) => ({
      key: `t${term}`,
      no: first + i + 1,
      name: (skOl ? SK_PART_TA[term] : me.ol ? PART_TA[term] : TERM_TA[term]) ?? `World ${i + 1}`,
      en: (skOl ? SK_PART_EN[term] : me.ol ? PART_EN[term] : term ? `Term ${term}` : "Extra") ?? "",
      stages: main.filter((w) => (w.term ?? 0) === term),
    })),
  );
  const other = me.worlds.filter((w) => w.other);
  if (other.length) {
    const own = me.ol ? (me.grade ? `Grade ${me.grade}` : "") : "O/L";
    out.push({ key: "other", no: out.length + 1, name: own || "பாடசாலை", en: own || "School", stages: other });
  }
  return out;
}

/** "WORLD 1 · TERM 2" (a kicker: English letters only). */
export const worldWords = (g: WorldGroup | undefined) => `World ${g?.no ?? 1}${g?.en ? ` · ${g.en}` : ""}`;

export type NodeState = "done" | "now" | "open" | "lock" | "soon";

/** The level to play now and the Stage the top card shows (map.tsx LearnTab). */
export function focusOf(me: FamilyMe, next: { world: World } | null): World | null {
  return next?.world ?? me.worlds.find((w) => w.now && w.book && w.open) ?? me.worlds.find((w) => w.book && w.open && !w.allDone) ?? null;
}

export function stateOf(w: World, focus: World | null): NodeState {
  if (!w.book) return "soon";
  if (focus && w.unitId === focus.unitId) return "now";
  if (w.allDone) return "done";
  return w.open ? "open" : "lock";
}

/** The unit gate (10 Nov 2026): the Stage before this one that finished below the pass mark keeps it shut (map.tsx shutBy). */
export function shutBy(me: FamilyMe, w: World): World | undefined {
  if (w.open || w.other) return undefined;
  const mine = me.worlds.filter((x) => !x.other);
  const at = mine.findIndex((x) => x.unitId === w.unitId);
  const before = at > 0 ? mine.slice(0, at).reverse().find((x) => x.book) : undefined;
  return before?.gate ? before : undefined;
}

/** What a tap on a Stage does: a word from the app, the family app's pay sheet, or the family app's Stage screen. */
export type StageTap = { k: "soon" } | { k: "lock" } | { k: "pay" } | { k: "open" };
export function tapOf(me: FamilyMe, w: World, st: NodeState): StageTap {
  if (st === "soon") return { k: "soon" };
  if (w.pay) return { k: "pay" };
  if (st === "lock" && !shutBy(me, w)) return { k: "lock" };
  return { k: "open" };
}

/** The road: where the i-th Stage of World g sits (x 0–100 % of the width, y in points), swinging left and right. */
export const STAGE_STEP = 132;
export const STAGE_HEAD = 56;
export const stagePos = (i: number, g: number) => ({ x: 50 + 25 * Math.sin(i * 1.6 + g * 1.7), y: STAGE_HEAD + i * STAGE_STEP });

/** A World's road: its stops (the Stages, then the trophy), its height, how far the purple reaches (a stop's index). */
export function roadOf(g: WorldGroup, focus: World | null) {
  const n = g.stages.length;
  const stops = g.stages.map((_, i) => stagePos(i, g.no));
  const cup = { x: stagePos(n, g.no).x, y: (stops[n - 1]?.y ?? STAGE_HEAD) + STAGE_STEP - 10 };
  const states = g.stages.map((w) => stateOf(w, focus));
  const books = g.stages.filter((w) => w.book).length;
  const finished = g.stages.filter((w) => w.book && w.allDone).length;
  const won = books > 0 && finished === books;
  let reached = states.indexOf("now");
  if (reached < 0) {
    states.forEach((s, i) => {
      if (s === "done") reached = i;
    });
    if (won) reached = n;
  }
  return { stops: [...stops, cup], height: cup.y + 64, states, books, finished, won, reached };
}

/** The road's line through its stops: the family app's curve (map.tsx roadThrough), x scaled to the width. */
export function roadPath(stops: { x: number; y: number }[], width: number): string {
  if (stops.length === 0) return "";
  const X = (x: number) => ((x * width) / 100).toFixed(1);
  let d = `M${X(stops[0].x)} ${stops[0].y}`;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    const k = (b.y - a.y) * 0.55;
    d += ` C${X(a.x)} ${a.y + k} ${X(b.x)} ${b.y - k} ${X(b.x)} ${b.y}`;
  }
  return d;
}

/** The owl's line over the map (map.tsx coachWords): today's flame first, then how close the Stage is. */
export function coachWords(me: FamilyMe, focus: World | null, n: number | null, now: number): { cheer: boolean; text: string; flame: boolean } {
  if (!me.streak.today && n !== null) {
    return me.streak.days > 0
      ? { cheer: !flameAtRisk(me.streak, now), flame: true, text: `இன்று ஒரு Level செய்தால் ${me.streak.days + 1} நாள் தொடர்! தீயை அணைய விடாதே.` }
      : { cheer: true, flame: true, text: "இன்று ஒரு Level செய்து உன் தீயை மூட்டு!" };
  }
  if (focus && n !== null) {
    const left = focus.levels.length - levelsDone(focus);
    return { cheer: true, flame: false, text: left <= 2 ? `இன்னும் ${left} Level: Stage ${focus.no} முடியப் போகிறது!` : `Stage ${focus.no}: ${left} Levels மீதம். தொடர்ந்து செல்!` };
  }
  return { cheer: false, flame: false, text: "இப்போது phone இல் செய்ய Level இல்லை. உன் தாளை வகுப்பில் கொடு." };
}

/** The family app's own label on a Stage's button (map.tsx StageNode): the app presses it to open that Stage there. */
export const stageLabel = (w: World) => `Stage ${w.no}: ${w.ta}`;
