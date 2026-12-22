// Read a unit's government book back out of the app, through the Claude link (22 Dec 2026; convex/lib/gov.ts):
//
//   ARISTORA_LINK_FILE=<a file outside the repo holding the code> tsx scripts/gov/read.ts <folder> G7-U05 [G7-U06 …]
//
// Each book becomes <folder>/<key>.pdf, checked against the app's own size and sha256. A part comes in slices
// (`partSlice`, GOV_READ_MAX letters): a whole part is more than one answer can seal in the second a query may run.
// The pages are the government's: keep the folder out of the repo.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { b64Length, GOV_CHUNK, GOV_READ_MAX } from "../../convex/lib/gov";
import { exchange, type Req } from "../claude-link";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** The slices to ask for: every part but the last is GOV_CHUNK bytes. */
export function slicesOf(book: { bytes: number; parts: number }): { part: number; at: number }[] {
  const out: { part: number; at: number }[] = [];
  for (let part = 0; part < book.parts; part++) {
    const n = part < book.parts - 1 ? GOV_CHUNK : book.bytes - GOV_CHUNK * (book.parts - 1);
    for (let at = 0; at < b64Length(n); at += GOV_READ_MAX) out.push({ part, at });
  }
  return out;
}

async function main() {
  const [folder, ...keys] = process.argv.slice(2);
  if (!folder || !keys.length) throw new Error("usage: read.ts <a folder outside the repo> <unit keys…>");
  if (resolve(folder).startsWith(repo + "/")) throw new Error("Keep the pages outside the repo.");
  mkdirSync(folder, { recursive: true });
  const got = await exchange([{ name: "books", fn: "ask", req: { op: "books" } }]);
  if (!got.books?.ok) throw new Error(`the app did not answer: ${got.books?.error ?? "nothing came back"}`);
  const units = new Map<string, { unitId: string; gov: { bytes: number; parts: number; sha: string; words?: string } | null }>(got.books.units.map((u: any) => [u.key, u]));
  let bad = 0;
  for (const key of keys) {
    const u = units.get(key);
    if (!u?.gov) {
      console.log(`${key}: no government book in the app`);
      bad++;
      continue;
    }
    const want = slicesOf(u.gov);
    const reqs: Req[] = want.map((s) => ({ name: `${key}-${s.part}-${s.at}`, fn: "ask", req: { op: "gov", unitId: u.unitId, part: s.part, at: s.at } }));
    const answers = await exchange(reqs);
    const failed = reqs.find((r) => !answers[r.name]?.ok);
    if (failed) {
      console.log(`${key}: NO — ${answers[failed.name]?.error ?? "no answer"}`);
      bad++;
      continue;
    }
    const parts = new Map<number, string>();
    for (const s of want) parts.set(s.part, (parts.get(s.part) ?? "") + answers[`${key}-${s.part}-${s.at}`].b64);
    const pdf = Buffer.concat([...parts.values()].map((p) => Buffer.from(p, "base64")));
    const sha = createHash("sha256").update(pdf).digest("hex");
    const whole = pdf.length === u.gov.bytes && sha.startsWith(u.gov.sha);
    writeFileSync(join(folder, `${key}.pdf`), pdf);
    console.log(`${key}: ${join(folder, `${key}.pdf`)} · ${pdf.length} bytes · ${whole ? "whole (its sha matches)" : "NOT the app's own bytes: read it again"}`);
    if (!whole) bad++;
  }
  process.exit(bad ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(String((e as Error).message ?? e));
    process.exit(2);
  });
}
