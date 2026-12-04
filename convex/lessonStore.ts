// A lesson's voice clips into the app's file storage (4 Dec 2026; checked first by lessonLink.voiceSave). A mutation
// can't store a file, so the link's save schedules this action: each clip stored, then one mutation writes every row.
// A clip for a hash that has one already replaces it (a better take of the same words); the old file is deleted.

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { internalMutation } from "./lib/fn";

const clip = v.object({ h: v.string(), b: v.bytes(), sec: v.number(), w: v.array(v.number()) });

export const store = internalAction({
  args: { voice: v.string(), clips: v.array(clip) },
  handler: async (ctx, args) => {
    const rows = [];
    for (const c of args.clips) {
      const file = await ctx.storage.store(new Blob([c.b], { type: "audio/mpeg" }));
      rows.push({ h: c.h, file, bytes: c.b.byteLength, sec: c.sec, w: c.w });
    }
    await ctx.runMutation(internal.lessonStore.stored, { voice: args.voice, rows });
  },
});

export const stored = internalMutation({
  args: { voice: v.string(), rows: v.array(v.object({ h: v.string(), file: v.id("_storage"), bytes: v.number(), sec: v.number(), w: v.array(v.number()) })) },
  handler: async (ctx, args) => {
    const now = Date.now();
    for (const r of args.rows) {
      const old = await ctx.db
        .query("lessonVoices")
        .withIndex("by_h", (q) => q.eq("h", r.h))
        .first();
      if (old) {
        await ctx.storage.delete(old.file);
        await ctx.db.patch(old._id, { voice: args.voice, file: r.file, bytes: r.bytes, sec: r.sec, w: r.w, at: now });
      } else {
        await ctx.db.insert("lessonVoices", { h: r.h, voice: args.voice, file: r.file, bytes: r.bytes, sec: r.sec, w: r.w, at: now });
      }
    }
  },
});
