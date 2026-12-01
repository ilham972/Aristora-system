// A unit's Fighter book into the app, and the government's pages out of it (2 Dec 2026; convex/lib/fighterFiles.ts).
// The chat's side of the Claude link's "gov", "brand" and "fighter" requests, for the module skill (its own repository),
// which builds a unit's Fighter book from the government's pages for each academy the founder teaches at. Run with tsx,
// the link's code in a file outside the repo (ARISTORA_LINK_FILE); his books and the government's pages stay outside
// the repo too (give folders outside it).
//
//   tsx scripts/fighter.ts gov   <dir> <KEY>                       the unit's government book from the app, whole and
//                                                                  checked: <dir>/<KEY>/gov.pdf and gov.json (pages, from)
//   tsx scripts/fighter.ts brand <brand.json>                      an academy's name, seal and words (convex/lib/
//                                                                  fighterFiles.ts Brand): once, and again when they change
//   tsx scripts/fighter.ts ship  <KEY> <academy> <kind>=<file.pdf> …  each PDF in parts, then read back from the app: every
//                                                                  file's sha256 must be the one sent ("IN THE APP, read
//                                                                  back the same"); a refusal says why
//
// <kind>: book (the Fighter book), key (its answer key), script (the board script), test (the unit test), testKey.
// <academy>: "aristora", or the key of an academy saved with `brand`.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PDFDocument } from "pdf-lib";
import { brandProblem, FILE_CHUNK, isKind, KIND_WORDS, type Brand, type FileKind } from "../convex/lib/fighterFiles";
import { exchange, type Req } from "./claude-link";

/** How much base64 one exchange carries (one GitHub run of the carrier). */
const BATCH = Number(process.env.FIGHTER_BATCH ?? 5_000_000);

const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64");

async function unitOf(key: string): Promise<{ unitId: string; key: string; grade: number; code: string }> {
  const got = await exchange([{ name: "books", fn: "ask", req: { op: "books" } }]);
  if (!got.books?.ok) throw new Error(`the app did not answer: ${got.books?.error ?? "nothing came back"}`);
  const u = (got.books.units as any[]).find((x) => x.key === key);
  if (!u) throw new Error(`${key} is not a unit of the app.`);
  return u;
}

/** The unit's government book, from the app, every part checked: what the module skill reads. */
async function gov(dir: string, key: string) {
  const u = await unitOf(key);
  const head = await exchange([{ name: "gov", fn: "ask", req: { op: "gov", unitId: u.unitId } }]);
  if (!head.gov?.ok) throw new Error(`${key}: ${head.gov?.error ?? "no answer"}`);
  const book = head.gov.book as { pages: number; bytes: number; parts: number; sha: string; from: string };
  const reqs: Req[] = Array.from({ length: book.parts }, (_, i) => ({ name: `p${i}`, fn: "ask", req: { op: "gov", unitId: u.unitId, part: i } }));
  const got = await exchange(reqs);
  const all = new Uint8Array(book.bytes);
  let at = 0;
  for (let i = 0; i < book.parts; i++) {
    const a = got[`p${i}`];
    if (!a?.ok) throw new Error(`${key}: part ${i}: ${a?.error ?? "no answer"}`);
    const piece = new Uint8Array(Buffer.from(a.b64 as string, "base64"));
    all.set(piece, at);
    at += piece.length;
  }
  if (at !== book.bytes) throw new Error(`${key}: the parts carry ${at} bytes, not ${book.bytes}`);
  if (!sha(all).startsWith(book.sha)) throw new Error(`${key}: the pages that came are not the book the app holds (sha)`);
  const out = join(dir, key);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "gov.pdf"), all);
  writeFileSync(join(out, "gov.json"), JSON.stringify({ unit: key, pages: book.pages, bytes: book.bytes, from: book.from }, null, 1));
  console.log(`${key}: the government book, ${book.pages} pages (${book.from}) → ${join(out, "gov.pdf")}`);
}

/** An academy's name, seal and words, checked here as the app will check them, then saved. */
async function brand(file: string) {
  const b = JSON.parse(readFileSync(file, "utf8")) as Partial<Brand>;
  const bad = brandProblem(b);
  if (bad) throw new Error(`${file}: ${bad}`);
  const got = await exchange([{ name: "brand", fn: "tell", req: { op: "brand", ...b } }]);
  if (!got.brand?.ok) throw new Error(`the app refused it: ${got.brand?.error ?? "no answer"}`);
  console.log(`academy "${got.brand.saved.key}" (${got.brand.saved.name}): ${got.brand.saved.made ? "added" : "changed"} in the app`);
}

type Out = { kind: FileKind; file: string; bytes: Uint8Array; pages: number; sha: string };

/** Each file in parts (whole files packed into runs of the carrier), then read back until every one is stored. */
async function ship(key: string, academy: string, pairs: string[]) {
  if (!/^[a-z][a-z0-9]{1,15}$/.test(academy)) throw new Error(`"${academy}" is not an academy's key (aristora, or one saved with brand).`);
  const files: Out[] = [];
  for (const p of pairs) {
    const m = /^([A-Za-z]+)=(.+)$/.exec(p);
    if (!m || !isKind(m[1])) throw new Error(`"${p}": write <kind>=<file.pdf>, a kind one of book key script test testKey.`);
    if (!existsSync(m[2])) throw new Error(`${m[2]}: no such file.`);
    const bytes = new Uint8Array(readFileSync(m[2]));
    if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) throw new Error(`${m[2]} is not a PDF.`);
    const pages = (await PDFDocument.load(bytes, { updateMetadata: false })).getPageCount();
    files.push({ kind: m[1], file: m[2], bytes, pages, sha: sha(bytes) });
  }
  if (!files.length) throw new Error("Which files? <kind>=<file.pdf> …");
  const u = await unitOf(key);

  const runs: Req[][] = [];
  let run: Req[] = [];
  let size = 0;
  for (const f of files) {
    const parts = Math.max(1, Math.ceil(f.bytes.length / FILE_CHUNK));
    const want = Math.ceil(f.bytes.length / 3) * 4;
    if (run.length && size + want > BATCH) {
      runs.push(run);
      run = [];
      size = 0;
    }
    for (let i = 0; i < parts; i++) {
      const piece = f.bytes.subarray(i * FILE_CHUNK, (i + 1) * FILE_CHUNK);
      run.push({ name: `${f.kind}-${i}`, fn: "tell", req: { op: "fighter", unitId: u.unitId, brand: academy, kind: f.kind, part: i, parts, n: piece.length, b64: b64(piece), pages: f.pages, bytes: f.bytes.length, sha: f.sha } });
    }
    size += want;
  }
  if (run.length) runs.push(run);
  for (const [i, r] of runs.entries()) {
    console.log(`run ${i + 1}/${runs.length}: ${r.length} parts`);
    const answers = await exchange(r);
    const bad = Object.entries(answers).filter(([, a]) => !a.ok);
    if (bad.length) throw new Error(`the app refused ${bad[0][0]}: ${bad[0][1].error}`);
  }

  // Read back: each file stored (a Node action, seconds after its last part), its sha the one sent.
  for (let tries = 0; tries < 4; tries++) {
    const back = await exchange([{ name: "files", fn: "ask", req: { op: "fighter", unitId: u.unitId } }]);
    if (!back.files?.ok) throw new Error(back.files?.error ?? "no answer");
    const stored = back.files.files as { brand: string; kind: string; sha: string; pages: number }[];
    const coming = back.files.coming as { brand: string; kind: string; state: string; err: string | null }[];
    const failed = coming.filter((c) => c.brand === academy && c.state === "failed" && files.some((f) => f.kind === c.kind));
    if (failed.length) throw new Error(failed.map((c) => `${KIND_WORDS[c.kind as FileKind]}: refused, ${c.err}`).join("; "));
    const missing = files.filter((f) => !stored.some((s) => s.brand === academy && s.kind === f.kind && s.sha === f.sha));
    if (!missing.length) {
      for (const f of files) console.log(`  ${KIND_WORDS[f.kind]}: ${f.pages} pages, ${Math.round(f.bytes.length / 1024)} KB`);
      console.log(`${key} (${academy}): IN THE APP, read back the same`);
      return;
    }
    console.log(`  still storing: ${missing.map((f) => KIND_WORDS[f.kind]).join(", ")}`);
  }
  throw new Error("the files were sent but not read back yet: run `ship` again (nothing is lost; the same files go again)");
}

async function main() {
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === "gov" && a.length === 2) return gov(a[0], a[1]);
  if (cmd === "brand" && a.length === 1) return brand(a[0]);
  if (cmd === "ship" && a.length >= 3) return ship(a[0], a[1], a.slice(2));
  throw new Error("usage: fighter.ts gov <dir> <KEY> | brand <brand.json> | ship <KEY> <academy> <kind>=<file.pdf> …");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(String((e as Error).message ?? e));
    process.exit(2);
  });
}
