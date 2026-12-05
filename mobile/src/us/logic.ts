// The Us hub's rules that need no screen (4 Dec 2026, his voice note: Us, Thread and the bell become one place with a
// rail on the left, like Discord's; tests/us.test.ts). Pure: Sri Lanka's days and the words for when; which place
// (his grade, or ARISTORA) and which room each line of Us belongs to; the honest red number; where a thread stands in
// a student's words. The server decides everything (who sees what, the counts it sends): these only sort what it sent.

import type { ChatLine, ChatMsg } from "../../../convex/chat";
import type { BellItem, FamilyMe } from "../../../convex/family";
import type { HelpCard, HelpLine } from "../../../convex/help";
import type { UsItem } from "../../../convex/lib/us";
import type { UsInboxItem } from "../../../convex/lib/usTalk";

const SL = 330 * 60_000;
const DAY = 86_400_000;
export const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Sri Lanka's day number (Asia/Colombo, UTC+5:30): what "today" means on every ARISTORA screen. */
export const dayNo = (t: number) => Math.floor((t + SL) / DAY);

const dateOf = (t: number) => {
  const d = new Date(t + SL);
  return `${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`;
};

/** A moment's time of day in Sri Lanka: "3:30 PM". */
export function timeOf(t: number): string {
  const min = Math.floor((((t + SL) % DAY) + DAY) % DAY / 60_000);
  const h = Math.floor(min / 60);
  return `${((h + 11) % 12) + 1}:${String(min % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** A day's line between messages: "இன்று", "நேற்று", "8 Nov". */
export function dayWords(t: number, now = Date.now()): string {
  const d = dayNo(now) - dayNo(t);
  if (d === 0) return "இன்று";
  if (d === 1) return "நேற்று";
  return dateOf(t);
}

/** When, on a list's row: "now", "5m", "2h", "Yesterday", "8 Nov". */
export function agoShort(t: number, now = Date.now()): string {
  const m = Math.floor((now - t) / 60_000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const d = dayNo(now) - dayNo(t);
  if (d === 0) return `${Math.floor(m / 60)}h`;
  if (d === 1) return "Yesterday";
  return dateOf(t);
}

/** When, on a card of Us: as on a row, and a weekday before the date ("Mon 2 Nov"). */
export function ago(t: number, now = Date.now()): string {
  const d = dayNo(now) - dayNo(t);
  if (d < 2) return agoShort(t, now);
  const x = new Date(t + SL);
  return `${DAY_EN[(x.getUTCDay() + 6) % 7]} ${dateOf(t)}`;
}

/** For you's time: today and yesterday the time only (under the day's heading), else the date too. */
export function stamp(t: number, now = Date.now()): string {
  return dayNo(now) - dayNo(t) <= 1 ? timeOf(t) : `${dateOf(t)} ${timeOf(t)}`;
}

// ---------------------------------------------------------------- the places and their rooms

/** The two places of the community on the rail: his grade's, and everyone's. */
export type Place = "grade" | "all";
/** A place's rooms of lines (the family app's chips, each a room of its own): notices, questions, wins, doubts, 💡. */
export type FeedRoom = "notice" | "q" | "win" | "ask" | "learn";
export const FEED_ROOMS: FeedRoom[] = ["notice", "q", "win", "ask", "learn"];

/** The owl's wins and the teachers' shout-outs (the family app's 🎉 Wins chip). */
const WINS = new Set<UsItem["k"]>(["bday", "home1", "back", "stage", "flame", "up", "champs", "count", "upm", "gift", "goat", "shout"]);
/** Lines about several students at once, from every grade (champions, the most improved, yesterday's count): ARISTORA's. */
const EVERYONE_KINDS = new Set<UsItem["k"]>(["up", "champs", "count", "upm", "gift", "goat"]);

/** The room a line of Us lives in. */
export function roomOf(m: Pick<UsItem, "k" | "qn">): FeedRoom {
  if (m.qn) return "q";
  if (m.k === "ask") return "ask";
  if (m.k === "learn") return "learn";
  if (m.k === "post") return "notice";
  return "win";
}

/**
 * The place a line lives in: his grade's (a teacher's post or question for his grade, a classmate's win, doubt or 💡,
 * his own lines) or ARISTORA's (everyone's posts, lines about several grades, another grade's student). The server
 * sends only what he may see; this only says where it shows.
 */
export function placeOf(m: Pick<UsItem, "k" | "gs" | "g" | "mine" | "qn">, grade: number | null | undefined): Place {
  if (m.mine) return "grade";
  if (m.k === "post" || m.qn) return m.gs?.length ? "grade" : "all";
  if (EVERYONE_KINDS.has(m.k)) return "all";
  return grade != null && m.g === grade ? "grade" : "all";
}

/** When a line last came alive (the last thing written in it). */
export const liveAt = (m: Pick<UsItem, "at" | "la">) => Math.max(m.la ?? 0, m.at);

export type RoomSum = { room: FeedRoom; items: UsItem[]; last: UsItem | null; fresh: number };

/**
 * A place's rooms: each room's lines (pinned first, then the liveliest), its newest line (the row's preview) and how
 * many came alive since he last looked (`seen`: when he last opened each line; `since`: his last visit before this one).
 */
export function placeRooms(items: UsItem[], grade: number | null | undefined, place: Place, seen: (id: string) => number, since: number): RoomSum[] {
  return FEED_ROOMS.map((room) => {
    const mine = items.filter((m) => placeOf(m, grade) === place && roomOf(m) === room);
    const sorted = [...mine].sort((a, b) => Number(!!b.pin) - Number(!!a.pin) || liveAt(b) - liveAt(a));
    const last = mine.reduce<UsItem | null>((x, m) => (!x || liveAt(m) > liveAt(x) ? m : x), null);
    const fresh = mine.filter((m) => isFresh(m, seen, since)).length;
    return { room, items: sorted, last, fresh };
  });
}

/** A line that came alive since his last visit and that he hasn't opened since (never his own). */
export const isFresh = (m: UsItem, seen: (id: string) => number, since: number) => !m.mine && liveAt(m) > Math.max(since, seen(m.id));

/** A group in a place: his grade's own group and the groups made for him live in his grade's place; Everyone in ARISTORA's. */
export function groupPlace(r: Pick<ChatLine, "gg">, grade: number | null | undefined): Place {
  if (r.gg === 0) return "all";
  if (r.gg !== undefined && r.gg !== grade) return "all";
  return "grade";
}

// ---------------------------------------------------------------- the honest number

export type HubCounts = {
  /** For you: teachers' new answers and Us's new lines for him (a red number). */
  you: number;
  /** Thread: threads with something new for him (a red number). */
  thread: number;
  /** Chats: private messages to him (a red number). */
  chats: number;
  /** His grade's place and ARISTORA's: something new to read, nothing aimed at him (a dot, never a number). */
  gradeDot: boolean;
  allDot: boolean;
};

/**
 * The red number is honest (4 Dec 2026, my rule, his yes): it counts only what is for him (a teacher's answer, a reply,
 * a tag, a mark, a private message, his thread); a group's chatter and new lines are a dot. `groups` and `fresh` are what
 * the hub read itself (its group list, the lines new since his last visit); before it has read them, the server's count
 * of new in his groups (`me.chat.g`) is the dot.
 */
export function hubCounts(me: Pick<FamilyMe, "bell" | "inboxNew" | "chat"> | null, read?: { groups: ChatLine[]; grade: number | null | undefined; fresh: { grade: number; all: number } }): HubCounts {
  const you = (me?.bell ?? []).filter((b) => b.fresh).length + (me?.inboxNew ?? 0);
  const thread = me?.chat?.h ?? 0;
  const chats = me?.chat?.d ?? 0;
  if (!read) {
    const dot = (me?.chat?.g ?? 0) > 0;
    return { you, thread, chats, gradeDot: dot, allDot: false };
  }
  const un = (p: Place) => read.groups.some((r) => r.un > 0 && groupPlace(r, read.grade) === p);
  return { you, thread, chats, gradeDot: un("grade") || read.fresh.grade > 0, allDot: un("all") || read.fresh.all > 0 };
}

/** The bottom bar's Us: its red number (what is for him), or a dot when only chatter is new. */
export function usBadge(c: HubCounts): { n: number; dot: boolean } {
  const n = c.you + c.thread + c.chats;
  return { n, dot: n === 0 && (c.gradeDot || c.allDot) };
}

// ---------------------------------------------------------------- For you (the bell's page)

export type YouRow = { at: number; fresh: boolean; b: BellItem; u?: undefined } | { at: number; fresh: boolean; u: UsInboxItem; b?: undefined };
export type YouShow = "all" | "class" | "us";

/** For you: his teachers' answers and Us's lines for him, newest first, by day (இன்று, நேற்று, முன்பு). */
export function youRows(bell: BellItem[], us: UsInboxItem[] | undefined, show: YouShow, now = Date.now()): { h: string; list: YouRow[] }[] {
  const all: YouRow[] = [...bell.map((b) => ({ at: b.at, fresh: b.fresh, b })), ...(us ?? []).map((u) => ({ at: u.at, fresh: !!u.fresh, u }))].sort((a, b) => b.at - a.at);
  const rows = all.filter((x) => show === "all" || (show === "us") === !!x.u);
  const today = dayNo(now);
  const groups: { h: string; list: YouRow[] }[] = [];
  for (const x of rows) {
    const d = today - dayNo(x.at);
    const h = d <= 0 ? "இன்று" : d === 1 ? "நேற்று" : "முன்பு";
    const g = groups[groups.length - 1];
    if (g?.h === h) g.list.push(x);
    else groups.push({ h, list: [x] });
  }
  return groups;
}

// ---------------------------------------------------------------- Thread

export type Stage = HelpLine["sg"];
/** The pipeline (16 Nov 2026, his words: "pending ... follow-up ... understood ... closed"). */
export const STAGES: [Stage, string][] = [
  ["pend", "Pending"],
  ["fol", "Follow-up"],
  ["und", "Understood"],
  ["closed", "Closed"],
];

/** A thread waits on him: the teacher answered and he hasn't replied. */
export const waitsOnHim = (l: HelpLine) => l.sg === "fol" && !l.rp;

const CLOSED_TA: Record<HelpLine["st"], string> = {
  open: "காத்திருக்கிறது",
  done: "✓ விளக்கப்பட்டது",
  class: "✓ வகுப்பில் விளக்கப்பட்டது",
  skip: "வகுப்பில் விளக்கம்",
};

/** Where a thread stands, in his words (the family app's own: src/family/help.tsx `said`). */
export function threadWords(l: HelpLine): string {
  if (l.sg === "closed") return CLOSED_TA[l.st];
  if (l.sg === "und") return "✓ நீ புரிந்தது என்றாய்";
  if (l.sg === "pend") return `${l.tname} ஆசிரியர் விளக்குவார்`;
  if (l.rp) return "ஆசிரியரின் பதிலுக்காக";
  if (l.pw && !l.ph) return "படம் அனுப்பு";
  if (l.tu) return "புரிந்ததா? ✓ அழுத்து";
  return "ஆசிரியர் பதில் அனுப்பினார்";
}

/** The stage the Thread place opens on: the one he picked, else the first with something waiting on him, else the first not empty. */
export function openStage(lines: HelpLine[], picked: Stage | null): Stage {
  if (picked) return picked;
  return STAGES.find(([s]) => lines.some((l) => l.sg === s && waitsOnHim(l)))?.[0] ?? STAGES.find(([s]) => lines.some((l) => l.sg === s))?.[0] ?? "pend";
}

/** A stage's threads (one row a thread), what waits on him first, then the newest. */
export function stageRows(lines: HelpLine[], stage: Stage, unitId: string | null): HelpLine[] {
  const seen = new Set<string>();
  return lines
    .filter((l) => l.sg === stage && (!unitId || l.unitId === unitId))
    .sort((a, b) => Number(waitsOnHim(b)) - Number(waitsOnHim(a)) || b.la - a.la)
    .filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)));
}

// ---------------------------------------------------------------- the chats

/** A message under the one before it from the same writer, the same day, within 5 minutes: no name or face again. */
export function continues(prev: Pick<ChatMsg, "w" | "at" | "n"> | undefined, m: Pick<ChatMsg, "w" | "at" | "n">): boolean {
  return !!prev && prev.w === m.w && !isAi(prev) && !isAi(m) && m.at - prev.at < 5 * 60_000 && dayNo(prev.at) === dayNo(m.at);
}

/** The reactions (a copy of convex/lib/chat.ts RX: tests/us.test.ts checks they match). Never XP. */
export const RX: Record<string, string> = { c: "👏", h: "❤️", l: "😂", f: "🔥", k: "💯", i: "💡", t: "🤔", p: "🙏" };

/** The AI's messages (her 🤖, the AI's answers): a teacher's account under this name (convex/ai.ts AI_NAME). */
export const AI_NAME = "ARISTORA AI";
export const isAi = (m: Pick<ChatMsg, "n">) => m.n === AI_NAME;

/** Students he tagged whose @name is still in his words (a tag he deleted from the text is no tag). */
export function tagsIn(text: string, tags: { id: string; n: string }[]): string[] {
  return [...new Set(tags.filter((x) => text.includes(`@${x.n}`)).map((x) => x.id))];
}

/** "@Mir" just before the caret: the tag he is typing (at most 20 letters, no space), or null. */
export function typingTag(text: string, caret: number): { q: string; from: number; to: number } | null {
  const m = /(^|\s)@([^\s@]{0,20})$/u.exec(text.slice(0, caret));
  return m ? { q: m[2], from: caret - m[2].length - 1, to: caret } : null;
}

/** A post's grades in words. */
export const gradesWords = (gs?: number[]) => (gs?.length ? `Grade ${gs.join(", ")}` : "எல்லோருக்கும்");

/** A reaction's counts after his tap (one per person; the same again takes it back). */
export function reacted(rx: Record<string, number> | undefined, my: string | undefined, e: string | null): { rx: Record<string, number>; my?: string } {
  const out = { ...(rx ?? {}) };
  if (my) out[my] = Math.max(0, (out[my] ?? 1) - 1);
  const next = e === my ? null : e;
  if (next) out[next] = (out[next] ?? 0) + 1;
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return next ? { rx: out, my: next } : { rx: out };
}

// ---------------------------------------------------------------- the Us page's chips (5 Dec 2026)

/** What the Us page's chips show (the family app's us.tsx `shows`, the students' six): everything, the teachers'
 * questions, the doubts, the 💡 posts, the wins, the teachers' lines. */
export type UsShow = "all" | "q" | "ask" | "learn" | "win" | "tch";
/** The wins (us.tsx WINS: pinned by a test). */
export const US_WINS = new Set<UsItem["k"]>(["bday", "home1", "back", "stage", "flame", "up", "champs", "count", "upm", "gift", "goat"]);
export const usShows: Record<UsShow, (m: UsItem) => boolean> = {
  all: () => true,
  q: (m) => !!m.qn,
  ask: (m) => m.k === "ask",
  learn: (m) => m.k === "learn",
  win: (m) => US_WINS.has(m.k) || m.k === "shout",
  tch: (m) => m.k === "post" || m.k === "shout",
};
export const US_CHIPS: [UsShow, string][] = [
  ["all", "All"],
  ["q", "❓ Questions"],
  // Help (5 Dec 2026, Ask help in Us): doubts and help posts together; the family app keeps "🙋 Doubts".
  ["ask", "🙋 Help"],
  ["learn", "💡 Learned"],
  ["win", "🎉 Wins"],
  ["tch", "📣 Teachers"],
];
/** A chip with nothing to show. */
export const US_NONE: Record<UsShow, string> = {
  all: "",
  q: "இப்போது கேள்விகள் இல்லை.",
  ask: "இப்போது உதவிக் கேள்விகள் இல்லை.",
  learn: "இன்னும் 💡 பதிவுகள் இல்லை. முதலாவது உன்னுடையதா?",
  win: "இப்போது எதுவும் இல்லை.",
  tch: "இப்போது எதுவும் இல்லை.",
};

/** A number on the top row: whole up to 9999, then "12k". */
export const topNum = (n: number): string => (n < 10_000 ? String(n) : `${Math.floor(n / 1000)}k`);

// ---- Ask help in Us (5 Dec 2026, his plan "the one Us"; the server's help posts: convex/help.ts feed) ----

/**
 * A help card in All (his worry: "very density ... students will get overwhelmed"): his own, one he can help with
 * (finished that Level), one he got wrong too, his Level now (blurred, to pull him to finish it). A senior's help
 * posts wait under Help.
 */
export const helpInAll = (c: Pick<HelpCard, "me" | "sr">): boolean => c.me !== "help" || !c.sr;

/** A row of the page: a line of Us, a help card, or (Help → my questions) one of his threads. */
export type UsRow = { k: "us"; m: UsItem } | { k: "help"; c: HelpCard } | { k: "line"; l: HelpLine };
export const rowKey = (r: UsRow): string => (r.k === "us" ? r.m.id : r.k === "help" ? `h:${r.c.id}` : `l:${r.l.aid}`);

/** When a line of Us came alive: its last word, else its time. */
const aliveAt = (m: UsItem) => m.la ?? m.at;

/**
 * The page's rows for a chip: Us's lines in their own order (pinned ones first, untouched), the help cards (newest
 * first) slotted in by their last word. All: the ones for him (helpInAll); Help: every one, with the doubts.
 */
export function usRows(items: UsItem[], cards: HelpCard[], show: UsShow): UsRow[] {
  const lines = items.filter(usShows[show]);
  const help = show === "all" ? cards.filter(helpInAll) : show === "ask" ? cards : [];
  const out: UsRow[] = [];
  let i = 0;
  for (const m of lines) {
    while (i < help.length && !m.pin && help[i].la > aliveAt(m)) out.push({ k: "help", c: help[i++] });
    out.push({ k: "us", m });
  }
  while (i < help.length) out.push({ k: "help", c: help[i++] });
  return out;
}

/** The For-you line: his newest question a teacher answered that now waits on him (none: no line). */
export function forYou(lines: HelpLine[]): HelpLine | null {
  return lines.filter((l) => l.st === "open" && l.sg === "fol" && !l.rp).sort((a, b) => b.la - a.la)[0] ?? null;
}

/** Where his own question stands, in his words. */
export const STAGE_TA: Record<HelpLine["sg"], { t: string; c: "wrong" | "gold" | "right" | "ink3" }> = {
  pend: { t: "ஆசிரியருக்காகக் காத்திருக்கிறது", c: "wrong" },
  fol: { t: "பதில் வந்தது: புரிந்ததா?", c: "gold" },
  und: { t: "நீ புரிந்தது என்றாய்: ஆசிரியரின் ✓ வரும்", c: "right" },
  closed: { t: "✓ விளக்கப்பட்டது", c: "ink3" },
};

// ---- Chats, the 4th tab (6 Dec 2026, his WhatsApp screenshot: "the last thread page become the chat page that's looks
// like a whatsapp ... the plus icon ... we can search any members") ----

/** The Everyone group's number (convex/lib/chat.ts EVERYONE_GG): not on his list (his "we don't need everyone group"). */
const EVERYONE = 0;

export type ChatsShow = "all" | "un" | "help" | "g";
/** The chips (the chosen one black, as Us's). */
export const CHATS_CHIPS: [ChatsShow, string][] = [
  ["all", "All"],
  ["un", "Unread"],
  ["help", "🙋 Help"],
  ["g", "Groups"],
];
export const CHATS_NONE: Record<ChatsShow, string> = {
  all: "இன்னும் chat இல்லை. + ஐத் தொட்டு ஒருவருக்கு எழுது 👋",
  un: "எல்லாம் படித்தாயிற்று ✓",
  help: "இன்னும் நீ உதவி கேட்கவில்லை. Level இல் தவறிய கேள்வியில் 🙋 உதவி கேள் ஐத் தொடு.",
  g: "இன்னும் குழு இல்லை.",
};

/** A row of his Chats: a group or a private chat, or one of his questions' threads. */
export type ChatsRow = { k: "c"; c: ChatLine } | { k: "h"; l: HelpLine };
export const chatsKey = (r: ChatsRow): string => (r.k === "c" ? `c:${r.c.id}` : `h:${r.l.id}`);
/** A thread's name on the list: its question and the unit's name. */
export const threadName = (l: Pick<HelpLine, "q" | "unit">): string => `Q${l.q}${l.unit ? ` · ${l.unit}` : ""}`;
/** Something new for him: unread messages, or a thread that waits on him (or came alive since he looked). */
export const chatsNew = (r: ChatsRow): boolean => (r.k === "c" ? r.c.un > 0 : !!r.l.fresh || waitsOnHim(r.l));

/**
 * Every chat of his on one list, newest first: his groups (never Everyone), his private chats, his questions' threads
 * (one row a thread); then the chip and the search (a name, a question number, a unit).
 */
export function chatsRows(rooms: { groups: ChatLine[]; dms: ChatLine[] } | null, lines: HelpLine[], show: ChatsShow, find = ""): ChatsRow[] {
  const seen = new Set<string>();
  const all: ChatsRow[] = [
    ...(rooms?.groups ?? []).filter((c) => c.gg !== EVERYONE).map((c) => ({ k: "c" as const, c })),
    ...(rooms?.dms ?? []).map((c) => ({ k: "c" as const, c })),
    ...lines.filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true))).map((l) => ({ k: "h" as const, l })),
  ];
  const f = find.trim().toLowerCase();
  const fits = (r: ChatsRow) => {
    if (!f) return true;
    if (r.k === "c") return r.c.name.toLowerCase().includes(f);
    return `${threadName(r.l)} stage ${r.l.no} level ${r.l.n} ${r.l.tname}`.toLowerCase().includes(f);
  };
  const chip = (r: ChatsRow) => (show === "all" ? true : show === "un" ? chatsNew(r) : show === "help" ? r.k === "h" : r.k === "c" && r.c.k === "g");
  const at = (r: ChatsRow) => (r.k === "c" ? r.c.la : r.l.la);
  return all.filter((r) => chip(r) && fits(r)).sort((a, b) => at(b) - at(a));
}

/** The Chats tab's red number: what is new on his list (the Everyone group's news left out). */
export const chatsCount = (c: { g: number; d: number; h?: number; e?: number } | undefined): number => (c ? Math.max(0, c.g - (c.e ?? 0)) + c.d + (c.h ?? 0) : 0);
