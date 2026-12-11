// The family app (app.aristora.org): a student and his family, on their own phone, see only him.
//   peek / join  -> open the WhatsApp link (one use, 7 days): this phone is his family's from now on.
//   signIn       -> or type his index number and 4-digit code (5 wrong in a row: locked 15 minutes).
//   me           -> the whole syllabus of his grade (each unit a Stage, grouped by term: the phone's Worlds), or the
//                   O/L syllabus when the teachers ticked him for it (by paper part; 4 Nov 2026), then the other
//                   syllabus's books he has; each Stage's levels, XP this week and ever, his streak, his week, trophies.
//   level        -> the level he is on: each question's boxes (numbers, or answers in n), never the answers; then up to
//                   3 questions he got wrong 2+ levels before, back for a second try (`re`, 4 Nov 2026). n = 0 = the
//                   redo of a Stage he finished below 75 % (10 Nov 2026): his lost questions, one more try each.
//   check        -> his typed answers for a whole level, once: the server marks them with the answer key and saves the
//                   level as marked at home (⌂). Evaluation and Theory see his lost marks at once; the corrector looks
//                   at his working in class and taps Checked (or changes a mark). What the phone can't mark (names,
//                   reasons, drawings) waits for her.
//   board        -> this week's XP in his grade (first name and initial only).
//   questions    -> a level's questions as printed, for a student without his book (3 Nov 2026): his own book's pages,
//                   only in a Stage open to him; never the answers (they are in another table).
//   feedback     -> a few words to ARISTORA about the class, the teachers, the questions or the app (3 Nov 2026): with
//                   his name, or without it (then nothing ties the words to him); read in Settings → Feedback.
//   classes      -> his class side (3 Nov 2026): his grade's class hours (Settings → Class hours), the days he
//                   usually comes, this week, his last classes, in class now.
//   day          -> one day of his (the last 90): sign-in, Theory and Evaluation, levels in class and at home, sign-out.
//   book         -> a level he checked at home, question by question: marks, the key's working where he lost marks, his
//                   photos and the teacher's answers (4 Nov 2026).
//   photoUrl     -> an address to upload one photo to (a few dozen a day per phone).
//   photoSend    -> attach 1–3 uploaded photos to a part only a teacher can mark (a drawing, a construction). Never his
//                   working on a wrong answer (10 Nov 2026: that is Evaluation's, in class).
//   seen         -> he opened the teacher's answers on a level.
//   profile      -> Me, his profile (4 Nov 2026): his 12 weeks at home and in class, his class days and hours by month,
//                   his report (each Stage: Levels, marks, questions right / learned with a teacher / still to learn).
//   photos       -> pictures by key: his own, and his classmates' the teachers said OK to (the race).
//   setPhoto, dropPhoto, setRace -> his photo (made small on the phone; waits for the teachers' OK before classmates
//                   see it), removing it, showing it in the race or not.
//   askName      -> a new name: changes everywhere only once the teachers say OK (Settings → Students).
//   forget       -> takes back an ask (or hides the teachers' "no" once he has read it).
//   setBday      -> his birthday, day and month, once (a teacher can clear it): the owl's party, 🎂 for his teachers.
// Every function takes the family phone's token (familyViewer / familyActor); peek, join and signIn are open on
// purpose (they are how a phone gets its token). A phone may hold several children (one token each): it sends the
// token of the child on screen.

import { v } from "convex/values";
import { rewardGift } from "./lib/onlineStudent";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { mutation } from "./lib/fn";
import { feedbackTopic } from "./schema";
import { checkToken, familyActor, familyOf, familyViewer, FAMILY_SIGNED_OUT, inApp, ONLINE_CLOSED, ONLINE_OK, ONLINE_PAID, ONLINE_TRIAL, onlineClosed, onlinePaid, secretHash } from "./lib/auth";
import { orderLink } from "./lib/bookings";
import { levelSeconds, PAY_LOCKED, PRED_FREE, predInfo } from "./lib/predPaper";
import { asMaster, bookFor, cleanName, currentSession, ensureProgress, fail, keyRow, log, masterState, progressFor, refresh } from "./lib/backend";
import { bookTotal, outOf, partOf, type MasterData, type MasterLevel } from "./lib/book";
import { freeRow, isFree } from "./lib/free";
import {
  bestStreak,
  CODE_FAILS,
  dayNoOf,
  hoursOf,
  levelMoment,
  unitNumber,
  usualDays,
  type DayItem,
  type Hours,
  CODE_LOCK_MS,
  codeRow,
  levelDays,
  levelsSince,
  masterRows,
  xpRows,
  olMapOn,
  redoPool,
  gateOf,
  secondTry,
  wrongParts,
  retryPool,
  streakOf,
  trophiesOf,
  weekDayXp,
  weekDays,
  weekXp,
  worldsOf,
  trophyWorlds,
  xpSince,
  type Trophy,
  type World,
} from "./lib/family";
import { DAY_MS, isBirthday, SL_OFFSET_MS, slDay, slDayNo, slWeekStart } from "./lib/day";
import { bookOf, checkEach, homeChecks, phoneKeyFor, type LevelBook } from "./lib/homeWork";
import { awayIn, computeMaster, copyState, markBefore, type MQ, type MState, tookIn } from "./lib/master";
import { boxCount, formOf, INPUT_MAX, markPart, markQuestion, onlyReasons, REASON_MAX, teacherMarks, type FormQ, type KeyQ } from "./lib/phone";
import { LEVEL_TYPED_MAX, TYPED_MAX } from "./lib/key";
import { keyText, PHOTO_BYTES, PHOTO_MAX, PHOTO_URLS_PER_DAY, type PhotoKind } from "./lib/photos";
import { inboxOf, type UsInboxItem } from "./lib/usTalk";
import { chatNew, mayMessage } from "./lib/chat";
import { owlBadge, type OwlBadge } from "./lib/owlDb";
import { usDays, usNow } from "./lib/usXp";
import { ladderOf, secQs } from "./lib/ladder";
import {
  askedName,
  cleanBday,
  HEAT_WEEKS,
  heatDays,
  monthLines,
  monthStart,
  photoProblem,
  PHOTOS_PER_DAY,
  picUrl,
  stageLines,
  staffPicUrl,
  type HeatDay,
  type MonthLine,
  type PhotoType,
  type StageLine,
} from "./lib/profile";
import { numsAt, type RaceRow } from "./lib/race";
import { everPlaceOf, goatRow, mateMarksOn, numsOfRow, raceList, raceReady, raceRowOf, weekCoinsOf } from "./lib/raceRows";
import { homeLevels, homeMoments, stageDone, stageMoment, usCfg } from "./lib/us";
import { OL } from "./lib/syllabus";
import { accountOf, feeCfg } from "./lib/feeRows";
import { chestSet, walletOf } from "./lib/coins";
import { levelOn, questsOf, roadChestLevels, roadChestState, shieldDays, type Quest, type RoadChest } from "./lib/quests";
import { seenOf, seenOn, type Seen } from "./online";
import { queueAuto } from "./lib/aiAuto";

const token = v.optional(v.string());

async function linkOf(ctx: QueryCtx, code: string): Promise<Doc<"familyLinks"> | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(code)) return null;
  return await ctx.db
    .query("familyLinks")
    .withIndex("by_code", (q) => q.eq("codeHash", secretHash("family-link", code)))
    .first();
}

function linkProblem(link: Doc<"familyLinks"> | null, student: Doc<"students"> | null, now: number): string | null {
  if (!link || !student || (student.archived && !student.online)) return "This link doesn't work. Ask the class for a new one.";
  if (link.usedAt !== undefined) return "This link was already used. Ask the class for a new one.";
  if (link.cancelledAt !== undefined) return "This link was stopped (a newer one was sent, or the phones were signed out). Ask the class for a new one.";
  if (now > link.expiresAt) return "This link is too old. Ask the class for a new one.";
  // An online student's app closed (29 Nov 2026: not paid in time, or closed by the class): the link waits for payment.
  if (onlineClosed(student, now)) return ONLINE_CLOSED;
  return null;
}

/** Whose family link this is, before joining (open: the phone has no token yet). */
export const peek = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const link = await linkOf(ctx, args.code);
    const student = link ? await ctx.db.get(link.studentId) : null;
    const problem = linkProblem(link, student, Date.now());
    return problem ? { name: null, problem } : { name: student!.name, problem: null };
  },
});

/** This phone joins with the family link (open: the link is the key). */
export const join = mutation({
  args: { code: v.string(), token: v.string(), label: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const now = Date.now();
    checkToken(args.token);
    const link = await linkOf(ctx, args.code);
    const student = link ? await ctx.db.get(link.studentId) : null;
    const problem = linkProblem(link, student, now);
    if (problem) fail(problem);
    await ctx.db.patch(link!._id, { usedAt: now });
    await ctx.db.insert("familyDevices", {
      studentId: student!._id,
      tokenHash: secretHash("family-token", args.token),
      label: (args.label ?? "Phone").slice(0, 40),
      createdAt: now,
      lastSeenAt: now,
    });
    await log(ctx, null, now, { kind: "family-in", studentId: student!._id, name: student!.name, value: (args.label ?? "").slice(0, 40) });
    return { name: student!.name };
  },
});

/**
 * This phone signs in with his index number and code (open: they are the key). Wrong answers can't throw (that would
 * undo the count): they answer. An unknown index answers the same as a wrong code (no list of numbers to find).
 */
export const signIn = mutation({
  args: { index: v.number(), code: v.string(), token: v.string(), label: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const now = Date.now();
    checkToken(args.token);
    const wrong = { ok: false as const, why: "wrong" as const, minutes: 0 };
    const s = Number.isInteger(args.index)
      ? await ctx.db
          .query("students")
          .withIndex("by_index", (q) => q.eq("index", args.index))
          .first()
      : null;
    const row = s && (!s.archived || s.online) && !s.demo && !s.test ? await codeRow(ctx, s._id) : null;
    if (!s || !row) return wrong;
    if (row.lockedUntil !== undefined && now < row.lockedUntil) {
      return { ok: false as const, why: "locked" as const, minutes: Math.ceil((row.lockedUntil - now) / 60_000) };
    }
    if (args.code.trim() !== row.code) {
      const fails = (row.fails ?? 0) + 1;
      if (fails >= CODE_FAILS) {
        await ctx.db.patch(row._id, { fails: 0, lockedUntil: now + CODE_LOCK_MS });
        return { ok: false as const, why: "locked" as const, minutes: Math.round(CODE_LOCK_MS / 60_000) };
      }
      await ctx.db.patch(row._id, { fails, lockedUntil: undefined });
      return wrong;
    }
    // The right code, but an online student's app is closed (29 Nov 2026): he is told why (nothing is counted).
    if (onlineClosed(s, now)) fail(ONLINE_CLOSED);
    await ctx.db.patch(row._id, { fails: undefined, lockedUntil: undefined });
    await ctx.db.insert("familyDevices", {
      studentId: s._id,
      tokenHash: secretHash("family-token", args.token),
      label: (args.label ?? "Phone").slice(0, 40),
      createdAt: now,
      lastSeenAt: now,
    });
    await log(ctx, null, now, { kind: "family-in", studentId: s._id, name: s.name, value: `${(args.label ?? "").slice(0, 40)} · index` });
    return { ok: true as const, name: s.name };
  },
});

/** The app opened: keeps this phone signed in (a phone unused for 120 days signs out). */
export const hello = mutation({
  args: { token },
  handler: async (ctx, args) => {
    await familyActor(ctx, args.token, ONLINE_OK);
    return true;
  },
});

/** This phone signs out of the family app. */
export const signOut = mutation({
  args: { token },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, { online: true, closed: true });
    const hash = secretHash("family-token", args.token!);
    const d = await ctx.db
      .query("familyDevices")
      .withIndex("by_token", (q) => q.eq("tokenHash", hash))
      .first();
    if (d) await ctx.db.patch(d._id, { revokedAt: Date.now() });
    await log(ctx, null, Date.now(), { kind: "family-out", studentId: s._id, name: s.name });
    return true;
  },
});

export type FamilyMe = {
  name: string;
  grade: number | null;
  /** His index number (not secret): a phone holding two children tells them apart by it. */
  index: number | null;
  /** XP this week (from Monday 00:00 in Sri Lanka). */
  xp: number;
  /** XP ever (every level marked). */
  total: number;
  streak: { days: number; today: boolean };
  /** His longest run of days in a row, ever. */
  best: number;
  /** This week, Monday to Sunday: a level finished that day. */
  week: boolean[];
  /** This week, Monday to Sunday: the XP of each day. */
  dayXp: number[];
  /** Levels he finished, ever and this week. */
  levelsDone: number;
  levelsWeek: number;
  trophies: Trophy[];
  /**
   * His map is the O/L syllabus (Settings → Students → O/L map, 4 Nov 2026): the phone names its Worlds by paper part
   * (Paper I A … II B) instead of by term.
   */
  ol: boolean;
  /**
   * An online student (28 Nov 2026), free until `until`. Paid (30 Nov 2026): every part of the app like a class student,
   * Home without the hall's class hours and no class badge on his name. Trial (`trial`): the map and its levels only.
   */
  online?: boolean;
  until?: number | null;
  /**
   * His family hasn't paid yet (29 Nov 2026, a trial): the map shows its locks, and `payLink` is the family's own order
   * page (app.aristora.org/b/#…) where they pay.
   */
  trial?: boolean;
  payLink?: string;
  /**
   * Every unit of his map, in book order (the phone groups them by term, or by paper part on the O/L map: its Worlds),
   * then the other syllabus's books he has (`other`: one more World).
   */
  worlds: World[];
  /** His birthday, day and month ("11-04"), or null (4 Nov 2026: Me). */
  bday: string | null;
  /**
   * The photo his phone shows (4 Nov 2026): the one waiting for the teachers' OK (`wait`), else the one they said OK
   * to. `key` = the picture's own id (family.photos), new for every new picture: the phone keeps pictures by it.
   */
  photo: { key: string; wait: boolean } | null;
  /** The teachers said no to the photo he sent: his phone says so once (family.forget). */
  photoNo: boolean;
  /** His photo is not shown in the race (Me → Show it in the race). */
  photoHide: boolean;
  /** The new name he asked for: waiting for the teachers' OK, or `no` = they said no (his phone says so once). */
  nameAsk: { name: string; no: boolean } | null;
  /** Cheers (👏) he got this week: how many, and the first names of the newest few (7 Nov 2026). */
  cheers: { n: number; from: string[] };
  /**
   * Gifts from the centre he won and hasn't been given yet (7 Nov 2026): what, for which win, which week. Since 8 Nov
   * 2026 also a league's winner (`l`), the month's most improved, a gift by hand (`why`). `l` / `why` missing from before.
   */
  gifts: { id: string; what: string; kind: Doc<"gifts">["kind"]; wk: number; g: number | null; l?: number; why?: string; c?: number }[];
  /**
   * His coins (10 Nov 2026, the Shop: convex/coins.ts): how many he has (`n`), his last pay day (`wk`, its Monday) and
   * its coins (`last`: Home's PAYDAY card that week). Missing on a server from before; all 0 before his first pay.
   */
  coins?: { n: number; wk: number; last: number };
  /**
   * Today's quests (14 Nov 2026, convex/lib/quests.ts): the same three for every student today and how far he is;
   * `open` = he opened today's chest; `c` = the day's chest's coins (the owner's; 0 = no chest). Missing on a server
   * from before.
   */
  quests?: { q: Quest[]; open: boolean; c: number };
  /**
   * His flame shield (14 Nov 2026): `has` = he holds one; `p` = its price in coins (0 = the owner doesn't sell it);
   * `kept` = the last day a shield kept his flame (a Sri Lanka day number), or null.
   */
  shield?: { has: boolean; p: number; kept: number | null };
  /**
   * What he keeps for good (11 Nov 2026, his voice note: students thought "everything is gone" each Monday): his place
   * in his grade's all-time list (null: no XP ever yet) of how many, and whether he is the GOAT (ARISTORA's all-time #1
   * over every grade). Missing on a server from before, and while the race rows are being built.
   */
  ever?: { place: number | null; of: number; goat: boolean };
  /** His grade's weekly coins, won last week (11 Nov 2026): Home's and the race's gold card this week; null if not. */
  won?: { g: number; c: number; wk: number } | null;
  /** The bell (7 Nov 2026): his teachers' answers, retakes and messages of the last two weeks, newest first. */
  bell: BellItem[];
  /** Us, the students' community (7 Nov 2026): its tab is on the phones once the owner opened it (Settings → Community). */
  us: boolean;
  /**
   * The bell's Us lines (8 Nov 2026: a comment on his line, a reply to him, 👏, a teacher's ✓, a new question, a
   * shout-out) and how many he hasn't seen. Missing on a server from before.
   */
  inbox?: UsInboxItem[];
  inboxNew?: number;
  /** His groups and private chats with something new (8 Nov 2026): the Us tab's dot, the Groups and Chats counts. */
  /**
   * New in his groups (g), private chats (d) and threads (h, the Thread tab, 12 Nov 2026); e = of g, the Everyone
   * group (6 Dec 2026: the Android app's Chats leaves it out).
   */
  chat?: { g: number; d: number; h?: number; e?: number };
  /**
   * His fees (9 Nov 2026, the owner's answer: the parents hear it "in the class ... and also in the family app"): what
   * he owes (o) for how many classes (c) and books (b), or his credit (cr). Missing = nothing owed, or no fees yet.
   */
  fees?: { o: number; c: number; b: number; cr: number };
  /**
   * The owl that talks (7 Dec 2026, convex/owl.ts): Aristoo, with a dot when it has something new. Since 10 Dec 2026 its
   * row is the first chat on Us's list (the Android app; Learn keeps its button only while Us is closed): `wait` = today's
   * greeting not opened yet, `last` = its newest line (both optional: old APKs read on/dot). Missing = the owner hasn't
   * switched it on for him (Settings → Owl).
   */
  owl?: OwlBadge;
};

/** One line of the bell: what a teacher did on a photo of his, where (Stage, Level, Q), who, and whether it is new. */
export type BellItem = {
  unitId: Id<"units">;
  no: number;
  n: number;
  q: number;
  what: "done" | "retake" | "ask";
  by: string | null;
  at: number;
  fresh: boolean;
  /** Her message (ask), or the marks the question has now (done). */
  ask: string | null;
};

/** The bell keeps two weeks and the newest 20. */
const BELL_MS = 14 * DAY_MS;
const BELL_MAX = 20;

/** This week's cheers in his words: how many, and the newest three classmates (each once). */
function cheersWords(list: Doc<"cheers">[]): { n: number; from: string[] } {
  const from: string[] = [];
  for (const c of list) if (!from.includes(c.name) && from.length < 3) from.push(c.name);
  return { n: list.length, from };
}

/** A "no" from the teachers is told for two weeks at most (then the row is as good as gone). */
const ASK_NO_MS = 14 * DAY_MS;

/** His asks to the teachers: a photo waiting for their OK, a new name (or their "no" to one, not yet read). */
async function asksOf(ctx: QueryCtx, studentId: Id<"students">) {
  const rows = await ctx.db
    .query("familyAsks")
    .withIndex("by_student", (q) => q.eq("studentId", studentId))
    .collect();
  return { photo: rows.find((r) => r.kind === "photo"), name: rows.find((r) => r.kind === "name") };
}

/** His home screen (the map), his week and his trophies. */
export const me = query({
  args: { token },
  handler: async (ctx, args): Promise<FamilyMe> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    const now = Date.now();
    const rows = await xpRows(ctx, s._id);
    const worlds = await worldsOf(ctx, s);
    const days = levelDays(rows);
    // His coins, his shield and today's chest (one small row), and the owner's numbers for them.
    const wallet = await walletOf(ctx, s._id);
    const set = await chestSet(ctx);
    const kept = shieldDays(rows, wallet, now);
    const flameDays = new Set([...days, ...kept]);
    // Each level's photos still owed (📷 on the Stage) and the teacher's answers he hasn't opened (a dot).
    const home = await homeChecks(ctx, s._id);
    for (const w of worlds) {
      for (const l of w.levels) {
        const owed = home.owed.get(`${w.unitId}:${l.n}`)?.length ?? 0;
        const fresh = home.photos.filter((p) => p.unitId === w.unitId && p.n === l.n && p.state !== "waiting" && !p.seen).length;
        if (owed) l.ph = owed;
        if (fresh) l.nw = fresh;
      }
    }
    // The bell: a teacher's own answer (never a photo the class or the app closed), on a Stage of his map.
    const bell: BellItem[] = [];
    for (const p of home.photos) {
      const who = p.state === "ask" ? p.askBy : p.by;
      if (p.state === "waiting" || p.cls || p.free || !who) continue;
      const at = (p.state === "ask" ? p.askAt : p.doneAt) ?? p.at;
      const w = worlds.find((x) => x.unitId === p.unitId);
      if (!w || now - at > BELL_MS) continue;
      bell.push({ unitId: p.unitId, no: w.no, n: p.n, q: p.q, what: p.state, by: who, at, fresh: !p.seen, ask: p.state === "ask" ? (p.ask ?? null) : null });
    }
    bell.sort((a, b) => b.at - a.at);
    const asks = await asksOf(ctx, s._id);
    const told = (a: Doc<"familyAsks"> | undefined) => !!a && (a.no === undefined || now - a.no < ASK_NO_MS);
    // Us (8 Nov 2026): his XP from Us counts with his Levels' (never in the flame); the bell's Us lines.
    const us = await usNow(ctx, s._id, now);
    const usDay = us.xp > 0 ? await usDays(ctx, s._id, now) : null;
    const inbox = await inboxOf(ctx, s._id, now);
    const usOpen = (await usCfg(ctx)).open;
    const waiting = asks.photo && asks.photo.no === undefined ? asks.photo.photoId : undefined;
    const out: FamilyMe = {
      bday: s.bday ?? null,
      photo: waiting ? { key: waiting, wait: true } : s.photo ? { key: s.photo.id, wait: false } : null,
      photoNo: told(asks.photo) && asks.photo!.no !== undefined,
      photoHide: !!s.photoHide,
      nameAsk: told(asks.name) && asks.name!.name ? { name: asks.name!.name, no: asks.name!.no !== undefined } : null,
      name: s.name,
      grade: s.grade ?? null,
      index: s.index ?? null,
      xp: weekXp(rows, now) + us.xp,
      total: xpSince(rows, 0) + us.tot,
      streak: streakOf(rows, now, kept),
      best: bestStreak(flameDays),
      week: weekDays(days, now),
      dayXp: weekDayXp(rows, now).map((x, i) => x + (usDay?.[i] ?? 0)),
      levelsDone: levelsSince(rows, 0),
      levelsWeek: levelsSince(rows, slWeekStart(now)),
      trophies: trophiesOf(rows, await trophyWorlds(ctx, s, worlds), kept),
      ol: olMapOn(s),
      cheers: cheersWords(await cheersOf(ctx, s._id, now)),
      gifts: (
        await ctx.db
          .query("gifts")
          .withIndex("by_sid", (q) => q.eq("sid", s._id).eq("open", true))
          .collect()
      ).map((x) => ({
        id: x._id,
        what: x.what,
        kind: x.kind,
        wk: x.wk,
        g: x.g ?? null,
        ...(x.l ? { l: x.l } : {}),
        ...(x.why ? { why: x.why } : {}),
        ...(x.kind === "shop" ? { c: x.c ?? 0 } : {}),
      })),
      coins: { n: wallet?.n ?? 0, wk: wallet?.wk ?? 0, last: wallet?.last ?? 0 },
      quests: { q: questsOf(rows, now), open: wallet?.cd === slDayNo(now), c: set.d },
      shield: { has: (wallet?.sh ?? 0) > 0, p: set.s, kept: wallet?.sd?.length ? Math.max(...wallet.sd) : null },
      ...(await everOf(ctx, s, now)),
      bell: bell.slice(0, BELL_MAX),
      us: usOpen,
      inbox: inbox.items,
      inboxNew: inbox.fresh,
      ...(usOpen ? { chat: await chatNew(ctx, s) } : {}),
      ...(await feesLine(ctx, s._id)),
      ...(await owlBadge(ctx, s, now)),
      worlds,
    };
    // A paid online student (30 Nov 2026, his answer: "consider that students as regular students, give all the
    // features of regular students"): everything a class student's phone gets, and `online` (his app's time; Home
    // leaves out the hall's class hours, and his name has no class badge). A trial one (28–29 Nov 2026): his map only,
    // and the way to pay, his own family's order page. `bell` (a teacher's or the AI's answer on his photo) stays.
    if (!s.online) return out;
    if (onlinePaid(s)) return { ...out, online: true, until: s.until ?? null, fees: undefined };
    const bk = s.trial && s.bk ? await ctx.db.get(s.bk) : null;
    const pay = { trial: true, ...(bk?.key && bk.sid === s._id ? { payLink: orderLink(bk.key) } : {}) };
    return { ...out, ...pay, online: true, until: s.until ?? null, cheers: { n: 0, from: [] }, gifts: [], coins: undefined, quests: undefined, shield: undefined, ever: undefined, won: undefined, us: false, inbox: [], inboxNew: 0, chat: undefined, fees: undefined, owl: undefined };
  },
});

/** What his family phone says about his fees (family.me's `fees`): only once the fees are set up, only when something is owed or paid ahead. */
async function feesLine(ctx: QueryCtx, sid: Id<"students">): Promise<{ fees?: NonNullable<FamilyMe["fees"]> }> {
  const a = await accountOf(ctx, sid);
  if (!a || (a.owe <= 0 && a.cr <= 0) || !(await feeCfg(ctx))) return {};
  return { fees: { o: a.owe, c: a.c, b: a.b + a.o, cr: a.cr } };
}

/**
 * His all-time place and the GOAT (family.me's `ever`, 11 Nov 2026), and last week's coins if he won his grade's
 * (`won`). From the race rows (nothing while they are being built).
 */
async function everOf(ctx: QueryCtx, s: Doc<"students">, now: number): Promise<Pick<FamilyMe, "ever" | "won">> {
  const wk = slWeekStart(now) - 7 * DAY_MS;
  const kept = await ctx.db
    .query("raceWeeks")
    .withIndex("by_wk", (q) => q.eq("wk", wk))
    .first();
  const w = (kept?.cw ?? []).find((x) => x.sid === s._id);
  const won = w ? { g: w.g, c: w.c, wk } : null;
  if (!(await raceReady(ctx))) return { won };
  // The rows ahead of him in his grade and the GOAT's (20 Nov 2026): never the whole ARISTORA's rows at every open of Me.
  const grade = typeof s.grade === "number" ? s.grade : null;
  const place = grade === null ? { place: null, of: 0 } : await everPlaceOf(ctx, s._id, !!s.demo, grade);
  const goat = await goatRow(ctx, !!s.demo, now);
  return { ever: { ...place, goat: goat?.id === s._id }, won };
}

/** The World, its workbook and his level, when he may play it now (else a reason, in plain words). */
async function playable(ctx: QueryCtx, s: Doc<"students">, unitId: Id<"units">, n: number) {
  const worlds = await worldsOf(ctx, s);
  const world = worlds.find((w) => w.unitId === unitId);
  if (!world) fail("This Stage is not on your map.");
  if (world.pay) fail(PAY_LOCKED);
  if (world.levels.find((l) => l.n === n)?.pay) fail(PAY_LOCKED);
  if (!world.open) fail("This Stage is locked. Finish the Stage before it.");
  const book = await bookFor(ctx, unitId, "master");
  if (!book) fail("This Stage has no levels yet.");
  const data = asMaster(book);
  const level = data.levels.find((l) => l.n === n);
  if (!level) fail("That level is not in this Stage.");
  const st = world.levels.find((l) => l.n === n)!.s;
  if (st === "done" || st === "check") fail("This level is already marked.");
  if (st === "class") fail("This level is with your teacher.");
  if (st === "pre") fail("This level was done before the app.");
  if (st !== "play") fail("Do the levels in order: finish the level before it.");
  const key = await keyRow(ctx, unitId, "master");
  if (!key) fail("This Stage can't be marked on the phone yet.");
  const keys = await phoneKeyFor(ctx, unitId, data, key.answers);
  // The taste before they pay (29 Nov 2026, his ask): a trial family sees the prediction paper's first PRED_FREE
  // questions and no more. They may Check each one — watching the app mark their own answers is what sells it — but
  // the Level's own Check is refused (`check`), so the Level is never saved as finished and every question of it is
  // still theirs the moment they pay. Taking the rest out of `keys` is enough: the level's form, `checkOne` and
  // `check` all read the level's questions from here.
  const free = world.pp && s.online && s.trial ? PRED_FREE : 0;
  if (free) for (const q of [...keys.keys()]) if (q >= level.from + free) keys.delete(q);
  return { world, data, level, keys, free };
}

/**
 * The redo of a Stage he finished below PASS_PCT (n = 0, 10 Nov 2026): the Stage, its workbook, his marks and the
 * questions he may try again now (else a reason, in plain words).
 */
async function redoPlayable(ctx: QueryCtx, s: Doc<"students">, unitId: Id<"units">) {
  const worlds = await worldsOf(ctx, s);
  const world = worlds.find((w) => w.unitId === unitId);
  if (!world) fail("This Stage is not on your map.");
  if (world.pay) fail(PAY_LOCKED);
  if (!world.open) fail("This Stage is locked. Finish the Stage before it.");
  const book = await bookFor(ctx, unitId, "master");
  if (!book) fail("This Stage has no levels yet.");
  const data = asMaster(book);
  const key = await keyRow(ctx, unitId, "master");
  if (!key) fail("This Stage can't be marked on the phone yet.");
  const keys = await phoneKeyFor(ctx, unitId, data, key.answers);
  const p = await progressFor(ctx, s._id, unitId, "master");
  const pool = redoPool(masterState(p), data, keys);
  if (!pool.length) fail("மீண்டும் செய்ய கேள்விகள் இல்லை: மீதமுள்ளவற்றை வகுப்பில் ஆசிரியர் விளக்குவார்.");
  return { world, data, keys, pool };
}

export type FamilyLevel = {
  unitId: Id<"units">;
  no: number;
  ta: string;
  n: number;
  /** Its number on the road when it differs from n (a topic tute: the ladder's Levels come first). */
  d?: number;
  /** A skill workbook's level name (23 Nov 2026): "3", "3·2" (the printed strip's). */
  nm?: string;
  max: number;
  /**
   * Its questions, then the ones that came back (`re` = the level he got it wrong in, `rb` = marks to win back);
   * `t` = a ladder's teacher question: done with the teacher, or Learn first (4 Nov 2026).
   */
  qs: (FormQ & { part: string; re?: number; rb?: number; t?: true; free?: true })[];
  /** Check after every question (14 Nov 2026; the owner's switch, Settings → Books). Missing = once, at the end. */
  each?: true;
  /** The questions he already checked in this level, each once (`checkOne`): what he typed and what it got. */
  locks?: FamilyLock[];
  /**
   * The exam clock's seconds for this Level (29 Nov 2026, the prediction paper only: lib/predPaper.ts): its share, by
   * marks, of the paper's own minutes. Missing = no clock, as on every other book.
   */
  tm?: number;
  /**
   * The prediction paper's taste before they pay (29 Nov 2026): only its first questions are here and the Level's own
   * Check is refused — the phone asks for the Rs 500 in its place.
   */
  pay?: true;
};

/**
 * One question checked on its own (14 Nov 2026): what he typed (he can't change it) and what the phone gave. `ps` =
 * the parts marked so far when he checks one sub-question at a time (24 Nov 2026): `got` / `max` / `ok` are those
 * parts' (missing = the whole question, as before). `now` = the parts this Check marked, for the sheet that answers him.
 */
export type FamilyLock = {
  q: number;
  a: string[];
  ok: (boolean[] | null)[];
  got: number | null;
  phoneGot: number;
  max: number;
  ps?: number[];
  now?: { ps: number[]; ok: (boolean[] | null)[]; got: number | null; phoneGot: number; max: number };
};
type LiveDone = Doc<"familyLive">["done"][number];
const lockOf = (d: LiveDone): FamilyLock => ({ q: d.q, a: d.a, ok: d.ok, got: d.got, phoneGot: d.phoneGot, max: d.max, ...(d.ps ? { ps: d.ps } : {}) });

const liveRow = (ctx: QueryCtx, studentId: Id<"students">, unitId: Id<"units">, n: number) =>
  ctx.db
    .query("familyLive")
    .withIndex("by_student", (q) => q.eq("studentId", studentId).eq("unitId", unitId).eq("n", n))
    .first();

/** What a level adds for Check after every question: the switch, and what he checked so far. */
async function liveOf(ctx: QueryCtx, s: Doc<"students">, unitId: Id<"units">, n: number): Promise<{ each?: true; locks?: FamilyLock[] }> {
  if (!(await checkEach(ctx))) return {};
  const row = await liveRow(ctx, s._id, unitId, n);
  return { each: true, ...(row?.done.length ? { locks: row.done.map(lockOf) } : {}) };
}

// ---- A topic tute's ladder on the phone (4 Nov 2026): n < 0 = its sections (-1 = A), before the past papers ----

/** The ladder section he may play now (else a reason, in plain words). */
async function ladderPlayable(ctx: QueryCtx, s: Doc<"students">, unitId: Id<"units">, n: number) {
  const worlds = await worldsOf(ctx, s);
  const world = worlds.find((w) => w.unitId === unitId);
  if (!world) fail("This Stage is not on your map.");
  if (world.pay) fail(PAY_LOCKED);
  if (world.levels.find((l) => l.n === n)?.pay) fail(PAY_LOCKED);
  if (!world.open) fail("This Stage is locked. Finish the Stage before it.");
  const lad = await ladderOf(ctx, unitId, await bookFor(ctx, unitId, "master"));
  const sec = lad?.secs[-n - 1];
  if (!lad || !sec) fail("That level is not in this Stage.");
  const st = world.levels.find((l) => l.n === n)?.s;
  if (st === "done") fail("This level is already marked.");
  if (st !== "play") fail("Do the levels in order: finish the level before it.");
  if (!lad.keys.size) fail("This Stage can't be marked on the phone yet.");
  return { world, lad, sec };
}

/** A teacher question's worked solution, step by step (Learn): only in the ladder section he is on. */
export const learn = query({
  args: { token, unitId: v.id("units"), n: v.number(), q: v.number() },
  handler: async (ctx, args): Promise<{ steps: string[] }> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    if (args.n >= 0) fail("That level is not in this Stage.");
    const { lad, sec } = await ladderPlayable(ctx, s, args.unitId, args.n);
    if (!sec.teach.includes(args.q)) fail("Only a teacher question has Learn.");
    const steps = keyText(lad.raw.get(args.q))
      .split("\n")
      .flatMap((l) => (l.includes("; ") ? l.split("; ") : [l]))
      .map((l) => l.trim())
      .filter(Boolean);
    return { steps };
  },
});

/** The level he is on, to answer on the phone: each question's boxes (never the answers). */
export const level = query({
  args: { token, unitId: v.id("units"), n: v.number() },
  handler: async (ctx, args): Promise<FamilyLevel> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    if (args.n < 0) {
      const { world, lad, sec } = await ladderPlayable(ctx, s, args.unitId, args.n);
      const qs: FamilyLevel["qs"] = [];
      for (const q of secQs(sec)) {
        const k = lad.keys.get(q);
        if (k) qs.push({ ...formOf(k), part: sec.id, ...(sec.teach.includes(q) ? { t: true as const } : {}) });
      }
      return { unitId: world.unitId, no: world.no, ta: world.ta, n: args.n, d: -args.n, max: qs.reduce((a, q) => a + q.max, 0), qs, ...(await liveOf(ctx, s, world.unitId, args.n)) };
    }
    if (args.n === 0) {
      const { world, data, keys, pool } = await redoPlayable(ctx, s, args.unitId);
      const qs: FamilyLevel["qs"] = pool.map((r) => ({ ...formOf(keys.get(r.q)!), part: partOf(data, r.q)?.id ?? "", re: r.from, rb: r.lost }));
      return { unitId: world.unitId, no: world.no, ta: world.ta, n: 0, max: qs.reduce((a, q) => a + q.max, 0), qs, ...(await liveOf(ctx, s, world.unitId, 0)) };
    }
    const { world, data, level: l, keys, free } = await playable(ctx, s, args.unitId, args.n);
    const qs = levelForm(data, keys, l); // the owner's Preview shows the same (convex/preview.ts)
    // The questions that come back (his idea, 4 Nov 2026): wrong 2+ levels ago, a second try now.
    const p = await progressFor(ctx, s._id, world.unitId, "master");
    for (const r of p ? retryPool(masterState(p), data, keys, l.n) : []) {
      qs.push({ ...formOf(keys.get(r.q)!), part: partOf(data, r.q)?.id ?? "", re: r.from, rb: r.lost });
    }
    // The exam clock, on the prediction paper's Levels only (29 Nov 2026): its share of the paper's minutes by marks.
    const pred = await predInfo(ctx);
    const tm = world.pp ? levelSeconds(pred.mins, l.max, bookTotal(data)) : 0;
    // The taste: only its free questions came through, so the Level is out of this many marks, and the phone puts the
    // payment where the Level's Check would be.
    const max = free ? qs.reduce((a, q) => a + q.max, 0) : l.max;
    return { unitId: world.unitId, no: world.no, ta: world.ta, n: l.n, ...(l.name ? { nm: l.name } : {}), max, qs, ...(free ? { pay: true as const } : {}), ...(tm ? { tm } : {}), ...(await liveOf(ctx, s, world.unitId, l.n)) };
  },
});

/**
 * A level's own questions as the phone shows them: each with its boxes (the key's kinds), or free marks (out of the
 * syllabus, the owner's: no boxes, its marks given, lib/free.ts). Shared with the owner's Preview.
 */
export function levelForm(data: MasterData, keys: Map<number, KeyQ>, l: MasterLevel): FamilyLevel["qs"] {
  const qs: FamilyLevel["qs"] = [];
  for (let q = l.from; q <= l.to; q++) {
    const k = keys.get(q);
    const part = partOf(data, q)?.id ?? "";
    if (isFree(data, q)) qs.push({ q, max: outOf(data, q) ?? k?.max ?? 0, parts: [], part, free: true });
    else if (k) qs.push({ ...formOf(k), part });
  }
  return qs;
}

export type FamilyResult = {
  q: number;
  max: number;
  /** Per part, per box: right or not; null = a part the teacher marks. */
  ok: (boolean[] | null)[];
  /** His marks for the question; null = the teacher marks part of it. */
  got: number | null;
  /** What the phone gave on the parts it marked. */
  phoneGot: number;
  /** Free marks: out of the syllabus, its marks his without doing it (the owner's, 5 Nov 2026). */
  free?: true;
};

function copy(m: MState): MState {
  return copyState(m);
}

/** What he typed for a question, as kept: each box at most its length (a typed reason `REASON_MAX`, the rest `INPUT_MAX`). */
function kept(k: KeyQ, a: string[]): string[] {
  const boxes = k.parts.flatMap((p) => p.want ?? []);
  return boxes.map((w, i) => (a[i] ?? "").slice(0, w.box.k === "text" ? REASON_MAX : INPUT_MAX));
}

/**
 * More than any level can hold: questions, boxes in one question (`TYPED_MAX`, all its key can ask for), boxes in one
 * Check, or letters in one box (a typed reason `REASON_MAX`; every other box is marked only up to INPUT_MAX).
 */
function typedTooLong(typed: { a: string[] }[]): boolean {
  let boxes = 0;
  for (const t of typed) {
    boxes += t.a.length;
    if (t.a.length > TYPED_MAX || t.a.some((x) => x.length > REASON_MAX)) return true;
  }
  return typed.length > 200 || boxes > LEVEL_TYPED_MAX;
}

/**
 * His typed reason for a question a teacher marks (his rule, 4 Nov 2026: "is it true? give a reason" never asks for a
 * photo): its part row waits in her queue at once, with nothing for him to send (`said`; she reads what he typed at his
 * Check). A level taken back in class and checked again starts its row again.
 */
async function sayReason(ctx: MutationCtx, studentId: Id<"students">, unitId: Id<"units">, n: number, q: number, now: number) {
  const row = await ctx.db
    .query("homePhotos")
    .withIndex("by_student", (x) => x.eq("studentId", studentId).eq("unitId", unitId).eq("n", n).eq("q", q))
    .filter((x) => x.eq(x.field("kind"), "part"))
    .first();
  if (!row) {
    await queueAuto(ctx, await ctx.db.insert("homePhotos", { studentId, unitId, n, q, kind: "part", files: [], said: true, at: now, state: "waiting" }));
    return;
  }
  for (const f of row.askVoice ? [...row.files, row.askVoice] : row.files) await ctx.storage.delete(f);
  await ctx.db.patch(row._id, {
    files: [],
    askVoice: undefined,
    askSec: undefined,
    said: true,
    at: now,
    state: "waiting",
    got: undefined,
    why: undefined,
    note: undefined,
    seen: undefined,
    doneAt: undefined,
    by: undefined,
    byId: undefined,
    gone: undefined,
  });
  await queueAuto(ctx, row._id);
}

/**
 * His answers for a whole level, once: marked here with the answer key and saved as the level marked at home. A
 * question the phone marks entirely gets its marks now (lost marks go to Evaluation, as in class); a question with a
 * part only the teacher can mark waits for the corrector (it has no marks until she marks it).
 */
export const check = mutation({
  args: {
    token,
    unitId: v.id("units"),
    n: v.number(),
    // b = how many boxes his phone showed for it (4 Nov 2026): a screen opened before a key was read differently.
    typed: v.array(v.object({ q: v.number(), a: v.array(v.string()), b: v.optional(v.number()) })),
    // The times he left the app while it was open (29 Nov 2026, src/family/away.ts): kept with the level, for the class.
    away: v.optional(v.object({ n: v.number(), s: v.number(), q: v.array(v.number()) })),
    // The seconds his exam clock ran (29 Nov 2026, src/family/clock.ts): the prediction paper only, kept for the class.
    took: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    const now = Date.now();
    // The questions he checked one by one (`checkOne`): marked from what he typed then, never from what the phone sends
    // now (he saw ✓ or ✗ for them). Their row goes with this Check (a Check that fails writes nothing: it stays).
    const live = await liveRow(ctx, s._id, args.unitId, args.n);
    if (live) {
      const locked = new Map(live.done.map((d) => [d.q, d]));
      const keys = live.keys as Record<string, KeyQ>;
      const sent = new Map(args.typed.map((t) => [t.q, t]));
      args = {
        ...args,
        typed: [
          ...args.typed.filter((t) => !locked.has(t.q)),
          ...live.done.map((d) => {
            // A question checked one sub-question at a time (24 Nov 2026): those parts' boxes as he typed them then,
            // the rest as his phone sends them now (he never saw a mark for those).
            const mine = d.ps ? sent.get(d.q) : undefined;
            const k = d.ps ? keys[String(d.q)] : undefined;
            if (!d.ps || !mine || !k || mine.b !== d.b) return { q: d.q, a: d.a, b: d.b };
            const a = Array.from({ length: Math.max(mine.a.length, d.a.length) }, (_, i) => mine.a[i] ?? "");
            for (const i of boxesOfParts(k, d.ps)) a[i] = d.a[i] ?? "";
            return { q: d.q, a, b: mine.b };
          }),
        ],
      };
      await ctx.db.delete(live._id);
    }
    if (args.n < 0) return await checkLadder(ctx, s, args, now);
    if (args.n === 0) return await checkRedo(ctx, s, args, now);
    const { data, level: l, keys, free } = await playable(ctx, s, args.unitId, args.n);
    // The prediction paper's taste: its three questions are checked one by one and never finish the Level.
    if (free) fail(PAY_LOCKED);
    if (typedTooLong(args.typed)) {
      fail("Those answers are too long.");
    }
    const typed = new Map(args.typed.map((t) => [t.q, t.a]));
    // A question his phone showed with other boxes than the key has now (the level was open while a key or the reader
    // changed): never marked against boxes he didn't see. It goes to the teacher (a photo), whole.
    const shown = new Map(args.typed.map((t) => [t.q, t.b]));
    const stale = (q: number, k: KeyQ) => shown.get(q) !== undefined && shown.get(q) !== boxCount(k);
    const unit = (await ctx.db.get(args.unitId))!;
    const progress = await ensureProgress(ctx, s._id, unit._id, "master", now);
    const m = copy(masterState(progress));
    // A teacher may have marked it a moment ago, in class.
    const lv = m.lv[String(l.n)];
    if (lv?.fixed || lv?.done) fail("Your teacher already has this level.");
    if (computeMaster(m, data).current?.n !== l.n) fail("Do the levels in order: finish the level before it.");
    // The questions that came back in this level (the same pool the phone was given), before anything changes.
    const pool = retryPool(m, data, keys, l.n);

    const results: FamilyResult[] = [];
    const rows: Record<string, MQ> = {};
    const answers: Doc<"familyAnswers">["qs"] = [];
    // The photos this Check asks of him: the parts only a teacher can mark (never his working: 10 Nov 2026).
    const pm: number[] = [];
    const pg: number[] = [];
    let got = 0;
    let phoneMax = 0;
    const teacher: number[] = [];
    // The questions a teacher only has to read his typed reasons for (no photo): their rows go to her queue now.
    const said: number[] = [];
    for (let q = l.from; q <= l.to; q++) {
      const k = keys.get(q);
      if (isFree(data, q)) {
        // Out of the syllabus (the owner's free marks, 5 Nov 2026): its marks without doing it.
        const max = outOf(data, q) ?? k?.max ?? 0;
        results.push({ q, max, ok: [], got: max, phoneGot: max, free: true });
        rows[String(q)] = freeRow(max, m.q[String(q)], now);
        got += max;
        phoneMax += max;
        continue;
      }
      if (!k) continue;
      if (stale(q, k)) {
        results.push({ q, max: k.max, ok: k.parts.map(() => null), got: null, phoneGot: 0 });
        teacher.push(q);
        pm.push(k.max);
        pg.push(0);
        continue;
      }
      const a = (typed.get(q) ?? []).slice(0, boxCount(k));
      const r = markQuestion(k, a);
      results.push({ q, max: k.max, ok: r.ok, got: r.got, phoneGot: r.phoneGot });
      if (boxCount(k)) answers.push({ q, a: kept(k, a), ok: r.ok });
      if (r.got === null) {
        teacher.push(q);
        pm.push(teacherMarks(k, r.parts));
        pg.push(r.phoneGot);
        if (onlyReasons(k, r.parts)) said.push(q);
        continue;
      }
      rows[String(q)] = { got: r.got, max: k.max, lost: r.got < k.max, t: now };
      got += r.got;
      phoneMax += k.max;
    }
    Object.assign(m.q, rows);
    const aw = awayIn(args.away);
    const tk = tookIn(args.took);
    m.lv[String(l.n)] = { done: now, fixed: now, by: "home", got, home: now, ...(aw ? { aw } : {}), ...(tk ? { tk } : {}) };
    // The second tries: his new marks kept beside the first ones; right = no need to explain it in class; the marks he
    // won back are XP this week (`xpItems`).
    const retry: { q: number; max: number; got: number; from: number; ok: (boolean[] | null)[] }[] = [];
    let bonus = 0;
    for (const r of pool) {
      const k = keys.get(r.q)!;
      // Only the ones his screen showed, with the same boxes: the others come back next time.
      if (!typed.has(r.q) || stale(r.q, k)) continue;
      const res = markQuestion(k, (typed.get(r.q) ?? []).slice(0, boxCount(k)));
      const again = res.got ?? 0;
      // Right = half its marks back (10 Nov 2026) and explained; wrong = Evaluation still explains it.
      bonus += secondTry(m, data, r.q, k.max, again, now, wrongParts(k, res.parts));
      retry.push({ q: r.q, max: k.max, got: again, from: r.from, ok: res.ok });
    }
    markBefore(m, data, l.n, now);
    await ctx.db.patch(progress._id, { m, updatedAt: now });
    // What he typed (for the most common wrong answers per question) and the photos this Check asks of him.
    await ctx.db.insert("familyAnswers", { studentId: s._id, unitId: unit._id, n: l.n, at: now, qs: answers, owe: { part: teacher, working: [], pm, pg } });
    // His typed reasons go to the teachers' queue at once, as a part to mark with nothing to send (`said`).
    // A paid online student's reasons reach the teachers like a class student's (30 Nov 2026: 19 of the prediction
    // paper's 97 marks are typed for a teacher); a trial family's stay with him.
    if (!s.online || onlinePaid(s)) for (const q of said) await sayReason(ctx, s._id, unit._id, l.n, q, now);
    // A gifted child's first Level: the family that gave him the pass is thanked (one more pass, one more free month).
    if (s.gift) await rewardGift(ctx, s, now);
    await log(ctx, null, now, {
      kind: "level-home",
      studentId: s._id,
      name: s.name,
      unit: unit.key,
      value: `${l.n} ${got}/${l.max}${aw ? ` a${aw.n}` : ""}`,
    });
    if (retry.length) {
      const right = retry.filter((r) => r.got >= r.max).length;
      await log(ctx, null, now, { kind: "retry-home", studentId: s._id, name: s.name, unit: unit.key, value: `${retry.map((r) => r.q).join(",")} ${right}/${retry.length}` });
    }
    // In class with the app open: his "out of work" clock follows, as for any level.
    if (s.present) await refresh(ctx, s._id, now, await currentSession(ctx, now));
    const all = await xpRows(ctx, s._id);
    // Us (7 Nov 2026): his first level from home ever, days in a row, a whole Stage finished: the owl tells everyone.
    const { streak, kept: shieldKept } = await flameOf(ctx, s._id, all, now);
    await homeMoments(ctx, s._id, homeLevels(all), streak, now);
    if (stageDone(data.levels, m.lv)) await stageMoment(ctx, s._id, unit, unit.grade === OL ? null : unitNumber(unit.code), now);
    // His trophies now (the phone shows the ones this level just earned).
    const trophies = trophiesOf(all, await trophyWorlds(ctx, s), shieldKept);
    // The level's book: the key's working on what he got wrong, and the photos it asks for.
    const book = await bookOf(ctx, s, unit._id, l.n);
    return { results, got, phoneMax, max: l.max, teacher, xp: weekXp(all, now) + (await usNow(ctx, s._id, now)).xp, streak, trophies, book, retry, bonus };
  },
});

/** His flame with the days his shield kept (14 Nov 2026), and those days (his trophies count them too). */
async function flameOf(ctx: QueryCtx, sid: Id<"students">, rows: Doc<"progress">[], now: number) {
  const kept = shieldDays(rows, await walletOf(ctx, sid), now);
  return { streak: streakOf(rows, now, kept), kept };
}

/** A live level's rows older than this are made again (a key fixed, a level marked in class meanwhile). */
const LIVE_FRESH_MS = 6 * 60 * 60_000;
/** His other levels' rows go once they are this old (a level he never finished). */
const LIVE_KEEP_MS = 7 * DAY_MS;

/** The questions of a level he may check now, with their answers (server only): its own, and the ones that came back. */
async function liveKeys(ctx: QueryCtx, s: Doc<"students">, unitId: Id<"units">, n: number): Promise<Record<string, KeyQ>> {
  const out: Record<string, KeyQ> = {};
  if (n < 0) {
    const { lad, sec } = await ladderPlayable(ctx, s, unitId, n);
    for (const q of secQs(sec)) {
      const k = lad.keys.get(q);
      if (k) out[String(q)] = k;
    }
    return out;
  }
  if (n === 0) {
    const { keys, pool } = await redoPlayable(ctx, s, unitId);
    for (const r of pool) out[String(r.q)] = keys.get(r.q)!;
    return out;
  }
  const { data, level: l, keys } = await playable(ctx, s, unitId, n);
  for (let q = l.from; q <= l.to; q++) {
    const k = keys.get(q);
    if (k && !isFree(data, q)) out[String(q)] = k;
  }
  const p = await progressFor(ctx, s._id, unitId, "master");
  for (const r of p ? retryPool(masterState(p), data, keys, l.n) : []) out[String(r.q)] = keys.get(r.q)!;
  return out;
}

/** Where each part's boxes start in a question's typed answers (part after part, as the phone sends them). */
function boxAt(k: KeyQ): number[] {
  const out: number[] = [];
  let at = 0;
  for (const p of k.parts) {
    out.push(at);
    at += p.want?.length ?? 0;
  }
  return out;
}

/** The box numbers of these parts (a sub-question's own Check, 24 Nov 2026: only its boxes are frozen). */
function boxesOfParts(k: KeyQ, ps: number[]): number[] {
  const from = boxAt(k);
  const out: number[] = [];
  for (const pi of ps) {
    const n = k.parts[pi]?.want?.length ?? 0;
    for (let i = 0; i < n; i++) out.push(from[pi] + i);
  }
  return out;
}

/** These parts' marks (a sub-question's Check gives its own marks, never the whole question's). */
const maxOfParts = (k: KeyQ, ps: number[]) => ps.reduce((s, pi) => s + (k.parts[pi]?.m ?? 0), 0);

/**
 * Mark some parts of a question (24 Nov 2026, his "I want immediate feedback ... like other places in the app": a
 * Check at the end of every sub-question, not after the whole question with all its sub-questions). `ok` is per part
 * of the whole question (null where the phone marks nothing, and where the part is not in `ps`: the lock's `ps` says
 * which are marked); `whole` = the phone marked every one of them (else a teacher gives their marks).
 */
function markParts(k: KeyQ, a: string[], ps: number[]): { ok: (boolean[] | null)[]; got: number; whole: boolean } {
  const from = boxAt(k);
  const ok: (boolean[] | null)[] = k.parts.map(() => null);
  let got = 0;
  let whole = true;
  for (const pi of ps) {
    const p = k.parts[pi];
    if (!p) continue;
    const r = p.want ? markPart(p, a.slice(from[pi], from[pi] + p.want.length)) : null;
    if (!r) {
      whole = false;
      continue;
    }
    got += r.got;
    ok[pi] = r.ok;
  }
  return { ok, got, whole };
}

/**
 * One question checked on its own (14 Nov 2026, his "let's build": a win after every question). Marked here with the
 * answer key, once: what he typed is kept and can't be changed (asked again, the same answer comes back), and the
 * level's own Check at the end marks the level from it (`check`), so nothing is saved as his marks before that: XP, the
 * flame and the class's ⌂ come when the level is done, as always.
 * - The level's questions and answers are read once into his row (`familyLive`); each Check after reads that row only.
 * - A question the phone showed with other boxes than the key has (`b`) goes to the teacher whole, as in `check`.
 * - `ps` = one sub-question's parts (24 Nov 2026, his report on the Sakarath books: "they are getting feedback after
 *   the whole question with sub questions ... I want immediate feedback"): only those parts are marked and frozen, the
 *   rest of the question stays his to answer and to check after it. No `ps` = the whole question, as before.
 */
export const checkOne = mutation({
  args: { token, unitId: v.id("units"), n: v.number(), q: v.number(), a: v.array(v.string()), b: v.optional(v.number()), ps: v.optional(v.array(v.number())) },
  handler: async (ctx, args): Promise<FamilyLock> => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    if (!(await checkEach(ctx))) fail("Check this level at its end.");
    if (typedTooLong([{ a: args.a }])) fail("Those answers are too long.");
    const now = Date.now();
    let row = await liveRow(ctx, s._id, args.unitId, args.n);
    const was = row?.done.find((d) => d.q === args.q);
    // The whole question, once: asked again, what he typed then comes back (he saw ✓ or ✗ for it).
    if (was && !args.ps && !was.ps) return lockOf(was);
    if (!row || now - row.at > LIVE_FRESH_MS) {
      // May he play it now? (The same doors as the level itself; a refusal says why.)
      const keys = await liveKeys(ctx, s, args.unitId, args.n);
      if (row) await ctx.db.patch(row._id, { keys, at: now });
      else {
        // A level he left for good: its row goes when he starts another one a week later.
        const mine = await ctx.db
          .query("familyLive")
          .withIndex("by_student", (x) => x.eq("studentId", s._id))
          .collect();
        for (const old of mine) if (now - old.at > LIVE_KEEP_MS) await ctx.db.delete(old._id);
        await ctx.db.insert("familyLive", { studentId: s._id, unitId: args.unitId, n: args.n, at: now, keys, done: [] });
      }
      row = (await liveRow(ctx, s._id, args.unitId, args.n))!;
    }
    let k = (row.keys as Record<string, KeyQ>)[String(args.q)];
    // A question his row doesn't hold: the row was read before the level's doors changed under it (30 Nov 2026, his
    // screenshot: a family that tried the prediction paper's three free questions, then paid, was told "That question
    // is not in this level" on question 6 for six hours). Its keys are read again, through the same doors, once.
    if (!k && row.at !== now) {
      const keys = await liveKeys(ctx, s, args.unitId, args.n);
      await ctx.db.patch(row._id, { keys, at: now });
      row = { ...row, keys, at: now };
      k = keys[String(args.q)];
    }
    if (!k) fail("That question is not in this level.");
    const n = boxCount(k);
    const a = Array.from({ length: Math.min(n, args.a.length) }, (_, i) => args.a[i] ?? "");
    const stale = args.b !== undefined && args.b !== n;
    if (!args.ps && !was?.ps) {
      const r = stale ? { ok: k.parts.map(() => null), got: null, phoneGot: 0 } : markQuestion(k, a);
      const done: LiveDone = { q: args.q, a, b: args.b ?? n, ok: r.ok, got: r.got, phoneGot: r.phoneGot, max: k.max };
      await ctx.db.patch(row._id, { done: [...row.done, done] });
      return lockOf(done);
    }
    // One sub-question of it (24 Nov 2026): its parts are marked and frozen now, the rest wait for their own Check.
    // No `ps` on a question he checked sub-question by sub-question (another phone, with no printed question yet to cut
    // it into steps): the parts still open are marked now, so the whole question is answered.
    const ps = [...new Set(args.ps ?? k.parts.map((_, i) => i))].filter((pi) => Number.isInteger(pi) && pi >= 0 && pi < k.parts.length).sort((x, y) => x - y);
    if (!ps.length) fail("That sub-question is not in this question.");
    const had = was ? (was.ps ?? k.parts.map((_, i) => i)) : [];
    const fresh = ps.filter((pi) => !had.includes(pi));
    // What he has typed now, with the parts he checked before frozen as they were.
    const mine = Array.from({ length: n }, (_, i) => a[i] ?? "");
    for (const i of boxesOfParts(k, had)) mine[i] = was?.a[i] ?? "";
    const covered = [...new Set([...had, ...fresh])].sort((x, y) => x - y);
    const full = covered.length >= k.parts.length;
    const all = stale ? null : markParts(k, mine, covered);
    const one = stale ? null : markParts(k, mine, fresh.length ? fresh : ps);
    const done: LiveDone = {
      q: args.q,
      a: mine,
      b: args.b ?? n,
      ok: all ? all.ok : k.parts.map(() => null),
      got: all && all.whole ? all.got : null,
      phoneGot: all ? all.got : 0,
      max: full ? k.max : maxOfParts(k, covered),
      ...(full ? {} : { ps: covered }),
    };
    if (fresh.length) await ctx.db.patch(row._id, { done: [...row.done.filter((d) => d.q !== args.q), done] });
    return {
      ...lockOf(done),
      // What this Check marked: the sheet answers him for this sub-question alone, never the whole question so far.
      now: {
        ps: fresh.length ? fresh : ps,
        ok: one ? one.ok : k.parts.map(() => null),
        got: one && one.whole ? one.got : null,
        phoneGot: one ? one.got : 0,
        max: maxOfParts(k, fresh.length ? fresh : ps),
      },
    };
  },
});

/**
 * The redo checked (n = 0, 10 Nov 2026, his rule: below 75 % the next Stage waits for the explanation): each question
 * he tried again, once. Right = explained (`x`: Evaluation skips it, the gate counts it); wrong = only the class can
 * explain it now. His first marks stay his score (Progress, the reports); the marks he won back are XP (`xpItems`), as
 * for a question that came back in a level.
 */
async function checkRedo(
  ctx: MutationCtx,
  s: Doc<"students">,
  args: { unitId: Id<"units">; typed: { q: number; a: string[]; b?: number }[] },
  now: number,
) {
  const { data, keys, pool } = await redoPlayable(ctx, s, args.unitId);
  if (typedTooLong(args.typed)) {
    fail("Those answers are too long.");
  }
  const typed = new Map(args.typed.map((t) => [t.q, t.a]));
  const shown = new Map(args.typed.map((t) => [t.q, t.b]));
  const unit = (await ctx.db.get(args.unitId))!;
  const progress = await ensureProgress(ctx, s._id, unit._id, "master", now);
  const m = copy(masterState(progress));
  const results: FamilyResult[] = [];
  const retry: { q: number; max: number; got: number; from: number; ok: (boolean[] | null)[] }[] = [];
  let got = 0;
  let max = 0;
  let bonus = 0;
  for (const r of pool) {
    const k = keys.get(r.q)!;
    // Only the ones his screen showed, with the same boxes: the others stay for another try.
    if (!typed.has(r.q) || (shown.get(r.q) !== undefined && shown.get(r.q) !== boxCount(k))) continue;
    const res = markQuestion(k, (typed.get(r.q) ?? []).slice(0, boxCount(k)));
    const again = res.got ?? 0;
    bonus += secondTry(m, data, r.q, k.max, again, now, wrongParts(k, res.parts));
    results.push({ q: r.q, max: k.max, ok: res.ok, got: again, phoneGot: again });
    retry.push({ q: r.q, max: k.max, got: again, from: r.from, ok: res.ok });
    got += again;
    max += k.max;
  }
  if (!results.length) fail("உன் விடைகள் வரவில்லை. மீண்டும் முயற்சி செய்.");
  await ctx.db.patch(progress._id, { m, updatedAt: now });
  const right = retry.filter((r) => r.got >= r.max).length;
  await log(ctx, null, now, { kind: "retry-home", studentId: s._id, name: s.name, unit: unit.key, value: `${retry.map((r) => r.q).join(",")} ${right}/${retry.length}` });
  const all = await xpRows(ctx, s._id);
  const { streak, kept: shieldKept } = await flameOf(ctx, s._id, all, now);
  const trophies = trophiesOf(all, await trophyWorlds(ctx, s), shieldKept);
  // The reveal's ring = his marks on the redo; its XP line = only the half marks he won back (`bonus`, the phone: n = 0).
  return { results, got, phoneMax: max, max, teacher: [], xp: weekXp(all, now) + (await usNow(ctx, s._id, now)).xp, streak, trophies, book: null, retry: [], bonus, redo: { right, of: retry.length, gate: gateOf(m, data, keys) } };
}

/**
 * A ladder section checked at home, once: marked with the ladder's key (1 mark a part) and written into the class's
 * circles, as Correction would (his answer, 4 Nov 2026: "marks from the phone go into the class's ladder circles"): his
 * own question right = ✓, wrong = ✗ (Evaluation explains it); a teacher question right = taught (he learned it), wrong =
 * left for Theory. A circle the class already marked stays. What the phone can't mark stays for the corrector, on paper.
 */
async function checkLadder(
  ctx: MutationCtx,
  s: Doc<"students">,
  args: { unitId: Id<"units">; n: number; typed: { q: number; a: string[]; b?: number }[] },
  now: number,
) {
  const { lad, sec } = await ladderPlayable(ctx, s, args.unitId, args.n);
  if (typedTooLong(args.typed)) {
    fail("Those answers are too long.");
  }
  const typed = new Map(args.typed.map((t) => [t.q, t.a]));
  const shown = new Map(args.typed.map((t) => [t.q, t.b]));
  const unit = (await ctx.db.get(args.unitId))!;
  const progress = await ensureProgress(ctx, s._id, unit._id, "fighter", now);
  if (progress.lh?.[sec.id]) fail("This level is already marked.");
  const marks = { ...progress.marks };
  const results: FamilyResult[] = [];
  const teacher: number[] = [];
  let got = 0;
  let max = 0;
  let phoneMax = 0;
  for (const q of secQs(sec)) {
    const k = lad.keys.get(q);
    if (!k) continue;
    max += k.max;
    if (shown.get(q) !== undefined && shown.get(q) !== boxCount(k)) {
      results.push({ q, max: k.max, ok: k.parts.map(() => null), got: null, phoneGot: 0 });
      teacher.push(q);
      continue;
    }
    const r = markQuestion(k, (typed.get(q) ?? []).slice(0, boxCount(k)));
    results.push({ q, max: k.max, ok: r.ok, got: r.got, phoneGot: r.phoneGot });
    if (r.got === null) {
      teacher.push(q);
      got += r.phoneGot;
      phoneMax += k.parts.filter((p) => p.want).reduce((a, p) => a + p.m, 0);
      continue;
    }
    got += r.got;
    phoneMax += k.max;
    if (marks[String(q)]) continue; // the class marked it: its mark stays
    const right = r.got >= k.max;
    if (sec.teach.includes(q)) {
      if (right) marks[String(q)] = { s: "taught", t: now };
    } else marks[String(q)] = right ? { s: "right", t: now } : { s: "wrong", n: 1, t: now };
  }
  // q: the section's questions (7 Nov 2026), so a class mark in it never counts as XP twice (lib/family.ts xpItems).
  await ctx.db.patch(progress._id, { marks, lh: { ...(progress.lh ?? {}), [sec.id]: { t: now, got, max, q: secQs(sec) } }, updatedAt: now });
  await log(ctx, null, now, { kind: "ladder-home", studentId: s._id, name: s.name, unit: unit.key, value: `${sec.id} ${got}/${max}` });
  if (s.present) await refresh(ctx, s._id, now, await currentSession(ctx, now));
  const all = await xpRows(ctx, s._id);
  const { streak, kept: shieldKept } = await flameOf(ctx, s._id, all, now);
  await homeMoments(ctx, s._id, homeLevels(all), streak, now);
  const trophies = trophiesOf(all, await trophyWorlds(ctx, s), shieldKept);
  return { results, got, phoneMax, max, teacher, xp: weekXp(all, now) + (await usNow(ctx, s._id, now)).xp, streak, trophies, book: null, retry: [], bonus: 0 };
}

// ---- His levels checked at home: the book, photos, the teacher's answers (4 Nov 2026) ----

/** A level he checked at home, question by question (his marks, solutions where he lost marks, photos, answers). */
export const book = query({
  args: { token, unitId: v.id("units"), n: v.number() },
  handler: async (ctx, args): Promise<LevelBook> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    const b = await bookOf(ctx, s, args.unitId, args.n);
    if (!b) fail("This level isn't marked on the phone.");
    return b;
  },
});

/** An address to upload one photo to (the phone sends it there, then `photoSend`). */
export const photoUrl = mutation({
  args: { token },
  handler: async (ctx, args): Promise<string> => {
    const f = await familyOf(ctx, args.token);
    if (!f) fail(FAMILY_SIGNED_OUT);
    // A paid online family sends photos like a class student (30 Nov 2026, his answer); a trial one is asked to pay.
    if (f.student.online && !onlinePaid(f.student)) fail(ONLINE_TRIAL);
    const day = slDayNo(Date.now());
    const asked = f.device.phDay === day ? (f.device.phN ?? 0) : 0;
    if (asked >= PHOTO_URLS_PER_DAY) fail("இன்றைக்கு போதுமான படங்கள் அனுப்பினாய். நாளை தொடர்.");
    await ctx.db.patch(f.device._id, { phDay: day, phN: asked + 1 });
    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * 1–3 uploaded photos for one question of a level he checked at home: a part only a teacher can mark (not marked yet).
 * Sending again replaces the photos until she has answered. `working` (his working on a wrong answer) is refused since
 * 10 Nov 2026 (kept in the arguments for a phone that hasn't updated yet).
 */
export const photoSend = mutation({
  args: {
    token,
    unitId: v.id("units"),
    n: v.number(),
    q: v.number(),
    kind: v.union(v.literal("part"), v.literal("working")),
    files: v.array(v.id("_storage")),
    /** His words back to a teacher's message (7 Nov 2026): with new photos, or alone. */
    text: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, ONLINE_PAID);
    const now = Date.now();
    if (args.kind === "working") fail("தவறிய கேள்விக்குப் படம் தேவையில்லை: வகுப்பில் விளக்கம் கிடைக்கும்.");
    const row = await ctx.db
      .query("homePhotos")
      .withIndex("by_student", (x) => x.eq("studentId", s._id).eq("unitId", args.unitId).eq("n", args.n).eq("q", args.q))
      .filter((x) => x.eq(x.field("kind"), args.kind))
      .first();
    // Answering her message: a new photo, his words, or both (his first photo stays for her).
    const answering = row?.state === "ask";
    const text = answering ? (args.text ?? "").trim() : "";
    if (text.length > REASON_MAX) fail(`${REASON_MAX} எழுத்துகளுக்குள் எழுது.`);
    if (args.files.length > PHOTO_MAX || new Set(args.files).size !== args.files.length || (args.files.length < 1 && !text)) {
      fail(answering ? "ஒரு படம் எடு, அல்லது உன் விடையை எழுது." : `ஒரு கேள்விக்கு 1 முதல் ${PHOTO_MAX} படங்கள்.`);
    }
    const b = await bookOf(ctx, s, args.unitId, args.n);
    const q = b?.qs.find((x) => x.q === args.q);
    if (!b || !q) fail("This question isn't in a level you checked on the phone.");
    // His paper was corrected in class (6 Nov 2026): no photo needed; the explanation is in class.
    if (b.hc) fail("வகுப்பில் ஏற்கனவே திருத்தப்பட்டது: படம் தேவையில்லை.");
    const kind: PhotoKind = args.kind;
    if (kind === "part" && (q.teach === 0 || q.got !== null)) fail("This question doesn't need a photo.");
    for (const id of args.files) {
      const meta = await ctx.db.system.get(id);
      if (!meta) fail("A photo didn't arrive. Take it again.");
      // (Refused files are left to the hourly sweep: a delete here would be undone with the refusal.)
      if (meta.size > PHOTO_BYTES || !(meta.contentType ?? "").startsWith("image/")) fail("That photo is too big. Take it again.");
    }
    if (row?.state === "done") fail("உன் ஆசிரியர் ஏற்கனவே இதைப் பார்த்துவிட்டார்.");
    // His typed reason is what the teacher reads for this part (no photo for it), unless she asked him about it (12 Nov
    // 2026): then his words (or a photo of his paper) answer her.
    if (row?.said && !answering) fail("This question doesn't need a photo.");
    if (row && answering) {
      // The new photos first, then the ones she already saw (3 at most; the oldest beyond go).
      const files = [...args.files, ...row.files.filter((f) => !args.files.includes(f))];
      for (const old of files.slice(PHOTO_MAX)) await ctx.storage.delete(old);
      await ctx.db.patch(row._id, { files: files.slice(0, PHOTO_MAX), at: now, state: "waiting", reply: text || undefined, seen: undefined });
    } else if (row) {
      for (const old of row.files) if (!args.files.includes(old)) await ctx.storage.delete(old);
      await ctx.db.patch(row._id, { files: args.files, at: now, state: "waiting", why: undefined, note: undefined, seen: undefined, gone: undefined });
      // The AI's automatic mode (16 Nov 2026): checked as it arrives (never his answer to a teacher's message: hers).
      await queueAuto(ctx, row._id);
    } else {
      await queueAuto(ctx, await ctx.db.insert("homePhotos", { studentId: s._id, unitId: args.unitId, n: args.n, q: args.q, kind, files: args.files, at: now, state: "waiting" }));
    }
    return true;
  },
});

/** He opened the teacher's answers on this level: they are no longer new. */
export const seen = mutation({
  args: { token, unitId: v.id("units"), n: v.number() },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    const now = Date.now();
    const rows = await ctx.db
      .query("homePhotos")
      .withIndex("by_student", (x) => x.eq("studentId", s._id).eq("unitId", args.unitId).eq("n", args.n))
      .collect();
    for (const r of rows) if (r.state !== "waiting" && !r.seen) await ctx.db.patch(r._id, { seen: now });
    return true;
  },
});

/**
 * The race as the phone gets it: when the week began, who he is (`you`), his grade, and everyone (convex/lib/race.ts).
 * `top`, `me`, `count`: the race as phones from before 7 Nov 2026 read it (his grade's first 10 with XP, his row, how
 * many), until they load the new version (they do by themselves: src/appVersion.ts). Remove after 21 Nov 2026.
 */
export type FamilyBoard = {
  since: number;
  you: string;
  grade: number | null;
  rows: RaceRow[];
  /** The coins each grade's weekly #1 wins on Monday (11 Nov 2026; 0 = none). Missing on a server from before. */
  wc?: number;
  top: BoardRow[];
  me: BoardRow | null;
  count: number;
};

/** A row of the race as phones from before 7 Nov 2026 read it. */
export type BoardRow = { name: string; xp: number; rank: number; me: boolean; pic?: string; bday?: boolean };

/** The old race (his grade, ranked) from the new rows, for phones still on the old version. */
function oldBoard(rows: RaceRow[], you: string, grade: number | null): Pick<FamilyBoard, "top" | "me" | "count"> {
  const mine = rows.filter((r) => r.g !== null && r.g === grade).sort((a, b) => b.xp - a.xp || a.n.localeCompare(b.n));
  const out: BoardRow[] = [];
  mine.forEach((r, i) => {
    const rank = i > 0 && r.xp === mine[i - 1].xp ? out[i - 1].rank : i + 1;
    out.push({ name: r.n, xp: r.xp, rank, me: r.id === you, ...(r.pic ? { pic: r.pic } : {}), ...(r.bd ? { bday: true } : {}) });
  });
  return { top: out.filter((r) => r.xp > 0).slice(0, 10), me: out.find((r) => r.me) ?? null, count: out.length };
}

/**
 * The race (7 Nov 2026, his voice note): every student of ARISTORA, joined the app or not (first name and initial, as
 * in class), with XP from class and home this week, yesterday's (the moves) and last week's (the crowns). The phone
 * makes both lists, his grade and the whole ARISTORA, and the grade cup. From the race rows kept ready: one small row
 * per student (convex/lib/raceRows.ts).
 */
export const board = query({
  args: { token },
  handler: async (ctx, args): Promise<FamilyBoard> => {
    const me = await familyViewer(ctx, args.token);
    const now = Date.now();
    const rows = await raceList(ctx, !!me.demo, now);
    const grade = me.grade ?? null;
    return { since: slWeekStart(now), you: me._id, grade, rows, wc: await weekCoinsOf(ctx), ...oldBoard(rows, me._id, grade) };
  },
});

/** A classmate's profile (7 Nov 2026, his answers: every profile can be opened; "Everything"). */
export type FamilyMate = {
  id: string;
  name: string;
  grade: number | null;
  /** His photo's key (the teachers said OK, his family shows it), and 🎂 today. */
  pic: string | null;
  bday: boolean;
  /** An online student (30 Nov 2026: a paid O/L book family's): no class badge beside his name. */
  online?: true;
  xp: number;
  total: number;
  streak: { days: number; today: boolean };
  best: number;
  week: boolean[];
  levelsDone: number;
  trophies: Trophy[];
  /** Weeks he won: in his grade, in ARISTORA (👑). */
  wins: { g: number; a: number };
  /** Cheers this week, and whether this phone's child cheered him today. */
  cheers: { n: number; mine: boolean };
  /** The owner's switch (Settings → Race): false = no marks here (% right, questions, the report's marks). */
  marks: boolean;
  p: FamilyProfile;
  /** May the one looking message him (8 Nov 2026: his boy / girl rule; a teacher always)? Missing on a server from before. */
  dm?: boolean;
  /** His place in his grade's all-time list, of how many, and the GOAT (11 Nov 2026). Missing on a server from before. */
  ever?: { place: number | null; of: number; goat: boolean };
  /** Online, studying (and the Stage), last seen (12 Nov 2026; the day only for a classmate): while the owner's switch is on. */
  seen?: Seen;
};

/** His profile's numbers (the map, his months, his report): his own Me and a classmate's profile. */
async function profileOf(ctx: QueryCtx, s: Doc<"students">, rows: Doc<"progress">[], worlds: World[], now: number): Promise<FamilyProfile> {
  const today = slDayNo(now);
  // The map starts on a Monday, 12 weeks ago; the months reach back to the 1st of the month two months ago.
  const monday = slDayNo(slWeekStart(now));
  const mapFrom = monday - (HEAT_WEEKS - 1) * 7;
  const old = monthLinesFrom(now);
  const from = Math.min(mapFrom * DAY_MS - SL_OFFSET_MS, old);
  const visits = await ctx.db
    .query("attendance")
    .withIndex("by_student", (q) => q.eq("studentId", s._id).gte("inAt", from))
    .collect();
  const first = await ctx.db
    .query("attendance")
    .withIndex("by_student", (q) => q.eq("studentId", s._id))
    .first();
  let since = first ? slDayNo(first.inAt) : null;
  for (const d of levelDays(rows)) since = since === null ? d : Math.min(since, d);
  const dayList = [...new Set(visits.map((v) => v.day))].sort();
  return {
    today,
    since,
    days: heatDays(rows, visits, mapFrom),
    months: monthLines(rows, visits, now),
    usual: usualDays(dayList, now),
    last: dayList.length ? dayList[dayList.length - 1] : null,
    stages: stageLines(worlds, rows),
  };
}

/** The marks taken out of a profile (the owner's switch off): his questions, his Stages' marks. */
function withoutMarks(p: FamilyProfile): FamilyProfile {
  const q = { right: 0, learned: 0, toLearn: 0 };
  return { ...p, months: p.months.map((m) => ({ ...m, ...q })), stages: p.stages.map((s) => ({ ...s, ...q, got: 0, max: 0 })) };
}

/** Cheers he got this week (newest first). */
async function cheersOf(ctx: QueryCtx, sid: Id<"students">, now: number) {
  return await ctx.db
    .query("cheers")
    .withIndex("by_to", (q) => q.eq("to", sid).gte("at", slWeekStart(now)))
    .order("desc")
    .collect();
}

/**
 * A Stage's road for him (14 Nov 2026, the idea picture 08): his classmates on the Level he is on and the Levels ahead
 * (never behind him: nobody is shown as last, and nobody's place behind reaches another phone), by the Level they are
 * on (`n`; past the last Level = finished); and the road's chests (convex/lib/quests.ts). From the race parts' spots:
 * small rows, never their progress.
 */
export type FamilyRoad = {
  mates: { n: number; c: number; f: { id: string; n: string; pic?: string }[] }[];
  chests: RoadChest[];
  /** A road chest's coins (the owner's; 0 = no road chests). */
  rc: number;
};

/** Faces shown on one Level of the road (the rest are a number). */
const ROAD_FACES = 3;

export const road = query({
  args: { token, unitId: v.string() },
  handler: async (ctx, args): Promise<FamilyRoad> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    const unitId = ctx.db.normalizeId("units", args.unitId);
    if (!unitId) return { mates: [], chests: [], rc: 0 };
    const m = masterState(await progressFor(ctx, s._id, unitId, "master"));
    const on = levelOn(m);
    const set = await chestSet(ctx);
    // The road's chests: after every 3rd Level of its workbook (never the last), opened or not.
    const book = await bookFor(ctx, unitId, "master");
    const levels = book && book.data.kind === "master" ? book.data.levels.map((l) => l.n) : [];
    const opened = new Map<number, number>();
    for (const c of await ctx.db
      .query("chests")
      .withIndex("by_sid", (q) => q.eq("sid", s._id).eq("u", unitId))
      .collect())
      opened.set(c.n, c.c);
    const chests: RoadChest[] = set.r > 0 || opened.size ? roadChestLevels(levels).map((n) => (opened.has(n) ? { n, s: "open" as const, c: opened.get(n) } : { n, s: roadChestState(m, n) })) : [];
    // Classmates at his Level and ahead, in his world (a demo student sees demo students).
    const demo = !!s.demo || !!s.test;
    const by = new Map<number, FamilyRoad["mates"][number]>();
    for (const p of await ctx.db
      .query("raceParts")
      .withIndex("by_u", (q) => q.eq("u", unitId))
      .collect()) {
      if (p.sid === s._id || p.on === undefined || p.on < on) continue;
      const r = await raceRowOf(ctx, p.sid);
      if (!r || r.gone || r.demo !== demo) continue;
      const g = by.get(p.on) ?? { n: p.on, c: 0, f: [] };
      g.c++;
      if (g.f.length < ROAD_FACES) g.f.push({ id: p.sid, n: r.n.split(" ")[0], ...(r.pic ? { pic: r.pic } : {}) });
      by.set(p.on, g);
    }
    return { mates: inApp(s) ? [...by.values()].sort((a, b) => a.n - b.n) : [], chests, rc: set.r };
  },
});

/**
 * A classmate's profile: anyone of ARISTORA (the real class; a demo phone sees the demo class), as the race shows him.
 * Everything his own Me shows but his account (his answers: "Everything"); his marks only while the owner's switch is on.
 */
export const mate = query({
  args: { token, id: v.string() },
  handler: async (ctx, args): Promise<FamilyMate> => {
    const me = await familyViewer(ctx, args.token);
    const id = ctx.db.normalizeId("students", args.id);
    const s = id ? await ctx.db.get(id) : null;
    if (!s || !inApp(s) || !!s.demo !== !!me.demo || !!s.test !== !!me.test) fail("This student isn't in the race.");
    const out = await mateOf(ctx, s, me._id, await mateMarksOn(ctx));
    const dm = (await usCfg(ctx)).open && mayMessage({ k: "s", id: me._id, ...(me.sex ? { sex: me.sex } : {}), demo: !!me.demo || !!me.test }, { k: "s", id: s._id, ...(s.sex ? { sex: s.sex } : {}), demo: !!s.demo || !!s.test });
    const seen = (await seenOn(ctx)) ? { seen: await seenOf(ctx, s._id, s._id === me._id) } : {};
    return { ...out, dm, ...seen };
  },
});

/**
 * A student's profile as the race opens it: for a classmate (`from`: whether his phone's child cheered him today; his
 * marks only while the owner's switch is on) or for a teacher in the class app's Us tab (7 Nov 2026: `from` null, his
 * marks always: teachers see them in class anyway).
 */
export async function mateOf(ctx: QueryCtx, s: Doc<"students">, from: Id<"students"> | null, marks: boolean): Promise<FamilyMate> {
  const now = Date.now();
  const rows = await xpRows(ctx, s._id);
  const worlds = await worldsOf(ctx, s);
  const days = levelDays(rows);
  const race = await ctx.db
    .query("raceRows")
    .withIndex("by_sid", (q) => q.eq("sid", s._id))
    .first();
  const cheers = await cheersOf(ctx, s._id, now);
  const p = await profileOf(ctx, s, rows, worlds, now);
  const total = xpSince(rows, 0) + (race?.us ? numsAt(race.us, now).tot : 0);
  const ev = await everOf(ctx, s, now);
  // His flame as on his own phone: the days his shield kept count (14 Nov 2026).
  const kept = shieldDays(rows, await walletOf(ctx, s._id), now);
  return {
    id: s._id,
    name: s.name,
    grade: s.grade ?? null,
    pic: s.photo && !s.photoHide ? s.photo.id : null,
    bday: isBirthday(s.bday, now),
    // An online student (30 Nov 2026): no class badge beside his name.
    ...(s.online ? { online: true as const } : {}),
    // XP from Us too (8 Nov 2026): his race row's Us part, as on his own phone.
    xp: weekXp(rows, now) + (race?.us ? numsAt(race.us, now).xp : 0),
    total,
    streak: streakOf(rows, now, kept),
    best: bestStreak(new Set([...days, ...kept])),
    week: weekDays(days, now),
    levelsDone: levelsSince(rows, 0),
    trophies: trophiesOf(rows, await trophyWorlds(ctx, s, worlds), kept),
    wins: { g: race?.w ?? 0, a: race?.wa ?? 0 },
    ...(ev.ever ? { ever: ev.ever } : {}),
    cheers: { n: cheers.length, mine: !!from && cheers.some((c) => c.from === from && c.day === slDayNo(now)) },
    marks,
    p: marks ? p : withoutMarks(p),
  };
}

/** Cheers one phone's child may give in a day (one per classmate). */
export const CHEERS_PER_DAY = 30;

/** 👏 a classmate (one tap, no words): once a day per classmate; never himself. */
export const cheer = mutation({
  args: { token, id: v.string() },
  handler: async (ctx, args) => {
    const me = await familyActor(ctx, args.token);
    const id = ctx.db.normalizeId("students", args.id);
    const s = id ? await ctx.db.get(id) : null;
    if (!s || !inApp(s) || !!s.demo !== !!me.demo || !!s.test !== !!me.test) fail("This student isn't in the race.");
    if (s._id === me._id) fail("Cheer a classmate: not yourself!");
    const now = Date.now();
    const day = slDayNo(now);
    const mine = await ctx.db
      .query("cheers")
      .withIndex("by_from", (q) => q.eq("from", me._id).eq("day", day))
      .collect();
    if (!mine.some((c) => c.to === s._id)) {
      if (mine.length >= CHEERS_PER_DAY) fail("That's a lot of cheers today: more tomorrow!");
      await ctx.db.insert("cheers", { to: s._id, from: me._id, name: me.name, at: now, day });
    }
    return { n: (await cheersOf(ctx, s._id, now)).length, mine: true };
  },
});

export type FamilyQuestions = {
  /** The book's CSS (once per World: the phone asks without it after the first level). */
  css: string | null;
  /** The level's questions as printed (only those in the app). */
  qs: { q: number; html: string }[];
};

/**
 * A level's questions as printed (his voice note, 3 Nov 2026: new students have no book yet). His own book's pages:
 * only a World open to him, never the answers (those live in `keys`, which this never reads). Shown in a shadow root
 * after cleaning (src/questionView.ts); the server stored them clean (convex/lib/questions.ts).
 */
export const questions = query({
  args: { token, unitId: v.id("units"), n: v.number(), css: v.optional(v.boolean()) },
  handler: async (ctx, args): Promise<FamilyQuestions> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    const world = (await worldsOf(ctx, s)).find((w) => w.unitId === args.unitId);
    if (!world) fail("This Stage is not on your map.");
    // A trial family (29 Nov 2026): never the pages it hasn't paid for (the prediction paper's after Level 1).
    if (world.pay || world.levels.find((l) => l.n === args.n)?.pay) fail(PAY_LOCKED);
    if (!world.open) fail("This Stage is locked. Finish the Stage before it.");
    const book = await bookFor(ctx, args.unitId, "master");
    if (!book) fail("This Stage has no levels yet.");
    if (args.n < 0) return await ladderQuestions(ctx, args.unitId, book, args.n, args.css !== false);
    const level = asMaster(book).levels.find((l) => l.n === args.n);
    if (!level) fail("That level is not in this Stage.");
    const qs: FamilyQuestions["qs"] = [];
    // The questions that come back in this level (from an earlier level of the same Stage) are printed too (4 Nov
    // 2026: the phone said "not in the phone yet" on a ↻ question): the same pool `level` adds.
    const want: number[] = [];
    // The prediction paper's taste (29 Nov 2026): a trial family reads its first PRED_FREE questions and no more —
    // the printed questions are the paper, so this is the same door as `playable`'s, closed on the same question.
    const last = world.pp && s.online && s.trial ? Math.min(level.to, level.from + PRED_FREE - 1) : level.to;
    for (let q = level.from; q <= last; q++) want.push(q);
    const p = await progressFor(ctx, s._id, args.unitId, "master");
    const key = p ? await keyRow(ctx, args.unitId, "master") : null;
    if (p && key) {
      const data = asMaster(book);
      for (const r of retryPool(masterState(p), data, await phoneKeyFor(ctx, args.unitId, data, key.answers), args.n)) want.push(r.q);
    }
    for (const q of want) {
      const r = await ctx.db
        .query("questions")
        .withIndex("by_book", (x) => x.eq("unitId", args.unitId).eq("stage", "master").eq("q", q))
        .first();
      if (r) qs.push({ q, html: r.html });
    }
    let css: string | null = null;
    if (args.css !== false) {
      const row = await ctx.db
        .query("bookCss")
        .withIndex("by_book", (x) => x.eq("unitId", args.unitId).eq("stage", "master"))
        .first();
      css = row?.css ?? null;
    }
    return { css, qs };
  },
});

/** A ladder section's questions as printed (the theory book's pages) and that book's CSS. */
async function ladderQuestions(ctx: QueryCtx, unitId: Id<"units">, master: Doc<"books">, n: number, withCss: boolean): Promise<FamilyQuestions> {
  const sec = (await ladderOf(ctx, unitId, master))?.secs[-n - 1];
  if (!sec) fail("That level is not in this Stage.");
  const qs: FamilyQuestions["qs"] = [];
  for (const q of secQs(sec)) {
    const r = await ctx.db
      .query("questions")
      .withIndex("by_book", (x) => x.eq("unitId", unitId).eq("stage", "fighter").eq("q", q))
      .first();
    if (r) qs.push({ q, html: r.html });
  }
  let css: string | null = null;
  if (withCss) {
    const row = await ctx.db
      .query("bookCss")
      .withIndex("by_book", (x) => x.eq("unitId", unitId).eq("stage", "fighter"))
      .first();
    css = row?.css ?? null;
  }
  return { css, qs };
}

/** Words per feedback, and how many one phone may send in a day (Sri Lanka day). */
export const FEEDBACK_TEXT_MAX = 600;
export const FEEDBACK_PER_DAY = 5;

/**
 * A few words to ARISTORA (his voice note, 3 Nov 2026: "the most important feature: get the feedback and improve us").
 * A face (1 = very unhappy … 5 = very happy) and/or words, about the class, the teachers, the questions, the app or
 * anything. With his name (the default), or without it: then only his grade is kept, and no history line is written.
 * The owner and people with Feedback (Settings → People) read it in Settings → Feedback.
 */
export const feedback = mutation({
  args: {
    token,
    mood: v.optional(v.number()),
    topic: v.optional(feedbackTopic),
    text: v.optional(v.string()),
    named: v.boolean(),
  },
  handler: async (ctx, args) => {
    const f = await familyOf(ctx, args.token);
    if (!f) fail(FAMILY_SIGNED_OUT);
    if (onlineClosed(f.student)) fail(ONLINE_CLOSED);
    const { device, student: s } = f;
    const now = Date.now();
    const text = (args.text ?? "").trim();
    if (text.length > FEEDBACK_TEXT_MAX) fail(`Please keep it under ${FEEDBACK_TEXT_MAX} letters.`);
    if (args.mood !== undefined && !(Number.isInteger(args.mood) && args.mood >= 1 && args.mood <= 5)) fail("Pick one of the faces.");
    if (args.mood === undefined && !text) fail("Pick a face or write a few words.");
    // A few a day from one phone: enough to say anything, too few to flood the owner.
    const day = slDayNo(now);
    const sent = device.fbDay === day ? (device.fbN ?? 0) : 0;
    if (sent >= FEEDBACK_PER_DAY) fail("Thank you! That's enough for today: send more tomorrow.");
    await ctx.db.patch(device._id, { fbDay: day, fbN: sent + 1 });
    await ctx.db.insert("familyFeedback", {
      at: now,
      ...(typeof s.grade === "number" ? { grade: s.grade } : {}),
      ...(args.mood !== undefined ? { mood: args.mood } : {}),
      ...(args.topic ? { topic: args.topic } : {}),
      ...(text ? { text } : {}),
      ...(args.named ? { studentId: s._id, name: s.name } : {}),
    });
    return true;
  },
});

// ---- His classes: the schedule, this week, recent classes, and one day's timeline (3 Nov 2026) ----

export type ClassDay = { day: string; inAt: number; outAt: number | null; levels: number; teachers: string[] };

export type FamilyClasses = {
  /** His grade's class hours, Monday first (Settings → Class hours; null = no class that day). */
  hours: Hours;
  /** The weekdays he usually comes (Monday = 0), from the last 4 weeks. */
  usual: number[];
  /** This week, Monday to Sunday: his first sign-in and last sign-out each day (null = he didn't come). */
  week: { day: string; inAt: number | null; outAt: number | null }[];
  /** His last 10 class days, newest first: when, how many levels, which teachers he sat with. */
  recent: ClassDay[];
  /** In class now: since when (null = not in class). */
  inClass: number | null;
};

/** His schedule and his recent classes (the Home tab). */
export const classes = query({
  args: { token },
  handler: async (ctx, args): Promise<FamilyClasses> => {
    const s = await familyViewer(ctx, args.token);
    const now = Date.now();
    const today = slDayNo(now);
    const since = (today - 60) * DAY_MS - SL_OFFSET_MS;
    const visits = await ctx.db
      .query("attendance")
      .withIndex("by_student", (q) => q.eq("studentId", s._id).gte("inAt", since))
      .collect();
    const calls = (await ctx.db
      .query("calls")
      .withIndex("by_student_at", (q) => q.eq("studentId", s._id).gte("createdAt", since))
      .collect()).filter((c) => c.arrivedAt !== undefined && !c.test);
    const rows = await masterRows(ctx, s._id);
    const byDay = new Map<string, { inAt: number; outAt: number | null }>();
    for (const v of visits.sort((a, b) => a.inAt - b.inAt)) {
      const d = byDay.get(v.day);
      const out = v.outAt ?? null;
      if (!d) byDay.set(v.day, { inAt: v.inAt, outAt: out });
      else d.outAt = d.outAt === null || out === null ? null : Math.max(d.outAt, out);
    }
    const monday = slDayNo(slWeekStart(now));
    const week = Array.from({ length: 7 }, (_, i) => {
      const day = slDay((monday + i) * DAY_MS - SL_OFFSET_MS + 60_000);
      const d = byDay.get(day);
      return { day, inAt: d?.inAt ?? null, outAt: d?.outAt ?? null };
    });
    const recent: ClassDay[] = [...byDay.entries()]
      .sort((a, b) => b[1].inAt - a[1].inAt)
      .slice(0, 10)
      .map(([day, d]) => {
        const from = dayNoOf(day) * DAY_MS - SL_OFFSET_MS;
        const to = from + DAY_MS;
        let levels = 0;
        for (const r of rows) {
          for (const lv of Object.values(r.m?.lv ?? {})) {
            const m = levelMoment(lv, from, to);
            if (m && m.how !== "home") levels++;
          }
        }
        const teachers = [...new Set(calls.filter((c) => c.arrivedAt! >= from && c.arrivedAt! < to && c.teacher).map((c) => c.teacher!))];
        return { day, inAt: d.inAt, outAt: d.outAt, levels, teachers };
      });
    const open = s.present ? visits.filter((v) => v.outAt === undefined).sort((a, b) => b.inAt - a.inAt)[0] : undefined;
    return {
      hours: await hoursOf(ctx, s.grade),
      usual: usualDays([...byDay.keys()], now),
      week,
      recent,
      inClass: open?.inAt ?? null,
    };
  },
});

/** How far back a day can be opened: Home's days and the profile's map of 12 weeks. */
export const DAY_BACK = 90;

/** One day of his (the last 90 days): sign-in, levels in class and at home, time with each teacher, sign-out. */
export const day = query({
  args: { token, day: v.string() },
  handler: async (ctx, args): Promise<{ day: string; items: DayItem[] }> => {
    const s = await familyViewer(ctx, args.token);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(args.day)) fail("That day isn't a date.");
    const no = dayNoOf(args.day);
    const today = slDayNo(Date.now());
    if (!(no <= today && no > today - DAY_BACK)) fail(`Only the last ${DAY_BACK} days.`);
    const from = no * DAY_MS - SL_OFFSET_MS;
    const to = from + DAY_MS;
    const items: DayItem[] = [];
    const visits = await ctx.db
      .query("attendance")
      .withIndex("by_student", (q) => q.eq("studentId", s._id).gte("inAt", from).lt("inAt", to))
      .collect();
    for (const v of visits) {
      items.push({ k: "in", at: v.inAt });
      if (v.outAt !== undefined) items.push({ k: "out", at: v.outAt });
    }
    const rows = await masterRows(ctx, s._id);
    const unitOf = new Map<string, { no: number; ta: string; max: Map<number, number> }>();
    const unitInfo = async (unitId: Id<"units">) => {
      const hit = unitOf.get(unitId);
      if (hit) return hit;
      const u = await ctx.db.get(unitId);
      const book = await bookFor(ctx, unitId, "master");
      const max = new Map<number, number>(book && book.data.kind === "master" ? book.data.levels.map((l) => [l.n, l.max] as [number, number]) : []);
      const info = { no: u ? unitNumber(u.code) : 0, ta: u?.ta ?? "", max };
      unitOf.set(unitId, info);
      return info;
    };
    for (const r of rows) {
      for (const [n, lv] of Object.entries(r.m?.lv ?? {})) {
        const m = levelMoment(lv, from, to);
        if (!m) continue;
        const u = await unitInfo(r.unitId);
        items.push({ k: "level", at: m.at, unitId: r.unitId, no: u.no, ta: u.ta, n: Number(n), how: m.how, got: m.got, max: u.max.get(Number(n)) ?? 0 });
      }
    }
    const calls = (await ctx.db
      .query("calls")
      .withIndex("by_student_at", (q) => q.eq("studentId", s._id).gte("createdAt", from - 6 * 3_600_000).lt("createdAt", to))
      .collect()).filter((c) => !c.test && c.arrivedAt !== undefined && c.arrivedAt >= from && c.arrivedAt < to);
    for (const c of calls) {
      const end = c.endedAt ?? null;
      const until = (end ?? c.arrivedAt! + 2 * 3_600_000) + 60_000;
      const row = c.unitId ? rows.find((r) => r.unitId === c.unitId) : undefined;
      const qs = Object.entries(row?.m?.q ?? {})
        .filter(([, x]) => {
          const t = c.kind === "theory" ? x.tt : x.x;
          return t !== undefined && t >= c.arrivedAt! && t <= until;
        })
        .map(([q]) => Number(q))
        .sort((a, b) => a - b);
      const u = c.unitId ? await unitInfo(c.unitId) : null;
      items.push({
        k: "room",
        at: c.arrivedAt!,
        to: end,
        room: c.kind === "theory" ? "theory" : "evaluation",
        teacher: c.teacher ?? null,
        no: u?.no ?? null,
        ta: u?.ta ?? null,
        section: c.section ?? null,
        qs,
      });
    }
    items.sort((a, b) => a.at - b.at);
    return { day: args.day, items };
  },
});

// ---- Me, his profile (4 Nov 2026, his voice note: "a proper profile page for the students") ----

export type FamilyProfile = {
  /** Today (Sri Lanka day number): the map's 12 weeks end with this week. */
  today: number;
  /** His first day here (a visit to class or a Level), or null: the map leaves the days before it out. */
  since: number | null;
  /** The map: the days of the last 12 weeks with a Level finished (at home ⌂, in class) or a visit to class. */
  days: HeatDay[];
  /** This month and the two before: class days and hours, Levels, XP, questions (the report and WhatsApp). */
  months: MonthLine[];
  /** The weekdays he usually comes (Monday = 0), and his last day in class ("2026-11-03"). */
  usual: number[];
  last: string | null;
  /** His report: each Stage he was given or has Levels in, in map order. */
  stages: StageLine[];
};

/** His profile's numbers: the map, his months, his report. What the class already records; nothing typed by anyone. */
export const profile = query({
  args: { token },
  handler: async (ctx, args): Promise<FamilyProfile> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    const rows = await xpRows(ctx, s._id);
    return await profileOf(ctx, s, rows, await worldsOf(ctx, s), Date.now());
  },
});

/** The 1st of the month two months ago, 00:00 in Sri Lanka (the oldest of the profile's months). */
function monthLinesFrom(now: number): number {
  let t = monthStart(slDay(now).slice(0, 7));
  for (let i = 0; i < 2; i++) t = monthStart(slDay(t - DAY_MS).slice(0, 7));
  return t;
}

/** Pictures asked for at once, at most (the race shows ten and him). */
const PHOTOS_AT_ONCE = 40;

/**
 * Pictures by key (a photo's id): his own (waiting or not), and his classmates' that the teachers said OK to and their
 * families show in the race. Only his grade's (as the race); anything else is left out. The phone keeps each picture
 * by its key, so a picture comes once.
 */
export const photos = query({
  args: { token, keys: v.array(v.string()) },
  handler: async (ctx, args): Promise<Record<string, string>> => {
    const me = await familyViewer(ctx, args.token, ONLINE_PAID);
    if (args.keys.length > PHOTOS_AT_ONCE) fail("Too many photos at once.");
    const out: Record<string, string> = {};
    for (const key of new Set(args.keys)) {
      const id = ctx.db.normalizeId("profilePhotos", key);
      const p = id ? await ctx.db.get(id) : null;
      if (!p) {
        // A teacher's photo (8 Nov 2026: on her posts and replies in Us).
        const t = await staffPicUrl(ctx, key);
        if (t) out[key] = t;
        continue;
      }
      if (p.studentId !== me._id) {
        const s = await ctx.db.get(p.studentId);
        // Anyone in his race (7 Nov 2026: the whole ARISTORA, and a classmate's profile), once the teachers said OK.
        if (!s || !inApp(s) || !!s.demo !== !!me.demo || s.photo?.id !== p._id || s.photoHide) continue;
      }
      out[key] = picUrl(p);
    }
    return out;
  },
});

/** The phone of the student who sends this (for the photo count of the day). */
async function deviceOf(ctx: QueryCtx, tok: string | undefined) {
  return await ctx.db
    .query("familyDevices")
    .withIndex("by_token", (q) => q.eq("tokenHash", secretHash("family-token", tok ?? "")))
    .first();
}

/**
 * His new photo, made small on his phone (a square of 288 px, ~10–30 KB, base64): it waits for the teachers' OK
 * (Settings → Students → Waiting for your OK) before his classmates see it; his own phone shows it at once. A photo
 * still waiting is replaced. A few a day from one phone.
 */
export const setPhoto = mutation({
  args: { token, data: v.string(), type: v.string() },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, ONLINE_PAID);
    const why = photoProblem(args.data, args.type);
    if (why) fail(why);
    const now = Date.now();
    const device = (await deviceOf(ctx, args.token))!;
    const day = slDayNo(now);
    const sent = device.pfDay === day ? (device.pfN ?? 0) : 0;
    if (sent >= PHOTOS_PER_DAY) fail("That's enough photos for today. Try again tomorrow.");
    await ctx.db.patch(device._id, { pfDay: day, pfN: sent + 1 });
    const asks = await asksOf(ctx, s._id);
    if (asks.photo) {
      if (asks.photo.photoId && asks.photo.photoId !== s.photo?.id) await ctx.db.delete(asks.photo.photoId);
      await ctx.db.delete(asks.photo._id);
    }
    const id = await ctx.db.insert("profilePhotos", { studentId: s._id, data: args.data, type: args.type as PhotoType, at: now });
    await ctx.db.insert("familyAsks", { studentId: s._id, kind: "photo", at: now, photoId: id });
    await log(ctx, null, now, { kind: "family-photo", studentId: s._id, name: s.name, value: "sent" });
    return { key: id as string };
  },
});

/** He removes his photo: the one the teachers said OK to and any waiting (his letter on his colour again). */
export const dropPhoto = mutation({
  args: { token },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    const asks = await asksOf(ctx, s._id);
    if (asks.photo) {
      if (asks.photo.photoId) await ctx.db.delete(asks.photo.photoId);
      await ctx.db.delete(asks.photo._id);
    }
    if (s.photo) {
      if (await ctx.db.get(s.photo.id)) await ctx.db.delete(s.photo.id);
      await ctx.db.patch(s._id, { photo: undefined });
    }
    await log(ctx, null, Date.now(), { kind: "family-photo", studentId: s._id, name: s.name, value: "removed" });
    return true;
  },
});

/** His photo in the race or not (his family's choice; his own phone and his teachers still see it). */
export const setRace = mutation({
  args: { token, show: v.boolean() },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token);
    if (!s.photoHide === args.show) return true;
    await ctx.db.patch(s._id, { photoHide: args.show ? undefined : true });
    return true;
  },
});

/** Between two asks for a name, at least this long (the history isn't a chat). */
const NAME_ASK_GAP_MS = 20_000;

/**
 * A new name he asks for (his answer, 4 Nov 2026: it changes everywhere only after the teachers' OK, because the class's
 * name is how the hall and the race know him). One ask at a time; a new one replaces it.
 */
export const askName = mutation({
  args: { token, name: v.string() },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token);
    const r = askedName(args.name);
    if ("why" in r) fail(r.why);
    const name = cleanName(r.name);
    if (name.toLowerCase() === s.name.toLowerCase()) fail("That is your name now.");
    // Every name in the race: the class's, and a paid online student's (30 Nov 2026).
    const all = [
      ...(await ctx.db
        .query("students")
        .withIndex("by_archived", (q) => q.eq("archived", false))
        .collect()),
      ...(await ctx.db
        .query("students")
        .withIndex("by_archived", (q) => q.eq("archived", true))
        .collect()).filter(inApp),
    ];
    if (all.some((o) => o._id !== s._id && o.name.toLowerCase() === name.toLowerCase())) {
      fail("Another student has this name. Add your initial.");
    }
    const now = Date.now();
    const asks = await asksOf(ctx, s._id);
    if (asks.name && asks.name.no === undefined && now - asks.name.at < NAME_ASK_GAP_MS) fail("Wait a moment, then ask again.");
    if (asks.name) await ctx.db.patch(asks.name._id, { name, at: now, no: undefined });
    else await ctx.db.insert("familyAsks", { studentId: s._id, kind: "name", at: now, name });
    await log(ctx, null, now, { kind: "family-name", studentId: s._id, name: s.name, value: `asked:${name}` });
    return true;
  },
});

/** Takes back his ask (a photo waiting goes with it), or hides the teachers' "no" once he has read it. */
export const forget = mutation({
  args: { token, kind: v.union(v.literal("photo"), v.literal("name")) },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    const a = (await asksOf(ctx, s._id))[args.kind];
    if (!a) return true;
    if (a.photoId && a.photoId !== s.photo?.id) await ctx.db.delete(a.photoId);
    await ctx.db.delete(a._id);
    return true;
  },
});

/**
 * His birthday, day and month ("11-04"; no year). Once: a mistake or a change goes through a teacher (his Family sheet
 * → Clear), so nobody gets a party every day.
 */
export const setBday = mutation({
  args: { token, bday: v.string() },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    if (s.bday) fail("Your birthday is already in. To change it, ask your teacher.");
    const bday = cleanBday(args.bday);
    if (!bday) fail("Pick the day and the month.");
    await ctx.db.patch(s._id, { bday });
    await log(ctx, null, Date.now(), { kind: "family-bday", studentId: s._id, name: s.name, value: bday });
    return true;
  },
});
