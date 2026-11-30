// A file the family app downloads itself, with how far it is (30 Nov 2026: the prediction paper's PDF, src/family/pdf.tsx).
// The pieces without a screen, tested in tests/pdfDownload.test.ts.

export type Phase = "idle" | "prep" | "load" | "ready" | "done" | "fail";

/** The bar's share for the server's part: his copy is made with his name the first time (its time unknown). */
export const PREP = 0.18;
/** How fast the bar creeps while the server works: most of PREP in about 3 s, never past it. */
const PREP_MS = 1400;

/**
 * How far the whole download is, 0–1. The server's part creeps up to PREP; then the bytes fill the rest, counted against
 * the file's size. A size nobody knows creeps too, and never reaches the end before the file is whole.
 */
export function progressOf(phase: Phase, prepMs: number, got: number, total: number): number {
  if (phase === "ready" || phase === "done") return 1;
  if (phase === "prep") return PREP * (1 - Math.exp(-Math.max(0, prepMs) / PREP_MS));
  if (phase !== "load") return 0;
  const part = total > 0 ? Math.min(1, Math.max(0, got) / total) : 0.95 * (1 - Math.exp(-Math.max(0, got) / 2_000_000));
  return PREP + (1 - PREP) * part;
}

/** Bytes as a phone's Files app writes them (1 MB = 1,000,000 bytes): "820 KB", "4.3 MB". */
export function sizeWords(bytes: number): string {
  if (bytes < 999_500) return `${Math.round(Math.max(0, bytes) / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/**
 * How this phone keeps the file:
 * - "download": straight into its Downloads, with no other tap (Android's Chrome, a computer);
 * - "share": the phone's share sheet, after one more tap (an iPhone or iPad: a web app there can't save a file by itself,
 *   and Save to Files and Books are in the sheet; also an app's own browser on Android, which drops a download silently);
 * - "open": a phone of those that can't share a file: the PDF opens in the browser, whose own Share saves it.
 */
export function saveWay(ua: string, touchPoints: number, canShareFiles: boolean): "download" | "share" | "open" {
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  const appBrowser = /Android/.test(ua) && /; wv\)/.test(ua);
  if (!apple && !appBrowser) return "download";
  return canShareFiles ? "share" : "open";
}

/**
 * Reads an answer to its end, telling the bytes so far after each piece: a slow line moves the bar, never only at the
 * end. A phone without streams gets it whole at once (the bar jumps to the end).
 */
export async function readAll(res: Response, on: (got: number) => void): Promise<Blob> {
  const reader = res.body && typeof res.body.getReader === "function" ? res.body.getReader() : null;
  if (!reader) {
    const whole = await res.blob();
    on(whole.size);
    return whole;
  }
  const parts: BlobPart[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    parts.push(value as unknown as BlobPart);
    got += value.byteLength;
    on(got);
  }
  return new Blob(parts, { type: "application/pdf" });
}
