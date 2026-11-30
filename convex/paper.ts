// The O/L Prediction Paper 2026 as a PDF for a paid family (29 Nov 2026, the founder's digital plan: "if they want the
// PDF, they have to go inside the app to download"; "put the name in the PDF, who is buying ... prohibited to share near
// the name"). The family app's 📄 button on the prediction paper's Stage calls `pdf`: only a paid online student (never
// a trial one, never a class student), only the student whose family bought it. The master print PDF lives in storage
// (Settings → Bookings, the bookings side: `paper`), never in the repo. Every page of his copy carries, in its bottom
// margin: "Only for <name> · <booking code> · Index <index> · Sharing is prohibited · ARISTORA". One copy per student,
// made again only when the master changes.
// 30 Nov 2026 (his voice note: "the download button not work properly ... we have to show the progress bar ... green
// color feedback"): `file` gives the phone the copy's address, its size and the file's own name, and the phone
// downloads it itself with a progress bar (src/family/pdf.tsx). `pdf` (the address alone) stays for phones still on an
// app copy from before. His copy is made in Node (convex/paperMake.ts: the memory a big master needs); the stamp's words
// and the stamping are in convex/lib/stamp.ts.

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalQuery, type ActionCtx } from "./_generated/server";
import { internalMutation } from "./lib/fn";
import { familyViewer, ONLINE_OK } from "./lib/auth";
import { fail } from "./lib/backend";
import { PAY_LOCKED, PRED_TITLE, predInfo } from "./lib/predPaper";
import { stampWords } from "./lib/stamp";

const token = v.optional(v.string());

/** What his copy needs, or a refusal in plain words (the sign-in, paid, his own booking, the master there). */
export const who = internalQuery({
  args: { token },
  handler: async (ctx, args) => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    if (!s.online) fail("The prediction paper's PDF is for the families who bought the O/L book.");
    if (s.trial) fail(PAY_LOCKED);
    const bk = s.bk ? await ctx.db.get(s.bk) : null;
    if (!bk || bk.sid !== s._id) fail("The prediction paper's PDF is for the student whose family bought it.");
    const { paper } = await predInfo(ctx);
    if (!paper) fail("PDF இன்னும் தயாராகவில்லை. விரைவில் இங்க வரும். (Not ready yet.)");
    const copy = await ctx.db
      .query("paperCopies")
      .withIndex("by_student", (q) => q.eq("studentId", s._id))
      .first();
    const kept = copy && copy.master === paper ? copy.file : null;
    // Its size: the phone's progress bar counts the bytes against it.
    const size = kept ? ((await ctx.db.system.get(kept))?.size ?? 0) : 0;
    return { sid: s._id, name: s.name, code: bk.code, index: typeof s.index === "number" ? s.index : null, paper, copy: kept, size };
  },
});

/** Keeps his new copy (the one before it, from an older master, is deleted). */
export const keep = internalMutation({
  args: { sid: v.id("students"), master: v.string(), file: v.id("_storage") },
  handler: async (ctx, args) => {
    const old = await ctx.db
      .query("paperCopies")
      .withIndex("by_student", (q) => q.eq("studentId", args.sid))
      .collect();
    for (const r of old) {
      if (r.file !== args.file) await ctx.storage.delete(r.file).catch(() => {});
      await ctx.db.delete(r._id);
    }
    await ctx.db.insert("paperCopies", { studentId: args.sid, master: args.master, file: args.file, at: Date.now() });
    return true;
  },
});

/**
 * The file's name on his phone (30 Nov 2026): the centre, the paper, then his name in Latin letters as on the stamp
 * ("ARISTORA OL Prediction Paper 2026 - Online S.pdf"). Never a "/" (a folder on a phone) or a letter a phone refuses.
 */
export function paperFileName(name: string): string {
  const latin = /^[\x20-\x7E]+$/.test(name) ? name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() : "";
  const paper = PRED_TITLE.en.replace(/[\\/:*?"<>|]+/g, "");
  return `ARISTORA ${paper}${latin ? ` - ${latin}` : ""}.pdf`;
}

/** What the phone downloads: the address of his own copy, its bytes (for the progress bar) and its name. */
export type PaperFile = { url: string; size: number; name: string };

/**
 * His copy of the prediction paper (his own file; made the first time, kept after). Made in Node (convex/paperMake.ts,
 * 30 Nov 2026): stamping a master of a few MB needs more memory than this runtime's 64 MB.
 */
async function copyOf(ctx: ActionCtx, tok: string | undefined): Promise<PaperFile> {
  const w = await ctx.runQuery(internal.paper.who, { token: tok });
  const name = paperFileName(w.name);
  if (w.copy) {
    const url = await ctx.storage.getUrl(w.copy);
    if (url) return { url, size: w.size, name };
  }
  const made = await ctx.runAction(internal.paperMake.make, { sid: w.sid, master: w.paper, words: stampWords(w) });
  if (made === "gone") fail("PDF இன்னும் தயாராகவில்லை. விரைவில் இங்க வரும். (Not ready yet.)");
  if (made === "bad") fail("The prediction paper's PDF couldn't be prepared. Tell ARISTORA on WhatsApp.");
  const url = await ctx.storage.getUrl(made.file);
  if (!url) fail("Try again in a minute.");
  return { url, size: made.size, name };
}

/** His copy: its address, size and name; the phone downloads it with a progress bar (src/family/pdf.tsx). */
export const file = action({
  args: { token },
  handler: async (ctx, args): Promise<PaperFile> => await copyOf(ctx, args.token),
});

/** The address alone: for a phone still on an app copy from before 30 Nov 2026 (it opens the address in a new tab). */
export const pdf = action({
  args: { token },
  handler: async (ctx, args): Promise<string> => (await copyOf(ctx, args.token)).url,
});
