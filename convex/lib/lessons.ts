// A skill's lesson: the server's rules (4 Dec 2026; the script itself and what the phone shares: lib/lessonCore.ts).
// - One lesson a skill, by the skill's permanent key (Skill.k), like its videos: it follows the skill when skills are
//   renumbered. On a Stage's road it is the stop right before the Level where its skill first comes (lib/videos.ts
//   firstLevels), where the skill's video stop was: a lesson wins over a video (his plan).
// - `lessonProblem` is THE check: the link's save runs it, and so does the chat's tool before it sends anything
//   (scripts/lesson.ts check), so a script the app would refuse never leaves the chat. All or nothing.
// - The voice: his ElevenLabs clone (LESSON_VOICE), made in the aristora-videos pipeline, one clip a line, kept in the
//   app's file storage by the line's hash (the voice and the words it reads). A changed line has a new hash: only it
//   needs voicing again; the same words in another lesson reuse the clip. Another owl voice one day = this one
//   setting, then every line voiced again.

import { applyPatch, blankOf, blanksIn, columnsOf, EMPTY_PATTERN, fillBlanks, parseLine, sameAnswer, TOOLS, type Ask, type Fig, type PatternPatch, type PatternState, type Row, type Script, type Step } from "./lessonCore";
import { sha256 } from "./seal";

/** The voice every lesson line is made in (aristora-videos voice/models.json): his own clone for now (his rule, 4 Dec 2026). */
export const LESSON_VOICE = "ilham_el";

export const LESSON_LINES_MAX = 90;
export const LESSON_STEPS_MAX = 45;
/** A line's written words at most (his lines are short: one idea a line). */
export const LINE_CHARS_MAX = 400;
/** A whole script at most (as JSON). */
export const LESSON_BYTES_MAX = 120_000;
export const TITLE_MAX = 80;
const ROWS_MAX = 6;
const COLS_MAX = 8;
const CELL_MAX = 16;
const WORK_LINES_MAX = 6;
const WORK_PIECES_MAX = 8;
const MISSES_MAX = 4;
const ATS_MAX = 8;

/** One clip: at most this big and this long (an mp3 of 40–64 kbit/s: a 20-second line is ~150 KB). */
export const CLIP_BYTES_MAX = 400_000;
export const CLIP_SEC_MAX = 60;
/** Clips in one link request (the chat sends a lesson's lines in a few requests). */
export const CLIPS_A_SAVE = 40;
export const CLIPS_BYTES_A_SAVE = 1_100_000;

const enc = new TextEncoder();
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** A line's voice key: the voice and exactly what it reads (tags and spoken words). */
export function lineHash(voice: string, voiced: string): string {
  return hex(sha256(enc.encode(`${voice}\n${voiced}`))).slice(0, 32);
}
export const isLineHash = (h: unknown): h is string => typeof h === "string" && /^[0-9a-f]{32}$/.test(h);

/** Each line's hash in the lesson's voice (id → hash); a broken line is left out (the check says why). */
export function hashesOf(script: Pick<Script, "lines">, voice = LESSON_VOICE): Map<string, string> {
  const out = new Map<string, string>();
  for (const l of script.lines) {
    try {
      out.set(l.id, lineHash(voice, parseLine(l.ta).voiced));
    } catch {
      /* the check says why */
    }
  }
  return out;
}

const isText = (s: unknown, max: number) => typeof s === "string" && s.trim() !== "" && s.length <= max;
const ROW_ID = /^[a-z]{1,3}$/;
const LINE_ID = /^[a-z][a-z0-9_]{0,15}$/;
const ROW_KINDS = new Set(["terms", "steps", "plain"]);
const TONES = new Set(["violet", "gold", "blue", "rose", "soft"]);
const FIGS = new Set(["sq", "tri", "rect", "odd", "rows", "stri", "ssq"]);

function cellProblem(c: unknown, where: string): string {
  if (typeof c !== "string") return `${where}: a cell is text ("23", "?a" for his box, "…", "").`;
  if (c.length > CELL_MAX) return `${where}: "${c}" is too long for a tile (${CELL_MAX} letters at most).`;
  if (c.startsWith("?") && !blankOf(c)) return `${where}: "${c}": a box is "?" and a short id ("?a", "?t5").`;
  return "";
}

function rowProblem(r: Row, where: string): string {
  if (!r || typeof r !== "object") return `${where}: a row is { id, k, c }.`;
  if (!ROW_ID.test(String(r.id))) return `${where}: a row's id is 1–3 small letters ("t", "n", "m").`;
  if (!ROW_KINDS.has(r.k)) return `${where}: row ${r.id}'s kind is terms, steps or plain.`;
  if (!Array.isArray(r.c) || r.c.length === 0) return `${where}: row ${r.id} has no cells.`;
  if (r.c.length > COLS_MAX) return `${where}: row ${r.id} has ${r.c.length} cells: ${COLS_MAX} at most on a phone.`;
  for (const c of r.c) {
    const p = cellProblem(c, `${where}, row ${r.id}`);
    if (p) return p;
  }
  if (r.l !== undefined && (typeof r.l !== "string" || r.l.length > 8)) return `${where}: row ${r.id}'s name is 8 letters at most.`;
  if (r.tone !== undefined && !TONES.has(r.tone)) return `${where}: row ${r.id}'s tone is violet, gold, blue, rose or soft.`;
  return "";
}

function figProblem(f: Fig, where: string): string {
  if (!f || typeof f !== "object" || !FIGS.has(f.k)) return `${where}: a figure's kind is sq, tri, rect, odd, rows, stri or ssq.`;
  if (!Array.isArray(f.n) || f.n.length === 0 || f.n.length > COLS_MAX) return `${where}: a figure draws 1 to ${COLS_MAX} stages (n).`;
  if (!f.n.every((x) => Number.isInteger(x) && x >= 0 && x <= 12)) return `${where}: a figure's stages are whole numbers 0 to 12 (0 = none).`;
  if (f.k === "rows") {
    if (!Array.isArray(f.rows) || f.rows.length === 0 || f.rows.length > 4) return `${where}: a rows figure names 1 to 4 rows ([a, b] = a·n + b dots).`;
    if (!f.rows.every((x) => Array.isArray(x) && x.length === 2 && x.every((y) => Number.isInteger(y) && y >= 0 && y <= 6))) return `${where}: each row is [a, b], whole numbers 0 to 6.`;
  }
  return "";
}

function patchProblem(p: PatternPatch, where: string): string {
  if (!p || typeof p !== "object") return `${where}: the tool's change is an object.`;
  if (p.rows !== undefined) {
    if (!Array.isArray(p.rows)) return `${where}: rows is a list.`;
    for (const r of p.rows) {
      const x = rowProblem(r, where);
      if (x) return x;
    }
  }
  if (p.drop !== undefined && (!Array.isArray(p.drop) || !p.drop.every((d) => ROW_ID.test(String(d))))) return `${where}: drop lists rows' ids.`;
  if (p.m) {
    if (!isText(p.m.r, CELL_MAX)) return `${where}: the machine needs its rule ("4n − 1", or "?r" for his box).`;
    for (const k of ["r", "i", "o"] as const) {
      const x = p.m[k] === undefined ? "" : cellProblem(p.m[k], `${where}, the machine`);
      if (x) return x;
    }
    for (const k of ["il", "ol"] as const) if (p.m[k] !== undefined && !isText(p.m[k], 10)) return `${where}: the machine's labels are 10 letters at most.`;
  }
  if (p.w) {
    if (!Array.isArray(p.w) || p.w.length > WORK_LINES_MAX) return `${where}: ${WORK_LINES_MAX} working lines at most.`;
    for (const line of p.w) {
      if (!Array.isArray(line) || line.length === 0 || line.length > WORK_PIECES_MAX) return `${where}: a working line is 1 to ${WORK_PIECES_MAX} pieces.`;
      for (const c of line) {
        if (typeof c !== "string" || c.length > 40) return `${where}: a working piece is text of 40 letters at most.`;
        if (c.startsWith("?") && !blankOf(c)) return `${where}: "${c}": a box is "?" and a short id.`;
      }
    }
  }
  if (p.fig) {
    const x = figProblem(p.fig, where);
    if (x) return x;
  }
  if (p.hi !== undefined && (!Array.isArray(p.hi) || p.hi.length > 8 || !p.hi.every((h) => typeof h === "string" && /^([a-z]{1,3}[1-8]|m|w[1-6])$/.test(h)))) return `${where}: hi names cells ("t3"), the machine ("m") or a working line ("w2").`;
  if (p.cap !== undefined && p.cap !== null && !isText(p.cap, 40)) return `${where}: the caption is 40 letters at most.`;
  return "";
}

/** The tool's state is drawable: the rows fit the phone, a box once, every "hi" points at something there. */
function stateProblem(s: PatternState, where: string): string {
  if (s.rows.length > ROWS_MAX) return `${where}: ${s.rows.length} rows: ${ROWS_MAX} at most on a phone.`;
  const cols = columnsOf(s);
  if (cols > COLS_MAX) return `${where}: ${cols} columns: ${COLS_MAX} at most.`;
  const seen = new Set<string>();
  const boxes: string[] = [];
  for (const r of s.rows) r.c.forEach((c) => boxes.push(...(blankOf(c) ? [blankOf(c)!] : [])));
  if (s.m) for (const c of [s.m.r, s.m.i, s.m.o]) if (blankOf(c)) boxes.push(blankOf(c)!);
  for (const line of s.w ?? []) for (const c of line) if (blankOf(c)) boxes.push(blankOf(c)!);
  for (const b of boxes) {
    if (seen.has(b)) return `${where}: box "?${b}" is on the screen twice: one id, one box.`;
    seen.add(b);
  }
  for (const h of s.hi ?? []) {
    if (h === "m" && !s.m) return `${where}: hi "m" but no machine is on the screen.`;
    const w = /^w(\d)$/.exec(h);
    if (w && !(s.w && s.w[Number(w[1]) - 1])) return `${where}: hi "${h}" but there is no working line ${w[1]}.`;
    const c = /^([a-z]{1,3})(\d)$/.exec(h);
    if (c && !w) {
      const r = s.rows.find((x) => x.id === c[1]);
      if (!r || !r.c[Number(c[2]) - 1]) return `${where}: hi "${h}" points at no cell (row ${c[1]}, column ${c[2]}).`;
    }
  }
  return "";
}

function askProblem(a: Ask, s: PatternState, where: string): string {
  if (!a || typeof a !== "object") return `${where}: an ask is { k: "fill" | "pick" | "tap", … }.`;
  if (a.k === "fill") {
    if (!a.want || typeof a.want !== "object" || Object.keys(a.want).length === 0) return `${where}: a fill needs want: { box id: the answer }.`;
    const boxes = blanksIn(s);
    for (const [id, v] of Object.entries(a.want)) {
      if (!boxes.has(id)) return `${where}: the answer for box "${id}" but the tool has no "?${id}" there${boxes.size ? ` (its boxes: ${[...boxes.keys()].map((b) => "?" + b).join(", ")})` : ""}.`;
      if (!isText(v, 24)) return `${where}: box "${id}"'s answer is empty or too long.`;
    }
    if (Object.keys(a.want).length > 4) return `${where}: 4 boxes at most in one check.`;
    if (a.keys !== undefined && (typeof a.keys !== "string" || !/^[n+\-()./]*$/.test(a.keys))) return `${where}: keys are some of n + - ( ) . /`;
    return "";
  }
  if (a.k === "pick") {
    if (!Array.isArray(a.opts) || a.opts.length < 2 || a.opts.length > 4) return `${where}: a pick has 2 to 4 chips.`;
    if (!a.opts.every((o) => isText(o, 24))) return `${where}: a chip is 24 letters at most.`;
    if (new Set(a.opts).size !== a.opts.length) return `${where}: two chips say the same.`;
    if (!Number.isInteger(a.ok) || a.ok < 0 || a.ok >= a.opts.length) return `${where}: ok is the right chip's number, 0 to ${a.opts.length - 1}.`;
    return "";
  }
  if (a.k === "tap") {
    const c = typeof a.at === "string" ? /^([a-z]{1,3})(\d)$/.exec(a.at) : null;
    const r = c ? s.rows.find((x) => x.id === c[1]) : null;
    if (!c || !r || !r.c[Number(c[2]) - 1]) return `${where}: a tap names a cell on the screen ("t3").`;
    return "";
  }
  return `${where}: an ask's kind is fill, pick or tap.`;
}

/**
 * What is wrong with a lesson's script ("" = fine), in plain words, before anything is saved. `skills` = the unit's
 * skills (id and key): the lesson's key must be one of them.
 */
export function lessonProblem(script: Script, unitKey: string, skills: readonly { id: string; k?: string | null }[]): string {
  if (!script || typeof script !== "object") return "No script.";
  if (JSON.stringify(script).length > LESSON_BYTES_MAX) return `The script is over ${LESSON_BYTES_MAX / 1000} KB: split the lesson, or shorten it.`;
  if (script.v !== 1) return "The script's version (v) is 1.";
  if (script.unit !== unitKey) return `The script is for ${script.unit}, not ${unitKey}.`;
  if (!TOOLS.includes(script.tool)) return `Unknown tool "${script.tool}" (the tools: ${TOOLS.join(", ")}).`;
  const skill = skills.find((s) => s.k === script.sk);
  if (!skill) return `Skill key "${script.sk}" is not one of ${unitKey}'s skills (read the unit's skills and their keys again).`;
  if (script.skill !== undefined && script.skill !== skill.id) return `Key ${script.sk} is ${skill.id} now, not ${script.skill}: the skills moved; check the lesson still fits.`;
  if (script.title !== undefined && !isText(script.title, TITLE_MAX)) return `The title is ${TITLE_MAX} letters at most.`;
  if (!Array.isArray(script.lines) || script.lines.length === 0) return "No lines.";
  if (script.lines.length > LESSON_LINES_MAX) return `${script.lines.length} lines: ${LESSON_LINES_MAX} at most.`;
  const words = new Map<string, number>();
  for (const l of script.lines) {
    if (!l || !LINE_ID.test(String(l.id))) return `A line's id is a small letter then letters or digits ("l01", "m02"): "${l?.id}".`;
    if (words.has(l.id)) return `Line ${l.id} comes twice.`;
    if (!isText(l.ta, LINE_CHARS_MAX)) return `Line ${l.id} is empty or over ${LINE_CHARS_MAX} letters.`;
    if (l.en !== undefined && typeof l.en !== "string") return `Line ${l.id}: en is text.`;
    try {
      const p = parseLine(l.ta);
      if (!p.words.length) return `Line ${l.id} says nothing (only tags).`;
      if (!p.pieces.length) return `Line ${l.id} shows nothing.`;
      words.set(l.id, p.words.length);
    } catch (e) {
      return `Line ${l.id}: ${(e as Error).message}.`;
    }
  }
  if (!Array.isArray(script.steps) || script.steps.length === 0) return "No steps.";
  if (script.steps.length > LESSON_STEPS_MAX) return `${script.steps.length} steps: ${LESSON_STEPS_MAX} at most.`;
  const used = new Set<string>();
  const line = (id: unknown, where: string): string => {
    if (typeof id !== "string" || !words.has(id)) return `${where}: line "${String(id)}" is not in the lines.`;
    used.add(id);
    return "";
  };
  // The tool, step by step: every change valid, every state drawable.
  let s = EMPTY_PATTERN;
  for (let k = 0; k < script.steps.length; k++) {
    const st: Step = script.steps[k];
    const where = `Step ${k + 1}`;
    if (!st || typeof st !== "object") return `${where} is not a step.`;
    const p = line(st.say, where);
    if (p) return p;
    if (st.tool !== undefined) {
      const x = patchProblem(st.tool, where);
      if (x) return x;
    }
    s = applyPatch({ ...s, hi: undefined }, st.tool);
    let x = stateProblem(s, where);
    if (x) return x;
    if (st.at !== undefined) {
      if (!Array.isArray(st.at) || st.at.length > ATS_MAX) return `${where}: ${ATS_MAX} moves at most during one line.`;
      let last = -1;
      for (const a of st.at) {
        if (!a || !Number.isInteger(a.w) || a.w < 0 || a.w >= (words.get(st.say) ?? 0)) return `${where}: a move at word ${a?.w}, but line ${st.say} says ${words.get(st.say)} words (0 to ${(words.get(st.say) ?? 1) - 1}).`;
        if (a.w < last) return `${where}: the moves go in the order of the words.`;
        last = a.w;
        x = patchProblem(a.tool, `${where}, at word ${a.w}`);
        if (x) return x;
        s = applyPatch(s, a.tool);
        x = stateProblem(s, `${where}, at word ${a.w}`);
        if (x) return x;
      }
    }
    const boxes = blanksIn(s);
    if (st.ask) {
      x = askProblem(st.ask, s, where);
      if (x) return x;
      if (st.ask.k === "fill") {
        const left = [...boxes.keys()].filter((b) => !(b in (st.ask as { want: Record<string, string> }).want));
        if (left.length) return `${where}: box ${left.map((b) => "?" + b).join(", ")} is on the screen but not asked: ask it, or show its number.`;
      } else if (boxes.size) return `${where}: the screen has boxes (${[...boxes.keys()].map((b) => "?" + b).join(", ")}) but the check is a ${st.ask.k}.`;
      for (const [key, id] of [["right", st.right], ["wrong", st.wrong]] as const) {
        if (id === undefined) return `${where}: a check needs the owl's ${key} reply (${key}: a line).`;
        x = line(id, `${where}, ${key}`);
        if (x) return x;
      }
      if (st.show !== undefined) {
        x = line(st.show, `${where}, show`);
        if (x) return x;
      }
      if (st.miss !== undefined) {
        if (!Array.isArray(st.miss) || st.miss.length > MISSES_MAX) return `${where}: ${MISSES_MAX} usual mistakes at most.`;
        for (const m of st.miss) {
          x = line(m?.say, `${where}, a mistake`);
          if (x) return x;
          if (st.ask.k === "fill") {
            const want = (st.ask as { want: Record<string, string> }).want;
            if (!m.is || typeof m.is !== "object" || !Object.keys(m.is).length || !Object.keys(m.is).every((id) => id in want)) return `${where}: a mistake names his answers in the check's boxes ({ "${Object.keys(want)[0]}": "21" }).`;
            if (Object.entries(m.is).every(([id, v]) => sameAnswer(v, want[id]))) return `${where}: a "mistake" that is the right answer.`;
          } else if (st.ask.k === "pick") {
            if (!Number.isInteger(m.is) || (m.is as number) < 0 || (m.is as number) >= st.ask.opts.length || m.is === st.ask.ok) return `${where}: a mistake names a wrong chip's number.`;
          } else if (typeof m.is !== "string" || m.is === st.ask.at) return `${where}: a mistake names a wrong cell ("t2").`;
          if (m.tool !== undefined) {
            x = patchProblem(m.tool, `${where}, a mistake's change`);
            if (x) return x;
          }
        }
      }
    } else {
      if (boxes.size) return `${where}: box ${[...boxes.keys()].map((b) => "?" + b).join(", ")} is on the screen with nothing to check: give the step an ask, or show the number.`;
      if (st.right || st.wrong || st.show || st.miss) return `${where}: replies without a check.`;
    }
    // What he filled right stays on the screen for the next steps (the phone does the same: lessonCore statesOf).
    if (st.ask?.k === "fill") s = fillBlanks(s, st.ask.want);
  }
  const orphan = script.lines.map((l) => l.id).filter((id) => !used.has(id));
  if (orphan.length) return `Line ${orphan.join(", ")} is never said (no step names it).`;
  return "";
}

/** The lesson's numbers for people: steps, checks, lines, words said. */
export function lessonCounts(script: Script): { steps: number; checks: number; lines: number; words: number } {
  let words = 0;
  for (const l of script.lines) {
    try {
      words += parseLine(l.ta).words.length;
    } catch {
      /* counted by the check */
    }
  }
  return { steps: script.steps.length, checks: script.steps.filter((s) => s.ask).length, lines: script.lines.length, words };
}

/** An mp3 file? (an ID3 tag, or an MPEG audio frame's sync bits at the start). */
export function isMp3(b: Uint8Array): boolean {
  if (b.length < 4) return false;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true;
  return b[0] === 0xff && (b[1] & 0xe0) === 0xe0;
}

/**
 * A clip's word times as the chat sends them (flat [start, end, start, end …] in seconds, one pair a spoken word of its
 * line): the right count, in order, inside the clip. "" = fine.
 */
export function timesProblem(w: unknown, words: number, sec: number): string {
  if (!Array.isArray(w) || w.length !== words * 2) return `word times for ${words} words (${words * 2} numbers), got ${Array.isArray(w) ? w.length : "none"}`;
  let last = 0;
  for (let i = 0; i < w.length; i++) {
    const x = w[i];
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > sec + 0.5) return `word time ${i} (${String(x)}) is outside the clip (0 to ${sec.toFixed(2)} s)`;
    if (x + 0.02 < last) return `word time ${i} goes back in time`;
    last = x;
  }
  return "";
}

// ---------------------------------------------------------------- his edits in the app (6 Dec 2026)
// His ask: "put any button like edit button ... I can see the script of each lesson with the emotions ... so I can edit
// after see the explanation". Settings → Books → T → a lesson → Edit (src/lessonEdit.tsx) sends only the lines he
// changed; the server applies them here, then THE check above, as a new version (convex/lessons.ts edit).

/** A word as the moves compare it: without the punctuation around it ("கமா," = "கமா"). */
export const bareWord = (w: string) => w.replace(/^["'“‘(«]+/, "").replace(/[.,:;?!"'”’)»]+$/, "");
const squeezeLine = (s: string) => s.replace(/\s+/g, " ").trim();

type Move = { w: number; tool: PatternPatch };

/**
 * The screen's moves on a line he changed stay on their WORDS, not their places: each move's word in the old line is
 * found again in the new one, the same occurrence counted from the move before (as the chat's kit placed it). A word
 * that is gone: when the line kept its number of words (a word's spelling changed), the move keeps its place;
 * otherwise the reason, naming the word.
 */
export function movesOnEdit(oldTa: string, newTa: string, at: readonly Move[]): { at: Move[] } | { error: string } {
  const was = parseLine(oldTa).words.map(bareWord);
  const now = parseLine(newTa).words.map(bareWord);
  const out: Move[] = [];
  let fromOld = 0;
  let fromNew = 0;
  for (const a of at) {
    const word = was[a.w];
    let nth = 0;
    for (let k = fromOld; k < a.w; k++) if (was[k] === word) nth++;
    let found = -1;
    let seen = 0;
    for (let k = fromNew; k < now.length; k++) {
      if (now[k] !== word) continue;
      if (seen === nth) {
        found = k;
        break;
      }
      seen++;
    }
    if (found < 0) {
      if (now.length !== was.length) return { error: `the screen moves on the word «${word ?? "?"}»: keep it, or ask Claude to move it` };
      found = a.w;
    }
    out.push({ w: found, tool: a.tool });
    fromOld = a.w;
    fromNew = found;
  }
  return { at: out };
}

/** The lines a script's words drive the screen on: line id → its moving words, in order (the editor marks them). */
export function movingWords(script: Pick<Script, "lines" | "steps">): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const st of script.steps) {
    if (!st.at?.length) continue;
    const l = script.lines.find((x) => x.id === st.say);
    if (!l) continue;
    let words: string[] = [];
    try {
      words = parseLine(l.ta).words;
    } catch {
      continue;
    }
    const list = out.get(l.id) ?? [];
    for (const a of st.at) if (words[a.w] !== undefined) list.push(bareWord(words[a.w]));
    out.set(l.id, list);
  }
  return out;
}

/**
 * His changed lines on a saved script: the new script (only `ta` changes; the moves of every step that says a changed
 * line follow their words) and which lines really changed, or the reason it can't be. THE check runs after this.
 */
export function editScript(script: Script, edits: readonly { id: string; ta: string }[]): { script: Script; changed: string[] } | { error: string } {
  if (edits.length > LESSON_LINES_MAX) return { error: `${edits.length} lines: ${LESSON_LINES_MAX} at most.` };
  const next = JSON.parse(JSON.stringify(script)) as Script;
  const changed: string[] = [];
  const seen = new Set<string>();
  for (const e of edits) {
    if (seen.has(e.id)) return { error: `Line ${e.id} comes twice.` };
    seen.add(e.id);
    const l = next.lines.find((x) => x.id === e.id);
    if (!l) return { error: `Line ${e.id} is not in this lesson any more: close Edit and open it again.` };
    if (typeof e.ta !== "string") return { error: `Line ${e.id}: no words.` };
    const ta = squeezeLine(e.ta);
    if (ta === squeezeLine(l.ta)) continue;
    try {
      parseLine(ta);
    } catch (err) {
      return { error: `Line ${e.id}: ${(err as Error).message}.` };
    }
    for (let k = 0; k < next.steps.length; k++) {
      const st = next.steps[k];
      if (st.say !== e.id || !st.at?.length) continue;
      const m = movesOnEdit(l.ta, ta, st.at);
      if ("error" in m) return { error: `Line ${e.id} (step ${k + 1}): ${m.error}.` };
      st.at = m.at;
    }
    l.ta = ta;
    changed.push(e.id);
  }
  return { script: next, changed };
}
