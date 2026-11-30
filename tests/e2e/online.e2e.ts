// The O/L book's family on the family app before and after paying (29 Nov 2026, the founder's digital plan): the
// prediction paper first, its Level 1 and the first Sakarath unit open, the rest locked with a way to pay; paid = all
// open and the PDF with his name on it; the app closed when the time is over. Made-up questions, names and numbers only.

import { mkdir, readFile } from "node:fs/promises";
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

/** Holds one of the server's actions back in the page until `letAction(P)` (the prediction paper's copy being made). */
const holdAction = (P: Page, name: string) =>
  P.evaluate((call) => {
    type Act = (n: string, a: unknown) => Promise<unknown>;
    const w = window as unknown as { __ARISTORA_TEST_BACKEND__: { action: Act }; __goAct?: () => void; __realAct?: Act };
    const b = w.__ARISTORA_TEST_BACKEND__;
    w.__realAct ??= b.action.bind(b);
    const gate = new Promise<void>((r) => (w.__goAct = r));
    b.action = async (n, a) => {
      if (n !== call) return w.__realAct!(n, a);
      await gate;
      return w.__realAct!(n, a);
    };
  }, name);
/** Lets the held action through; the next ones go straight to the server again. */
const letAction = (P: Page) =>
  P.evaluate(() => {
    const w = window as unknown as { __ARISTORA_TEST_BACKEND__: { action: unknown }; __goAct?: () => void; __realAct?: unknown };
    w.__goAct?.();
    if (w.__realAct) w.__ARISTORA_TEST_BACKEND__.action = w.__realAct;
  });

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

test("A trial family: the prediction paper and the first unit open, the rest locked with Pay; paid = all open and the PDF downloaded with its bar (Android, a cut line, Dark, an iPhone); time over = the closed app", async () => {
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
  // Paid = every tab like a class student (30 Nov 2026, his ask), and still on the map they bought (no jump to Home).
  await until(async () => (await p.locator(".f-tabs").count()) === 1, "the bottom bar once paid");
  await until(async () => !((await p.locator(".f-nodewrap").nth(2).textContent()) ?? "").includes("Rs 500"), "no lock left");
  await p.locator(".f-node").nth(0).click();
  await until(async () => (await p.locator(".f-pdf").count()) === 1, "the PDF button");
  await shot(p, "online04-paper-paid");

  // 30 Nov 2026 (his voice note: "the download button not work properly ... show the progress bar ... green color
  // feedback"): the button itself is the bar. The server making his copy (held here): the bar creeps, with why.
  await holdAction(p, "paper:file");
  await p.locator(".f-pdf").click();
  await until(async () => (await p.locator(".f-pdf.pd-prep").count()) === 1, "the bar while his copy is made");
  await says(p.locator(".f-pdf"), "தயாராகிறது");
  await p.waitForTimeout(900);
  const crept = Number(((await p.locator(".f-pdf-n").textContent()) ?? "").replace("%", ""));
  expect(crept).toBeGreaterThan(0);
  expect(crept).toBeLessThan(19);
  await shot(p, "online04b-pdf-prep");
  // The file on its way (its bytes held back here): the bar counts them, and a reload never cuts it (aria-busy).
  let release: () => void = () => {};
  const held = new Promise<void>((r) => (release = r));
  await p.route("https://some-deployment.convex.cloud/api/storage/**", async (route) => {
    await held;
    await route.fallback();
  });
  await letAction(p);
  await until(async () => (await p.locator(".f-pdf.pd-load").count()) === 1, "the bar while the bytes come");
  expect(await p.locator('[aria-busy="true"]').count()).toBe(1);
  await says(p.locator(".f-pdf"), "பதிவிறக்கம்");
  await says(p.locator(".f-pdf"), "18%");
  await shot(p, "online04c-pdf-load");
  // Whole: saved into Downloads under its own name, his exact copy; green, and where it is.
  const saved = p.waitForEvent("download", { timeout: 8000 });
  release();
  const dl = await saved;
  await p.unroute("https://some-deployment.convex.cloud/api/storage/**");
  expect(dl.suggestedFilename()).toBe("ARISTORA OL Prediction Paper 2026 - Online S.pdf");
  const kept = await t.run(async (ctx) => {
    const rows = await ctx.db.query("paperCopies").collect();
    return rows.length === 1 ? await (await ctx.storage.get(rows[0].file))!.arrayBuffer() : null;
  });
  expect(kept).not.toBe(null);
  const copy = Buffer.from(kept!);
  expect((await readFile(await dl.path())).equals(copy)).toBe(true);
  await until(async () => (await p.locator(".f-pdf.pd-done").count()) === 1, "the green button");
  await says(p.locator(".f-pdf"), "முடிந்தது");
  await says(p.locator(".f-pdf-note"), "Downloads");
  expect(await p.locator('[aria-busy="true"]').count()).toBe(0);
  // The green is green (his ask), its check on the button.
  expect(await p.locator(".f-pdf-ok").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(31, 171, 92)");
  await shot(p, "online04d-pdf-done");
  await p.setViewportSize({ width: 320, height: 760 });
  await shot(p, "online04d-pdf-done-320");
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await p.setViewportSize({ width: 360, height: 760 });

  // A line cut on the way: rose, why, and Again; Again downloads it whole.
  await p.route("https://some-deployment.convex.cloud/api/storage/**", (route) => route.abort("connectionreset"), { times: 1 });
  await p.locator(".f-pdf").click();
  await until(async () => (await p.locator(".f-pdf.pd-fail").count()) === 1, "the bar that stopped");
  await says(p.locator(".f-pdf"), "மீண்டும்");
  await shot(p, "online04e-pdf-fail");
  const again = p.waitForEvent("download", { timeout: 8000 });
  await p.locator(".f-pdf").click();
  expect((await again).suggestedFilename()).toBe("ARISTORA OL Prediction Paper 2026 - Online S.pdf");
  await until(async () => (await p.locator(".f-pdf.pd-done").count()) === 1, "green again");
  // One copy on the server, made once.
  expect(await t.run(async (ctx) => (await ctx.db.query("paperCopies").collect()).length)).toBe(1);

  // The same in Dark (his Dark from Me): the bar and its green on a dark card.
  await p.evaluate(() => localStorage.setItem("aristora.family.theme", "dark"));
  await p.reload();
  await until(async () => (await p.locator(".f-node").count()) === 3, "the map in Dark");
  await p.locator(".f-node").nth(0).click();
  await until(async () => (await p.locator(".f-pdf").count()) === 1, "the PDF button in Dark");
  const darkSaved = p.waitForEvent("download", { timeout: 8000 });
  await p.locator(".f-pdf").click();
  await darkSaved;
  await until(async () => (await p.locator(".f-pdf.pd-done").count()) === 1, "green in Dark");
  await shot(p, "online04f-pdf-done-dark");
  await p.evaluate(() => localStorage.removeItem("aristora.family.theme"));

  // An iPhone: a web app there can't save a file by itself, so Save opens the phone's share sheet (Save to Files,
  // Books) with the file under its own name; green once it is saved.
  await ctx.addInitScript(() => {
    const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1";
    Object.defineProperty(Navigator.prototype, "userAgent", { get: () => ua, configurable: true });
    const w = window as unknown as { __shared?: { name: string; size: number; type: string }[] };
    Object.defineProperty(Navigator.prototype, "canShare", { value: (d: { files?: File[] }) => !!d.files?.length, configurable: true });
    Object.defineProperty(Navigator.prototype, "share", {
      value: async (d: { files: File[] }) => void (w.__shared = d.files.map((f) => ({ name: f.name, size: f.size, type: f.type }))),
      configurable: true,
    });
  });
  await p.reload();
  await until(async () => (await p.locator(".f-node").count()) === 3, "the map on the iPhone");
  await p.locator(".f-node").nth(0).click();
  await until(async () => (await p.locator(".f-pdf").count()) === 1, "the PDF button on the iPhone");
  await p.locator(".f-pdf").click();
  await until(async () => (await p.locator(".f-pdf.pd-ready").count()) === 1, "Save, waiting for his tap");
  await says(p.locator(".f-pdf"), "Save");
  await shot(p, "online04g-pdf-iphone-save");
  await p.locator(".f-pdf").click();
  await until(async () => (await p.locator(".f-pdf.pd-done").count()) === 1, "green once saved");
  expect(await p.evaluate(() => (window as unknown as { __shared?: unknown }).__shared)).toEqual([
    { name: "ARISTORA OL Prediction Paper 2026 - Online S.pdf", size: copy.length, type: "application/pdf" },
  ]);
  await says(p.locator(".f-pdf-note"), "Books");
  await shot(p, "online04h-pdf-iphone-saved");

  // Time over (not paid in time, or closed by the class): the closed app, with why.
  await set({ until: Date.now() - 1000 });
  await p.reload();
  await contains(p.locator("body"), "பூட்டப்பட்டுள்ளது");
  await shot(p, "online05-closed");
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await ctx.close();
});
