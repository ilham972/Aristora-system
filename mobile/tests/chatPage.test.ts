// The one Us page's rules (mobile/src/chat/home.ts): rooms, rings, Help's units. Made-up lines only.
import type { HelpCard, HelpLine } from "../../convex/help";
import type { UsItem } from "../../convex/lib/us";
import { askChose, askLevels, askWhoOf, helpUnits, lineText, lostQs, mineByUnit, paperOf, playOrder, RING_MS, rings, roomLines, roomNews, roomOf, unitQs } from "../src/chat/home";

const NOW = 1_800_000_000_000;
const line = (x: Partial<UsItem> & Pick<UsItem, "id" | "k">): UsItem => ({ at: NOW - 60_000, c: 0, ...x }) as UsItem;
const card = (x: Partial<HelpCard> & Pick<HelpCard, "id">): HelpCard =>
  ({ unitId: "u3", no: 3, unit: "பின்னங்கள்", n: 2, q: 8, la: NOW - 1000, k: 1, me: "help", open: 1, ...x }) as HelpCard;
const mine = (x: Partial<HelpLine> & Pick<HelpLine, "id">): HelpLine =>
  ({ aid: "a", unitId: "u3", no: 3, unit: "பின்னங்கள்", n: 2, q: 8, st: "open", at: NOW - 5000, tid: "t", tname: "Nila", ph: true, from: "s", la: NOW - 1000, sg: "p", ...x }) as unknown as HelpLine;

describe("rooms", () => {
  it("puts each line in its room", () => {
    expect(roomOf(line({ id: "1", k: "post" }), 8)).toBe("notices");
    expect(roomOf(line({ id: "2", k: "post", qn: true }), 8)).toBe("grade");
    expect(roomOf(line({ id: "3", k: "post", spot: true }), 8)).toBe("grade");
    expect(roomOf(line({ id: "4", k: "stage", sid: "s1", n: "Kavin" }), 8)).toBe("wins");
    expect(roomOf(line({ id: "5", k: "shout" }), 8)).toBe("wins");
    expect(roomOf(line({ id: "6", k: "ask", g: 8 }), 8)).toBe("help");
    expect(roomOf(line({ id: "7", k: "ask", g: 7 }), 8)).toBe("junior");
    expect(roomOf(line({ id: "8", k: "ask", g: 9 }), 8)).toBeNull();
    expect(roomOf(line({ id: "9", k: "learn", g: 9 }), 8)).toBe("wins");
    expect(roomOf(line({ id: "10", k: "learn", g: 9, mine: true }), 8)).toBe("wins");
  });
  it("keeps the server's order inside each room", () => {
    const r = roomLines([line({ id: "a", k: "post" }), line({ id: "b", k: "flame", sid: "s", n: "R" }), line({ id: "c", k: "post" })], 8);
    expect(r.notices.map((m) => m.id)).toEqual(["a", "c"]);
    expect(r.wins.map((m) => m.id)).toEqual(["b"]);
  });
  it("counts notices, dots chatter, numbers his turn", () => {
    const r = roomLines([line({ id: "a", k: "post", at: NOW }), line({ id: "b", k: "stage", sid: "s", n: "K", at: NOW })], 8);
    const n = roomNews(r, 0, [], [mine({ id: "t1", hs: { s: "t", turn: true } as never })], { notices: NOW - 10 }, 0);
    expect(n.notices).toBe(1);
    expect(n.wins).toBe(true);
    expect(n.grade).toBe(false);
    expect(n.turn).toBe(1);
    expect(roomNews(r, 3, [], [], { notices: NOW + 1, wins: NOW + 1 }, 0)).toMatchObject({ notices: 0, wins: false, grade: true, turn: 0, help: false });
  });
});

describe("rings", () => {
  const items = [
    line({ id: "w1", k: "stage", sid: "s1", n: "Kavin", g: 8, at: NOW - 3000 }),
    line({ id: "w2", k: "flame", sid: "s1", n: "Kavin", g: 8, at: NOW - 2000, x: 7 }),
    line({ id: "w3", k: "bday", sid: "s2", n: "Arun", g: 9, at: NOW - 1000 }),
    line({ id: "w4", k: "champs", ppl: [{ sid: "s3", n: "Ravi", g: 8 }, { sid: "me", n: "Me", g: 8 }], at: NOW - 500 }),
    line({ id: "old", k: "stage", sid: "s4", n: "Old", at: NOW - RING_MS - 1 }),
    line({ id: "p", k: "post", at: NOW }),
    line({ id: "c", k: "count", x: 23, at: NOW - 100 }),
  ];
  it("has his ring first, ARISTORA second, one piece a win, a day only", () => {
    const r = rings(items, "me", 8, {}, NOW, 12);
    expect(r.map((x) => x.who)).toEqual(["me", "aristora", "s3", "s1", "s2"]);
    expect(r[0].pieces.map((p) => p.id)).toEqual(["w4"]);
    expect(r[1].pieces[0].today).toBe(12);
    expect(r[1].pieces[1].id).toBe("c");
    expect(r.find((x) => x.who === "s1")!.pieces.map((p) => p.id)).toEqual(["w1", "w2"]);
    expect(r.some((x) => x.who === "s4")).toBe(false);
  });
  it("puts seen rings last, and his own is there even with nothing", () => {
    const r = rings(items, "nobody", 8, { w4: 1 }, NOW, 0);
    expect(r[0]).toMatchObject({ who: "nobody", me: true, pieces: [] });
    expect(r.slice(2).map((x) => x.who)).toEqual(["s1", "s2", "s3", "me"]);
    expect(playOrder(r, "s1").map((x) => x.who)).toEqual(["s1", "s2"]);
  });
});

describe("Help's units", () => {
  const cards = [
    card({ id: "h1", q: 4, wait: 3, k: 3, who: [{ n: "A", pic: "p1" }, { n: "B", pic: "p2" }] as never }),
    card({ id: "h2", q: 9, open: 0 }),
    card({ id: "h3", unitId: "u5", no: 5, unit: "விகிதம்", n: 1, q: 2, wait: 1 }),
    card({ id: "h4", unitId: "u4", no: 4, unit: "சதவீதம்", me: "blur", wait: 5 }),
  ];
  const lines = [mine({ id: "t8", q: 8, hs: { s: "t", turn: true } as never })];
  it("orders by his turn, then waiting, then blurred last", () => {
    const u = helpUnits(cards, lines);
    expect(u.map((x) => x.unitId)).toEqual(["u3", "u5", "u4"]);
    expect(u[0]).toMatchObject({ qs: 3, wait: 3, solved: 1, turn: 1, faces: ["p1", "p2"] });
    expect(u[2].blur).toBe(1);
  });
  it("lists a unit's questions by Level", () => {
    const q = unitQs("u3", cards, lines);
    expect(q.map((l) => [l.n, l.qs.map((x) => x.q)])).toEqual([[2, [4, 8, 9]]]);
    expect(q[0].qs.find((x) => x.q === 8)?.line?.id).toBe("t8");
  });
});

describe("previews", () => {
  it("says each room's newest line in words", () => {
    expect(lineText(line({ id: "1", k: "post", by: "Nila", t: "நாளை 4 மணி" }))).toBe("Nila ஆசிரியர்: நாளை 4 மணி");
    expect(lineText(line({ id: "2", k: "stage", n: "Kavin" }))).toBe("🏁 Stage முடிந்தது: Kavin");
    expect(lineText(line({ id: "3", k: "ask", g: 8, t: "ஏன்?" }))).toBe("🙋 Grade 8 மாணவர்: ஏன்?");
    expect(lineText(undefined)).toBe("");
  });
});

describe("Help's small rows and a thread's blanks", () => {
  it("groups his questions by unit, his turn first", () => {
    const u = mineByUnit([mine({ id: "a", unitId: "u5", no: 5, unit: "U5", n: 2, q: 9 }), mine({ id: "b", n: 3, q: 1, hs: { s: "t", turn: true } as never }), mine({ id: "c", n: 1, q: 4 })]);
    expect(u.map((x) => [x.unitId, x.turn, x.qs.map((l) => l.q)])).toEqual([
      ["u3", 1, [4, 1]],
      ["u5", 0, [9]],
    ]);
  });
  it("puts each part's answer in its blanks, marked as the part", () => {
    expect(paperOf([{ ok: true, typed: ["3/4"] }, { ok: null, typed: [] }, { ok: false, typed: ["5", "8"] }])).toEqual({ vals: ["3/4", "5", "8"], marks: [true, false, false] });
  });
});

test("Ask help: the Levels he lost marks in (the last first), their lost questions, who sees it", () => {
  const lv = (n: number, s: string, got: number | undefined, max = 10, nm?: string) => ({ n, s, got, max, ...(nm ? { nm } : {}) });
  const worlds = [
    { unitId: "u3", no: 3, ta: "எண்கள்", levels: [lv(1, "done", 10), lv(2, "done", 7), lv(3, "check", 4, 10, "3·1"), lv(4, "class", 2), lv(5, "play", undefined)] },
    { unitId: "u4", no: 4, ta: "திசைகொண்ட எண்கள்", levels: [lv(1, "done", 9), lv(2, "pre", 3)] },
  ];
  // Marked (done, or checked by the phone) and short of full marks; in class or not played: not yet.
  expect(askLevels(worlds).map((l) => `${l.no}.${l.n}`)).toEqual(["4.1", "3.3", "3.2"]);
  expect(askLevels(worlds, "u3").map((l) => l.name)).toEqual(["3·1", "2"]);
  expect(askLevels(worlds, "u9")).toEqual([]);
  const qs = [
    { q: 1, got: 2, max: 2 },
    { q: 2, got: 0, max: 2 },
    { q: 3, got: null, max: 3 },
    { q: 4, got: 1, max: 3, free: true as const },
    { q: 5, got: 1, max: 2 },
  ];
  expect(lostQs(qs).map((q) => q.q)).toEqual([2, 5]);
  expect(askChose("all", false)).toEqual({ pub: true, hide: false });
  expect(askChose("anon", false)).toEqual({ pub: true, hide: true });
  expect(askChose("t", false)).toEqual({ pub: false, hide: false });
  expect(askChose("one", false)).toEqual({ one: true });
  // His own thread with one teacher keeps what he chose.
  expect(askChose("all", true)).toEqual({});
  expect(askWhoOf({ one: true })).toBe("one");
  expect(askWhoOf({ pub: true, hn: true })).toBe("anon");
  expect(askWhoOf({ pub: true })).toBe("all");
  expect(askWhoOf({})).toBe("t");
});
