// The words of the teaching stages (22 Dec 2026, lib/teachStages.ts), as a chat writes them and as the T page and the
// printed sheets draw them. Plain text with a few signs, never HTML, so nothing in it can run, load or post, and a
// person can read it as it is:
// - maths between dollars: "$3m^2n^4$" (letters slant by themselves; ^ raises and _ lowers one letter, one number or a
//   {group}; [ ] = an empty answer box, [7] = the box with its answer in it; {a/b} = a stacked fraction; - and * print as
//   − and ×). For every unit, not only numbers (23 Dec 2026): {2, 4, 6} = a set with its braces, √{50} and ∛8 = roots,
//   [[1, 2; 3, 4]] = a matrix, "மீ" = words that stand upright (cm, kg, sin, log … do by themselves, and so do m, g, l
//   after a number and a space: "250 g");
// - **bold**, and a new line for a line break;
// - a line that starts with @ is a drawing on its own:
//     "@ladder 2:12 2:6 3:3 :1"   the division ladder of the government's book (divisor : number, [ ] = a box; "2:12,18"
//                                 = two numbers side by side, for their common factors or multiples)
//     "@sum 47 | + 38 | = 85"     a column sum, right-aligned, a line over each "=" row; spaces make columns: "@sum kg g |
//                                 5 250 | + 2 900 | = 8 150"
//     "@table எண்|அடி // $49$|$7$"     a table: its head, then a row after each //
//     "@c $2 × 2 = 2^2$"               a line of its own, in the middle
// Pure: the server checks the same words the phone draws (`textProblem`), and `textHtml` escapes every letter.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The most letters one piece of text may have. */
export const TEXT_MAX = 1200;
/** Maths longer than this may break over two lines (a phone 320 px wide holds about this much). */
const LONG = 24;

class Bad extends Error {}

/** Where the group opened at `i` closes. */
function closing(s: string, i: number, open: string, close: string): number {
  let deep = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === open) deep++;
    else if (s[j] === close && --deep === 0) return j;
  }
  throw new Bad(`"${s.slice(i, i + 12)}" opens ${open} and never closes it`);
}

/** A slash at the top of a group ("a/b", not "{1/2}" inside it): -1 = none. */
function slashAt(s: string): number {
  let deep = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "{" || s[i] === "[") deep++;
    else if (s[i] === "}" || s[i] === "]") deep--;
    else if (s[i] === "/" && deep === 0) return i;
  }
  return -1;
}

/** Words of two letters or more that stand upright in maths: units and functions. */
const UPRIGHT = new Set("mm cm km mg kg ml cl dl kl ha min sin cos tan log lg antilog".split(" "));
/** A one-letter unit: only after a number and a space ("250 g", "5 m^2"; algebra writes "5m"). */
const UNIT = /^[mglLsh]$/;
/** Two capitals or more name points, a line or a figure ("AB", "∠PQR"): upright, as the books print them. */
const POINTS = /^[A-Z][\u0300-\u036f]*(?:[A-Z][\u0300-\u036f]*)+$/;
/** A run of letters: Latin and small Greek, with the marks typed over them (a hat over an angle's letter). */
const LETTERS = /^[A-Za-zα-ορ-ω][A-Za-zα-ορ-ω\u0300-\u036f]*/;

const box = (inner: string) => (inner.trim() ? `<span class="stg-b f">${maths(inner.trim())}</span>` : `<span class="stg-b"></span>`);

/** The one thing after a ^, a _ or a root: a box, a group, or one letter or whole number. */
function atom(s: string, i: number, after = "to raise after ^"): { html: string; next: number } {
  if (s[i] === "{") {
    const j = closing(s, i, "{", "}");
    return { html: maths(s.slice(i + 1, j)), next: j + 1 };
  }
  if (s[i] === "[") {
    const j = closing(s, i, "[", "]");
    return { html: box(s.slice(i + 1, j)), next: j + 1 };
  }
  const n = /^(\d+(?:\.\d+)?|[A-Za-zα-ω])/.exec(s.slice(i));
  if (!n) throw new Bad(`"${s.slice(Math.max(0, i - 6), i + 2)}": nothing ${after}`);
  return { html: maths(n[0]), next: i + n[0].length };
}

/** "1, 2; 3, 4" → a matrix in round brackets. */
function matrix(s: string): string {
  const rows = s.split(";").map((r) => r.split(",").map((x) => x.trim()));
  if (rows.some((r) => r.length !== rows[0].length)) throw new Bad(`[[${s}]]: every row of a matrix needs as many numbers`);
  return `<span class="stg-mx">${rows.map((r) => `<span>${r.map((x) => `<span>${maths(x)}</span>`).join("")}</span>`).join("")}</span>`;
}

/** What stands between two dollars. */
function maths(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; ) {
    const c = s[i];
    if (c === "^" || c === "_") {
      const a = atom(s, i + 1);
      // "k^32^4" would draw k with 32 and 4 on top of each other: which number is raised must be said.
      if (s[a.next] === "^") throw new Bad(`"${s.slice(Math.max(0, i - 1), a.next + 2)}": two powers run together; put the first in { }, as k^{3}2^4`);
      out += c === "^" ? `<sup>${a.html}</sup>` : `<sub>${a.html}</sub>`;
      i = a.next;
    } else if (c === "{") {
      const j = closing(s, i, "{", "}");
      const inner = s.slice(i + 1, j);
      const at = slashAt(inner);
      // No slash = a set: its braces are part of what is written.
      out += at < 0 ? `{${maths(inner)}}` : `<span class="stg-f"><i>${maths(inner.slice(0, at))}</i><i>${maths(inner.slice(at + 1))}</i></span>`;
      i = j + 1;
    } else if (c === "[" && s[i + 1] === "[") {
      const j = s.indexOf("]]", i);
      if (j < 0) throw new Bad(`"${s.slice(i, i + 12)}" opens [[ and never closes it`);
      out += matrix(s.slice(i + 2, j));
      i = j + 2;
    } else if (c === "[") {
      const j = closing(s, i, "[", "]");
      out += box(s.slice(i + 1, j));
      i = j + 1;
    } else if (c === "√" || c === "∛") {
      const a = atom(s, i + 1, `under ${c}`);
      out += `<span class="stg-r">${c === "∛" ? "<small>3</small>" : ""}<svg viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M.5 12.5L2.8 11.2L5.8 19L9.7 .8" fill="none" stroke="currentColor" stroke-width="1.3" vector-effect="non-scaling-stroke"/></svg><i>${a.html}</i></span>`;
      i = a.next;
    } else if (c === '"') {
      const j = s.indexOf('"', i + 1);
      if (j < 0) throw new Bad('a " with no second "');
      const w = s.slice(i + 1, j);
      out += `<span class="stg-u${/[\u0B80-\u0BFF]/.test(w) ? " ta" : ""}">${esc(w)}</span>`;
      i = j + 1;
    } else if (c === "}" || c === "]") {
      throw new Bad(`a ${c} that nothing opened`);
    } else if (LETTERS.test(c)) {
      const w = LETTERS.exec(s.slice(i))![0];
      const up = UPRIGHT.has(w) || POINTS.test(w) || (UNIT.test(w) && /[\d}\]] +$/.test(s.slice(0, i)));
      out += up ? `<span class="stg-u">${w}</span>` : `<i class="v">${w}</i>`;
      i += w.length;
    } else {
      out += c === "-" ? "−" : c === "*" ? "×" : esc(c);
      i++;
    }
  }
  return out;
}

/** A part's label stays with its words ("(ii)" never ends a line) and no line starts with a comma: spaces that don't break. */
const glue = (s: string) => s.replace(/(\((?:[ivx]{1,4}|[a-z])\)) +/g, "$1\u00a0").replace(/ +(?=[,;:])/g, "\u00a0");

/** One line of words with its maths and its bold. */
function inline(s: string): string {
  let out = "";
  let bold = false;
  s.split("$").forEach((piece, i, all) => {
    if (i % 2 === 1) {
      if (i === all.length - 1) throw new Bad("a $ with no second $");
      if (!piece.trim()) throw new Bad("two dollars with nothing between them");
      // A short expression stays on one line; a long working may go on to the next.
      out += `<span class="stg-m${piece.trim().length > LONG ? " w" : ""}">${maths(piece.trim())}</span>`;
      return;
    }
    piece.split("**").forEach((t, k) => {
      if (k > 0) {
        bold = !bold;
        out += bold ? "<b>" : "</b>";
      }
      if (t.includes("^")) throw new Bad(`"${t.trim().slice(0, 24)}": a ^ outside the dollars`);
      out += esc(glue(t));
    });
  });
  if (bold) throw new Bad("a ** with no second **");
  return out;
}

/** A ladder's cell: a number (or a few, "12,18"), or a box (with its answer in it, or empty). */
function cell(s: string): string {
  if (!s) return "";
  const all = s.split(",");
  for (const x of all) if (!/^(\d+|\[\d*\])$/.test(x)) throw new Bad(`@ladder: "${x}" is not a number or a box []`);
  return all.length === 1 ? `<span class="stg-m">${maths(s)}</span>` : all.map((x) => `<span class="stg-m nx">${maths(x)}</span>`).join("");
}

/** A column sum: rows of a sign and its columns, a line over each "=" row; words in the first row are the columns' heads. */
function sum(rest: string): string {
  const rows = rest
    .replace(/\[ +\]/g, "[]")
    .split("|")
    .map((r) => r.trim().split(/\s+/).filter(Boolean));
  if (rows.length < 2 || rows.some((r) => !r.length)) throw new Bad('@sum: "47 | + 38 | = 85"');
  const cells = rows.map((r) => {
    const sign = /^[-+−×÷*=]$/.test(r[0]) ? r[0] : "";
    return { sign, at: sign ? r.slice(1) : r };
  });
  const n = Math.max(...cells.map((c) => c.at.length));
  return `<div class="stg-sum">${cells
    .map(({ sign, at }, i) => {
      const head = i === 0 && !at.some((x) => /[\d[]/.test(x));
      const pad = Array.from({ length: n - at.length }, () => "<span></span>").join("");
      return `<div${head ? ' class="hd"' : sign === "=" ? ' class="eq"' : ""}><span>${sign && sign !== "=" ? maths(sign) : ""}</span>${pad}${at.map((x) => `<span>${head ? esc(x) : maths(x)}</span>`).join("")}</div>`;
    })
    .join("")}</div>`;
}

function block(line: string): string {
  const [, name, rest] = /^@([a-z]+)\s*(.*)$/s.exec(line) ?? [];
  if (name === "c") return `<div class="stg-c">${inline(rest)}</div>`;
  if (name === "ladder") {
    const rows = rest.replace(/\[ +\]/g, "[]").split(/\s+/).filter(Boolean).map((r) => r.split(":"));
    if (rows.length < 2 || rows.some((r) => r.length !== 2)) throw new Bad('@ladder: "2:12 2:6 3:3 :1"');
    return `<div class="stg-lad">${rows.map(([d, n]) => `<div><span>${cell(d)}</span><span>${cell(n)}</span></div>`).join("")}</div>`;
  }
  if (name === "sum") return sum(rest);
  if (name === "table") {
    const rows = rest.split("//").map((r) => r.split("|").map((x) => x.trim()));
    if (rows.length < 2 || rows.some((r) => r.length !== rows[0].length)) throw new Bad("@table: every row needs as many cells as the head");
    const [head, ...body] = rows;
    return `<table class="stg-tb"><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((x) => `<td>${inline(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  throw new Bad(`"@${name ?? line.slice(1, 10)}" is not a drawing the app knows (ladder, sum, table, c)`);
}

function html(text: string): string {
  let out = "";
  let words = false; // the line before was words: a break between two lines of words, none beside a drawing
  for (const line of text.split("\n")) {
    if (line.startsWith("@")) {
      out += block(line);
      words = false;
    } else {
      out += (words ? "<br>" : "") + inline(line);
      words = true;
    }
  }
  return out;
}

/** The text drawn: safe HTML (every letter escaped; only this file's own tags). A text it can't read shows as it is. */
export function textHtml(text: string): string {
  try {
    return html(text);
  } catch {
    return esc(text);
  }
}

/** What is wrong with a text ("" = fine), in plain words. */
export function textProblem(text: unknown, max = TEXT_MAX): string {
  if (typeof text !== "string" || !text.trim()) return "no words";
  if (text.length > max) return `${text.length} letters; ${max} at most`;
  if (/<\s*\/?[a-z]/i.test(text)) return "HTML in it: write plain words, with the maths between dollars";
  try {
    html(text);
    return "";
  } catch (e) {
    return e instanceof Bad ? e.message : "words the app can't read";
  }
}

const UP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", n: "ⁿ", x: "ˣ", y: "ʸ", m: "ᵐ", a: "ᵃ", b: "ᵇ", p: "ᵖ" };

/** The text as plain letters (for a message, a label, or to compare two questions): "3m²n⁴", boxes as □. */
export function textWords(text: string): string {
  return text
    .replace(/^@(ladder|sum|table|c)\s*/gm, "")
    .replace(/\s*\/\/\s*/g, " · ")
    .replace(/\*\*/g, "")
    .replace(/\$[^$]*\$/g, (m) => m.replace(/"/g, ""))
    .replace(/\[\[([^\]]*)\]\]/g, "($1)")
    .replace(/\[\s*\]/g, "□")
    .replace(/\[([^\]]*)\]/g, "$1")
    .replace(/\^\{([^}]*)\}|\^(\d+|[A-Za-z]|□)/g, (_, g: string | undefined, one: string | undefined) => {
      const s = g ?? one ?? "";
      return [...s].every((c) => UP[c]) ? [...s].map((c) => UP[c]).join("") : `^${s.length > 1 ? `(${s})` : s}`;
    })
    .replace(/_\{?([A-Za-z0-9]+)\}?/g, "$1")
    .replace(/([√∛])\{([^{}]*)\}/g, "$1($2)")
    .replace(/(\d)(?=\{[^{}]*\/[^{}]*\})/g, "$1 ") // a mixed number: "7 1/2", never "71/2"
    .replace(/\{([^{}]*)\/([^{}]*)\}/g, "$1/$2")
    .replace(/\$/g, "")
    .replace(/-/g, "−")
    .replace(/[ \t]+/g, " ")
    .trim();
}
