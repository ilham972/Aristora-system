// The prediction paper's stamp (29 Nov 2026): the words in every page's bottom margin of a paid buyer's own copy. Pure
// (pdf-lib only), so the Node action that makes the copy (convex/paperMake.ts) and the tests share it.

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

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
