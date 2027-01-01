// The class of two halls: who is in it, and the Print page (31 Dec 2026; the rules and the why: convex/lib/sheets.ts).
// - Who is in the class: `setClass`, one tick a student (Settings → Students → Class of two halls).
// - The Print page (`print`; the Money tick, which its page brings): what the next class needs. Which sheet a student gets
//   next, how fast he is and what left the racks is known from the Halls page's taps (convex/lib/hallTap.ts → `nextStep` in
//   convex/lib/sheetRows.ts), which units there are from their rows (`unitsIn`: a unit is there by itself once its three are one
//   list, convex/lib/sheetUnits.ts). The list itself is worked out on the phone by the same rules (`printList`).
//   `makePrint` → one file for the shop, from the sheets' own files (convex/sheetMade.ts makes those that are missing or old),
//   `sent`, `printed` (racks + cost), `unprint`, `count` (Monday), `throwAway` (copies that are another sheet now).
// Nothing of the class's board reads any of this.

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { actor, viewer } from "./lib/auth";
import { activeCalls, bookFor, cleanBy, currentSession, fail, getStudent, lastVisit, log, masterState, refresh, touch } from "./lib/backend";
import { DAY_MS, slDay } from "./lib/day";
import { feeCfg } from "./lib/feeRows";
import { internalMutation, mutation } from "./lib/fn";
import { hallExplained, isQuestionBook } from "./lib/hallMarks";
import { PAPER_DEFAULT, rupees } from "./lib/money";
import { filesOf, sweepMade, type SheetFile } from "./lib/sheetMade";
import { rackRow, stepsOf, unitsIn, type UnitIn } from "./lib/sheetRows";
import {
  byRack,
  COPIES_MOST,
  costOfList,
  isClassKind,
  LINES_MOST,
  MAY_COME_DAYS,
  needsOf,
  NEW_COME_DAYS,
  paceOf,
  PRINT_PAGES_MOST,
  refOk,
  sheetKey,
  unitName,
  versionOf,
  type ClassKind,
  type Step,
} from "./lib/sheets";
import { TAKE_BACK_MS } from "./money";
import { classKind } from "./schema";

const token = v.optional(v.string());
type UnitId = Id<"units">;

// ---------------------------------------------------------------- who is in this class

/** At most this many ticked in one tap. */
export const CLASS_MAX = 200;

/**
 * What he lost on practice sheets while he was ticked was explained in Hall 2: once he is unticked, no room of the old class
 * finds it waiting (31 Dec 2026, his sheets are marked on Correction; lib/hallMarks.ts).
 */
async function leaveHalls(ctx: MutationCtx, s: Doc<"students">, now: number) {
  for (const p of await ctx.db.query("progress").withIndex("by_student", (q) => q.eq("studentId", s._id)).collect()) {
    const b = p.stage === "master" && p.m && p.updatedAt >= (s.sheetAt ?? 0) ? await bookFor(ctx, p.unitId, "master") : null;
    const m = isQuestionBook(b) ? hallExplained(masterState(p), b.data, s.sheetAt ?? 0, now) : null;
    if (m) await ctx.db.patch(p._id, { m });
  }
}

/** One tick a student: he is in the class of two halls (or no longer). His books and marks stay as they are, unread. */
export const setClass = mutation({
  args: { token, studentIds: v.array(v.id("students")), on: v.boolean(), by: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner", "students"], args.by);
    if (args.studentIds.length > CLASS_MAX) fail(`At most ${CLASS_MAX} students at once.`);
    const now = Date.now();
    const session = await currentSession(ctx, now);
    let n = 0;
    for (const id of new Set(args.studentIds)) {
      const s = await getStudent(ctx, id);
      if (args.on && (s.test || s.demo || s.archived)) fail(`${s.name} is not one of the class's own students.`);
      if (!!s.sheet === args.on) continue;
      if (!args.on) await leaveHalls(ctx, s, now);
      await ctx.db.patch(s._id, { sheet: args.on || undefined, sheetAt: args.on ? now : undefined, ...(args.on ? {} : { hall: undefined, hallSee: undefined }) });
      // A room that called him and hasn't got him yet: nobody has to send him any more.
      if (args.on) for (const c of await activeCalls(ctx, s._id)) if (c.status === "requested") await ctx.db.patch(c._id, { status: "cancelled", endedAt: now });
      await log(ctx, session, now, { kind: "sheet-class", by: cleanBy(args.by), studentId: s._id, name: s.name, value: args.on ? "on" : "off" });
      await refresh(ctx, s._id, now, session); // the old engine's idle clock stops (or starts again)
      n++;
    }
    return n;
  },
});

// ---------------------------------------------------------------- the Print page

/** The class's own ticked students. */
async function classOf(ctx: QueryCtx): Promise<Doc<"students">[]> {
  const rows = await ctx.db
    .query("students")
    .withIndex("by_sheet", (q) => q.eq("sheet", true))
    .collect();
  return rows.filter((s) => !s.archived && !s.demo && !s.test).sort((a, b) => a.name.localeCompare(b.name));
}

export type PrintKid = {
  id: string;
  name: string;
  grade: number;
  /** His last day in this class (null: none yet; he may have come to the old kind), and whether the next class counts him. */
  day: string | null;
  counted: boolean;
  /** The next sheet he gets (null: he has had none: he starts with the first theory sheet of his first unit). */
  at: Step | null;
  had: string[];
  pace: number;
  /** In class now. */
  here: boolean;
  /** Tapped on the Halls page since his last class began, or put right after it: his next sheet is known. */
  done: boolean;
};
export type PrintJob = {
  id: Id<"sheetPrints">;
  /** `t` = copies students got already, though nobody has tapped Printed. */
  items: { u: string; k: ClassKind; s: number; v: number; n: number; t?: number }[];
  copies: number;
  papers: number;
  pages: number;
  rs: number;
  at: number;
  by: string | null;
  sentAt: number | null;
  printedAt: number | null;
  /** Its PDF can still be sent again (kept a day). */
  file: boolean;
  /** This person may take it back now. */
  mine: boolean;
};

export type PrintBoard = {
  now: number;
  today: string;
  /** The last day anyone of this class came. */
  day: string | null;
  /** Rupees a paper. */
  paper: number;
  /** One with `miss` is not one list just now: its students are on the list, nothing of it can be printed (why = the words). */
  units: UnitIn[];
  /** Units on Teach that were never ready yet: what is missing, in words, by unit. */
  soon: Record<string, string>;
  /** The sheets' own files, by `sheetKey`: of every unit the students' list needs. */
  files: Record<string, SheetFile>;
  kids: PrintKid[];
  /** Copies in the racks, old ones too (those are to be thrown away: lib/sheets.ts `versionOf`). */
  rack: { u: string; k: ClassKind; s: number; v: number; have: number; cAt: number | null; cBy: string | null }[];
  /** At the shop now, and what was printed last. */
  shop: PrintJob[];
  last: PrintJob[];
};

/**
 * Everything the Print page shows: the ticked students with the next sheet each gets, the units with sheets, the racks, what
 * is at the shop and what was printed last. Small rows only; the list is worked out on the phone (`printList`). A rehearsal's
 * made-up students are never on it.
 */
export const print = query({
  args: { token },
  handler: async (ctx, args): Promise<PrintBoard> => {
    const me = await viewer(ctx, args.token, "money");
    const now = Date.now();
    const cfg = await feeCfg(ctx);
    const units = await unitsIn(ctx);
    const rack = await ctx.db.query("sheetRack").collect();
    const rows = [];
    for (const s of await classOf(ctx)) rows.push({ s, last: await lastVisit(ctx, s._id), steps: await stepsOf(ctx, s._id) });
    const jobs = async (state: "sent" | "printed", n: number) =>
      (
        await ctx.db
          .query("sheetPrints")
          .withIndex("by_state", (q) => q.eq("state", state))
          .order("desc")
          .take(n)
      ).map(
        (p): PrintJob => ({
          id: p._id,
          items: p.items,
          copies: p.copies,
          papers: p.papers,
          pages: p.pages,
          rs: p.rs,
          at: p.at,
          by: p.by ?? null,
          sentAt: p.sentAt ?? null,
          printedAt: p.printedAt ?? null,
          file: !!p.file,
          mine: me.role === "owner" || (p.printedBy === me.name && now - (p.printedAt ?? 0) <= TAKE_BACK_MS),
        }),
      );
    const shop = await jobs("sent", 10);
    // The first paper of this class the app knows of (in the racks, or sent to the shop), and the first class day somebody got a
    // sheet. Who never got one was not in this class on a day before his tick, or before there was any sheet: those were
    // classes of the old kind.
    const paperAt = Math.min(Infinity, ...rack.map((r) => r._creationTime), ...shop.map((p) => p.sentAt ?? Infinity));
    const tapDay = rows.flatMap((x) => x.steps.map((y) => y.day)).sort()[0] ?? "9999";
    // Whoever was tapped in the last class (a class on paper has nobody).
    const lastDay = rows.reduce((a, x) => (x.last && x.last.day > a ? x.last.day : a), "");
    const began = Math.min(Infinity, ...rows.map((x) => (x.last?.day === lastDay ? x.last.inAt : Infinity)));
    const tapped = new Set(began < Infinity ? (await ctx.db.query("sheetRuns").withIndex("by_up", (q) => q.gte("up", began)).collect()).map((r) => r.sid) : []);
    const kids = rows.map(({ s, last, steps }): PrintKid => {
      const top = steps[0];
      const here = last && (top || (last.day >= slDay(s.sheetAt ?? 0) && (paperAt < (last.outAt ?? now) || tapDay <= last.day))) ? last.day : null;
      return {
        id: s._id,
        name: s.name,
        grade: s.grade ?? 0,
        day: here,
        counted: !last || now - last.inAt < (top ? MAY_COME_DAYS : NEW_COME_DAYS) * DAY_MS,
        at: top ? { u: top.u, k: top.k, s: top.s } : null,
        had: top?.had ?? [],
        pace: paceOf(steps.map((x) => ({ n: x.n, c: x.c })).reverse()),
        here: s.present,
        done: tapped.has(s._id) || (!!top && (!here || top.day >= here)),
      };
    });
    const day = kids.reduce<string | null>((a, k) => (k.day && (!a || k.day > a) ? k.day : a), null);
    const files: PrintBoard["files"] = {};
    for (const u of new Set(kids.filter((k) => k.counted).flatMap((k) => needsOf(k, units).map((r) => r.u)))) if (!u.miss) Object.assign(files, await filesOf(ctx, u as UnitIn, now));
    return {
      now,
      today: slDay(now),
      day,
      paper: cfg?.paper ?? PAPER_DEFAULT,
      units,
      soon: Object.fromEntries((await ctx.db.query("sheetUnits").collect()).flatMap((r) => (r.v === 0 && r.miss ? [[r.unitId, r.miss]] : []))),
      files,
      kids,
      rack: rack.map((r) => ({ u: r.u, k: r.k, s: r.s, v: r.v, have: r.have, cAt: r.cAt ?? null, cBy: r.cBy ?? null })),
      shop,
      last: await jobs("printed", 3),
    };
  },
});

const item = v.object({ u: v.id("units"), k: classKind, s: v.number(), n: v.number() });
type Item = { u: UnitId; k: ClassKind; s: number; n: number };

/** The list as it goes to the shop: every sheet in the app now, in its version, sensible numbers; its papers as far as they are known. */
async function checkList(ctx: QueryCtx, items: readonly Item[]) {
  if (!items.length) fail("Nothing to print.");
  if (items.length > LINES_MOST) fail(`At most ${LINES_MOST} sheets in one file.`);
  const units = await unitsIn(ctx);
  const files: PrintBoard["files"] = {};
  for (const u of units) if (items.some((x) => x.u === u.u)) Object.assign(files, await filesOf(ctx, u, Date.now()));
  const seen = new Set<string>();
  const out = items.map((x) => {
    const at = units.find((y) => y.u === x.u);
    if (!at || !isClassKind(x.k) || !refOk(x, at)) fail("A sheet of this list is not in the app any more. Look at the list again.");
    if (at.miss) fail(`${unitName(at)} can't be printed just now. ${at.miss}.`);
    if (!Number.isInteger(x.n) || x.n < 1 || x.n > COPIES_MOST) fail(`Copies: a whole number, 1 to ${COPIES_MOST}.`);
    const key = sheetKey(x.u, x);
    if (seen.has(key)) fail("One sheet is in the list twice.");
    seen.add(key);
    return { u: x.u, k: x.k, s: x.s, v: versionOf(at, x), n: x.n };
  });
  // In the racks' order, whatever order the phone sent them in: the pile is put away as it comes out.
  out.sort(byRack((x) => units.findIndex((y) => y.u === x.u)));
  const cfg = await feeCfg(ctx);
  const sum = costOfList(out.map((x) => ({ n: x.n, pages: files[sheetKey(x.u, x)].pages })), cfg?.paper ?? PAPER_DEFAULT);
  if (sum.pages > PRINT_PAGES_MOST) fail(`${sum.pages} pages are too many for one file (${PRINT_PAGES_MOST} at most): send it in two.`);
  return { items: out, ...sum };
}

/**
 * One file for the shop from this list, made on the server (convex/sheetPdf.ts); the phone waits for it (`printFile`). Its papers
 * and rupees are the real ones once it is there (convex/sheetMade.ts `gather`).
 */
export const makePrint = mutation({
  args: { token, items: v.array(item) },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    const list = await checkList(ctx, args.items);
    const id = await ctx.db.insert("sheetPrints", { state: "making", ...list, at: Date.now(), by: me.name });
    await ctx.scheduler.runAfter(0, internal.sheetPdf.make, { id });
    return id;
  },
});

/** A print file: still being made, ready (its address), or why not. */
export const printFile = query({
  args: { token, id: v.id("sheetPrints") },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "money");
    const p = await ctx.db.get(args.id);
    if (!p) return null;
    return { state: p.state, err: p.err ?? null, url: p.file ? await ctx.storage.getUrl(p.file) : null, pages: p.pages, papers: p.papers, rs: p.rs, name: `ARISTORA_Sheets_${slDay(p.at)}` };
  },
});

const getPrint = async (ctx: QueryCtx, id: Id<"sheetPrints">) => {
  const p = await ctx.db.get(id);
  if (!p) fail("That print is no longer there.");
  return p;
};

/** The file went to the shop: its copies are on their way, so no list asks for them again. */
export const sent = mutation({
  args: { token, id: v.id("sheetPrints") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["money"]);
    const p = await getPrint(ctx, args.id);
    if (p.state === "sent" || p.state === "printed") return true;
    if (p.state !== "ready") fail("That file is not made yet.");
    await ctx.db.patch(p._id, { state: "sent", sentAt: Date.now() });
    return true;
  },
});

/** The shop did not print it (closed, another shop): its copies are asked for again. */
export const notPrinted = mutation({
  args: { token, id: v.id("sheetPrints") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["money"]);
    const p = await getPrint(ctx, args.id);
    if (p.state === "printed") fail("That one is printed: take it back there.");
    if (p.file) await ctx.storage.delete(p.file).catch(() => undefined);
    await ctx.db.delete(p._id);
    return true;
  },
});

/** Printed: the copies go into the racks, the cost into the books. `id` = a file that was sent; `items` = printed without one. */
export const printed = mutation({
  args: { token, id: v.optional(v.id("sheetPrints")), items: v.optional(v.array(item)) },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    const now = Date.now();
    let p = args.id ? await getPrint(ctx, args.id) : null;
    if (p?.state === "printed") fail("Those copies are in the racks already.");
    if (p && p.state !== "sent" && p.state !== "ready") fail("That file is not made yet.");
    if (!p) {
      const id = await ctx.db.insert("sheetPrints", { state: "printed", ...(await checkList(ctx, args.items ?? [])), at: now, by: me.name });
      p = (await ctx.db.get(id))!;
    }
    for (const x of p.items) {
      const n = x.n - (x.t ?? 0); // those students got already are in their folders
      const row = await rackRow(ctx, x);
      if (row) await ctx.db.patch(row._id, { have: row.have + n, at: now });
      else await ctx.db.insert("sheetRack", { u: x.u, k: x.k, s: x.s, v: x.v, have: n, at: now });
    }
    const cash = await ctx.db.insert("cash", { k: "print", a: p.rs, day: slDay(now), at: now, copies: p.copies, papers: p.papers, by: me.name, sheets: p._id });
    await ctx.db.patch(p._id, { state: "printed", printedAt: now, printedBy: me.name, cash });
    await log(ctx, await currentSession(ctx, now), now, { kind: "money-sheets", by: "money", value: `${p.copies} sheets, ${p.papers} papers = ${rupees(p.rs)}` });
    return { id: p._id, rs: p.rs };
  },
});

/** A print taken back (pressed too early, or twice): the copies leave the racks, the cost the books. The owner any time. */
export const unprint = mutation({
  args: { token, id: v.id("sheetPrints") },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    const now = Date.now();
    const p = await getPrint(ctx, args.id);
    if (p.state !== "printed") fail("That one is not printed.");
    if (me.role !== "owner" && (p.printedBy !== me.name || now - (p.printedAt ?? 0) > TAKE_BACK_MS)) fail("Only the owner can take back this print now.");
    for (const x of p.items) {
      const row = await rackRow(ctx, x);
      if (!row || (row.cAt !== undefined && row.cAt >= (p.printedAt ?? 0))) continue; // counted since: the count stays
      const have = Math.max(0, row.have - (x.n - (x.t ?? 0)));
      // Its first copies were these: with them the row goes, so this version was never on paper.
      if (have === 0 && row.cAt === undefined && row._creationTime >= (p.printedAt ?? 0) - 1000) await ctx.db.delete(row._id);
      else await ctx.db.patch(row._id, { have, at: now });
    }
    if (p.cash) await ctx.db.delete(p.cash);
    if (p.sentAt) await ctx.db.patch(p._id, { state: "sent", printedAt: undefined, printedBy: undefined, cash: undefined });
    else {
      if (p.file) await ctx.storage.delete(p.file).catch(() => undefined);
      await ctx.db.delete(p._id);
    }
    await log(ctx, await currentSession(ctx, now), now, { kind: "money-unsheets", by: "money", value: `${p.copies} sheets, ${rupees(p.rs)}` });
    return true;
  },
});

/** Monday's count: the copies that really stand in a slot, one slot as it is typed, or a whole rack that is right. */
export const count = mutation({
  args: { token, items: v.array(item) },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    if (args.items.length > LINES_MOST) fail(`At most ${LINES_MOST} slots at once.`);
    const units = await unitsIn(ctx);
    const now = Date.now();
    for (const a of args.items) {
      if (!Number.isInteger(a.n) || a.n < 0 || a.n > 999) fail("Copies: a whole number, 0 to 999.");
      const at = units.find((x) => x.u === a.u);
      if (!at || !refOk(a, at)) fail("That sheet is not in the app any more.");
      const x = { u: a.u, k: a.k, s: a.s, v: versionOf(at, a) };
      const row = await rackRow(ctx, x);
      const said = { have: a.n, at: now, cAt: now, cBy: me.name };
      if (row) await ctx.db.patch(row._id, said);
      else await ctx.db.insert("sheetRack", { ...x, ...said });
    }
    return args.items.length;
  },
});

/** The copies that are another sheet now (or of a unit with no sheets any more) are thrown away. */
export const throwAway = mutation({
  args: { token, u: v.id("units") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["money"]);
    const unit = (await unitsIn(ctx)).find((x) => x.u === args.u);
    const rows = await ctx.db
      .query("sheetRack")
      .withIndex("by_sheet", (q) => q.eq("u", args.u))
      .collect();
    const now = Date.now();
    let n = 0;
    for (const r of rows) {
      if ((unit && versionOf(unit, r) === r.v) || r.have === 0) continue;
      n += r.have;
      await ctx.db.patch(r._id, { have: 0, at: now });
    }
    if (n) await log(ctx, await currentSession(ctx, now), now, { kind: "sheets-thrown", by: "money", unit: (await ctx.db.get(args.u))?.key, value: `${n} copies` });
    return n;
  },
});

// ---- the print action's side (convex/sheetPdf.ts), and the daily sweep

export const printMade = internalMutation({
  args: { id: v.id("sheetPrints"), file: v.optional(v.id("_storage")), bytes: v.optional(v.number()), err: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const p = await ctx.db.get(a.id);
    if (!p || p.state !== "making") {
      if (a.file) await ctx.storage.delete(a.file).catch(() => undefined);
      return;
    }
    if (a.file) await ctx.db.patch(p._id, { state: "ready", file: a.file, bytes: a.bytes });
    else await ctx.db.patch(p._id, { state: "failed", err: (a.err ?? "something went wrong").slice(0, 300) });
  },
});

/** Every night: print files older than a day go (a list never sent goes with its file), and the files of sheets no unit has now. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = Date.now() - DAY_MS;
    let n = await sweepMade(ctx);
    for (const state of ["making", "ready", "failed", "sent", "printed"] as const) {
      // Those kept for good (at the shop, printed) lose only their file: the newest are enough to look at.
      const rows = await ctx.db
        .query("sheetPrints")
        .withIndex("by_state", (q) => q.eq("state", state).lt("at", old))
        .order("desc")
        .take(50);
      for (const p of rows) {
        const kept = state === "sent" || state === "printed";
        if (kept && !p.file) continue;
        if (p.file) await ctx.storage.delete(p.file).catch(() => undefined);
        if (kept) await ctx.db.patch(p._id, { file: undefined, bytes: undefined });
        else await ctx.db.delete(p._id);
        n++;
      }
    }
    return n;
  },
});
