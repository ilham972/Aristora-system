// Online students (28 Nov 2026, the plan after booking): a family far from the class uses the family app (the O/L book's
// paid families now; their younger children and gift passes after the exam). Kept `archived: true` + `online: true`:
// every class list, the roster, the race, the fees and the counts already leave archived students out; the family app
// lets him in (lib/auth familyOf) only to the parts marked ONLINE_OK (the map = his grade's Sakarath book, levels, Check,
// his profile, feedback, the videos). Never Us, the race, the chats, the Shop.
// Once his family has PAID (30 Nov 2026, his answer: "Because they are paid students. We have to give all the features
// like a regular students ... no restriction"), the photo of a drawing is his too (ONLINE_PAID): he sends it, a teacher
// or the AI marks it and explains, and the marks reach his phone — so the parts of a paper no phone can mark are not
// lost to him. Anything that means "this student has left ARISTORA" must ask `notHere`, never `archived` alone: he is
// archived on purpose, and on `archived` his photos would be invisible to the Photos page and deleted by the sweep.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { FAMILY_LINK_MS } from "./auth";
import { fail } from "./backend";
import { BONUS_MAX, bookText, FREE_UNTIL, MONTH_MS } from "./bookings";
import { codeRow, giveIndex, weakCode } from "./family";

/** Free until: the last day of February 2027 (lib/bookings.ts, his answer of 29 Nov 2026 evening). */
export { FREE_UNTIL };

/** First name and initial only (his rule for students), from a name as a family typed it. */
export function shortName(full: string): string {
  const w = bookText(full).split(" ").filter(Boolean);
  if (w.length === 0) return "Student";
  if (w.length === 1) return w[0].slice(0, 30);
  const last = w[w.length - 1];
  return `${w[0].slice(0, 30)} ${last[0].toUpperCase()}`;
}

/**
 * An online student made (or the one already made), his index, his 4-digit code (kept if he has one; the new one made
 * on the phone otherwise) and a new join link (only its SHA-256 comes here; an older unused one stops).
 */
export async function makeOnline(
  ctx: MutationCtx,
  a: { existing?: Id<"students"> | null; name: string; grade: number; bk?: Id<"bookings">; code: string; linkHash: string; by: Id<"users"> | null },
): Promise<{ sid: Id<"students">; index: number; code: string }> {
  if (!Number.isInteger(a.grade) || a.grade < 6 || a.grade > 11) fail("Grade 6 to 11.");
  if (!/^\d{4}$/.test(a.code) || weakCode(a.code)) fail("Try again.");
  if (!/^[0-9a-f]{64}$/.test(a.linkHash)) fail("This phone couldn't make a safe link. Update the browser.");
  const now = Date.now();
  let s: Doc<"students"> | null = a.existing ? await ctx.db.get(a.existing) : null;
  if (s && !s.online) s = null;
  if (!s) {
    const id = await ctx.db.insert("students", {
      name: shortName(a.name),
      archived: true,
      online: true,
      present: false,
      grade: a.grade,
      ...(a.grade >= 10 ? { olMap: a.grade === 11 } : {}),
      idleMs: 0,
      until: FREE_UNTIL,
      ...(a.bk ? { bk: a.bk } : {}),
    });
    s = (await ctx.db.get(id))!;
  }
  const index = await giveIndex(ctx, s);
  const row = await codeRow(ctx, s._id);
  const code = row?.code ?? a.code;
  if (!row) await ctx.db.insert("familyCodes", { studentId: s._id, code, updatedAt: now });
  for (const l of await ctx.db
    .query("familyLinks")
    .withIndex("by_student", (q) => q.eq("studentId", s._id))
    .collect()) {
    if (l.usedAt === undefined && l.cancelledAt === undefined) await ctx.db.patch(l._id, { cancelledAt: now });
  }
  if (
    await ctx.db
      .query("familyLinks")
      .withIndex("by_code", (q) => q.eq("codeHash", a.linkHash))
      .first()
  )
    fail("Try again.");
  await ctx.db.insert("familyLinks", { studentId: s._id, codeHash: a.linkHash, createdAt: now, expiresAt: now + FAMILY_LINK_MS, ...(a.by ? { createdBy: a.by } : {}) });
  return { sid: s._id, index, code };
}

/**
 * A gifted child finished his first Level (family.check): once per pass, the giving family gets one more pass (its
 * page gives it a secret) and one more free month after April for its own online students (BONUS_MAX at most).
 */
export async function rewardGift(ctx: MutationCtx, s: Doc<"students">, now: number): Promise<void> {
  if (!s.online || !s.gift) return;
  const pass = await ctx.db.get(s.gift);
  if (!pass || pass.doneAt) return;
  await ctx.db.patch(pass._id, { doneAt: now });
  const bk = await ctx.db.get(pass.bk);
  if (!bk) return;
  await ctx.db.insert("passes", { bk: bk._id, at: now, earned: true });
  if ((bk.bonus ?? 0) >= BONUS_MAX) return;
  await ctx.db.patch(bk._id, { bonus: (bk.bonus ?? 0) + 1 });
  for (const id of [bk.sid, ...(bk.kids ?? [])]) {
    const k = id ? await ctx.db.get(id) : null;
    if (k?.online) await ctx.db.patch(k._id, { until: Math.max(k.until ?? FREE_UNTIL, FREE_UNTIL) + MONTH_MS });
  }
}
