// A skill's lesson, the part the phone shares with the server (4 Dec 2026, his plan: "Brilliant-style lessons instead
// of explanation videos ... the owl talks, the student does the maths on the screen, then he goes to the skill's
// Level"). A lesson is a SCRIPT (data), never code or a film: the owl's lines in his spoken Tamil, which tool moves
// when, the checks, and the owl's reply to each common mistake. A wrong word = fix that one line.
//
// This file has no imports on purpose: the Android app carries a copy of it (mobile/src/lesson/core.ts, kept the
// same by mobile/tests/lessonCore.test.ts), so the phone draws, moves and checks exactly what the server checked.
// The server's own rules (the whole check, the voice's hash) are in lib/lessons.ts.
//
// A line's words (`ta`): his spoken Tamil, written once for three uses.
// - `[curious]` an ElevenLabs v4 emotion tag: only the voice reads it.
// - `{4n − 1|நாலு என் கழித்தல் ஒன்னு}` a group: the screen shows the left side as ONE piece (maths in digits, never
//   broken across lines), the voice says the right side (his spoken numbers, TAMIL_LEARNED.md).
// - Everything else: shown and said as it is.
// The screen lights each piece as the voice reaches it (the word times come from the voice's forced alignment).

// ---------------------------------------------------------------- lines

export type Line = {
  /** The line's id in the lesson ("l01", "m02"): the voice, the steps and the teachers' list name it. */
  id: string;
  /** His spoken Tamil with emotion tags and {shown|spoken} groups. */
  ta: string;
  /** For him on the T page only: the line in English and what moves on screen. */
  en?: string;
};

/** One piece on the screen and the spoken words (by their number in `words`) that light it. b < a = said with the next piece. */
export type Piece = { t: string; a: number; b: number };
export type ParsedLine = {
  /** What the voice reads: tags kept, groups spoken. */
  voiced: string;
  /** What is said, without tags: the aligner's text; its words carry the times. */
  spoken: string;
  words: string[];
  /** What the screen shows, piece by piece. */
  pieces: Piece[];
};

const TAG = /\[[^\][{}|]{1,30}\]/g;
const squeeze = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * A line's words for the voice, the aligner and the screen. Throws plain words when the markup is broken (a `{`
 * without its `|` and `}`), so the checker can say which line.
 */
export function parseLine(ta: string): ParsedLine {
  type Atom = { shown: string; spoken: string; glue: boolean };
  const atoms: Atom[] = [];
  let voiced = "";
  let i = 0;
  let space = true;
  while (i < ta.length) {
    const ch = ta[i];
    if (ch === "{") {
      const end = ta.indexOf("}", i);
      const bar = ta.indexOf("|", i);
      if (end < 0 || bar < 0 || bar > end) throw new Error(`a "{" needs its "|" and "}": {shown|spoken}`);
      const inner = ta.slice(i + 1, end);
      if (inner.includes("{")) throw new Error(`a group inside a group`);
      const shown = squeeze(ta.slice(i + 1, bar));
      const spoken = squeeze(ta.slice(bar + 1, end).replace(TAG, " "));
      if (/\[|\]/.test(shown)) throw new Error(`a tag inside a group's shown side`);
      atoms.push({ shown, spoken, glue: !space });
      voiced += ta.slice(bar + 1, end);
      i = end + 1;
      space = false;
      continue;
    }
    if (ch === "}" || ch === "|") throw new Error(`a "${ch}" outside a {shown|spoken} group`);
    if (ch === "[") {
      const m = /^\[[^\][{}|]{1,30}\]/.exec(ta.slice(i));
      if (!m) throw new Error(`a "[" that is not an emotion tag like [curious]`);
      voiced += m[0];
      i += m[0].length;
      // A tag is said by nobody: it neither joins nor splits the words around it.
      continue;
    }
    if (ch === "]") throw new Error(`a "]" without its "["`);
    if (/\s/.test(ch)) {
      voiced += " ";
      space = true;
      i++;
      continue;
    }
    // A plain word: up to the next space, group or tag.
    let j = i;
    while (j < ta.length && !/[\s{}[\]|]/.test(ta[j])) j++;
    const w = ta.slice(i, j);
    atoms.push({ shown: w, spoken: w, glue: !space });
    voiced += w;
    i = j;
    space = false;
  }
  // Glued atoms (no space between) make one piece: "{4n − 1|…}," shows "4n − 1," and says "… ஒன்னு,".
  const merged: Atom[] = [];
  for (const a of atoms) {
    const last = merged[merged.length - 1];
    if (a.glue && last) merged[merged.length - 1] = { shown: last.shown + a.shown, spoken: last.spoken + a.spoken, glue: last.glue };
    else merged.push({ ...a });
  }
  const pieces: Piece[] = [];
  const words: string[] = [];
  for (const m of merged) {
    const own = m.spoken.split(/\s+/).filter(Boolean);
    const a = words.length;
    words.push(...own);
    if (m.shown) pieces.push({ t: m.shown, a: own.length ? a : -1, b: own.length ? a + own.length - 1 : -1 });
  }
  // A piece shown but not said lights with the next one said (or with the last word).
  for (let k = pieces.length - 1; k >= 0; k--) {
    if (pieces[k].a >= 0) continue;
    const next = pieces.slice(k + 1).find((p) => p.a >= 0);
    const at = next ? next.a : Math.max(0, words.length - 1);
    pieces[k] = { ...pieces[k], a: at, b: at - 1 };
  }
  return { voiced: squeeze(voiced), spoken: words.join(" "), words, pieces };
}

// ---------------------------------------------------------------- the pattern machine (the first tool)

/**
 * A cell: "23" a tile with 23 · "?a" an empty tile the student fills (its id "a") · "…" the pattern goes on · "" an
 * empty place. Any other text is shown as it is ("−3", "2¾", "Rs 100", "4n").
 */
export type Cell = string;

export type RowKind = "terms" | "steps" | "plain";
/**
 * A row of the machine, all rows on one grid of columns (column 1 = the first term).
 * - terms: tiles with a comma between every two (his rule for number patterns);
 * - steps: the jump from each term to the next, between the columns ("+4");
 * - plain: a number under each column (the places n, the multiples 4n, the gap −1).
 */
export type Row = {
  id: string;
  k: RowKind;
  c: Cell[];
  /** Its name at the left: "n", "Tₙ", "4n", "Week". */
  l?: string;
  tone?: "violet" | "gold" | "blue" | "rose" | "soft";
};

/** The n machine: a rule, what goes in, what comes out ("?x" = his to fill). */
export type Machine = { r: string; i?: Cell; o?: Cell; il?: string; ol?: string };

/**
 * Figures over the terms, one per column (`n`: the stage drawn over each column, 0 = none):
 * sq n×n dots · tri the triangle 1 + 2 + … + n · rect n by (n + 1) (two triangles) · odd a square in L-shaped layers
 * (1 + 3 + 5 …) · rows: row r holds rows[r][0]·n + rows[r][1] dots · stri / ssq: n triangles / squares of sticks in a row.
 */
export type FigKind = "sq" | "tri" | "rect" | "odd" | "rows" | "stri" | "ssq";
export type Fig = { k: FigKind; n: number[]; rows?: [number, number][] };

export type PatternState = {
  rows: Row[];
  m?: Machine;
  /** Working lines under the machine: each a list of pieces, "?x" a box he fills. */
  w?: Cell[][];
  fig?: Fig;
  /** Lit cells ("t3" = row t, column 3; "m" = the machine; "w2" = working line 2): where the owl points. */
  hi?: string[];
  /** One short line over the tool ("d = 4"). */
  cap?: string;
};

/**
 * A change to the tool: rows by id (same id = replaced in its place, new id = added at the bottom), rows dropped, the
 * machine, working, figure and caption replaced (null = gone), `hi` = where the owl points now ([] = nowhere);
 * `clear` starts from nothing.
 */
export type PatternPatch = {
  clear?: boolean;
  rows?: Row[];
  drop?: string[];
  m?: Machine | null;
  w?: Cell[][] | null;
  fig?: Fig | null;
  hi?: string[];
  cap?: string | null;
};

export const EMPTY_PATTERN: PatternState = { rows: [] };

export function applyPatch(s: PatternState, p: PatternPatch | undefined): PatternState {
  if (!p) return s;
  const base: PatternState = p.clear ? { rows: [] } : s;
  const drop = new Set(p.drop ?? []);
  let rows = base.rows.filter((r) => !drop.has(r.id));
  for (const r of p.rows ?? []) {
    const at = rows.findIndex((x) => x.id === r.id);
    rows = at >= 0 ? rows.map((x, k) => (k === at ? r : x)) : [...rows, r];
  }
  const out: PatternState = { rows };
  const m = p.m === undefined ? base.m : p.m ?? undefined;
  const w = p.w === undefined ? base.w : p.w ?? undefined;
  const fig = p.fig === undefined ? base.fig : p.fig ?? undefined;
  const cap = p.cap === undefined ? base.cap : p.cap ?? undefined;
  // Where the owl points: kept until a change says otherwise ([] = nowhere); every step starts pointing nowhere.
  const hi = p.hi === undefined ? base.hi : p.hi;
  if (m) out.m = m;
  if (w) out.w = w;
  if (fig) out.fig = fig;
  if (cap) out.cap = cap;
  if (hi && hi.length) out.hi = hi;
  return out;
}

/** "?a" → "a"; any other cell → null. */
export function blankOf(c: Cell | undefined): string | null {
  return typeof c === "string" && /^\?[a-z][a-z0-9]{0,7}$/.test(c) ? c.slice(1) : null;
}

/** Every box he can fill in this state, by its id, where it is: "t5" (row t, column 5), "m.i" / "m.o" / "m.r", "w2.3". */
export function blanksIn(s: PatternState): Map<string, string> {
  const out = new Map<string, string>();
  const add = (id: string | null, at: string) => {
    if (id && !out.has(id)) out.set(id, at);
  };
  for (const r of s.rows) r.c.forEach((c, k) => add(blankOf(c), `${r.id}${k + 1}`));
  if (s.m) {
    add(blankOf(s.m.r), "m.r");
    add(blankOf(s.m.i), "m.i");
    add(blankOf(s.m.o), "m.o");
  }
  (s.w ?? []).forEach((line, k) => line.forEach((c, j) => add(blankOf(c), `w${k + 1}.${j + 1}`)));
  return out;
}

/** The same state with these boxes filled ("a" → "23"): what he sees once he is right, or once the owl shows it. */
export function fillBlanks(s: PatternState, vals: Record<string, string>): PatternState {
  const f = (c: Cell): Cell => {
    const id = blankOf(c);
    return id && vals[id] !== undefined ? vals[id] : c;
  };
  return {
    ...s,
    rows: s.rows.map((r) => ({ ...r, c: r.c.map(f) })),
    ...(s.m ? { m: { ...s.m, r: f(s.m.r), ...(s.m.i !== undefined ? { i: f(s.m.i) } : {}), ...(s.m.o !== undefined ? { o: f(s.m.o) } : {}) } } : {}),
    ...(s.w ? { w: s.w.map((line) => line.map(f)) } : {}),
  };
}

/** The columns of the grid: the longest terms or plain row (a steps row sits between them). */
export function columnsOf(s: PatternState): number {
  let n = 0;
  for (const r of s.rows) n = Math.max(n, r.k === "steps" ? r.c.length + 1 : r.c.length);
  if (s.fig) n = Math.max(n, s.fig.n.length);
  return n;
}

// ---------------------------------------------------------------- the steps

/**
 * What the student does: `fill` the boxes of the tool (`want`: box id → the right answer), `pick` one of 2–4 chips
 * (`opts`, `ok` = the right one's number from 0), `tap` one cell (`at`: "t3").
 */
export type Ask =
  | { k: "fill"; want: Record<string, string>; keys?: string }
  | { k: "pick"; opts: string[]; ok: number }
  | { k: "tap"; at: string };

/** A common mistake: what he answered (a box id → his answer; or the chip's number; or the cell he tapped) → the owl's reply. */
export type Miss = { is: Record<string, string> | number | string; say: string; tool?: PatternPatch };

export type Step = {
  /** The line the owl says as the step opens. */
  say: string;
  /** The tool as the line starts. */
  tool?: PatternPatch;
  /** The tool moving on his words: at spoken word w of the line (0 = the first). */
  at?: { w: number; tool: PatternPatch }[];
  /** A check: he does the maths. */
  ask?: Ask;
  /** The owl's reply when he is right. */
  right?: string;
  /** Replies to the usual mistakes, then to any other wrong answer. */
  miss?: Miss[];
  wrong?: string;
  /** After his second wrong try: the owl shows the answer (the boxes fill). */
  show?: string;
};

export type ToolId = "pattern";
export const TOOLS: readonly ToolId[] = ["pattern"];

export type Script = {
  v: 1;
  /** The unit ("G9-U01") and the skill's permanent key ("k7g"): the lesson belongs to the key, like its videos. */
  unit: string;
  sk: string;
  /** The skill's id when it was written ("G9-U01-S4"), for people. */
  skill?: string;
  title?: string;
  tool: ToolId;
  lines: Line[];
  steps: Step[];
};

/** The tool's state at the start of every step (step k's own `tool` applied; its `at` moves come during its line). */
export function statesOf(script: Pick<Script, "steps">): PatternState[] {
  const out: PatternState[] = [];
  let s = EMPTY_PATTERN;
  for (const st of script.steps) {
    s = applyPatch({ ...s, hi: undefined }, st.tool);
    out.push(s);
    for (const a of st.at ?? []) s = applyPatch(s, a.tool);
    // A box he filled right stays filled for the next step (it is what he wrote).
    if (st.ask?.k === "fill") s = fillBlanks(s, st.ask.want);
  }
  return out;
}

/** The state while he answers step k: its tool with every `at` move made. */
export function askStateOf(script: Pick<Script, "steps">, k: number): PatternState {
  let s = statesOf(script)[k] ?? EMPTY_PATTERN;
  for (const a of script.steps[k]?.at ?? []) s = applyPatch(s, a.tool);
  return s;
}

// ---------------------------------------------------------------- his answers

const VULGAR: Record<string, number> = { "½": 1 / 2, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 1 / 4, "¾": 3 / 4, "⅕": 1 / 5, "⅖": 2 / 5, "⅗": 3 / 5, "⅘": 4 / 5, "⅙": 1 / 6, "⅚": 5 / 6, "⅛": 1 / 8, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8 };

/** One way of writing: minus signs, × and ÷, spaces, a capital N, a comma at the end. */
export function normAnswer(s: string): string {
  return s
    .replace(/[−–—]/g, "-")
    .replace(/[×*]/g, "*")
    .replace(/÷/g, "/")
    .replace(/N/g, "n")
    .replace(/\s+/g, "")
    .replace(/,$/, "");
}

/** A number written any of his ways ("-3", "0.30", "08", "2¾", "2 3/4", "13/3"); null if it isn't one. */
export function numberOf(raw: string): number | null {
  const s = raw.replace(/[−–—]/g, "-").replace(/,/g, "").trim();
  let m = /^(-?)(\d+)\s*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/.exec(s);
  if (m) return (m[1] ? -1 : 1) * (Number(m[2]) + VULGAR[m[3]]);
  m = /^(-?)([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/.exec(s);
  if (m) return (m[1] ? -1 : 1) * VULGAR[m[2]];
  m = /^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (m && Number(m[4]) !== 0) return (m[1] ? -1 : 1) * (Number(m[2]) + Number(m[3]) / Number(m[4]));
  m = /^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(s);
  if (m && Number(m[2]) !== 0) return Number(m[1]) / Number(m[2]);
  if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return Number(s);
  return null;
}

/** An expression in n ("4n-1", "2(n+1)+3", "100-3n", "n(n+1)/2") as a function; null if it isn't one. */
export function exprOf(raw: string): ((n: number) => number) | null {
  const s = normAnswer(raw);
  if (!/^[0-9n+\-*/().]+$/.test(s) || !s) return null;
  // Tokens, with the multiplication he leaves out written in: 4n, 2(…), n(…), )(, )n.
  const toks = s.match(/\d+(?:\.\d+)?|n|[+\-*/()]/g);
  if (!toks || toks.join("") !== s) return null;
  const t: string[] = [];
  for (const x of toks) {
    const prev = t[t.length - 1];
    if (prev !== undefined && (/^[\d.]+$|^n$|^\)$/.test(prev)) && (x === "n" || x === "(" || /^[\d.]+$/.test(x))) t.push("*");
    t.push(x);
  }
  let k = 0;
  type F = (n: number) => number;
  const expr = (): F | null => {
    let a = term();
    while (a && (t[k] === "+" || t[k] === "-")) {
      const op = t[k++];
      const b = term();
      if (!b) return null;
      const x = a;
      a = op === "+" ? (n) => x(n) + b(n) : (n) => x(n) - b(n);
    }
    return a;
  };
  const term = (): F | null => {
    let a = unary();
    while (a && (t[k] === "*" || t[k] === "/")) {
      const op = t[k++];
      const b = unary();
      if (!b) return null;
      const x = a;
      a = op === "*" ? (n) => x(n) * b(n) : (n) => x(n) / b(n);
    }
    return a;
  };
  const unary = (): F | null => {
    if (t[k] === "-") {
      k++;
      const a = unary();
      return a ? (n) => -a(n) : null;
    }
    if (t[k] === "+") {
      k++;
      return unary();
    }
    return atom();
  };
  const atom = (): F | null => {
    const x = t[k++];
    if (x === undefined) return null;
    if (x === "n") return (n) => n;
    if (x === "(") {
      const a = expr();
      if (!a || t[k++] !== ")") return null;
      return a;
    }
    if (/^\d+(?:\.\d+)?$/.test(x)) {
      const v = Number(x);
      return () => v;
    }
    return null;
  };
  const f = expr();
  return f && k === t.length ? f : null;
}

/**
 * Is his answer the wanted one? The same number written another way (2¾ = 2 3/4 = 11/4; −3 = -3; 0.30 = 0.3), the same
 * expression in n written another way (4n − 1 = −1 + 4n = 4×n−1: the same values for n = 1 to 7), else the same
 * words (spaces and minus signs aside).
 */
export function sameAnswer(given: string, want: string): boolean {
  if (!given.trim()) return false;
  const a = numberOf(given);
  const b = numberOf(want);
  if (a !== null && b !== null) return Math.abs(a - b) < 1e-9;
  if (/n/i.test(want)) {
    const f = exprOf(given);
    const g = exprOf(want);
    if (f && g) {
      for (let n = 1; n <= 7; n++) if (!(Math.abs(f(n) - g(n)) < 1e-9)) return false;
      return true;
    }
  }
  return normAnswer(given).toLowerCase() === normAnswer(want).toLowerCase();
}

/** The reply to a wrong answer: the first usual mistake it matches (a fill: every box it names), else null. */
export function missOf(step: Step, given: Record<string, string> | number | string): Miss | null {
  for (const m of step.miss ?? []) {
    if (typeof m.is === "number" || typeof m.is === "string") {
      if (m.is === given) return m;
      continue;
    }
    if (typeof given !== "object") continue;
    const want = m.is;
    if (Object.keys(want).length && Object.entries(want).every(([id, v]) => given[id] !== undefined && sameAnswer(given[id], v))) return m;
  }
  return null;
}

/** Right? For a fill, which boxes are right (each on its own: a wrong box clears, a right one stays). */
export function judge(ask: Ask, given: Record<string, string> | number | string): { ok: boolean; boxes?: Record<string, boolean> } {
  if (ask.k === "pick") return { ok: given === ask.ok };
  if (ask.k === "tap") return { ok: given === ask.at };
  const g = typeof given === "object" ? given : {};
  const boxes: Record<string, boolean> = {};
  for (const [id, want] of Object.entries(ask.want)) boxes[id] = sameAnswer(g[id] ?? "", want);
  return { ok: Object.values(boxes).every(Boolean), boxes };
}

/** The keys his pad shows for a fill: digits always; "n+-().,/" from the ask's `keys` (a minus is there for every number). */
export function padKeys(ask: Ask): string[] {
  if (ask.k !== "fill") return [];
  const extra = (ask.keys ?? "").split("").filter((c, i, all) => "n+-()./".includes(c) && all.indexOf(c) === i);
  const any = Object.values(ask.want).join(" ");
  const need = new Set(extra);
  if (/[−-]/.test(any)) need.add("-");
  if (/\./.test(any)) need.add(".");
  if (/n/.test(any)) {
    need.add("n");
    need.add("+");
    need.add("-");
  }
  return ["n", "+", "-", "(", ")", ".", "/"].filter((c) => need.has(c));
}
