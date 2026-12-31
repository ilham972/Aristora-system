"use node";
// The sheets' PDFs (31 Dec 2026, convex/lib/sheets.ts). Node, for its memory (the app's rule since 30 Nov 2026: whole-PDF
// work on the server runs here): a sheet that came in parts is joined, checked whole and put in storage; the shop's file is
// made from the sheets in storage, every copy inside.

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { hex, isPdf } from "./lib/fighterFiles";
import { pdfProblem, printFile } from "./lib/printFile";
import { sha256 } from "./lib/seal";
import type { SheetKind } from "./lib/sheets";

/**
 * A sheet's file into storage once its last part is in: every byte there, its sha256 the one part 0 promised, a PDF with the
 * right pages, all A4. A refused file leaves the unit as it was, and the reason for the chat (`ask` "sheets").
 */
export const store = internalAction({
  args: { jobId: v.id("sheetJobs") },
  handler: async (ctx, a): Promise<"stored" | "gone" | string> => {
    const j = await ctx.runQuery(internal.sheets.fileJob, { jobId: a.jobId });
    if (!j || j.job.state !== "storing") return "gone";
    const all = new Uint8Array(j.job.bytes);
    let at = 0;
    let why = "";
    for (const p of j.parts) {
      const b = await ctx.runQuery(internal.sheets.filePart, { jobId: a.jobId, i: p.i });
      const bytes = b ? new Uint8Array(b) : null;
      if (!bytes || at + bytes.length > all.length) {
        why = bytes ? "the parts carry more than the file" : `part ${p.i} went missing`;
        break;
      }
      all.set(bytes, at);
      at += bytes.length;
    }
    if (!why && at !== all.length) why = `the parts carry ${at} bytes, not the file's ${all.length}`;
    if (!why && !isPdf(all)) why = "that is not a PDF";
    if (!why && hex(sha256(all)) !== j.job.sha) why = "its sha256 is not the one part 0 promised (a part changed on the way): send the file again";
    if (!why) why = await pdfProblem(all, j.job.k as SheetKind, j.job.pages).catch((e) => `the app could not read it: ${e instanceof Error ? e.message : String(e)}`);
    if (why) {
      await ctx.runMutation(internal.sheets.fileFailed, { jobId: a.jobId, err: why });
      return why;
    }
    const file = await ctx.storage.store(new Blob([all.buffer as ArrayBuffer], { type: "application/pdf" }));
    return (await ctx.runMutation(internal.sheets.fileStored, { jobId: a.jobId, file })) ? "stored" : "gone";
  },
});

/** The shop's file: each sheet of the list from storage, repeated, in the list's order; kept a day (`sheets.sweep`). */
export const make = internalAction({
  args: { id: v.id("sheetPrints") },
  handler: async (ctx, a): Promise<"ready" | "gone" | string> => {
    const job = await ctx.runQuery(internal.sheets.printJob, { id: a.id });
    if (!job) return "gone";
    try {
      const sheets: { bytes: Uint8Array; n: number }[] = [];
      for (const it of job.items) {
        const blob = it.file ? await ctx.storage.get(it.file) : null;
        if (!blob) throw new Error(`${it.name} is not in the app any more`);
        sheets.push({ bytes: new Uint8Array(await blob.arrayBuffer()), n: it.n });
      }
      const out = await printFile(sheets, job.title);
      if (out.pages !== job.pages) throw new Error(`${out.pages} pages came out, ${job.pages} were counted`);
      const file = await ctx.storage.store(new Blob([out.bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" }));
      await ctx.runMutation(internal.sheets.printMade, { id: a.id, file, bytes: out.bytes.length });
      return "ready";
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      await ctx.runMutation(internal.sheets.printMade, { id: a.id, err });
      return err;
    }
  },
});
