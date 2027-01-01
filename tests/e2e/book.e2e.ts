/// <reference types="vite/client" />
// One list (31 Dec 2026, the founder: "question book ... only 4 skill ... in the teach tab you can see 10 skills. That's big
// problem. Why that's not sync"), acted out on a phone: a unit whose question book is not the cut of Teach's list; the line that
// says so, and the owner's button; the book made again with Teach's skills, its Types, our new questions and Mixed; each level
// alone as a student's practice sheet, on the screen, as a PDF and to the shop. Made-up questions only (the repo is public).

import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { api } from "../../convex/_generated/api";
import type { TeachPlan } from "../../convex/lib/teachStages";
import { bookCssOf } from "../../src/bookQuestions";
import { DATA, KEY, PLAN, S } from "../cutUnit";
import TUTE_BOOK from "../fixtures/tute-skeleton.html?raw";
import { addPerson, OWNER_TOKEN } from "../helpers";
import { own } from "../stagesPlan";
import { makeBackend, playwright, serveDist } from "./harness";

type Page = import("playwright").Page;
type Browser = import("playwright").Browser;
type L = import("playwright").Locator;
type Made = { pdf: Buffer; pages: number; fonts: boolean; missing: number; file: string };

const modules = import.meta.glob("../../convex/**/*.ts");
const SHOTS = process.env.SHOTS ?? resolve("test-results/shots");
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true };
const TEACHER_TOKEN = "nila-books-phone-token-0123456789abcdefghijk";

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

async function until(check: () => Promise<boolean>, what: string, timeout = 8000) {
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
const visible = (l: L) => l.first().waitFor({ state: "visible", timeout: 8000 });
const contains = (l: L, text: string) => until(async () => (await l.first().innerText()).replace(/\s+/g, " ").includes(text), `"${text}" in ${l}`);
const textsAre = async (l: L, list: string[]) => {
  let seen: string[] = [];
  try {
    await until(async () => JSON.stringify((seen = (await l.allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()))) === JSON.stringify(list), "these texts");
  } catch {
    expect(seen, String(l)).toEqual(list);
  }
};
const shot = async (p: Page, name: string) => {
  await p.waitForTimeout(260);
  await p.screenshot({ path: join(SHOTS, `${name}.png`) });
};
/** A printed question's words, drawn in its own root. */
const words = (l: L) => l.evaluate((h) => (h.shadowRoot?.textContent ?? "").replace(/\s+/g, " "));
/** Nothing of `box` runs past the phone's edge (a row made to scroll sideways is). */
const fits = (p: Page, box: string) =>
  p.evaluate((sel) => {
    const edge = document.documentElement.clientWidth;
    return [...document.querySelectorAll<HTMLElement>(`${sel}, ${sel} *`)].filter((e) => !e.closest(".hrow") && e.getBoundingClientRect().right > edge + 0.5).map((e) => `${e.className}: ${(e.textContent ?? "").slice(0, 30)}`);
  }, box);

async function phone(backend: ReturnType<typeof makeBackend>, token: string): Promise<Page> {
  const ctx = await browser.newContext(PHONE);
  await backend.attach(ctx);
  await ctx.addInitScript((tk) => {
    if (sessionStorage.getItem("aristora.test.started")) return;
    sessionStorage.setItem("aristora.test.started", "1");
    localStorage.setItem("aristora.role", "focus");
    localStorage.setItem("aristora.token", tk);
  }, token);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await page.goto(site.url);
  return page;
}
/** Settings → Books → Grade 7 → the unit's T → the question book. */
async function openBook(p: Page): Promise<L> {
  await p.getByRole("button", { name: "Settings" }).click();
  await p.getByRole("button", { name: "Books", exact: true }).click();
  await p.locator(".grade-row").getByRole("button", { name: /^Grade 7\b/ }).click();
  await p.getByRole("button", { name: /^U03: skills of its questions/ }).click();
  const P = p.locator(".sb");
  await visible(P.locator(".stg-tabs"));
  await P.getByRole("tab", { name: /^Question book/ }).click();
  return P;
}

test("One list: Teach's three skills become the question book with one tap; Types as headings, our new questions, Mixed last; each level a practice sheet (Look, PDF, Share); 390/360/320 px", async () => {
  const backend = makeBackend(modules);
  await addPerson(backend.t, { name: "Owner", token: OWNER_TOKEN, role: "owner", pages: ["class", "correction", "us"] });
  await addPerson(backend.t, { name: "Nila", token: TEACHER_TOKEN, tabs: ["correction"], can: ["books"] });
  await backend.t.mutation(api.setup.ensure, { token: OWNER_TOKEN });
  // Short questions and cards in the engine's own markup; Q13's card is a long one, so skill 3's sheet has two sides.
  const card = (q: number) =>
    q <= 8
      ? `<div class="si" data-q="${q}"><div class="sih"><span class="qn">${q}</span><div class="sib"><div class="src">Paper 2020 T1 · Q${q}</div><div class="sit">A made-up question ${q}: (−3) + (+${q}) = ?</div><div class="wz" style="height:8mm"></div></div></div></div>`
      : `<div class="pq pqc" data-q="${q}"><div class="bk"><div class="pqh"><span class="qn">${q}</span><span class="yr">Paper 2021 T2 · Q${q - 5}</span></div>${KEY[q - 1].parts!.map((x) => `<div class="rp"><span class="rl">${x.p})</span><span>A made-up part ${x.p} of question ${q}.</span><span class="pm">(${x.m} புள்ளிகள்)</span></div><div class="wz" style="height:${q === 13 ? 165 : 12}mm"></div>`).join("")}</div></div>`;
  const unitId = await backend.t.run(async (ctx) => {
    const u = (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G7-U03")).first())!;
    for (const b of await ctx.db.query("books").collect()) if (b.unitId === u._id) await ctx.db.delete(b._id);
    const now = Date.now();
    await ctx.db.insert("books", { unitId: u._id, stage: "master", data: DATA, keyCount: 13, qCount: 13, updatedAt: now });
    await ctx.db.insert("keys", { unitId: u._id, stage: "master", answers: KEY, updatedAt: now });
    for (let q = 1; q <= 13; q++) await ctx.db.insert("questions", { unitId: u._id, stage: "master", q, html: card(q) });
    await ctx.db.insert("bookCss", { unitId: u._id, stage: "master", css: bookCssOf(TUTE_BOOK), updatedAt: now });
    // Two old skills of the tagger's own; Teach has three.
    await ctx.db.insert("skillTags", {
      unitId: u._id,
      stage: "master",
      skills: [1, 2].map((n) => ({ id: S(n), ta: `பழைய திறன் ${n}`, en: `An old made-up skill ${n}`, k: `k90${n}` })),
      tags: Array.from({ length: 13 }, (_, i) => ({ q: i + 1, s: S(i < 7 ? 1 : 2) })),
      by: "chat",
      updatedAt: now,
    });
    await ctx.db.insert("teachStages", { unitId: u._id, skills: 3, types: 5, by: "chat", updatedAt: now });
    await ctx.db.insert("teachPlans", { unitId: u._id, plan: PLAN() });
    // Kumar has marks in the old book.
    const kumar = await ctx.db.insert("students", { name: "Kumar S.", archived: false, present: false, idleMs: 0, grade: 7, unitId: u._id });
    await ctx.db.insert("progress", { studentId: kumar, unitId: u._id, stage: "master", marks: {}, m: { q: { "1": { lost: false, t: now, got: 2, max: 2 } }, lv: {} }, startedAt: now, updatedAt: now });
    return u._id;
  });
  process.env.PDF_CHROME = playwright.chromium.executablePath();
  const { makePdf } = (await import("../../api/pdf.mjs")) as { makePdf: (o: { site: string; load: () => Promise<unknown>; only?: number | null }) => Promise<Made> };
  const pdfOf = (only: number | null) =>
    makePdf({
      site: site.url,
      only,
      load: async () => ({ u: await backend.t.query(api.skillBook.unit, { token: OWNER_TOKEN, unitId }), printed: await backend.t.query(api.skillBook.questions, { token: OWNER_TOKEN, unitId }) }),
    });

  const C = await phone(backend, OWNER_TOKEN);
  // The PDF server's own code answers the page (api/pdf.mjs, this machine's Chrome).
  const asked: unknown[] = [];
  await C.route("**/api/pdf", async (route) => {
    const { only } = route.request().postDataJSON() as { only: number | null };
    asked.push(only);
    const m = await pdfOf(only);
    await route.fulfill({ status: 200, contentType: "application/pdf", body: m.pdf, headers: { "X-Pages": String(m.pages), "X-Fonts": m.fonts ? "1" : "0", "X-Missing": String(m.missing) } });
  });
  const P = await openBook(C);

  // Apart: a line says it, and the owner's one button; the old switch and Move are gone (Teach has the list).
  await contains(P.locator(".sb-apart"), "Teach has 3 skills, this book has 2.");
  await textsAre(P.locator(".sb-pill"), ["S1 7", "S2 6"]);
  expect([await P.getByRole("button", { name: "Use as the workbook" }).count(), await P.getByRole("button", { name: "Move" }).count()]).toEqual([0, 0]);
  await shot(C, "bk01-apart");
  await P.getByRole("button", { name: "Make them one list" }).click();
  const sheet = C.locator(".sb-wb-sheet");
  await textsAre(sheet.locator("li"), [
    "The question book is made again from Teach: 3 skills, 16 questions, 3 of them new.",
    "3 questions need several skills. They go to the last sheet: Mixed.",
    "The question numbers change. A copy printed before is of no use: throw it away.",
    "Their marks in this book go (XP stays): Kumar S.",
    "Correction and the students' app use the new book at once.",
  ]);
  for (const w of [390, 320]) {
    await C.setViewportSize({ width: w, height: 844 });
    expect(await fits(C, ".sb-wb-sheet"), `the sheet at ${w}`).toEqual([]);
    expect(await fits(C, ".sb-apart"), `the line at ${w}`).toEqual([]);
    await shot(C, `bk02-what-happens-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
  await sheet.getByRole("button", { name: "Make them one list" }).click();
  await visible(C.locator(".toast", { hasText: "G7 U03: one list now. 3 skills, 16 questions. 1 student's old marks went; XP stays." }));

  // One list: Teach's skills, then Mixed.
  await contains(P.locator(".sb-wb.on"), "✓ One list with Teach");
  expect(await P.locator(".sb-apart").count()).toBe(0);
  await textsAre(P.locator(".sb-pill"), ["S1 5", "S2 4", "S3 4", "Mixed 3"]);
  await contains(P.locator(".sb-head"), "Practice sheet 1 · 5 questions · 11 marks · Q1–5");
  // By Type, ours among the past papers'; the words on the screen are the new numbers' own.
  await textsAre(P.locator(".sb-grp.ty b"), ["Type 1", "Type 2"]);
  await contains(P.locator(".sb-grp.ty"), "முதல் வகை A made-up first type 4");
  await textsAre(P.locator(".sb-qn"), ["Q1", "Q2", "Q3", "Q4", "Q5"]);
  await textsAre(P.locator(".sb-qk"), ["Part I", "New question", "Part I", "Part I", "New question"]);
  await until(async () => (await words(P.locator(".sb-paper").nth(3))).includes("A made-up question 3:"), "the old Q3 under Q4");
  expect(await words(P.locator(".sb-paper").nth(1))).toMatch(/புதிய வினா312 \+ 1 ஐக் காண்க\./); // 31²
  for (const w of [390, 360, 320]) {
    await C.setViewportSize({ width: w, height: 844 });
    for (const [pill, name] of [["S1", "level"], ["Mixed", "mixed"]] as const) {
      await P.locator(".sb-pill", { hasText: pill }).click();
      await visible(P.locator(".sb-paper"));
      expect(await fits(C, ".sb-body"), `${pill} at ${w}`).toEqual([]);
      await shot(C, `bk03-${name}-${w}`);
    }
  }
  await C.setViewportSize({ width: 390, height: 844 });
  // Mixed: no headings, each part says its skill and Type; no lesson and no video of its own.
  await contains(P.locator(".sb-head"), "Mixed sheet · 3 questions · 13 marks · Q14–16");
  expect(await P.locator(".sb-grp").count()).toBe(0);
  await textsAre(P.locator(".sb-parts"), ["(i) S2 · Type 2 (ii) S3 · Type 1", "(i) S1 · Type 2 (ii) S2 · Type 2", "(a) S1 · Type 2 (b) S2 · Type 2 (c) S3 · Type 1"]);
  expect([await P.locator(".ls-card").count(), await P.locator(".vs-card, .vs-head").count()]).toEqual([0, 0]);

  // Look: this level alone, as it prints, with the head a student fills and an even number of pages.
  await P.locator(".sb-pill", { hasText: "S1" }).click();
  await P.getByRole("button", { name: "Look at Practice sheet 1 as it prints" }).click();
  const V = C.locator(".bpv");
  await contains(V, "7 U03 · Practice sheet 1");
  await contains(V, "Page 1 of 2");
  const printed = () =>
    C.evaluate(() => {
      const r = document.getElementById("sb-print")!.shadowRoot!;
      const t = (s: string) => [...r.querySelectorAll(s)].map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim());
      return { pages: r.querySelectorAll(".sbx-page").length, blank: r.querySelectorAll(".sbx-blank").length, cover: r.querySelectorAll(".sbx-cover").length, code: t(".sbx-hd .c"), head: t(".sbx-hd .b b"), marks: t(".sbx-hd .lvo"), say: t(".sbx-do"), tabs: t(".gb"), notes: t(".pmn"), own: t(".sih > .pm"), step: t(".band .step") };
    });
  expect(await printed()).toEqual({
    pages: 2,
    blank: 1,
    cover: 0,
    code: ["7·03·1 P"],
    head: ["நேரம்", "Room 2", "Hall 2"],
    marks: ["/ 11"],
    say: ["தனியே செய்க. உதவி கேட்க வேண்டாம். செய்கையையும் எழுதுக.ஒவ்வொரு குறு வினாவுக்கும் 2 புள்ளிகள்"],
    tabs: ["Type 1", "Type 2"],
    notes: [], // the head's line says each short question's marks
    own: ["(3 புள்ளிகள்)"], // ours with marks of its own
    step: ["S1"],
  });
  await shot(C, "bk04-look");

  // PDF from there, and every level alone: even pages, its own name; the long skill needs no empty back.
  const dl = C.waitForEvent("download");
  await V.getByRole("button", { name: "Download this book as a PDF" }).click();
  expect((await dl).suggestedFilename()).toBe("G7_U03_Practice1.pdf");
  await visible(C.locator(".toast", { hasText: "G7_U03_Practice1.pdf · 2 pages: in your downloads." }));
  const dl2 = C.waitForEvent("download");
  await P.locator(".sb-pill", { hasText: "Mixed" }).click();
  await P.getByRole("button", { name: "Download Mixed sheet alone as a PDF" }).click();
  expect((await dl2).suggestedFilename()).toBe("G7_U03_Mixed.pdf");
  expect(asked).toEqual([1, 4]);
  const three = await pdfOf(3);
  expect([three.file, three.pages, three.fonts, three.missing]).toEqual(["G7_U03_Practice3", 2, true, 0]);
  expect(three.pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length).toBe(2);
  const whole = await pdfOf(null);
  expect(whole.file).toBe("G7_U03_Skills_Book");
  // Share: the shop's message for this sheet.
  await P.getByRole("button", { name: "Send Mixed sheet to the printing shop" }).click();
  await contains(C.locator(".prs-sheet"), "G7 U03 · Mixed sheet");
  await contains(C.locator(".prs-sheet"), "✓ PDF ready · 2 pages");
  await shot(C, "bk05-share");
  await C.getByRole("button", { name: "Close", exact: true }).first().click();

  // Teach says where its questions stand in the book now, ours too.
  await P.getByRole("tab", { name: /^Teach/ }).click();
  await P.getByRole("tab", { name: /Stage 3/ }).click();
  await contains(P.locator(".stg-list"), "In their book: Q1 · Q2 · Q3 · Q15 i · Q5 · Q16 a.");
  expect(await P.locator(".stg-list").innerText()).not.toContain("Only here");
  await contains(P.locator(".stg-q").nth(1), "Q2 · New question");
  await contains(P.locator(".stg-q").nth(4), "Q5 · Like the government book · பயிற்சி 1");

  // Teach changes: the line comes back. A teacher with Books reads it; the button is the owner's.
  await backend.t.run(async (ctx) => {
    const row = (await ctx.db.query("teachPlans").collect())[0];
    const plan = JSON.parse(JSON.stringify(row.plan)) as TeachPlan;
    plan.skills[1].types[0].d.push(own(70));
    await ctx.db.patch(row._id, { plan });
  });
  const N = await phone(backend, TEACHER_TOKEN);
  const Q = await openBook(N);
  await contains(Q.locator(".sb-apart"), "1 of Teach's new questions is not in this book.");
  expect(await Q.getByRole("button", { name: "Make them one list" }).count()).toBe(0);
  expect(problems).toEqual([]);
});
