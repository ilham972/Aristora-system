// The race on the phone (6 Dec 2026, Race native): the server's list rules copied letter for letter (convex/lib/race.ts,
// src/family/board.tsx), the three lists, the podium and the rest, what he does next, the page's words (the family app's
// own: src/family/raceTab.tsx), who is online, and the race handed to the page's profiles. Made-up students only: the repo
// is public.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { RaceRow } from "../../convex/lib/race";
import {
  champsOf,
  cupOf,
  endsIn,
  footOf,
  goatOf,
  kickerOf,
  listOf,
  moveOf,
  noneWords,
  num,
  onlineOf,
  owlOf,
  passLine,
  placed,
  placedEver,
  rowsOf,
  subOf,
  viewOf,
  type Board,
} from "../src/leaderboard/rules";
import { keepBoard } from "../src/web/scripts";

const read = (p: string) => readFileSync(join(__dirname, p), "utf8");
const between = (s: string, a: string, b: string) => {
  const i = s.indexOf(a);
  const j = s.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`missing ${a}`);
  return s.slice(i + a.length, j);
};
/** Each block of a copy (split at blank lines) is found as it is in the original. */
const copied = (mine: string, original: string) => {
  const blocks = mine
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  expect(blocks.length).toBeGreaterThan(0);
  for (const b of blocks) expect(original).toContain(b);
  return blocks.length;
};

test("the list rules are the server's own, letter for letter (and endsIn the family app's)", () => {
  const mine = read("../src/leaderboard/rules.ts");
  expect(copied(between(mine, "// ---- copied from convex/lib/race.ts, letter for letter ----", "// ---- end of the copy ----"), read("../../convex/lib/race.ts"))).toBeGreaterThanOrEqual(10);
  expect(copied(between(mine, "// ---- copied from src/family/board.tsx, letter for letter ----", "// ---- end of the copy ----"), read("../../src/family/board.tsx"))).toBe(2);
});

const row = (id: string, n: string, g: number | null, xp: number, over: Partial<RaceRow> = {}): RaceRow => ({ id, n, g, xp, y: 0, p: 0, t: xp, ...over });
// Grade 8: Bilal leads this week (and won last week), Hana is second, Dev and Kumar (him) have no XP this week; Ravi of
// Grade 9 has the most XP ever (the GOAT).
const ROWS: RaceRow[] = [
  row("s_bilal", "Bilal M", 8, 42, { y: 30, p: 60, t: 300 }),
  row("s_hana", "Hana K", 8, 30, { y: 34, t: 210 }),
  row("s_dev", "Dev P", 8, 0, { t: 0 }),
  row("s_kumar", "Kumar S", 8, 0, { t: 120 }),
  row("s_ravi", "Ravi S", 9, 26, { t: 480, o: true }),
];
const board = (over: Partial<Board> = {}): Board => ({ since: Date.UTC(2026, 11, 6, 18, 30) - 7 * 86_400_000, you: "s_kumar", grade: 8, rows: ROWS, wc: 50, top: [], me: null, count: 0, ...over });

test("This week: his grade, by XP this week; the podium, the ones not started at the end with no place", () => {
  const v = viewOf(board(), "week");
  expect(v.head.map((x) => [x.r.n, x.rank])).toEqual([
    ["Bilal M", 1],
    ["Hana K", 2],
  ]);
  expect(v.rest).toEqual([]);
  expect(v.notYet.map((x) => x.r.n)).toEqual(["Dev P", "Kumar S"]);
  expect(v.mine?.rank).toBeNull();
  // Last week's #1 wears the crown this week; the GOAT is Ravi (every grade, XP ever).
  expect([...v.crowns]).toEqual(["s_bilal"]);
  expect(v.goat).toBe("s_ravi");
  expect(v.grades).toBe(false);
  // Hana was first yesterday: Bilal moved up one, she down one.
  expect(v.head[0].move).toBe(1);
  expect(v.head[1].move).toBe(-1);
  expect(owlOf(v)).toBe("happy");
  expect(passLine(v)).toEqual({ pre: "ஒரு Level செய்: நீயும் இந்த வார race இல் சேர்வாய்!" });
});

test("All time: his grade by XP ever; the GOAT: every grade, its #1 alone on his card", () => {
  const ever = viewOf(board(), "ever");
  expect(ever.head.map((x) => x.r.n)).toEqual(["Bilal M", "Hana K", "Kumar S"]);
  expect(ever.mine?.rank).toBe(3);
  expect(ever.crowns.size).toBe(0);
  expect(owlOf(ever)).toBe("strong");
  // 210 − 120 + 1 = 91 XP passes Hana.
  expect(passLine(ever)).toEqual({ pre: "இன்னும் ", b: "91 XP", post: " எடுத்தால் Hana ஐ முந்துவாய்!" });
  const goat = viewOf(board(), "goat");
  expect(goat.head.map((x) => x.r.n)).toEqual(["Ravi S"]);
  expect(goat.rest.map((x) => x.r.n)).toEqual(["Bilal M", "Hana K", "Kumar S"]);
  expect(goat.notYet.map((x) => x.r.n)).toEqual(["Dev P"]);
  expect(goat.grades).toBe(true);
  // 480 − 120 + 1 = 361 XP makes him the GOAT.
  expect(passLine(goat)).toEqual({ pre: "GOAT ஆக இன்னும் ", b: "361 XP", post: "!" });
});

test("at the top: keep it (violet); the GOAT himself; his own photo on his own row", () => {
  const lead = viewOf(board({ you: "s_bilal" }), "week", "photo_key_1");
  expect(lead.first).toBe(true);
  expect(owlOf(lead)).toBe("cool");
  expect(passLine(lead)).toEqual({ pre: "நீ முதலிடத்தில்! இதைக் காப்பாற்று.", top: true });
  expect(lead.head[0].r.pic).toBe("photo_key_1");
  expect(lead.head[1].r.pic).toBeUndefined();
  const goat = viewOf(board({ you: "s_ravi", grade: 9 }), "goat");
  expect(passLine(goat)).toEqual({ pre: "நீ தான் ARISTORA வின் GOAT! யாரும் முந்த விடாதே.", top: true });
  // Nobody racing yet: the list's own words; a list nobody joined has no podium.
  const empty = viewOf(board({ rows: ROWS.map((r) => ({ ...r, xp: 0, y: 0, t: 0 })) }), "week");
  expect(empty.head).toEqual([]);
  expect(noneWords("week")).toBe("இந்த வாரம் இன்னும் யாரும் இல்லை. நீ முதலாவதாக வா!");
});

test("the header's words, the moves, the numbers, the kept list", () => {
  expect(kickerOf("week", 8)).toBe("This week · Grade 8");
  expect(kickerOf("ever", null)).toBe("All time · My grade");
  expect(kickerOf("goat", 8)).toBe("All time · ARISTORA");
  const b = board();
  expect(subOf(null, "week", 0)).toBe("…");
  expect(subOf(b, "week", b.since + 2 * 86_400_000 + 3_600_000)).toBe("Ends in 4d 23h");
  expect(subOf(b, "ever", 0)).toBe("XP ever · never resets");
  expect(subOf(b, "goat", 0)).toBe("Every grade · XP ever");
  expect(endsIn(0, 7 * 86_400_000 - 5 * 60_000)).toBe("5 min");
  expect(moveOf(2)).toEqual({ t: "▲2", up: true, label: "Up 2 since yesterday" });
  expect(moveOf(-1)).toEqual({ t: "▼1", up: false, label: "Down 1 since yesterday" });
  expect(moveOf("new")?.t).toBe("▲");
  expect(moveOf(null)).toBeNull();
  expect(num(2140)).toBe("2,140");
  expect(num(1234567)).toBe("1,234,567");
  expect(num(999)).toBe("999");
  expect(listOf("goat")).toBe("goat");
  expect(listOf(undefined)).toBe("week");
  expect(listOf("league")).toBe("week");
  expect(rowsOf(b, "week").map((r) => r.id)).not.toContain("s_ravi");
  expect(rowsOf(b, "goat")).toHaveLength(5);
});

test("the last line: the crown and Monday's coins only this week", () => {
  expect(footOf("week", 1, 50)).toBe(
    "👑 = கடந்த வார முதலிடம். திங்கள்: ஒவ்வொரு grade இன் முதலிடத்துக்கு 50 coins (கடந்த வாரம் வென்றவர் தவிர: அடுத்தவருக்கு). புதிய வாரம், எல்லோருக்கும் புதிய வாய்ப்பு. உன் XP எல்லாம் All time இல் என்றும் இருக்கும்.",
  );
  expect(footOf("week", 0, 0)).toBe("புதிய வாரம், எல்லோருக்கும் புதிய வாய்ப்பு. உன் XP எல்லாம் All time இல் என்றும் இருக்கும்.");
  expect(footOf("ever", 1, 50)).toBe("நீ எடுத்த ஒவ்வொரு XP உம் இங்கே: இது என்றும் குறையாது.");
  expect(footOf("goat", 1, 50)).toContain("அதிக XP எடுத்தவர் GOAT");
});

test("every sentence on the page is the family app's own (raceTab.tsx)", () => {
  const web = read("../../src/family/raceTab.tsx");
  const mine = read("../src/leaderboard/rules.ts") + read("../src/leaderboard/parts.tsx") + read("../src/leaderboard/LeaderboardPage.tsx");
  const tamil = [
    "ஒரு Level செய்: நீயும் இந்த வார race இல் சேர்வாய்!",
    "ஒரு Level செய்: உன் முதல் XP இங்கே என்றும் இருக்கும்!",
    "நீ தான் ARISTORA வின் GOAT! யாரும் முந்த விடாதே.",
    "நீ முதலிடத்தில்! இதைக் காப்பாற்று.",
    "GOAT ஆக இன்னும் ",
    " எடுத்தால் ",
    " ஐ முந்துவாய்!",
    "இந்த வாரம் இன்னும் யாரும் இல்லை. நீ முதலாவதாக வா!",
    "இன்னும் யாரும் இல்லை. நீ முதலாவதாக வா!",
    "இன்னும் தொடங்கவில்லை",
    "இந்த வாரம் கற்றவர்கள்",
    "உன் வகுப்பில் எல்லோரும் ஒரு Level செய்தால் Grade cup உங்களுடையது!",
    "முதலிடம் = திங்கள் +",
    "👑 = கடந்த வார முதலிடம். ",
    "புதிய வாரம், எல்லோருக்கும் புதிய வாய்ப்பு. உன் XP எல்லாம் All time இல் என்றும் இருக்கும்.",
    "எல்லா grade உம், எல்லா நாளும்: அதிக XP எடுத்தவர் GOAT. யாராவது முந்தினால் GOAT அவருக்குப் போகும்.",
    "நீ எடுத்த ஒவ்வொரு XP உம் இங்கே: இது என்றும் குறையாது.",
  ];
  for (const t of tamil) {
    expect(web).toContain(t);
    expect(mine).toContain(t);
  }
  for (const t of ["This week", "All time", "GOAT", "Studying now", "Online", "Grade cup", "Greatest of all time", "Every grade · XP ever", "XP ever · never resets"]) expect(web).toContain(t);
});

test("who is online: studying first apart, himself first, then his grade; nothing while the owner's switch is off", () => {
  const live = { show: true, on: ["s_hana", "s_ravi", "s_kumar"], study: { s_bilal: 4 } };
  const o = onlineOf(ROWS, live, "s_kumar", 8);
  expect(o.studying.map((r) => r.id)).toEqual(["s_bilal"]);
  expect(o.online.map((r) => r.id)).toEqual(["s_kumar", "s_hana", "s_ravi"]);
  expect(onlineOf(ROWS, { ...live, show: false }, "s_kumar", 8)).toEqual({ studying: [], online: [] });
  expect(onlineOf(ROWS, null, "s_kumar", 8)).toEqual({ studying: [], online: [] });
});

test("the copied rules agree with each other: places shared on equal XP, the GOAT by name on a tie, the cup", () => {
  const tie = [row("a", "Arun K", 8, 10), row("b", "Bala R", 8, 10), row("c", "Chitra S", 8, 4)];
  expect(placed(tie).map((x) => x.rank)).toEqual([1, 1, 3]);
  expect(placedEver(tie).map((x) => x.rank)).toEqual([1, 1, 3]);
  expect(goatOf(tie)?.id).toBe("a");
  expect(champsOf(tie).size).toBe(0);
  expect(cupOf(ROWS).map((c) => [c.g, c.n, c.of])).toEqual([
    [9, 1, 1],
    [8, 2, 4],
  ]);
});

test("the race handed to the page's profiles: its own keep for this child, a script that runs", () => {
  const js = keepBoard("kid_1", { rows: [{ n: "</script><b>" }], you: "kid_1" });
  expect(js).toContain('"aristora.family.kid_1.board"');
  expect(js).not.toContain("</script>");
  const store: Record<string, string> = {};
  const window = { localStorage: { setItem: (k: string, v: string) => (store[k] = v) } };
  new Function("window", js)(window);
  expect(JSON.parse(store["aristora.family.kid_1.board"]).rows[0].n).toBe("</script><b>");
});
