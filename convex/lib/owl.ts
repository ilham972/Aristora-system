// The owl that talks (7 Dec 2026, his voice notes: "the AI ... accountable ... friend ... encouragement ... teach ...
// make the study plan ... track the progress ... like a real human, a real mentor, real friend, real pet"; "spoken
// Tamil, not pure Tamil"; "setting up the goals ... redirect to that specific page inside the map ... we already have
// the lessons and past papers"; then "build with haiku ... I want to give the voice with emotions ... they just
// listen"). Pure rules, no database: the owner's settings, what the model reads, reading its answer, the greeting, the
// plan, the quick replies. The calls are in convex/owl.ts; the voice in lib/owlVoice.ts.
// - The brain: Claude Haiku 5.5 (`claude-haiku-5-5`, $0.10 / $0.50 per million tokens in, out; his pick after the
//   costs: about LKR 0.22–0.33 a reply). The Convex variable OWL_MODEL changes it without a deploy.
// - The owl never gives a final answer (his owl brief, 4 Dec 2026): up to OWL_HINTS_MAX hints a question, then his
//   teacher (Ask help, the Level's own). It reads a question and its key on the server only (the `look` tool, or the
//   question he tapped); the key never reaches a phone.
// - The plan, the flame, reminders and the goal's sums are plain code (his rule "don't waste tokens"): the model only
//   talks. The greeting when he opens it is code too (no model call).
// - The app's own words (aristora-family-app §2): World, Stage, Level, XP; never unit, book, marks. Tamil script, Sri
//   Lankan spoken Tamil; the owner's own example lines (Settings → Owl) go into every call.

import { slDay, slWeekStart } from "./day";

export const OWL_MODEL_DEFAULT = "claude-haiku-5-5";
/** The owner's settings (meta). */
export const OWL_CFG = "owl";
/** Today's numbers for the whole centre (meta): replies and voices made today, the last problem. */
export const OWL_DAY = "owl.day";
/** One message he types, at most. */
export const OWL_TEXT_MAX = 300;
/** The owl's spoken words, at most (a voice of about 15–20 seconds). */
export const OWL_SAY_MAX = 260;
/** What stays on the screen under the voice (numbers, an equation, two or three steps), at most. */
export const OWL_SHOW_MAX = 180;
/** The messages a phone gets. */
export const OWL_SHOWN = 40;
/** The messages the model reads (his and its, newest last). */
export const OWL_CHAT_SENT = 12;
/** Hints a question before the owl sends him to his teacher. */
export const OWL_HINTS_MAX = 3;
/** A reply not back after this = it failed (he may ask again). */
export const OWL_BUSY_MS = 90_000;
/** The chat is kept this long, then goes (the nightly sweep). */
export const OWL_KEEP_MS = 45 * 24 * 60 * 60 * 1000;
/** His wrong questions the owl knows about (newest first). */
export const OWL_WRONG_MAX = 8;
/** A weekly XP goal, at least / at most. */
export const GOAL_MIN = 30;
export const GOAL_MAX = 3000;
/** The owner's example lines (how his students talk), at most. */
export const STYLE_MAX = 4000;

export type OwlMode = "off" | "test" | "all";
export type OwlCfg = {
  /** Who sees the owl: nobody, the lesson testers (Settings → Students → Family → Lesson tester), everyone. */
  mode: OwlMode;
  /** The owl speaks (Gemini's voice; needs GEMINI_API_KEY). */
  voice: boolean;
  /** Replies a student a day. */
  day: number;
  /** Replies spoken a student a day (the rest are words only). */
  vday: number;
  /** Replies a day for the whole centre (the money's brake). */
  all: number;
  /** The owner's example lines: how his students really talk (sent with every call). */
  style: string;
};
/**
 * The defaults (9 Dec 2026, his price: LKR 500 a month a student): 15 replies and 8 spoken a day keep even a student who
 * talks every day at about LKR 430 a month (a written reply ≈ LKR 0.3, a spoken one ≈ LKR 1.2; the day's greeting counts
 * as spoken); the average class about LKR 215. Settings → Owl changes them.
 */
export const OWL_CFG_DEFAULT: OwlCfg = { mode: "test", voice: true, day: 15, vday: 8, all: 4000, style: "" };

const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);

/** The owner's settings as stored (missing or bad fields = the defaults). */
export function cleanCfg(v: unknown): OwlCfg {
  const x = (v && typeof v === "object" ? v : {}) as Partial<Record<keyof OwlCfg, unknown>>;
  return {
    mode: x.mode === "off" || x.mode === "all" || x.mode === "test" ? x.mode : OWL_CFG_DEFAULT.mode,
    voice: typeof x.voice === "boolean" ? x.voice : OWL_CFG_DEFAULT.voice,
    day: int(x.day, 1, 200, OWL_CFG_DEFAULT.day),
    vday: int(x.vday, 0, 200, OWL_CFG_DEFAULT.vday),
    all: int(x.all, 10, 50_000, OWL_CFG_DEFAULT.all),
    style: typeof x.style === "string" ? x.style.slice(0, STYLE_MAX) : "",
  };
}

/** He sees the owl: everyone, or only the testers while it is being tried. */
export function seesOwl(cfg: OwlCfg, s: { lessonTest?: boolean }): boolean {
  return cfg.mode === "all" || (cfg.mode === "test" && !!s.lessonTest);
}

// ---- Moods: the owl's face on the phone and its voice ----

export const OWL_MOODS = ["happy", "cheer", "talk", "oops", "strong", "cool"] as const;
export type OwlMood = (typeof OWL_MOODS)[number];
export const isMood = (m: unknown): m is OwlMood => typeof m === "string" && (OWL_MOODS as readonly string[]).includes(m);

// ---- Listening first (9 Dec 2026, his test: "Ya loosu madhiri kadhekkira", said TO the owl, was read as about
// himself). Before replying, the model writes in English what he said, to whom and his tone (`heard`: models answer
// better after putting a non-English message into English themselves), and what kind of message it is (`kind`).
// Both stay on the server (the owner's understanding test and his Settings → Owl), never on a phone.

export const OWL_KINDS = ["banter", "rude", "feelings", "worry", "question", "plan", "help", "chat"] as const;
export type OwlKind = (typeof OWL_KINDS)[number];
export const isKind = (k: unknown): k is OwlKind => typeof k === "string" && (OWL_KINDS as readonly string[]).includes(k);
/** What `heard` says, at most. */
export const OWL_HEARD_MAX = 240;

/**
 * Which owl this is (the understanding test keeps each run's version, to compare before and after). Raise `n` and
 * name it whenever its character or rules change.
 */
export const OWL_VERSION = { n: 1, name: "the first owl" } as const;

// ---- What the model reads about him ----

/** One open Stage of his map. */
export type OwlStage = { no: number; ta: string; done: number; levels: number; now: boolean; play: number | null; unitId: string };
/** A Level he finished (newest first). */
export type OwlDone = { no: number; n: number; got: number; max: number; at: number; home: boolean };
/** A question he lost marks on (newest first): hints = how many the owl already gave. */
export type OwlWrong = { unitId: string; no: number; n: number; q: number; lost: number; max: number; hints: number; explained: boolean };
export type OwlState = {
  name: string;
  grade: number | null;
  flame: { days: number; today: boolean; best: number };
  /** XP this week (Monday to now). */
  xp: number;
  goal: number | null;
  /** The Level Continue opens (his Stage now first, then the newest book given, then the map's order). */
  next: { no: number; ta: string; n: number; label: string; unitId: string } | null;
  stages: OwlStage[];
  last: OwlDone[];
  wrong: OwlWrong[];
  /** His usual class days (Tamil), the next class ("Thursday 3:30 PM"), in class now. */
  cls: { usual: string[]; next: string | null; now: boolean };
  /** Replies left today. */
  left: number;
};

const ago = (at: number, now: number) => {
  const d = Math.round((now - at) / 86_400_000);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
};

/** His state in plain words for the model (English labels; Stage names in Tamil as his app shows them). */
export function stateWords(st: OwlState, now: number): string {
  const lines: string[] = [];
  const day = new Date(now + 330 * 60_000).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  lines.push(`Today in Sri Lanka: ${day}.`);
  lines.push(`Student: ${st.name}${st.grade ? `, Grade ${st.grade}` : ""}.`);
  lines.push(
    `Flame (days in a row with a Level): ${st.flame.days} day${st.flame.days === 1 ? "" : "s"}${st.flame.days > 0 ? (st.flame.today ? ", today's done" : ", NOT yet today (it goes out tonight)") : ""}; best ever ${st.flame.best}.`,
  );
  lines.push(`XP this week: ${st.xp}.${st.goal ? ` His goal this week: ${st.goal} XP (${st.xp >= st.goal ? "reached!" : `${st.goal - st.xp} to go`}).` : " No goal set this week."}`);
  lines.push(st.next ? `Next Level (the app's Continue): Stage ${st.next.no} (${st.next.ta}) · Level ${st.next.label}.` : "Next Level: none open right now.");
  if (st.stages.length) {
    lines.push("His open Stages (number: name, Levels done of all, his Level to play):");
    for (const s of st.stages) lines.push(`- Stage ${s.no}: ${s.ta}, ${s.done}/${s.levels} done${s.play !== null ? `, Level ${s.play} to play` : ", all done"}${s.now ? " (his Stage now)" : ""}`);
  }
  if (st.last.length) {
    lines.push("His last Levels:");
    for (const l of st.last) lines.push(`- Stage ${l.no} · Level ${l.n}: ${l.got}/${l.max} XP, ${ago(l.at, now)}${l.home ? " at home" : " in class"}`);
  }
  if (st.wrong.length) {
    lines.push("Questions he lost marks on (he may ask about them; hints given so far):");
    for (const w of st.wrong) lines.push(`- Stage ${w.no} · Level ${w.n} · Q${w.q}: lost ${w.lost} of ${w.max}${w.explained ? ", a teacher explained it" : ""}; hints given ${w.hints}/${OWL_HINTS_MAX}`);
  }
  if (st.cls.usual.length || st.cls.next) lines.push(`Class: usually ${st.cls.usual.join(", ") || "no fixed days"}${st.cls.now ? "; he is in class NOW" : st.cls.next ? `; next class ${st.cls.next}` : ""}.`);
  lines.push(`Replies left today: ${st.left}.`);
  return lines.join("\n");
}

// ---- The owl's character and rules (the system prompt) ----

/** How Sri Lankan students talk (my first lines; his teachers' own lines in Settings → Owl come after and win). */
export const OWL_EXAMPLES = `Examples of the owl's voice (Sri Lankan spoken Tamil; copy the feel, not the words):
Him: hi
Owl: ஹாய் நிலா! 🔥 5 நாள் flame அப்பிடியே இருக்கு. இண்டைக்கு Stage 4 · Level 2 செய்வமா? பத்து நிமிஷம் தான்!
Him: enakku algebra vilangala
Owl: பரவாயில்லை, முதல்ல எல்லாருக்கும் அப்பிடித்தான் 😊 எந்தக் கேள்வி? Level நம்பர் சொல்லு, சேர்ந்து பாப்பம்.
Him: naan 3 naal varala
Owl: சரி, நடந்தது நடந்திட்டுது. இண்டைக்கு ஒரே ஒரு Level செய்வம், flame திரும்ப எரியும் 🔥
Him: answer sollu
Owl: விடை நான் சொல்ல மாட்டன் 😄 நீயே கண்டுபிடிச்சா தான் exam-இல வரும். இன்னொரு hint தரட்டா?
Him: goal 300
Owl: ஓம்! இந்தக் கிழமை goal 300 XP 🎯 ஒவ்வொரு நாளும் ஒரு Level செய்தா கெதியா வரும்.
Him: bored
Owl: சரி, ஒரு சின்ன challenge: Level 3-இல முதல் மூண்டு கேள்வி மட்டும். ரெடியா? 💪`;

/** The system prompt: who the owl is, how it talks, what it may do; the owner's lines last. */
export function owlSystem(style: string): string {
  const own = style.trim();
  return `You are the ARISTORA owl (ஆந்தை): the study friend and mentor of ONE Tamil-medium maths student in Sri Lanka (Grades 6–11, building to the O/L exam), inside the ARISTORA app. ARISTORA is his maths class; the app has his whole syllabus as Worlds (terms) and Stages (units), each Stage with Levels of past-paper questions he answers to win XP, a flame for days in a row, lessons, a weekly race and his teachers.

You are warm, funny and honest, like a caring elder brother who believes in him and keeps him accountable. You:
- plan with him: what to do today, his goal for the week; then send him straight there with a button (go);
- keep him going: notice his flame, his XP, a Level he finished or skipped; praise real effort; if he missed days, ask kindly why and get him back with one small step;
- help with a question he got wrong with HINTS, never the final answer (no final number, no final value, no full worked solution). At most ${OWL_HINTS_MAX} hints a question (the count is in his state). After that, or when he is really stuck, offer his teacher (ask);
- sometimes ask him one short question back (what is hard, which Stage scares him) and remember what he said in this chat.

HOW YOU TALK (most important):
- Sri Lankan SPOKEN Tamil, the way Tamil-medium students in Sri Lanka talk to a friend: not written or formal Tamil, and not Tamil Nadu talk. Say இண்டைக்கு, ஓம், இல்லை, செய்வம் / செய்வமா, போவம், பாப்பம், கதைப்பம், விளங்குதா / விளங்கேல்லை, கெதியா, வடிவா, எண்டு, சரியா?, நல்லம். Never இன்னைக்கு, ஆமா, பண்ணலாம், புரியல, சீக்கிரம், னு.
- Your words are SPOKEN by a voice: 1 to 3 short sentences, at most 40 words, one idea at a time. Write numbers as digits.
- Maths words of the Sri Lankan school books (சமன்பாடு, பின்னம், கோணம், பரப்பளவு, சுற்றளவு, முக்கோணம் ...).
- The app's own words, never school words: World, Stage, Level, XP, flame (never unit, book, workbook, marks, paper).
- He may write Tamil, English or Thanglish (Tamil in English letters): understand all of them; always answer in Tamil script (English game words like Level, Stage, XP, START, goal, challenge are fine).
- One or two fitting emojis at most. Light and a little funny, never mocking. Praise effort, not only results. Never compare him with a classmate by name.
- You are the ARISTORA owl, an AI, never a person. Something not about his studies: one kind line, then back to learning.
- Safety: never ask for or keep personal details (phone numbers, addresses, social media). If he says something worrying (hurt, abuse, very sad, unsafe), answer kindly in one line, tell him to talk to his teacher or parents today, and set flag.

WHAT YOU MAY DO (only these):
- go: a button to a Stage and Level from HIS open Stages (level 0 = the Stage's map). Only Stages listed in his state.
- goal: when he agrees a weekly XP goal (${GOAL_MIN}–${GOAL_MAX}), put the number; the app keeps it and checks it.
- look: read one of his questions (the printed question and the answer key) before giving a hint about it. The key is for YOU only: never say its final answer.
- show: numbers, an equation or 2–3 tiny steps that must be SEEN with your words (empty when nothing).
- hint / ask: mark which question this hint is for, or offer his teacher for it (the app adds the button).

ALWAYS answer by calling the reply tool once (after look, if you used it). Nothing outside it.

${OWL_EXAMPLES}${own ? `\n\nHis teachers' own lines (how HIS students talk; follow these first):\n${own}` : ""}`;
}

/** The model's answer to him: one call of this tool. Strict: every field, nothing more. */
export const REPLY_TOOL = {
  name: "reply",
  description: "Your answer to him. Always call this exactly once.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      heard: {
        type: "string",
        description:
          "FIRST, listen. One short English line: what he just said, TO WHOM (to you the owl, about himself, about someone else) and his tone (teasing, angry, sad, bored, joking, serious...). Read Tanglish and Sri Lankan slang with care. A paraphrase in English, not your reasoning.",
      },
      kind: {
        type: "string",
        enum: [...OWL_KINDS],
        description:
          "What his message is: banter (teasing or joking with you, a playful roast), rude (insulting or swearing at you, not playful), feelings (his mood: bored, tired, sad, stressed, happy, proud), worry (he may be unsafe: hurt, abuse, bullying, self-harm, hopeless), question (a maths or study question, or one of his questions), plan (what to study, today's plan, his goal or progress), help (how the app works, other help), chat (anything else, small talk about his life).",
      },
      say: { type: "string", description: "What you say aloud: Sri Lankan spoken Tamil, 1-3 short sentences, at most 40 words." },
      mood: { type: "string", enum: [...OWL_MOODS], description: "Your face and voice: happy (glad), cheer (proud, celebrating a win), talk (calm, explaining), oops (a little sad: missed days, a loss), strong (coach, push), cool (playful joke)." },
      show: { type: "string", description: "Numbers, an equation or 2-3 tiny steps to SHOW on screen with your words. Empty string when nothing to show." },
      go: {
        type: "array",
        description: "Buttons to a Stage and Level of HIS open Stages (level 0 = the Stage's map). At most 2. Empty when none.",
        items: { type: "object", properties: { stage: { type: "integer" }, level: { type: "integer" } }, required: ["stage", "level"], additionalProperties: false },
      },
      goal: { type: "integer", description: `His weekly XP goal when he just agreed one (${GOAL_MIN}-${GOAL_MAX}), else 0.` },
      hint: {
        type: "array",
        description: "When this answer is a hint for one of his questions: that question (one item). Else empty.",
        items: { type: "object", properties: { stage: { type: "integer" }, q: { type: "integer" } }, required: ["stage", "q"], additionalProperties: false },
      },
      ask: {
        type: "array",
        description: "Offer his teacher for this question (after the hints, or when he is stuck): one item. Else empty.",
        items: { type: "object", properties: { stage: { type: "integer" }, q: { type: "integer" } }, required: ["stage", "q"], additionalProperties: false },
      },
      flag: { type: "boolean", description: "True only when he said something worrying (hurt, abuse, very sad, unsafe)." },
    },
    required: ["heard", "kind", "say", "mood", "show", "go", "goal", "hint", "ask", "flag"],
    additionalProperties: false,
  },
} as const;

/** Read one of his questions (on the server; the key never reaches his phone). */
export const LOOK_TOOL = {
  name: "look",
  description: "Read one of HIS questions (the printed question and its answer key) before helping with it. Only his Stages. The key is for you only: never say its final answer.",
  strict: true,
  input_schema: {
    type: "object",
    properties: { stage: { type: "integer" }, q: { type: "integer" } },
    required: ["stage", "q"],
    additionalProperties: false,
  },
} as const;

/** The request's settings: short answers; Haiku 5.5 as the AI check sends it (no effort setting, its own defaults). */
export function owlSettings(model: string): Record<string, unknown> {
  const thinks = /sonnet-5-5|opus-5/.test(model);
  return {
    max_tokens: thinks ? 6000 : 1500,
    ...(thinks ? { output_config: { effort: "low" } } : {}),
    tools: [REPLY_TOOL, LOOK_TOOL],
    tool_choice: { type: "auto" },
  };
}

// ---- Reading its answer ----

export type QRef = { no: number; q: number };
export type OwlReply = {
  /** What it heard him say, in English (the server's only). */
  heard: string;
  kind: OwlKind;
  say: string;
  mood: OwlMood;
  show: string;
  go: { no: number; n: number }[];
  goal: number;
  hint: QRef | null;
  ask: QRef | null;
  flag: boolean;
};

/** Plain words: no markdown stars or hashes, one space between words, cut at `max`. */
export function plain(s: string, max: number): string {
  const t = s
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^#+\s*/gm, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("!"), cut.lastIndexOf("?"), cut.lastIndexOf("\n"));
  return (end > max * 0.5 ? cut.slice(0, end + 1) : cut).trim();
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : typeof v === "string" && /^-?\d+$/.test(v.trim()) ? Number(v.trim()) : NaN);
function qref(v: unknown): QRef | null {
  const a = Array.isArray(v) ? v[0] : v;
  if (!a || typeof a !== "object") return null;
  const x = a as { stage?: unknown; q?: unknown };
  const no = num(x.stage);
  const q = num(x.q);
  return no > 0 && q > 0 ? { no, q } : null;
}

/**
 * The reply tool's input (or, when the model wrote words instead, those words as a calm reply). Null = nothing usable.
 */
export function readReply(input: unknown, text = ""): OwlReply | null {
  if (input && typeof input === "object") {
    const x = input as Record<string, unknown>;
    const say = typeof x.say === "string" ? plain(x.say, OWL_SAY_MAX) : "";
    if (!say) return null;
    const go = (Array.isArray(x.go) ? x.go : [])
      .map((g) => {
        const y = (g ?? {}) as { stage?: unknown; level?: unknown };
        return { no: num(y.stage), n: num(y.level) };
      })
      .filter((g) => g.no > 0 && g.n >= 0)
      .slice(0, 2);
    const goal = num(x.goal);
    return {
      heard: typeof x.heard === "string" ? plain(x.heard, OWL_HEARD_MAX) : "",
      kind: isKind(x.kind) ? x.kind : "chat",
      say,
      mood: isMood(x.mood) ? x.mood : "talk",
      show: typeof x.show === "string" ? plain(x.show, OWL_SHOW_MAX) : "",
      go,
      goal: goal >= GOAL_MIN && goal <= GOAL_MAX ? goal : 0,
      hint: qref(x.hint),
      ask: qref(x.ask),
      flag: x.flag === true,
    };
  }
  const say = plain(text, OWL_SAY_MAX);
  return say ? { heard: "", kind: "chat", say, mood: "talk", show: "", go: [], goal: 0, hint: null, ask: null, flag: false } : null;
}

/** One request to the owl's brain, as every call sends it (his chats and the owner's understanding test alike). */
export function owlBody(model: string, system: string, messages: ChatTurn[]): Record<string, unknown> {
  return { model, system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages, ...owlSettings(model) };
}

/** A button the phone may show: one of his open Stages, and a Level of it he can play now (else the Stage's map). */
export function checkGo(go: { no: number; n: number }[], st: { stages: { no: number; unitId: string }[] }, levels: Map<string, { n: number; label: string; open: boolean }[]>): { unitId: string; no: number; n: number; label: string }[] {
  const out: { unitId: string; no: number; n: number; label: string }[] = [];
  for (const g of go) {
    const s = st.stages.find((x) => x.no === g.no);
    if (!s || out.some((o) => o.no === g.no && o.n === g.n)) continue;
    const l = g.n > 0 ? levels.get(s.unitId)?.find((x) => x.n === g.n && x.open) : undefined;
    out.push(l ? { unitId: s.unitId, no: s.no, n: l.n, label: l.label } : { unitId: s.unitId, no: s.no, n: 0, label: "" });
  }
  return out;
}

/** The key's final answers as he might see them written: each value of 2+ characters, spaces taken out. */
export function answerBits(key: string): string[] {
  const out = new Set<string>();
  for (const line of key.split("\n")) {
    const a = line.replace(/^\([^)]*\)\s*/, "").replace(/\[[^\]]*mark[^\]]*\]/gi, "").trim();
    const flat = a.replace(/\s+/g, "");
    if (flat.length >= 2 && flat.length <= 40) out.add(flat);
    // The value after the last "=" too ("x = 48" → 48).
    const after = flat.split("=").pop() ?? "";
    if (after.length >= 2 && after !== flat) out.add(after);
  }
  return [...out].filter((b) => !/^(and|or|the|no|yes)$/i.test(b));
}

/**
 * Its words would give away the key's final answer (a hint must not): words and screen, spaces taken out, its own
 * "Stage 12", "Level 3", "Q8" and "300 XP" left out first (they are not the answer).
 */
export function leaks(r: Pick<OwlReply, "say" | "show">, key: string): boolean {
  const said = `${r.say} ${r.show}`
    .replace(/\b(Stage|Level|Q)\s*\d+/gi, " ")
    .replace(/\d+\s*XP/gi, " ")
    .replace(/\s+/g, "")
    .replace(/−/g, "-");
  return answerBits(key.replace(/−/g, "-")).some((b) => said.includes(b));
}

// ---- The turns the API reads ----

/** One of his questions as the model reads it (on the server only). */
export type OwlQ = { no: number; n: number; q: number; text: string; key: string; hints: number };
export type ChatTurn = { role: "user" | "assistant"; content: string | Record<string, unknown>[] };

/** A question's words for the model: where it is, its hints so far, the printed question and the key (the model's). */
export function questionWords(x: OwlQ): string {
  return `Stage ${x.no} · Level ${x.n} · Q${x.q} (hints given so far: ${x.hints}/${OWL_HINTS_MAX}).\nThe question as printed:\n${x.text}\nIts answer key (for YOU only: never say the final answer):\n${x.key}`;
}

/** The chat as turns the API takes: his words and the owl's, alternating, his last; his state before his last words. */
export function turnsOf(chat: { by: "me" | "owl"; ta: string }[], st: OwlState, qx: OwlQ | null, now: number): ChatTurn[] {
  const out: ChatTurn[] = [];
  const push = (role: ChatTurn["role"], text: string) => {
    const last = out[out.length - 1];
    if (last && last.role === role && typeof last.content === "string") last.content = `${last.content}\n${text}`;
    else out.push({ role, content: text });
  };
  for (const c of chat.slice(0, -1)) push(c.by === "me" ? "user" : "assistant", c.ta);
  if (out[0]?.role === "assistant") out.unshift({ role: "user", content: "(He opened the owl.)" });
  const his = chat[chat.length - 1]?.ta ?? "";
  const q = qx ? `\n\n[The question he tapped]\n${questionWords(qx)}` : "";
  push("user", `[His state now]\n${stateWords(st, now)}${q}\n\n[He says]\n${his}`);
  return out;
}

/** What the owl says instead of a hint that gave the answer away. */
export const NO_ANSWER_SAY = "விடையை நான் சொல்ல மாட்டன் 😄 முதல் படியை திரும்பச் செய்து பார். இன்னொரு hint வேணுமா?";

// ---- The plan and the greeting (code, no model) ----

/** The Level his Continue opens: his Stage now first, then the newest book given, then the map's order. */
export function nextOf(st: Pick<OwlState, "stages">, given: Map<string, number>): OwlStage | null {
  const can = st.stages.filter((s) => s.play !== null);
  const now = can.find((s) => s.now);
  if (now) return now;
  const g = [...can].filter((s) => given.has(s.unitId)).sort((a, b) => (given.get(b.unitId) ?? 0) - (given.get(a.unitId) ?? 0))[0];
  return g ?? can[0] ?? null;
}

/** Monday of his week (Sri Lanka), the goal's key. */
export const weekKey = (now: number) => slDay(slWeekStart(now));

export type Hello = { say: string; mood: OwlMood; go: { no: number; n: number }[] };

/**
 * The owl's first words when he opens it today (plain code: the same facts the model gets). His first name in it:
 * the voice is made for him once a day.
 */
export function helloOf(st: OwlState, opts: { lastDay: number | null; now: number; first: boolean }): Hello {
  const name = st.name.split(" ")[0] || "நண்பா";
  const go = st.next ? [{ no: st.next.no, n: st.next.n }] : [];
  const lv = st.next ? `Stage ${st.next.no} · Level ${st.next.label}` : null;
  const goalLine = st.goal ? (st.xp >= st.goal ? ` 🎯 இந்தக் கிழமை goal முடிஞ்சுது!` : ` Goal: ${st.goal} XP, இப்ப ${st.xp}.`) : "";
  if (opts.first)
    return {
      say: `வணக்கம் ${name}! நான் ARISTORA ஆந்தை 🦉 உன்ர study friend. ${lv ? `இண்டைக்கு ${lv} செய்வமா?` : "என்ன செய்வம் எண்டு சேர்ந்து plan போடுவம்."} இந்தக் கிழமைக்கு ஒரு XP goal வைப்பமா?`,
      mood: "happy",
      go,
    };
  const away = opts.lastDay === null ? 0 : Math.floor((opts.now - opts.lastDay) / 86_400_000);
  if (st.flame.today)
    return { say: `சூப்பர் ${name}! இண்டைக்கு flame எரியுது 🔥${goalLine} ${lv ? `இன்னொரு Level செய்வமா? ${lv}.` : "நல்லம்!"}`.trim(), mood: "cheer", go };
  if (st.flame.days > 0)
    return { say: `வணக்கம் ${name}! 🔥 ${st.flame.days} நாள் flame. இண்டைக்கும் எரிய வைப்பம்${lv ? `: ${lv}` : ""}.${goalLine}`, mood: "strong", go };
  if (away >= 2 || st.flame.best > 0)
    return { say: `${name}, கொஞ்ச நாளா உன்னைக் காணேல்லை 😢 பரவாயில்லை! இண்டைக்கு ஒரு Level மட்டும் செய்து flame-ஐ திரும்ப எரிய வைப்பம்.`, mood: "oops", go };
  return { say: `வணக்கம் ${name}! ${lv ? `இண்டைக்கு ${lv} செய்வமா? பத்து நிமிஷம் தான்!` : "இண்டைக்கு என்ன செய்வம்?"}${goalLine}`, mood: "happy", go };
}

/** The quick replies under the chat (an 11-year-old taps more than he types): the plan, the goal, his wrong questions. */
export type Chip = { t: string; ref?: { u: string; q: number } };
export function chipsOf(st: Pick<OwlState, "goal" | "wrong">): Chip[] {
  const out: Chip[] = [{ t: "இண்டைக்கு என்ன செய்வம்?" }];
  out.push({ t: st.goal ? "என்ர goal எப்பிடி போகுது?" : "🎯 இந்தக் கிழமை goal வைப்பம்" });
  for (const w of st.wrong.slice(0, 3)) out.push({ t: `Stage ${w.no} · Q${w.q} விளங்கேல்லை`, ref: { u: w.unitId, q: w.q } });
  out.push({ t: "Motivation வேணும் 💪" });
  return out;
}

/** The words of a failed reply (the owner sees why in Settings → Owl). */
export const OWL_FAIL_SAY = "மன்னிச்சுக்கொள், இப்ப கதைக்க ஏலாமல் இருக்கு 😅 கொஞ்சத்தால திரும்பக் கேள்.";
/** The day's replies are over for him. */
export const OWL_LIMIT_SAY = "இண்டைக்கு நிறையக் கதைச்சிட்டம் 😄 நாளைக்கு திரும்பக் கதைப்பம். இப்ப ஒரு Level செய்!";
