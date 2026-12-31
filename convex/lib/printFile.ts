// The sheets' PDFs on the server (31 Dec 2026, convex/lib/sheets.ts): a sheet checked before it is stored, and the one file
// the printing shop gets. pdf-lib only, no database: the Node actions (convex/sheetPdf.ts) and the tests share it.

import { ParseSpeeds, PDFDocument } from "pdf-lib";
import { pagesProblem, type SheetKind } from "./sheets";

const A4_W = 595.28;
const A4_H = 841.89;
const mm = (pt: number) => Math.round((pt / 72) * 25.4);
/** Straight through: pdf-lib's pauses are for a page that must stay smooth, not for a server. */
const open = (bytes: Uint8Array) => PDFDocument.load(bytes, { updateMetadata: false, parseSpeed: ParseSpeeds.Fastest });

/** What is wrong with a sheet's PDF ("" = nothing): it opens, it has the pages it was said to have, each an upright A4. */
export async function pdfProblem(bytes: Uint8Array, k: SheetKind, pages: number): Promise<string> {
  let sizes: { w: number; h: number }[];
  try {
    const doc = await open(bytes);
    // A cut file opens, and only falls over when its pages are asked for.
    sizes = doc.getPages().map((p) => {
      const { width, height } = p.getSize();
      return Math.abs(p.getRotation().angle) % 180 !== 0 ? { w: height, h: width } : { w: width, h: height };
    });
  } catch {
    return "a PDF the app can't open (locked, or broken)";
  }
  const n = sizes.length;
  if (n !== pages) return `it has ${n} page${n === 1 ? "" : "s"}, not the ${pages} it was said to have`;
  const bad = pagesProblem(k, n);
  if (bad) return bad;
  for (const [i, { w, h }] of sizes.entries()) {
    if (Math.abs(w - A4_W) > 3 || Math.abs(h - A4_H) > 3) return `page ${i + 1} is ${mm(w)} × ${mm(h)} mm, not an upright A4 (210 × 297)`;
  }
  return "";
}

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
