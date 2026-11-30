// Bookings from the website (26 Nov 2026: the O/L Prediction Paper 2026, booked on aristora.org/ol-prediction-2026
// until 30 November). The founder's words: "instead of Google Form ... in our Aristora system app ... we have settings
// page ... create another page for bookings ... this is just for temporary".
//
// After the booking (28 Nov 2026, his "build the complete system", the plan "ARISTORA O/L 2026: the plan after
// booking"): each family gets his WhatsApp message with a link of its own (a secret made on his phone), gives its details
// there (src/order/: the address, post or the class, younger brothers and sisters), pays by bank, and he marks Paid,
// Posted (the registered number), collected, arrived, refunded; each step has its message, filled in for one tap.
//
// Open ON PURPOSE (docs/making-changes.md, Security audit): `add` (the website has no sign-in: one booking, every field
// checked, the same number and name kept once, a hidden field for robots, at most BOOK_DAY_CAP a day, nothing read back
// but its own code), `order` and `orderSave` (the family's link: only with its secret, only that booking, its details
// checked the same way). Everything else needs the owner or the Bookings extra, the settings and Remove included (30 Nov
// 2026, his pick: "literally everything" on this page, so a helper runs it without him); both are written to the history
// with her name (`book-cfg`, `book-remove`: the owner's lines, Settings → History), so a changed bank account or a
// deleted family is never silent.

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { query } from "./_generated/server";
import { mutation } from "./lib/fn";
import { FREE_UNTIL, makeOnline } from "./lib/onlineStudent";
import { MONTH_MS } from "./lib/bookings";
import { actor, viewer, type Perm } from "./lib/auth";
import { fail, log } from "./lib/backend";
import {
  BOOK_CFG_KEY,
  BOOK_CODE,
  BOOK_DAY_CAP,
  bookPhone,
  bookText,
  hiWords,
  M8_FROM,
  PASSES,
  BOOK_KEY,
  BANK_MAX,
  cleanBooking,
  cleanDetails,
  MSG_IDS,
  MSG_MAX,
  readCfg,
  sameName,
  lastOf,
  taDate,
  waysOn,
  type BookCfg,
  type BookDetails,
  type BookWay,
} from "./lib/bookings";

const token = v.optional(v.string());
const DAY_MS = 24 * 60 * 60_000;
/** Who works the bookings: the owner, or someone he gave the Bookings extra. */
const STAFF: Perm[] = ["bookings"];
const msgId = v.union(...MSG_IDS.map((m) => v.literal(m)));
const details = {
  kid: v.string(),
  school: v.string(),
  district: v.string(),
  way: v.string(),
  addr: v.string(),
  tel: v.string(),
  sibs: v.array(v.object({ name: v.string(), grade: v.number() })),
  gifts: v.optional(v.array(v.object({ name: v.string(), grade: v.number(), rel: v.string(), tel: v.string() }))),
};

/** His settings (Settings → Bookings), read the same way everywhere. */
export async function bookCfg(ctx: QueryCtx): Promise<BookCfg> {
  const row = await ctx.db
    .query("meta")
    .withIndex("by_key", (q) => q.eq("key", BOOK_CFG_KEY))
    .first();
  return readCfg(row?.value);
}

/** The app and the children's apps come when it is paid, or (cash on delivery) when the parcel leaves. */
const familyReady = (r: Doc<"bookings">) => !r.refAt && !r.retAt && (!!r.paidAt || (r.det?.way === "cod" && !!r.postAt));

async function getBooking(ctx: QueryCtx, id: Id<"bookings">): Promise<Doc<"bookings">> {
  const r = await ctx.db.get(id);
  if (!r) fail("That booking is gone.");
  return r;
}

async function byKey(ctx: QueryCtx, key: string): Promise<Doc<"bookings"> | null> {
  if (!BOOK_KEY.test(key)) return null;
  return await ctx.db
    .query("bookings")
    .withIndex("by_key", (q) => q.eq("key", key))
    .first();
}

/**
 * A booking from the website's form. Returns its code (the first one when the same person booked before), and since
 * 1 Dec 2026 what the website's last step needs for its one button: his WhatsApp number and the message the FAMILY
 * sends him, their name and code already in it (his ask: "they are the one send me the first message", so WhatsApp
 * never sees him starting the chat). No number set = no button there, and his list falls back to the SMS.
 */
export const add = mutation({
  args: {
    item: v.string(),
    name: v.string(),
    phone: v.string(),
    ref: v.string(),
    code: v.string(),
    /** A field people never see: a robot fills it in (then nothing is kept, and it is told all went well). */
    hp: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ code: string; again: boolean; wa: string; hi: string }> => {
    const b = cleanBooking(args);
    if (typeof b === "string") fail(b);
    const cfg = await bookCfg(ctx);
    // (the same shape for a robot: the honeypot must not be answerable apart from a real booking)
    const out = (code: string, again: boolean) => ({ code, again, wa: cfg.wa, hi: hiWords(cfg, b.name, code) });
    if (args.hp) return out(b.code, false);
    const mine = await ctx.db
      .query("bookings")
      .withIndex("by_phone", (q) => q.eq("phone", b.phone))
      .collect();
    const before = mine.find((r) => r.item === b.item && sameName(r.name, b.name));
    if (before) return out(before.code, true);
    const now = Date.now();
    const today = await ctx.db
      .query("bookings")
      .withIndex("by_at", (q) => q.gt("at", now - DAY_MS))
      .take(BOOK_DAY_CAP);
    if (today.length >= BOOK_DAY_CAP) fail("Too many bookings today. Please message ARISTORA on WhatsApp.");
    await ctx.db.insert("bookings", { ...b, at: now });
    return out(b.code, false);
  },
});

/**
 * They pressed that button (1 Dec 2026). OPEN on purpose, like `add`: the website has no sign-in, and the whole point
 * is that this happens before he has sent them anything. It needs that booking's own code AND its number together, it
 * writes one time on one row and nothing else, it answers the same whatever it finds (a wrong code tells a prober
 * nothing), and it never makes `onWhatsApp` true — opening WhatsApp is not sending, so his buttons stay pale until
 * their message really arrives and he ticks "They wrote".
 */
export const hiSent = mutation({
  args: { item: v.string(), code: v.string(), phone: v.string() },
  handler: async (ctx, args) => {
    const phone = bookPhone(args.phone);
    const code = args.code.trim().toUpperCase();
    if (!phone || !BOOK_CODE.test(code)) return true;
    const mine = await ctx.db
      .query("bookings")
      .withIndex("by_phone", (q) => q.eq("phone", phone))
      .collect();
    const r = mine.find((x) => x.code === code && x.item === args.item);
    if (r && !r.tapAt) await ctx.db.patch(r._id, { tapAt: Date.now() });
    return true;
  },
});

/** A booking that came on WhatsApp, typed in by him or his helper (the code is made on the phone, like the website's). */
export const addHand = mutation({
  args: { token, name: v.string(), phone: v.string(), ref: v.string(), code: v.string() },
  handler: async (ctx, args): Promise<{ id: Id<"bookings">; again: boolean }> => {
    await actor(ctx, args.token, STAFF);
    const b = cleanBooking({ item: "ol-2026", name: args.name, phone: args.phone, ref: args.ref, code: args.code });
    if (typeof b === "string") fail(b);
    const mine = await ctx.db
      .query("bookings")
      .withIndex("by_phone", (q) => q.eq("phone", b.phone))
      .collect();
    const before = mine.find((r) => r.item === b.item && sameName(r.name, b.name));
    if (before) return { id: before._id, again: true };
    if (mine.some((r) => r.code === b.code)) fail("Try again.");
    const id = await ctx.db.insert("bookings", { ...b, at: Date.now(), hand: true });
    return { id, again: false };
  },
});

export type BookingRow = {
  id: Id<"bookings">;
  item: string;
  name: string;
  phone: string;
  ref: string;
  code: string;
  at: number;
  /** When he ticked "called" (before 28 Nov 2026: "confirmed"), or null. */
  ok: number | null;
  key: string | null;
  hand: boolean;
  sent: Record<string, number>;
  det: (BookDetails & { at: number; by: "family" | "staff" }) | null;
  paidAt: number | null;
  paid: number | null;
  postAt: number | null;
  post: string | null;
  collAt: number | null;
  arrAt: number | null;
  missAt: number | null;
  refAt: number | null;
  retAt: number | null;
  /** Children's apps made from their list (younger brothers and sisters, gifted children). */
  kidsMade: number;
  sid: Id<"students"> | null;
  /**
   * The family app made for them: his index and 4-digit code (the join link lives only on the phone that made it);
   * `on` = opened on a phone at least once (29 Nov 2026: for a digital book, "tried it or not" is who to call).
   */
  app: { index: number; code: string; trial?: boolean; until?: number | null; on?: boolean } | null;
  /** When they sent a bank slip from their link (the picture: `slipUrl`). */
  slipAt: number | null;
  /** When they wrote first on WhatsApp (their page's button, or his "They wrote" tap), or null. */
  hiAt: number | null;
  /** When they pressed "message ARISTORA" at the end of the website's booking: they are about to write, or null. */
  tapAt: number | null;
};
const row = (r: Doc<"bookings">, app: BookingRow["app"] = null): BookingRow => ({
  id: r._id,
  item: r.item,
  name: r.name,
  phone: r.phone,
  ref: r.ref,
  code: r.code,
  at: r.at,
  ok: r.ok ?? null,
  key: r.key ?? null,
  hand: !!r.hand,
  sent: r.sent ?? {},
  det: r.det ? { ...r.det, gifts: r.det.gifts ?? [] } : null,
  paidAt: r.paidAt ?? null,
  paid: r.paid ?? null,
  postAt: r.postAt ?? null,
  post: r.post ?? null,
  collAt: r.collAt ?? null,
  arrAt: r.arrAt ?? null,
  missAt: r.missAt ?? null,
  refAt: r.refAt ?? null,
  retAt: r.retAt ?? null,
  kidsMade: [...(r.kids ?? []), ...(r.gk ?? [])].filter(Boolean).length,
  sid: r.sid ?? null,
  app,
  slipAt: r.slip ? (r.slipAt ?? r.at) : null,
  hiAt: r.hiAt ?? null,
  tapAt: r.tapAt ?? null,
});

/** The numbers line (the plan's last step): accounts made and used, passes given, used, and gifted children who started. */
export type BookStats = { apps: number; inApp: number; kids: number; passes: number; used: number; done: number };

/** A family's app was opened on a phone (it has a family device). */
const signedIn = async (ctx: QueryCtx, sid: Id<"students">) =>
  !!(await ctx.db
    .query("familyDevices")
    .withIndex("by_student", (q) => q.eq("studentId", sid))
    .first());

/** (`items`: the same rows as the list shows them, so each app's "opened" is read once.) */
async function statsOf(ctx: QueryCtx, rows: Doc<"bookings">[], items: BookingRow[]): Promise<BookStats> {
  const s: BookStats = { apps: 0, inApp: 0, kids: 0, passes: 0, used: 0, done: 0 };
  rows.forEach((r, i) => {
    if (r.sid) {
      s.apps++;
      if (items[i]?.app?.on) s.inApp++;
    }
    s.kids += [...(r.kids ?? []), ...(r.gk ?? [])].filter(Boolean).length;
  });
  for (const p of await ctx.db.query("passes").take(5000)) {
    if (p.key) s.passes++;
    if (p.usedAt && !p.named) s.used++;
    if (p.doneAt) s.done++;
  }
  return s;
}

async function appOf(ctx: QueryCtx, sid: Id<"students"> | undefined): Promise<BookingRow["app"]> {
  if (!sid) return null;
  const s = await ctx.db.get(sid);
  if (!s || !s.online || typeof s.index !== "number") return null;
  const c = await ctx.db
    .query("familyCodes")
    .withIndex("by_student", (q) => q.eq("studentId", sid))
    .first();
  return c ? { index: s.index, code: c.code, trial: !!s.trial, until: s.until ?? null, on: await signedIn(ctx, sid) } : null;
}

// ---- The digital book (29 Nov 2026): the app opens before they pay (its first parts), everything at Paid. ----

const HOUR_MS = 3_600_000;
/** When a new trial app closes if they don't pay (0 hours = at the digital book's last moment). */
const trialEnd = (c: BookCfg, now: number) => (c.trialHours > 0 ? now + c.trialHours * HOUR_MS : c.appLastAt);

/** Everything open for the family's own student (Paid, Collected, Delivered): free till FREE_UNTIL (+ the months earned). */
async function unlock(ctx: MutationCtx, r: Doc<"bookings">): Promise<void> {
  const s = r.sid ? await ctx.db.get(r.sid) : null;
  if (!s?.online) return;
  await ctx.db.patch(s._id, { trial: undefined, until: Math.max(s.trial ? 0 : (s.until ?? 0), FREE_UNTIL + (r.bonus ?? 0) * MONTH_MS) });
}
/** Paid taken back: locked again, for the trial's hours from now. */
async function relock(ctx: MutationCtx, r: Doc<"bookings">): Promise<void> {
  const s = r.sid ? await ctx.db.get(r.sid) : null;
  if (!s?.online) return;
  await ctx.db.patch(s._id, { trial: true, until: trialEnd(await bookCfg(ctx), Date.now()) });
}

/** Settings → Bookings: every booking, the newest first. `seenAt` = the newest this person had seen before. */
export const list = query({
  args: { token },
  handler: async (ctx, args): Promise<{ seenAt: number; items: BookingRow[]; stats: BookStats }> => {
    const me = await viewer(ctx, args.token, ...STAFF);
    const rows = await ctx.db.query("bookings").withIndex("by_at").order("desc").take(2000);
    const items: BookingRow[] = [];
    for (const r of rows) items.push(row(r, await appOf(ctx, r.sid)));
    return { seenAt: me.bookingsSeenAt ?? 0, items, stats: await statsOf(ctx, rows, items) };
  },
});

/**
 * How many came since this person last opened Settings → Bookings (the count on the gear; 99 at most), and the newest
 * booking of all (read or not: the app chimes when it changes, also while the Bookings page itself has just marked it).
 */
export const newCount = query({
  args: { token },
  handler: async (ctx, args): Promise<{ n: number; last: { name: string; ref: string; at: number } | null }> => {
    const me = await viewer(ctx, args.token, ...STAFF);
    const since = me.bookingsSeenAt ?? 0;
    const rows = await ctx.db
      .query("bookings")
      .withIndex("by_at", (q) => q.gt("at", since))
      .take(99);
    const l = await ctx.db.query("bookings").withIndex("by_at").order("desc").first();
    return { n: rows.length, last: l ? { name: l.name, ref: l.ref, at: l.at } : null };
  },
});

/** Seen up to `at` (never moves back). */
export const seen = mutation({
  args: { token, at: v.number() },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, STAFF);
    const at = Math.min(args.at, Date.now());
    if (at > (me.bookingsSeenAt ?? 0)) await ctx.db.patch(me._id, { bookingsSeenAt: at });
    return true;
  },
});

/** "Called" (before 28 Nov 2026: confirmed after his call), or not any more. */
export const confirm = mutation({
  args: { token, id: v.id("bookings"), ok: v.boolean() },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    await getBooking(ctx, args.id);
    await ctx.db.patch(args.id, { ok: args.ok ? Date.now() : undefined });
    return true;
  },
});

/** A test or a mistake, gone for good (the owner). */
export const remove = mutation({
  args: { token, id: v.id("bookings") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const row = await ctx.db.get(args.id);
    if (row) {
      await ctx.db.delete(args.id);
      // It can't be undone, so the history keeps who removed whom (the owner's lines).
      await log(ctx, null, Date.now(), { kind: "book-remove", value: `${row.name} (${row.code})` });
    }
    return true;
  },
});

/**
 * The families' links: a secret per booking, made on the phone that opens the list (never by the server: Convex's own
 * random numbers are seeded) and kept for good. A booking that has one keeps it; a secret already used is refused.
 */
export const setKeys = mutation({
  args: { token, items: v.array(v.object({ id: v.id("bookings"), key: v.string() })) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    if (args.items.length > 500) fail("Too many at once.");
    let n = 0;
    for (const it of args.items) {
      if (!BOOK_KEY.test(it.key)) fail("This phone couldn't make a safe link. Update the browser.");
      const r = await ctx.db.get(it.id);
      if (!r || r.key) continue;
      if (await byKey(ctx, it.key)) continue;
      await ctx.db.patch(r._id, { key: it.key });
      n++;
    }
    return n;
  },
});

/**
 * "They wrote" (30 Nov 2026): the family wrote to him on WhatsApp itself (not from their page's button), so his WhatsApp
 * messages go into their chat; or not (a wrong tap).
 */
export const setHi = mutation({
  args: { token, id: v.id("bookings"), on: v.boolean() },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    await getBooking(ctx, args.id);
    await ctx.db.patch(args.id, { hiAt: args.on ? Date.now() : undefined });
    return true;
  },
});

/** A message opened on WhatsApp (M1 to M9: when) or as an SMS (`sms`), or taken back (a wrong tap). */
export const mark = mutation({
  args: { token, id: v.id("bookings"), m: msgId, on: v.boolean() },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    const sent = { ...(r.sent ?? {}) };
    if (args.on) sent[args.m] = Date.now();
    else delete sent[args.m];
    await ctx.db.patch(r._id, { sent });
    return true;
  },
});

/** The family's details typed in by him or his helper (when they answered on WhatsApp, not on their link). */
export const saveDetails = mutation({
  args: { token, id: v.id("bookings"), ...details },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    const d = cleanDetails(args);
    if (typeof d === "string") fail(d);
    await ctx.db.patch(r._id, { det: { ...d, at: Date.now(), by: "staff" }, ...appsFollow(r, d) });
    return true;
  },
});

/** A list changed (a child added, removed or moved): each child's app follows his name, never his old place. */
function follow(old: { name: string }[], ids: (Id<"students"> | null)[] | undefined, now: { name: string }[]): (Id<"students"> | null)[] | undefined {
  if (!ids?.some(Boolean)) return ids;
  const left = old.map((c, i) => ({ n: c.name.trim().toLowerCase(), id: ids[i] ?? null }));
  return now.map((c) => {
    const at = left.findIndex((x) => x.id && x.n === c.name.trim().toLowerCase());
    if (at < 0) return null;
    const id = left[at].id;
    left.splice(at, 1);
    return id;
  });
}
const appsFollow = (r: Doc<"bookings">, d: BookDetails) => ({
  kids: follow(r.det?.sibs ?? [], r.kids, d.sibs),
  gk: follow(r.det?.gifts ?? [], r.gk, d.gifts),
});

/** Paid (he saw the money in his bank, or took the cash): how much; or not paid (a wrong tap). */
export const pay = mutation({
  args: { token, id: v.id("bookings"), amount: v.union(v.number(), v.null()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    if (args.amount === null) {
      if (r.postAt || r.collAt) fail("It is posted or collected already. Take that back first.");
      await ctx.db.patch(r._id, { paidAt: undefined, paid: undefined });
      await relock(ctx, r);
      return true;
    }
    const a = Math.round(args.amount);
    if (!Number.isFinite(a) || a <= 0 || a > 100_000) fail("Type the amount paid, in rupees.");
    await ctx.db.patch(r._id, { paidAt: r.paidAt ?? Date.now(), paid: a });
    if (!r.refAt) await unlock(ctx, r);
    return true;
  },
});

/** Posted, with the registered post number; or not posted (a wrong tap). */
export const setPost = mutation({
  args: { token, id: v.id("bookings"), no: v.union(v.string(), v.null()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    if (args.no === null) {
      await ctx.db.patch(r._id, { postAt: undefined, post: undefined, arrAt: undefined, missAt: undefined });
      return true;
    }
    const no = args.no.replace(/\s+/g, " ").trim().toUpperCase().slice(0, 40);
    if (no.length < 3) fail("Type the registered post number (or the courier's tracking number) from the receipt.");
    // The book in the app and the class's printed book are never posted (29 Nov 2026: his list offered "Posted…" to every
    // paid family): change their way first.
    if (r.det?.way === "app" || r.det?.way === "collect") fail(r.det.way === "app" ? "This family has the book in the app: nothing to post." : "This family collects at the class.");
    if (!r.paidAt && r.det?.way !== "cod") fail("Mark it paid first.");
    await ctx.db.patch(r._id, { postAt: r.postAt ?? Date.now(), post: no, collAt: undefined, retAt: undefined });
    // Cash on delivery: the app opens fully with the parcel (MD carries it), as at Paid.
    if (r.det?.way === "cod" && !r.refAt) await unlock(ctx, r);
    return true;
  },
});

/** Collected at the class (the village), with the cash taken then if it wasn't paid; or not collected. */
export const setCollected = mutation({
  args: { token, id: v.id("bookings"), on: v.boolean(), cash: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    if (!args.on) {
      await ctx.db.patch(r._id, { collAt: undefined });
      return true;
    }
    if (r.postAt) fail("It was posted. Take the post back first.");
    const patch: Partial<Doc<"bookings">> = { collAt: Date.now() };
    if (!r.paidAt) {
      const a = Math.round(args.cash ?? 0);
      if (!Number.isFinite(a) || a <= 0 || a > 100_000) fail("Type the cash taken, in rupees.");
      patch.paidAt = Date.now();
      patch.paid = a;
    }
    await ctx.db.patch(r._id, patch);
    if (!r.refAt) await unlock(ctx, r);
    return true;
  },
});

/** Cash on delivery: delivered and the cash collected by the courier (how much), or not (a wrong tap). */
export const setDelivered = mutation({
  args: { token, id: v.id("bookings"), cash: v.union(v.number(), v.null()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    if (r.det?.way !== "cod") fail("Only for cash on delivery.");
    if (args.cash === null) {
      await ctx.db.patch(r._id, { paidAt: undefined, paid: undefined, arrAt: undefined });
      await relock(ctx, r);
      return true;
    }
    if (!r.postAt) fail("Mark it sent first.");
    const a = Math.round(args.cash);
    if (!Number.isFinite(a) || a <= 0 || a > 100_000) fail("Type the cash collected, in rupees.");
    const now = Date.now();
    await ctx.db.patch(r._id, { paidAt: r.paidAt ?? now, paid: a, arrAt: r.arrAt ?? now, retAt: undefined });
    await unlock(ctx, r);
    return true;
  },
});

/** Cash on delivery refused: the parcel came back (or not: a wrong tap). */
export const setReturned = mutation({
  args: { token, id: v.id("bookings"), on: v.boolean() },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    if (args.on && r.paidAt) fail("It was paid.");
    await ctx.db.patch(r._id, { retAt: args.on ? Date.now() : undefined });
    return true;
  },
});

/** Arrived (the family said so), not yet, or neither (a wrong tap). */
export const setArrived = mutation({
  args: { token, id: v.id("bookings"), v: v.union(v.literal("yes"), v.literal("no"), v.literal("clear")) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    const now = Date.now();
    if (args.v === "yes") await ctx.db.patch(r._id, { arrAt: now, missAt: undefined });
    else if (args.v === "no") await ctx.db.patch(r._id, { arrAt: undefined, missAt: now });
    else await ctx.db.patch(r._id, { arrAt: undefined, missAt: undefined });
    return true;
  },
});

/** The money given back (the book didn't arrive in time), or not. */
export const setRefund = mutation({
  args: { token, id: v.id("bookings"), on: v.boolean() },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    if (args.on && !r.paidAt) fail("It wasn't paid.");
    await ctx.db.patch(r._id, { refAt: args.on ? Date.now() : undefined });
    // Money given back: the family's app closes; taken back: open again.
    const s = r.sid ? await ctx.db.get(r.sid) : null;
    if (s?.online) {
      if (args.on) await ctx.db.patch(s._id, { until: Date.now() });
      else await unlock(ctx, r);
    }
    return true;
  },
});

/**
 * The family app for a paid family (28 Nov 2026; his answer: "minutes after paying"): an online student (grade 11, the
 * O/L map; the O/L Sakarath book, all open), his index, a 4-digit code and a one-time join link made on this phone
 * (only its SHA-256 comes here). Again = the same student and code, a new link (the old unused one stops).
 */
export const makeApp = mutation({
  args: { token, id: v.id("bookings"), code: v.string(), linkHash: v.string() },
  handler: async (ctx, args): Promise<{ index: number; code: string }> => {
    const me = await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    if (!familyReady(r)) fail("Mark it paid first (for cash on delivery: sent).");
    const made = await makeOnline(ctx, { existing: r.sid, name: r.det?.kid ?? r.name, grade: 11, bk: r._id, code: args.code, linkHash: args.linkHash, by: me._id });
    if (r.sid !== made.sid) await ctx.db.patch(r._id, { sid: made.sid });
    await unlock(ctx, { ...r, sid: made.sid });
    return { index: made.index, code: made.code };
  },
});

/**
 * His "deny the permission" (29 Nov 2026): the family's app closes at once (a stranger, a refund, anything), or opens
 * again (paid: everything; not paid: a new trial from now).
 */
export const closeApp = mutation({
  args: { token, id: v.id("bookings"), on: v.boolean() },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const r = await getBooking(ctx, args.id);
    const s = r.sid ? await ctx.db.get(r.sid) : null;
    if (!s?.online) fail("This family has no app yet.");
    if (args.on) await ctx.db.patch(s._id, { until: Date.now() });
    else if (r.paidAt && !r.refAt) await unlock(ctx, r);
    else await ctx.db.patch(s._id, { trial: true, until: trialEnd(await bookCfg(ctx), Date.now()) });
    return true;
  },
});

/** The bank slip a family sent from its link (a picture only his helpers see), to check against the bank. */
export const slipUrl = query({
  args: { token, id: v.id("bookings") },
  handler: async (ctx, args): Promise<string | null> => {
    await viewer(ctx, args.token, ...STAFF);
    const r = await getBooking(ctx, args.id);
    return r.slip ? await ctx.storage.getUrl(r.slip) : null;
  },
});

// ---- His settings (the owner): the price, the post, his bank, his number and name, the place, the videos, the dates,
// the taste picture and his own words for the messages. ----

export type CfgView = BookCfg & { tasteUrl: string | null; paperKb: number };

/**
 * What each setting is called in the history (30 Nov 2026): the owner gave the whole page away, so a change to the
 * money, the bank account or the words he sends families is kept with the name of whoever made it. `msgs` is handled on
 * its own (one message at a time); `taste` and `paper` are files, logged where they are set.
 */
const CFG_WORDS: Partial<Record<keyof BookCfg, string>> = {
  price: "the price",
  post: "the post",
  bank: "the bank details",
  wa: "the WhatsApp number",
  me: "his name",
  place: "the place to collect it",
  video: "the first video link",
  video2: "the second video link",
  lastAt: "the last day",
  backAt: "the day he comes back",
  cod: "cash on delivery",
  codFee: "the cash-on-delivery charge",
  courier: "the courier",
  codLastAt: "cash on delivery's last day",
  appLastAt: "the app's last day",
  trialHours: "the free hours",
  postOn: "posting",
  predKey: "the paper's unit",
  predMins: "the exam clock",
  hiText: "the words families send you",
};

export const cfg = query({
  args: { token },
  handler: async (ctx, args): Promise<CfgView> => {
    await viewer(ctx, args.token, ...STAFF);
    const c = await bookCfg(ctx);
    const tasteUrl = c.taste ? await ctx.storage.getUrl(c.taste as Id<"_storage">) : null;
    const paper = c.paper ? await ctx.db.system.get(c.paper as Id<"_storage">) : null;
    return { ...c, tasteUrl, paperKb: paper ? Math.round(paper.size / 1024) : 0 };
  },
});

export const setCfg = mutation({
  args: {
    token,
    price: v.optional(v.number()),
    post: v.optional(v.number()),
    bank: v.optional(v.string()),
    wa: v.optional(v.string()),
    me: v.optional(v.string()),
    place: v.optional(v.string()),
    video: v.optional(v.string()),
    video2: v.optional(v.string()),
    lastAt: v.optional(v.number()),
    backAt: v.optional(v.number()),
    cod: v.optional(v.boolean()),
    appLastAt: v.optional(v.number()),
    trialHours: v.optional(v.number()),
    postOn: v.optional(v.boolean()),
    predKey: v.optional(v.string()),
    predMins: v.optional(v.number()),
    hiText: v.optional(v.string()),
    codFee: v.optional(v.number()),
    courier: v.optional(v.string()),
    codLastAt: v.optional(v.number()),
    /** One message's words (empty text = back to the default). */
    msg: v.optional(v.object({ id: msgId, text: v.string() })),
  },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const row = await ctx.db
      .query("meta")
      .withIndex("by_key", (q) => q.eq("key", BOOK_CFG_KEY))
      .first();
    const c = readCfg(row?.value);
    const money = (x: number | undefined, what: string) => {
      if (x === undefined) return undefined;
      if (!Number.isFinite(x) || x < 0 || x > 100_000) fail(`${what}: type rupees.`);
      return Math.round(x);
    };
    const next: BookCfg = { ...c, msgs: { ...c.msgs } };
    const price = money(args.price, "The price");
    if (price !== undefined) {
      if (price === 0) fail("The price can't be 0.");
      next.price = price;
    }
    const post = money(args.post, "The post");
    if (post !== undefined) next.post = post;
    if (args.bank !== undefined) next.bank = args.bank.trim().slice(0, BANK_MAX);
    if (args.wa !== undefined) {
      const w = readCfg({ wa: args.wa }).wa;
      if (args.wa.trim() && !w) fail("Your WhatsApp number: a Sri Lankan mobile, like 077 123 4567.");
      next.wa = w;
    }
    if (args.me !== undefined) next.me = readCfg({ me: args.me }).me;
    if (args.place !== undefined) next.place = args.place.trim().slice(0, 120);
    for (const k of ["video", "video2"] as const) {
      const x = args[k];
      if (x === undefined) continue;
      const t = x.trim();
      if (t && !/^https:\/\/\S+$/.test(t)) fail("A video's link starts with https://");
      next[k] = t.slice(0, 300);
    }
    if (args.lastAt !== undefined) {
      if (!Number.isFinite(args.lastAt) || args.lastAt <= 0) fail("Pick the last day.");
      next.lastAt = args.lastAt;
    }
    if (args.backAt !== undefined) next.backAt = Number.isFinite(args.backAt) && args.backAt > 0 ? args.backAt : 0;
    if (args.cod !== undefined) next.cod = args.cod;
    if (args.postOn !== undefined) next.postOn = args.postOn;
    if (args.appLastAt !== undefined) {
      if (!Number.isFinite(args.appLastAt) || args.appLastAt <= 0) fail("Pick the last day for the app.");
      next.appLastAt = args.appLastAt;
    }
    if (args.trialHours !== undefined) {
      const h = Math.round(args.trialHours);
      if (!Number.isFinite(h) || h < 0 || h > 24 * 30) fail("The free hours: 0 to 720.");
      next.trialHours = h;
    }
    if (args.predKey !== undefined) next.predKey = readCfg({ predKey: args.predKey }).predKey;
    if (args.hiText !== undefined) {
      const t = args.hiText.replace(/\r\n?/g, "\n").trim();
      if (t.length > MSG_MAX) fail(`That message holds ${MSG_MAX} letters at most.`);
      next.hiText = t;
    }
    if (args.predMins !== undefined) next.predMins = readCfg({ predMins: args.predMins }).predMins;
    const codFee = money(args.codFee, "The cash on delivery charge");
    if (codFee !== undefined) next.codFee = codFee;
    if (args.courier !== undefined) next.courier = readCfg({ courier: args.courier }).courier;
    if (args.codLastAt !== undefined) {
      if (!Number.isFinite(args.codLastAt) || args.codLastAt <= 0) fail("Pick the last day for cash on delivery.");
      next.codLastAt = args.codLastAt;
    }
    if (args.msg) {
      const t = args.msg.text.replace(/\r\n?/g, "\n").trim();
      if (t.length > MSG_MAX) fail(`A message holds ${MSG_MAX} letters at most.`);
      if (t) next.msgs[args.msg.id] = t;
      else delete next.msgs[args.msg.id];
    }
    if (row) await ctx.db.patch(row._id, { value: next });
    else await ctx.db.insert("meta", { key: BOOK_CFG_KEY, value: next });
    const changed = (Object.keys(CFG_WORDS) as (keyof BookCfg)[]).filter((k) => next[k] !== c[k]).map((k) => CFG_WORDS[k]!);
    if (args.msg) changed.push(`the ${args.msg.id.toUpperCase()} message's words`);
    if (changed.length) await log(ctx, null, Date.now(), { kind: "book-cfg", value: changed.join(", ") });
    return true;
  },
});

/** An address for the taste picture (the phone that sets it sends it there, then `setTaste`). */
export const tasteUrl = mutation({
  args: { token },
  handler: async (ctx, args): Promise<string> => {
    await actor(ctx, args.token, STAFF);
    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * The prediction paper's print PDF (29 Nov 2026): paid families download it from the app with their name on each page.
 * A new file, or none; the old one is deleted. It lives only in the database's storage (never in the public code).
 */
export const setPaper = mutation({
  args: { token, file: v.union(v.id("_storage"), v.null()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const row = await ctx.db
      .query("meta")
      .withIndex("by_key", (q) => q.eq("key", BOOK_CFG_KEY))
      .first();
    const c = readCfg(row?.value);
    if (args.file) {
      const meta = await ctx.db.system.get(args.file);
      if (!meta || meta.contentType !== "application/pdf") {
        await ctx.storage.delete(args.file).catch(() => {});
        fail("That isn't a PDF.");
      }
      if (meta.size > 50_000_000) fail("The PDF is too big (50 MB at most).");
    }
    if (c.paper && c.paper !== args.file) await ctx.storage.delete(c.paper as Id<"_storage">).catch(() => {});
    const next = { ...c, paper: args.file ?? null };
    if (row) await ctx.db.patch(row._id, { value: next });
    else await ctx.db.insert("meta", { key: BOOK_CFG_KEY, value: next });
    await log(ctx, null, Date.now(), { kind: "book-cfg", value: args.file ? "the paper's PDF" : "the paper's PDF (removed)" });
    return true;
  },
});

/** The taste picture on the families' page (a new file), or none; the old file is deleted. */
export const setTaste = mutation({
  args: { token, file: v.union(v.id("_storage"), v.null()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, STAFF);
    const row = await ctx.db
      .query("meta")
      .withIndex("by_key", (q) => q.eq("key", BOOK_CFG_KEY))
      .first();
    const c = readCfg(row?.value);
    if (args.file) {
      const meta = await ctx.db.system.get(args.file);
      if (!meta || !(meta.contentType ?? "").startsWith("image/")) fail("That isn't a picture.");
      if (meta.size > 3_000_000) fail("The picture is too big (3 MB at most).");
    }
    if (c.taste && c.taste !== args.file) await ctx.storage.delete(c.taste as Id<"_storage">).catch(() => {});
    const next = { ...c, taste: args.file ?? null };
    if (row) await ctx.db.patch(row._id, { value: next });
    else await ctx.db.insert("meta", { key: BOOK_CFG_KEY, value: next });
    await log(ctx, null, Date.now(), { kind: "book-cfg", value: args.file ? "the taste picture" : "the taste picture (removed)" });
    return true;
  },
});

// ---- The family's own link (open: only with its secret) ----

export type OrderView = {
  name: string;
  code: string;
  phone: string;
  /** When they booked, and when they gave the details (the page's timeline). */
  at: number;
  detAt: number | null;
  det: BookDetails | null;
  price: number;
  post: number;
  bank: string;
  wa: string;
  place: string;
  lastAt: number;
  backAt: number;
  cod: boolean;
  codFee: number;
  courier: string;
  codLastAt: number;
  video: string;
  retAt: number | null;
  paidAt: number | null;
  paid: number | null;
  postAt: number | null;
  postNo: string | null;
  collAt: number | null;
  arrAt: number | null;
  refAt: number | null;
  closed: boolean;
  taste: string | null;
  /** The family app, once his account is made (index and code); `trial` = not paid yet (its first parts only), `until`. */
  app: { index: number; pin: string; trial: boolean; until: number | null } | null;
  /** The ways the page offers now, the digital book's last moment and its free hours, the slip they sent. */
  ways: BookWay[];
  appLastAt: number;
  trialHours: number;
  slipAt: number | null;
  /** After the exam (from `giftsFrom`): their gift passes, their younger children's accounts, free months earned. */
  giftsFrom: number;
  passes: { key: string | null; earned: boolean; used: boolean; child: string | null; grade: number | null; done: boolean }[];
  kids: ({ index: number; pin: string } | null)[];
  /** The gifted children's apps (by their place in det.gifts). */
  gifted: ({ index: number; pin: string } | null)[];
  /** True once the children's apps can be made (paid, or the cash on delivery parcel sent). */
  ready: boolean;
  bonus: number;
  until: number;
  /** When they pressed WhatsApp on this page (they write first: 30 Nov 2026), or null. */
  hiAt: number | null;
};

export const order = query({
  args: { key: v.string() },
  handler: async (ctx, args): Promise<OrderView | null> => {
    const r = await byKey(ctx, args.key);
    if (!r) return null;
    const c = await bookCfg(ctx);
    let app: OrderView["app"] = null;
    if (r.sid) {
      const s = await ctx.db.get(r.sid);
      const code = await ctx.db
        .query("familyCodes")
        .withIndex("by_student", (q) => q.eq("studentId", r.sid!))
        .first();
      if (s && s.online && typeof s.index === "number" && code) app = { index: s.index, pin: code.code, trial: !!s.trial, until: s.until ?? null };
    }
    const det = r.det
      ? { kid: r.det.kid, school: r.det.school, district: r.det.district, way: r.det.way, addr: r.det.addr, tel: r.det.tel, sibs: r.det.sibs, gifts: r.det.gifts ?? [] }
      : null;
    return {
      name: r.name,
      code: r.code,
      phone: r.phone,
      at: r.at,
      detAt: r.det?.at ?? null,
      det,
      price: c.price,
      post: c.post,
      bank: c.bank,
      wa: c.wa,
      place: c.place,
      lastAt: c.lastAt,
      backAt: c.backAt,
      cod: c.cod,
      codFee: c.codFee,
      courier: c.courier,
      codLastAt: c.codLastAt,
      video: c.video,
      ways: waysOn(c),
      appLastAt: c.appLastAt,
      trialHours: c.trialHours,
      slipAt: r.slip ? (r.slipAt ?? r.at) : null,
      retAt: r.retAt ?? null,
      paidAt: r.paidAt ?? null,
      paid: r.paid ?? null,
      postAt: r.postAt ?? null,
      postNo: r.post ?? null,
      collAt: r.collAt ?? null,
      arrAt: r.arrAt ?? null,
      refAt: r.refAt ?? null,
      closed: !!r.sent?.m9 && !r.paidAt,
      taste: c.taste ? await ctx.storage.getUrl(c.taste as Id<"_storage">) : null,
      app,
      giftsFrom: M8_FROM,
      passes: await passesOf(ctx, r._id),
      kids: await kidsOf(ctx, r.kids ?? []),
      gifted: await kidsOf(ctx, r.gk ?? []),
      ready: familyReady(r),
      bonus: r.bonus ?? 0,
      until: FREE_UNTIL,
      hiAt: r.hiAt ?? null,
    };
  },
});

/**
 * The family pressed WhatsApp on their page (30 Nov 2026, open: only with their secret): they write "Hi" to ARISTORA
 * first, with their code and link, so his messages go into a chat they started (WhatsApp restricts a number that starts
 * many chats with people who never wrote). The first press is kept.
 */
export const orderHi = mutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const r = await byKey(ctx, args.key);
    if (!r) fail("இந்த link வேலை செய்யவில்லை. (This link doesn't work.)");
    if (!r.hiAt) await ctx.db.patch(r._id, { hiAt: Date.now() });
    return true;
  },
});

async function passesOf(ctx: QueryCtx, bk: Id<"bookings">): Promise<OrderView["passes"]> {
  const out: OrderView["passes"] = [];
  for (const p of await ctx.db
    .query("passes")
    .withIndex("by_bk", (q) => q.eq("bk", bk))
    .collect()) {
    if (p.named) continue;
    const s = p.sid ? await ctx.db.get(p.sid) : null;
    out.push({ key: p.key ?? null, earned: !!p.earned, used: !!p.usedAt, child: s ? s.name.split(" ")[0] : null, grade: s?.grade ?? null, done: !!p.doneAt });
  }
  return out;
}

async function kidsOf(ctx: QueryCtx, ids: (Id<"students"> | null)[]): Promise<OrderView["kids"]> {
  const out: OrderView["kids"] = [];
  for (const id of ids) out.push(id ? await appOf(ctx, id).then((a) => (a ? { index: a.index, pin: a.code } : null)) : null);
  return out;
}

/** A paid family's booking from its link, after the exam (the passes and the children's accounts). */
async function giftsBooking(ctx: QueryCtx, key: string): Promise<Doc<"bookings">> {
  const r = await byKey(ctx, key);
  if (!r) fail("இந்த link வேலை செய்யவில்லை. (This link doesn't work.)");
  if (!r.paidAt || r.refAt) fail("Book-க்கு காசு செலுத்திய குடும்பங்களுக்கு மட்டும். (Paid families only.)");
  if (Date.now() < M8_FROM) fail("டிசம்பர் 18 முதல். (From 18 December.)");
  return r;
}

/**
 * Their gift passes (open: the family's own link). The PASSES are made the first time, and every pass without a secret
 * (the first ones, and the ones they earned) gets one of the secrets their phone made.
 */
export const orderPasses = mutation({
  args: { key: v.string(), keys: v.array(v.string()) },
  handler: async (ctx, args) => {
    const r = await giftsBooking(ctx, args.key);
    if (args.keys.length > 20) fail("Too many.");
    const now = Date.now();
    let mine = await ctx.db
      .query("passes")
      .withIndex("by_bk", (q) => q.eq("bk", r._id))
      .collect();
    for (let i = mine.filter((p) => !p.earned && !p.named).length; i < PASSES; i++) await ctx.db.insert("passes", { bk: r._id, at: now });
    mine = await ctx.db
      .query("passes")
      .withIndex("by_bk", (q) => q.eq("bk", r._id))
      .collect();
    const keys = [...args.keys];
    for (const p of mine) {
      if (p.key) continue;
      const k = keys.shift();
      if (!k) break;
      if (!BOOK_KEY.test(k)) fail("This phone couldn't make a safe link. Update the browser.");
      const taken =
        (await ctx.db
          .query("passes")
          .withIndex("by_key", (q) => q.eq("key", k))
          .first()) || (await byKey(ctx, k));
      if (taken) continue;
      await ctx.db.patch(p._id, { key: k });
    }
    return true;
  },
});

/**
 * Their children's apps (open: the family's own link; 29 Nov 2026: when it is paid, or the cash on delivery parcel
 * sent): one online student for each younger brother or sister (`list: "sibs"`) and each gifted child (`"gifts"`: with
 * a used pass, so his first Level thanks them); his code and join link made on their phone.
 */
export const orderKids = mutation({
  args: { key: v.string(), items: v.array(v.object({ list: v.optional(v.union(v.literal("sibs"), v.literal("gifts"))), i: v.number(), code: v.string(), linkHash: v.string() })) },
  handler: async (ctx, args): Promise<{ list: "sibs" | "gifts"; i: number; index: number; code: string }[]> => {
    const r = await byKey(ctx, args.key);
    if (!r) fail("இந்த link வேலை செய்யவில்லை. (This link doesn't work.)");
    if (!familyReady(r)) fail("காசு செலுத்திய பிறகு. (After paying.)");
    if (args.items.length > 12) fail("Too many.");
    const now = Date.now();
    const kids = [...(r.kids ?? [])];
    const gk = [...(r.gk ?? [])];
    const out: { list: "sibs" | "gifts"; i: number; index: number; code: string }[] = [];
    for (const it of args.items) {
      const list = it.list ?? "sibs";
      const child = list === "sibs" ? r.det?.sibs[it.i] : r.det?.gifts?.[it.i];
      if (!child) continue;
      const have = list === "sibs" ? kids : gk;
      const made = await makeOnline(ctx, {
        existing: have[it.i] ?? null,
        name: child.name,
        grade: child.grade,
        ...(list === "sibs" ? { bk: r._id } : {}),
        code: it.code,
        linkHash: it.linkHash,
        by: null,
      });
      while (have.length <= it.i) have.push(null);
      if (list === "gifts" && have[it.i] !== made.sid) {
        const tel = (child as { tel?: string }).tel || undefined;
        const pid = await ctx.db.insert("passes", { bk: r._id, at: now, usedAt: now, sid: made.sid, named: true, ...(tel ? { phone: tel } : {}) });
        await ctx.db.patch(made.sid, { gift: pid });
      }
      have[it.i] = made.sid;
      out.push({ list, i: it.i, index: made.index, code: made.code });
    }
    await ctx.db.patch(r._id, { kids, gk });
    return out;
  },
});

/**
 * The family's own app, from its link (29 Nov 2026, his: "we are giving them product before purchase. After purchase,
 * we are going to unlock"): open, only with the booking's secret, once its details are in. Not paid = a trial: its
 * first parts open (students.trial), closing after his free hours (students.until; again = the same end, a new join link,
 * and a closed one stays closed until they pay). Paid = everything (as makeApp). The code and the join link are made on
 * their phone; only the link's SHA-256 comes here.
 */
export const orderTrial = mutation({
  args: { key: v.string(), code: v.string(), linkHash: v.string() },
  handler: async (ctx, args): Promise<{ index: number; code: string; trial: boolean; until: number | null }> => {
    const r = await byKey(ctx, args.key);
    if (!r) fail("இந்த link வேலை செய்யவில்லை. (This link doesn't work.)");
    if (!r.det) fail("முதலில் உங்கட விவரத்தை அனுப்புங்க. (Your details first.)");
    if (r.refAt || r.retAt) fail("இந்த order மூடப்பட்டது: ARISTORA-க்கு WhatsApp பண்ணுங்க. (This order is closed.)");
    const c = await bookCfg(ctx);
    const now = Date.now();
    const paid = !!r.paidAt;
    const old = r.sid ? await ctx.db.get(r.sid) : null;
    if (!paid) {
      if (old?.online && typeof old.until === "number" && old.until < now) {
        fail(`இலவச நேரம் முடிஞ்சுது: Rs ${c.price} செலுத்தினா app மீண்டும் திறக்கும். (The free time is over: pay to open it again.)`);
      }
      if (now > lastOf(c, null)) fail("மன்னிக்கவும்: நேரம் முடிஞ்சுது. (Sorry: it is too late.)");
    }
    const made = await makeOnline(ctx, { existing: r.sid, name: r.det.kid, grade: 11, bk: r._id, code: args.code, linkHash: args.linkHash, by: null });
    if (r.sid !== made.sid) await ctx.db.patch(r._id, { sid: made.sid });
    if (paid && !r.refAt) await unlock(ctx, { ...r, sid: made.sid });
    else {
      const s = await ctx.db.get(made.sid);
      const again = !!old && old._id === made.sid && !!s?.trial && typeof s.until === "number";
      await ctx.db.patch(made.sid, { trial: true, until: again ? s!.until! : trialEnd(c, now) });
    }
    const s = await ctx.db.get(made.sid);
    return { index: made.index, code: made.code, trial: !!s?.trial, until: s?.until ?? null };
  },
});

const SLIPS_MAX = 5;
/** Where the family's phone uploads its bank slip (open: only with the booking's secret, not paid yet, 5 at most). */
export const orderSlipUrl = mutation({
  args: { key: v.string() },
  handler: async (ctx, args): Promise<string> => {
    const r = await byKey(ctx, args.key);
    if (!r?.det) fail("இந்த link வேலை செய்யவில்லை. (This link doesn't work.)");
    if (r.paidAt) fail("காசு ஏற்கனவே வந்துட்டு. (Already paid.)");
    if ((r.slips ?? 0) >= SLIPS_MAX) fail("போதும்: slip-ஐ WhatsApp-ல அனுப்புங்க. (Too many: send it on WhatsApp.)");
    return await ctx.storage.generateUploadUrl();
  },
});
/** The slip they uploaded: a picture only (4 MB at most); the one before it is deleted. */
export const orderSlip = mutation({
  args: { key: v.string(), file: v.id("_storage") },
  handler: async (ctx, args) => {
    const r = await byKey(ctx, args.key);
    if (!r?.det || r.paidAt || (r.slips ?? 0) >= SLIPS_MAX) {
      await ctx.storage.delete(args.file).catch(() => {});
      fail("இந்த link வேலை செய்யவில்லை. (This link doesn't work.)");
    }
    const meta = await ctx.db.system.get(args.file);
    if (!meta || !(meta.contentType ?? "").startsWith("image/") || meta.size > 4_000_000) {
      await ctx.storage.delete(args.file).catch(() => {});
      fail("Slip-ன் photo மட்டும் (4 MB வரை). (A photo of the slip only.)");
    }
    if (r.slip && r.slip !== args.file) await ctx.storage.delete(r.slip).catch(() => {});
    await ctx.db.patch(r._id, { slip: args.file, slipAt: Date.now(), slips: (r.slips ?? 0) + 1 });
    return true;
  },
});

/** A gift pass's page (open: only with the pass's secret): who gave it, and whether it was used. */
export const pass = query({
  args: { key: v.string() },
  handler: async (ctx, args): Promise<{ from: string; used: boolean; until: number } | null> => {
    if (!BOOK_KEY.test(args.key)) return null;
    const p = await ctx.db
      .query("passes")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    const r = p ? await ctx.db.get(p.bk) : null;
    if (!p || !r || r.refAt) return null;
    return { from: r.det?.kid ?? r.name, used: !!p.usedAt, until: FREE_UNTIL };
  },
});

/**
 * A gift pass used (open: only with the pass's secret, once): an online student for the child (grade 6 to 11), a new
 * WhatsApp number (not already in ARISTORA), his code and join link made on this phone.
 */
export const claimPass = mutation({
  args: { key: v.string(), name: v.string(), grade: v.number(), phone: v.string(), code: v.string(), linkHash: v.string() },
  handler: async (ctx, args): Promise<{ index: number; code: string }> => {
    if (!BOOK_KEY.test(args.key)) fail("இந்த pass வேலை செய்யவில்லை. (This pass doesn't work.)");
    const p = await ctx.db
      .query("passes")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    const r = p ? await ctx.db.get(p.bk) : null;
    if (!p || !r || r.refAt) fail("இந்த pass வேலை செய்யவில்லை. (This pass doesn't work.)");
    if (p.usedAt) fail("இந்த pass ஏற்கனவே பயன்படுத்தப்பட்டது. (Already used.)");
    const name = bookText(args.name);
    if (name.length < 2) fail("பிள்ளையின் பெயர் தேவை. (The child's name.)");
    const phone = bookPhone(args.phone);
    if (!phone) fail("WhatsApp number தேவை (like 077 123 4567).");
    const known =
      (await ctx.db
        .query("bookings")
        .withIndex("by_phone", (q) => q.eq("phone", phone))
        .first()) ||
      (await ctx.db
        .query("passes")
        .withIndex("by_phone", (q) => q.eq("phone", phone))
        .first());
    if (known) fail("இந்த number ஏற்கனவே ARISTORA-வில் இருக்கு: pass புதிய குடும்பங்களுக்கு. (This number is already with ARISTORA.)");
    const made = await makeOnline(ctx, { name, grade: args.grade, code: args.code, linkHash: args.linkHash, by: null });
    await ctx.db.patch(made.sid, { gift: p._id });
    await ctx.db.patch(p._id, { usedAt: Date.now(), sid: made.sid, phone });
    return { index: made.index, code: made.code };
  },
});

/** The family's details from its link. Changeable until the book is posted or collected. */
export const orderSave = mutation({
  args: { key: v.string(), ...details },
  handler: async (ctx, args) => {
    const r = await byKey(ctx, args.key);
    if (!r) fail("இந்த link வேலை செய்யவில்லை. ARISTORA-க்கு WhatsApp பண்ணுங்க. (This link doesn't work.)");
    if (r.postAt || r.collAt || r.refAt || r.retAt) fail("Book அனுப்பியாச்சு: இனி மாற்ற WhatsApp பண்ணுங்க. (Already sent.)");
    const d = cleanDetails(args);
    if (typeof d === "string") fail(d);
    const c = await bookCfg(ctx);
    const now = Date.now();
    if (d.way === "cod" && r.paidAt) fail("காசு ஏற்கனவே வந்துட்டு: cash on delivery தேவையில்லை. (Already paid.)");
    // Only the ways offered now (a way they chose before stays theirs).
    if (!waysOn(c).includes(d.way) && r.det?.way !== d.way) fail("அந்த வழி இப்போது இல்லை: \"App-ல\" என்பதைத் தெரிவு செய்யுங்க. (That way is not open now.)");
    if (!r.paidAt && d.way !== "collect" && now > lastOf(c, d.way)) {
      const app = d.way !== "app" && now <= c.appLastAt;
      fail(`நேரம் முடிஞ்சுது (${taDate(lastOf(c, d.way), true)}).${app ? " \"App-ல\" என்பதைத் தெரிவு செய்யுங்க: இன்றே கிடைக்கும்." : ""} (Too late.)`);
    }
    await ctx.db.patch(r._id, { det: { ...d, at: now, by: "family" }, ...appsFollow(r, d) });
    return true;
  },
});
