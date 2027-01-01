// The one file the printing shop gets (31 Dec 2026, convex/lib/sheets.ts). pdf-lib only, no database.

import { ParseSpeeds, PDFDocument } from "pdf-lib";

/** Straight through: pdf-lib's pauses are for a page that must stay smooth, not for a server. */
const open = (bytes: Uint8Array) => PDFDocument.load(bytes, { updateMetadata: false, parseSpeed: ParseSpeeds.Fastest });

/**
 * One file for the shop: every sheet's pages repeated `n` times, all copies of a sheet together, in the order given (the
 * racks'). The copies share their drawing (fifteen copies weigh as much as one), so a whole class stays a small file.
 */
export async function printFile(sheets: readonly { bytes: Uint8Array; n: number }[], title: string): Promise<{ bytes: Uint8Array; pages: number }> {
  const out = await PDFDocument.create();
  for (const x of sheets) {
    const src = await open(x.bytes);
    const one = src.getPageIndices();
    for (const p of await out.copyPages(src, Array.from({ length: x.n }, () => one).flat())) out.addPage(p);
  }
  out.setTitle(title);
  return { bytes: await out.save({ objectsPerTick: Infinity }), pages: out.getPageCount() };
}
