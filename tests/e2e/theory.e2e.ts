/// <reference types="vite/client" />
// The T page's Sheets and Interview (31 Dec 2026, src/theoryTab.tsx, src/wordsSheet.tsx) on simulated phones: the pages as they print,
// words changed with a tap, a stop taken out and put back, Undo, the preview, the PDF and the shop's file, made by the PDF
// server's own code. Made-up sheets only (the repo is public).

import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterAll, beforeAll, expect, test } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { addPerson, OWNER_TOKEN } from "../helpers";
import { plainPlan } from "../sheetsPlan";
import { putTheory } from "../theoryPlan";
import { makeBackend, playwright, serveDist } from "./harness";

type Page = import("playwright").Page;
type Browser = import("playwright").Browser;
type L = import("playwright").Locator;

const modules = import.meta.glob("../../convex/**/*.ts");
const SHOTS = process.env.SHOTS ?? resolve("test-results/shots");
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

let browser: Browser;
let site: { url: string; close: () => Promise<void> };
const problems: string[] = [];

beforeAll(async () => {
  await mkdir(SHOTS, { recursive: true });
  site = await serveDist(resolve("dist"));
  browser = await playwright.chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  await site?.close();
});

async function until(check: () => Promise<boolean>, what: string, timeout = 10000) {
  const end = Date.now() + timeout;
  let last: unknown;
  while (Date.now() < end) {
    try {
      if (await check()) return;
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(`Timed out waiting for: ${what}${last ? ` (${String(last)})` : ""}`);
}
/** (Any space is a space: a sheet keeps a number with its word by one that doesn't break.) */
const contains = (l: L, text: string) => until(async () => (await l.first().innerText()).replace(/\s+/g, " ").includes(text), `"${text}" in ${l}`);
const count = (l: L, n: number) => until(async () => (await l.count()) === n, `${n} of ${l}`);
const shot = async (p: Page, name: string) => {
  await p.waitForTimeout(300);
  return p.screenshot({ path: join(SHOTS, `${name}.png`) });
};
const fits = (p: Page, box: string) =>
  p.evaluate((b) => {
    const out = [...document.querySelectorAll(`${b} button, ${b} input, ${b} textarea`)].filter((x) => {
      const r = x.getBoundingClientRect();
      return r.width > 0 && !x.closest(".hrow") && (r.right > window.innerWidth + 0.5 || r.left < -0.5);
    });
    return document.documentElement.scrollWidth <= window.innerWidth && !out.length ? "" : out.map((x) => x.getAttribute("aria-label") ?? x.textContent).join(" | ") || "the page is wide";
  }, box);

test("Teach | Sheets | Interview | Question book: the sheets as they print, words changed with a tap, Undo, preview, PDF and Share; 390/360/320 px", async () => {
  problems.length = 0;
  const backend = makeBackend(modules);
  await addPerson(backend.t, { name: "Owner", token: OWNER_TOKEN, role: "owner" });
  await backend.t.mutation(api.setup.ensure, { token: OWNER_TOKEN });
  const unitId = await backend.t.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G7-U05")).first())!._id as Id<"units">);
  const plan = plainPlan([2, 1, 3, 4]);
  await backend.t.run(async (ctx) => {
    await ctx.db.insert("teachPlans", { unitId, plan });
    await ctx.db.insert("teachStages", { unitId, skills: 4, types: 10, by: "Test", updatedAt: 1 });
  });
  // Skill 4 has no sheet yet.
  await putTheory(backend.t, unitId, plan, [1, 2, 3]);

  const ctx = await browser.newContext(PHONE);
  await backend.attach(ctx);
  await ctx.addInitScript((tk) => {
    localStorage.setItem("aristora.role", "hall");
    localStorage.setItem("aristora.token", tk);
  }, OWNER_TOKEN);
  const C = await ctx.newPage();
  C.on("console", (m) => (m.type() === "error" || m.type() === "warning") && problems.push(m.text()));
  C.on("pageerror", (e) => problems.push(`broke: ${e.message}`));
  // The PDF server's own code, on this run's site and backend, with this machine's Chrome.
  const { makeSheetsPdf } = (await import("../../api/pdf.mjs")) as unknown as { makeSheetsPdf: (o: Record<string, unknown>) => Promise<{ pdf: Buffer; pages: number; fonts: boolean; file: string }> };
  process.env.PDF_CHROME ??= playwright.chromium.executablePath();
  const asked: unknown[] = [];
  await C.route("**/api/pdf", async (route) => {
    const a = route.request().postDataJSON() as { sheet: "theory" | "interview"; only: number | null };
    asked.push([a.sheet, a.only]);
    const data = await backend.t.query(api.theory.forPrint, { token: OWNER_TOKEN, unitId, what: a.sheet, only: a.only });
    if (!data) return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Not every sheet asked for is in the app yet." }) });
    const done = await makeSheetsPdf({ site: site.url, data, what: a.sheet, only: a.only });
    await route.fulfill({ status: 200, contentType: "application/pdf", headers: { "X-Pages": String(done.pages), "X-Fonts": done.fonts ? "1" : "0" }, body: done.pdf });
  });
  await C.goto(site.url);
  await C.getByRole("button", { name: "Settings" }).click();
  await C.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Books" }).click();
  await C.locator(".grade-row").getByRole("button", { name: /^Grade 7\b/ }).click();
  await C.locator(".unit-list li", { hasText: "U05" }).getByRole("button", { name: /^U05: skills/ }).click();
  const P = C.locator(".sb");
  const tab = (name: RegExp) => P.getByRole("tab", { name });
  const tool = (name: RegExp) => P.locator(".tht-tools").getByRole("button", { name });
  await tab(/^Sheets/).click();
  await count(P.locator(".stg-pill"), 4);
  // The sheet's own pages, whole papers, as wide as the screen.
  const pages = P.locator(".th-host .thp");
  await until(async () => (await pages.count()) >= 2 && (await pages.count()) % 2 === 0, "whole papers drawn");
  await contains(pages.first(), "1 ஆம் பாடம்");
  for (const w of [390, 360, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    await C.waitForTimeout(120);
    expect(await fits(C, ".sb")).toBe("");
    // The four names whole, on one line.
    expect(await P.locator(".sb-sides button").evaluateAll((bs) => bs.map((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height < 40))).toEqual([true, true, true, true]);
    const [page, box] = await Promise.all([pages.first().boundingBox(), P.locator(".thv").boundingBox()]);
    if (Math.abs(page!.width - box!.width) > 2) await shot(C, `th01-bad-${w}`);
    expect(Math.abs(page!.width - box!.width), `${page!.width} in ${box!.width} at ${w}`).toBeLessThan(2);
    await shot(C, `th01-sheet-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
  // The Print page's papers: the phone has told the app how many sides it prints on.
  const n = await pages.count();
  await until(async () => (await backend.t.query(api.theory.unit, { token: OWNER_TOKEN, unitId }))!.list[0].sheet?.sides === n, "its sides are known");

  // Change: every piece he can touch has a line round it; a tap opens it.
  await tool(/^Change$/).click();
  const col = P.locator(".th-host .th-edit");
  await contains(col, "Guided questions");
  await shot(C, "th02-change");
  await col.locator('[data-at="0.types.0.stops.2.why"]').click();
  const W = C.locator(".wds-sheet");
  await contains(W, "Stop 3: why it is wrong");
  const area = W.locator("textarea");
  await area.fill("அவரோட சொல்");
  await W.getByRole("button", { name: "Put in a power" }).click();
  // The 3 on top is picked: typing goes over it.
  await C.keyboard.type("4");
  expect(await area.inputValue()).toBe("அவரோட சொல்$5^4$");
  await until(async () => (await W.locator(".wds-look sup").innerText()) === "4", "how it prints");
  await shot(C, "th03-words");
  // Half a sign can't be saved, and it says why.
  await area.fill("பிழை $5");
  await contains(W.locator(".wds-bad"), "It can't print like this");
  expect(await W.getByRole("button", { name: "Save" }).isDisabled()).toBe(true);
  await area.fill("அவரோட சொல் $5^4$");
  await W.getByRole("button", { name: "Save" }).click();
  await count(W, 0);
  await contains(col, "அவரோட சொல்");
  await contains(P.locator(".tht-edits"), "1 change of yours");
  // What the sheet can't do without is refused in words, and stays.
  await col.locator('[data-at="0.types.0.stops.1.q.0"]').click();
  await contains(W, "Stop 2");
  await W.getByRole("button", { name: "Take this whole stop off the sheet" }).click();
  await until(async () => (await C.locator(".toast").allInnerTexts()).some((t) => t.includes("nothing for his pencil")), "why not");
  await W.getByRole("button", { name: "Close" }).click();
  // The mistake's stop out: pale here, gone from the paper; and back.
  await col.locator('[data-at="0.types.0.stops.2.bad"]').click();
  await W.getByRole("button", { name: "Take this whole stop off the sheet" }).click();
  await count(col.locator(".out"), 1);
  await shot(C, "th04-taken-out");
  await tool(/^Done$/).click();
  await until(async () => (await pages.count()) >= 2, "the pages again");
  expect((await pages.allInnerTexts()).join(" ")).not.toContain("அவரோட சொல்");
  await P.getByRole("button", { name: "Undo the last" }).click();
  await until(async () => (await pages.allInnerTexts()).join(" ").includes("அவரோட சொல்"), "it is back on the paper");
  await contains(P.locator(".tht-edits"), "1 change of yours");

  // Look, PDF, Share: the sheet with his words in it.
  await tool(/^Look/).click();
  const V = C.locator(".bpv");
  await contains(V, `Page 1 of ${n}`);
  await shot(C, "th05-look");
  await V.getByRole("button", { name: "Close the preview" }).click();
  const save = C.waitForEvent("download");
  await tool(/^Download theory sheet 1/).click();
  const got = await save;
  expect(got.suggestedFilename()).toBe("G7_U05_Theory_Skill1.pdf");
  const doc = await PDFDocument.load(await readFile(await got.path()));
  expect(doc.getPageCount()).toBe(n);
  expect(doc.getPages().every((p) => Math.abs(p.getWidth() - 595) < 2 && Math.abs(p.getHeight() - 842) < 2)).toBe(true);
  await tool(/^Send theory sheet 1/).click();
  const S = C.locator(".prs-sheet");
  await contains(S, "theory sheet 1");
  await contains(S.locator(".prs-state"), `✓ PDF ready · ${n} pages`);
  await S.getByRole("button", { name: "Close" }).click();
  // Made once: the share had the download's file.
  expect(asked).toEqual([["theory", 0]]);

  // A skill with no sheet says so; all sheets in one file only when all are there.
  await P.locator(".stg-pill").nth(3).click();
  await contains(P, "No theory sheet for skill 4 yet");
  expect(await tool(/^Change$/).isDisabled()).toBe(true);
  await P.locator(".stg-pill").nth(1).click();
  await contains(P.locator(".tht-all"), "3 of 4 theory sheets are in");

  // Interview: the card's sides, the skill picked in the row in view; its words changed the same way.
  await tab(/^Interview/).click();
  await until(async () => (await pages.count()) >= 2, "the card drawn");
  await contains(pages.first(), "ஒருத்தருக்கு 2 நிமிஷம்");
  await shot(C, "th06-interview");
  await P.locator(".stg-pill").nth(0).click();
  await tool(/^Change$/).click();
  await col.locator('[data-at="0.card.good"]').click();
  await contains(W, "Interview: a good answer");
  await area.fill("ரெண்டு தடவை கூட்டினா அதுதான்");
  await W.getByRole("button", { name: "Save" }).click();
  await count(W, 0);
  await contains(col, "ரெண்டு தடவை கூட்டினா அதுதான்");
  await shot(C, "th07-interview-change");
  // The whole card is not printed while a skill has none.
  expect(await tool(/^Download the interview card/).isDisabled()).toBe(true);
  await C.setViewportSize({ width: 320, height: 640 });
  expect(await fits(C, ".sb")).toBe("");
  await shot(C, "th08-interview-320");
  expect(problems.filter((x) => !/404/.test(x))).toEqual([]);
});
