// The owl that talks (7 Dec 2026; the rules and his words: lib/owl.ts; the voice: lib/owlVoice.ts). The student's
// side is the Android app's own screen (mobile/src/owlTalk/: his rule, a new feature is native; the web family app is
// unchanged); the owner's is Settings → Owl in the class app.
//   hello   -> he opened the owl: today's greeting (code, no model; once a day, its voice once), his goal, the quick
//              replies (the plan, the goal, his wrong questions). Marks the owl's lines seen (the dot on Learn).
//   talk    -> the chat (the newest OWL_SHOWN lines, each with its voice's link), a reply on its way, replies left.
//   say     -> his words (or a question he tapped): the owl's reply is made by `think` (Claude Haiku 5.5), then
//              its voice by `speak` (Gemini). The day's limits are the owner's (his and the centre's).
//   seen    -> he closed the screen: the dot goes until the next reply.
//   cfg / setCfg / voiceTest -> the owner's settings, today's numbers, a voice to hear before students do.
// The family phone only (familyViewer / familyActor) and the owner (viewer / actor "owner"); the answer keys stay here.

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalAction, internalQuery, query, type ActionCtx, type MutationCtx, type QueryCtx } from "./_generated/server";
import { questionText, keyText } from "./lib/ai";
import { actor, familyActor, familyViewer, ONLINE_OK, viewer } from "./lib/auth";
import { asMaster, bookFor, keyRow } from "./lib/backend";
import { levelOfQ } from "./lib/book";
import { walletOf } from "./lib/coins";
import { slDay, slDayStart } from "./lib/day";
import { bestStreak, levelDays, masterRows, streakOf, usualDays, weekXp, worldsOf, xpRows, type World } from "./lib/family";
import { internalMutation, mutation } from "./lib/fn";
import {
  allowGo,
  checkGo,
  chipsOf,
  addStyle,
  cleanCfg,
  diaryOf,
  exampleOf,
  FLAME_MILESTONES,
  helloOf,
  hasTamil,
  leaks,
  MEM_KEEP_DAYS,
  MEM_SHOWN,
  memAfter,
  memAsked,
  nextOf,
  NO_ANSWER,
  OWL_BUSY_MS,
  OWL_CFG,
  OWL_CFG_DEFAULT,
  OWL_CHAT_SENT,
  OWL_DAY,
  OWL_FAIL,
  OWL_HINTS_MAX,
  OWL_KEEP_MS,
  OWL_LIMIT,
  OWL_MODEL_DEFAULT,
  OWL_REFUSED,
  OWL_SHOWN,
  OWL_TEXT_MAX,
  owlBody,
  STYLE_MAX,
  owlSystem,
  questionWords,
  readReply,
  saidIn,
  scriptOf,
  seesOwl,
  turnsOf,
  weekKey,
  WIN_DAYS,
  winOf,
  winRank,
  type ChatTurn,
  type Chip,
  type Hello,
  type OwlCfg,
  type OwlMood,
  type OwlQ,
  type OwlReply,
  type OwlStage,
  type OwlState,
  type OwlWin,
} from "./lib/owl";
import {
  audioIn,
  bytesOfB64,
  clipOf,
  geminiBody,
  isDesigned,
  legacyBody,
  spoken,
  styleOf,
  usesInteractions,
  VOICE_MODEL_DEFAULT,
  VOICE_NAME_DEFAULT,
  voiceFail,
  voiceKey,
  voiceWays,
} from "./lib/owlVoice";
import { metaRow, owlCfg, owlRow } from "./lib/owlDb";
import { shieldDays } from "./lib/quests";
import { sha256Hex } from "./lib/sha256";
import { usNow } from "./lib/usXp";

const token = v.optional(v.string());
const env = (name: string): string | undefined => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name];

const TA_DAYS = ["திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி", "ஞாயிறு"];
const DAY = 86_400_000;

// ---- Settings and today's numbers ----

/** The centre's day (meta `owl.day`): replies, voices made, the last problems, the last voice made (`vok`, any day). */
type DayNumbers = { day: string; n: number; v: number; err?: string; errAt?: number; verr?: string; verrAt?: number; vok?: number };

async function dayNumbers(ctx: QueryCtx, now: number): Promise<DayNumbers> {
  const v = (await metaRow(ctx, OWL_DAY))?.value as DayNumbers | undefined;
  const day = slDay(now);
  return v && v.day === day
    ? v
    : { ...(v?.err ? { err: v.err, errAt: v.errAt } : {}), ...(v?.verr ? { verr: v.verr, verrAt: v.verrAt } : {}), ...(v?.vok ? { vok: v.vok } : {}), day, n: 0, v: 0 };
}
async function putMeta(ctx: MutationCtx, key: string, value: unknown) {
  const row = await metaRow(ctx, key);
  if (row) await ctx.db.patch(row._id, { value });
  else await ctx.db.insert("meta", { key, value });
}
async function bump(ctx: MutationCtx, now: number, f: (d: DayNumbers) => DayNumbers) {
  await putMeta(ctx, OWL_DAY, f(await dayNumbers(ctx, now)));
}

const stateRow = owlRow;
/** His row for today (the counts start again each Sri Lanka day). */
async function todayRow(ctx: MutationCtx, s: Id<"students">, now: number): Promise<Doc<"owlState">> {
  const day = slDay(now);
  const row = await stateRow(ctx, s);
  if (!row) {
    const id = await ctx.db.insert("owlState", { s, day, n: 0, vn: 0 });
    return (await ctx.db.get(id))!;
  }
  if (row.day !== day) {
    await ctx.db.patch(row._id, { day, n: 0, vn: 0 });
    return { ...row, day, n: 0, vn: 0 };
  }
  return row;
}

/** He may talk to the owl (the owner's switch), else the reason in Tamil. */
async function mayTalk(ctx: QueryCtx, s: Doc<"students">): Promise<OwlCfg> {
  const cfg = await owlCfg(ctx);
  if (!seesOwl(cfg, s)) throw new Error("Aristoo இப்போது இல்லை.");
  return cfg;
}

// ---- What the owl knows about him ----

type Built = { st: OwlState; levels: Map<string, { n: number; label: string; open: boolean }[]>; byNo: Map<number, World> };

const levelLabel = (l: World["levels"][number]) => String(l.nm ?? l.d ?? l.n);
const DONE = new Set(["done", "check", "class", "pre"]);

/** His state as the model and the greeting read it (the same facts as his Learn page: lib/family.ts). */
async function buildState(ctx: QueryCtx, s: Doc<"students">, row: Doc<"owlState"> | null, cfg: OwlCfg, now: number): Promise<Built> {
  const rows = await xpRows(ctx, s._id);
  const wallet = await walletOf(ctx, s._id);
  const kept = shieldDays(rows, wallet, now);
  const streak = streakOf(rows, now, kept);
  const worlds = (await worldsOf(ctx, s)).filter((w) => w.open && w.book && !w.pay && !w.pp);
  const byNo = new Map<number, World>();
  const levels = new Map<string, { n: number; label: string; open: boolean }[]>();
  const stages: OwlStage[] = [];
  for (const w of worlds) {
    if (byNo.has(w.no)) continue;
    byNo.set(w.no, w);
    const play = w.levels.find((l) => l.s === "play");
    levels.set(
      w.unitId,
      w.levels.map((l) => ({ n: l.n, label: levelLabel(l), open: l.s === "play" })),
    );
    stages.push({ no: w.no, ta: w.ta, done: w.levels.filter((l) => DONE.has(l.s)).length, levels: w.levels.length, now: w.now, play: play ? play.n : null, unitId: w.unitId });
  }
  const given = new Map<string, number>(worlds.filter((w) => w.given).map((w) => [w.unitId as string, w.given!]));
  const nx = nextOf({ stages }, given);
  const nw = nx ? byNo.get(nx.no) : undefined;
  const nl = nw?.levels.find((l) => l.n === nx!.play);
  // His last Levels and the questions he lost marks on (his open Stages only), newest first.
  const last: OwlState["last"] = [];
  const wrong: OwlState["wrong"] = [];
  // His real wins of the last few days (10 Dec 2026: Aristoo's greeting celebrates them): full marks, a Stage finished.
  const wins: OwlWin[] = [];
  const since = now - WIN_DAYS * DAY;
  const hints = row?.h ?? {};
  for (const r of await masterRows(ctx, s._id)) {
    const w = worlds.find((x) => x.unitId === r.unitId);
    if (!w || !r.m) continue;
    let end = 0;
    for (const [n, lv] of Object.entries(r.m.lv)) {
      if (!lv.fixed || lv.pre) continue;
      const wl = w.levels.find((x) => x.n === Number(n));
      const at = lv.done ?? lv.fixed;
      end = Math.max(end, at);
      last.push({ no: w.no, n: Number(n), got: lv.got ?? 0, max: wl?.max ?? 0, at, home: !!lv.home });
      if (wl && wl.max > 0 && (lv.got ?? 0) >= wl.max && at >= since) wins.push({ k: "full", no: w.no, ta: w.ta, n: levelLabel(wl), at });
    }
    if (w.levels.length && w.levels.every((l) => DONE.has(l.s)) && end >= since) wins.push({ k: "stage", no: w.no, ta: w.ta, at: end });
    const book = await bookFor(ctx, r.unitId, "master");
    const data = book && book.data.kind === "master" ? asMaster(book) : null;
    for (const [qs, x] of Object.entries(r.m.q)) {
      const q = Number(qs);
      if (!x.lost || (x.max !== undefined && x.rg !== undefined && x.rg >= x.max)) continue;
      const l = data ? levelOfQ(data, q) : undefined;
      wrong.push({ unitId: r.unitId, no: w.no, n: l?.n ?? 0, q, lost: Math.max(0, (x.max ?? 0) - (x.got ?? 0)), max: x.max ?? 0, hints: hints[`${r.unitId}:${q}`] ?? 0, explained: !!x.x });
    }
  }
  last.sort((a, b) => b.at - a.at);
  // The flame reaching a milestone (3, 7, 14 … days) with his newest Level.
  if (FLAME_MILESTONES.includes(streak.days) && last[0] && last[0].at >= since) wins.push({ k: "flame", days: streak.days, at: last[0].at });
  wins.sort(winRank);
  // The time a question was corrected isn't kept on its row: the newest Levels' questions first.
  const lastAt = new Map(last.map((l) => [`${l.no}:${l.n}`, l.at]));
  wrong.sort((a, b) => (lastAt.get(`${b.no}:${b.n}`) ?? 0) - (lastAt.get(`${a.no}:${a.n}`) ?? 0) || b.q - a.q);
  const visits = await ctx.db
    .query("attendance")
    .withIndex("by_student", (q) => q.eq("studentId", s._id).gte("inAt", now - 35 * 86_400_000))
    .collect();
  const us = await usNow(ctx, s._id, now);
  const goal = row?.goal && row.goal.wk === weekKey(now) ? row.goal.xp : null;
  const st: OwlState = {
    name: s.name,
    grade: s.grade ?? null,
    sex: s.sex ?? null,
    today: row && row.day === slDay(now) ? row.n : 0,
    flame: { days: streak.days, today: streak.today, best: bestStreak(new Set([...levelDays(rows), ...kept])) },
    xp: weekXp(rows, now) + us.xp,
    goal,
    next: nx && nl ? { no: nx.no, ta: nx.ta, n: nl.n, label: levelLabel(nl), unitId: nx.unitId } : null,
    stages: stages.slice(0, 30),
    last: last.slice(0, 5),
    wrong: wrong.slice(0, 8),
    cls: { usual: usualDays(visits.map((x) => x.day), now).map((d) => TA_DAYS[d]), next: null, now: !!s.present },
    left: Math.max(0, cfg.day - (row && row.day === slDay(now) ? row.n : 0)),
    mem: (row?.mem ?? [])
      .filter((m) => now - m.at < MEM_KEEP_DAYS * DAY)
      .slice(0, MEM_SHOWN)
      .map((m) => ({ t: m.t, at: m.at })),
    wins: wins.slice(0, 4),
    diary: diaryOf(now),
  };
  return { st, levels, byNo };
}

// ---- The phone's side ----

export type OwlLine = {
  id: Id<"owlTalk">;
  by: "me" | "owl";
  ta: string;
  m?: OwlMood;
  sh?: string;
  go?: { u: Id<"units">; no: number; n: number; l: string }[];
  ask?: { u: Id<"units">; no: number; q: number; n: number };
  /** Its voice: a link to the clip (16 kHz IMA ADPCM WAV) and its seconds; vx = none will come. */
  vu?: string;
  vs?: number;
  vx?: true;
  k?: string;
  at: number;
};
export type OwlTalk = { on: boolean; voice: boolean; lines: OwlLine[]; busy: boolean; left: number };
export type OwlHello = { on: boolean; goal: { xp: number; got: number } | null; chips: Chip[]; xp: number; flame: number };

async function lineOut(ctx: QueryCtx, x: Doc<"owlTalk">): Promise<OwlLine> {
  const vu = x.v ? await ctx.storage.getUrl(x.v) : null;
  return {
    id: x._id,
    by: x.by,
    ta: x.ta,
    ...(x.m ? { m: x.m as OwlMood } : {}),
    ...(x.sh ? { sh: x.sh } : {}),
    ...(x.go?.length ? { go: x.go.map((g) => ({ u: g.u, no: g.no, n: g.n, l: g.l })) } : {}),
    ...(x.aq ? { ask: x.aq } : {}),
    ...(vu ? { vu, vs: x.vs ?? 0 } : {}),
    ...(x.vx ? { vx: true as const } : {}),
    ...(x.k ? { k: x.k } : {}),
    at: x.at,
  };
}

/** The chat: the newest lines (oldest first), a reply on its way, replies left today. */
export const talk = query({
  args: { token },
  handler: async (ctx, args): Promise<OwlTalk> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    const cfg = await owlCfg(ctx);
    if (!seesOwl(cfg, s)) return { on: false, voice: false, lines: [], busy: false, left: 0 };
    const now = Date.now();
    const rows = (
      await ctx.db
        .query("owlTalk")
        .withIndex("by_s", (q) => q.eq("s", s._id))
        .order("desc")
        .take(OWL_SHOWN)
    ).reverse();
    const row = await stateRow(ctx, s._id);
    const lines: OwlLine[] = [];
    for (const x of rows) lines.push(await lineOut(ctx, x));
    return {
      on: true,
      voice: cfg.voice,
      lines,
      busy: !!row?.busy && now - row.busy < OWL_BUSY_MS,
      left: Math.max(0, cfg.day - (row && row.day === slDay(now) ? row.n : 0)),
    };
  },
});

/** He opened the owl: today's greeting once (its voice too), his goal, the quick replies; the owl's lines seen. */
export const hello = mutation({
  args: { token },
  handler: async (ctx, args): Promise<OwlHello> => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    const cfg = await owlCfg(ctx);
    if (!seesOwl(cfg, s)) return { on: false, goal: null, chips: [], xp: 0, flame: 0 };
    const now = Date.now();
    const row = await todayRow(ctx, s._id, now);
    const { st } = await buildState(ctx, s, row, cfg, now);
    const patch: Partial<Doc<"owlState">> = { seen: now, last: now };
    // Today's greeting once (his win, the week's goal, a question about what he told it, …); later the same day, only a
    // new win of his gets its own line (10 Dec 2026).
    let h: Hello | null;
    let k = "hello";
    if (row.hi !== slDay(now)) {
      const first = !(await ctx.db
        .query("owlTalk")
        .withIndex("by_s", (q) => q.eq("s", s._id))
        .first());
      h = helloOf(st, { now, first, mem: row.mem ?? [], won: row.won, gw: row.gw ?? null });
      patch.hi = slDay(now);
    } else {
      h = winOf(st, { now, won: row.won, gw: row.gw ?? null });
      k = "win";
    }
    if (h) {
      const fresh = await buildGo(ctx, s, h.go);
      const id = await ctx.db.insert("owlTalk", { s: s._id, by: "owl", ta: h.say, m: h.mood, ...(fresh.length ? { go: fresh } : {}), k, at: now });
      if (h.won) patch.won = Math.max(row.won ?? 0, h.won);
      if (h.goal) patch.gw = weekKey(now);
      if (h.asked !== undefined) patch.mem = memAsked(row.mem ?? [], h.asked, now);
      await ctx.db.patch(row._id, patch);
      await voiceFor(ctx, id, row, cfg, now);
    } else await ctx.db.patch(row._id, patch);
    return { on: true, goal: st.goal ? { xp: st.goal, got: st.xp } : null, chips: chipsOf(st), xp: st.xp, flame: st.flame.days };
  },
});

/**
 * He closed the owl's screen: every line so far is seen (no dot on Learn for a reply he already read). A reply that
 * comes after this brings the dot back. False = no owl for him.
 */
export const seen = mutation({
  args: { token },
  handler: async (ctx, args): Promise<boolean> => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    if (!seesOwl(await owlCfg(ctx), s)) return false;
    const row = await stateRow(ctx, s._id);
    if (row) await ctx.db.patch(row._id, { seen: Date.now() });
    return true;
  },
});

/** Buttons checked against his map now (the greeting's: always a Level he can play, or the Stage's map). */
async function buildGo(ctx: QueryCtx, s: Doc<"students">, go: { no: number; n: number }[]) {
  if (!go.length) return [];
  const worlds = (await worldsOf(ctx, s)).filter((w) => w.open && w.book && !w.pay && !w.pp);
  const stages = worlds.map((w) => ({ no: w.no, unitId: w.unitId as string }));
  const levels = new Map(worlds.map((w) => [w.unitId as string, w.levels.map((l) => ({ n: l.n, label: levelLabel(l), open: l.s === "play" }))]));
  return checkGo(go, { stages }, levels).map((g) => ({ u: g.unitId as Id<"units">, no: g.no, n: g.n, l: g.label }));
}

/** His words to the owl (or a question he tapped): its reply comes from `think`. */
export const say = mutation({
  args: { token, text: v.string(), ref: v.optional(v.object({ u: v.id("units"), q: v.number() })) },
  handler: async (ctx, args): Promise<{ ok: true } | { ok: false; why: string }> => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    const cfg = await mayTalk(ctx, s);
    const text = args.text.replace(/\s+/g, " ").trim().slice(0, OWL_TEXT_MAX);
    if (!text) return { ok: false, why: "எதையாவது எழுது 😊" };
    const now = Date.now();
    const row = await todayRow(ctx, s._id, now);
    if (row.busy && now - row.busy < OWL_BUSY_MS) return { ok: false, why: "Aristoo இன்னும் யோசிக்குது… ஒரு நிமிஷம்." };
    const day = await dayNumbers(ctx, now);
    const me = await ctx.db.insert("owlTalk", { s: s._id, by: "me", ta: text, ...(args.ref ? { ref: args.ref } : {}), at: now });
    await ctx.db.patch(row._id, { last: now, seen: now });
    if (row.n >= cfg.day || day.n >= cfg.all) {
      // Over his day's (or the centre's): the owl says so in code, no model call.
      await ctx.db.insert("owlTalk", { s: s._id, by: "owl", ...saidIn(OWL_LIMIT, scriptOf(text)), m: "cool", k: "limit", vx: true, at: now + 1 });
      return { ok: true };
    }
    await ctx.db.patch(row._id, { busy: now, n: row.n + 1 });
    await bump(ctx, now, (d) => ({ ...d, n: d.n + 1 }));
    await ctx.scheduler.runAfter(0, internal.owl.think, { s: s._id, me });
    return { ok: true };
  },
});

// ---- The reply (Claude) ----

type Job = {
  cfg: OwlCfg;
  st: OwlState;
  levels: [string, { n: number; label: string; open: boolean }[]][];
  chat: { by: "me" | "owl"; ta: string }[];
  /** The question he tapped (its printed words and key: the model's only). */
  qx: (OwlQ & { u: Id<"units"> }) | null;
};

async function questionOf(ctx: QueryCtx, w: World, q: number, hints: number): Promise<Job["qx"]> {
  const qq = await ctx.db
    .query("questions")
    .withIndex("by_book", (x) => x.eq("unitId", w.unitId).eq("stage", "master").eq("q", q))
    .first();
  const k = (await keyRow(ctx, w.unitId, "master"))?.answers.find((a) => a.q === q) ?? null;
  const book = await bookFor(ctx, w.unitId, "master");
  const l = book && book.data.kind === "master" ? levelOfQ(asMaster(book), q) : undefined;
  if (!qq && !k) return null;
  return { no: w.no, n: l?.n ?? 0, q, u: w.unitId, text: qq ? questionText(qq.html) : "(The printed question isn't in the app: ask him to read it to you.)", key: keyText(k), hints };
}

export const job = internalQuery({
  args: { s: v.id("students"), me: v.id("owlTalk") },
  handler: async (ctx, args): Promise<Job | null> => {
    const s = await ctx.db.get(args.s);
    const me = await ctx.db.get(args.me);
    if (!s || !me) return null;
    const cfg = await owlCfg(ctx);
    const row = await stateRow(ctx, s._id);
    const now = Date.now();
    const { st, levels, byNo } = await buildState(ctx, s, row, cfg, now);
    const chat = (
      await ctx.db
        .query("owlTalk")
        .withIndex("by_s", (q) => q.eq("s", s._id).lte("at", me.at))
        .order("desc")
        .take(OWL_CHAT_SENT)
    )
      .reverse()
      .map((x) => ({ by: x.by, ta: x.ta }));
    let qx: Job["qx"] = null;
    if (me.ref) {
      const w = [...byNo.values()].find((x) => x.unitId === me.ref!.u);
      if (w) qx = await questionOf(ctx, w, me.ref.q, row?.h?.[`${w.unitId}:${me.ref.q}`] ?? 0);
    }
    return { cfg, st, levels: [...levels.entries()], chat, qx };
  },
});

/** The `look` tool: one question of his open Stages (its printed words and key, for the model only). */
export const look = internalQuery({
  args: { s: v.id("students"), no: v.number(), q: v.number() },
  handler: async (ctx, args): Promise<Job["qx"]> => {
    const s = await ctx.db.get(args.s);
    if (!s) return null;
    const w = (await worldsOf(ctx, s)).find((x) => x.no === args.no && x.open && x.book && !x.pay && !x.pp);
    if (!w) return null;
    const row = await stateRow(ctx, s._id);
    return await questionOf(ctx, w, args.q, row?.h?.[`${w.unitId}:${args.q}`] ?? 0);
  },
});

export const think = internalAction({
  args: { s: v.id("students"), me: v.id("owlTalk") },
  handler: async (ctx, args): Promise<void> => {
    const j: Job | null = await ctx.runQuery(internal.owl.job, args);
    if (!j) return;
    const key = env("ANTHROPIC_API_KEY");
    const fail = async (err: string): Promise<void> => {
      await ctx.runMutation(internal.owl.save, { s: args.s, me: args.me, err });
    };
    // His letters (Tanglish back): the words the owl says in code follow them too.
    const script = scriptOf(j.chat[j.chat.length - 1]?.ta ?? "");
    if (!key) return await fail("The owl isn't switched on: ANTHROPIC_API_KEY is missing in Convex.");
    const model = env("OWL_MODEL") || OWL_MODEL_DEFAULT;
    const now = Date.now();
    const messages: ChatTurn[] = turnsOf(j.chat, j.st, j.qx, now);
    const system = owlSystem(j.cfg.style);
    let looked: Job["qx"] = j.qx;
    let reply: OwlReply | null = null;
    for (let round = 0; round < 3 && !reply; round++) {
      let res: Response;
      try {
        res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
          body: JSON.stringify(owlBody(model, system, messages)),
        });
      } catch {
        return await fail("The AI couldn't be reached.");
      }
      const body = await res.text();
      if (!res.ok) return await fail(`The AI said ${res.status}: ${body.slice(0, 300)}`);
      let content: { type: string; id?: string; name?: string; input?: unknown; text?: string }[] = [];
      let stop = "";
      let why = "";
      try {
        const parsed = JSON.parse(body) as { content?: typeof content; stop_reason?: string; stop_details?: { category?: string } };
        content = parsed.content ?? [];
        stop = parsed.stop_reason ?? "";
        why = parsed.stop_details?.category ?? "";
      } catch {
        return await fail("The AI's answer wasn't readable.");
      }
      // Its safety check declined (Haiku 5.5 has no fallback; asking again usually declines again): kind words in his
      // letters, a trusted adult, and the owner sees it with the worrying lines.
      if (stop === "refusal") {
        await ctx.runMutation(internal.owl.save, {
          s: args.s,
          me: args.me,
          ...saidIn(OWL_REFUSED, script),
          hd: `(Declined by the AI's safety check${why ? `: ${why}` : ""}.)`,
          kd: "worry",
          m: "soft",
          flag: true,
        });
        return;
      }
      const r = content.find((c) => c.type === "tool_use" && c.name === "reply");
      if (r) {
        reply = readReply(r.input);
        break;
      }
      const lk = content.find((c) => c.type === "tool_use" && c.name === "look");
      if (lk && round < 2) {
        const x = (lk.input ?? {}) as { stage?: unknown; q?: unknown };
        const found: Job["qx"] = await ctx.runQuery(internal.owl.look, { s: args.s, no: Number(x.stage) || 0, q: Number(x.q) || 0 });
        if (found) looked = found;
        messages.push({ role: "assistant", content: content as Record<string, unknown>[] });
        messages.push({
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: lk.id,
              content: found ? questionWords(found) : "No such question in his open Stages.",
            },
          ],
        });
        continue;
      }
      // Words instead of the tool: kept as a calm reply.
      reply = readReply(null, content.filter((c) => c.type === "text").map((c) => c.text ?? "").join(" "));
    }
    if (!reply) return await fail("The AI gave no answer.");
    // A hint must never give the final answer away (his owl brief): the key's values in its words or screen.
    if (looked && leaks(reply, looked.key)) {
      const no = saidIn(NO_ANSWER, script);
      reply = { ...reply, say: no.ta, speak: no.sp ?? "", show: "", mood: "cool" };
    }
    const st = { stages: j.st.stages };
    // Study buttons only when he opened the door (his rule, 9 Dec 2026): never on banter, feelings, rudeness, worry, chat.
    const go = checkGo(allowGo(reply.kind, reply.go), st, new Map(j.levels)).map((g) => ({ u: g.unitId as Id<"units">, no: g.no, n: g.n, l: g.label }));
    const byNo = (no: number) => j.st.stages.find((x) => x.no === no);
    const qOf = (r: { no: number; q: number } | null) => {
      if (!r) return null;
      const sg = byNo(r.no);
      if (!sg) return null;
      const w = j.st.wrong.find((x) => x.no === r.no && x.q === r.q);
      const n = w?.n ?? (looked && looked.no === r.no && looked.q === r.q ? looked.n : 0);
      return { u: sg.unitId as Id<"units">, no: r.no, q: r.q, n };
    };
    await ctx.runMutation(internal.owl.save, {
      s: args.s,
      me: args.me,
      ta: reply.say,
      ...(reply.speak && reply.speak !== reply.say ? { sp: reply.speak } : {}),
      ...(reply.heard ? { hd: reply.heard } : {}),
      kd: reply.kind,
      m: reply.mood,
      ...(reply.show ? { sh: reply.show } : {}),
      ...(go.length ? { go } : {}),
      ...(reply.goal ? { goal: reply.goal } : {}),
      ...(qOf(reply.hint) ? { hq: qOf(reply.hint)! } : {}),
      ...(qOf(reply.ask) ? { aq: qOf(reply.ask)! } : {}),
      ...(reply.flag ? { flag: true } : {}),
      ...(reply.mem ? { mm: reply.mem.t, ...(reply.mem.ask ? { ma: reply.mem.ask, md: reply.mem.days } : {}) } : {}),
      ...(reply.forget ? { mf: true } : {}),
    });
  },
});

const goV = v.array(v.object({ u: v.id("units"), no: v.number(), n: v.number(), l: v.string() }));
const qV = v.object({ u: v.id("units"), no: v.number(), q: v.number(), n: v.number() });

/** The reply into his chat (or the failure's words), his counts, his goal, a question's hints; then its voice. */
export const save = internalMutation({
  args: {
    s: v.id("students"),
    me: v.id("owlTalk"),
    ta: v.optional(v.string()),
    sp: v.optional(v.string()),
    hd: v.optional(v.string()),
    kd: v.optional(v.string()),
    m: v.optional(v.string()),
    sh: v.optional(v.string()),
    go: v.optional(goV),
    goal: v.optional(v.number()),
    hq: v.optional(qV),
    aq: v.optional(qV),
    flag: v.optional(v.boolean()),
    /** What Aristoo remembers from this message (the fact, its question later, in how many days); mf = he asked it to forget. */
    mm: v.optional(v.string()),
    ma: v.optional(v.string()),
    md: v.optional(v.number()),
    mf: v.optional(v.boolean()),
    err: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const row = await todayRow(ctx, args.s, now);
    await ctx.db.patch(row._id, { busy: undefined });
    if (args.err || !args.ta) {
      const his = await ctx.db.get(args.me);
      await ctx.db.insert("owlTalk", { s: args.s, by: "owl", ...saidIn(OWL_FAIL, scriptOf(his?.ta ?? "")), m: "oops", k: "fail", vx: true, at: now });
      await bump(ctx, now, (d) => ({ ...d, err: args.err ?? "No words came back.", errAt: now }));
      return;
    }
    const cfg = await owlCfg(ctx);
    // A question's hints: after the last one his teacher is offered (Ask help, the Level's own).
    let aq = args.aq;
    const h = { ...(row.h ?? {}) };
    if (args.hq) {
      const k = `${args.hq.u}:${args.hq.q}`;
      h[k] = (h[k] ?? 0) + 1;
      if (h[k] >= OWL_HINTS_MAX && !aq) aq = args.hq;
    }
    const id = await ctx.db.insert("owlTalk", {
      s: args.s,
      by: "owl",
      ta: args.ta,
      ...(args.sp ? { sp: args.sp } : {}),
      ...(args.hd ? { hd: args.hd } : {}),
      ...(args.kd ? { kd: args.kd } : {}),
      ...(args.m ? { m: args.m } : {}),
      ...(args.sh ? { sh: args.sh } : {}),
      ...(args.go?.length ? { go: args.go } : {}),
      ...(args.hq ? { hq: { u: args.hq.u, q: args.hq.q } } : {}),
      ...(aq ? { aq } : {}),
      ...(args.flag ? { flag: true } : {}),
      ...(args.mm ? { mm: args.mm } : {}),
      ...(args.mf ? { mf: true } : {}),
      at: now,
    });
    const remembers = !!args.mm || !!args.mf;
    await ctx.db.patch(row._id, {
      ...(args.hq ? { h } : {}),
      ...(args.goal ? { goal: { xp: args.goal, wk: weekKey(now), at: now } } : {}),
      ...(remembers ? { mem: memAfter(row.mem ?? [], args.mm ? { t: args.mm, ask: args.ma ?? "", days: args.md ?? 0 } : null, !!args.mf, now) } : {}),
    });
    // The voice reads Tamil letters: Tanglish with no Tamil for it stays words only.
    if (!args.sp && !hasTamil(args.ta)) await ctx.db.patch(id, { vx: true });
    else await voiceFor(ctx, id, { ...row, busy: undefined }, cfg, now);
  },
});

// ---- The voice (Gemini) ----

/**
 * The voice of one owl line, when the owner's switch is on and his day's voices aren't used up (else words only). His
 * day's voices are counted from his lines (9 Dec 2026): a line with its clip, or one being made, counts; one that got
 * no voice (no key yet, Google refused) doesn't, so a failure never eats his day.
 */
async function voiceFor(ctx: MutationCtx, id: Id<"owlTalk">, row: Doc<"owlState">, cfg: OwlCfg, now: number) {
  const today = await ctx.db
    .query("owlTalk")
    .withIndex("by_s", (q) => q.eq("s", row.s).gte("at", slDayStart(now)))
    .collect();
  const spokenToday = today.filter((x) => x.by === "owl" && x._id !== id && (x.v || !x.vx)).length;
  if (!cfg.voice || spokenToday >= cfg.vday) {
    await ctx.db.patch(id, { vx: true });
    return;
  }
  await ctx.db.patch(row._id, { vn: spokenToday + 1 });
  await bump(ctx, now, (d) => ({ ...d, v: d.v + 1 }));
  await ctx.scheduler.runAfter(0, internal.owl.speak, { id });
}

/** The words and mood of one owl line (its voice is made from them). */
export const lineOf = internalQuery({
  args: { id: v.id("owlTalk") },
  handler: async (ctx, args) => {
    const line = await ctx.db.get(args.id);
    return line ? { ta: line.sp || line.ta, m: line.m ?? "talk" } : null;
  },
});

/** Aristoo's voice now: the one picked on Settings → Owl, else OWL_VOICE, else the default; the speech model. */
export const voiceNow = internalQuery({
  args: {},
  handler: async (ctx): Promise<{ model: string; voice: string }> => {
    const c = await owlCfg(ctx);
    return { model: env("OWL_VOICE_MODEL") || VOICE_MODEL_DEFAULT, voice: c.vid || env("OWL_VOICE") || VOICE_NAME_DEFAULT };
  },
});

/** A clip already made for these words, style and voice. */
export const clipByHash = internalQuery({
  args: { h: v.string() },
  handler: async (ctx, args) => {
    const had = await ctx.db
      .query("owlVoices")
      .withIndex("by_h", (q) => q.eq("h", args.h))
      .first();
    return had ? { f: had.f, sec: had.sec } : null;
  },
});

type Made = { f: Id<"_storage">; sec: number; note?: string } | { err: string };

/**
 * One clip from Gemini (kept by its hash; the same words, style and voice reuse it). Google refusing a way of asking
 * (400) moves to the next way (`voiceWays`); the way that spoke is told to the owner (`note`).
 */
async function makeClip(ctx: ActionCtx, words: string, mood: string, only?: string): Promise<Made & { h: string; fresh: boolean }> {
  const now: { model: string; voice: string } = await ctx.runQuery(internal.owl.voiceNow, {});
  const model = now.model;
  const voice = only || now.voice;
  const style = styleOf(mood, isDesigned(voice));
  const h = sha256Hex(voiceKey(model, voice, style, words));
  const had: { f: Id<"_storage">; sec: number } | null = await ctx.runQuery(internal.owl.clipByHash, { h });
  if (had) return { ...had, h, fresh: false };
  const key = env("GEMINI_API_KEY");
  if (!key) return { err: "No voice yet: GEMINI_API_KEY is missing in Convex.", h, fresh: false };
  const inter = usesInteractions(model);
  const ways = inter ? voiceWays(model, voice, style) : [{ model, voice, style, wav: true }];
  let first = "";
  for (let i = 0; i < ways.length; i++) {
    const w = ways[i];
    const wh = i === 0 ? h : sha256Hex(voiceKey(w.model, w.voice, w.style, words));
    const note = w.note ? `Spoken ${w.note}. Google refused the usual way: ${first}` : undefined;
    if (i > 0) {
      const old: { f: Id<"_storage">; sec: number } | null = await ctx.runQuery(internal.owl.clipByHash, { h: wh });
      if (old) return { ...old, h: wh, fresh: false, ...(note ? { note } : {}) };
    }
    const wInter = usesInteractions(w.model);
    let res: Response;
    try {
      res = await fetch(wInter ? "https://generativelanguage.googleapis.com/v1beta/interactions" : `https://generativelanguage.googleapis.com/v1beta/models/${w.model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(wInter ? geminiBody(w.model, w.voice, w.style, words, w.wav) : legacyBody(w.voice, w.style, words)),
      });
    } catch {
      return { err: "Google's voice couldn't be reached.", h, fresh: false };
    }
    const body = await res.text();
    if (!res.ok) {
      const why = voiceFail(res.status, body);
      // Only "this way of asking is refused" tries the next way (a wrong key, billing or a busy Google won't change).
      if (res.status === 400 && inter && !/API key/i.test(body) && i < ways.length - 1) {
        first ||= why;
        continue;
      }
      const err = i === 0 ? why : res.status === 400 ? `${why} Google refused all ${ways.length} ways of asking.` : `${first} Then: ${why}`;
      return { err, h, fresh: false };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      return { err: "Google's voice answer wasn't readable.", h, fresh: false };
    }
    const a = audioIn(parsed);
    if (!a) return { err: `Google's answer had no sound in it: ${body.slice(0, 200)}`, h, fresh: false };
    try {
      const { wav, sec } = clipOf(bytesOfB64(a.b64), a.mime);
      const f = await ctx.storage.store(new Blob([wav], { type: "audio/wav" }));
      return { f, sec, h: wh, fresh: true, ...(note ? { note } : {}) };
    } catch (e) {
      return { err: `The voice couldn't be read: ${String((e as Error).message ?? e)}`, h, fresh: false };
    }
  }
  return { err: first || "Google gave no voice.", h, fresh: false };
}

/** makeClip, and anything that breaks inside it said in words (a voice never fails without a reason on Settings → Owl). */
async function madeOrWhy(ctx: ActionCtx, words: string, mood: string, only?: string): Promise<Made & { h: string; fresh: boolean }> {
  try {
    return await makeClip(ctx, words, mood, only);
  } catch (e) {
    return { err: `The voice broke: ${String((e as Error)?.message ?? e).slice(0, 200)}`, h: "", fresh: false };
  }
}

export const speak = internalAction({
  args: { id: v.id("owlTalk") },
  handler: async (ctx, args): Promise<void> => {
    const line: { ta: string; m: string } | null = await ctx.runQuery(internal.owl.lineOf, { id: args.id });
    if (!line) return;
    const words = spoken(line.ta);
    if (!words) {
      await ctx.runMutation(internal.owl.voiced, { id: args.id, err: "" });
      return;
    }
    const made = await madeOrWhy(ctx, words, line.m);
    if ("err" in made) await ctx.runMutation(internal.owl.voiced, { id: args.id, err: made.err });
    else await ctx.runMutation(internal.owl.voiced, { id: args.id, f: made.f, sec: made.sec, ...(made.fresh ? { h: made.h } : {}), ...(made.note ? { note: made.note } : {}) });
  },
});

/** A clip came (or why not): onto its line; kept by its hash for the next student. */
export const voiced = internalMutation({
  args: { id: v.id("owlTalk"), f: v.optional(v.id("_storage")), sec: v.optional(v.number()), h: v.optional(v.string()), err: v.optional(v.string()), note: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const now = Date.now();
    const line = await ctx.db.get(args.id);
    if (args.f && args.h) await ctx.db.insert("owlVoices", { h: args.h, f: args.f, sec: args.sec ?? 0, at: now });
    if (!line) return;
    if (args.f) {
      await ctx.db.patch(line._id, { v: args.f, vs: args.sec ?? 0 });
      await bump(ctx, now, (d) => ({ ...d, vok: now, ...(args.note ? { verr: args.note, verrAt: now } : {}) }));
    } else {
      // No voice: words only, and the day's count gives it back (Today shows the voices that were made).
      await ctx.db.patch(line._id, { vx: true });
      await bump(ctx, now, (d) => ({ ...d, v: Math.max(0, d.v - 1), ...(args.err ? { verr: args.err, verrAt: now } : {}) }));
    }
  },
});

// ---- The owner (Settings → Owl) ----

export type OwlFlag = { name: string; grade: number | null; his: string; owl: string; at: number };
export type OwlOwner = OwlCfg & {
  keys: { ai: boolean; voice: boolean };
  model: string;
  voiceModel: string;
  voiceName: string;
  today: { replies: number; voices: number; students: number };
  err: { text: string; at: number } | null;
  verr: { text: string; at: number } | null;
  /** When the last voice was made (a student's or the owner's test). */
  vok: number | null;
  test: { url: string | null; err: string | null; note: string | null; at: number; words: string; mood: string; voice?: string } | null;
  flags: OwlFlag[];
};

export const cfg = query({
  args: { token },
  handler: async (ctx, args): Promise<OwlOwner> => {
    await viewer(ctx, args.token, "owner");
    const now = Date.now();
    const c = await owlCfg(ctx);
    const d = await dayNumbers(ctx, now);
    const students = await ctx.db
      .query("owlState")
      .filter((q) => q.eq(q.field("day"), slDay(now)))
      .collect();
    const t = (await metaRow(ctx, "owl.test"))?.value as { f?: Id<"_storage">; err?: string; note?: string; at: number; words: string; mood: string; voice?: string } | undefined;
    const flagged = await ctx.db
      .query("owlTalk")
      .withIndex("by_flag", (q) => q.eq("flag", true).gt("at", now - 14 * 86_400_000))
      .order("desc")
      .take(10);
    const flags: OwlFlag[] = [];
    for (const f of flagged) {
      const s = await ctx.db.get(f.s);
      const his = await ctx.db
        .query("owlTalk")
        .withIndex("by_s", (q) => q.eq("s", f.s).lt("at", f.at))
        .order("desc")
        .filter((q) => q.eq(q.field("by"), "me"))
        .first();
      flags.push({ name: s?.name ?? "—", grade: s?.grade ?? null, his: his?.ta ?? "", owl: f.ta, at: f.at });
    }
    return {
      ...c,
      keys: { ai: !!env("ANTHROPIC_API_KEY"), voice: !!env("GEMINI_API_KEY") },
      model: env("OWL_MODEL") || OWL_MODEL_DEFAULT,
      voiceModel: env("OWL_VOICE_MODEL") || VOICE_MODEL_DEFAULT,
      voiceName: c.vid ? c.vname || c.vid : env("OWL_VOICE") || VOICE_NAME_DEFAULT,
      today: { replies: d.n, voices: d.v, students: students.filter((x) => x.n > 0).length },
      err: d.err ? { text: d.err, at: d.errAt ?? 0 } : null,
      verr: d.verr ? { text: d.verr, at: d.verrAt ?? 0 } : null,
      vok: d.vok ?? null,
      test: t ? { url: t.f ? await ctx.storage.getUrl(t.f) : null, err: t.err ?? null, note: t.note ?? null, at: t.at, words: t.words, mood: t.mood, ...(t.voice ? { voice: t.voice } : {}) } : null,
      flags,
    };
  },
});

export const setCfg = mutation({
  args: {
    token,
    mode: v.optional(v.union(v.literal("off"), v.literal("test"), v.literal("all"))),
    voice: v.optional(v.boolean()),
    day: v.optional(v.number()),
    vday: v.optional(v.number()),
    all: v.optional(v.number()),
    style: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const { token: _t, ...change } = args;
    const next = cleanCfg({ ...(await owlCfg(ctx)), ...change });
    await putMeta(ctx, OWL_CFG, next);
    return next;
  },
});

/**
 * His corrections teach Aristoo (10 Dec 2026): from the understanding test or a real line, the exchange as it was (⭐) or
 * with his better reply (✎), into "How your students talk" (read first on every reply). The owner only.
 */
export const addExample = mutation({
  args: { token, him: v.string(), owl: v.string(), mean: v.optional(v.string()) },
  handler: async (ctx, args): Promise<{ ok: true; left: number } | { ok: false; why: string }> => {
    await actor(ctx, args.token, ["owner"]);
    const line = exampleOf(args.him, args.owl, args.mean);
    if (!line) return { ok: false, why: "Write how Aristoo should answer first." };
    const cfg = await owlCfg(ctx);
    const style = addStyle(cfg.style, line);
    if (style === null) return { ok: false, why: `Your lines are full (${STYLE_MAX} letters). Remove some under "How your students talk" first.` };
    await putMeta(ctx, OWL_CFG, cleanCfg({ ...cfg, style }));
    return { ok: true, left: STYLE_MAX - style.length };
  },
});

/** The owner hears a line before students do (any words, any mood): made like a student's, kept as the last test. */
export const voiceTest = mutation({
  args: { token, words: v.string(), mood: v.string(), voice: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const words = args.words.replace(/\s+/g, " ").trim().slice(0, 300);
    if (!words) throw new Error("Type a line for the owl to say.");
    // A voice to try before using it (Aristoo's voice: a take, a remix, a pasted id).
    const only = args.voice && (/^voice_[\w-]{3,120}$/.test(args.voice) || /^[A-Z][a-z]{2,20}$/.test(args.voice)) ? args.voice : undefined;
    await putMeta(ctx, "owl.test", { at: Date.now(), words, mood: args.mood, ...(only ? { voice: only } : {}) });
    await ctx.scheduler.runAfter(0, internal.owl.testSpeak, { words, mood: args.mood, ...(only ? { voice: only } : {}) });
    return true;
  },
});

export const testSpeak = internalAction({
  args: { words: v.string(), mood: v.string(), voice: v.optional(v.string()) },
  handler: async (ctx, args): Promise<void> => {
    const made = await madeOrWhy(ctx, spoken(args.words), args.mood, args.voice);
    await ctx.runMutation(internal.owl.tested, "err" in made ? { err: made.err } : { f: made.f, ...(made.fresh ? { h: made.h, sec: made.sec } : {}), ...(made.note ? { note: made.note } : {}) });
  },
});

export const tested = internalMutation({
  args: { f: v.optional(v.id("_storage")), h: v.optional(v.string()), sec: v.optional(v.number()), err: v.optional(v.string()), note: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const row = await metaRow(ctx, "owl.test");
    const t = (row?.value ?? {}) as Record<string, unknown>;
    const now = Date.now();
    if (args.f && args.h) await ctx.db.insert("owlVoices", { h: args.h, f: args.f, sec: args.sec ?? 0, at: now });
    await putMeta(ctx, "owl.test", { ...t, ...(args.f ? { f: args.f, err: undefined, note: args.note } : { err: args.err ?? "No sound came.", note: undefined }) });
    // On Today too: the last voice made (and how, when Google refused the usual way), or the last problem.
    await bump(ctx, now, (d) =>
      args.f ? { ...d, vok: now, ...(args.note ? { verr: args.note, verrAt: now } : {}) } : { ...d, verr: args.err ?? "No sound came.", verrAt: now },
    );
  },
});

// ---- The sweep ----

/** Lines older than OWL_KEEP_MS go; clips nobody heard for 60 days go with their file. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    for (const x of await ctx.db
      .query("owlTalk")
      .withIndex("by_at", (q) => q.lt("at", now - OWL_KEEP_MS))
      .take(300))
      await ctx.db.delete(x._id);
    for (const c of await ctx.db
      .query("owlVoices")
      .withIndex("by_at", (q) => q.lt("at", now - 60 * 86_400_000))
      .take(100)) {
      await ctx.storage.delete(c.f);
      await ctx.db.delete(c._id);
    }
  },
});
