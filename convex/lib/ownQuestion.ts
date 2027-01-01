// A question of ours in the question book (31 Dec 2026, the founder: "new questions also not appear there"; lib/planBook.ts).
// Teach's plan holds its words as signs (lib/stageText.ts); here they become what every other question of the book is: its
// printed HTML, exactly the past-paper-workbook engine's short question, and its line of the answer key.
// - Three places show that HTML with nothing but the book's own style (the T page, the printed book, the students' app), so
//   a sign is drawn with the engine's classes (`.nb .mi sup .frc .ab table.gt`) and, where the engine has none (a root, a
//   matrix, a ladder, a column sum), with its size written on it. The parser is the stages' own: only the skin is new.
// - An empty box is the engine's answer blank, as wide as what goes in it (known from its kind, or from the answer, where the
//   same box stands with its number). Where the phone takes the answer in the printed blanks (`fill`) each one says so.
// - The answer is the key's plain words: bold = the final answer; an answer with nothing bold is all of it the answer.
// Pure: the cut (server), a chat's tools and the tests run the same lines.

import { boldRuns, KEY_TEXT_MAX, type KeyAnswer } from "./key";
import { ROOT_SVG, textHtml, textWords, type Skin } from "./stageText";
import { divides, LADDER_MM, type OwnItem, type StageType } from "./teachStages";

/** Where a past paper's name stands on its question. */
export const OWN_SOURCE = "புதிய வினா";
/** A drawing wider than this is drawn smaller (mm): the column is 185, a question's words start 14 in. */
const FIG_MAX = 160;

/** The engine's own air round a blank among words (its `.st .ab`): two lines with a blank each don't touch. In a table: none. */
const AIR = ";margin:.8mm .4mm";

const EMPTY = /\[ *\]/g;
/** Every table of a text: its cells, the head first. */
const tablesOf = (text: string) =>
  text
    .split("\n")
    .filter((l) => l.startsWith("@table"))
    .map((l) => l.replace(/^@table\s*/, "").split("//").map((r) => r.split("|").map((x) => x.trim())));
/** Where "[ ]" is a box: in a line's maths, and in the whole of a ladder or a column sum (elsewhere it is two signs). */
const drawn = (line: string) => (/^@(?:ladder|sum)\b/.test(line) ? line : (line.match(/\$[^$]*\$/g) ?? []).join(" "));
const boxesIn = (text: string) => text.split("\n").flatMap((l) => [...drawn(l).matchAll(/(?<!\[)\[([^[\]]*)\](?!\])/g)].map((m) => m[1].trim()));
const emptyIn = (text: string) => text.split("\n").reduce((n, l) => n + (drawn(l).match(EMPTY)?.length ?? 0), 0);

/**
 * What goes into each empty box of a question, in printed order ("" = not known): from its kind (`fill`), else from its
 * answer, which writes the same boxes full ("343 = 7^[ ]" → "343 = 7^[3]"), a table cell by cell.
 */
export function blankWords(x: OwnItem): string[] {
  const n = emptyIn(x.ask);
  if (!n) return [];
  if (x.k?.k === "fill" && x.k.b.length === n) return x.k.b.map((b) => b.v[0]);
  const lines = (text: string) => text.split("\n").filter((l) => !l.startsWith("@table")).join("\n");
  const free = emptyIn(lines(x.ask));
  const full = boxesIn(lines(x.a)).filter(Boolean);
  const answers = tablesOf(x.a);
  const out: string[] = [];
  let table = -1;
  let k = 0;
  for (const line of x.ask.split("\n")) {
    if (!line.startsWith("@table")) {
      for (let i = emptyIn(line); i > 0; i--) out.push(full.length === free ? textWords(`$${full[k++]}$`) : "");
      continue;
    }
    const rows = tablesOf(line)[0];
    const same = answers[++table];
    rows.forEach((r, i) =>
      r.forEach((cell, j) => {
        const empty = emptyIn(cell);
        const said = same?.[i]?.[j];
        const its = said === undefined ? [] : boxesIn(said).filter(Boolean);
        for (let b = 0; b < empty; b++) out.push(its.length === empty ? textWords(`$${its[b]}$`) : empty === 1 && said !== undefined && /^\$?\[ *\]\$?$/.test(cell) ? textWords(said) : "");
      }),
    );
  }
  return out;
}

/** An empty box's width (mm) for what is written in it by hand: the engine's own widths (one figure 9, "3²" 11, "4 × 4 × n × n" 36). */
export function blankMm(words: string, raised = false): number {
  const letters = [...words.replace(/[\u0B82\u0BBE-\u0BCD\u0BD7]/g, "")].length;
  if (raised) return Math.round((4.8 + 2.2 * Math.max(0, letters - 1)) * 10) / 10;
  if (!letters) return 11;
  return Math.min(60, Math.round(6.4 + (/[\u0B80-\u0BFF]/.test(words) ? 3 : 2.3) * letters));
}

/** The book's look (the engine's classes, else sizes written on the piece). `words` = what goes in each empty box, `fill` = the phone's answer goes in them. */
function bookSkin(words: string[], fill: boolean): Skin {
  let at = 0;
  const cell = (more: string) => `display:table-cell;${more}`;
  const row = (inner: string, more = "") => `<div style="display:table-row${more}">${inner}</div>`;
  return {
    math: (h, long) => (long ? `<span>${h}</span>` : `<span class="nb">${h}</span>`),
    letters: (w, upright) => (upright ? w : `<span class="mi">${w}</span>`),
    raised: (h, up, box) => (box ? h : up ? `<sup><span class="nb">${h}</span></sup>` : `<sub><span class="nb">${h}</span></sub>`),
    box: (inner, place) => {
      const high = place !== "";
      const small = `height:4.2mm;border-radius:.6mm;vertical-align:${place === "down" ? "-.5em" : ".62em"}`;
      // With its answer in it (an example in the question): never a blank of the phone's.
      if (inner) return `<span class="ab" style="width:auto;text-align:center;${high ? `min-width:4.8mm;padding:0 .8mm;font-size:.8em;line-height:4.3mm;${small}` : `min-width:9mm;height:auto;padding:0 1.6mm;line-height:7mm${AIR}`}">${inner}</span>`;
      const w = blankMm(words[at++] ?? "", high);
      return `<span class="ab" style="width:${w}mm${high ? `;${small}` : AIR}"${fill ? ` data-fill="${at}"` : ""}></span>`;
    },
    fraction: (a, b) => `<span class="frc"><span class="nu">${a}</span><span class="de">${b}</span></span>`,
    root: (h, cube) =>
      `<span style="display:inline-flex;align-items:stretch;vertical-align:middle;line-height:1.12">${cube ? '<span style="align-self:flex-start;font-size:.58em;margin-right:-.42em;line-height:1.1">3</span>' : ""}${ROOT_SVG("flex:none;width:.62em;height:auto")}<span style="border-top:.8pt solid #000;padding:.3mm .8mm 0 .5mm">${h}</span></span>`,
    matrix: (rows) =>
      `<span style="display:inline-table;vertical-align:middle;border:solid #000;border-width:0 .9pt;border-radius:3mm / 50%;padding:.2mm 1mm;text-align:center;line-height:1.25">${rows
        .map((r) => `<span style="display:table-row">${r.map((x) => `<span style="${cell("padding:0 1.6mm")}">${x}</span>`).join("")}</span>`)
        .join("")}</span>`,
    centre: (h) => `<div style="text-align:center;margin:.6mm 0">${h}</div>`,
    ladder: (rows) =>
      `<div style="display:table;margin:.8mm 0;line-height:1.24">${rows
        .map(([d, n], i) => {
          const line = i === rows.length - 1 ? "transparent" : "#000";
          return row(
            `<span style="${cell(`width:7mm;text-align:right;padding:0 1.4mm;border-right:1pt solid ${line}`)}">${d}</span><span style="${cell(`min-width:11mm;padding:0 2mm;border-bottom:1pt solid ${line}`)}">${n}</span>`,
          );
        })
        .join("")}</div>`,
    pair: (h) => `<span class="nb" style="display:inline-block;min-width:6.4mm;text-align:right">${h}</span>`,
    sum: (rows) =>
      `<div style="display:table;margin:.8mm 0;line-height:1.3;font-variant-numeric:lining-nums tabular-nums">${rows
        .map(({ sign, cells, kind }) =>
          row([sign, ...cells].map((x) => `<span style="${cell(`padding:.2mm 1.4mm 0;text-align:right${kind === "hd" ? ";font-size:.8em;font-weight:600" : kind === "eq" ? ";border-top:.9pt solid #000" : ""}`)}">${x}</span>`).join("")),
        )
        .join("")}</div>`,
    table: (head, body) =>
      `<div style="margin:1.6mm 0 1mm"><table class="gt"><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${body.map((r) => `<tr>${r.map((x) => `<td>${x.replaceAll(AIR, "")}</td>`).join("")}</tr>`).join("")}</table></div>`,
  };
}

/** Its words drawn as the book draws a question's. */
export const ownWords = (x: OwnItem) => textHtml(x.ask, bookSkin(blankWords(x), x.k?.k === "fill"));

/** A drawing as the engine places a wide one: under the words, in the middle, its size in mm written on it. */
function figure(svg: string): string {
  const open = /^<svg[^>]*>/.exec(svg)?.[0] ?? "";
  const mm = (name: string) => Number(new RegExp(`\\s${name}="([\\d.]+)mm"`).exec(open)?.[1]) || 0;
  const view = /\sviewBox="([^"]+)"/.exec(open)?.[1].trim().split(/[\s,]+/).map(Number) ?? [];
  const tall = view.length === 4 && view[2] > 0 && view[3] > 0 ? view[3] / view[2] : 1;
  const w0 = mm("width") || (mm("height") ? mm("height") / tall : 50);
  const w = Math.min(FIG_MAX, w0);
  const h = ((mm("height") || w0 * tall) * w) / w0;
  const size = `width="${w.toFixed(2)}mm" height="${h.toFixed(2)}mm"`;
  const tag = open.replace(/\s(?:width|height)="[^"]*"/g, "").replace(/^<svg/, `<svg ${size}`);
  const placed = /\sstyle=/.test(tag) ? tag : tag.replace(/^<svg/, '<svg style="position:absolute;left:0;top:0"');
  return `<div class="qfig"><div class="dg" style="width:${w.toFixed(2)}mm;height:${h.toFixed(2)}mm">${placed}${svg.slice(open.length)}</div></div>`;
}

/**
 * The room to write under it (mm), as the engine gives a past paper's: what the plan says; else none where he fills the
 * printed boxes (8 when he has to work it out first; a table is its own room), a ladder's height where he divides, and by
 * its steps: one 8, two 11, more 15. Its own steps count, else its Type's worked examples'.
 */
export function ownRoom(t: StageType, x: OwnItem): number {
  if (x.mm !== undefined) return x.mm;
  const steps = x.s?.length ?? Math.max(0, ...t.ex.map((e) => e.s.length));
  if (emptyIn(x.ask)) return divides(t) || (steps > 1 && !x.ask.includes("@table")) ? 8 : 0;
  return divides(t) ? LADDER_MM : steps > 2 ? 15 : steps === 2 ? 11 : 8;
}

/** The question as printed, under the number `q` of the book. */
export function ownHtml(t: StageType, x: OwnItem, q: number): string {
  const mm = ownRoom(t, x);
  const room = mm >= 1 ? `<div class="wz" style="height:${mm.toFixed(1)}mm"></div>` : "";
  const fig = x.fig ? figure(x.fig) : "";
  // As the engine: the room stands with the words, or under the drawing.
  return `<div class="si" data-q="${q}" data-b="${q}.0"><div class="sih"><span class="qn${q >= 100 ? " q3" : ""}">${q}</span><div class="sib"><div class="src">${OWN_SOURCE}</div><div class="sit">${ownWords(x)}</div>${fig ? "" : room}</div></div>${fig}${fig ? room : ""}</div>`;
}

/** One line of words for the key: the bold kept, the spaces round it too. */
const bolded = (line: string) =>
  line
    .split("**")
    .map((s) => `${/^\s/.test(s) ? " " : ""}${textWords(s)}${/\s$/.test(s) && s.trim() ? " " : ""}`)
    .join("**");

/** A ladder's or a sum's signs without the spaces inside its boxes; an empty box as □. */
const tight = (rest: string) => rest.replace(/\[ *([^\]]*?) *\]/g, (_, x: string) => x || "□");
/** A division ladder said in words: "2:12 2:6 3:3 :1" → "12 ÷ 2 = 6, 6 ÷ 2 = 3, 3 ÷ 3 = 1"; of two numbers "(12, 18) ÷ 2 = (6, 9)". */
function ladderWords(rest: string): string {
  const rows = tight(rest).split(/\s+/).filter(Boolean).map((r) => r.split(":"));
  const of = (n: string) => (n.includes(",") ? `(${n.split(",").join(", ")})` : n);
  return rows.slice(0, -1).map(([d, n], i) => `${of(n)} ÷ ${d} = ${of(rows[i + 1][1])}`).join(", ");
}
/** A column sum in one line: "47 + 38 = 85"; under heads, each number with its own: "5 kg 250 g + 2 kg 900 g = 8 kg 150 g". */
function sumWords(rest: string): string {
  const rows = tight(rest).split("|").map((r) => r.trim().split(/\s+/));
  const head = rows[0].some((x) => /[\d□]/.test(x)) ? null : rows.shift()!;
  return rows
    .map((r) => {
      const sign = /^[-+−×÷*=]$/.test(r[0]) ? `${r.shift()} ` : "";
      // The columns stand on the right; one digit a column = one number.
      const n = head ? r.map((x, i) => `${x} ${head[head.length - r.length + i] ?? ""}`.trim()).join(" ") : r.join(r.every((x) => /^[\d□]$/.test(x)) ? "" : " ");
      return `${sign}${n}`;
    })
    .join(" ");
}

/** The key's words of an answer: its lines (" / " breaks a line there), a table row by row with what he filled in bold. */
function keyWords(x: OwnItem): string {
  const asked = tablesOf(x.ask);
  let table = -1;
  const lines = x.a.split("\n").flatMap((line): string[] => {
    const [, name, rest] = /^@([a-z]+)\s*(.*)$/s.exec(line) ?? [];
    if (name === "table") {
      const mine = asked[++table];
      return tablesOf(line)[0].map((r, i) =>
        r
          .map((c, j) => {
            const w = textWords(c).replace(/\*\*/g, "");
            // What he had to write: the cell the question left empty, or a box in the answer.
            const his = mine?.[i]?.[j] !== undefined ? /\[ *\]/.test(mine[i][j]) : boxesIn(c).some(Boolean);
            return his && w ? `**${w}**` : w;
          })
          .join(" | "),
      );
    }
    if (name === "ladder") return [ladderWords(rest)];
    if (name === "sum") return [textWords(sumWords(rest))];
    return [bolded(line)];
  });
  const all = lines.map((l) => l.trim().replace(/ +(?=[,;])/g, "")).filter(Boolean).join(" / ");
  const said = all.includes("**") ? all : `**${all}**`;
  if (said.length <= KEY_TEXT_MAX) return said;
  // Longer than a key's line may be: the answer itself, without its working.
  const only = boldRuns(said).filter(([, b]) => b).map(([s]) => s.trim()).join(" | ");
  return `**${only.length + 4 <= KEY_TEXT_MAX ? only : `${only.slice(0, KEY_TEXT_MAX - 5).trimEnd()}…`}**`;
}

/** Its line of the answer key, as every other question's: the words a teacher corrects by, and how the phone takes the answer. */
export const ownAnswer = (x: OwnItem, q: number): KeyAnswer => ({ q, a: keyWords(x), ...(x.k !== undefined ? { t: x.k } : {}) });
