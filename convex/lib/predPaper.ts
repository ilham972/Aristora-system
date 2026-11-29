// The O/L Prediction Paper 2026 inside the family app (29 Nov 2026, the founder's digital plan: "inside the app we are
// going to give two valuable things: the Sakarath book and the prediction paper; both locked until they pay"). Its book
// is an ordinary workbook on a unit of its own (uploaded like any other); the bookings settings name that unit's key
// (`predKey`) and keep the master print PDF (`paper`, a storage id) that paid families download with their name on it.
// Read straight from the bookings settings' meta row (never through convex/bookings.ts: the family rules must not import
// a functions file, and the two sides were built apart).

import type { QueryCtx } from "../_generated/server";
import { BOOK_CFG_KEY, PRED_MINS } from "./bookings";

/** The prediction paper's unit key when the settings don't name one: an O/L Sakarath unit of its own, U99 (the link makes OL units from 1 up). */
export const PRED_KEY_DEFAULT = "OLS-U99-SK";
/** The World it is on the map (the phone keeps the same words: src/family/map.tsx). */
export const PRED_TITLE = { ta: "O/L Prediction Paper 2026", en: "O/L Prediction Paper 2026" };
/** What a locked Stage or Level says (a trial family: not paid yet). */
export const PAY_LOCKED = "Rs 500 செலுத்தினா இது திறக்கும். (Pay Rs 500 to open this.)";
/**
 * The taste before they pay (29 Nov 2026, his ask: "we have to show first 3 questions only of prediction paper, until
 * they pay"): the first three questions of its first Level. A trial family may answer them and Check each one, so they
 * see the app really mark their own answers — but the Level's own Check is refused, so nothing is ever saved as a
 * finished Level and not one of the three is lost when they pay (convex/family.ts `playable`). The PDF waits for the
 * payment too: the phone shows its button and asks for the Rs 500 (src/family/map.tsx `PaperButton`).
 */
export const PRED_FREE = 3;

/**
 * The exam clock (29 Nov 2026, his answer on the timer: "build it my way"). Its minutes are the whole paper's own
 * (lib/bookings.ts `PRED_MINS`, Settings → Bookings), and each Level gets its share of them by its marks, so a 20-mark
 * Level of a 200-mark paper allows 30 minutes: the pace of the real exam. It counts down while he writes on paper and
 * blocks nothing — when it runs out it keeps counting, he loses not one typed answer, and the class is told only how
 * long he took (lib/master.ts `tookWords`).
 */

/** A Level's seconds at exam pace: its share, by marks, of the whole paper's minutes. 0 = no clock. */
export function levelSeconds(mins: number, levelMax: number, bookMax: number): number {
  if (!(mins > 0) || !(levelMax > 0) || !(bookMax > 0)) return 0;
  return Math.round((mins * 60 * levelMax) / bookMax);
}

/** The prediction paper's unit key, the master PDF's storage id ("" = not uploaded yet) and the paper's own minutes. */
export async function predInfo(ctx: QueryCtx): Promise<{ key: string; paper: string; mins: number }> {
  const row = await ctx.db
    .query("meta")
    .withIndex("by_key", (q) => q.eq("key", BOOK_CFG_KEY))
    .first();
  const v = (row?.value ?? {}) as { predKey?: unknown; paper?: unknown; predMins?: unknown };
  const key = typeof v.predKey === "string" && v.predKey.trim() ? v.predKey.trim() : PRED_KEY_DEFAULT;
  const mins = typeof v.predMins === "number" && Number.isFinite(v.predMins) && v.predMins >= 0 ? Math.round(v.predMins) : PRED_MINS;
  return { key, paper: typeof v.paper === "string" ? v.paper : "", mins };
}
