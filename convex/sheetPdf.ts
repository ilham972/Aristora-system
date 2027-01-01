"use node";
// The sheets' files and the shop's one file (1 Jan 2027; convex/lib/sheetMade.ts, convex/lib/sheets.ts). Node, for its memory
// (the app's rule since 30 Nov 2026: whole-PDF work on the server runs here).
// - A sheet's file comes from the app's own PDF server (api/pdf.mjs: the pages are laid out by the phone's code in a real
//   Chrome), which reads that one sheet with a ticket made here (convex/sheetMade.ts). Three at a time: each is a Chrome.
// - `make` = a print: first every sheet without a fresh file, then all copies in one file.

import { randomBytes } from "node:crypto";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction, type ActionCtx } from "./_generated/server";
import { pagesIn, printFile } from "./lib/printFile";
import { ticketHash } from "./lib/sheetTicket";

/** Where the PDF server is. ARISTORA_SITE: the run-throughs' own. */
const SITE = () => process.env.ARISTORA_SITE || "https://system.aristora.org";
/** So many Chromes at a time. */
const AT_ONCE = 3;
/** A sheet takes 3 to 8 seconds; the server itself stops at 60. */
const SHEET_MS = 75_000;
/** Convex stops an action after ten minutes: a print that isn't done by now says so before. */
const PRINT_MS = 8 * 60_000;
/** How often a print looks whether the sheets another job makes are there. */
const LOOK_MS = 1500;

const words = (e: unknown) => String(e instanceof Error ? e.message : e).slice(0, 200);
const pdf = (bytes: Uint8Array) => new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" });

/** How the sheets look on the site now: the name of the script that draws them, made from its content (scripts/build.mjs). */
async function look(ctx: ActionCtx): Promise<void> {
  const page = await fetch(`${SITE()}/print.html`, { signal: AbortSignal.timeout(10_000) }).then(
    (r) => (r.ok ? r.text() : ""),
    () => "",
  );
  const name = /\/assets\/(print-[\w-]+)\.js/.exec(page)?.[1];
  if (name) await ctx.runMutation(internal.sheetMade.looked, { look: name });
}

/** One sheet from the PDF server, or what is wrong. A file with a question or its letters missing is never kept. */
async function fetchSheet(ticket: string): Promise<{ bytes: Uint8Array; pages: number } | { err: string; final?: boolean }> {
  let res: Response;
  try {
    res = await fetch(`${SITE()}/api/pdf`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket }), signal: AbortSignal.timeout(SHEET_MS) });
  } catch (e) {
    return { err: e instanceof Error && e.name === "TimeoutError" ? "the PDF server took too long" : "the PDF server can't be reached" };
  }
  if (!res.ok || !(res.headers.get("Content-Type") ?? "").includes("pdf")) {
    const said = await res.json().then(
      (x: { error?: string }) => x.error,
      () => undefined,
    );
    // 404 = the sheet isn't there: asking again changes nothing.
    return { err: said || `the PDF server answered ${res.status}`, final: res.status === 404 };
  }
  if (res.headers.get("X-Fonts") === "0") return { err: "the book's letters didn't load on the PDF server" };
  const missing = Number(res.headers.get("X-Missing")) || 0;
  if (missing) return { err: `${missing} of its questions ${missing === 1 ? "is" : "are"} not in the app as printed`, final: true };
  const bytes = new Uint8Array(await res.arrayBuffer());
  const pages = await pagesIn(bytes);
  return typeof pages === "string" ? { err: pages } : { bytes, pages };
}

/** One sheet's file, made and kept; what went wrong is kept with the sheet. */
async function makeSheet(ctx: ActionCtx, id: Id<"sheetMade">): Promise<void> {
  const ticket = randomBytes(32).toString("hex");
  const job = await ctx.runMutation(internal.sheetMade.start, { id, h: ticketHash(ticket) });
  if (!job) return;
  let made = await fetchSheet(ticket);
  if ("err" in made && !made.final) made = await fetchSheet(ticket); // once more: a cold start, a lost connection
  if ("err" in made) return void (await ctx.runMutation(internal.sheetMade.done, { id, of: job.of, err: made.err }));
  const file = await ctx.storage.store(pdf(made.bytes));
  await ctx.runMutation(internal.sheetMade.done, { id, of: job.of, file, pages: made.pages, bytes: made.bytes.length });
}

async function inTurns(ctx: ActionCtx, ids: readonly Id<"sheetMade">[]): Promise<void> {
  const left = [...ids];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let id = left.shift(); id; id = left.shift()) await makeSheet(ctx, id);
    }),
  );
}

/** These sheets' files (the Print page is open: convex/sheetMade.ts `warm`). */
export const sheets = internalAction({
  args: { ids: v.array(v.id("sheetMade")) },
  handler: async (ctx, a): Promise<void> => {
    await look(ctx);
    await inTurns(ctx, a.ids);
  },
});

/** The shop's file: each sheet of the list, repeated, in the list's order; kept a day (`sheets.sweep`). */
export const make = internalAction({
  args: { id: v.id("sheetPrints") },
  handler: async (ctx, a): Promise<void> => {
    const end = (x: { file?: Id<"_storage">; bytes?: number; err?: string }) => ctx.runMutation(internal.sheets.printMade, { id: a.id, ...x });
    const till = Date.now() + PRINT_MS;
    try {
      await look(ctx);
      for (;;) {
        const p = await ctx.runMutation(internal.sheetMade.gather, { id: a.id });
        if (!p) return;
        if (p.mine.length) {
          await inTurns(ctx, p.mine);
          continue;
        }
        if (p.failed) return void (await end({ err: p.failed }));
        if (!p.wait) {
          const blobs = await Promise.all(p.files.map((f) => ctx.storage.get(f.file)));
          // (null: a sheet was made anew this very moment, its old file is gone: look again.)
          if (blobs.every((b) => b !== null)) {
            const list = [];
            for (const [i, b] of blobs.entries()) list.push({ bytes: new Uint8Array(await b!.arrayBuffer()), n: p.files[i].n });
            const { bytes } = await printFile(list, "ARISTORA_Sheets");
            return void (await end({ file: await ctx.storage.store(pdf(bytes)), bytes: bytes.length }));
          }
        }
        if (Date.now() > till) return void (await end({ err: "the server takes too long" }));
        await new Promise((ok) => setTimeout(ok, LOOK_MS));
      }
    } catch (e) {
      await end({ err: words(e) });
    }
  },
});
