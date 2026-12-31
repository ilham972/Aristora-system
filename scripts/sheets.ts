// A unit's sheets for the class of two halls into the app (31 Dec 2026; convex/lib/sheets.ts, convex/sheets.ts): the chat's
// side of the Claude link's "sheets". Run with tsx, the link's code in a file outside the repo (ARISTORA_LINK_FILE); the
// folder holds his past papers' questions, so it stays outside every repository too.
//
//   tsx scripts/sheets.ts what  <KEY>            what the app has: the version in use, one on its way, what was refused
//   tsx scripts/sheets.ts check <KEY> <folder>   everything the app will check, here first; nothing is sent
//   tsx scripts/sheets.ts ship  <KEY> <folder>   the same, then sheets.json and every PDF in parts, read back from the app:
//                                                each file's sha256 must be the one sent ("IN THE APP, read back the same")
//
// <folder>: sheets.json, and one PDF a sheet beside it or in each/, named as printed ("7-05-3 T1.pdf") or as the app does
// ("G7_U05_3_T1.pdf"). All or nothing: until the last file is in, the version in use stays. Stopped half way? Run it again:
// what is stored already is not sent twice. The private repository teach-stages calls this: ./st send <KEY>.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PDFDocument } from "pdf-lib";
import { pdfProblem } from "../convex/lib/printFile";
import { refOfFile, SHEET_BYTES_MAX, SHEET_CHUNK, sheetName, sheetsOf, sheetsProblems, type SheetKind, type SheetsPlan } from "../convex/lib/sheets";
import { exchange, type Req } from "./claude-link";

type Exchange = typeof exchange;
type Answer = Record<string, any>;
type Unit = { unitId: string; key: string; grade: number; code: string };
export type SheetFile = { k: SheetKind; s: number; name: string; bytes: Uint8Array; pages: number; sha: string };

/** How much base64 one exchange carries (one GitHub run of the carrier). */
const BATCH = Number(process.env.SHEETS_BATCH ?? 5_000_000);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const list = (xs: string[], most = 8) => `${xs.slice(0, most).join(", ")}${xs.length > most ? ` and ${xs.length - most} more` : ""}`;

/** The unit, and what the app has of its sheets (its skills on the T page too). */
async function appHas(key: string, ex: Exchange): Promise<{ unit: Unit; has: Answer }> {
  const got = await ex([{ name: "books", fn: "ask", req: { op: "books" } }]);
  if (!got.books?.ok) throw new Error(`the app did not answer: ${got.books?.error ?? "nothing came back"} (is the Claude link on?)`);
  const unit = (got.books.units as Unit[]).find((x) => x.key === key);
  if (!unit) throw new Error(`${key} is not a unit of the app.`);
  return { unit, has: await ask(unit, ex) };
}
async function ask(unit: Unit, ex: Exchange): Promise<Answer> {
  const got = await ex([{ name: "sheets", fn: "ask", req: { op: "sheets", unitId: unit.unitId } }]);
  if (!got.sheets?.ok) throw new Error(`${unit.key}: ${got.sheets?.error ?? "no answer"}`);
  return got.sheets;
}

/** The folder's sheets.json and PDFs, and everything wrong with them, all at once. */
export async function readFolder(dir: string, unit: Pick<Unit, "key" | "grade" | "code">, stages: { ta: string; types: number }[] | null): Promise<{ plan: SheetsPlan; files: SheetFile[]; wrong: string[] }> {
  const at = join(dir, "sheets.json");
  if (!existsSync(at)) throw new Error(`${at}: no such file.`);
  const plan = JSON.parse(readFileSync(at, "utf8")) as SheetsPlan;
  const wrong = sheetsProblems(plan, unit.key, stages);
  const files: SheetFile[] = [];
  const pdfs = [dir, join(dir, "each")].flatMap((d) => (existsSync(d) ? readdirSync(d).filter((f) => /\.pdf$/i.test(f)).map((f) => join(d, f)) : []));
  for (const p of pdfs) {
    const file = p.split("/").pop()!;
    const r = refOfFile(file, unit);
    if (!r) continue; // the books he reads (all T, all P), another unit's
    if (r.v !== plan.version) {
      wrong.push(`${file} is version ${r.v}; sheets.json is version ${plan.version}.`);
      continue;
    }
    const name = sheetName(unit, r, r.v);
    if (files.some((f) => f.k === r.k && f.s === r.s)) {
      wrong.push(`${name} is there twice.`);
      continue;
    }
    const bytes = new Uint8Array(readFileSync(p));
    const pages = await PDFDocument.load(bytes, { updateMetadata: false }).then((d) => d.getPageCount(), () => 0);
    const bad = bytes.length > SHEET_BYTES_MAX ? `it weighs ${(bytes.length / 1e6).toFixed(1)} MB (${SHEET_BYTES_MAX / 1e6} at most)` : await pdfProblem(bytes, r.k, pages);
    if (bad) wrong.push(`${name}: ${bad}.`);
    files.push({ k: r.k, s: r.s, name, bytes, pages, sha: sha(bytes) });
  }
  const want = Array.isArray(plan?.skills) ? sheetsOf(plan.skills.length) : [];
  const missing = want.filter((w) => !files.some((f) => f.k === w.k && f.s === w.s)).map((w) => sheetName(unit, w, plan.version));
  if (missing.length) wrong.push(`No PDF of ${list(missing)}.`);
  const extra = files.filter((f) => !want.some((w) => w.k === f.k && w.s === f.s)).map((f) => f.name);
  if (extra.length) wrong.push(`${list(extra)}: not a sheet of this unit's ${plan.skills?.length} skills.`);
  return { plan, files, wrong };
}

/** Checked here as the app will; then sent, all or nothing, and read back. True = in the app. */
export async function shipSheets(key: string, dir: string, o: { ex?: Exchange; log?: (s: string) => void; dry?: boolean } = {}): Promise<boolean> {
  const ex = o.ex ?? exchange;
  const log = o.log ?? ((s: string) => console.log(s));
  const { unit, has } = await appHas(key, ex);
  const { plan, files, wrong } = await readFolder(dir, unit, has.stages);
  const v = plan.version;
  const same = (stored: { k: string; s: number; sha: string }[] | undefined) => files.filter((f) => stored?.some((x) => x.k === f.k && x.s === f.s && x.sha === f.sha));
  const inUse = has.live?.version === v && same(has.live.files).length === files.length;
  if (!wrong.length && !inUse && has.live?.version > v) wrong.push(`The app has version ${has.live.version}: this one is version ${v}. Give it a higher number (on the paper too).`);
  if (!wrong.length && !inUse && has.live?.version === v && has.live.onPaper) wrong.push(`Copies of version ${v} are printed: a changed sheet is version ${v + 1} (on the paper too).`);
  if (wrong.length) {
    log(`NOT SENT: ${wrong.length} wrong\n${wrong.map((w) => `  ${w}`).join("\n")}`);
    return false;
  }
  const kb = Math.round(files.reduce((a, f) => a + f.bytes.length, 0) / 1000);
  log(`${key} version ${v}: ${plan.skills.length} skills, ${files.length} files, ${kb} KB: right`);
  if (o.dry) return true;
  if (inUse) {
    log(`${key}: version ${v} is IN THE APP already, the same`);
    return true;
  }

  // The plan first (the app opens the version's place), then every file it hasn't yet.
  const told = await ex([{ name: "plan", fn: "tell", req: { op: "sheets", unitId: unit.unitId, plan } }]);
  if (!told.plan?.ok) throw new Error(`the app said no: ${told.plan?.error ?? "nothing came back"}`);
  const had = same((await ask(unit, ex)).next?.files);
  const todo = files.filter((f) => !had.includes(f));
  if (had.length) log(`${had.length} files are there from before; ${todo.length} to send`);
  const runs: Req[][] = [];
  let run: Req[] = [];
  let size = 0;
  for (const f of todo) {
    const parts = Math.max(1, Math.ceil(f.bytes.length / SHEET_CHUNK));
    const want = Math.ceil(f.bytes.length / 3) * 4;
    if (run.length && size + want > BATCH) {
      runs.push(run);
      run = [];
      size = 0;
    }
    for (let i = 0; i < parts; i++) {
      const piece = f.bytes.subarray(i * SHEET_CHUNK, (i + 1) * SHEET_CHUNK);
      run.push({
        name: `${f.k}${f.s}-${i}`,
        fn: "tell",
        req: { op: "sheets", unitId: unit.unitId, version: v, kind: f.k, skill: f.s, part: i, parts, n: piece.length, b64: Buffer.from(piece).toString("base64"), pages: f.pages, bytes: f.bytes.length, sha: f.sha },
      });
    }
    size += want;
  }
  if (run.length) runs.push(run);
  for (const [i, r] of runs.entries()) {
    log(`run ${i + 1} of ${runs.length}: ${r.length} parts`);
    const bad = Object.entries(await ex(r)).filter(([, a]) => !a.ok);
    if (bad.length) throw new Error(`the app refused ${bad[0][0]}: ${bad[0][1].error}. Nothing is lost: put it right and run this again.`);
  }

  // Read back: the version in use is this one, every file's sha the one sent (stored a few seconds after its last part).
  for (let tries = 0; tries < 4; tries++) {
    const now = await ask(unit, ex);
    if (now.live?.version === v && same(now.live.files).length === files.length) {
      log(`${key}: version ${v} IN THE APP, read back the same: ${plan.skills.length} skills, ${files.length} files.\nHe sees it: Settings → Books → ${unit.grade === 12 ? "OL" : unit.grade} → ${unit.code} → T → Sheets.`);
      return true;
    }
    const failed = (now.coming as { k: string; s: number; state: string; err: string | null }[]).filter((c) => c.state === "failed");
    if (failed.length) throw new Error(`refused: ${failed.map((c) => `${sheetName(unit, c, v)}: ${c.err}`).join("; ")}. The version in use stayed.`);
    if (!now.next) throw new Error(`version ${v} was printed while it was on its way: the printed one stayed. Send this one as version ${v + 1}.`);
    log(`still storing: ${list(now.next.missing)}`);
  }
  throw new Error("everything was sent but is not all stored yet: run this again in a minute (nothing is lost)");
}

/** What the app has, in a few lines. */
export async function whatIs(key: string, o: { ex?: Exchange; log?: (s: string) => void } = {}): Promise<void> {
  const log = o.log ?? ((s: string) => console.log(s));
  const { unit, has } = await appHas(key, o.ex ?? exchange);
  log(has.live ? `${key}: version ${has.live.version} in use, ${has.live.skills} skills, ${has.live.files.length} files${has.live.onPaper ? "; copies of it are printed" : ""}` : `${key}: no sheets in the app`);
  if (has.next) log(`version ${has.next.version} on its way: ${has.next.files.length} files here, not yet: ${list(has.next.missing)}`);
  for (const c of has.coming as { k: string; s: number; state: string; err: string | null }[]) if (c.err) log(`refused: ${sheetName(unit, c, has.next?.version ?? has.live?.version ?? 1)}: ${c.err}`);
  if (!has.stages) log("its teaching stages are not on the T page yet: they come first");
}

async function main() {
  const [cmd, key, dir] = process.argv.slice(2);
  if (cmd === "what" && key) return whatIs(key);
  if ((cmd === "check" || cmd === "ship") && key && dir) {
    if (!(await shipSheets(key, dir, { dry: cmd === "check" }))) process.exitCode = 1;
    return;
  }
  throw new Error("usage: sheets.ts what <KEY> | check <KEY> <folder> | ship <KEY> <folder>");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(String((e as Error).message ?? e));
    process.exit(2);
  });
}
