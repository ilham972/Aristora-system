"use node";
// The shop's print file (31 Dec 2026, convex/lib/sheets.ts). Node, for its memory (the app's rule since 30 Nov 2026: whole-PDF
// work on the server runs here).

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

/** The shop's file: each sheet of the list, repeated, in the list's order; kept a day (`sheets.sweep`). */
export const make = internalAction({
  args: { id: v.id("sheetPrints") },
  handler: async (ctx, a): Promise<string> => {
    // TODO (the Print page's next commit): the sheets are drawn from the app's own words now, no file of theirs is stored.
    const err = "The print file is made by the next commit";
    await ctx.runMutation(internal.sheets.printMade, { id: a.id, err });
    return err;
  },
});
