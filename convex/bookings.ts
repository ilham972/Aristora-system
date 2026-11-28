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
// checked the same way). Everything else needs the owner or the Bookings extra; his settings (bank, words) the owner.

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { query } from "./_generated/server";
import { mutation } from "./lib/fn";
import { actor, viewer, type Perm } from "./lib/auth";
import { fail } from "./lib/backend";
import {
  BOOK_CFG_KEY,
  BOOK_DAY_CAP,
  BOOK_KEY,
  BANK_MAX,
  cleanBooking,
  cleanDetails,
  MSG_IDS,
  MSG_MAX,
  readCfg,
  sameName,
  type BookCfg,
  type BookDetails,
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
};

/** His settings (Settings → Bookings), read the same way everywhere. */
export async function bookCfg(ctx: QueryCtx): Promise<BookCfg> {
  const row = await ctx.db
    .query("meta")
    .withIndex("by_key", (q) => q.eq("key", BOOK_CFG_KEY))
    .first();
  return readCfg(row?.value);
}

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

/** A booking from the website's form. Returns its code (the first one when the same person booked before). */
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
  handler: async (ctx, args): Promise<{ code: string; again: boolean }> => {
    const b = cleanBooking(args);
    if (typeof b === "string") fail(b);
    if (args.hp) return { code: b.code, again: false };
    const mine = await ctx.db
      .query("bookings")
      .withIndex("by_phone", (q) => q.eq("phone", b.phone))
      .collect();
    const before = mine.find((r) => r.item === b.item && sameName(r.name, b.name));
    if (before) return { code: before.code, again: true };
    const now = Date.now();
    const today = await ctx.db
      .query("bookings")
      .withIndex("by_at", (q) => q.gt("at", now - DAY_MS))
      .take(BOOK_DAY_CAP);
    if (today.length >= BOOK_DAY_CAP) fail("Too many bookings today. Please message ARISTORA on WhatsApp.");
    await ctx.db.insert("bookings", { ...b, at: now });
    return { code: b.code, again: false };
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
  sid: Id<"students"> | null;
};
const row = (r: Doc<"bookings">): BookingRow => ({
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
  det: r.det ?? null,
  paidAt: r.paidAt ?? null,
  paid: r.paid ?? null,
  postAt: r.postAt ?? null,
  post: r.post ?? null,
  collAt: r.collAt ?? null,
  arrAt: r.arrAt ?? null,
  missAt: r.missAt ?? null,
  refAt: r.refAt ?? null,
  sid: r.sid ?? null,
});

/** Settings → Bookings: every booking, the newest first. `seenAt` = the newest this person had seen before. */
export const list = query({
  args: { token },
  handler: async (ctx, args): Promise<{ seenAt: number; items: BookingRow[] }> => {
    const me = await viewer(ctx, args.token, ...STAFF);
    const rows = await ctx.db.query("bookings").withIndex("by_at").order("desc").take(2000);
    return { seenAt: me.bookingsSeenAt ?? 0, items: rows.map(row) };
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
    await actor(ctx, args.token, ["owner"]);
    if (await ctx.db.get(args.id)) await ctx.db.delete(args.id);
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

/** A message opened on WhatsApp (M1 to M9: when), or taken back (a wrong tap). */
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
    await ctx.db.patch(r._id, { det: { ...d, at: Date.now(), by: "staff" } });
    return true;
  },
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
      return true;
    }
    const a = Math.round(args.amount);
    if (!Number.isFinite(a) || a <= 0 || a > 100_000) fail("Type the amount paid, in rupees.");
    await ctx.db.patch(r._id, { paidAt: r.paidAt ?? Date.now(), paid: a });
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
    if (no.length < 3) fail("Type the registered post number from the receipt.");
    if (!r.paidAt) fail("Mark it paid first.");
    await ctx.db.patch(r._id, { postAt: r.postAt ?? Date.now(), post: no, collAt: undefined });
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
    return true;
  },
});

// ---- His settings (the owner): the price, the post, his bank, his number and name, the place, the videos, the dates,
// the taste picture and his own words for the messages. ----

export type CfgView = BookCfg & { tasteUrl: string | null; owner: boolean };

export const cfg = query({
  args: { token },
  handler: async (ctx, args): Promise<CfgView> => {
    const me = await viewer(ctx, args.token, ...STAFF);
    const c = await bookCfg(ctx);
    const tasteUrl = c.taste ? await ctx.storage.getUrl(c.taste as Id<"_storage">) : null;
    return { ...c, tasteUrl, owner: me.role === "owner" };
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
    /** One message's words (empty text = back to the default). */
    msg: v.optional(v.object({ id: msgId, text: v.string() })),
  },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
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
    if (args.msg) {
      const t = args.msg.text.replace(/\r\n?/g, "\n").trim();
      if (t.length > MSG_MAX) fail(`A message holds ${MSG_MAX} letters at most.`);
      if (t) next.msgs[args.msg.id] = t;
      else delete next.msgs[args.msg.id];
    }
    if (row) await ctx.db.patch(row._id, { value: next });
    else await ctx.db.insert("meta", { key: BOOK_CFG_KEY, value: next });
    return true;
  },
});

/** An address for the taste picture (the owner's phone sends it there, then `setTaste`). */
export const tasteUrl = mutation({
  args: { token },
  handler: async (ctx, args): Promise<string> => {
    await actor(ctx, args.token, ["owner"]);
    return await ctx.storage.generateUploadUrl();
  },
});

/** The taste picture on the families' page (a new file), or none; the old file is deleted. */
export const setTaste = mutation({
  args: { token, file: v.union(v.id("_storage"), v.null()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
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
    return true;
  },
});

// ---- The family's own link (open: only with its secret) ----

export type OrderView = {
  name: string;
  code: string;
  phone: string;
  det: BookDetails | null;
  price: number;
  post: number;
  bank: string;
  wa: string;
  place: string;
  lastAt: number;
  backAt: number;
  paidAt: number | null;
  paid: number | null;
  postAt: number | null;
  postNo: string | null;
  collAt: number | null;
  arrAt: number | null;
  refAt: number | null;
  closed: boolean;
  taste: string | null;
  /** The family app, once his account is made (index and code; the join link comes in his WhatsApp message). */
  app: { index: number; pin: string } | null;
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
      if (s && !s.archived && typeof s.index === "number" && code) app = { index: s.index, pin: code.code };
    }
    const det = r.det ? { kid: r.det.kid, school: r.det.school, district: r.det.district, way: r.det.way, addr: r.det.addr, tel: r.det.tel, sibs: r.det.sibs } : null;
    return {
      name: r.name,
      code: r.code,
      phone: r.phone,
      det,
      price: c.price,
      post: c.post,
      bank: c.bank,
      wa: c.wa,
      place: c.place,
      lastAt: c.lastAt,
      backAt: c.backAt,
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
    };
  },
});

/** The family's details from its link. Changeable until the book is posted or collected. */
export const orderSave = mutation({
  args: { key: v.string(), ...details },
  handler: async (ctx, args) => {
    const r = await byKey(ctx, args.key);
    if (!r) fail("இந்த link வேலை செய்யவில்லை. ARISTORA-க்கு WhatsApp பண்ணுங்க. (This link doesn't work.)");
    if (r.postAt || r.collAt || r.refAt) fail("Book அனுப்பியாச்சு: இனி மாற்ற முடியாது. WhatsApp பண்ணுங்க. (Already sent.)");
    const d = cleanDetails(args);
    if (typeof d === "string") fail(d);
    await ctx.db.patch(r._id, { det: { ...d, at: Date.now(), by: "family" } });
    return true;
  },
});
