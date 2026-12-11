// A fake Convex server for the run-through on the emulator (the e2e copy of the app talks to it at
// http://10.0.2.2:3210, the emulator's name for the build machine). It answers the four calls session 1 makes, in
// Convex's own shapes, about a made-up student: never a real one (the repo is public).
//   index 1234 + code 5678 = signed in; any other code = "wrong".
// Run: node mobile/e2e/server.mjs   (PORT to change the port). Every call is logged to e2e/out/calls.log.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
mkdirSync(out, { recursive: true });
const PORT = Number(process.env.PORT ?? 3210);
const DAY = 86_400_000;
const SL = 330 * 60_000;
const tokens = new Set();

const lv = (n, s, got) => ({ n, max: 20, s, ...(got !== undefined ? { got } : {}) });
const world = (no, ta, en, over = {}) => ({
  unitId: `fake_unit_${no}`,
  no,
  ta,
  en,
  term: 1,
  book: true,
  open: true,
  phone: true,
  now: false,
  q: true,
  allDone: false,
  levels: [],
  ...over,
});

/** Monday 00:00 in Sri Lanka, as a moment. */
function weekStart(now) {
  const d = new Date(now + SL);
  const wd = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - wd * DAY - SL;
}

function me() {
  const now = Date.now();
  const wd = (new Date(now + SL).getUTCDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, i) => i < wd && i !== 1);
  const dayXp = week.map((on, i) => (on ? 12 + ((i * 7) % 9) : 0));
  return {
    name: "Kumar S.",
    grade: 8,
    index: 1234,
    xp: dayXp.reduce((a, b) => a + b, 0),
    total: 1460,
    streak: { days: 6, today: false },
    best: 11,
    week,
    dayXp,
    levelsDone: 38,
    levelsWeek: week.filter(Boolean).length,
    trophies: [],
    ol: false,
    worlds: [
      world(3, "எண்கள்", "Numbers", { levels: [lv(1, "done", 18), lv(2, "done", 20), lv(3, "done", 15), lv(4, "done", 19)], allDone: true }),
      world(4, "திசைகொண்ட எண்கள்", "Directed numbers", {
        now: true,
        levels: [lv(1, "done", 17), lv(2, "done", 19), lv(3, "play"), lv(4, "later"), lv(5, "later"), lv(6, "later"), lv(7, "later")],
      }),
      world(5, "அட்சரகணிதக் கோவைகள்", "Algebraic expressions", { open: false, levels: [lv(1, "later"), lv(2, "later")] }),
      world(6, "சுட்டிகள்", "Indices", { term: 2, book: false, open: false, phone: false, q: false }),
      world(7, "வட்டம்", "Circles", { term: 2, open: false, levels: [lv(1, "later")] }),
    ],
    bday: null,
    photo: null,
    photoNo: false,
    photoHide: false,
    nameAsk: null,
    cheers: { n: 2, from: ["Nila", "Raj"] },
    gifts: [{ id: "fake_gift_1", what: "Ice cream", kind: "champ", wk: 0, g: 8 }],
    bell: [
      { unitId: "fake_unit_4", no: 4, n: 2, q: 5, what: "done", by: "Nila", at: now - 40 * 60_000, fresh: true, ask: null },
      { unitId: "fake_unit_3", no: 3, n: 1, q: 2, what: "retake", by: "Raj", at: now - 26 * 3_600_000, fresh: false, ask: null },
    ],
    us: true,
    coins: { n: 54, wk: 0, last: 0 },
    inbox: [
      { id: "fake_in_1", k: "r", mid: "fake_line_q8", n: "Mira J", t: "நானும் இதே வழியில் செய்தேன்!", at: now - 15 * 60_000, fresh: true },
      { id: "fake_in_2", k: "ok", mid: "fake_line_q8", n: "Nila", tch: true, x: 5, at: now - 3 * 3_600_000 },
    ],
    inboxNew: 1,
    chat: { g: 1, d: 1, h: 1 },
    // Aristoo's row on Us's list (10 Dec 2026): 1 new while today's greeting waits; its newest line.
    owl: { on: true, dot: !OWL.seen, ...(OWL.seen ? {} : { wait: true }), ...(OWL.lines.length ? { last: { ta: OWL.lines[OWL.lines.length - 1].ta, by: OWL.lines[OWL.lines.length - 1].by, at: OWL.lines[OWL.lines.length - 1].at } } : {}) },
  };
}

// ---------------------------------------------------------------- the owl that talks (8 Dec 2026): made-up lines

/** A clip as the server keeps them: 16 kHz IMA ADPCM WAV (a made-up rising tone, 40 seconds: Maestro takes 20 s and more to look on this emulator, and ■ shows only while it plays), made here once. */
function adpcmTone(sec) {
  const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
  const INDEX = [-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8];
  const rate = 16000;
  const BLOCK = 512;
  const PER = (BLOCK - 4) * 2 + 1;
  const n = Math.round(rate * sec);
  const pcm = Array.from({ length: n }, (_, i) => Math.round(6000 * Math.sin(2 * Math.PI * (220 + (i / n) * 220) * (i / rate))));
  const blocks = Math.ceil(n / PER);
  const head = 60;
  const out = Buffer.alloc(head + blocks * BLOCK);
  out.write("RIFF", 0);
  out.writeUInt32LE(out.length - 8, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(20, 16);
  out.writeUInt16LE(0x11, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(Math.round((rate * BLOCK) / PER), 28);
  out.writeUInt16LE(BLOCK, 32);
  out.writeUInt16LE(4, 34);
  out.writeUInt16LE(2, 36);
  out.writeUInt16LE(PER, 38);
  out.write("fact", 40);
  out.writeUInt32LE(4, 44);
  out.writeUInt32LE(n, 48);
  out.write("data", 52);
  out.writeUInt32LE(blocks * BLOCK, 56);
  const st = { p: 0, i: 0 };
  for (let b = 0; b < blocks; b++) {
    const at = head + b * BLOCK;
    const first = pcm[b * PER] ?? 0;
    st.p = first;
    out.writeInt16LE(first, at);
    out[at + 2] = st.i;
    for (let k = 0; k < PER - 1; k++) {
      const smp = pcm[b * PER + 1 + k] ?? st.p;
      let diff = smp - st.p;
      let code = 0;
      if (diff < 0) {
        code = 8;
        diff = -diff;
      }
      let step = STEPS[st.i];
      if (diff >= step) {
        code |= 4;
        diff -= step;
      }
      step >>= 1;
      if (diff >= step) {
        code |= 2;
        diff -= step;
      }
      step >>= 1;
      if (diff >= step) code |= 1;
      const s0 = STEPS[st.i];
      let d = s0 >> 3;
      if (code & 4) d += s0;
      if (code & 2) d += s0 >> 1;
      if (code & 1) d += s0 >> 2;
      st.p = Math.max(-32768, Math.min(32767, code & 8 ? st.p - d : st.p + d));
      st.i = Math.max(0, Math.min(88, st.i + INDEX[code]));
      out[at + 4 + (k >> 1)] |= k & 1 ? code << 4 : code;
    }
  }
  return out;
}
const OWL_CLIP = adpcmTone(40);
const OWL = { seen: false, lines: [], busyTill: 0, next: null, goal: null, n: 0 };
const owlLine = (x) => ({ id: `fake_owl_${++OWL.n}`, at: Date.now(), ...x });
const toLevel3 = [{ u: "fake_unit_4", no: 4, n: 3, l: "3" }];

function owlCalls(kind, path, a) {
  if (OWL.next && Date.now() >= OWL.busyTill) {
    OWL.lines.push(OWL.next);
    OWL.next = null;
  }
  const chips = [{ t: "இண்டைக்கு என்ன செய்வம்?" }, { t: OWL.goal ? "என்ர goal எப்பிடி போகுது?" : "🎯 இந்தக் கிழமை goal வைப்பம்" }, { t: "Stage 4 · Q8 விளங்கேல்லை", ref: { u: "fake_unit_4", q: 8 } }, { t: "Motivation வேணும் 💪" }];
  if (kind === "mutation" && path === "owl:hello") {
    if (!OWL.lines.length)
      OWL.lines.push(owlLine({ by: "owl", ta: "வணக்கம் Kumar! 🔥 6 நாள் flame. இண்டைக்கும் எரிய வைப்பம்: Stage 4 · Level 3.", m: "strong", go: toLevel3, k: "hello", vu: `http://10.0.2.2:${PORT}/owl/clip.wav`, vs: 40 }));
    OWL.seen = true;
    return { on: true, goal: OWL.goal ? { xp: OWL.goal, got: me().xp } : null, chips, xp: me().xp, flame: 6 };
  }
  if (kind === "query" && path === "owl:talk") return { on: true, voice: true, lines: OWL.lines, busy: !!OWL.next, left: 30 - OWL.lines.filter((x) => x.by === "me").length };
  if (kind === "mutation" && path === "owl:say") {
    if (OWL.next) return { ok: false, why: "Aristoo இன்னும் யோசிக்குது… ஒரு நிமிஷம்." };
    OWL.lines.push(owlLine({ by: "me", ta: String(a.text) }));
    OWL.busyTill = Date.now() + 3000;
    if (a.ref || /q\s*8/i.test(String(a.text)))
      OWL.next = owlLine({ by: "owl", ta: "விடை நான் சொல்ல மாட்டன் 😄 முதல்ல 8-ஐ 3 ஆல பெருக்கிப் பார்.", m: "talk", sh: "8 × 3 = ?", ask: { u: "fake_unit_4", no: 4, q: 8, n: 2 }, vx: true, at: Date.now() + 3000 });
    else {
      OWL.goal = 300;
      OWL.next = owlLine({ by: "owl", ta: "ஓம்! இந்தக் கிழமை goal 300 XP 🎯 இப்ப Stage 4 · Level 3 செய்வம்.", m: "cheer", go: toLevel3, vu: `http://10.0.2.2:${PORT}/owl/clip.wav`, vs: 40, at: Date.now() + 3000 });
    }
    return { ok: true };
  }
  if (kind === "mutation" && path === "owl:seen") {
    OWL.seen = true;
    return true;
  }
  return undefined;
}

// ---------------------------------------------------------------- the Us hub (4 Dec 2026): made-up chats and lines

const T0 = Date.now();
const ROOMS = {
  fake_room_g8: { k: "g", name: "Grade 8", gg: 8, members: 14 },
  fake_room_all: { k: "g", name: "Everyone", gg: 0, emo: "🦉", members: 52 },
  fake_room_quiz: { k: "g", name: "Quiz club", emo: "🧠", members: 6 },
  fake_room_dm_tch: { k: "d", name: "Nila", w: "u:fake_t1", tch: true },
  fake_room_dm_st: { k: "d", name: "Arun K", w: "s:fake_s2", g: 8 },
  // A question's thread, opened natively (8 Dec 2026): its head carries the question and its students.
  fake_thread_1: { k: "h", name: "Q5 · திசைகொண்ட எண்கள்" },
  fake_thread_9: { k: "h", name: "Q3 · திசைகொண்ட எண்கள்" },
};
const askOf = (id, n, minsAgo, over = {}) => ({ id, n, g: 8, st: "open", at: T0 - minsAgo * 60_000, ph: true, from: "s", sg: "t", ...over });
const HELP_HEADS = {
  fake_thread_1: { unitId: "fake_unit_4", no: 4, unit: "திசைகொண்ட எண்கள்", n: 2, q: 5, open: 1, tid: "fake_t1", tname: "Nila", qv: false, asks: [askOf("fa1", "Kumar S.", 300, { mine: true, parts: [{ p: "a", ok: true, typed: ["4"] }, { p: "b", ok: false, typed: ["-10"] }] }), askOf("fx2", "Mira J", 200, { sid: "fake_s3" })] },
  fake_thread_9: { unitId: "fake_unit_4", no: 4, unit: "திசைகொண்ட எண்கள்", n: 1, q: 3, open: 2, tid: "fake_t1", tname: "Nila", qv: false, asks: [askOf("fx9", "Mira J", 120, { sid: "fake_s3", sg: "none" })] },
};
const msg = (id, w, n, t, minsAgo, over = {}) => ({ id, at: T0 - minsAgo * 60_000, w, n, t, ...over });
const MSGS = {
  fake_room_g8: [
    msg("m1", "u:fake_t1", "Nila", "நாளை வகுப்பில் Stage 4 இன் Level 3. தயாராக வாருங்கள்! 📚", 300, { tch: true, rx: { c: 4, h: 1 } }),
    msg("m2", "s:fake_s3", "Mira J", "சரி ஆசிரியர் 👍", 290, { g: 8 }),
    msg("m3", "s:fake_s2", "Arun K", "@Kumar S. நீ Level 2 முடித்தாயா?", 40, { g: 8, mt: [{ id: "fake_s1", n: "Kumar S." }] }),
  ],
  fake_room_all: [msg("a1", "u:fake_t2", "Raj", "இந்த வார champions க்கு வாழ்த்துகள்! 🏆", 600, { tch: true })],
  fake_room_quiz: [],
  fake_room_dm_tch: [msg("t1", "u:fake_t1", "Nila", "Q5 இல் உன் working நன்றாக இருந்தது. 👏", 50, { tch: true })],
  fake_room_dm_st: [msg("s1", "s:fake_s2", "Arun K", "நாளை வகுப்புக்கு வருவாயா?", 25, { g: 8 }), msg("s2", "s:fake_s1", "Kumar S.", "ஆம்! 4 மணிக்கு", 20, { g: 8, mine: true, re: "s1" })],
  fake_thread_1: [msg("h1", "u:fake_t1", "Nila", "(b) இல் குறியைப் பார்: -3 இலிருந்து 7 படி வலம்.", 100, { tch: true, pt: "b" }), msg("h2", "s:fake_s1", "Kumar S.", "புரிந்தது, நன்றி ஆசிரியர்!", 30, { g: 8, mine: true })],
  fake_thread_9: [msg("h9", "s:fake_s3", "Mira J", "இதில் எப்படித் தொடங்குவது?", 110, { g: 8, ask: true })],
};
const un = { fake_room_g8: 2, fake_room_all: 0, fake_room_quiz: 0, fake_room_dm_tch: 1, fake_room_dm_st: 0 };
let blocked = false;

function lineOfRoom(id) {
  const r = ROOMS[id];
  const l = MSGS[id][MSGS[id].length - 1];
  return { id, ...r, la: l ? l.at : 0, ...(l ? { lt: l.t, ln: l.n, ...(l.mine ? { mine: true } : {}) } : {}), un: un[id], ...(id === "fake_room_dm_st" && blocked ? { blk: true } : {}) };
}
function headOf(id) {
  const r = ROOMS[id];
  const write = !(id === "fake_room_all" && false);
  return { id, ...r, can: { write, photos: r.k === "g" || r.k === "h" || !!r.tch }, ...(r.k === "h" ? { help: HELP_HEADS[id] } : {}), ...(id === "fake_room_dm_st" && blocked ? { blk: true } : {}), rv: 1 };
}
const line = (id, k, minsAgo, over = {}) => ({ id, k, at: T0 - minsAgo * 60_000, c: 0, ...over });
const LINES = [
  line("fake_line_post_g8", "post", 120, { t: "நாளை Grade 8 க்கு சிறிய quiz. Stage 4 ஐ மீண்டும் பார்!", by: "Nila", gs: [8], c: 5, cm: 2, lp: [{ n: "Mira J" }, { n: "Nila", tch: true }] }),
  line("fake_line_post_all", "post", 400, { t: "ARISTORA வில் இந்த வாரம் 140 Levels! அருமை!", by: "Raj", c: 9 }),
  line("fake_line_q8", "post", 200, { qn: true, t: "-3 + 7 = ? உன் வழிமுறையையும் எழுது.", by: "Nila", gs: [8], an: 6, my: "ok", cm: 3 }),
  line("fake_line_stage", "stage", 60, { sid: "fake_s3", n: "Mira J", g: 8, x: 3, t: "எண்கள்", c: 4 }),
  line("fake_line_bday", "bday", 500, { sid: "fake_s4", n: "Sara P", g: 8, c: 2 }),
  line("fake_line_flame9", "flame", 90, { sid: "fake_s9", n: "Omar F", g: 9, x: 14, c: 6 }),
  line("fake_line_champs", "champs", 1500, { ppl: [{ sid: "fake_s3", n: "Mira J", g: 8 }, { sid: "fake_s9", n: "Omar F", g: 9 }], c: 11 }),
  line("fake_line_count", "count", 700, { x: 23, c: 0 }),
  line("fake_line_ask", "ask", 30, { g: 8, t: "பின்னங்களைக் கூட்டும்போது பகுதியை ஏன் கூட்டக்கூடாது?", aud: "ts", an: 1 }),
  line("fake_line_learn", "learn", 10, { sid: "fake_s1", n: "Kumar S.", g: 8, mine: true, lst: "w", t: "இன்று கற்றது: மறை எண் + நேர் எண் = பெரிய எண்ணின் குறி." }),
];
// Each with where it stands (6 Dec 2026, convex/lib/helpUs.ts askState) and its faces: Mine draws them as a tree.
const THREADS = [
  { aid: "fa1", id: "fake_thread_1", unitId: "fake_unit_4", no: 4, unit: "திசைகொண்ட எண்கள்", n: 2, q: 5, st: "open", at: T0 - 5 * 3_600_000, tid: "fake_t1", tname: "Nila", ph: true, from: "s", la: T0 - 30 * 60_000, lt: "(ii) ஐ மீண்டும் பார்", ln: "Nila", sg: "fol", fresh: true, hs: { s: "t", turn: true, bn: "Nila" }, faces: [{ n: "Nila", tch: true }, { n: "Mira J" }, { hid: true }] },
  { aid: "fa2", id: "fake_thread_2", unitId: "fake_unit_4", no: 4, unit: "திசைகொண்ட எண்கள்", n: 2, q: 8, st: "open", at: T0 - 2 * 3_600_000, tid: "fake_t2", tname: "Raj", ph: true, from: "s", la: T0 - 2 * 3_600_000, sg: "pend", k: 3, hs: { s: "none" }, faces: [{ n: "Hari M" }, { n: "Arun K" }] },
  { aid: "fa4", id: "fake_thread_4", unitId: "fake_unit_4", no: 4, unit: "திசைகொண்ட எண்கள்", n: 3, q: 11, st: "open", at: T0 - 90 * 60_000, tid: "fake_t1", tname: "Nila", ph: true, from: "s", la: T0 - 20 * 60_000, lt: "படி 1: …", ln: "ARISTORA AI", sg: "pend", hs: { s: "ai", turn: true }, faces: [{ ai: true }] },
  { aid: "fa3", id: "fake_thread_3", unitId: "fake_unit_3", no: 3, unit: "எண்கள்", n: 1, q: 2, st: "done", at: T0 - 50 * 3_600_000, tid: "fake_t1", tname: "Nila", ph: true, from: "s", la: T0 - 40 * 3_600_000, sg: "closed", hs: { s: "done" } },
];
// Ask help in Us (5 Dec 2026): Us's help posts (convex/help.ts feed): one he helps with, one blurred (his Level now),
// his own. Older than the first post and the doubt line, so the steps before them still find those first.
const HELP = [
  { id: "fake_thread_9", unitId: "fake_unit_4", no: 4, unit: "திசைகொண்ட எண்கள்", n: 1, q: 3, la: T0 - 130 * 60_000, k: 3, me: "help", who: [{ n: "Mira J", g: 8, t: "(ii) ஏன் -3?", at: T0 - 2 * 3_600_000, hs: { s: "none" } }, { hid: true, g: 8, at: T0 - 3_600_000, hs: { s: "none" } }, { n: "Arun K", g: 8, at: T0 - 40 * 60_000, hs: { s: "ai", turn: true } }], ans: { n: "Nila", au: 48, pt: "ii" }, msgs: 6, wait: 2, old: T0 - 2 * 3_600_000, open: 3 },
  { id: "fake_thread_8", unitId: "fake_unit_4", no: 4, unit: "திசைகொண்ட எண்கள்", n: 3, q: 14, la: T0 - 140 * 60_000, k: 2, me: "blur" },
  { id: "fake_thread_2", unitId: "fake_unit_4", no: 4, unit: "திசைகொண்ட எண்கள்", n: 2, q: 8, la: T0 - 150 * 60_000, k: 3, me: "mine", who: [{ n: "Kumar S.", g: 8, mine: true, at: T0 - 2 * 3_600_000, hs: { s: "none" } }, { n: "Hari M", g: 8, at: T0 - 3 * 3_600_000, hs: { s: "none" } }], msgs: 2, sg: "pend", wait: 2, old: T0 - 3 * 3_600_000, open: 2, hs: { s: "none" } },
  { id: "fake_thread_7", unitId: "fake_unit_3", no: 3, unit: "எண்கள்", n: 1, q: 6, la: T0 - 160 * 60_000, k: 2, me: "help", who: [{ n: "Omar F", g: 9, at: T0 - 6 * 3_600_000, hs: { s: "done" } }, { n: "Sara P", g: 8, at: T0 - 5 * 3_600_000, hs: { s: "done" } }], msgs: 4, open: 0 },
];
const PEOPLE = {
  tch: [
    { w: "u:fake_t1", n: "Nila", tch: true, m: true },
    { w: "u:fake_t2", n: "Raj", tch: true, m: true },
  ],
  st: [
    { w: "s:fake_s7", n: "Hari M", g: 7, m: true },
    { w: "s:fake_s1", n: "Kumar S.", g: 8, m: false, me: true },
    { w: "s:fake_s2", n: "Arun K", g: 8, m: true },
    { w: "s:fake_s3", n: "Mira J", g: 8, m: false },
    { w: "s:fake_s9", n: "Omar F", g: 9, m: true },
  ],
  sex: "b",
};

function hub(kind, path, a) {
  if (path === "chat:rooms")
    return { groups: ["fake_room_g8", "fake_room_all", "fake_room_quiz"].map(lineOfRoom), dms: ["fake_room_dm_tch", "fake_room_dm_st"].map(lineOfRoom) };
  if (path === "chat:room") {
    if (!ROOMS[a.id]) return null;
    const all = MSGS[a.id];
    const msgs = a.since ? all.filter((m) => m.at > a.since) : a.before ? [] : all;
    return { head: headOf(a.id), msgs, more: false, full: !a.since };
  }
  if (path === "chat:send") {
    const at = Date.now();
    const m = msg(`m${at}`, "s:fake_s1", "Kumar S.", a.text ?? "", 0, { at, g: 8, mine: true, ...(a.re ? { re: a.re } : {}), ...(a.ph ? { ph: a.ph.map((p) => ({ s: `http://10.0.2.2:${PORT}/pic/${p.s}`, b: `http://10.0.2.2:${PORT}/pic/${p.b}`, w: p.w, h: p.h })) } : {}) });
    m.at = at;
    MSGS[a.id].push(m);
    return { id: m.id, rid: a.id, at };
  }
  if (path === "chat:read") {
    un[a.id] = 0;
    return null;
  }
  if (path === "chat:react") return { rx: { [a.e ?? "c"]: 1 }, my: a.e };
  if (path === "chat:reactors") return [{ n: "Mira J", e: "c" }, { n: "Nila", tch: true, e: "h" }];
  if (path === "chat:report") return null;
  if (path === "chat:block") {
    blocked = !!a.on;
    return null;
  }
  if (path === "chat:dm") return { id: a.to === "u:fake_t1" ? "fake_room_dm_tch" : "fake_room_dm_st" };
  if (path === "chat:people") return PEOPLE;
  if (path === "us:feed") return { open: true, welcome: "ARISTORA வுக்கு வரவேற்கிறோம்! இங்கே நாம் ஒருவருக்கொருவர் உதவுவோம், பாராட்டுவோம். ஒவ்வொரு நாளும் ஒரு Level.", today: 12, items: LINES, you: "fake_s1" };
  if (path === "us:clap") {
    const l = LINES.find((x) => x.id === a.id);
    if (l) l.c += 1;
    return { c: l ? l.c : 1 };
  }
  if (path === "us:seen" || path === "us:doubt" || path === "us:learn") return null;
  if (path === "us:thread") {
    const m = LINES.find((x) => x.id === a.id) ?? LINES[0];
    const talk = [{ id: "tc1", at: T0 - 20 * 60_000, n: "Mira J", g: 8, sid: "fake_s3", t: "அருமை! 👏", c: true, lk: 2 }];
    if (m.qn) return { m, list: [{ id: "an1", at: T0 - 90 * 60_000, n: "Kumar S.", t: "4", ok: true, okBy: "Nila", mine: true }], hidden: 5, veil: [{ z: [], w: 1, p: 0 }], can: { talk: true }, talk, cheers: [] };
    if (m.k === "ask") return { m, list: [{ id: "rp1", at: T0 - 10 * 60_000, n: "Nila", tch: true, t: "இரண்டையும் 2 ஆல் வகு." }], hidden: 0, can: { reply: true, report: true }, cheers: [] };
    return { m, list: [], hidden: 0, can: { talk: true }, talk, cheers: [{ sid: "fake_s3", n: "Mira J", g: 8 }] };
  }
  if (path === "us:comment" || path === "us:reply" || path === "us:answer" || path === "us:like" || path === "us:report" || path === "us:doubt" || path === "us:learn") return null;
  if (path === "help:question") return { html: null, css: null };
  // Ask help on a wrong question, native (8 Dec 2026): a Level's book (Q5 asked already: its thread; Q6 to ask), the
  // sheet's start (two teachers, 3 left today), the ask (it opens a thread that is here).
  if (path === "family:book") {
    const bq = (q, got, hp) => ({ q, max: 2, got, teach: 0, typed: ["1"], ok: [[got === 2]], sol: null, back: false, photos: [], owe: [], ...(hp ? { hp } : {}) });
    return { unitId: a.unitId, n: a.n, max: 20, got: 17, required: false, qs: [bq(1, 2), bq(5, 1, { id: "fake_thread_1", st: "open" }), bq(6, 0, "can")] };
  }
  if (path === "help:start") return { teachers: [{ id: "fake_t1", n: "Nila" }, { id: "fake_t2", n: "Raj" }], left: 3 };
  if (path === "help:ask") return { id: "fake_thread_9" };
  if (path === "help:understood") return { closed: false };
  if (path === "help:mine") return THREADS;
  if (path === "help:feed") return HELP;
  if (path === "family:photos") return {};
  if (path === "family:photoUrl") return `http://10.0.2.2:${PORT}/upload`;
  return undefined;
}

// A Level, native (5 Dec 2026, part 1): Stage 4's Level 3 as the app plays it, two made-up questions with a blank each.
// The first family:level gives the app's own Level (START on the card); every later one the page's form (checked once
// at the end), so the run also goes through the page's Level and its reward (the map's START, a lesson's START).
let levelAsked = 0;
const WANT = { 21: "2", 22: "-6" };
function levelReads(kind, path, a) {
  if (kind === "query" && path === "family:level" && a.unitId === "fake_unit_4" && a.n === 3) {
    levelAsked++;
    const qs = [21, 22].map((q) => ({ q, max: 2, part: "", parts: [{ p: "", m: 2, boxes: [{ k: "num" }] }] }));
    return { unitId: "fake_unit_4", no: 4, ta: "திசைகொண்ட எண்கள்", n: 3, max: 4, qs, ...(levelAsked === 1 ? { each: true } : {}) };
  }
  if (kind === "query" && path === "family:questions" && a.unitId === "fake_unit_4" && a.n === 3)
    return {
      css: ".qq p{margin:0}",
      qs: [
        { q: 21, html: '<div class="qq"><p>(−3) + 5 = <span data-fill></span></p></div>' },
        { q: 22, html: '<div class="qq"><p>(−4) − 2 = <span data-fill></span></p></div>' },
      ],
    };
  if (kind === "mutation" && path === "family:checkOne" && a.unitId === "fake_unit_4") {
    const right = (a.a?.[0] ?? "") === WANT[a.q];
    return { q: a.q, a: a.a, ok: [[right]], got: right ? 2 : 0, phoneGot: right ? 2 : 0, max: 2 };
  }
  return undefined;
}

// A Stage's own reads (Learn as Home, 5 Dec 2026): its chests and classmates (family:road), its video and lesson stops.
let chestOpen = false;
function stageReads(path, a) {
  if (path === "family:road") {
    if (a.unitId === "fake_unit_3") return { mates: [], chests: [chestOpen ? { n: 3, s: "open", c: 5 } : { n: 3, s: "ready" }], rc: 5 };
    if (a.unitId === "fake_unit_4")
      return {
        mates: [
          { n: 3, c: 2, f: [{ id: "fake_s3", n: "Mira" }, { id: "fake_s2", n: "Arun" }] },
          { n: 5, c: 1, f: [{ id: "fake_s7", n: "Hari" }] },
        ],
        chests: [{ n: 3, s: "wait" }, { n: 6, s: "wait" }],
        rc: 5,
      };
    return { mates: [], chests: [], rc: 0 };
  }
  if (path === "familyVideos:stage") return a.unitId === "fake_unit_4" ? { at: [{ n: 5, v: [{ id: "fake_video_1", t: "கழித்தல்", sec: 125, w: 40, done: false }] }] } : { at: [] };
  if (path === "familyLessons:stage") return a.unitId === "fake_unit_4" ? { at: [{ id: "fake_lesson_1", n: 3, t: "மறை எண்களைக் கூட்டல்", steps: 6, done: false }], hide: [] } : { at: [], hide: [] };
  if (path === "coins:roadChest") {
    chestOpen = true;
    return { c: 5, n: a.n };
  }
  return undefined;
}

// Race, native (6 Dec 2026): the made-up ARISTORA's race (family:board) and who is online (online:beat). Grade 8 this week:
// Mira leads (last week's #1: 👑), Arun was first yesterday, he (Kumar) is 4th, Nimal new today, two not started; all
// time he leads Grade 8 (his XP ever = family:me's total); Omar of Grade 9 is the GOAT. Mira is studying, Arun and Omar
// are online.
function board() {
  const r = (id, n, g, xp, y, p, t, over = {}) => ({ id, n, g, xp, y, p, t, ...over });
  return {
    since: weekStart(Date.now()),
    you: "fake_s1",
    grade: 8,
    wc: 50,
    rows: [
      r("fake_s3", "Mira J", 8, 64, 40, 80, 820, { bd: true }),
      r("fake_s2", "Arun K", 8, 52, 52, 30, 640),
      r("fake_s4", "Sara P", 8, 40, 20, 10, 510),
      r("fake_s1", "Kumar S.", 8, 33, 33, 25, me().total),
      r("fake_s5", "Nimal R", 8, 21, 0, 0, 300),
      r("fake_s6", "Priya T", 8, 0, 0, 12, 90),
      r("fake_s8", "Tharun V", 8, 0, 0, 0, 0),
      r("fake_s9", "Omar F", 9, 70, 50, 40, 1900, { o: true }),
      r("fake_s7", "Hari M", 7, 15, 10, 20, 400),
    ],
    top: [],
    me: null,
    count: 7,
  };
}
// A classmate's profile, native (8 Dec 2026): family:mate for anyone in the race (his name and grade from it), one cheer a
// day (family:cheer: the count goes up, Cheered today), his study time (online:usage). Omar of Grade 9 is the GOAT.
const cheered = new Set();
function mateOf(id) {
  const row = board().rows.find((x) => x.id === id) ?? { id, n: "Mira J", g: 8, xp: 64, t: 820 };
  const today = Math.floor((Date.now() + 330 * 60_000) / 86_400_000);
  const stage = (no, ta, en, levels, done, got, max, over = {}) => ({ unitId: `fake_unit_${no}`, no, ta, en, other: false, now: false, levels, done, got, max, home: 1, cls: done - 1, given: T0 - 30 * 86_400_000, start: T0 - 28 * 86_400_000, end: null, right: 14, learned: 3, toLearn: 2, allDone: false, ...over });
  return {
    id,
    name: row.n,
    grade: row.g,
    pic: null,
    bday: !!row.bd,
    xp: row.xp,
    total: row.t,
    streak: { days: 5, today: true },
    best: 9,
    week: [true, true, false, true, false, false, false],
    levelsDone: 12,
    trophies: ["first", "streak3", "perfect", "world"],
    wins: { g: id === "fake_s3" ? 2 : 0, a: id === "fake_s9" ? 1 : 0 },
    cheers: { n: 2 + (cheered.has(id) ? 1 : 0), mine: cheered.has(id) },
    marks: true,
    dm: row.g === 8,
    ever: { place: id === "fake_s9" ? null : 2, of: 7, goat: id === "fake_s9" },
    seen: { on: false, lv: false, st: null, at: null, d: today - 1 },
    p: {
      today,
      since: today - 60,
      days: [today, today - 1, today - 3, today - 6, today - 8, today - 13, today - 20, today - 27].map((d, i) => ({ d, home: i % 2, cls: (i % 3) + (i === 0 ? 2 : 0), xp: 10 + i * 5, in: i % 3 === 0 })),
      months: [
        { m: new Date(Date.now()).toISOString().slice(0, 7), days: 6, min: 610, levels: 9, home: 3, xp: 180, right: 20, learned: 4, toLearn: 3 },
        { m: "2026-11", days: 9, min: 1020, levels: 14, home: 5, xp: 260, right: 31, learned: 6, toLearn: 1 },
      ],
      usual: [0, 3],
      last: new Date((today - 1) * 86_400_000).toISOString().slice(0, 10),
      stages: [stage(3, "எண்கள்", "Numbers", 6, 6, 44, 48, { allDone: true, end: T0 - 10 * 86_400_000 }), stage(4, "திசைகொண்ட எண்கள்", "Directed numbers", 8, 3, 30, 40, { now: true })],
    },
  };
}
function mateReads(kind, path, a) {
  if (kind === "query" && path === "family:mate") return mateOf(a.id);
  if (kind === "mutation" && path === "family:cheer") {
    cheered.add(a.id);
    return { n: 3, mine: true };
  }
  if (kind === "query" && path === "online:usage") {
    const today = Math.floor((Date.now() + 330 * 60_000) / 86_400_000);
    return { today, bars: Array.from({ length: 30 }, (_, i) => ({ d: today - 29 + i, ms: (i % 4) * 1_800_000, lv: (i % 4) * 900_000 })), seen: { on: false, lv: false, st: null, at: null, d: today - 1 }, own: false };
  }
  return undefined;
}

function raceReads(kind, path) {
  if (kind === "query" && path === "family:board") return board();
  if (kind === "mutation" && path === "online:beat") return { show: true, on: ["fake_s1", "fake_s2", "fake_s9"], study: { fake_s3: 4 } };
  return undefined;
}

function classes() {
  const now = Date.now();
  const monday = weekStart(now);
  const hours = [null, { from: 900, to: 1080 }, null, { from: 900, to: 1080 }, null, { from: 540, to: 720 }, null];
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday + i * DAY + SL).toISOString().slice(0, 10);
    const came = i === 1 && monday + i * DAY + 15 * 3_600_000 < now;
    return { day: d, inAt: came ? monday + i * DAY + 15 * 3_600_000 + 5 * 60_000 : null, outAt: came ? monday + i * DAY + 17 * 3_600_000 + 50 * 60_000 : null };
  });
  const recent = [
    { day: new Date(monday - 3 * DAY + SL).toISOString().slice(0, 10), inAt: monday - 3 * DAY, outAt: null, levels: 2, teachers: ["Nila"] },
    { day: new Date(monday - 5 * DAY + SL).toISOString().slice(0, 10), inAt: monday - 5 * DAY, outAt: null, levels: 1, teachers: ["Raj", "Nila"] },
  ];
  return { hours, usual: [1, 3], week, recent, inClass: null };
}

const fail = (msg) => ({ status: "error", errorMessage: `Uncaught Error: ${msg}`, errorData: undefined });

// A skill's lesson (4 Dec 2026): a made-up one (lesson.json, checked by tests/lessonCore.test.ts), its first line with
// a real mp3 (a quiet tone, 2.5 s: the phone decodes and plays it; the other lines play silent).
const LESSON = JSON.parse(readFileSync(join(here, "lesson.json"), "utf8"));
const CLIP = Buffer.from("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IamApAa46FcGC3w5hieAiIYCWCYmAGARhgZpglBhyIODjwBj8m+n//1///6P//MoxOcO2FnwAN/yRP/6//T31d1JW4CE8wyGPFnDT00yAKMApAUTA7gZgxWFU0ND4CnDBawLEwIgBMOGpNIWMqPMCBRQcex9//MoxOYPiFnsAN/0RB//////R/7FxrUMGKJkugCfARFMiqMFECow1AOTRrKFPegEUxKQBA4NkpiFqAgNOduEl0qljT+sOBgF//MoxOIMMFn0AN/wRDE68OqOQ1QlzUaSMDnBHDBlgu8x1+LfNbkEczB/wUIwMoCVPHKNYbDAylKAJXMW+hat97ehGu79HVf7//MoxOwQCFnoAOf0RGj/9uqrvu/q+yrG/RSdjhMXj/gbgBmrlRgJIFIYBMEMmACtGZgzpYXOYYGckDQRguCAERwVe2aj///+//MoxOYPIFnsAN/0ROrWcofdKgwtnO+eTTDQITzADAFgwLUGRMRKUmzNoQoswRwCqMBnASzwkNlMzCizCP7iW////u////////MoxOQK2Fn4ANeyRK6tMyRo5IDDOKYhzksIY8pmBHAHoKC6zHgBAU13sBXAwgQHAy4TMAXMzAgCBEj3gu/T/+j3fp6///////MoxPMS0FngAOf0RP/11cqWVPqmkYM4nUxJp6oacmmBAASpgfIMUYl8laGdshLBgoAFCYDyAhHs2Aqk8WxMNd6z//+n//////MoxOIMYFnwAN/6QP//V//Wysz0JWcYcBZx8LmhQ0ZqH5gMgGOYDGEzGCtO1xiGId8YCgCEmAJgPAM/KjgVHRzTYalRf//o//MoxOsOsFnwAN/yRP/o//TVzwjbsI9mKNB+b0bOZkTyIQH8wK4H4MRbZZjN2AyowSEDbMBoAYjz1Npw0UQEOgMafOf//T/+//MoxOsPCFnoAN/0RIXG5QvQh+II4zOoAK6YCYGAugBhgiADAYtiOlGjvAZhgwYBGYEkACAMmApBjwZatWyA8P/////////6//MoxOkPOFnwAN/yRP/+pataUvslqYG9HIShoS2aSmGBAgRBggwK2Youg2mf0BBpgrIEUYEEAcn6kDsUS2FsCf21//////////MoxOcOiFnsAOfyRP///9TG1OxZgpio8fkWG3EZrp0YDCBWGA8BCJg/7MuYyAGbmA/gcRgEwDKYuAomggXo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", "base64");
const LOOK = "e2e-look-key-0123456789abcdefghijklmnop";
function lessonPlay(look) {
  return {
    id: "fake_lesson_1",
    v: 1,
    unit: "G8-U01",
    sk: LESSON.sk,
    title: LESSON.title,
    script: LESSON,
    clips: { l01: { u: `http://10.0.2.2:${PORT}/clip/l01.mp3`, s: 2.48, w: [0, 0.3, 0.35, 0.65, 0.7, 1.0, 1.05, 1.35, 1.4, 1.7, 1.75, 2.05, 2.1, 2.4] } },
    n: 3,
    done: false,
    ...(look ? { look: true } : {}),
  };
}

function answer(kind, path, args) {
  // The Convex client sends [args]; the family app's own fetch sends args itself (Convex takes both).
  const a = (Array.isArray(args) ? args[0] : args) ?? {};
  if (kind === "mutation" && path === "family:signIn") {
    if (a.index === 1234 && String(a.code).trim() === "5678") {
      tokens.add(a.token);
      return { status: "success", value: { ok: true, name: "Kumar S." } };
    }
    return { status: "success", value: { ok: false, why: "wrong", minutes: 0 } };
  }
  // The owner's Preview: its key is the sign-in.
  if (kind === "query" && path === "familyLessons:look") return { status: "success", value: a.p === LOOK ? lessonPlay(true) : null };
  if (!tokens.has(a.token) && a.token !== "e2e-kept") return fail("You are signed out of ARISTORA on this phone.");
  if (kind === "query" && path === "familyLessons:lesson") return { status: "success", value: a.lessonId === "fake_lesson_1" ? lessonPlay(false) : null };
  if (kind === "mutation" && path === "familyLessons:seen") return { status: "success", value: { done: !!a.end } };
  if (kind === "query" && path === "family:me") return { status: "success", value: me() };
  if (kind === "query" && path === "family:classes") return { status: "success", value: classes() };
  if (kind === "mutation" && path === "family:hello") return { status: "success", value: true };
  const ow = owlCalls(kind, path, a);
  if (ow !== undefined) return { status: "success", value: ow };
  const lv = levelReads(kind, path, a);
  if (lv !== undefined) return { status: "success", value: lv };
  const st = stageReads(path, a);
  if (st !== undefined) return { status: "success", value: st };
  const mt = mateReads(kind, path, a);
  if (mt !== undefined) return { status: "success", value: mt };
  const rc = raceReads(kind, path);
  if (rc !== undefined) return { status: "success", value: rc };
  const h = hub(kind, path, a);
  if (h !== undefined) return h === null && path === "chat:room" ? fail("This chat isn't here.") : { status: "success", value: h };
  if (kind === "mutation" && path === "family:check") {
    const q = (n, got, max = 2) => ({ q: n, max, ok: [got === null ? null : Array.from({ length: max }, (_, i) => i < got)], got, phoneGot: got ?? 0 });
    const results = [q(1, 2), q(2, 2), q(3, 2), q(4, 0), q(5, 2), q(6, 1), q(7, 2), q(8, null)];
    const got = results.reduce((a, r) => a + (r.got ?? 0), 0);
    return {
      status: "success",
      value: { results, got, phoneMax: 14, max: 16, teacher: [8], xp: me().xp + got, streak: { days: 7, today: true }, trophies: [{ id: "first5" }], book: null, retry: [], bonus: 0 },
    };
  }
  return fail(`The fake server doesn't know ${path}.`);
}

const PAGE = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:18px sans-serif;margin:0;background:#f6f5fd}header{background:#6c5ce7;color:#fff;padding:calc(var(--safe-t,0px) + 12px) 16px 16px}
main{padding:16px}.f-tabs{position:fixed;bottom:0;left:0;right:0;display:flex;background:#fff}.f-tabs button{flex:1;padding:12px}</style></head>
<body><header><b id="who">…</b>
<div class="f-toprow"><button class="f-who" aria-label="Kumar S.: your profile" onclick="meOpen()">Me</button>
<button class="f-pill fire" onclick="meOpen()">6</button><span class="f-wallet"><button class="f-pill gem">XP</button>
<button class="f-pill coin" onclick="deep(1, 'Shop screen')">54</button></span>
<button class="f-fbb f-bellb" onclick="deep(1, 'Bell screen')">Bell</button>
<button class="f-fbb" aria-label="Feedback: tell ARISTORA" onclick="sheet('Feedback sheet')">Smile</button></div></header><main class="f-main"><h1 id="page">Family page</h1><p id="bar">…</p><p id="tab">…</p>
<button id="sub" onclick="history.pushState({f:1},'');document.getElementById('page').textContent='A Stage screen'">Open a Stage</button>
<div class="f-hero"><button class="f-btn gold f-cont" onclick="deep(2, 'Level screen')">Level 3</button></div>
<p><button class="f-node" aria-label="Stage 3: எண்கள்" onclick="stage(3, 'எண்கள்')">3</button>
<button class="f-node" aria-label="Stage 4: திசைகொண்ட எண்கள்" onclick="stage(4, 'திசைகொண்ட எண்கள்')">4</button></p><div id="stage"></div>
<p><button id="check" onclick="checkLevel()">Check a Level</button></p><p id="sound">…</p><div id="res"></div>
<p><button id="lessonbtn" onclick="lesson()">Open a lesson</button>
<button class="f-lv" aria-label="Level 3: START" onclick="deep(1, 'Level 3 from the lesson')">Level 3</button></p></main>
<nav class="f-tabs"><button aria-label="Home">Home</button><button aria-label="Learn">Learn</button><button aria-label="Us">Us</button>
<button aria-label="Race">Race</button><button aria-label="Thread">Thread</button></nav>
<script>
var list = JSON.parse(localStorage.getItem("aristora.family.accounts") || "[]");
var cur = localStorage.getItem("aristora.family.current");
var me = list.filter(function (a) { return a.id === cur; })[0];
document.getElementById("who").textContent = me ? "Signed in: " + me.name + (me.token ? " (key in)" : "") : "Nobody signed in";
var last = "";
function show(t) { last = t; document.getElementById("page").textContent = t + " page"; }
window.onpopstate = function () {
  var st = history.state || {};
  if (!st.f) document.getElementById("stage").innerHTML = "";
  document.querySelector("header").className = st.me ? "f-hero me" : "";
  show(last);
};
var first = JSON.parse(localStorage.getItem("aristora.family." + cur + ".tab") || '"Learn"');
show(first.charAt(0).toUpperCase() + first.slice(1).replace("Chat", "Thread"));
document.querySelectorAll(".f-tabs button").forEach(function (b) { b.onclick = function () { show(b.getAttribute("aria-label")); }; });
function deep(n, t) {
  for (var i = 0; i < n; i++) history.pushState({ f: i + 1 }, "");
  document.getElementById("page").textContent = t;
}
// A Stage screen (the real page's StageScreen, in the shapes the app finds: its title, a Level's START, a video stop,
// the gate's Redo, the certificate). The app opens it out of sight, then presses one of them.
function stage(no, ta) {
  history.pushState({ f: 1 }, "");
  document.getElementById("page").textContent = "Stage screen: Stage " + no;
  var live = no === 4 ? 3 : 0;
  document.getElementById("stage").innerHTML = '<div class="f-stage"><h1 class="f-title">' + ta + '</h1>' +
    (live ? '<button class="f-lv" aria-label="Level ' + live + ': START" onclick="level(' + live + ')">Level ' + live + '</button>' : '') +
    (no === 4 ? '<button class="f-vd" aria-label="Video before Level 5: கழித்தல் (2:05)" onclick="sheet(\\'Video sheet\\')">Video</button>' : '') +
    (no === 3 ? '<div class="f-stage-cert"><button class="f-btn gold" onclick="sheet(\\'Certificate sheet\\')">Certificate</button></div>' : '') + '</div>';
}
function level(n) {
  history.pushState({ f: 2 }, "");
  document.getElementById("page").textContent = "Level screen: Level " + n;
}
// The top row (the native pages press these): Me is a step on the history, feedback a sheet. Me's header is the real
// page's (.f-hero.me: the app's profile page waits for it, then hides its top row).
function meOpen() {
  history.pushState({ f: 0, me: 1 }, "");
  document.querySelector("header").className = "f-hero me";
  document.getElementById("page").textContent = "Me page";
}
function sheet(t) {
  history.pushState({ f: 0, sheet: 1 }, "");
  document.getElementById("page").textContent = t;
}
function checkLevel() {
  fetch("/api/mutation", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: "family:check", args: { token: me && me.token, unitId: "fake_unit_4", n: 3, typed: [] }, format: "json" }) })
    .then(function (r) { return r.json(); })
    .then(function () {
      var d = document.createElement("div");
      d.className = "f-result";
      d.textContent = "Page result: its own reveal";
      d.onclick = function () { d.className = "f-result done"; d.textContent = "Page result skipped"; };
      document.getElementById("res").appendChild(d);
    });
}
// A lesson's stop on the road (the real page draws it only inside the app): a tap asks the app to open it.
function lesson() {
  window.ReactNativeWebView.postMessage(JSON.stringify({ t: "lesson", id: "fake_lesson_1", unitId: "fake_unit_4", n: 3, label: "3", live: true }));
}
window.addEventListener("aristora-lessons", function () { document.getElementById("lessonbtn").textContent = "Lesson stops read again"; });
// The native Us page (and the parked hub) opens one of the page's screens (a line, a thread, a profile, a Level's book).
var SCREEN = { us: "Post screen", chat: "Thread screen", mate: "Profile screen", book: "Book screen" };
window.addEventListener("aristora-open", function (e) {
  var d = e.detail || {};
  deep(d.k === "book" ? 2 : 1, (SCREEN[d.k] || "Screen") + ": " + d.id + (d.n !== undefined ? " · " + d.n : ""));
});
setInterval(function () { document.getElementById("sound").textContent = "Page sound: " + (localStorage.getItem("aristora.family.sound") || "on"); }, 300);
setTimeout(function () {
  document.getElementById("bar").textContent = "Own bar: " + getComputedStyle(document.querySelector(".f-tabs")).display;
  document.getElementById("tab").textContent = "Top edge: " + getComputedStyle(document.documentElement).getPropertyValue("--safe-t");
}, 300);
</script></body></html>`;

createServer((req, res) => {
  if (req.method === "GET" && (req.url === "/f/" || req.url?.startsWith("/f/?"))) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(PAGE);
    return;
  }
  if (req.method === "GET" && req.url === "/clip/l01.mp3") {
    appendFileSync(join(out, "calls.log"), `${new Date().toISOString()} GET /clip/l01.mp3\n`);
    res.writeHead(200, { "Content-Type": "audio/mpeg", "Content-Length": CLIP.length });
    res.end(CLIP);
    return;
  }
  if (req.method === "GET" && req.url === "/owl/clip.wav") {
    appendFileSync(join(out, "calls.log"), `${new Date().toISOString()} GET /owl/clip.wav\n`);
    res.writeHead(200, { "Content-Type": "audio/wav", "Content-Length": OWL_CLIP.length });
    res.end(OWL_CLIP);
    return;
  }
  if (req.method === "GET") {
    res.writeHead(404);
    res.end();
    return;
  }
  if (req.method === "POST" && req.url === "/upload") {
    req.resume();
    req.on("end", () => {
      appendFileSync(join(out, "calls.log"), `${new Date().toISOString()} POST /upload\n`);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ storageId: `fake_file_${Date.now()}` }));
    });
    return;
  }
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const kind = req.url === "/api/query" ? "query" : req.url === "/api/mutation" ? "mutation" : null;
    let reply;
    let code = 200;
    try {
      const j = JSON.parse(body || "{}");
      reply = kind ? answer(kind, j.path, j.args) : { status: "error", errorMessage: `No ${req.url}` };
      if (reply.status === "error") code = 560;
      appendFileSync(join(out, "calls.log"), `${new Date().toISOString()} ${kind} ${j.path} → ${reply.status}\n`);
    } catch (e) {
      code = 400;
      reply = { status: "error", errorMessage: String(e) };
    }
    // A little delay, like a real server over mobile data.
    setTimeout(() => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(reply));
    }, 120);
  });
}).listen(PORT, "0.0.0.0", () => console.log(`fake Convex on :${PORT}`));
