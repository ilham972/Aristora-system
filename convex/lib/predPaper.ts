// The O/L Prediction Paper 2026 inside the family app (29 Nov 2026, the founder's digital plan: "inside the app we are
// going to give two valuable things: the Sakarath book and the prediction paper; both locked until they pay"). Its book
// is an ordinary workbook on a unit of its own (uploaded like any other); the bookings settings name that unit's key
// (`predKey`) and keep the master print PDF (`paper`, a storage id) that paid families download with their name on it.
// Read straight from the bookings settings' meta row (never through convex/bookings.ts: the family rules must not import
// a functions file, and the two sides were built apart).

import type { QueryCtx } from "../_generated/server";
import { BOOK_CFG_KEY } from "./bookings";

/** The prediction paper's unit key when the settings don't name one: an O/L Sakarath unit of its own, U99 (the link makes OL units from 1 up). */
export const PRED_KEY_DEFAULT = "OLS-U99-SK";
/** The World it is on the map (the phone keeps the same words: src/family/map.tsx). */
export const PRED_TITLE = { ta: "O/L Prediction Paper 2026", en: "O/L Prediction Paper 2026" };
/** What a locked Stage or Level says (a trial family: not paid yet). */
export const PAY_LOCKED = "Rs 500 செலுத்தினா இது திறக்கும். (Pay Rs 500 to open this.)";

/** The prediction paper's unit key and the master PDF's storage id ("" = not uploaded yet). */
export async function predInfo(ctx: QueryCtx): Promise<{ key: string; paper: string }> {
  const row = await ctx.db
    .query("meta")
    .withIndex("by_key", (q) => q.eq("key", BOOK_CFG_KEY))
    .first();
  const v = (row?.value ?? {}) as { predKey?: unknown; paper?: unknown };
  const key = typeof v.predKey === "string" && v.predKey.trim() ? v.predKey.trim() : PRED_KEY_DEFAULT;
  return { key, paper: typeof v.paper === "string" ? v.paper : "" };
}
