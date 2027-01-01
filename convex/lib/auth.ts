// Accounts: who may use the app, and what each person may do.
//
// A phone signs in once and stays signed in: it makes a random token (in the browser), keeps it, and sends it with
// every request. The database keeps only the token's SHA-256, so a copy of the database can't sign anyone in.
// Every query and mutation checks the token and the permission it needs, here.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { fail, rememberActor } from "./backend";
import { inApp, onlinePaid } from "./member";
import { sha256Hex } from "./sha256";

export type Tab = "correction" | "theory" | "evaluation" | "manager";
export type Extra = "students" | "books" | "reports" | "feedback" | "photos" | "consult" | "community" | "money" | "bookings" | "halls";
/** "any" = any signed-in person; "owner" = the owner only. */
export type Perm = Tab | Extra | "owner" | "any";

export const TABS: Tab[] = ["correction", "theory", "evaluation", "manager"];
export const EXTRAS: Extra[] = ["students", "books", "reports", "feedback", "photos", "consult", "community", "money", "bookings", "halls"];

/** The exact words every signed-out request fails with (the phones look for them). */
export const SIGNED_OUT = "This phone is signed out. Sign in again.";

/** A phone not used for this long is signed out. */
export const DEVICE_IDLE_MS = 120 * 24 * 60 * 60_000;
/** Sign-in links work this long, once. */
export const LINK_MS = 24 * 60 * 60_000;
/** Keep a phone's "last used" within this much (saves writes). */
const SEEN_EVERY_MS = 10 * 60_000;
/**
 * A teacher's phone's own row (read by every query of it) keeps its "last used" to a day (20 Nov 2026): each write to it
 * runs every live query of that phone again. The 10-minute time is in `deviceSeen`.
 */
export const DEVICE_SEEN_DAY_MS = 24 * 60 * 60_000;

const PERM_WORDS: Record<Exclude<Perm, "any">, string> = {
  correction: "the Correction tab",
  theory: "the Theory tab",
  evaluation: "the Evaluation tab",
  manager: "the Manager tab",
  students: "Students (add, rename, remove)",
  books: "Books",
  reports: "Reports and History",
  feedback: "Feedback (what students send from the family app)",
  photos: "Photos (marking what students send from home)",
  consult: "Consultation (calling a student to you, one to one)",
  community: "Community (posts in the students' Us tab)",
  money: "Money (the Fees, Books and Print pages)",
  bookings: "Bookings (the O/L book's families: messages, payments, posting, and that page's settings)",
  halls: "the Halls page (the class of two halls)",
  owner: "the owner",
};

/** SHA-256 of a secret, tagged by what it is (a token can never pass as a link code). */
export function secretHash(kind: "token" | "link" | "setup" | "family-link" | "family-token", secret: string): string {
  return sha256Hex(`aristora:${kind}:${secret}`);
}

export function pinHash(userId: string, pin: string): string {
  return sha256Hex(`aristora:pin:${userId}:${pin}`);
}

/** The owner setup code as typed: any case, spaces and dashes ignored, O read as 0 and I or L as 1. */
export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

/** Tokens and link codes are made by the phone: 32 random bytes in base64url (or longer). */
export function checkToken(token: string): void {
  if (!/^[A-Za-z0-9_-]{40,128}$/.test(token)) fail("This phone couldn't make a safe sign-in key. Update the browser.");
}

export function checkPin(pin: string): void {
  if (!/^\d{6}$/.test(pin)) fail("The PIN must be 6 digits.");
  if (/^(\d)\1{5}$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) {
    fail("That PIN is too easy to guess. Choose another.");
  }
}

export function nameKey(name: string): string {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}

export function allowed(user: Doc<"users">, perm: Perm): boolean {
  if (user.role === "owner" || perm === "any") return true;
  if (perm === "owner") return false;
  if ((TABS as string[]).includes(perm)) return user.tabs.includes(perm as Tab);
  return user.can.includes(perm as Extra);
}

/** The signed-in phone and its person, or null. */
export async function deviceOf(
  ctx: QueryCtx,
  token: string | undefined,
): Promise<{ device: Doc<"devices">; user: Doc<"users"> } | null> {
  if (!token || token.length < 40 || token.length > 128) return null;
  const device = await ctx.db
    .query("devices")
    .withIndex("by_token", (q) => q.eq("tokenHash", secretHash("token", token)))
    .first();
  if (!device || device.revokedAt !== undefined) return null;
  if (Date.now() - device.lastSeenAt > DEVICE_IDLE_MS) return null;
  const user = await ctx.db.get(device.userId);
  if (!user || !user.active) return null;
  return { device, user };
}

function check(user: Doc<"users">, perms: Perm[]): void {
  if (perms.length === 0 || perms.some((p) => allowed(user, p))) return;
  const need = perms.filter((p): p is Exclude<Perm, "any"> => p !== "any").map((p) => PERM_WORDS[p]);
  fail(`This needs ${need.join(" or ")}. Ask the owner.`);
}

/** Queries: the signed-in person, if they have one of these permissions. */
export async function viewer(ctx: QueryCtx, token: string | undefined, ...perms: Perm[]): Promise<Doc<"users">> {
  const s = await deviceOf(ctx, token);
  if (!s) fail(SIGNED_OUT);
  check(s.user, perms);
  return s.user;
}

/**
 * Mutations: the signed-in person, if they have one of these permissions. `by` is the tab the phone says it is
 * working in; it must be one of theirs. Also keeps the phone's "last used" time and names them in the history.
 */
export async function actor(
  ctx: MutationCtx,
  token: string | undefined,
  perms: Perm[],
  by?: string,
): Promise<Doc<"users">> {
  const s = await deviceOf(ctx, token);
  if (!s) fail(SIGNED_OUT);
  check(s.user, perms);
  if (by && (TABS as string[]).includes(by) && !allowed(s.user, by as Tab)) {
    fail(`You don't have ${PERM_WORDS[by as Tab]}. Ask the owner.`);
  }
  const now = Date.now();
  if (now - s.device.lastSeenAt > DEVICE_SEEN_DAY_MS) await ctx.db.patch(s.device._id, { lastSeenAt: now });
  await noteSeen(ctx, s.device._id, now);
  rememberActor(ctx, s.user.name);
  return s.user;
}

/** The phone's "last used" to 10 minutes, in its own row (Settings → People), never in the row its queries read. */
async function noteSeen(ctx: MutationCtx, deviceId: Id<"devices">, now: number): Promise<void> {
  const row = await ctx.db
    .query("deviceSeen")
    .withIndex("by_device", (q) => q.eq("deviceId", deviceId))
    .first();
  if (!row) await ctx.db.insert("deviceSeen", { deviceId, at: now });
  else if (now - row.at > SEEN_EVERY_MS) await ctx.db.patch(row._id, { at: now });
}

/** When a teacher's phone was last used (to 10 minutes): its `deviceSeen` row, or its own row's day. */
export async function usedAt(ctx: QueryCtx, d: Doc<"devices">): Promise<number> {
  const row = await ctx.db
    .query("deviceSeen")
    .withIndex("by_device", (q) => q.eq("deviceId", d._id))
    .first();
  return Math.max(d.lastSeenAt, row?.at ?? 0);
}

/** What a phone may know about its own person. */
export function publicUser(user: Doc<"users">) {
  return {
    _id: user._id,
    name: user.name,
    role: user.role,
    tabs: user.role === "owner" ? TABS : user.tabs,
    teaching: user.role === "owner" && !!user.teaching,
    can: user.role === "owner" ? EXTRAS : user.can,
    hasPin: !!user.pinHash,
    // Her department and her own app (8 Nov 2026, Settings → Roles): unset = the app of before.
    ...(user.dept ? { dept: user.dept } : {}),
    ...(user.lead ? { lead: true } : {}),
    ...(user.pages ? { pages: user.pages } : {}),
    // Her photo (Us, 8 Nov 2026): its key, for her dashboard's header (us.pics gives the picture).
    ...(user.photo ? { photo: user.photo.id as string } : {}),
  };
}

// ---- Family phones (the family app, app.aristora.org) ----
// A family phone sees one student: its own child. Its token lives in familyDevices (never in devices), hashed with
// its own tag, so it can never pass viewer() or actor(): every teacher function stays closed to it.

/** What a signed-out family phone is told (the family app looks for these words). */
export const FAMILY_SIGNED_OUT = "This phone is signed out of ARISTORA. Ask the class for a new link.";
/** Family links work this long, once. */
export const FAMILY_LINK_MS = 7 * 24 * 60 * 60_000;

/** The family phone and its student, or null (unknown, signed out, unused for 120 days, or the student removed). */
export async function familyOf(
  ctx: QueryCtx,
  token: string | undefined,
): Promise<{ device: Doc<"familyDevices">; student: Doc<"students"> } | null> {
  if (!token || token.length < 40 || token.length > 128) return null;
  const device = await ctx.db
    .query("familyDevices")
    .withIndex("by_token", (q) => q.eq("tokenHash", secretHash("family-token", token)))
    .first();
  if (!device || device.revokedAt !== undefined) return null;
  if (Date.now() - device.lastSeenAt > DEVICE_IDLE_MS) return null;
  const student = await ctx.db.get(device.studentId);
  if (!student || (student.archived && !student.online)) return null;
  return { device, student };
}

/**
 * An online student whose time is over (29 Nov 2026, the founder's digital plan): the family didn't pay within the trial
 * (`until` = trial end), or the class closed the app (Settings → Bookings: `until` = now). Every family call and sign-in
 * says so; paying opens it again (the bookings side moves `until`). The family app shows its closed screen for these words.
 */
export const ONLINE_CLOSED = "உங்கட ARISTORA app பூட்டப்பட்டுள்ளது. Rs 500 செலுத்தினா எல்லாம் திறக்கும்: WhatsApp-ல வந்த link-ஐத் திறங்க.";
/** True when this online student's app is closed (`until` passed). Class students never are. */
export const onlineClosed = (s: Pick<Doc<"students">, "online" | "until">, now = Date.now()): boolean => !!s.online && typeof s.until === "number" && s.until < now;

/**
 * What an online student was told where the app was the class's only (28 Nov 2026). Since 30 Nov 2026 no family call
 * says it: a paid family has every part of the app, a trial family is asked for the Rs 500 (`ONLINE_TRIAL`).
 */
export const ONLINE_NOT = "This part of ARISTORA is for the class's students.";
/** A family function an online student may use too (28 Nov 2026: the map, levels, Check, his profile, feedback, videos). */
export const ONLINE_OK = { online: true } as const;
/**
 * A family function a **paid** online student may use, and a trial family may not (30 Nov 2026, his answer: "Because
 * they are paid students. We have to give all the features like a regular students ... no restriction"): sending the
 * photo of a drawing and reading what the teacher or the AI marked on it. A trial family is asked for the Rs 500 in
 * Tamil instead of being told, in English, that this is the class's — the dead camera button was the one thing on the
 * paper that would have met a paying family on day one.
 */
export const ONLINE_PAID = { online: "paid" } as const;
export const ONLINE_TRIAL = "Rs 500 செலுத்தினா இது திறக்கும். (Pay Rs 500 to open this.)";
/** His family paid; one of ARISTORA's students in the app (lib/member.ts, with the reasons). */
export { inApp, onlinePaid };
/**
 * Gone from ARISTORA: archived, and not an online family's student. An online student is kept `archived: true` on
 * purpose (every class list, roster, race and count leaves him out), so anything that means "this student is no longer
 * ours" must ask this and not `archived` alone — his photos would otherwise be invisible to the Photos page AND
 * deleted by the nightly sweep (30 Nov 2026).
 */
export const notHere = (s: Pick<Doc<"students">, "archived" | "online">): boolean => !!s.archived && !s.online;

/**
 * Family queries: the student this phone belongs to. A paid online student passes like a class student (30 Nov 2026);
 * a trial one only where `opts.online` is true (the map, the levels, his profile, feedback, videos), and is asked for
 * the Rs 500 everywhere else.
 */
export async function familyViewer(ctx: QueryCtx, token: string | undefined, opts: { online?: boolean | "paid"; closed?: boolean } = {}): Promise<Doc<"students">> {
  const s = await familyOf(ctx, token);
  if (!s) fail(FAMILY_SIGNED_OUT);
  if (!opts.closed && onlineClosed(s.student)) fail(ONLINE_CLOSED);
  if (s.student.online && opts.online !== true && !onlinePaid(s.student)) fail(ONLINE_TRIAL);
  return s.student;
}

/** Family mutations: the student this phone belongs to (online students as `familyViewer`); keeps the phone's "last used" time. */
export async function familyActor(ctx: MutationCtx, token: string | undefined, opts: { online?: boolean | "paid"; closed?: boolean } = {}): Promise<Doc<"students">> {
  const s = await familyOf(ctx, token);
  if (!s) fail(FAMILY_SIGNED_OUT);
  if (!opts.closed && onlineClosed(s.student)) fail(ONLINE_CLOSED);
  if (s.student.online && opts.online !== true && !onlinePaid(s.student)) fail(ONLINE_TRIAL);
  const now = Date.now();
  if (now - s.device.lastSeenAt > SEEN_EVERY_MS) await ctx.db.patch(s.device._id, { lastSeenAt: now });
  rememberActor(ctx, `family of ${s.student.name}`);
  return s.student;
}
