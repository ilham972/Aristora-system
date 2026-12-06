// A skill's lesson, the chat's side of the Claude link (4 Dec 2026; the app's side: convex/lessonLink.ts; the format:
// convex/lib/lessonCore.ts; THE check: convex/lib/lessons.ts lessonProblem, the same function the app runs).
// Run with the link code in ARISTORA_LINK_FILE (never in the repo), like scripts/workbook.ts:
//   npx tsx scripts/lesson.ts check <lesson.json> [skills.json]   THE check, before anything leaves the chat (the unit's
//                                                                 skills from skills.json of `skills.ts pull`, or the app)
//   npx tsx scripts/lesson.ts ship <lesson.json> [--show|--hide] [--base N]
//                                                                 checked, then saved (all or nothing; a new one hidden;
//                                                                 --show = students see it now, silent until voiced;
//                                                                 --base = the app's version this draft was built on:
//                                                                 needed once he edited it in the app, 6 Dec 2026)
//   npx tsx scripts/lesson.ts need <G9-U01> <need.json>           the lines still to voice in the unit's lessons (their
//                                                                 hash, the words with tags): the voice job's input
//   npx tsx scripts/lesson.ts send <need.json> <voice dir> <align dir>
//                                                                 each voiced line (<voice dir>/<lesson id>__<line>.mp3 +
//                                                                 the aligner's .json), made small (mono, 48 kbit/s,
//                                                                 ffmpeg), its word times matched to its words, sent in
//                                                                 a few saves; then what is still missing
//   npx tsx scripts/lesson.ts lines <lesson.json>                 the numbered lines (English + Tamil), for the chat's
//                                                                 own reading: never sent to him (6 Dec 2026: he reads
//                                                                 and edits them in the app, T → the lesson → Edit)
//   npx tsx scripts/lesson.ts list <G9-U01> [dir]                 every lesson the app has for the unit: its skill,
//                                                                 version, Shown / Hidden, lines still to voice, opened /
//                                                                 finished, his edits in the app (and each saved script
//                                                                 into dir as <skill>.app.json + .app.meta.json)
// The voice is made in ilham972/aristora-videos (scripts/lesson_voice.py writes its jobs from need.json).

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseLine, type Script } from "../convex/lib/lessonCore";
import { CLIP_BYTES_MAX, CLIPS_A_SAVE, CLIPS_BYTES_A_SAVE, LESSON_VOICE, lessonCounts, lessonProblem } from "../convex/lib/lessons";
import { exchange } from "./claude-link";

type Skill = { id: string; k?: string | null };
type Need = { unit: string; voice: string; lessons: { id: string; sk: string; skill: string; v: number; lines: { id: string; h: string; voiced: string; spoken: string; words: number }[] }[] };

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

/** The unit's skills: from a pulled skills.json, else from the app. */
async function skillsOf(unit: string, file?: string): Promise<Skill[]> {
  if (file) {
    const j = readJson<{ skills?: Skill[] } | Skill[]>(file);
    // skills.ts pull writes short ids ("S1"): the app's are the unit's ("G9-U01-S1").
    return (Array.isArray(j) ? j : (j.skills ?? [])).map((s) => ({ ...s, id: s.id.startsWith(unit) ? s.id : `${unit}-${s.id}` }));
  }
  const got = await exchange([{ name: "lessons", fn: "ask", req: { op: "lessons", unit } }]);
  if (!got.lessons?.ok) throw new Error(got.lessons?.error ?? "The app didn't answer.");
  return got.lessons.skills as Skill[];
}

/** THE check, in plain words; and the numbers. */
export async function check(file: string, skillsFile?: string): Promise<Script> {
  const s = readJson<Script>(file);
  const bad = lessonProblem(s, s.unit, await skillsOf(s.unit, skillsFile));
  if (bad) throw new Error(`${file}: ${bad}`);
  const c = lessonCounts(s);
  const chars = s.lines.reduce((n, l) => n + parseLine(l.ta).voiced.length, 0);
  console.log(`OK ${s.unit} ${s.skill ?? s.sk}: ${c.steps} steps, ${c.checks} checks, ${c.lines} lines, ${c.words} words said (${chars} characters to voice)`);
  return s;
}

/**
 * Checked, then saved; `live` (--show / --hide) sets Shown or Hidden, else it stays as it was (a new one: Hidden). `base`
 * (--base N) = the app's version this draft was built on: the app refuses to save over his edit without it.
 */
async function ship(file: string, live?: boolean, base?: number) {
  const s = await check(file);
  const got = await exchange([{ name: "lesson", fn: "tell", req: { op: "lesson", unit: s.unit, script: s, ...(live === undefined ? {} : { live }), ...(base === undefined ? {} : { base }) } }]);
  const r = got.lesson;
  if (!r?.ok) throw new Error(`Not saved: ${r?.error ?? "no answer"}`);
  const x = r.saved;
  console.log(`Saved ${x.skill} lesson v${x.v} (${x.live ? "Shown" : "Hidden"}): ${x.steps} steps, ${x.lines} lines${x.need.length ? `; to voice: ${x.need.join(", ")}` : "; every line voiced"}`);
}

async function need(unit: string, out: string) {
  const got = await exchange([{ name: "lessons", fn: "ask", req: { op: "lessons", unit } }]);
  const r = got.lessons;
  if (!r?.ok) throw new Error(r?.error ?? "The app didn't answer.");
  const n: Need = {
    unit,
    voice: r.voice,
    lessons: (r.lessons as { id: string; sk: string; skill: string; v: number; need: Need["lessons"][number]["lines"] }[]).filter((l) => l.need.length).map((l) => ({ id: l.id, sk: l.sk, skill: l.skill, v: l.v, lines: l.need })),
  };
  writeFileSync(out, JSON.stringify(n, null, 1));
  const lines = n.lessons.reduce((a, l) => a + l.lines.length, 0);
  const chars = n.lessons.reduce((a, l) => a + l.lines.reduce((b, x) => b + x.voiced.length, 0), 0);
  console.log(`${out}: ${lines} lines to voice in ${n.lessons.length} lessons (${chars} characters, voice ${n.voice})`);
}

/** Every lesson the app has for a unit, as a line each (the truth a chat starts from: 5 Dec 2026). */
async function list(unit: string, dir?: string) {
  const got = await exchange([{ name: "lessons", fn: "ask", req: { op: "lessons", unit } }]);
  const r = got.lessons;
  if (!r?.ok) throw new Error(r?.error ?? "The app didn't answer.");
  type Edited = { v: number; by: string; at: number; lines: string[] } | null;
  const ls = r.lessons as { skill: string; v: number; live: boolean; seen: number; ended: number; script: { lines: unknown[] }; need: unknown[]; edited?: Edited }[];
  if (!ls.length) console.log(`${unit}: no lessons in the app yet.`);
  for (const l of ls) {
    console.log(`${l.skill} v${l.v} · ${l.live ? "Shown" : "Hidden"} · ${l.need.length ? `${l.need.length} of ${l.script.lines.length} lines to voice` : "every line voiced"} · opened ${l.seen}, finished ${l.ended}`);
    if (l.edited) console.log(`   ✎ HE EDITED IT in the app (v${l.edited.v}, ${new Date(l.edited.at).toISOString().slice(0, 16)}): lines ${l.edited.lines.join(", ")}. Adopt them before building on it; ship with --base ${l.v}.`);
    if (dir) {
      writeFileSync(`${dir}/${l.skill}.app.json`, `${JSON.stringify(l.script, null, 1)}\n`);
      writeFileSync(`${dir}/${l.skill}.app.meta.json`, `${JSON.stringify({ v: l.v, live: l.live, edited: l.edited ?? null }, null, 1)}\n`);
    }
  }
}

/** The aligner's word times for every spoken word (a word it skipped gets the time between its neighbours). */
export function timesFor(words: string[], aligned: { text: string; start: number; end: number }[], sec: number): number[] {
  const got: ({ s: number; e: number } | null)[] = [];
  let j = 0;
  for (const w of words) {
    if (j < aligned.length && aligned[j].text === w) {
      got.push({ s: aligned[j].start, e: aligned[j].end });
      j++;
    } else got.push(null);
  }
  const out: number[] = [];
  for (let i = 0; i < words.length; i++) {
    let x = got[i];
    if (!x) {
      const before = got.slice(0, i).reverse().find(Boolean);
      const after = got.slice(i + 1).find(Boolean);
      const s = before ? before.e : 0;
      const e = after ? after.s : sec;
      x = { s, e: Math.max(s, e) };
    }
    out.push(Math.min(sec, Math.max(0, x.s)), Math.min(sec, Math.max(0, x.e)));
  }
  // In order, always (an aligner can overlap two words by a frame).
  for (let i = 1; i < out.length; i++) if (out[i] < out[i - 1]) out[i] = out[i - 1];
  return out;
}

/** An mp3 made small for phones on mobile data: mono, 24 kHz, 48 kbit/s; and its length. */
function small(path: string): { b: Buffer; sec: number } {
  const tmp = `${path}.small.mp3`;
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", path, "-ac", "1", "-ar", "24000", "-b:a", "48k", tmp]);
  const sec = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", tmp]).toString().trim());
  return { b: readFileSync(tmp), sec };
}

async function send(needFile: string, voiceDir: string, alignDir: string) {
  const n = readJson<Need>(needFile);
  if (n.voice !== LESSON_VOICE) throw new Error(`need.json is for voice ${n.voice}, the app's is ${LESSON_VOICE}.`);
  for (const l of n.lessons) {
    const clips: { line: string; h: string; b64: string; sec: number; w: number[] }[] = [];
    for (const x of l.lines) {
      // aristora-videos names a run's clips "<lesson id>__<line>" (two lessons share line ids); a folder of one lesson's
      // clips may name them by the line alone.
      const pick = (dir: string, ext: string) => [join(dir, `${l.id}__${x.id}.${ext}`), join(dir, `${x.id}.${ext}`)].find((f) => existsSync(f)) ?? join(dir, `${x.id}.${ext}`);
      const mp3 = pick(voiceDir, "mp3");
      const al = pick(alignDir, "json");
      if (!existsSync(mp3) || !existsSync(al)) {
        console.log(`  ${l.skill} ${x.id}: no ${existsSync(mp3) ? "word times" : "voice"} yet`);
        continue;
      }
      const a = readJson<{ text: string; words: { text: string; start: number; end: number }[] }>(al);
      if (a.text.split(/\s+/).join(" ") !== x.spoken) {
        console.log(`  ${l.skill} ${x.id}: the aligner read other words ("${a.text.slice(0, 40)}…"): this line changed since; voice it again`);
        continue;
      }
      const { b, sec } = small(mp3);
      if (b.length > CLIP_BYTES_MAX) throw new Error(`${x.id}: ${Math.round(b.length / 1000)} KB even made small: split the line.`);
      const words = x.spoken.split(" ");
      const matched = a.words.length;
      if (matched < words.length * 0.6) console.log(`  ${l.skill} ${x.id}: only ${matched} of ${words.length} words aligned: its words light evenly between those`);
      clips.push({ line: x.id, h: x.h, b64: b.toString("base64"), sec, w: timesFor(words, a.words, sec) });
    }
    // A few saves: at most CLIPS_A_SAVE clips and ~1 MB each.
    let batch: typeof clips = [];
    let bytes = 0;
    const flush = async () => {
      if (!batch.length) return;
      const got = await exchange([{ name: "voice", fn: "tell", req: { op: "voice", lessonId: l.id, clips: batch } }]);
      if (!got.voice?.ok) throw new Error(`${l.skill}: not saved: ${got.voice?.error ?? "no answer"}`);
      console.log(`  ${l.skill}: ${got.voice.queued} clips saved (${Math.round(got.voice.bytes / 1000)} KB)`);
      batch = [];
      bytes = 0;
    };
    for (const c of clips) {
      const size = (c.b64.length * 3) / 4;
      if (batch.length >= CLIPS_A_SAVE || bytes + size > CLIPS_BYTES_A_SAVE * 0.95) await flush();
      batch.push(c);
      bytes += size;
    }
    await flush();
  }
  // What is still missing, from the app itself (the clips are stored a moment after the save).
  await new Promise((r) => setTimeout(r, 4000));
  await need(n.unit, needFile.replace(/\.json$/, ".left.json"));
}

/** The numbered lines as he reads them: what the screen shows, what the voice says, his English. */
function lines(file: string) {
  const s = readJson<Script>(file);
  const say = new Map<string, number[]>();
  s.steps.forEach((st, k) => {
    for (const id of [st.say, st.right, st.wrong, st.show, ...(st.miss ?? []).map((m) => m.say)]) if (id) say.set(id, [...(say.get(id) ?? []), k + 1]);
  });
  for (const l of s.lines) {
    const p = parseLine(l.ta);
    console.log(`${l.id} (step ${say.get(l.id)?.join(", ")}) ${l.en ?? ""}\n   ${p.pieces.map((x) => x.t).join(" ")}\n   🔊 ${p.voiced}`);
  }
}

async function main() {
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === "check" && a[0]) await check(a[0], a[1]);
  else if (cmd === "ship" && a[0]) {
    const b = a.indexOf("--base");
    const base = b >= 0 ? Number(a[b + 1]) : undefined;
    if (base !== undefined && !(Number.isInteger(base) && base > 0)) throw new Error("--base takes the app's version: --base 3");
    await ship(a[0], a.includes("--show") ? true : a.includes("--hide") ? false : undefined, base);
  }
  else if (cmd === "need" && a[0] && a[1]) await need(a[0], a[1]);
  else if (cmd === "list" && a[0]) await list(a[0], a[1]);
  else if (cmd === "send" && a.length === 3) await send(a[0], a[1], a[2]);
  else if (cmd === "lines" && a[0]) lines(a[0]);
  else {
    console.log("check <lesson.json> [skills.json] | ship <lesson.json> [--show|--hide] [--base N] | need <G9-U01> <need.json> | send <need.json> <voice dir> <align dir> | lines <lesson.json> | list <G9-U01> [dir]");
    process.exit(2);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  main().catch((e: unknown) => {
    console.error(String((e as Error)?.message ?? e));
    process.exit(1);
  });
