import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { hallOf, type HallPart } from "./hallMarks";
import { viewer } from "./lib/auth";
import { attendanceOff, givenWork, hereNow, mayBeOpen, openWork } from "./lib/backend";
import { classList } from "./lib/roster";
import { skHeld } from "./lib/sakarath";
import { recentSim, simInfo } from "./sim";

/**
 * Everything the phones need, live: the students, each one's work in his current book,
 * the books in use, the open calls and the session.
 * A student in class works on several books at once: `more` = his other books with something waiting (a level handed
 * in, marks to explain, questions for Theory), so Evaluation, Theory and Correction see every book; `given` = the
 * books given to him (not his book now): whether each still has work (then he is not "out of work") and whether it is
 * finished (Correction's row of his books leaves it out); `sk` = his rows in the printed Sakarath book he holds (19 Nov
 * 2026: given on the Books page), every unit he has a row in whatever it waits for, for Correction only; `hall` = a student
 * of the class of two halls (31 Dec 2026): the question book of the unit he is in, whose levels are his practice sheets, for
 * Correction only (convex/hallMarks.ts).
 * Two classes share the server (31 Oct 2026): the real class, and the simulation's made-up students (test students,
 * 1 Nov 2026) that only a phone showing the simulation sees (`test`). Each phone gets its own class's students and their
 * calls; `tests` = how many test students there are (so a real-class phone can offer the switch); `sim` = the
 * simulation running or just ended (the Join banner, SIM in the top bar). A phone showing the simulation gets its
 * practice score as the session's `stats` (the Theory and Evaluation pages' score line).
 */
export const get = query({
  args: { token: v.optional(v.string()), test: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token);
    const light = await lightBoard(ctx, !!args.test);
    const progress: Record<string, Doc<"progress">> = {};
    const books: Record<string, Doc<"books">> = {};
    const more: Record<string, Doc<"progress">[]> = {};
    const given: Record<string, Given[]> = {};
    const sk: Record<string, Doc<"progress">[]> = {};
    const hall: Record<string, HallPart> = {};
    const cache = new Map<string, Doc<"books"> | null>();
    for (const s of light.students) {
      const h = await hisBoard(ctx, s, light.calls, cache, light.attOff);
      if (h.progress) progress[s._id] = h.progress;
      Object.assign(books, h.books);
      if (h.more) more[s._id] = h.more;
      if (h.given) given[s._id] = h.given;
      if (h.sk) sk[s._id] = h.sk;
      if (h.hall) hall[s._id] = h.hall;
    }
    return { ...light, progress, books, more, given, sk, hall };
  },
});

/**
 * The board without anyone's books (10 Nov 2026, the Convex limit hit on his first month: every tap re-read every
 * student's marks on every phone): the students, the calls, the session, the simulation. Since 20 Nov 2026 the phones
 * read `light` instead (no student's row: each comes with his `his`); `live` stays for a phone still on an older
 * version until it reloads (and for the tests). `light` + each `his` add up to the same board as `get` (a test).
 */
export const live = query({
  args: { token: v.optional(v.string()), test: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token);
    return await lightBoard(ctx, !!args.test);
  },
});

/**
 * The class list (20 Nov 2026, 200 students): the ids of the students on the board, oldest first (one kept row,
 * convex/lib/roster.ts). It changes only when a student joins or leaves; each student's row comes with his `his`.
 */
export const list = query({
  args: { token: v.optional(v.string()), test: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token);
    const r = await classList(ctx);
    return { ids: args.test ? r.tests : r.ids, tests: r.tests.length };
  },
});

/**
 * The board without any student (20 Nov 2026, 200 students): the open calls, the session, the simulation. With `list`
 * (the ids: the phone keeps the calls of its students) and each student's `his` (his row and books) it is the board
 * `get` gives; a tap on one student re-reads only his part on each phone, never the whole class (`live` read every
 * row, and each changes with nearly every tap). It changes when a call or the session does (the session's "last
 * active" at most once a minute).
 */
export const light = query({
  args: { token: v.optional(v.string()), test: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token);
    const test = !!args.test;
    // Every open call, both classes' (the real one's and the simulation's): the phone keeps those of its list's
    // students (src/store.ts), so this never reads the list or a student's row.
    const requested = await ctx.db.query("calls").withIndex("by_status", (q) => q.eq("status", "requested")).collect();
    const sent = await ctx.db.query("calls").withIndex("by_status", (q) => q.eq("status", "sent")).collect();
    const session = await ctx.db.query("sessions").withIndex("by_open", (q) => q.eq("open", true)).first();
    const sim = await recentSim(ctx, Date.now());
    return {
      calls: [...requested, ...sent],
      session: session
        ? {
            _id: session._id,
            startedAt: session.startedAt,
            lastActivityAt: session.lastActivityAt,
            stats: (test ? sim?.stats : session.stats) ?? {},
          }
        : null,
      sim: sim ? simInfo(sim) : null,
      attOff: !test && (await attendanceOff(ctx)),
    };
  },
});

/**
 * One student's part of the board: his row (`s`, 20 Nov 2026: `light` no longer carries it), his book now's progress,
 * his other books with work (in class), the books given.
 */
export const his = query({
  args: { token: v.optional(v.string()), id: v.id("students") },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token);
    const s = await ctx.db.get(args.id);
    if (!s || s.archived) return { s: null, progress: null, books: {}, more: null, given: null, sk: null, hall: null };
    const calls = [
      ...(await ctx.db
        .query("calls")
        .withIndex("by_student_status", (q) => q.eq("studentId", s._id).eq("status", "requested"))
        .collect()),
      ...(await ctx.db
        .query("calls")
        .withIndex("by_student_status", (q) => q.eq("studentId", s._id).eq("status", "sent"))
        .collect()),
    ];
    return { s, ...(await hisBoard(ctx, s, calls, new Map(), !s.test && (await attendanceOff(ctx)))) };
  },
});

type Given = { unitId: Id<"units">; stage: "fighter" | "master"; work: boolean; done: boolean };

async function lightBoard(ctx: QueryCtx, test: boolean) {
  const everyone = await ctx.db
    .query("students")
    .withIndex("by_archived", (q) => q.eq("archived", false))
    .collect();
  const students = everyone.filter((s) => !!s.test === test);
  const tests = everyone.filter((s) => s.test).length;
  const ours = new Set(students.map((s) => s._id as string));
  const requested = (await ctx.db.query("calls").withIndex("by_status", (q) => q.eq("status", "requested")).collect()).filter((c) =>
    ours.has(c.studentId),
  );
  const sent = (await ctx.db.query("calls").withIndex("by_status", (q) => q.eq("status", "sent")).collect()).filter((c) => ours.has(c.studentId));
  const session = await ctx.db.query("sessions").withIndex("by_open", (q) => q.eq("open", true)).first();
  const legacy = students.some((s) => !s.stage);
  const sim = await recentSim(ctx, Date.now());
  return {
    students,
    calls: [...requested, ...sent],
    session: session
      ? {
          _id: session._id,
          startedAt: session.startedAt,
          lastActivityAt: session.lastActivityAt,
          stats: (test ? sim?.stats : session.stats) ?? {},
        }
      : null,
    /** Data from before grades and stages: the phone runs setup.ensure first. */
    legacy,
    /** Test students: the simulation's (any phone may switch to it: Settings, or the Join banner). */
    tests,
    sim: sim ? simInfo(sim) : null,
    /** Attendance mode off (12 Nov 2026): every student shows on every page, signed in or not (never the simulation's). */
    attOff: !test && (await attendanceOff(ctx)),
  };
}

/** His books on the board (the same for `get` and `his`): `calls` = the open calls (his are picked out). */
async function hisBoard(
  ctx: QueryCtx,
  s: Doc<"students">,
  calls: Doc<"calls">[],
  cache: Map<string, Doc<"books"> | null>,
  off: boolean,
) {
  const books: Record<string, Doc<"books">> = {};
  let more: Doc<"progress">[] | null = null;
  let given: Given[] | null = null;
  let sk: Doc<"progress">[] | null = null;
  let hall: HallPart | null = null;
  let progress: Doc<"progress"> | null = null;
  const bookOf = async (unitId: Id<"units">, stage: "fighter" | "master") => {
    const key = `${unitId}:${stage}`;
    if (!cache.has(key)) {
      cache.set(
        key,
        await ctx.db
          .query("books")
          .withIndex("by_unit_stage", (q) => q.eq("unitId", unitId).eq("stage", stage))
          .first(),
      );
    }
    return cache.get(key) ?? null;
  };
  // The class of two halls (31 Dec 2026): he learns from his sheets; no other page reads a book of his (his marks stay).
  // Correction marks his practice sheets: the question book of the unit he is in comes along for it alone.
  if (s.sheet) {
    const h = await hallOf(ctx, s, hereNow(s, off), bookOf, Date.now);
    if (h) for (const b of h.books) books[`${b.unitId}:master`] = b;
    hall = h?.part ?? null;
    return { progress, books, more, given, sk, hall };
  }
  const mine = calls.filter((c) => c.studentId === s._id);
  if (hereNow(s, off)) {
    // A book a room has him for travels while the call lasts (so her card shows that book, even with nothing left).
    const called = new Set(mine.map((c) => `${c.unitId}:${c.stage}`));
    // A consultation (5 Nov 2026): every book of his changed since it began travels too, so what she explained in it
    // stays on her screen as ✓ even once nothing waits there.
    const since = mine.find((c) => c.consult)?.createdAt;
    // The printed Sakarath book he holds (19 Nov 2026, given on the Books page): that grade's Sakarath units.
    const skUnits = new Set<string>();
    for (const g of await skHeld(ctx, s._id)) {
      for (const u of await ctx.db
        .query("units")
        .withIndex("by_grade", (q) => q.eq("grade", g))
        .collect()) {
        skUnits.add(u._id);
      }
    }
    for (const p of await ctx.db.query("progress").withIndex("by_student", (q) => q.eq("studentId", s._id)).collect()) {
      if (p.unitId === s.unitId && p.stage === s.stage) continue;
      // Every row of his in that book comes along, whatever waits there: Correction's units row and its papers (the
      // other pages' `more` still leaves Sakarath books to the phone).
      if (p.stage === "master" && skUnits.has(p.unitId)) {
        const b = await bookOf(p.unitId, "master");
        if (b?.sk) {
          (sk ??= []).push(p);
          books[`${p.unitId}:master`] = b;
        }
        continue;
      }
      // The other book of his topic tute (one printed book: the ladder + the past papers) always comes along.
      const twin = p.unitId === s.unitId && !!(await bookOf(p.unitId, p.stage))?.tute;
      const inRoom = called.has(`${p.unitId}:${p.stage}`) || (since !== undefined && p.updatedAt >= since);
      if (!twin && !inRoom && !mayBeOpen(p)) continue;
      const b = await bookOf(p.unitId, p.stage);
      // A Sakarath book (17 Nov 2026) is the phone's: its work reaches the teachers in Homework, never the hall's pages.
      if (!b || b.sk || (!twin && !inRoom && !openWork(b, p))) continue;
      (more ??= []).push(p);
      books[`${p.unitId}:${p.stage}`] = b;
    }
    const g = await givenWork(ctx, s, cache);
    if (g.length) given = g;
  }
  if (s.unitId && (s.stage === "fighter" || s.stage === "master")) {
    const stage = s.stage;
    const unitId = s.unitId;
    progress =
      (await ctx.db
        .query("progress")
        .withIndex("by_student_unit_stage", (q) => q.eq("studentId", s._id).eq("unitId", unitId).eq("stage", stage))
        .first()) ?? null;
    const b = await bookOf(unitId, stage);
    if (b) books[`${unitId}:${stage}`] = b;
  }
  return { progress, books, more, given, sk, hall };
}

export const archived = query({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "students");
    const list = await ctx.db
      .query("students")
      .withIndex("by_archived", (q) => q.eq("archived", true))
      .collect();
    // Online students (the O/L book's families, 28 Nov 2026) were never in the class: not "removed" either.
    return list.filter((s) => !s.online).map((s) => ({
      _id: s._id,
      name: s.name,
      demo: s.demo ?? false,
      test: s.test ?? false,
      grade: s.grade ?? null,
      created: s._creationTime,
      archivedAt: s.archivedAt ?? null,
    }));
  },
});

/**
 * The online students (30 Nov 2026, his answer: "in their grade, under Online"): the O/L book's families' children,
 * listed after each grade's class students on Settings → Students. They stay archived, so no class list, count,
 * attendance or the removed list ever holds them; a trial family's child says "not paid".
 */
export const online = query({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "students");
    const list = await ctx.db
      .query("students")
      .withIndex("by_archived", (q) => q.eq("archived", true))
      .collect();
    return list
      .filter((s) => s.online && !s.demo && !s.test)
      .map((s) => ({
        _id: s._id,
        name: s.name,
        grade: s.grade ?? null,
        index: s.index ?? null,
        paid: !s.trial,
        until: s.until ?? null,
        bday: s.bday ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
});

/** Sign-ins, PINs and people changes: the owner's business only. */
const ACCOUNT_KINDS = new Set([
  "claude-link",
  "owner-setup",
  "sign-in",
  "sign-out",
  "pin-set",
  "pin-clear",
  "person-add",
  "person-edit",
  "person-role",
  "person-remove",
  "link-made",
  "device-out",
  // The bookings page's settings and a removed booking (30 Nov 2026): his money and his families.
  "book-cfg",
  "book-remove",
]);

export const history = query({
  args: { token: v.optional(v.string()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const user = await viewer(ctx, args.token, "reports");
    const { limit } = args;
    const n = Math.min(Math.max(Math.floor(limit ?? 80), 1), 300);
    if (user.role === "owner") return await ctx.db.query("events").withIndex("by_at").order("desc").take(n);
    const rows = await ctx.db.query("events").withIndex("by_at").order("desc").take(n * 2);
    // Money (9 Nov 2026: fees, prints, the team's pay) is the owner's too.
    return rows.filter((e) => !ACCOUNT_KINDS.has(e.kind) && !e.kind.startsWith("money-")).slice(0, n);
  },
});

export const sessions = query({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "reports");
    const list = await ctx.db.query("sessions").withIndex("by_startedAt").order("desc").take(20);
    // A class only the test class used has an empty report (test students are never in it): not a class.
    const empty = (r: unknown) => !!r && Array.isArray((r as { students?: unknown }).students) && (r as { students: unknown[] }).students.length === 0;
    return list
      .filter((s) => !s.open && !empty(s.report))
      .map((s) => ({ _id: s._id, startedAt: s.startedAt, endedAt: s.endedAt, report: s.report ?? null }));
  },
});
