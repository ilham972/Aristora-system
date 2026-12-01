"use node";
// A Fighter book file into storage (2 Dec 2026, convex/lib/fighterFiles.ts). Node, for its memory (the app's rule since
// 30 Nov 2026: whole-PDF work on the server runs here): the parts are joined into one file, and the file, the joined
// copy and the stored one are each the file's size, up to 25 MB; Convex's own runtime stops at 64 MB. The whole file
// is checked before it is stored (every byte there, a PDF, its sha256 the one part 0 promised); a refused file leaves
// the unit with the file it had, and the reason for the chat (`ask` "fighter").

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { hex, isPdf } from "./lib/fighterFiles";
import { sha256 } from "./lib/seal";

export const store = internalAction({
  args: { jobId: v.id("fighterJobs") },
  handler: async (ctx, a): Promise<"stored" | "gone" | string> => {
    const j = await ctx.runQuery(internal.fighterFiles.job, { jobId: a.jobId });
    if (!j || j.job.state !== "storing") return "gone";
    const all = new Uint8Array(j.job.bytes);
    let at = 0;
    let why = "";
    for (const p of j.parts) {
      const b = await ctx.runQuery(internal.fighterFiles.part, { jobId: a.jobId, i: p.i });
      if (!b) {
        why = `part ${p.i} went missing`;
        break;
      }
      const bytes = new Uint8Array(b);
      if (at + bytes.length > all.length) {
        why = "the parts carry more than the file";
        break;
      }
      all.set(bytes, at);
      at += bytes.length;
    }
    if (!why && at !== all.length) why = `the parts carry ${at} bytes, not the file's ${all.length}`;
    if (!why && !isPdf(all)) why = "that is not a PDF";
    if (!why && hex(sha256(all)) !== j.job.sha) why = "its sha256 is not the one part 0 promised (a part changed on the way): send the file again";
    if (why) {
      await ctx.runMutation(internal.fighterFiles.failed, { jobId: a.jobId, err: why });
      return why;
    }
    const file = await ctx.storage.store(new Blob([all.buffer as ArrayBuffer], { type: "application/pdf" }));
    const ok = await ctx.runMutation(internal.fighterFiles.stored, { jobId: a.jobId, file });
    return ok ? "stored" : "gone";
  },
});
