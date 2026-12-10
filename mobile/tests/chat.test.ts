// Us's rules (src/chat/logic.ts: the parked hub's and the native Us page's) and the copies they keep of the server's and the
// family app's (the reactions, the line icons, the chips' wins, the page's listener and top row). Made-up students only:
// the repo is public.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ChatLine } from "../../convex/chat";
import type { BellItem } from "../../convex/family";
import type { HelpCard, HelpLine } from "../../convex/help";
import type { UsItem } from "../../convex/lib/us";
import type { UsInboxItem } from "../../convex/lib/usTalk";
import {
  ago,
  agoShort,
  aristooFits,
  aristooText,
  cardState,
  chatsCount,
  chatsNew,
  chatsRows,
  chipCounts,
  continues,
  dayWords,
  groupPlace,
  helpInAll,
  helpRows,
  hubCounts,
  isFresh,
  mineCount,
  mineRows,
  openStage,
  placeOf,
  placeRooms,
  reacted,
  roomOf,
  RX,
  stageRows,
  stamp,
  stateOf,
  tagsIn,
  threadWords,
  timeOf,
  toneOf,
  topNum,
  typingTag,
  US_CHIPS,
  US_NONE,
  US_WINS,
  usBadge,
  usCount,
  usRows,
  usShows,
  whoWords,
  youRows,
} from "../src/chat/logic";
import { PATHS } from "../src/ui/iconPaths";
import { openPage, pressTop, TOP_SEL, usKeeps } from "../src/web/scripts";

// 4 Dec 2026 is a Friday. Sri Lanka is UTC+5:30.
const at = (hhmm: string, day = "2026-12-04") => Date.parse(`${day}T${hhmm}:00+05:30`);
const NOW = at("21:00");

const item = (over: Partial<UsItem>): UsItem => ({ id: "x", k: "stage", at: at("10:00"), c: 0, ...over });

test("the words for when, in Sri Lanka's days", () => {
  expect(timeOf(at("15:30"))).toBe("3:30 PM");
  expect(timeOf(at("00:05"))).toBe("12:05 AM");
  expect(dayWords(at("08:00"), NOW)).toBe("இன்று");
  expect(dayWords(at("23:50", "2026-12-03"), NOW)).toBe("நேற்று");
  expect(dayWords(at("10:00", "2026-11-28"), NOW)).toBe("28 Nov");
  expect(agoShort(NOW - 30_000, NOW)).toBe("now");
  expect(agoShort(NOW - 5 * 60_000, NOW)).toBe("5m");
  expect(agoShort(at("18:00"), NOW)).toBe("3h");
  expect(agoShort(at("18:00", "2026-12-03"), NOW)).toBe("Yesterday");
  expect(agoShort(at("18:00", "2026-11-02"), NOW)).toBe("2 Nov");
  expect(ago(at("18:00", "2026-11-30"), NOW)).toBe("Mon 30 Nov");
  expect(stamp(at("09:15"), NOW)).toBe("9:15 AM");
  expect(stamp(at("09:15", "2026-11-30"), NOW)).toBe("30 Nov 9:15 AM");
  // 23:50 UTC on 3 Dec is already 4 Dec in Colombo.
  expect(dayWords(Date.parse("2026-12-03T20:00:00Z"), NOW)).toBe("இன்று");
});

test("each line of Us lives in one room of one place: his grade's, or ARISTORA's", () => {
  // A teacher's notice and question for his grade; for everyone.
  expect([placeOf(item({ k: "post", gs: [8] }), 8), roomOf(item({ k: "post", gs: [8] }))]).toEqual(["grade", "notice"]);
  expect(placeOf(item({ k: "post" }), 8)).toBe("all");
  expect([placeOf(item({ k: "post", qn: true, gs: [8, 9] }), 8), roomOf(item({ k: "post", qn: true }))]).toEqual(["grade", "q"]);
  expect(placeOf(item({ k: "post", qn: true }), 8)).toBe("all");
  // A classmate's win; another grade's; several grades at once; yesterday's count.
  expect([placeOf(item({ k: "stage", g: 8 }), 8), roomOf(item({ k: "stage" }))]).toEqual(["grade", "win"]);
  expect(placeOf(item({ k: "flame", g: 9 }), 8)).toBe("all");
  expect(placeOf(item({ k: "champs", g: 8 }), 8)).toBe("all");
  expect(placeOf(item({ k: "count" }), 8)).toBe("all");
  // A shout-out is a win; a doubt, a 💡; his own lines are always his grade's.
  expect(roomOf(item({ k: "shout" }))).toBe("win");
  expect([placeOf(item({ k: "ask", g: 7 }), 8), roomOf(item({ k: "ask" }))]).toEqual(["all", "ask"]);
  expect([placeOf(item({ k: "learn", g: 9, mine: true }), 8), roomOf(item({ k: "learn" }))]).toEqual(["grade", "learn"]);
  // No grade (a phone from before): a line about one student goes to ARISTORA's place.
  expect(placeOf(item({ k: "stage", g: 8 }), null)).toBe("all");
});

test("a place's rooms: pinned first, then the liveliest; its newest; what is new since his last visit", () => {
  const items = [
    item({ id: "a", k: "stage", g: 8, at: at("09:00") }),
    item({ id: "b", k: "bday", g: 8, at: at("08:00"), la: at("12:00") }),
    item({ id: "c", k: "post", gs: [8], at: at("07:00"), pin: true }),
    item({ id: "d", k: "post", at: at("11:00") }),
    item({ id: "e", k: "learn", g: 8, at: at("13:00"), mine: true }),
  ];
  const since = at("10:00");
  const seen = (id: string) => (id === "b" ? at("12:30") : 0);
  const grade = placeRooms(items, 8, "grade", seen, since);
  expect(grade.map((r) => r.room)).toEqual(["notice", "q", "win", "ask", "learn"]);
  const win = grade.find((r) => r.room === "win")!;
  expect(win.items.map((m) => m.id)).toEqual(["b", "a"]);
  expect(win.last?.id).toBe("b");
  // b came alive at 12:00 but he opened it at 12:30; a is older than his last visit.
  expect(win.fresh).toBe(0);
  expect(grade.find((r) => r.room === "notice")!.items.map((m) => m.id)).toEqual(["c"]);
  // His own 💡 is never "new" to him.
  expect(grade.find((r) => r.room === "learn")!.fresh).toBe(0);
  const all = placeRooms(items, 8, "all", seen, since);
  expect(all.find((r) => r.room === "notice")!.items.map((m) => m.id)).toEqual(["d"]);
  expect(all.find((r) => r.room === "notice")!.fresh).toBe(1);
  expect(isFresh(items[3], seen, since)).toBe(true);
});

const line = (over: Partial<ChatLine>): ChatLine => ({ id: "r", k: "g", name: "Grade 8", la: 0, un: 0, ...over });

test("the groups: his grade's and a teacher's in his place, Everyone and another grade's in ARISTORA's", () => {
  expect(groupPlace(line({ gg: 8 }), 8)).toBe("grade");
  expect(groupPlace(line({ gg: 0 }), 8)).toBe("all");
  expect(groupPlace(line({ gg: 9 }), 8)).toBe("all");
  expect(groupPlace(line({}), 8)).toBe("grade");
});

const bell = (over: Partial<BellItem>): BellItem => ({ unitId: "u1" as BellItem["unitId"], no: 3, n: 2, q: 5, what: "done", by: "Nila", at: at("10:00"), fresh: false, ask: null, ...over });

test("the honest number: only what is for him is red; chatter is a dot", () => {
  const me = { bell: [bell({ fresh: true }), bell({})], inboxNew: 2, chat: { g: 4, d: 1, h: 3 } };
  const c0 = hubCounts(me);
  expect(c0).toEqual({ you: 3, thread: 3, chats: 1, gradeDot: true, allDot: false });
  expect(usBadge(c0)).toEqual({ n: 7, dot: false });
  // Only group chatter: a dot on Us, never a number.
  const quiet = hubCounts({ bell: [], inboxNew: 0, chat: { g: 2, d: 0, h: 0 } });
  expect(usBadge(quiet)).toEqual({ n: 0, dot: true });
  // Once the hub has read its groups and lines: each place its own dot.
  const read = hubCounts({ bell: [], inboxNew: 0, chat: { g: 2, d: 0, h: 0 } }, { groups: [line({ gg: 0, un: 3 }), line({ gg: 8 })], grade: 8, fresh: { grade: 1, all: 0 } });
  expect([read.gradeDot, read.allDot]).toEqual([true, true]);
  expect(usBadge(hubCounts(null))).toEqual({ n: 0, dot: false });
});

test("For you: his teachers' answers and Us's lines, newest first, by day", () => {
  const us: UsInboxItem[] = [{ id: "i1", k: "r", mid: "m1", n: "Mira J", at: at("20:00"), fresh: true } as UsInboxItem];
  const b = [bell({ at: at("09:00") }), bell({ at: at("09:00", "2026-12-03"), what: "retake" }), bell({ at: at("09:00", "2026-11-20") })];
  const all = youRows(b, us, "all", NOW);
  expect(all.map((g) => [g.h, g.list.length])).toEqual([
    ["இன்று", 2],
    ["நேற்று", 1],
    ["முன்பு", 1],
  ]);
  expect(all[0].list[0].u?.id).toBe("i1");
  expect(youRows(b, us, "us", NOW).flatMap((g) => g.list).length).toBe(1);
  expect(youRows(b, us, "class", NOW).flatMap((g) => g.list).length).toBe(3);
});

const help = (over: Partial<HelpLine>): HelpLine => ({ aid: "a", id: "t1", unitId: "u1", no: 3, unit: "பின்னங்கள்", n: 2, q: 7, st: "open", at: at("10:00"), tid: "x", tname: "Nila", ph: true, from: "s", la: at("10:00"), sg: "pend", ...over });

test("Thread: where each stands in his words; it opens on what waits on him", () => {
  expect(threadWords(help({}))).toBe("Nila ஆசிரியர் விளக்குவார்");
  expect(threadWords(help({ sg: "fol" }))).toBe("ஆசிரியர் பதில் அனுப்பினார்");
  expect(threadWords(help({ sg: "fol", rp: true }))).toBe("ஆசிரியரின் பதிலுக்காக");
  expect(threadWords(help({ sg: "fol", pw: true, ph: false }))).toBe("படம் அனுப்பு");
  expect(threadWords(help({ sg: "fol", tu: true }))).toBe("புரிந்ததா? ✓ அழுத்து");
  expect(threadWords(help({ sg: "und" }))).toBe("✓ நீ புரிந்தது என்றாய்");
  expect(threadWords(help({ sg: "closed", st: "class" }))).toBe("✓ வகுப்பில் விளக்கப்பட்டது");
  const lines = [help({ id: "p" }), help({ id: "f1", sg: "fol", rp: true, la: at("12:00") }), help({ id: "f2", sg: "fol", la: at("11:00") })];
  expect(openStage(lines, null)).toBe("fol");
  expect(openStage([help({})], null)).toBe("pend");
  expect(openStage(lines, "closed")).toBe("closed");
  // What waits on him first, then the newest; one row a thread.
  expect(stageRows([...lines, help({ id: "f2", aid: "b", sg: "fol", la: at("11:00") })], "fol", null).map((l) => l.id)).toEqual(["f2", "f1"]);
});

test("chats: who continues, tags still in the words, the tag being typed, a reaction's counts", () => {
  const m = (w: string, t: string, n = "Mira") => ({ w, at: at(t), n });
  expect(continues(m("s:1", "10:00"), m("s:1", "10:03"))).toBe(true);
  expect(continues(m("s:1", "10:00"), m("s:1", "10:06"))).toBe(false);
  expect(continues(m("s:1", "10:00"), m("s:2", "10:01"))).toBe(false);
  expect(continues(m("u:1", "10:00", "ARISTORA AI"), m("u:1", "10:01", "ARISTORA AI"))).toBe(false);
  expect(tagsIn("hi @Mira J and @Omar", [{ id: "1", n: "Mira J" }, { id: "2", n: "Sara" }, { id: "1", n: "Mira J" }])).toEqual(["1"]);
  expect(typingTag("hello @Mi", 9)).toEqual({ q: "Mi", from: 6, to: 9 });
  expect(typingTag("hello @Mi there", 15)).toBeNull();
  expect(typingTag("@", 1)).toEqual({ q: "", from: 0, to: 1 });
  expect(reacted({ c: 2 }, undefined, "h")).toEqual({ rx: { c: 2, h: 1 }, my: "h" });
  expect(reacted({ c: 2, h: 1 }, "h", "h")).toEqual({ rx: { c: 2 } });
  expect(reacted({ c: 1 }, "c", "f")).toEqual({ rx: { f: 1 }, my: "f" });
});

test("the reactions are the server's own", () => {
  const server = readFileSync(join(__dirname, "../../convex/lib/chat.ts"), "utf8");
  const m = /export const RX = (\{[^}]+\}) as const;/.exec(server);
  expect(m).not.toBeNull();
  const rx = new Function(`return ${m![1]}`)() as Record<string, string>;
  expect(RX).toEqual(rx);
});

test("the line icons are the family app's, letter for letter", () => {
  const web = readFileSync(join(__dirname, "../../src/family/ui.tsx"), "utf8");
  for (const [name, d] of Object.entries(PATHS)) expect(web).toContain(`  ${name}: ${JSON.stringify(d)},`);
});

test("the page opens the hub's screens through its own listener, closing what is open first", () => {
  const app = readFileSync(join(__dirname, "../../src/family/app.tsx"), "utf8");
  expect(app).toContain('addEventListener("aristora-open", app)');
  for (const k of ["us", "chat", "mate", "book"] as const) {
    const js = openPage(k, "id<1>", k === "book" ? 4 : undefined);
    const told: unknown[] = [];
    const backs: number[] = [];
    let state: Record<string, unknown> = { f: 1 };
    const win = { dispatchEvent: (e: { detail: unknown }) => told.push(e.detail) };
    class CustomEvent {
      detail: unknown;
      constructor(_t: string, o: { detail: unknown }) {
        this.detail = o.detail;
      }
    }
    const history = {
      get state() {
        return state;
      },
      back: () => {
        backs.push(1);
        state = {};
      },
    };
    const timers: (() => void)[] = [];
    new Function("window", "history", "CustomEvent", "setTimeout", js)(win, history, CustomEvent, (f: () => void) => timers.push(f));
    while (timers.length) timers.shift()!();
    expect(backs.length).toBe(1);
    expect(told).toEqual([{ k, id: "id<1>", ...(k === "book" ? { n: 4 } : {}) }]);
    expect(js).not.toContain("id<1>");
  }
});

test("the Us page's chips show what the family app's chips show", () => {
  const web = readFileSync(join(__dirname, "../../src/family/us.tsx"), "utf8");
  const wins = /const WINS = new Set<UsItem\["k"\]>\(\[([^\]]+)\]\)/.exec(web)?.[1];
  expect(wins).toBeTruthy();
  expect([...US_WINS].sort()).toEqual(wins!.split(",").map((x) => x.trim().replace(/"/g, "")).sort());
  // Help (5 Dec 2026, Ask help in Us): the app's doubts chip carries the help posts too; the family app keeps Doubts.
  // Mine (6 Dec 2026) is the app's own: the family app has no such chip.
  for (const [k, label] of US_CHIPS) if (k !== "mine") expect(web).toContain(k === "ask" ? `["ask", "🙋 Doubts"]` : `["${k}", "${label}"]`);
  expect(US_CHIPS.find(([k]) => k === "ask")?.[1]).toBe("🙋 Help");
  expect(US_CHIPS[1]).toEqual(["mine", "👤 Mine"]);
  for (const k of ["q", "learn"] as const) expect(web).toContain(US_NONE[k]);
  const lines = [
    item({ id: "a", k: "stage" }),
    item({ id: "b", k: "post", qn: true }),
    item({ id: "c", k: "ask" }),
    item({ id: "d", k: "learn" }),
    item({ id: "e", k: "shout" }),
    item({ id: "f", k: "post" }),
    item({ id: "g", k: "rank" }),
    item({ id: "h", k: "learn", mine: true }),
  ];
  const ids = (k: keyof typeof usShows) => lines.filter(usShows[k]).map((m) => m.id).join("");
  expect(ids("all")).toBe("abcdefgh");
  expect(ids("mine")).toBe("h");
  expect(ids("q")).toBe("b");
  expect(ids("ask")).toBe("c");
  expect(ids("learn")).toBe("dh");
  expect(ids("win")).toBe("ae");
  expect(ids("tch")).toBe("bef");
  expect([topNum(0), topNum(982), topNum(9999), topNum(12_345)]).toEqual(["0", "982", "9999", "12k"]);
});

test("the Us page's top row presses the family app's own buttons, closing what is open first", () => {
  const app = readFileSync(join(__dirname, "../../src/family/app.tsx"), "utf8");
  const row = app.slice(app.indexOf('<div class="f-toprow">'), app.indexOf("/** The tabs: English"));
  expect(row).toContain('class={`f-who');
  expect(row).toContain('class={`f-pill coin');
  expect(row).toContain('class={`f-fbb f-bellb');
  expect(row).toContain('class="f-fbb" aria-label="Feedback: tell ARISTORA"');
  for (const k of Object.keys(TOP_SEL) as (keyof typeof TOP_SEL)[]) {
    const js = pressTop(k);
    const clicked: string[] = [];
    const backs: number[] = [];
    let state: Record<string, unknown> = { f: 0, me: 1 };
    const document = { querySelector: (q: string) => (q === TOP_SEL[k] ? { click: () => clicked.push(q) } : null) };
    const history = {
      get state() {
        return state;
      },
      back: () => {
        backs.push(1);
        state = {};
      },
    };
    const timers: (() => void)[] = [];
    new Function("window", "history", "document", "setTimeout", js)({}, history, document, (f: () => void) => timers.push(f));
    while (timers.length) timers.shift()!();
    expect(backs.length).toBe(1);
    expect(clicked).toEqual([TOP_SEL[k]]);
  }
});

test("the page's own Us keeps for the child on screen go to the app once (the web app's keep() names)", () => {
  const net = readFileSync(join(__dirname, "../../src/family/net.ts"), "utf8");
  expect(net).toContain("const k = `aristora.family.${look !== null ? \"look\" : staff !== null ? \"staff\" : (currentId ?? \"_\")}.${key}`;");
  const store: Record<string, string> = {
    "aristora.family.kid_a.usGuide": "true",
    "aristora.family.kid_a.usClapped": JSON.stringify(["l1", "l2"]),
    "aristora.family.kid_b.usGuide": "true",
  };
  const sent: unknown[] = [];
  const win = { localStorage: { getItem: (k: string) => store[k] ?? null }, ReactNativeWebView: { postMessage: (x: string) => sent.push(JSON.parse(x)) } };
  new Function("window", usKeeps("kid_a"))(win);
  expect(sent).toEqual([{ t: "usKeeps", id: "kid_a", usGuide: true, usClapped: ["l1", "l2"] }]);
});

test("Ask help in Us: in All only the help posts for him, slotted in by their last word", () => {
  const card = (id: string, la: number, me: HelpCard["me"], sr?: true): HelpCard => ({ id, unitId: "u", no: 1, unit: "", n: 2, q: 8, la, k: 1, me, ...(sr ? { sr } : {}) });
  expect([helpInAll({ me: "mine" }), helpInAll({ me: "help" }), helpInAll({ me: "help", sr: true }), helpInAll({ me: "metoo" }), helpInAll({ me: "blur" })]).toEqual([true, true, false, true, true]);
  const pin = item({ id: "p", k: "post", pin: true, at: at("08:00") });
  const lines = [pin, item({ id: "a", k: "stage", at: at("12:00") }), item({ id: "b", k: "ask", at: at("09:00"), la: at("11:00") }), item({ id: "c", k: "stage", at: at("07:00") })];
  const cards = [card("h1", at("13:00"), "help"), card("h2", at("10:00"), "help", true), card("h3", at("08:30"), "blur")];
  const keys = (show: Parameters<typeof usRows>[2]) => usRows(lines, cards, show).map((r) => (r.k === "us" ? r.m.id : r.k === "help" ? r.c.id : "?"));
  // Pinned first, untouched; a senior's post only under Help; the doubt keeps its place by its last word.
  expect(keys("all")).toEqual(["p", "h1", "a", "b", "h3", "c"]);
  expect(keys("ask")).toEqual(["h1", "b", "h2", "h3"]);
  expect(keys("learn")).toEqual([]);
});

test("a question's state: the server's, else its stage; its colour; who is on it in his words", () => {
  const l = (x: Partial<HelpLine>): HelpLine => ({ aid: "a", id: "r", unitId: "u", no: 1, unit: "", n: 2, q: 8, st: "open", at: 0, tid: "t", tname: "Nila", ph: true, from: "s", la: 0, sg: "pend", ...x });
  expect(stateOf(l({ hs: { s: "ai", turn: true } }))).toEqual({ s: "ai", turn: true });
  expect([stateOf(l({ sg: "pend" })), stateOf(l({ sg: "fol" })), stateOf(l({ sg: "fol", rp: true })), stateOf(l({ sg: "closed", st: "done" })), stateOf(l({ sg: "closed", st: "skip" }))]).toEqual([
    { s: "none" },
    { s: "t", turn: true, bn: "Nila" },
    { s: "t", bn: "Nila" },
    { s: "done" },
    { s: "class" },
  ]);
  expect([toneOf({ s: "kid", turn: true }), toneOf({ s: "none" }), toneOf({ s: "ai" }), toneOf({ s: "t" }), toneOf({ s: "kid" }), toneOf({ s: "class" })]).toEqual(["you", "red", "ai", "tch", "kid", "done"]);
  expect([whoWords({ s: "none" }, at("09:00"), at("12:00")), whoWords({ s: "t", bn: "Raj" }, 0), whoWords({ s: "kid" }, 0), whoWords({ s: "done" }, 0)]).toEqual(["⏳ பதில் இல்லை · 3h", "👩‍🏫 Raj பதில்", "🙋 மாணவர் உதவினார்", "✓ தீர்ந்தது"]);
});

test("Mine: his questions as a tree (each Stage the most urgent first, its Levels, their questions), once each; then his own lines; the yellow number", () => {
  const l = (aid: string, unitId: string, n: number, q: number, la: number, hs: HelpLine["hs"], x: Partial<HelpLine> = {}): HelpLine => ({ aid, id: `r${aid}`, unitId, no: unitId === "u1" ? 2 : 3, unit: unitId === "u1" ? "பின்னங்கள்" : "சுட்டிகள்", n, q, st: "open", at: la, tid: "t", tname: "Nila", ph: true, from: "s", la, sg: "pend", hs, ...x });
  const lines = [
    l("1", "u2", 1, 2, at("08:00"), { s: "kid", bn: "Hari" }),
    l("2", "u2", 1, 6, at("07:00"), { s: "done" }),
    l("3", "u1", 1, 7, at("09:00"), { s: "none" }),
    l("4", "u1", 1, 3, at("10:00"), { s: "t", turn: true, bn: "Nila" }),
    l("5", "u1", 2, 4, at("11:00"), { s: "ai", turn: true }),
    // Asked again in the same Stage: once (the newest).
    l("6", "u1", 1, 3, at("06:00"), { s: "done" }),
  ];
  const mine = item({ id: "p", k: "learn", mine: true, at: at("12:00") });
  const rows = mineRows(lines, [mine, item({ id: "x", k: "learn" })]);
  const said = rows.map((r) =>
    r.k === "mh" ? `mh ${r.n} ${r.turn}` : r.k === "unit" ? `unit ${r.unit} ${r.tones.join(",")}` : r.k === "lv" ? `lv ${r.n}${r.last ? " last" : ""}` : r.k === "q" ? `q ${r.l.q}${r.lastLv ? " lastLv" : ""}${r.lastQ ? " lastQ" : ""}` : r.k === "ph" ? `ph ${r.n}` : `post ${r.m.id}`,
  );
  expect(said).toEqual([
    "mh 5 2",
    "unit பின்னங்கள் you,red,you",
    "lv 1",
    "q 3",
    "q 7 lastQ",
    "lv 2 last",
    "q 4 lastLv lastQ",
    "unit சுட்டிகள் kid,done",
    "lv 1 last",
    "q 2 lastLv",
    "q 6 lastLv lastQ",
    "ph 1",
    "post p",
  ]);
  expect(mineCount(lines)).toBe(2);
  expect(mineRows([], [])).toEqual([]);
});

test("the chips' numbers: what came there since he last opened it (never his own); Help's posts that moved", () => {
  const from = at("08:00");
  const items = [
    item({ id: "w1", k: "stage", at: at("09:00") }),
    item({ id: "w2", k: "flame", at: at("10:00") }),
    item({ id: "w0", k: "stage", at: at("07:00") }),
    item({ id: "m", k: "stage", at: at("10:00"), mine: true }),
    item({ id: "q1", k: "post", qn: true, at: at("09:30") }),
    item({ id: "d1", k: "ask", at: at("11:00") }),
  ];
  const card = (id: string, la: number, me: HelpCard["me"]): HelpCard => ({ id, unitId: "u", no: 1, unit: "", n: 2, q: 8, la, k: 1, me });
  const cards = [card("h1", at("10:30"), "help"), card("h2", at("10:40"), "mine"), card("h3", at("10:50"), "blur")];
  // (A teacher's question is under Questions and Teachers both.)
  expect(chipCounts(items, cards, {}, from)).toEqual({ q: 1, ask: 2, win: 2, tch: 1 });
  // He opened Wins at 9:30: only the one after; All and Mine never get a grey number.
  expect(chipCounts(items, cards, { win: at("09:30"), ask: at("12:00") }, from)).toEqual({ q: 1, win: 1, tch: 1 });
});

test("Help: the ones nobody answered first (the most students, the longest waiting), then in hand, then blurred; solved folded; his own are Mine's", () => {
  const card = (id: string, la: number, x: Partial<HelpCard>): HelpCard => ({ id, unitId: "u", no: 1, unit: "", n: 2, q: 8, la, k: 1, me: "help", ...x });
  const cards = [
    card("inHand", at("12:00"), { open: 2 }),
    card("wait1old", at("11:00"), { wait: 1, old: at("08:00"), open: 1 }),
    card("wait3", at("09:00"), { wait: 3, old: at("10:00"), open: 3 }),
    card("wait1new", at("11:30"), { wait: 1, old: at("11:00"), open: 1 }),
    card("solved", at("12:30"), { open: 0 }),
    card("blur", at("12:40"), { me: "blur" }),
    card("mine", at("12:50"), { me: "mine", open: 1, wait: 1 }),
  ];
  const doubt = item({ id: "doubt", k: "ask", at: at("09:30") });
  const answered = item({ id: "answered", k: "ask", at: at("07:00"), an: 2, la: at("11:45") });
  const h = helpRows([doubt, answered, item({ id: "w", k: "stage" })], cards);
  expect(h.rows.map((r) => (r.k === "us" ? r.m.id : r.c.id))).toEqual(["wait3", "wait1old", "doubt", "wait1new", "inHand", "answered", "blur"]);
  expect(h.solved.map((c) => c.id)).toEqual(["solved"]);
  // A post's own pill.
  expect(cardState(cards[2])).toEqual({ tone: "red", t: "⏳ 3 பேர் காத்திருக்கிறார்கள்" });
  expect(cardState(cards[1])).toEqual({ tone: "red", t: "⏳ காத்திருக்கிறது" });
  expect(cardState(cards[4])).toEqual({ tone: "done", t: "✓ தீர்ந்தது" });
  expect(cardState(card("t", 0, { open: 1, who: [{ at: 0, hs: { s: "t", bn: "Raj" } }] }))).toEqual({ tone: "tch", t: "👩‍🏫 Raj விளக்குகிறார்" });
  expect(cardState(card("m", 0, { me: "mine", hs: { s: "ai", turn: true } }))).toEqual({ tone: "you", t: "➜ உன் முறை" });
});

test("Chats, the 4th tab: every chat of his on one list, newest first, never the Everyone group; the chips, the search, the count", () => {
  const room = (id: string, la: number, x: Partial<ChatLine> = {}): ChatLine => ({ id, k: "g", name: id, la, un: 0, ...x });
  const rooms = {
    groups: [room("Grade 8", at("10:00"), { gg: 8, un: 2 }), room("Everyone", at("12:30"), { gg: 0, un: 5 }), room("Quiz club", 0)],
    dms: [room("Nila", at("11:00"), { k: "d", tch: true, un: 1 }), room("Arun K", at("09:00"), { k: "d", g: 8 })],
  };
  const line = (aid: string, id: string, la: number, x: Partial<HelpLine> = {}): HelpLine => ({ aid, id, unitId: "u", no: 4, unit: "திசைகொண்ட எண்கள்", n: 2, q: 5, st: "open", at: la, tid: "t", tname: "Nila", ph: true, from: "s", la, sg: "pend", ...x });
  // Two asks in one thread are one row; a thread that waits on him is new.
  const lines = [line("a1", "r1", at("12:00"), { sg: "fol" }), line("a2", "r1", at("12:00"), { sg: "fol" }), line("a3", "r2", at("08:00"), { q: 8, sg: "closed", st: "done" })];
  const names = (show: Parameters<typeof chatsRows>[2], find = "") => chatsRows(rooms, lines, show, find).map((r) => (r.k === "c" ? r.c.name : `Q${r.l.q}`));
  expect(names("all")).toEqual(["Q5", "Nila", "Grade 8", "Arun K", "Q8", "Quiz club"]);
  expect(names("un")).toEqual(["Q5", "Nila", "Grade 8"]);
  expect(names("help")).toEqual(["Q5", "Q8"]);
  expect(names("g")).toEqual(["Grade 8", "Quiz club"]);
  // A name finds the chats and the threads with that teacher; a question, its number; the unit, its threads.
  expect(names("all", " nil")).toEqual(["Q5", "Nila", "Q8"]);
  expect(names("all", "q8")).toEqual(["Q8"]);
  expect(names("all", "எண்கள்")).toEqual(["Q5", "Q8"]);
  expect(chatsRows(null, [], "all")).toEqual([]);
  expect([chatsNew({ k: "h", l: line("x", "y", 1, { fresh: true }) }), chatsNew({ k: "h", l: line("x", "y", 1, { sg: "fol", rp: true }) })]).toEqual([true, false]);
  // The tab's red number: groups (the Everyone group's news left out), private chats, threads.
  expect([chatsCount(undefined), chatsCount({ g: 2, d: 1 }), chatsCount({ g: 2, d: 1, h: 3, e: 1 }), chatsCount({ g: 1, d: 0, e: 1 })]).toEqual([0, 3, 5, 0]);
});

test("Aristoo in Us (10 Dec 2026): pinned first; found by its name; never under Help or Groups; Unread only when new; its line; one on the tab", () => {
  const owl = { dot: false, last: { ta: "சரி 😄", by: "owl" as const, at: 1 } };
  expect(aristooFits(null, false, "all", "")).toBe(false);
  expect(aristooFits(owl, false, "help", "")).toBe(true);
  expect(["aris", "அரிஸ்", "Owl", "ஆந்தை", "", "mira"].map((f) => aristooFits(owl, true, "all", f))).toEqual([true, true, true, true, true, false]);
  expect([aristooFits(owl, true, "help", ""), aristooFits(owl, true, "g", ""), aristooFits(owl, true, "un", ""), aristooFits({ ...owl, dot: true }, true, "un", "")]).toEqual([false, false, false, true]);
  expect(aristooText({ dot: true, wait: true, last: owl.last })).toBe("இண்டைக்கு உனக்கு ஒரு செய்தி வைச்சிருக்கிறன் 🦉");
  expect(aristooText(owl)).toBe("சரி 😄");
  expect(aristooText({ dot: false, last: { ta: "hi", by: "me", at: 1 } })).toBe("நீ: hi");
  expect(aristooText({ dot: false })).toMatch(/^ஹாய் சொல்லு/);
  expect([usCount({ g: 2, d: 1 }, { dot: true }), usCount({ g: 2, d: 1 }, { dot: false }), usCount(undefined, null)]).toEqual([4, 3, 0]);
});
