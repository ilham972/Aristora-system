// A question of ours as the question book prints one (31 Dec 2026, convex/lib/ownQuestion.ts): the engine's short question with
// nothing but the book's own classes, blanks as wide as what goes in them, the room to write, its line of the answer key.
// Made-up questions only (the repo is public).
import { describe, expect, test } from "vitest";
import { boldRuns, checkKey, KEY_TEXT_MAX, slotProblem, slotsIn } from "../convex/lib/key";
import { blankMm, blankWords, OWN_SOURCE, ownAnswer, ownHtml, ownRoom, ownWords } from "../convex/lib/ownQuestion";
import { unsafeHtml } from "../convex/lib/questions";
import { textHtml, textProblem, textWords } from "../convex/lib/stageText";
import type { OwnItem, StageType } from "../convex/lib/teachStages";
import { shownLines } from "../src/answerText";
import { madeUpPlan, own } from "./stagesPlan";

const type = (steps: string[] = ["$1$"]): StageType => ({ ...madeUpPlan([[{ d: [own(1), own(2)] }]]).skills[0].types[0], ex: [{ q: "$1$", s: steps.map((m) => ({ m })), a: "$1$" }] });
const q = (ask: string, a = "$1$", more: Partial<OwnItem> = {}): OwnItem => ({ ask, a, ...more });
/** Every sign the stages can write, once. */
const SIGNS = [
  "ஒரு **சொல்**\nஇரண்டாம் வரி",
  "$3m^2n^4$, $2^{n+1}$, $T_n$, $x_{12}$",
  "${1/2}$, $2{3/4}$, ${x + 1/[ ]}$",
  "$√{50}$, $√{{9/16}}$, $∛8$, $√[ ]$",
  "$A = {2, 4, 6}$, $B = {x : x < 5}$",
  "$[[1, 2; 3, x]]$",
  '$250 g$, $5 cm$, $12 "மீ"$, $sin 30°$, $∠PQR$',
  "@ladder 2:12,18 3:[ ],9 :2,3",
  "@sum kg g | 5 250 | + 2 [ ] | = 8 150",
  "@table எண்|வர்க்கம் // $4$|$[ ]$ // $[ ]$|$25$",
  "@c $2 × 2 = 2^2$",
  "$[ ]^3 = 125$, $2^[ ] = 8$, $x_[ ]$",
  "$[7] + [ ] = 9$, $6^[2]$",
  "$1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9$",
];

describe("our question as the engine prints one", () => {
  test("the engine's short question: its number, whose it is, its words, the room to write", () => {
    expect(ownHtml(type(), q("$2^3$ ஐக் காண்க."), 7)).toBe(
      '<div class="si" data-q="7" data-b="7.0"><div class="sih"><span class="qn">7</span><div class="sib"><div class="src">புதிய வினா</div><div class="sit"><span class="nb">2<sup><span class="nb">3</span></sup></span> ஐக் காண்க.</div><div class="wz" style="height:8.0mm"></div></div></div></div>',
    );
    expect(OWN_SOURCE).toBe("புதிய வினா");
    // A number of three figures in the engine's smaller badge; no room = no box.
    const big = ownHtml(type(), q("$2^3$", "$8$", { mm: 0 }), 104);
    expect(big).toContain('<span class="qn q3">104</span>');
    expect(big).not.toContain("wz");
  });

  test("every sign the stages can use: safe, and drawn with the book's own classes or its size written on it", () => {
    // The classes the book's CSS and the three places that show it know (src/skillPrintCss.ts, src/questionView.ts).
    const known = new Set(["si", "sih", "qn", "sib", "src", "sit", "wz", "nb", "mi", "frc", "nu", "de", "ab", "gt"]);
    for (const s of SIGNS) {
      expect(textProblem(s), s).toBe("");
      const html = ownHtml(type(), q(s), 1);
      expect(unsafeHtml(html), s).toBe("");
      for (const [, c] of html.matchAll(/class="([^"]*)"/g)) for (const x of c.split(" ")) expect(known.has(x), `${x} in ${s}`).toBe(true);
      // The same words as the T page shows: only their dress is another.
      const words = (h: string) => h.replace(/<svg[\s\S]*?<\/svg>/g, "√").replace(/<br>|<\/?(?:div|table|tr|td|th|thead|tbody|p)[^>]*>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      expect(words(ownWords(q(s))), s).toBe(words(textHtml(s)));
    }
    const at = (s: string) => ownWords(q(s));
    expect(at("$3m^2$")).toBe('<span class="nb">3<span class="mi">m</span><sup><span class="nb">2</span></sup></span>');
    expect(at("${1/2}$")).toBe('<span class="nb"><span class="frc"><span class="nu">1</span><span class="de">2</span></span></span>');
    expect(at("$5 cm$")).toBe('<span class="nb">5 cm</span>');
    expect(at("@table அ|ஆ // $4$|$16$")).toBe('<div style="margin:1.6mm 0 1mm"><table class="gt"><tr><th>அ</th><th>ஆ</th></tr><tr><td><span class="nb">4</span></td><td><span class="nb">16</span></td></tr></table></div>');
    // A long sum may go on to the next line, as in the book.
    expect(at("$1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9$")).toBe("<span>1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9</span>");
    // Never HTML of its own.
    expect(at("$x < 5$ & <b>")).toContain("&lt; 5</span> &amp; &lt;b&gt;");
    // The parser goes back to the app's look by itself.
    expect(textHtml("$x$")).toBe('<span class="stg-m"><i class="v">x</i></span>');
  });

  test("an empty box is the engine's blank, as wide as what goes in it: from its kind, else from the full box of its answer", () => {
    expect(blankWords(q("$343 = 7^[ ]$", "$343 = 7^[3]$"))).toEqual(["3"]);
    expect(blankWords(q("$98 = 2 × [ ]$\n$98 = [ ]$", "$98 = 2 × [49]$\n$98 = [2 × 7^2]$"))).toEqual(["49", "2 × 7²"]);
    expect(blankWords(q("$[ ] + [ ] = 9$", "$9$"))).toEqual(["", ""]); // the answer doesn't say
    expect(blankWords(q("$[ ] + [ ] = 9$", "$9$", { k: { k: "fill", b: [{ v: ["4", "5"] }, { v: ["5"] }] } }))).toEqual(["4", "5"]);
    expect(blankWords(q("$[7] + [ ] = 9$", "$[7] + [2] = 9$"))).toEqual([""]); // a full box in the question is no blank: two full ones, one empty
    // A ladder's and a sum's boxes too; outside the maths "[ ]" is two signs, no blank.
    expect(blankWords(q("@ladder 2:12 [ ]:6 :3\n$[ ]$", "@ladder 2:12 [2]:6 :3\n$[36]$"))).toEqual(["2", "36"]);
    expect(blankWords(q("சரியானதில் [ ] இடுக: $[ ] + 1$", "$[36] + 1$"))).toEqual(["36"]);
    // A table cell by cell; a cell he writes words in too.
    const t = q("நிரப்புக: $[ ]$\n@table எண்|வாசி // $4$|$[ ]$ // $[ ]$|ஐந்து", "$[1]$\n@table எண்|வாசி // $4$|நான்கு // $[5]$|ஐந்து");
    expect(blankWords(t)).toEqual(["1", "நான்கு", "5"]);
    // The engine's own widths: one figure 9 mm, "3²" 11, three figures 13, "4 × 4 × n × n" 36; not known 11; small in a power.
    expect(["3", "3²", "243", "4 × 4 × n × n", ""].map((w) => blankMm(w))).toEqual([9, 11, 13, 36, 11]);
    expect([blankMm("4", true), blankMm("12", true), blankMm("x".repeat(80))]).toEqual([4.8, 7, 60]);
    expect(blankMm("நான்கு")).toBeGreaterThan(blankMm("nnn")); // three letters each: Tamil ones are wider by hand
    expect(ownWords(q("$[ ] + 1$", "$[36] + 1$"))).toBe('<span class="nb"><span class="ab" style="width:11mm;margin:.8mm .4mm"></span> + 1</span>');
    // In a table's cell no air round it: the row is as high as the book's.
    expect(ownWords(q("@table அ|ஆ // $4$|$[ ]$", "@table அ|ஆ // $4$|$[16]$"))).toContain('<td><span class="nb"><span class="ab" style="width:11mm"></span></span></td>');
    // In a power it is the engine's small box, raised by itself (the students' app looks for that style).
    expect(ownWords(q("$2^[ ]$", "$2^[3]$"))).toBe('<span class="nb">2<span class="ab" style="width:4.8mm;height:4.2mm;border-radius:.6mm;vertical-align:.62em"></span></span>');
    expect(ownWords(q("$x_[ ]$", "$x_[3]$"))).toContain("vertical-align:-.5em"); // below, for an index
  });

  test("where the phone takes the answer in the printed blanks each one says so, in order; any other kind leaves them plain", () => {
    const k = { k: "fill" as const, b: [{ v: ["2"] }, { v: ["3"] }] };
    const x = q("$[ ] + [1] = [ ]$", "$[2] + [1] = [3]$", { k });
    const html = ownHtml(type(), x, 4);
    expect(html.match(/data-fill="\d"/g)).toEqual(['data-fill="1"', 'data-fill="2"']);
    expect(slotsIn(html).b).toBe(2);
    expect(slotProblem(ownAnswer(x, 4), html)).toBe("");
    expect(slotsIn(ownHtml(type(), q("$[ ] = 3$", "$[3] = 3$", { k: { k: "box", b: [{ v: ["3"] }] } }), 4)).b).toBe(0);
    expect(slotProblem(ownAnswer(q("$[ ] = 3$", "$3$", { k }), 4), ownHtml(type(), q("$[ ] = 3$", "$3$", { k }), 4))).toBe("the book prints 1 blanks, its key uses 2.");
  });

  test("the room to write: what the plan says, else by the work it takes, as the engine's past papers", () => {
    const three = type(["$1$", "$2$", "$3$"]);
    const divided = type(["@ladder 2:6 3:3 :1", "$6 = 2 × 3$"]);
    expect([type(), type(["$1$", "$2$"]), three, divided].map((t) => ownRoom(t, q("$2^3$")))).toEqual([8, 11, 15, 28]);
    // He fills the printed boxes: nothing under them, or 8 mm when he has to work it out first; a table is its own room.
    expect([type(), three, divided].map((t) => ownRoom(t, q("$2^[ ] = 8$")))).toEqual([0, 8, 8]);
    expect([three, divided].map((t) => ownRoom(t, q("@table அ|ஆ // $4$|$[ ]$")))).toEqual([0, 8]);
    // Its own steps before its Type's examples'; the plan's own word before everything.
    expect(ownRoom(three, q("$2^3$", "$8$", { s: [{ m: "$8$" }] }))).toBe(8);
    expect(ownRoom(divided, q("$2^3$", "$8$", { mm: 0 }))).toBe(0);
    // Two examples of the Type: the longer one says how much work it can be.
    expect(ownRoom({ ...type(), ex: [...type().ex, ...three.ex] }, q("$2^3$"))).toBe(15);
  });

  test("a drawing stands under the words in the middle, its size in mm, never wider than the column; the room under it", () => {
    const svg = (tag: string) => `<svg ${tag}><path d="M0 0L10 10" stroke="#000"/></svg>`;
    const html = ownHtml(type(), q("இதைப் பார்க்க.", "$1$", { fig: svg('viewBox="0 0 60 20" width="60mm" height="20mm"') }), 3);
    expect(html).toContain('</div></div></div><div class="qfig"><div class="dg" style="width:60.00mm;height:20.00mm"><svg style="position:absolute;left:0;top:0" width="60.00mm" height="20.00mm" viewBox="0 0 60 20"><path');
    expect(html.endsWith('</svg></div></div><div class="wz" style="height:8.0mm"></div></div>')).toBe(true);
    expect(html.match(/class="wz"/g)).toHaveLength(1);
    const size = (tag: string) => /class="dg" style="([^"]+)"/.exec(ownHtml(type(), q("அ", "$1$", { fig: svg(tag) }), 3))![1];
    expect(size('width="200mm" height="100mm" viewBox="0 0 200 100"')).toBe("width:160.00mm;height:80.00mm");
    expect(size('viewBox="0 0 10 5"')).toBe("width:50.00mm;height:25.00mm"); // no size of its own
    expect(size('viewBox="0 0 10 5" height="20mm"')).toBe("width:40.00mm;height:20.00mm");
    // A style of its own stays (one attribute, never two).
    expect(ownHtml(type(), q("அ", "$1$", { fig: svg('style="color:red" viewBox="0 0 10 5"') }), 3).match(/<svg[^>]*>/)![0].match(/style=/g)).toHaveLength(1);
  });
});

describe("its line of the answer key", () => {
  const a = (answer: string, ask = "$1$") => ownAnswer(q(ask, answer), 1).a;
  test("plain words, bold = the final answer; nothing bold = all of it", () => {
    expect(a("$2^3 = 8$")).toBe("**2³ = 8**");
    expect(a("$8 + 9 =$ **$17$**")).toBe("8 + 9 = **17**");
    expect(a("$u = 6$ , $v = 35$")).toBe("**u = 6, v = 35**");
    expect(a("விடை **$17$** ஆகும்")).toBe("விடை **17** ஆகும்");
    expect(a("$343 = 7^[3]$")).toBe("**343 = 7³**");
    expect(a("@c $2 × 2 = 2^2$")).toBe("**2 × 2 = 2²**");
    // Two lines are two lines on Correction's card.
    expect(a("$63 = 7 × 9$\n$63 = 7 × 3^2$")).toBe("**63 = 7 × 9 / 63 = 7 × 3²**");
    expect(shownLines(a("$63 = 7 × 9$\n**$63 = 7 × 3^2$**")!).map((l) => l.kind)).toEqual(["work", "hero"]);
    // A side of a fraction with a sign in it keeps its brackets: x + 1 over 2 is not x + ½.
    expect(a("${x + 1/2}$")).toBe("**(x + 1)/2**");
    expect(["$x + {1/2}$", "$√{{9/16}}$", "$√{1/2}$", "${{1/2}, {3/4}}$", "${{1/2}/3}$"].map(textWords)).toEqual(["x + 1/2", "√(9/16)", "√(1/2)", "{1/2, 3/4}", "(1/2)/3"]);
    // A minus in a sum, a hyphen in a word (a skill's English name).
    expect(textWords("A made-up name: $5-3$, $a-b$, 5 - 3")).toBe("A made-up name: 5−3, a−b, 5 − 3");
  });
  test("a table row by row, what he had to write in bold; a ladder and a column sum in words", () => {
    expect(a("@table எண்|வர்க்கம்|வாசி // $4$|$[16]$|நான்கு // $[5]$|$25$|ஐந்து", "@table எண்|வர்க்கம்|வாசி // $4$|$[ ]$|$[ ]$ // $[ ]$|$25$|ஐந்து")).toBe("எண் | வர்க்கம் | வாசி / 4 | **16** | **நான்கு** / **5** | 25 | ஐந்து");
    // Another table than the question's: the full boxes say what he wrote.
    expect(a("@table எண்|வர்க்கம் // $4$|$[16]$")).toBe("எண் | வர்க்கம் / 4 | **16**");
    expect(a("@ladder 2:12 2:6 3:3 :1")).toBe("**12 ÷ 2 = 6, 6 ÷ 2 = 3, 3 ÷ 3 = 1**");
    expect(a("@sum 47 | + 38 | = [85]")).toBe("**47 + 38 = 85**");
    // Two numbers in one ladder; a sum under heads; a sum digit by digit.
    expect(a("@ladder 2:12,18 3:[6],9 :2,3")).toBe("**(12, 18) ÷ 2 = (6, 9), (6, 9) ÷ 3 = (2, 3)**");
    expect(a("@sum kg g | 5 250 | + 2 [ 900 ] | = 8 150")).toBe("**5 kg 250 g + 2 kg 900 g = 8 kg 150 g**");
    expect(a("@sum 6 [2] | - 2 7 | = [3] 5")).toBe("**62 − 27 = 35**");
  });
  test("how the phone takes the answer comes along; a key's line is never longer than the key takes", () => {
    const k = { k: "box" as const, b: [{ v: ["8"] }] };
    expect(ownAnswer(q("$2^3$", "$8$", { k }), 12)).toEqual({ q: 12, a: "**8**", t: k });
    expect(Object.keys(ownAnswer(q("$2^3$", "$8$"), 12))).toEqual(["q", "a"]);
    const book = { kind: "master" as const, parts: [{ id: "I" as const, from: 1, to: 1, kind: "short" as const, each: 2 }], levels: [] };
    const long = a(`${"வேலை ".repeat(100)}**$42$**`)!;
    expect(long).toBe("**42**"); // the working goes, the answer stays
    const all = a("அ".repeat(900))!;
    expect(all.length).toBeLessThanOrEqual(KEY_TEXT_MAX);
    expect(boldRuns(all)).toHaveLength(1);
    expect(all.endsWith("…**")).toBe(true);
    for (const x of [long, all]) expect(checkKey([{ q: 1, a: x }], book)).toEqual([]);
  });
});
