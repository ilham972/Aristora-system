// The race's rules on the phone (6 Dec 2026, Race native: his ask "make race page as a native page ... so that will
// become very fast"). The family app's race tab (src/family/raceTab.tsx) makes its three lists from the server's answer
// (family:board): This week in his grade, All time in his grade, the GOAT (every grade, all time). The phone does the
// same, with the server's own list rules copied below letter for letter (mobile/tests/race.test.ts finds every block in
// convex/lib/race.ts; Metro can't reach files outside mobile/). After changing one of them on the server, copy it here.
// Then the page's own words, the web's own (raceTab.tsx, board.tsx), pure and tested. Nothing here imports Reanimated.

import type { FamilyBoard } from "../../../convex/family";
import type { Cup, Placed, RaceRow } from "../../../convex/lib/race";

export type { Cup, Placed, RaceRow };
export type Board = FamilyBoard;

// ---- copied from convex/lib/race.ts, letter for letter ----

const byXp = (key: (r: RaceRow) => number) => (a: RaceRow, b: RaceRow) => key(b) - key(a) || a.n.localeCompare(b.n);

/** Equal XP share a place (1, 2, 2, 4); rows in order, best first. */
function places(rows: RaceRow[], key: (r: RaceRow) => number): Map<string, number> {
  const out = new Map<string, number>();
  rows.forEach((r, i) => out.set(r.id, i > 0 && key(r) === key(rows[i - 1]) ? out.get(rows[i - 1].id)! : i + 1));
  return out;
}

/** A list (one grade, or everyone) in race order: XP this week, then name; the ones on 0 XP last, with no place. */
export function placed(rows: RaceRow[]): Placed[] {
  const racing = rows.filter((r) => r.xp > 0).sort(byXp((r) => r.xp));
  const now = places(racing, (r) => r.xp);
  const before = rows.filter((r) => r.y > 0).sort(byXp((r) => r.y));
  const then = places(before, (r) => r.y);
  const out: Placed[] = racing.map((r) => {
    const was = then.get(r.id);
    const rank = now.get(r.id)!;
    return { r, rank, move: was === undefined ? "new" : was === rank ? null : was - rank };
  });
  for (const r of rows.filter((x) => x.xp <= 0).sort((a, b) => a.n.localeCompare(b.n))) out.push({ r, rank: null, move: null });
  return out;
}

/** Last week's champions of a list: the most XP last week (ties share it); nobody when nobody made XP. */
export function champsOf(rows: RaceRow[]): Set<string> {
  const best = Math.max(0, ...rows.map((r) => r.p));
  return new Set(best > 0 ? rows.filter((r) => r.p === best).map((r) => r.id) : []);
}

/** The ones he passes next: the row above him in his list and the XP it takes (null at the top or before he starts). */
export function passOf(list: Placed[], me: string): { above: Placed | null; gap: number } {
  const i = list.findIndex((x) => x.r.id === me);
  if (i < 0) return { above: null, gap: 0 };
  const mine = list[i];
  // Not started: the last one racing is the one to pass (1 XP more than him).
  const above = mine.rank === null ? ([...list].reverse().find((x) => x.rank !== null) ?? null) : list.slice(0, i).reverse().find((x) => x.r.xp > mine.r.xp) ?? null;
  return { above, gap: above ? above.r.xp - mine.r.xp + 1 : 0 };
}

/** The grades of ARISTORA (the O/L students are in Grade 10 or 11). */
export const RACE_GRADES = [6, 7, 8, 9, 10, 11];

/**
 * The grade cup: the share of each grade that made XP this week (`xp`), or last week (`p`), best first (then more
 * students, then the lower grade). Only grades with students.
 */
export function cupOf(rows: RaceRow[], week: "now" | "last" = "now"): Cup[] {
  const out: Cup[] = [];
  for (const g of RACE_GRADES) {
    const mine = rows.filter((r) => r.g === g);
    if (!mine.length) continue;
    // XP from Levels and class work: Us's XP (comments, answers on Us) never makes a student "learned" for the cup.
    out.push({ g, n: mine.filter((r) => (week === "now" ? r.xp - (r.u ?? 0) : r.p - (r.up ?? 0)) > 0).length, of: mine.length });
  }
  return out.sort((a, b) => b.n / b.of - a.n / a.of || b.n - a.n || a.g - b.g);
}

/** "18 of 20" as a whole percentage. */
export const cupPct = (c: Cup) => (c.of ? Math.round((c.n / c.of) * 100) : 0);

/** His XP ever (0 on a row from a server before 8 Nov 2026). */
export const everOf = (r: Pick<RaceRow, "t">): number => r.t ?? 0;

/**
 * A list by XP ever (the all-time lists): the week's places and moves, on XP ever (each row's `xp` is then his XP ever;
 * yesterday's = XP ever less what came today). Nobody with 0 XP ever gets a place.
 */
export function placedEver(rows: RaceRow[]): Placed[] {
  return placed(rows.map((r) => ({ ...r, xp: everOf(r), y: Math.max(0, everOf(r) - Math.max(0, r.xp - r.y)) })));
}

/** The GOAT: the most XP ever in all of ARISTORA (equal XP: the name, as every list); null before anyone learned. */
export function goatOf<T extends { n: string; t?: number }>(rows: T[]): T | null {
  let best: T | null = null;
  for (const r of rows) {
    const t = r.t ?? 0;
    if (t <= 0) continue;
    if (!best || t > (best.t ?? 0) || (t === (best.t ?? 0) && r.n.localeCompare(best.n) < 0)) best = r;
  }
  return best;
}

// ---- end of the copy ----

// ---- copied from src/family/board.tsx, letter for letter ----

const WEEK_MS = 7 * 24 * 60 * 60_000;

/** "4d 6h" until Monday 00:00 (Sri Lanka). */
export function endsIn(since: number, now: number): string {
  const left = Math.max(0, since + WEEK_MS - now);
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor((left % 86_400_000) / 3_600_000);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h` : `${Math.max(1, Math.ceil(left / 60_000))} min`;
}

// ---- end of the copy ----

/** This week in his grade (the default), all time in his grade, or the GOAT (all of ARISTORA, all time). */
export type RaceList = "week" | "ever" | "goat";
export const RACE_LISTS: [RaceList, string][] = [
  ["week", "This week"],
  ["ever", "All time"],
  ["goat", "GOAT"],
];

/** The list he picked last time (kept per child as the web's `raceList2`): This week unless he picked another. */
export const listOf = (k: unknown): RaceList => (k === "ever" || k === "goat" ? k : "week");

/** A list's rows: his grade's, or everyone's for the GOAT (raceTab.tsx rowsOf). */
export function rowsOf(b: Board, list: RaceList): RaceRow[] {
  return list === "goat" ? b.rows : b.rows.filter((r) => r.g !== null && r.g === b.grade);
}

/** A list in its order: by XP this week, or by XP ever. */
export const rankOf = (rows: RaceRow[], list: RaceList): Placed[] => (list === "week" ? placed(rows) : placedEver(rows));

/** "2,140" (the web's toLocaleString("en"), without Intl). */
export const num = (n: number): string => {
  const s = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return n < 0 ? `-${s}` : s;
};

/** His first name ("Hana K" → "Hana"). */
export const firstName = (name: string) => name.split(" ")[0];

/**
 * Everything the page shows for one list, worked out once (raceTab.tsx BoardTab): the rows in order with his own photo
 * on his own row, the podium (or the GOAT's card), the rest, the ones not started, his place, the GOAT, the crowns.
 */
export type RaceView = {
  list: RaceList;
  shown: Placed[];
  /** The top three (the podium), or the GOAT alone (his own card) on the GOAT list. */
  head: Placed[];
  rest: Placed[];
  notYet: Placed[];
  mine: Placed | null;
  above: Placed | null;
  gap: number;
  first: boolean;
  goat: string | null;
  crowns: Set<string>;
  /** Each name with its grade (the GOAT list: every grade). */
  grades: boolean;
};

export function viewOf(b: Board, list: RaceList, myPic?: string | null): RaceView {
  const rows = rowsOf(b, list);
  const ranked = rankOf(rows, list);
  const me = b.you;
  // His own row shows his own photo (even one waiting for the OK): it is his phone.
  const shown = ranked.map((x) => (x.r.id === me && myPic ? { ...x, r: { ...x.r, pic: myPic } } : x));
  const placedRows = shown.filter((x) => x.rank !== null);
  const goatList = list === "goat";
  const head = goatList ? placedRows.slice(0, 1) : placedRows.slice(0, 3);
  const mine = ranked.find((x) => x.r.id === me) ?? null;
  const { above, gap } = passOf(ranked, me);
  return {
    list,
    shown,
    head,
    rest: placedRows.slice(head.length),
    notYet: shown.filter((x) => x.rank === null),
    mine,
    above,
    gap,
    first: !!mine && mine.rank === 1,
    goat: goatOf(b.rows)?.id ?? null,
    crowns: list === "week" ? champsOf(rows) : new Set<string>(),
    grades: goatList,
  };
}

/** The line over the title: "THIS WEEK · GRADE 8", "ALL TIME · ARISTORA", "ALL TIME · GRADE 8" (shown in capitals). */
export function kickerOf(list: RaceList, grade: number | null): string {
  const g = grade ? `Grade ${grade}` : "My grade";
  return list === "week" ? `This week · ${g}` : list === "goat" ? "All time · ARISTORA" : `All time · ${g}`;
}

/** The line under the title. */
export function subOf(b: Board | null, list: RaceList, now: number): string {
  if (!b) return "…";
  return list === "week" ? `Ends in ${endsIn(b.since, now)}` : list === "goat" ? "Every grade · XP ever" : "XP ever · never resets";
}

/** The owl's mood on the page (the web's OwlBadge): cool at #1, strong while racing, happy before he starts. */
export const owlOf = (v: RaceView | null): "cool" | "strong" | "happy" => (v?.first ? "cool" : v?.mine?.rank ? "strong" : "happy");

/**
 * What he does next, in one line (the web's `say`): a Level to join, keep the top, or the XP that passes the one above
 * him. `b` = the bold part; `top` = a violet line (he leads), else pink. Null: nothing to say.
 */
export type PassLine = { pre: string; b?: string; post?: string; top?: boolean };
export function passLine(v: RaceView): PassLine | null {
  const { mine, list, first, above, gap } = v;
  if (!mine) return null;
  if (mine.rank === null) return { pre: list === "week" ? "ஒரு Level செய்: நீயும் இந்த வார race இல் சேர்வாய்!" : "ஒரு Level செய்: உன் முதல் XP இங்கே என்றும் இருக்கும்!" };
  if (list === "goat" && first) return { pre: "நீ தான் ARISTORA வின் GOAT! யாரும் முந்த விடாதே.", top: true };
  if (first) return { pre: "நீ முதலிடத்தில்! இதைக் காப்பாற்று.", top: true };
  const top = v.shown.find((x) => x.rank !== null);
  if (list === "goat" && top) return { pre: "GOAT ஆக இன்னும் ", b: `${num(top.r.xp - mine.r.xp + 1)} XP`, post: "!" };
  return above && gap > 0 ? { pre: "இன்னும் ", b: `${num(gap)} XP`, post: ` எடுத்தால் ${firstName(above.r.n)} ஐ முந்துவாய்!` } : null;
}

/** Nobody racing yet in this list. */
export const noneWords = (list: RaceList) => (list === "week" ? "இந்த வாரம் இன்னும் யாரும் இல்லை. நீ முதலாவதாக வா!" : "இன்னும் யாரும் இல்லை. நீ முதலாவதாக வா!");

/** The page's last line: what this list is (and, this week, the crown and Monday's coins). */
export function footOf(list: RaceList, crowns: number, wc: number): string {
  if (list === "goat") return "எல்லா grade உம், எல்லா நாளும்: அதிக XP எடுத்தவர் GOAT. யாராவது முந்தினால் GOAT அவருக்குப் போகும்.";
  if (list === "ever") return "நீ எடுத்த ஒவ்வொரு XP உம் இங்கே: இது என்றும் குறையாது.";
  return `${crowns > 0 ? "👑 = கடந்த வார முதலிடம். " : ""}${wc > 0 ? `திங்கள்: ஒவ்வொரு grade இன் முதலிடத்துக்கு ${num(wc)} coins (கடந்த வாரம் வென்றவர் தவிர: அடுத்தவருக்கு). ` : ""}புதிய வாரம், எல்லோருக்கும் புதிய வாய்ப்பு. உன் XP எல்லாம் All time இல் என்றும் இருக்கும்.`;
}

/** ▲2 (up two since yesterday), ▼1, ▲ (new in the list today), or nothing. */
export function moveOf(m: Placed["move"]): { t: string; up: boolean; label: string } | null {
  if (m === null || m === 0) return null;
  if (m === "new") return { t: "▲", up: true, label: "New today" };
  return m > 0 ? { t: `▲${m}`, up: true, label: `Up ${m} since yesterday` } : { t: `▼${-m}`, up: false, label: `Down ${-m} since yesterday` };
}

/** Who is online now (the beat's answer): ids online, and the ones inside a Level with their Stage. */
export type Live = { show: boolean; on: string[]; study: Record<string, number> };

/**
 * Studying now and Online (raceTab.tsx OnlineNow): everyone inside a Level this minute (with the Stage), then everyone
 * else in the app; himself first, then his grade, then more XP. Nothing while the owner's switch is off.
 */
export function onlineOf(rows: RaceRow[], live: Live | null, me: string, grade: number | null): { studying: RaceRow[]; online: RaceRow[] } {
  if (!live?.show) return { studying: [], online: [] };
  const on = new Set(live.on);
  const order = (a: RaceRow, b: RaceRow) => Number(b.id === me) - Number(a.id === me) || Number(b.g === grade) - Number(a.g === grade) || b.xp - a.xp;
  const here = rows.filter((r) => on.has(r.id) || r.id in live.study).sort(order);
  return { studying: here.filter((r) => r.id in live.study), online: here.filter((r) => !(r.id in live.study)) };
}

/** Faces in one row of Studying now / Online, then "+N". */
export const ONLINE_MAX = 12;

/** The board kept on the phone is the server's shape (a copy from before 7 Nov 2026 had another: none). */
export const keptOk = (k: unknown): k is Board => !!k && typeof k === "object" && Array.isArray((k as Board).rows) && typeof (k as Board).you === "string";
