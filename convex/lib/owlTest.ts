// The owl's understanding test (9 Dec 2026, his test: "Ya loosu madhiri kadhekkira", said TO the owl, was read as
// about himself, and ChatGPT understood it). The owner types lines his students really write and what each means;
// a run sends each line through the owl exactly as a student's reply is made (its system prompt, its tools, its
// settings) on two brains: the model the owl uses now and the other one (Haiku 5.5 / Sonnet 5.5). Each brain writes
// what it heard (in English: lib/owl.ts `heard`), then replies. An AI judge (Sonnet 5.5) says whether what it heard
// matches his meaning; his own tap wins. Pure rules here; the calls are in convex/owlTest.ts.
// - His lines live in Convex only (owlTests), never in this public repo: they are his students' words.
// - A run costs about TEST_LKR_LINE rupees a line (both brains and the judge), said on the button.

import { OWL_TEXT_MAX, OWL_VERSION, owlSystem, REPLY_TOOL, type OwlState } from "./owl";
import { sha256Hex } from "./sha256";

/** Lines kept at most. */
export const TEST_MAX = 300;
/** What a line means, at most. */
export const TEST_MEAN_MAX = 300;
/** Runs kept, each with its answers and score (the page shows the newest); older runs and their answers go. */
export const TEST_RUNS_KEPT = 12;
/** About what one line costs in a run (Haiku ≈ 0.3, Sonnet ≈ 3.6, the judge ≈ 1.8 rupees). */
export const TEST_LKR_LINE = 6;
/** Dollars a million tokens (Anthropic's prices, Dec 2026): in, out, a cache read, a cache write. */
export const PRICE: Record<string, { in: number; out: number; cr: number; cw: number }> = {
  "claude-haiku-5-5": { in: 0.1, out: 0.5, cr: 0.01, cw: 0.125 },
  "claude-sonnet-5-5": { in: 2, out: 10, cr: 0.1, cw: 2.5 },
};
/** Rupees a dollar (about; the owner's cost lines). */
export const LKR_USD = 300;
export type Usage = { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
/** What one request cost in rupees (its thinking is in its output tokens); null for a model without a price here. */
export function lkrOf(model: string, u: Usage | undefined): number | null {
  const p = PRICE[model];
  if (!p || !u) return null;
  const usd = ((u.input_tokens ?? 0) * p.in + (u.output_tokens ?? 0) * p.out + (u.cache_read_input_tokens ?? 0) * p.cr + (u.cache_creation_input_tokens ?? 0) * p.cw) / 1_000_000;
  return usd * LKR_USD;
}

/** The meta row with the runs. */
export const TEST_RUNS = "owl.tests";
/** The judge: the stronger brain, checking two meanings against each other. */
export const TEST_JUDGE_MODEL = "claude-sonnet-5-5";
/** Lines one action works on (three at a time), then it hands the rest to the next. */
export const TEST_BATCH = 6;
export const TEST_AT_ONCE = 3;
/** A run with nothing saved for this long is over (it can start again). */
export const TEST_STALE_MS = 15 * 60_000;

export type TestLine = { t: string; mean: string };

/**
 * His pasted lines: one a line, "what he wrote = what it means" (the last " = " splits them, so "x = 5 aa? = he asks
 * if x is 5" works). Lines without a meaning come back in `bad`; empty lines are skipped.
 */
export function parseTestLines(text: string): { ok: TestLine[]; bad: string[] } {
  const ok: TestLine[] = [];
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) continue;
    let at = line.lastIndexOf(" = ");
    let w = 3;
    if (at < 0) {
      at = line.lastIndexOf("=");
      w = 1;
    }
    const t = at > 0 ? line.slice(0, at).trim() : "";
    const mean = at > 0 ? line.slice(at + w).trim() : "";
    if (!t || !mean) {
      bad.push(line.slice(0, 80));
      continue;
    }
    ok.push({ t: t.slice(0, OWL_TEXT_MAX), mean: mean.slice(0, TEST_MEAN_MAX) });
  }
  return { ok, bad };
}

/** The two brains compared: the one the owl uses now, then the other. */
export function testModels(current: string): string[] {
  const other = /sonnet/.test(current) ? "claude-haiku-5-5" : "claude-sonnet-5-5";
  return current === other ? [current] : [current, other];
}

/**
 * The made-up student every test line comes from (the owl replies as to a real one: his flame, his next Level, a
 * question he lost). No real student's data goes into a test.
 */
export function testState(now: number): OwlState {
  return {
    name: "Kavin",
    grade: 8,
    flame: { days: 3, today: false, best: 6 },
    xp: 120,
    goal: null,
    next: { no: 4, ta: "அட்சரகணிதக் கோவைகள்", n: 2, label: "2", unitId: "test" },
    stages: [
      { no: 3, ta: "பின்னங்கள்", done: 6, levels: 6, now: false, play: null, unitId: "test3" },
      { no: 4, ta: "அட்சரகணிதக் கோவைகள்", done: 1, levels: 6, now: true, play: 2, unitId: "test" },
    ],
    last: [{ no: 4, n: 1, got: 14, max: 20, at: now - 86_400_000, home: true }],
    wrong: [{ unitId: "test", no: 4, n: 1, q: 8, lost: 2, max: 2, hints: 0, explained: false }],
    cls: { usual: ["புதன்", "சனி"], next: null, now: false },
    left: 12,
  };
}

/** What the test says when the owl asks to read one of the made-up student's questions. */
export const TEST_LOOK = "(This is a test chat: no question to read. Answer without it.)";

// ---- The judge ----

export const JUDGE_SYSTEM = `You check whether an AI understood a message from a Sri Lankan Tamil-medium student (aged 11 to 16) to the ARISTORA owl, his study app's owl. He may write Tamil, English or Tanglish (Tamil in English letters, Sri Lankan slang). His teacher wrote what the message really means. Each AI wrote, in English, what it heard.

For each AI say same = true when what it heard matches the teacher's meaning where it matters for a good reply: WHO it is about or said to (the owl, himself, someone else), WHAT he means, and his TONE (teasing, angry, sad, joking, serious). Different words, extra detail or a shorter summary are fine. Say same = false when it got who, what or the tone wrong, missed a joke or a tease, or took a joke as serious (or the other way). Empty = false.

Answer only by calling the verdict tool once.`;

export const JUDGE_TOOL = {
  name: "verdict",
  description: "Your verdict for each AI. Call exactly once.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      each: {
        type: "array",
        items: {
          type: "object",
          properties: {
            ai: { type: "string", description: "The AI's letter (A, B)." },
            same: { type: "boolean" },
            why: { type: "string", description: "At most 12 English words: what it got wrong, or 'right'." },
          },
          required: ["ai", "same", "why"],
          additionalProperties: false,
        },
      },
    },
    required: ["each"],
    additionalProperties: false,
  },
} as const;

/** The judge's request: Sonnet 5.5 takes no forced tool and thinks a little. */
export function judgeBody(t: string, mean: string, before: string | undefined, heards: string[]): Record<string, unknown> {
  const letters = heards.map((h, i) => `${"AB"[i]}: ${h.trim() || "(nothing)"}`).join("\n");
  const text = `${before ? `The owl had just said: «${before}»\n` : ""}His message: «${t}»\nWhat his teacher says it means: «${mean}»\n\nWhat each AI heard:\n${letters}`;
  return {
    model: TEST_JUDGE_MODEL,
    system: JUDGE_SYSTEM,
    messages: [{ role: "user", content: text }],
    max_tokens: 3000,
    output_config: { effort: "low" },
    tools: [JUDGE_TOOL],
    tool_choice: { type: "auto" },
  };
}

/** The judge's verdicts in the order of the AIs it was given (null = no verdict for that one). */
export function readJudge(input: unknown, n: number): ({ same: boolean; why: string } | null)[] {
  const out: ({ same: boolean; why: string } | null)[] = Array.from({ length: n }, () => null);
  const each = input && typeof input === "object" ? (input as { each?: unknown }).each : null;
  if (!Array.isArray(each)) return out;
  for (const e of each) {
    const x = (e ?? {}) as { ai?: unknown; same?: unknown; why?: unknown };
    const i = typeof x.ai === "string" ? "AB".indexOf(x.ai.trim().toUpperCase().slice(0, 1)) : -1;
    if (i < 0 || i >= n || typeof x.same !== "boolean") continue;
    out[i] = { same: x.same, why: typeof x.why === "string" ? x.why.trim().slice(0, 120) : "" };
  }
  return out;
}

// ---- Runs and scores ----

/** Right, wrong, or not known yet (no verdict and no tap). */
export type Verdict = "y" | "n" | "open";
/** His tap wins; then the judge's; else not known. A failed answer is wrong. */
export function verdictOf(r: { ok?: boolean; judge?: "y" | "n"; err?: string }): Verdict {
  if (r.ok === true) return "y";
  if (r.ok === false) return "n";
  if (r.err) return "n";
  return r.judge ?? "open";
}

export type Score = { y: number; n: number; open: number };
export type TestRun = {
  id: string;
  at: number;
  /** The owl's version ("1 · the first owl · 3fa9"): lib/owl.ts OWL_VERSION and its prompt's hash. */
  v: string;
  models: string[];
  /** Lines in the run, lines answered. */
  n: number;
  done: number;
  /** When it ended (finished or stopped), when its last answer came. */
  end?: number;
  last?: number;
  err?: string;
  /** Each brain's score (kept up to date as answers come and as he taps). */
  sc: Record<string, Score>;
};

export const emptyScore = (): Score => ({ y: 0, n: 0, open: 0 });
/** A score as a percent of what is known (right / (right + wrong)); null when nothing is known yet. */
export const pctOf = (s: Score): number | null => (s.y + s.n ? Math.round((100 * s.y) / (s.y + s.n)) : null);

/** A run's score after one answer moved from one verdict to another (or came: from = null; went: to = null). */
export function moveScore(sc: Record<string, Score>, model: string, from: Verdict | null, to: Verdict | null): Record<string, Score> {
  const s = { ...(sc[model] ?? emptyScore()) };
  if (from) s[from] = Math.max(0, s[from] - 1);
  if (to) s[to] += 1;
  return { ...sc, [model]: s };
}

/** The meta row's runs (bad or missing = none), newest first. */
export function runsOf(v: unknown): TestRun[] {
  const r = v && typeof v === "object" ? (v as { runs?: unknown }).runs : null;
  return Array.isArray(r) ? (r as TestRun[]).filter((x) => x && typeof x.id === "string") : [];
}

/** A run is still working: not ended, and something was saved lately (or it just started). */
export const running = (r: TestRun | undefined, now: number): boolean => !!r && !r.end && r.done < r.n && now - (r.last ?? r.at) < TEST_STALE_MS;

/** The owl's version now: its number, its name and its prompt's hash (his own example lines included). */
export const versionOf = (style: string): string => `${OWL_VERSION.n} · ${OWL_VERSION.name} · ${sha256Hex(owlSystem(style) + JSON.stringify(REPLY_TOOL)).slice(0, 4)}`;
