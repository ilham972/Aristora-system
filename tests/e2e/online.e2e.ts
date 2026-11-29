// The O/L book's family on the family app before and after paying (29 Nov 2026, the founder's digital plan): the
// prediction paper first, its Level 1 and the first Sakarath unit open, the rest locked with a way to pay; paid = all
// open and the PDF with his name on it; the app closed when the time is over. Made-up questions, names and numbers only.

import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterAll, beforeAll, expect, test } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { secretHash } from "../../convex/lib/auth";
import type { MasterData } from "../../convex/lib/book";
import { BOOK_CFG_KEY, orderLink } from "../../convex/lib/bookings";
import type { KeyAnswer } from "../../convex/lib/key";
import { PRED_KEY_DEFAULT } from "../../convex/lib/predPaper";
import { addPerson, OWNER_TOKEN } from "../helpers";
import { makeBackend, playwright, serveDist } from "./harness";

type Page = import("playwright").Page;
type L = import("playwright").Locator;
const SHOTS = process.env.SHOTS ?? resolve("/tmp/shots-family");
const modules = import.meta.glob("../../convex/**/*.ts");
const PHONE = { viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const LINK = "online-e2e-join-link-made-on-phone-01";
const KEY = "OnlineE2E_link_made_on_phone_01";

let browser: import("playwright").Browser;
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
  expect(problems).toEqual([]);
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
const contains = (l: L, text: string) => until(async () => (await l.first().innerText()).includes(text), `"${text}" in ${l}`);
/** The words as written (a caption drawn in capitals reads differently to innerText). */
const says = (l: L, text: string) => until(async () => ((await l.first().textContent()) ?? "").includes(text), `"${text}" in ${l}`);
const shot = async (p: Page, name: string) => {
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(SHOTS, `${name}.png`) });
};

/** A made-up book of 3 one-mark questions in 2 levels (Level 1 = Q1–2, Level 2 = Q3). */
const DATA: MasterData = {
  kind: "master",
  parts: [{ id: "II", from: 1, to: 3, kind: "cards" }],
  levels: [
    { n: 1, from: 1, to: 2, max: 2 },
    { n: 2, from: 3, to: 3, max: 1 },
  ],
  marks: { "1": 1, "2": 1, "3": 1 },
};
const answers = (): KeyAnswer[] => [1, 2, 3].map((q) => ({ q, parts: [{ p: "i", a: `**${q * 10}**`, m: 1, t: { k: "box" as const, b: [{ v: [String(q * 10)] }] } }] }));

test("A trial family: the prediction paper and the first unit open, the rest locked with Pay; paid = all open and the PDF; time over = the closed app", async () => {
  const backend = makeBackend(modules);
  const t = backend.t;
  await addPerson(t, { name: "Owner", token: OWNER_TOKEN, role: "owner" });
  const book = async (key: string, code: string, order: number, en: string, ta: string): Promise<Id<"units">> =>
    await t.run(async (ctx) => {
      const unitId = await ctx.db.insert("units", { grade: 112, code, key, term: 1, order, en, ta });
      await ctx.db.insert("books", { unitId, stage: "master", title: "T", sk: true, data: DATA, keyCount: 3, qCount: 3, updatedAt: 1 });
      await ctx.db.insert("keys", { unitId, stage: "master", answers: answers(), updatedAt: 1 });
      for (const q of [1, 2, 3]) await ctx.db.insert("questions", { unitId, stage: "master", q, html: `<div class="sec"><div class="st">A made-up question ${q}</div></div>` });
      return unitId;
    });
  await book("OLS-U01-SK", "U01", 1, "Sakarath · Made-up numbers", "எண்கள் · ஸகராத்");
  await book("OLS-U02-SK", "U02", 2, "Sakarath · Made-up algebra", "அட்சரகணிதம் · ஸகராத்");
  await book(PRED_KEY_DEFAULT, "U99", 99, "O/L Prediction Paper 2026", "O/L Prediction Paper 2026");
  await t.mutation(api.bookings.add, { item: "ol-2026", name: "Online Student", phone: "077 000 0071", ref: "Test Friend", code: "OL26-WEBE" });
  const id = await t.run(async (ctx) => (await ctx.db.query("bookings").first())!._id);
  await t.mutation(api.bookings.setKeys, { token: OWNER_TOKEN, items: [{ id, key: KEY }] });
  await t.mutation(api.bookings.orderSave, { key: KEY, kid: "Online Student", school: "Test School", district: "Jaffna", way: "app", addr: "", tel: "", sibs: [] });
  await t.mutation(api.bookings.pay, { token: OWNER_TOKEN, id, amount: 650 });
  await t.mutation(api.bookings.makeApp, { token: OWNER_TOKEN, id, code: "4821", linkHash: secretHash("family-link", LINK) });
  const sid = await t.run(async (ctx) => (await ctx.db.query("students").first())!._id);
  const set = (p: { trial?: boolean; until?: number }) => t.run(async (ctx) => void (await ctx.db.patch(sid, p)));
  // The bookings side makes it a trial (not paid yet), 24 hours.
  await set({ trial: true, until: Date.now() + 24 * 3_600_000 });

  const ctx = await browser.newContext(PHONE);
  await backend.attach(ctx);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => problems.push(`[pageerror] ${e.message}`));
  await p.goto(`${site.url}/f/#join=${LINK}`);
  await p.getByRole("button", { name: "START" }).click();
  await until(async () => (await p.locator(".f-node").count()) === 3, "the 3 Stages on the map");
  // The prediction paper's World first; the second Sakarath unit locked, with what it costs.
  await contains(p.locator("body"), "O/L Prediction Paper 2026");
  await says(p.locator(".f-nodewrap").nth(2), "Rs 500");
  await shot(p, "online01-trial-map");
  await p.locator(".f-node").nth(2).click();
  await until(async () => (await p.locator(".f-pay").count()) === 1, "the pay sheet");
  expect(await p.locator(".f-pay a.f-btn").getAttribute("href")).toBe(orderLink(KEY));
  await shot(p, "online02-pay-sheet");
  await p.locator(".f-pay .f-x").click();
  // Inside the prediction paper: Level 1 to play, Level 2 locked (its tap: the pay sheet).
  await p.locator(".f-node").nth(0).click();
  await until(async () => (await p.locator(".f-lv.play").count()) === 1, "Level 1 to play");
  // Not paid: the PDF button is there and says what it costs; pressing it asks for the Rs 500 (29 Nov 2026, his ask).
  await says(p.locator(".f-pdf"), "Rs 500");
  await p.locator(".f-pdf").click();
  await until(async () => (await p.locator(".f-pay").count()) === 1, "the pay sheet from the PDF button");
  await p.locator(".f-pay .f-x").click();
  await p.locator(".f-lv").nth(1).click();
  await until(async () => (await p.locator(".f-pay").count()) === 1, "the pay sheet from Level 2");
  await shot(p, "online03-paper-trial");
  await p.locator(".f-pay .f-x").click();

  // Paid (the bookings side unsets trial): every Stage open, and the PDF with his name on it.
  await set({ trial: false, until: Date.now() + 90 * 86_400_000 });
  const doc = await PDFDocument.create();
  doc.addPage([595, 842]);
  const bytes = await doc.save();
  await t.run(async (ctx) => {
    const file = await ctx.storage.store(new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" }));
    await ctx.db.insert("meta", { key: BOOK_CFG_KEY, value: { paper: file } });
  });
  await p.reload();
  await until(async () => (await p.locator(".f-node").count()) === 3, "the map again");
  await until(async () => !((await p.locator(".f-nodewrap").nth(2).textContent()) ?? "").includes("Rs 500"), "no lock left");
  await p.locator(".f-node").nth(0).click();
  await until(async () => (await p.locator(".f-pdf").count()) === 1, "the PDF button");
  await shot(p, "online04-paper-paid");
  // His own copy opens in a new tab (headless Chrome saves a PDF instead of showing it: its request is the proof).
  const asked = ctx.waitForEvent("request", { predicate: (r) => r.url().includes("/api/storage/"), timeout: 8000 });
  await p.locator(".f-pdf").click();
  await asked;
  expect(await t.run(async (ctx) => (await ctx.db.query("paperCopies").collect()).length)).toBe(1);

  // Time over (not paid in time, or closed by the class): the closed app, with why.
  await set({ until: Date.now() - 1000 });
  await p.reload();
  await contains(p.locator("body"), "பூட்டப்பட்டுள்ளது");
  await shot(p, "online05-closed");
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await ctx.close();
});
