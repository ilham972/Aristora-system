// The one file the printing shop gets (31 Dec 2026, convex/lib/sheets.ts). pdf-lib only, no database.

import { ParseSpeeds, PDFDocument } from "pdf-lib";

/** Straight through: pdf-lib's pauses are for a page that must stay smooth, not for a server. */
const open = (bytes: Uint8Array) => PDFDocument.load(bytes, { updateMetadata: false, parseSpeed: ParseSpeeds.Fastest });

/** A4 upright, in points (a print made by Chrome is a hair off). */
const A4 = [595.28, 841.89] as const;

/** The pages of a sheet's PDF, or what is wrong with it: not a PDF, empty, or a page that is no upright A4. */
export async function pagesIn(bytes: Uint8Array): Promise<number | string> {
  let pages;
  try {
    pages = (await open(bytes)).getPages().map((p) => p.getSize());
  } catch {
    return "what came is not a PDF";
  }
  if (!pages.length) return "it has no pages";
  return pages.every((p) => Math.abs(p.width - A4[0]) < 4 && Math.abs(p.height - A4[1]) < 4) ? pages.length : "a page of it is not A4";
}

/**
 * One file for the shop: every sheet's pages repeated `n` times, all copies of a sheet together, in the order given (the
 * racks'). The copies share their drawing (fifteen copies weigh as much as one), so a whole class stays a small file.
 * Each copy begins on a paper of its own: after an odd number of pages its back is empty (the shop prints both sides).
 */
export async function printFile(sheets: readonly { bytes: Uint8Array; n: number }[], title: string): Promise<{ bytes: Uint8Array; pages: number }> {
  const out = await PDFDocument.create();
  for (const x of sheets) {
    const src = await open(x.bytes);
    const one = src.getPageIndices();
    const all = await out.copyPages(src, Array.from({ length: x.n }, () => one).flat());
    all.forEach((p, i) => {
      out.addPage(p);
      if (one.length % 2 && (i + 1) % one.length === 0) out.addPage([...A4]);
    });
  }
  out.setTitle(title);
  return { bytes: await out.save({ objectsPerTick: Infinity }), pages: out.getPageCount() };
}
