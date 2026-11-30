"use node";
// A paid buyer's own copy of the prediction paper, made (30 Nov 2026). Node, for its memory: pdf-lib reads the whole
// master and writes it again, and that needs several times the file's size (measured: a 10 MB master ≈ 70 MB more, a
// 40 MB one ≈ 150 MB). Convex's own runtime stops at 64 MB, so a master of a few MB would fail there and the family's
// download with it; Node has 512 MB, enough for the 50 MB the bookings settings allow. Only the first download of each
// student comes here (convex/paper.ts keeps his copy); the phone's bar says "preparing" meanwhile.

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction } from "./_generated/server";
import { stampPdf } from "./lib/stamp";

/** His copy from the master with the words on every page, kept for him: its file and size ("gone": no master; "bad": unreadable). */
export const make = internalAction({
  args: { sid: v.id("students"), master: v.string(), words: v.string() },
  handler: async (ctx, a): Promise<{ file: Id<"_storage">; size: number } | "gone" | "bad"> => {
    const blob = await ctx.storage.get(a.master as Id<"_storage">);
    if (!blob) return "gone";
    let bytes: Uint8Array;
    try {
      bytes = await stampPdf(new Uint8Array(await blob.arrayBuffer()), a.words);
    } catch {
      return "bad";
    }
    const file = await ctx.storage.store(new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" }));
    await ctx.runMutation(internal.paper.keep, { sid: a.sid, master: a.master, file });
    return { file, size: bytes.length };
  },
});
