// The O/L Prediction Paper 2026 as a PDF for a paid family (29 Nov 2026, the founder's digital plan: "if they want the
// PDF, they have to go inside the app to download"; "put the name in the PDF, who is buying ... prohibited to share near
// the name"). The family app's 📄 button on the prediction paper's Stage calls `pdf`: only a paid online student (never
// a trial one, never a class student), only the student whose family bought it. The master print PDF lives in storage
// (Settings → Bookings, the bookings side: `paper`), never in the repo. Every page of his copy carries, in its bottom
// margin: "Only for <name> · <booking code> · Index <index> · Sharing is prohibited · ARISTORA". One copy per student,
// made again only when the master changes.

import { v } from "convex/values";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalQuery } from "./_generated/server";
import { internalMutation } from "./lib/fn";
import { familyViewer, ONLINE_OK } from "./lib/auth";
import { fail } from "./lib/backend";
import { PAY_LOCKED, predInfo } from "./lib/predPaper";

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
    return { sid: s._id, name: s.name, code: bk.code, index: typeof s.index === "number" ? s.index : null, paper, copy: copy && copy.master === paper ? copy.file : null };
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

/** The words on every page: his name only in Latin letters (the PDF's own font has no Tamil), then code and index. */
export function stampWords(w: { name: string; code: string; index: number | null }): string {
  const latin = /^[\x20-\x7E]+$/.test(w.name) ? w.name.trim() : "";
  return [latin ? `Only for ${latin}` : "Only for", w.code, w.index !== null ? `Index ${w.index}` : "", "Sharing is prohibited", "ARISTORA"].filter(Boolean).join(" · ");
}

/** The master with the words in every page's bottom margin (small, grey, centred; smaller on a narrow page). */
export async function stampPdf(master: Uint8Array, words: string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(master, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const page of doc.getPages()) {
    const { width } = page.getSize();
    let size = 7.5;
    while (size > 4 && font.widthOfTextAtSize(words, size) > width - 24) size -= 0.5;
    const w = font.widthOfTextAtSize(words, size);
    page.drawText(words, { x: Math.max(12, (width - w) / 2), y: 10, size, font, color: rgb(0.45, 0.45, 0.45) });
  }
  return await doc.save();
}

/** His copy of the prediction paper: a download address (his own file; made the first time, kept after). */
export const pdf = action({
  args: { token },
  handler: async (ctx, args): Promise<string> => {
    const w = await ctx.runQuery(internal.paper.who, { token: args.token });
    if (w.copy) {
      const url = await ctx.storage.getUrl(w.copy);
      if (url) return url;
    }
    const blob = await ctx.storage.get(w.paper as Id<"_storage">);
    if (!blob) fail("PDF இன்னும் தயாராகவில்லை. விரைவில் இங்க வரும். (Not ready yet.)");
    let bytes: Uint8Array;
    try {
      bytes = await stampPdf(new Uint8Array(await blob.arrayBuffer()), stampWords(w));
    } catch {
      fail("The prediction paper's PDF couldn't be prepared. Tell ARISTORA on WhatsApp.");
    }
    const file = await ctx.storage.store(new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" }));
    await ctx.runMutation(internal.paper.keep, { sid: w.sid, master: w.paper, file });
    const url = await ctx.storage.getUrl(file);
    if (!url) fail("Try again in a minute.");
    return url;
  },
});
