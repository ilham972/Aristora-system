// The one Us page (8 Dec 2026, his voice note: "combine the us page and chat page into one ... like a WhatsApp ...
// inside Discord type of thread"; the skeleton https://claude.ai/artifact/QVziNirP89U4zQ269zwGmd, his answers: 4 rooms,
// the ring = big wins + one 'today' piece). Pure rules, tested (mobile/tests/usHome.test.ts): which room each line of Us
// lives in, the status rings, Help's units and their questions, what is new in each room. No React here: Jest loads it.

import type { HelpCard, HelpLine } from "../../../convex/help";
import type { UsItem } from "../../../convex/lib/us";
import { stateOf } from "./logic";

export type RoomId = "notices" | "wins" | "grade" | "help";

/** A status lasts this long (WhatsApp's day). */
export const RING_MS = 24 * 60 * 60 * 1000;

/** The wins (the owl's own lines and a teacher's shout-out): the Wins room and the rings. */
const WIN_KINDS = new Set<UsItem["k"]>(["bday", "home1", "back", "stage", "flame", "up", "champs", "count", "upm", "gift", "goat", "shout"]);

/**
 * Which room a line lives in (each room's box sends into that room, 8 Dec 2026, his "inside each channel I don't have
 * any thing to type"): a teacher's notice → Notices; her ❓ question and 🔍 find-the-mistake → his grade's room (the
 * server sends him only his grades' posts); a win and a 💡 what-I-learned (everyone's once a teacher's ✓ shows it, his
 * own before) → Wins; a doubt of his grade (or his own) → Help, where he asks; a junior's doubt → Help, for him to help;
 * an older student's doubt stays out.
 */
export function roomOf(m: UsItem, grade: number | null): RoomId | "junior" | null {
  if (m.k === "post") return m.qn || m.spot ? "grade" : "notices";
  if (WIN_KINDS.has(m.k) || m.k === "learn") return "wins";
  const his = m.mine || m.g === undefined || m.g === grade;
  if (m.k === "ask") return his ? "help" : grade !== null && m.g !== undefined && m.g < grade ? "junior" : null;
  return null;
}

export type RoomLines = { notices: UsItem[]; wins: UsItem[]; grade: UsItem[]; help: UsItem[]; junior: UsItem[] };

/** Us's lines split into the rooms, each newest first (as the server sends them). */
export function roomLines(items: UsItem[], grade: number | null): RoomLines {
  const out: RoomLines = { notices: [], wins: [], grade: [], help: [], junior: [] };
  for (const m of items) {
    const r = roomOf(m, grade);
    if (r) out[r].push(m);
  }
  return out;
}

/** His own questions on Help by unit (the skeleton's small rows): units with his turn first, then the newest; each unit's by Level, then question. */
export function mineByUnit(lines: HelpLine[]): { unitId: string; no: number; unit: string; turn: number; qs: HelpLine[] }[] {
  const by = new Map<string, { unitId: string; no: number; unit: string; turn: number; la: number; qs: HelpLine[] }>();
  for (const l of oneEach(lines)) {
    const u = by.get(l.unitId) ?? { unitId: l.unitId, no: l.no, unit: l.unit, turn: 0, la: 0, qs: [] };
    u.qs.push(l);
    if (stateOf(l).turn) u.turn++;
    u.la = Math.max(u.la, l.la);
    by.set(l.unitId, u);
  }
  return [...by.values()]
    .sort((a, b) => b.turn - a.turn || b.la - a.la)
    .map(({ la: _la, ...u }) => ({ ...u, qs: u.qs.sort((a, b) => a.n - b.n || a.q - b.q) }));
}

/** When he last opened each room (a phone's keep): what came after is new. */
export type RoomSeen = Partial<Record<RoomId, number>>;

/**
 * What is new in each room for the list: Notices a number (a teacher's notice is for him), Wins and his grade a dot
 * (chatter), Help his turn as a number (yellow) else a dot. `from` = when the numbers began on this phone.
 */
export function roomNews(r: RoomLines, unread: number, cards: HelpCard[], lines: HelpLine[], seen: RoomSeen, from: number) {
  const after = (k: RoomId) => Math.max(seen[k] ?? 0, from);
  const newer = (l: UsItem[], k: RoomId) => l.filter((m) => !m.mine && Math.max(m.at, m.la ?? 0) > after(k)).length;
  const turn = oneEach(lines).filter((l) => stateOf(l).turn).length;
  return {
    notices: newer(r.notices, "notices"),
    wins: newer(r.wins, "wins") > 0,
    grade: unread > 0 || newer(r.grade, "grade") > 0,
    turn,
    help: turn > 0 || newer(r.help, "help") > 0 || cards.some((c) => c.me !== "blur" && c.la > after("help")) || lines.some((l) => !!l.fresh),
  };
}

/** One thread per question (help:mine can list a thread twice: asked again). */
function oneEach(lines: HelpLine[]): HelpLine[] {
  const seen = new Set<string>();
  return lines.filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)));
}

/** A piece of a ring: one win (a line of Wins), or ARISTORA's "today" (how many learned today). */
export type Piece = { id: string; at: number; m?: UsItem; today?: number };
export type Ring = { who: string; n: string; g?: number; pic?: string; owl?: true; me?: true; pieces: Piece[]; seen: boolean };

/** The kinds that light a student's ring (his answer: big wins). "count" is ARISTORA's own. */
const RING_KINDS = new Set<UsItem["k"]>(["bday", "home1", "back", "stage", "flame", "up", "champs", "upm", "gift", "goat", "shout"]);

/**
 * The status row: his own ring first (empty: a Level lights it), ARISTORA's (today's count, yesterday's), then each
 * student with a win in the last day; those with a piece he hasn't seen first (his grade before others, newest first),
 * then the seen ones. A line with several students (champions, the most improved, a gift) is a piece of each one's ring.
 */
export function rings(items: UsItem[], you: string, grade: number | null, seen: Record<string, number>, now: number, today: number): Ring[] {
  const by = new Map<string, Ring>();
  const owl: Ring = { who: "aristora", n: "ARISTORA", owl: true, pieces: [{ id: `today:${Math.floor((now + 330 * 60_000) / RING_MS)}`, at: now, today }], seen: false };
  const add = (who: string, n: string, g: number | undefined, pic: string | undefined, p: Piece) => {
    let r = by.get(who);
    if (!r) {
      r = { who, n, ...(g !== undefined ? { g } : {}), ...(pic ? { pic } : {}), ...(who === you ? { me: true as const } : {}), pieces: [], seen: false };
      by.set(who, r);
    }
    if (!r.pieces.some((x) => x.id === p.id)) r.pieces.push(p);
  };
  for (const m of items) {
    if (m.at <= now - RING_MS) continue;
    if (m.k === "count") {
      owl.pieces.push({ id: m.id, at: m.at, m });
      continue;
    }
    if (!RING_KINDS.has(m.k)) continue;
    if (m.ppl?.length) for (const p of m.ppl) add(p.sid, p.n, p.g, p.pic, { id: m.id, at: m.at, m });
    else if (m.sid && m.n) add(m.sid, m.n, m.g, m.pic, { id: m.id, at: m.at, m });
  }
  const done = (r: Ring) => r.pieces.length > 0 && r.pieces.every((p) => (seen[p.id] ?? 0) > 0);
  const all = [...by.values()];
  for (const r of all) {
    r.pieces.sort((a, b) => a.at - b.at);
    r.seen = done(r);
  }
  owl.pieces.sort((a, b) => (a.today !== undefined ? -1 : b.today !== undefined ? 1 : a.at - b.at));
  owl.seen = done(owl);
  const mine: Ring = by.get(you) ?? { who: you, n: "நீ", me: true, pieces: [], seen: true };
  by.delete(you);
  const last = (r: Ring) => r.pieces[r.pieces.length - 1]?.at ?? 0;
  const others = [...by.values()].sort((a, b) => {
    if (a.seen !== b.seen) return a.seen ? 1 : -1;
    const ga = a.g === grade ? 0 : 1;
    const gb = b.g === grade ? 0 : 1;
    if (!a.seen && ga !== gb) return ga - gb;
    return last(b) - last(a);
  });
  return [mine, owl, ...others];
}

/** Rings in the viewer's order: the one he tapped, then the next ones not seen (WhatsApp's way), never his own or empty ones. */
export function playOrder(all: Ring[], from: string): Ring[] {
  const i = all.findIndex((r) => r.who === from);
  if (i < 0) return [];
  const rest = all.slice(i + 1).filter((r) => !r.me && r.pieces.length && !r.seen);
  return [all[i], ...rest].filter((r) => r.pieces.length);
}

/** One unit of Help on the list: its questions' help, faces, and his turn in it. */
export type UnitSum = { unitId: string; no: number; unit: string; qs: number; wait: number; open: number; solved: number; blur: number; turn: number; faces: string[]; who: number; la: number };

/** Help's units: every question he may see (help:feed) and his own threads (help:mine), grouped by unit; his turn first, then the most waiting, then the newest; a unit only blurred for him last. */
export function helpUnits(cards: HelpCard[], lines: HelpLine[]): UnitSum[] {
  const by = new Map<string, UnitSum & { keys: Set<string> }>();
  const sum = (unitId: string, no: number, unit: string) => {
    let u = by.get(unitId);
    if (!u) {
      u = { unitId, no, unit, qs: 0, wait: 0, open: 0, solved: 0, blur: 0, turn: 0, faces: [], who: 0, la: 0, keys: new Set() };
      by.set(unitId, u);
    }
    return u;
  };
  for (const c of cards) {
    const u = sum(c.unitId, c.no, c.unit);
    if (!u.keys.has(c.id)) {
      u.keys.add(c.id);
      u.qs++;
    }
    if (c.me === "blur") u.blur++;
    else if (c.open === 0) u.solved++;
    else u.open++;
    u.wait += c.me === "blur" ? 0 : (c.wait ?? 0);
    u.who += c.k;
    u.la = Math.max(u.la, c.la);
    for (const w of c.who ?? []) if (w.pic && !u.faces.includes(w.pic) && u.faces.length < 4) u.faces.push(w.pic);
  }
  for (const l of oneEach(lines)) {
    const u = sum(l.unitId, l.no, l.unit);
    if (!u.keys.has(l.id)) {
      u.keys.add(l.id);
      u.qs++;
      u.open += stateOf(l).s === "done" || stateOf(l).s === "class" ? 0 : 1;
    }
    if (stateOf(l).turn) u.turn++;
    u.la = Math.max(u.la, l.la);
  }
  return [...by.values()]
    .map(({ keys: _keys, ...u }) => u)
    .sort((a, b) => {
      const onlyBlur = (u: UnitSum) => (u.blur === u.qs ? 1 : 0);
      return onlyBlur(a) - onlyBlur(b) || b.turn - a.turn || b.wait - a.wait || b.la - a.la;
    });
}

/** A question of a unit: the help post he may see, his own thread, or both (the same thread). */
export type UnitQ = { key: string; n: number; q: number; card?: HelpCard; line?: HelpLine };

/** One unit's questions by Level (lowest first), each Level's by question number. */
export function unitQs(unitId: string, cards: HelpCard[], lines: HelpLine[]): { n: number; qs: UnitQ[] }[] {
  const by = new Map<string, UnitQ>();
  for (const c of cards) if (c.unitId === unitId) by.set(c.id, { key: c.id, n: c.n, q: c.q, card: c });
  for (const l of oneEach(lines)) {
    if (l.unitId !== unitId) continue;
    const had = by.get(l.id) ?? [...by.values()].find((x) => x.n === l.n && x.q === l.q && !x.line);
    if (had) had.line = l;
    else by.set(l.id, { key: l.id, n: l.n, q: l.q, line: l });
  }
  const levels = new Map<number, UnitQ[]>();
  for (const x of by.values()) levels.set(x.n, [...(levels.get(x.n) ?? []), x]);
  return [...levels.entries()].sort((a, b) => a[0] - b[0]).map(([n, qs]) => ({ n, qs: qs.sort((a, b) => a.q - b.q) }));
}

/** A room's preview line on the list, from its newest line (plain words: no faces, no taps). */
export function lineText(m: UsItem | undefined): string {
  if (!m) return "";
  const who = m.n ?? m.ppl?.map((p) => p.n).slice(0, 2).join(", ") ?? "";
  switch (m.k) {
    case "post":
      return `${m.qn ? "❓ " : m.spot ? "🔍 " : ""}${m.by ? `${m.by} ஆசிரியர்: ` : ""}${m.t ?? ""}`;
    case "shout":
      return `🌟 ${m.by ? `${m.by} ஆசிரியர்: ` : ""}${who}`;
    case "ask":
      return `🙋 ${m.mine ? "உன் சந்தேகம்" : `Grade ${m.g ?? "?"} மாணவர்`}: ${m.t ?? "📷"}`;
    case "learn":
      return `💡 ${who}: ${m.t ?? "📷"}`;
    case "count":
      return `🔥 நேற்று ${m.x ?? 0} பேர் கற்றார்கள்`;
    default:
      return `${WIN_WORDS[m.k] ?? "🎉"} ${who}`.trim();
  }
}
const WIN_WORDS: Partial<Record<UsItem["k"], string>> = {
  bday: "🎂 பிறந்தநாள்:",
  home1: "🏠 முதல் Level வீட்டில்:",
  back: "👋 மீண்டும் வகுப்பில்:",
  stage: "🏁 Stage முடிந்தது:",
  flame: "🔥 தொடர்ந்து கற்றல்:",
  up: "🚀 Most improved:",
  champs: "👑 Champions:",
  upm: "📈 மாத முன்னேற்றம்:",
  gift: "🎁 ARISTORA பரிசு:",
  goat: "🏅 புதிய GOAT:",
};

/** His answer in a question's printed blanks (the thread's card, 8 Dec 2026): each part's boxes in order, each box marked as its part (null: a teacher's). */
export function paperOf(parts: { ok: boolean | null; typed: string[] }[]): { vals: string[]; marks: (boolean | null)[] } {
  const vals: string[] = [];
  const marks: (boolean | null)[] = [];
  for (const p of parts)
    for (const t of p.typed) {
      vals.push(t);
      marks.push(p.ok);
    }
  return { vals, marks };
}

// ---- Ask help on a wrong question (8 Dec 2026, native; the skeleton's "🙋 தவறிய கேள்விக்கு உதவி கேள்") ----

type AskWorld = { unitId: string; no: number; ta: string; levels: { n: number; max: number; got?: number; s: string; nm?: string; d?: number }[] };
export type AskLevel = { unitId: string; no: number; ta: string; n: number; name: string; got: number; max: number };

/**
 * The Levels he can ask about: marked (in class, or at home and checked by the phone) with marks lost, a unit's own
 * (`unitId`) or every unit's, the highest Stage and Level first (what he did last is what he still remembers).
 */
export function askLevels(worlds: AskWorld[], unitId?: string | null): AskLevel[] {
  const out: AskLevel[] = [];
  for (const w of worlds) {
    if (unitId && w.unitId !== unitId) continue;
    for (const l of w.levels) {
      if ((l.s === "done" || l.s === "check") && l.got !== undefined && l.got < l.max) out.push({ unitId: w.unitId, no: w.no, ta: w.ta, n: l.n, name: String(l.nm ?? l.d ?? l.n), got: l.got, max: l.max });
    }
  }
  return out.sort((a, b) => b.no - a.no || b.n - a.n);
}

/** A Level's questions he lost marks on (never a free one, nor one a teacher still has to mark). */
export function lostQs<Q extends { got: number | null; max: number; free?: true }>(qs: Q[]): Q[] {
  return qs.filter((q) => !q.free && q.got !== null && q.got < q.max);
}

/** Who sees his question (help.tsx WHO, 5 Dec 2026): everyone with his name, without it, the teachers, one teacher. */
export type AskWho = "all" | "anon" | "t" | "one";
export const ASK_WHO: [AskWho, string, string][] = [
  ["all", "எல்லோரும், என் பெயருடன்", "ஆசிரியர்கள், மூத்தவர்கள், இந்த Level முடித்த தோழர்கள் · +2 coins"],
  ["anon", "எல்லோரும், பெயர் இல்லாமல்", "தோழர்கள் \"மாணவர்\" என்று மட்டும் பார்ப்பார்கள்"],
  ["t", "ஆசிரியர்கள் மட்டும்", "Us இல் வராது"],
  ["one", "ஒரு ஆசிரியர் மட்டும்", "நீ தேர்ந்தெடுப்பவர் மட்டும் பார்ப்பார்"],
];
export const ASK_TOLD: Record<AskWho, string> = {
  all: "👀 உன் கேள்வி Us இல் வரும்: இந்த Level முடித்த மற்ற மாணவர்களும் மூத்தவர்களும் உதவலாம். ✓ எனக்குப் புரிந்தது அழுத்தியதும் +2 coins.",
  anon: "🙈 மற்ற மாணவர்களுக்கு உன் பெயரும் முகமும் தெரியாது: ஆசிரியர்கள் மட்டும் பார்ப்பார்கள். உன் தாளில் பெயர் எழுதாதே.",
  t: "🔒 Us இல் வராது: ஆசிரியர்களும் இதே கேள்வியைக் கேட்ட மற்ற மாணவர்களும் மட்டும் பார்ப்பார்கள்.",
  one: "🔐 Us இல் வராது: நீ தேர்ந்தெடுக்கும் ஆசிரியர் மட்டும் பார்த்து விளக்குவார். மற்ற ஆசிரியர்களுக்கும் மாணவர்களுக்கும் தெரியாது.",
};
/** What he chose when he sent it before (his question still waits). help.tsx whoOf. */
export const askWhoOf = (m: { one?: true; pub?: true; hn?: true }): AskWho => (m.one ? "one" : m.pub ? (m.hn ? "anon" : "all") : "t");
/** The ask's choices as the server takes them (help.tsx send): his own thread's stay as they are. */
export function askChose(who: AskWho, own: boolean): { pub?: boolean; hide?: boolean; one?: boolean } {
  if (own) return {};
  return who === "one" ? { one: true } : { pub: who !== "t", hide: who === "anon" };
}
/** A thread's state on a question's row (book.tsx HELP_ST). */
export const ASK_ST: Record<"open" | "done" | "class" | "skip", string> = { open: "⏳ காத்திருக்கிறது", done: "✓ விளக்கப்பட்டது", class: "✓ வகுப்பில்", skip: "📚 வகுப்பில்" };
