// A unit's Fighter book as print files (2 Dec 2026, the founder: "build the fighter book and directly upload inside the
// app ... so I can download from the skills page ... when I press download button, that's need to ask me ... that book
// have the watermark of it, because I am teaching in two place"). The module skill (its own repository) builds a unit's
// teaching book from the government's own pages, with its teacher files, once for each academy, and saves the PDFs
// through the Claude link (`tell` "fighter", in parts like the government book). The T page lists them, and downloads,
// shares and previews them (src/fighterFiles.tsx).
//
// - An academy is data, never code. ARISTORA is the app's own ("aristora"); any other academy he teaches at comes
//   through the link (`tell` "brand": its name, seal, words and his name as the author) into the `brands` table, so
//   this public repository names no other academy.
// - The files live in the app's file storage, never in a table a phone reads. Parts wait in `fighterParts` until the
//   last one comes; then an action puts the whole file into storage (checked against its sha256: all or nothing) and
//   writes its `fighterFiles` row. Until then the unit shows the file it had before.
// - Nothing of the class reads them: they are files to print. The class's own theory book (F on Correction, Theory
//   and Evaluation) is the fighter.json upload (convex/catalog.ts saveTheory). Settings → Books lights F for either.
import { bytesIn } from "./gov";

/** ARISTORA, the app's own academy: its brand is in the print code (src/skillPrint.ts), never in the table. */
export const ARISTORA = "aristora";

/** The files a unit's Fighter book comes with, in the order the T page lists them. */
export const FILE_KINDS = ["book", "key", "script", "test", "testKey"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

/** What each file is called on the T page. */
export const KIND_WORDS: Record<FileKind, string> = {
  book: "Fighter book",
  key: "Answer key",
  script: "Board script",
  test: "Unit test",
  testKey: "Unit test key",
};

/** The raw bytes one part is cut to before it is turned into base64 (4 letters carry 3 bytes). */
export const FILE_CHUNK = 600_000;
/** The most base64 letters one part may carry: one save of the Claude link holds it easily (LINK_SAVE_MAX). */
export const FILE_PART_MAX = 800_000;
/** The most one file may weigh, and its pages. */
export const FILE_BYTES_MAX = 25_000_000;
export const FILE_PAGES_MAX = 400;
/** The most parts one file may be cut into. */
export const FILE_PARTS_MAX = 50;

/** An academy's key: a short word of small letters and digits ("aristora" is the app's own). */
export const BRAND_KEY = /^[a-z][a-z0-9]{1,15}$/;
/** The most an academy's seal (its logo) and its page watermark may weigh, as base64 data URLs. */
export const BRAND_LOGO_MAX = 450_000;
export const BRAND_WM_MAX = 700_000;

export const isKind = (k: unknown): k is FileKind => typeof k === "string" && (FILE_KINDS as readonly string[]).includes(k);

/** One part of one file, as the Claude link brings it. */
export type FilePart = {
  brand: string;
  kind: FileKind;
  /** Which part this is, 0 first, and how many the file has in all. */
  part: number;
  parts: number;
  /** The raw bytes this part carries, and those bytes as base64. */
  n: number;
  b64: string;
  /** The whole file: its pages, its bytes, and its sha256 in hex (the whole of it is checked once it is in). */
  pages: number;
  bytes: number;
  sha: string;
};

const B64 = /^[A-Za-z0-9+/]*={0,2}$/;
const SHA = /^[0-9a-f]{64}$/;
const whole = (n: unknown, lo: number, hi: number) => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;

/** What is wrong with a part the link brought ("" = nothing). The academy is checked against the table separately. */
export function filePartProblem(p: Partial<FilePart>): string {
  if (typeof p.brand !== "string" || !BRAND_KEY.test(p.brand)) return "Which academy? Its key is a short word of small letters (aristora).";
  if (!isKind(p.kind)) return `Which file? One of ${FILE_KINDS.join(", ")}.`;
  if (!whole(p.parts, 1, FILE_PARTS_MAX)) return `A file comes in 1 to ${FILE_PARTS_MAX} parts.`;
  if (!whole(p.part, 0, (p.parts as number) - 1)) return `Part ${String(p.part)} is not one of this file's ${p.parts} parts.`;
  if (!whole(p.pages, 1, FILE_PAGES_MAX)) return `A file has 1 to ${FILE_PAGES_MAX} pages.`;
  if (!whole(p.bytes, 1, FILE_BYTES_MAX)) return `A file weighs at most ${Math.round(FILE_BYTES_MAX / 1024 / 1024)} MB.`;
  if (!whole(p.n, 1, FILE_CHUNK * 2)) return "That part carries nothing, or far too much.";
  if (typeof p.b64 !== "string" || !B64.test(p.b64)) return "That part is not base64.";
  if (p.b64.length > FILE_PART_MAX) return `One part carries at most ${FILE_PART_MAX} letters; cut the file into more parts.`;
  if (bytesIn(p.b64) !== p.n) return `Part ${p.part}: those letters do not carry ${p.n} bytes (pad the base64).`;
  if ((p.n as number) > (p.bytes as number)) return "A part carries more than the whole file.";
  if (typeof p.sha !== "string" || !SHA.test(p.sha)) return "The file needs its whole sha256, in hex (64 letters).";
  return "";
}

/** The bytes start like a PDF ("%PDF-"): anything else is refused before it is stored. */
export const isPdf = (b: Uint8Array) => b.length > 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d;

export const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** An academy's name, seal and words for its books, as the Claude link brings them (`tell` "brand"). */
export type Brand = {
  key: string;
  /** The name as the cover's letterhead prints it ("… ACADEMY"), the short word under the owl's place in the footer. */
  name: string;
  short: string;
  tagline: string;
  /** The copyright line, "{y}" for the year. */
  copyright: string;
  /** The author's line, printed on the cover (his pick, 2 Dec 2026: "your name as the author"). */
  author?: string;
  /** Its seal for the letterhead and the footer, a PNG as a data URL, and its width over its height. */
  logo: string;
  logoAr: number;
  /** The page watermark: line art on a clear background, a PNG as a data URL, and how dark it prints. */
  wm: string;
  wmOpacity: number;
};

const PNG_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
const text = (s: unknown, max: number) => typeof s === "string" && s.trim().length > 0 && s.length <= max && !/[<>]/.test(s);

/** What is wrong with an academy's brand ("" = nothing). */
export function brandProblem(b: Partial<Brand>): string {
  if (typeof b.key !== "string" || !BRAND_KEY.test(b.key)) return "Its key: a short word of small letters and digits.";
  if (b.key === ARISTORA) return "ARISTORA is the app's own: its seal and words are in the print code, not sent.";
  if (!text(b.name, 60)) return "Its name, up to 60 letters.";
  if (!text(b.short, 24)) return "Its short name for the footer, up to 24 letters.";
  if (!text(b.tagline, 90)) return "Its tagline, up to 90 letters.";
  if (!text(b.copyright, 400) || !(b.copyright as string).includes("{y}")) return "Its copyright line, up to 400 letters, with {y} for the year.";
  if (b.author !== undefined && b.author !== "" && !text(b.author, 80)) return "The author's line, up to 80 letters.";
  if (typeof b.logo !== "string" || !PNG_URL.test(b.logo) || b.logo.length > BRAND_LOGO_MAX) return `Its seal: a PNG data URL, at most ${Math.round(BRAND_LOGO_MAX / 1000)} KB.`;
  if (typeof b.logoAr !== "number" || !(b.logoAr >= 0.3 && b.logoAr <= 3)) return "The seal's width over its height, 0.3 to 3.";
  if (typeof b.wm !== "string" || !PNG_URL.test(b.wm) || b.wm.length > BRAND_WM_MAX) return `Its watermark: a PNG data URL, at most ${Math.round(BRAND_WM_MAX / 1000)} KB.`;
  if (typeof b.wmOpacity !== "number" || !(b.wmOpacity >= 0.02 && b.wmOpacity <= 0.2)) return "The watermark's darkness, 0.02 to 0.2.";
  return "";
}

/** A file's name for the phone: "G6_U01_Fighter_Book.pdf" (another academy's: "G6_U01_Student_Book.pdf"). */
export function fileName(grade: number, code: string, kind: FileKind, brand: string): string {
  const what: Record<FileKind, string> = {
    book: brand === ARISTORA ? "Fighter_Book" : "Student_Book",
    key: "Answer_Key",
    script: "Board_Script",
    test: "Unit_Test",
    testKey: "Unit_Test_Key",
  };
  return `G${grade}_${code}_${what[kind]}.pdf`;
}
