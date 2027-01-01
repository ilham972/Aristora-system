// The PDF server's place in the unit tests (the real one, api/pdf.mjs, is a Chrome: tests/e2e/sheets.e2e.ts runs it). It does
// what that one does with a ticket: it asks the app, signed out, for the one sheet the ticket opens, and answers with its PDF:
// here empty pages whose size says which sheet and page each is (`pageOf`).
import type { TestConvex } from "convex-test";
import { PDFDocument } from "pdf-lib";
import { vi } from "vitest";
import { api } from "../convex/_generated/api";
import type schema from "../convex/schema";

const KINDS = ["T", "P", "M"];
/** A hair off A4, a different one for every sheet and page. */
const sizeOf = (k: string, s: number, page: number): [number, number] => [592 + s / 4, 838.6 + KINDS.indexOf(k) * 2 + page / 5];
/** "T3·2" = the theory sheet of skill 3, page 2; "" = a page of no sheet (an empty back). */
export function pageOf(p: { width: number; height: number }): string {
  const s = Math.round((p.width - 592) * 4);
  const h = p.height - 838.6;
  const k = Math.floor((h - 0.1) / 2);
  return Math.abs(p.width - 595.28) < 0.01 || !KINDS[k] ? "" : `${KINDS[k]}${k === 2 ? "" : s}·${Math.round((h - k * 2) * 5)}`;
}
/** A PDF of one made-up sheet; `lines` = so many lines drawn on its first page (a real sheet is full of them). */
export async function sheetPdf(k: string, s: number, pages: number, lines = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= pages; i++) doc.addPage(sizeOf(k, k === "M" ? 0 : s, i));
  if (lines) doc.getPage(0).drawSvgPath(Array.from({ length: lines }, (_, i) => `${i ? "L" : "M"}${(i * 7919) % 500},${(i * 104729) % 700}`).join(" "));
  return await doc.save();
}

export type Asked = { name: string; ticket: string };
/**
 * Stands in for the PDF server until `vi.unstubAllGlobals()`. `pages` = how many a sheet has ("T1", "P3", "M"); `say` = another
 * answer instead (a server that is down …); `gate` = nothing is answered before; `look` = how the site draws the sheets (the name
 * of its print page's script). `asked` = what it was asked for, in order.
 */
export function pdfServer(t: TestConvex<typeof schema>, o: { pages?: (name: string) => number; say?: (name: string) => Response | undefined; gate?: Promise<void>; look?: () => string } = {}): { asked: Asked[] } {
  const asked: Asked[] = [];
  const json = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json" } });
  vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
    if (url === "http://127.0.0.1:9/print.html") return new Response(`<script type="module" src="/assets/print-${o.look?.() ?? "ONE"}.js"></script>`);
    if (url !== "http://127.0.0.1:9/api/pdf") throw new Error(`a test asked ${url}`);
    const { ticket } = JSON.parse(init.body) as { ticket: string };
    const x = await t.query(api.sheetMade.paper, { ticket });
    if (!x) return json(403, "This ticket is over.");
    if ("none" in x) return json(404, x.none);
    const [k, s] = "theory" in x ? ["T", x.only + 1] : x.level.u.skills.some((y) => y.mix && y.id.endsWith(`-S${x.level.only}`)) ? ["M", 0] : ["P", x.level.only];
    const name = `${k}${s || ""}`;
    asked.push({ name, ticket });
    await o.gate;
    const said = o.say?.(name);
    if (said) return said;
    const bytes = await sheetPdf(k as string, s as number, o.pages?.(name) ?? (k === "T" ? 4 : 2));
    return new Response(bytes.slice().buffer as ArrayBuffer, { status: 200, headers: { "Content-Type": "application/pdf", "X-Fonts": "1", "X-Missing": "0" } });
  });
  return { asked };
}
