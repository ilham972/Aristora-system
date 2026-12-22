// The words of the teaching stages (22 Dec 2026, lib/teachStages.ts), as a chat writes them and as the T page and the
// printed sheets draw them. Plain text with a few signs, never HTML, so nothing in it can run, load or post, and a
// person can read it as it is:
// - maths between dollars: "$3m^2n^4$" (letters slant by themselves; ^ raises one letter, one number or a {group};
//   [ ] = an empty answer box, [7] = the box with its answer in it; {a/b} = a stacked fraction; - and * print as − and ×);
// - **bold**, and a new line for a line break;
// - a line that starts with @ is a drawing on its own:
//     "@ladder 2:12 2:6 3:3 :1"   the division ladder of the government's book (divisor : number, [ ] = a box)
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

const box = (inner: string) => (inner.trim() ? `<span class="stg-b f">${maths(inner.trim())}</span>` : `<span class="stg-b"></span>`);

/** One raised (or lowered) thing: a box, a group, or one letter or whole number. */
function atom(s: string, i: number): { html: string; next: number } {
  if (s[i] === "{") {
    const j = closing(s, i, "{", "}");
    return { html: maths(s.slice(i + 1, j)), next: j + 1 };
  }
  if (s[i] === "[") {
    const j = closing(s, i, "[", "]");
    return { html: box(s.slice(i + 1, j)), next: j + 1 };
  }
  const n = /^(\d+|[A-Za-z])/.exec(s.slice(i));
  if (!n) throw new Bad(`"${s.slice(Math.max(0, i - 6), i + 2)}": nothing to raise after ^`);
  return { html: maths(n[0]), next: i + n[0].length };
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
      out += at < 0 ? maths(inner) : `<span class="stg-f"><i>${maths(inner.slice(0, at))}</i><i>${maths(inner.slice(at + 1))}</i></span>`;
      i = j + 1;
    } else if (c === "[") {
      const j = closing(s, i, "[", "]");
      out += box(s.slice(i + 1, j));
      i = j + 1;
    } else if (c === "}" || c === "]") {
      throw new Bad(`a ${c} that nothing opened`);
    } else if (/[A-Za-z]/.test(c)) {
      const w = /^[A-Za-z]+/.exec(s.slice(i))![0];
      out += `<i class="v">${w}</i>`;
      i += w.length;
    } else {
      out += c === "-" ? "−" : c === "*" ? "×" : esc(c);
      i++;
    }
  }
  return out;
}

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
      out += esc(t);
    });
  });
  if (bold) throw new Bad("a ** with no second **");
  return out;
}

/** A ladder's cell: a number, or a box (with its answer in it, or empty). */
function cell(s: string): string {
  if (!s) return "";
  if (!/^(\d+|\[\d*\])$/.test(s)) throw new Bad(`@ladder: "${s}" is not a number or a box []`);
  return `<span class="stg-m">${maths(s)}</span>`;
}

function block(line: string): string {
  const [, name, rest] = /^@([a-z]+)\s*(.*)$/s.exec(line) ?? [];
  if (name === "c") return `<div class="stg-c">${inline(rest)}</div>`;
  if (name === "ladder") {
    const rows = rest.replace(/\[ +\]/g, "[]").split(/\s+/).filter(Boolean).map((r) => r.split(":"));
    if (rows.length < 2 || rows.some((r) => r.length !== 2)) throw new Bad('@ladder: "2:12 2:6 3:3 :1"');
    return `<div class="stg-lad">${rows.map(([d, n]) => `<div><span>${cell(d)}</span><span>${cell(n)}</span></div>`).join("")}</div>`;
  }
  if (name === "table") {
    const rows = rest.split("//").map((r) => r.split("|").map((x) => x.trim()));
    if (rows.length < 2 || rows.some((r) => r.length !== rows[0].length)) throw new Bad("@table: every row needs as many cells as the head");
    const [head, ...body] = rows;
    return `<table class="stg-tb"><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((x) => `<td>${inline(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  throw new Bad(`"@${name ?? line.slice(1, 10)}" is not a drawing the app knows (ladder, table, c)`);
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
    .replace(/^@(ladder|table|c)\s*/gm, "")
    .replace(/\s*\/\/\s*/g, " · ")
    .replace(/\*\*/g, "")
    .replace(/\[\s*\]/g, "□")
    .replace(/\[([^\]]*)\]/g, "$1")
    .replace(/\^\{([^}]*)\}|\^(\d+|[A-Za-z]|□)/g, (_, g: string | undefined, one: string | undefined) => {
      const s = g ?? one ?? "";
      return [...s].every((c) => UP[c]) ? [...s].map((c) => UP[c]).join("") : `^${s.length > 1 ? `(${s})` : s}`;
    })
    .replace(/\{([^}]*)\}/g, "$1")
    .replace(/\$/g, "")
    .replace(/-/g, "−")
    .replace(/[ \t]+/g, " ")
    .trim();
}
