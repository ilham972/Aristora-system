/// <reference types="vite/client" />
// The class of two halls (31 Dec 2026), acted out on simulated phones: a made-up unit's sheets on the T page, the tick in
// Settings, the Print page after class (one tap a folder, the list, one PDF for the shop, the racks, the money), a ticked
// student on the old pages, and his practice sheets marked on Correction. Made-up sheets only (the repo is public).

import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterAll, beforeAll, expect, test } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { KNOWN_WORKBOOKS } from "../../convex/lib/book";
import { putHallBook } from "../hallBook";
import { addPerson, OWNER_TOKEN } from "../helpers";
import { pageOf, putSheets } from "../sheetsPlan";
import { makeBackend, playwright, serveDist } from "./harness";

type Page = import("playwright").Page;
type Browser = import("playwright").Browser;
type L = import("playwright").Locator;

const modules = import.meta.glob("../../convex/**/*.ts");
const SHOTS = process.env.SHOTS ?? resolve("test-results/shots");
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
/** Ten made-up skills, some with long names (a phone's hardest case). */
const SKILLS = [
  "முழு எண்களை இறங்கு வரிசையில் எழுதுதல்",
  "இடப்பெறுமானம்",
  "ஆயிரங்களில் மட்டந்தட்டல், பின்பு விடையை மதிப்பிடல்",
  "ஒற்றை, இரட்டை எண்கள்",
  "எண்கோட்டில் இரண்டு எண்களுக்கு நடுவில் உள்ள எண்ணைக் காணல்",
  "கூட்டல்",
  "கழித்தல்",
  "பெருக்கல்",
  "மீதியுடன் வகுத்தல்",
  "சொற்கணக்குகள்",
];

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

/** `pages`: the owner's bar (null = the one he has until he picks his own). */
async function newClass(pages: ("dash" | "class" | "correction" | "fees" | "books" | "print" | "us")[] | null = ["class", "correction", "fees", "books", "print", "us"]) {
  const backend = makeBackend(modules);
  await addPerson(backend.t, { name: "Owner", token: OWNER_TOKEN, role: "owner", ...(pages ? { pages } : {}) });
  await backend.t.mutation(api.setup.ensure, { token: OWNER_TOKEN });
  return backend;
}
type B = Awaited<ReturnType<typeof newClass>>;

async function phone(backend: B, role: string, token: string = OWNER_TOKEN): Promise<Page> {
  const ctx = await browser.newContext(PHONE);
  await backend.attach(ctx);
  await ctx.addInitScript(
    ([r, tk]) => {
      if (sessionStorage.getItem("aristora.test.started")) return;
      sessionStorage.setItem("aristora.test.started", "1");
      localStorage.setItem("aristora.role", r!);
      localStorage.setItem("aristora.token", tk!);
    },
    [role, token] as const,
  );
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problems.push(`[${role} ${m.type()}] ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`[${role} pageerror] ${e.message}`));
  await page.goto(site.url);
  return page;
}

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
const count = (l: L, n: number) => until(async () => (await l.count()) === n, `${n} of ${l}`);
const contains = (l: L, text: string) => until(async () => (await l.first().innerText()).includes(text), `"${text}" in ${l}`);
const textsAre = async (l: L, list: string[]) => {
  let seen: string[] = [];
  try {
    await until(async () => JSON.stringify((seen = (await l.allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()))) === JSON.stringify(list), `${list.join(", ")} in ${l}`);
  } catch (e) {
    throw new Error(`${(e as Error).message}; on screen: ${JSON.stringify(seen)}`);
  }
};
const shot = async (p: Page, name: string, full = false) => {
  await p.waitForTimeout(260);
  return p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: full });
};
/** Nothing runs off the side, on the page or in any box with buttons. */
const fits = (p: Page, box = "body") =>
  p.evaluate((b) => {
    const wide = document.documentElement.scrollWidth <= window.innerWidth;
    const inRow = (x: Element) => !!x.closest(".hrow, .prt-units");
    const out = [...document.querySelectorAll(`${b} button, ${b} input`)].filter((x) => {
      const r = x.getBoundingClientRect();
      return r.width > 0 && !inRow(x) && (r.right > window.innerWidth + 0.5 || r.left < -0.5);
    });
    return wide && out.length === 0 ? "" : `wide: ${wide}, out: ${out.map((x) => x.getAttribute("aria-label") ?? x.textContent).join(" | ")}`;
  }, box);
const toast = (p: Page, text: string | RegExp) => p.locator(".toast", { hasText: text });

/** Grade 7 students of the class's own, in class today and home again. */
async function kids(backend: B, names: string[], o: { grade?: number; here?: boolean; sheet?: boolean } = {}): Promise<Id<"students">[]> {
  const out: Id<"students">[] = [];
  for (const name of names) {
    const id = await backend.t.mutation(api.students.add, { token: OWNER_TOKEN, name, grade: o.grade ?? 7, term: 1 });
    await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id, present: true });
    if (!o.here) await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id, present: false });
    out.push(id);
  }
  if (o.sheet) await backend.t.mutation(api.sheets.setClass, { token: OWNER_TOKEN, studentIds: out, on: true });
  return out;
}

test("Sheets on the T page: Teach | Sheets | Question book; every sheet to preview and to share, the teachers' papers, a version on its way in; 390/360/320 px", async () => {
  problems.length = 0;
  const backend = await newClass();
  const u05 = await putSheets(backend.t, "G7-U05", [2, 1, 3, 1, 2, 1, 1, 1, 1, 1], 1, SKILLS);
  const C = await phone(backend, "hall");
  await C.getByRole("button", { name: "Settings" }).click();
  await C.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Books" }).click();
  await C.locator(".grade-row").getByRole("button", { name: /^Grade 7\b/ }).click();
  await C.locator(".unit-list li", { hasText: "U05" }).getByRole("button", { name: /^U05: skills/ }).click();
  const P = C.locator(".sb");
  await visible(P);
  const tab = (name: RegExp) => P.getByRole("tab", { name });
  await visible(tab(/^Teach/));
  await tab(/^Sheets/).click();
  await contains(P.locator(".ush-v"), "Version 1");
  await count(P.locator(".ush-sk"), 10);
  await textsAre(P.locator(".ush-sk > p > b"), SKILLS.map((_, i) => String(i + 1)));
  await textsAre(P.locator(".ush .fbf-t b"), ["Skill check", "Unit test", "Evaluation card", "Key for Hall 2", "Key for Room 2"]);
  for (const w of [390, 360, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C, ".sb")).toBe("");
    // The three views' names whole, on one line.
    expect(await P.locator(".sb-sides button").evaluateAll((bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height < 40))).toBe(true);
    await shot(C, `sh01-t-page-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
  await P.locator(".ush-off").scrollIntoViewIfNeeded();
  await shot(C, "sh02-t-page-end");

  // Preview: the sheet itself, its four pages.
  await P.getByRole("button", { name: "Preview 7·05·3 T1 · theory sheet" }).click();
  const V = C.locator(".bpv.pdv");
  await contains(V, "Page 1 of 4");
  await until(async () => (await V.locator("canvas.pdv-c").count()) >= 1, "a page drawn");
  await contains(V, "7·05·3 T1");
  await shot(C, "sh03-preview");
  const save = C.waitForEvent("download");
  await V.getByRole("button", { name: "Save this PDF on the phone" }).click();
  expect((await save).suggestedFilename()).toBe("G7_U05_3_T1.pdf");
  await V.getByRole("button", { name: "Close the preview" }).click();
  await count(C.locator(".bpv"), 0);

  // Share: the shop's sheet, copies and price as for a book; the right file.
  await P.getByRole("button", { name: "Send 7·05·4 P1 · practice sheet to the printing shop" }).click();
  const S = C.locator(".prs-sheet");
  await contains(S, "7·05·4 P1 · practice sheet");
  await contains(S.locator(".prs-state"), "✓ PDF ready · 2 pages");
  await S.getByRole("button", { name: "One copy more" }).click();
  await contains(S.locator(".prs-msg"), "Please print 2 copies — A4, both sides.");
  await contains(S.locator(".prs-msg"), "2 pages → 1 paper × Rs. 7 × 2 copies = Rs. 14");
  await shot(C, "sh04-share");
  const sent = C.waitForEvent("download");
  await S.getByRole("button", { name: /^Send/ }).click();
  const got = await sent;
  expect(got.suggestedFilename()).toBe("G7_U05_4_P1.pdf");
  const doc = await PDFDocument.load(await readFile(await got.path()));
  expect(doc.getPages().map((p) => pageOf(p.getSize()))).toEqual(["P4 p1", "P4 p2"]);
  await S.getByRole("button", { name: "Close" }).click();

  // A new version half in: the old one stays, and the page says what is missing.
  await backend.t.run(async (ctx) => {
    const row = (await ctx.db.query("sheetUnits").withIndex("by_unit", (q) => q.eq("unitId", u05)).first())!;
    await ctx.db.patch(row._id, { next: { v: 2, set: 2, skills: row.skills, by: "Test", at: Date.now() } });
    const one = (await ctx.db.query("sheetFiles").withIndex("by_unit", (q) => q.eq("unitId", u05)).first())!;
    const { _id, _creationTime, ...f } = one;
    await ctx.db.insert("sheetFiles", { ...f, set: 2, v: 2, k: "T", s: 1 });
  });
  await backend.push();
  await contains(P.locator(".ush-next"), "Version 2 is coming in: 1 of 25 files. Not here yet: 7·05·1 P2, 7·05·2 T2, 7·05·2 P2, 7·05·3 T2 and 20 more. Until it is whole, version 1 stays.");
  await contains(P.locator(".ush-v"), "Version 1");
  await C.setViewportSize({ width: 320, height: 640 });
  await P.locator(".ush-next").scrollIntoViewIfNeeded();
  expect(await fits(C, ".sb")).toBe("");
  await shot(C, "sh05-coming-320");
  await C.setViewportSize({ width: 390, height: 844 });

  // A unit without sheets says where they come from.
  await P.getByRole("button", { name: "Back to Books" }).click();

  // A teacher with Books: the sheets, never "Take the sheets off".
  await addPerson(backend.t, { name: "Bina", token: "bina-sheets-token-0123456789abcdefghijklmnop", tabs: ["correction"], can: ["books"] });
  const T = await phone(backend, "focus", "bina-sheets-token-0123456789abcdefghijklmnop");
  await T.getByRole("button", { name: "Settings" }).click();
  await T.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Books" }).click();
  await T.locator(".grade-row").getByRole("button", { name: /^Grade 7\b/ }).click();
  await T.locator(".unit-list li", { hasText: "U05" }).getByRole("button", { name: /^U05: skills/ }).click();
  await T.getByRole("tab", { name: /^Sheets/ }).click();
  await count(T.locator(".ush-sk"), 10);
  expect(await T.locator(".ush-off").count()).toBe(0);
  // The owner takes them off: the page says so, everywhere.
  await C.locator(".unit-list li", { hasText: "U05" }).getByRole("button", { name: /^U05: skills/ }).click();
  await tab(/^Sheets/).click();
  C.once("dialog", (d) => void d.accept());
  await P.locator(".ush-off").click();
  await contains(P, "No sheets for this unit yet");
  await contains(P, "make the sheets for G7-U05");
  await contains(T.locator(".sb"), "No sheets for this unit yet");
  await shot(C, "sh06-none");
  expect(problems).toEqual([]);
});

const NAMES = ["Asha", "Bala", "Deepa", "Fathima", "Hana", "Ilham K", "Kumar", "Mala", "Nila", "Priya", "Raj", "Sana", "Tharun", "Vimal", "Zara"];

test("Print: the class ticked in Settings; one tap a folder; what 15 new students need; one PDF with every copy in the racks' order; at the shop, printed, taken back; the next class asks only for what is missing", async () => {
  problems.length = 0;
  const backend = await newClass();
  await backend.t.mutation(api.money.setup, { token: OWNER_TOKEN, fee: 350, paper: 7, start: "today" });
  await putSheets(backend.t, "G7-U05", [2, 1, 3, 1, 2, 1, 1, 1, 1, 1], 1, SKILLS);
  const C = await phone(backend, "print");
  // Nobody ticked yet: the page says where.
  await contains(C.locator(".mnx-empty"), "Settings → Students → a grade → Class of two halls");
  await shot(C, "pr00-nobody");

  // Settings → Students → 7 → Class of two halls: All, then one unticked.
  const ids = await kids(backend, [...NAMES, "Not ticked"]);
  await kids(backend, ["Grade eight"], { grade: 8 });
  await backend.push();
  await C.getByRole("button", { name: "Settings" }).click();
  await C.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Students" }).click();
  await C.locator(".grade-row").getByRole("button", { name: /^Grade 7\b/ }).click();
  const line = C.locator(".shc-line");
  await contains(line, "Nobody here learns from the sheets yet");
  await line.click();
  const K = C.locator(".olm-sheet");
  await contains(K, "0 of 16 ticked");
  await K.getByRole("button", { name: "All" }).click();
  await contains(K, "16 of 16 ticked");
  await K.locator(".olm-kid", { hasText: "Not ticked" }).locator("input").click();
  await contains(K, "15 of 16 ticked");
  await C.setViewportSize({ width: 320, height: 640 });
  expect(await fits(C, ".olm-sheet")).toBe("");
  await shot(C, "pr01-ticks-320");
  await C.setViewportSize({ width: 390, height: 844 });
  await K.getByRole("button", { name: "Close" }).click();
  await contains(line, "15 of 16 learn from the sheets");
  await contains(C.locator(".settings-body .plain-list li", { hasText: "Kumar" }), "Class of two halls");
  await shot(C, "pr02-students");
  await C.getByRole("button", { name: "Print", exact: true }).click();

  // Before the first class: they were in class today, but the old one: nobody has a folder, no folder is asked for. The
  // first list is ready, from the skill check on.
  const seg = (name: RegExp) => C.locator(".prt-page .mn-seg").getByRole("button", { name });
  const names = C.locator(".mnx-names").first().locator(".mnx-p > span");
  await textsAre(names, NAMES);
  await contains(C.locator(".prt-day"), "No class with sheets yet");
  await contains(C.locator(".prt-h"), "The students");
  expect((await seg(/^Folders/).innerText()).trim()).toBe("Folders");
  await contains(seg(/^To print/), "135");
  const pad = C.locator(".prt-pad");
  await contains(pad.locator(".mnx-who"), "The first list is ready");
  await shot(C, "pr02-first-list");
  await pad.getByRole("button", { name: "To print ›" }).click();
  await contains(C.locator(".prt-sendpad .mnx-who"), "135 copies");
  await count(C.locator(".boss-say.t-amber"), 0);
  await seg(/^Folders/).click();
  // A name tapped all the same (his first class ran on paper before the app): his unit opens.
  await C.locator('.mnx-p[data-name="Asha"]').click();
  await contains(pad.locator(".mnx-who"), "Asha");
  await contains(pad.locator(".mnx-who"), "new: he starts with the skill check");
  for (const [w, h] of [[390, 844], [375, 667], [360, 740], [320, 568]] as const) {
    await C.setViewportSize({ width: w, height: h });
    expect(await fits(C)).toBe("");
    // The pad is whole on the screen, above the tabs; at least two rows of names stay to be tapped.
    const g = await C.evaluate(() => {
      const r = (q: string) => document.querySelector(q)!.getBoundingClientRect();
      return { room: r(".prt-pad").top - r(".mnx-stick").bottom, end: r(".tabs").top - r(".prt-ends").bottom, tap: Math.min(...[...document.querySelectorAll(".prt-c")].map((x) => x.getBoundingClientRect().width)) };
    });
    expect(g.end).toBeGreaterThanOrEqual(0);
    expect(g.room).toBeGreaterThan(84);
    expect(g.tap).toBeGreaterThan(24);
    await shot(C, `pr03-folders-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });

  // To print: 13 papers a new student, Rs 1,365.
  await seg(/^To print/).click();
  await contains(C.locator(".prt-sendpad .mnx-who"), "135 copies");
  await contains(C.locator(".prt-sendpad .mnx-who"), "195 papers · A4, both sides");
  const sheets = C.locator(".prt-line .prt-what > b");
  await textsAre(sheets, ["7·05·1 T1", "7·05·2 T1", "7·05·3 T1", "7·05·4 T1", "7·05 C1", "7·05·1 P1", "7·05·2 P1", "7·05·3 P1", "7·05·4 P1"]);
  const lineOf = (name: string) => C.locator(`.prt-line[data-sheet="${name}"]`);
  await contains(lineOf("7·05·3 T1"), "15 need it · 0 in the rack");
  await contains(lineOf("7·05·3 T1"), "30 papers · Rs 210");
  // − and +, and who needs it.
  await lineOf("7·05·4 P1").getByRole("button", { name: "7·05·4 P1: one copy less" }).click();
  await lineOf("7·05 C1").getByRole("button", { name: "7·05 C1: one copy more" }).click();
  await lineOf("7·05 C1").getByRole("button", { name: "7·05 C1: one copy more" }).click();
  await contains(C.locator(".prt-sendpad .mnx-who"), "136 copies");
  await contains(C.locator(".prt-share"), "Share · Rs 1,372");
  await lineOf("7·05·3 T1").locator(".prt-what").click();
  await contains(lineOf("7·05·3 T1").locator(".prt-who"), `${SKILLS[2]}: Asha, Bala`);
  for (const w of [390, 360, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C)).toBe("");
    await shot(C, `pr04-list-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });

  // Share: the server makes one PDF; its message says print it once.
  await C.locator(".prt-share").click();
  const S = C.locator(".prs-sheet");
  await contains(S, "The sheets for the next class · 136 copies, 196 papers");
  await contains(S.locator(".prs-state"), "✓ PDF ready · 392 pages");
  await contains(S.locator(".prs-msg"), "Please print this file once — A4, both sides. Every copy is inside: keep the order.");
  await contains(S.locator(".prs-msg"), "392 pages → 196 papers × Rs. 7 = Rs. 1,372");
  expect(await S.locator(".prs-copies").count()).toBe(0);
  await shot(C, "pr05-share");
  const dl = C.waitForEvent("download");
  await S.getByRole("button", { name: /^Send/ }).click();
  const got = await dl;
  expect(got.suggestedFilename()).toMatch(/^ARISTORA_Sheets_\d{4}-\d\d-\d\d\.pdf$/);
  const doc = await PDFDocument.load(await readFile(await got.path()));
  const copies: [string, number][] = [["T1", 15], ["T2", 15], ["T3", 15], ["T4", 15], ["C", 17], ["P1", 15], ["P2", 15], ["P3", 15], ["P4", 14]];
  expect(doc.getPages().map((p) => pageOf(p.getSize()))).toEqual(copies.flatMap(([x, n]) => Array.from({ length: n }, () => (x[0] === "T" ? [1, 2, 3, 4] : [1, 2]).map((i) => `${x} p${i}`)).flat()));

  // At the shop: nothing is asked twice; Not printed asks twice, and brings the list back.
  const shop = C.locator(".prt-shop");
  await contains(shop, "136 copies, 196 papers = Rs 1,372 · Owner");
  await contains(C.locator(".prt-sendpad .mnx-who"), "1 copy"); // the P he took off is still needed
  await textsAre(sheets, ["7·05·4 P1"]);
  await contains(lineOf("7·05·4 P1"), "15 need it · 0 in the rack · 14 at the shop");
  await shot(C, "pr06-at-the-shop");
  await shop.getByRole("button", { name: "Not printed" }).click();
  await C.waitForTimeout(500);
  await shop.getByRole("button", { name: "Sure? Tap again" }).click();
  await count(shop, 0);
  await contains(C.locator(".prt-sendpad .mnx-who"), "135 copies");
  // Again, sent; Send again gives the same file; then Printed: the racks and the money; Undo puts it back at the shop.
  await C.locator(".prt-share").click();
  await contains(S.locator(".prs-state"), "✓ PDF ready · 390 pages");
  const dl2 = C.waitForEvent("download");
  await S.getByRole("button", { name: /^Send/ }).click();
  await dl2;
  await contains(shop, "135 copies, 195 papers = Rs 1,365");
  await shop.getByRole("button", { name: "Send again" }).click();
  await contains(S.locator(".prs-state"), "✓ PDF ready · 390 pages");
  await S.getByRole("button", { name: "Close" }).click();
  await shop.getByRole("button", { name: /^Printed/ }).click();
  await count(shop, 0);
  await visible(toast(C, "135 copies, 195 papers in the racks, Rs 1,365 in the books."));
  await contains(C.locator(".boss-say.t-green"), "Nothing to print: the racks have enough for the next class.");
  await contains(C.locator(".prt-last"), "Today 135 copies, 195 papers = Rs 1,365");
  await toast(C, "in the racks").getByRole("button", { name: "Undo" }).click();
  await contains(shop, "135 copies");
  await shop.getByRole("button", { name: /^Printed/ }).click();
  await count(shop, 0);
  await shot(C, "pr07-printed");

  // Its copies are here: ready for the class, nothing to send.
  await seg(/^Folders/).click();
  await contains(pad.locator(".mnx-who"), "Ready for the first class");
  await count(pad.locator(".prt-go"), 0);
  await seg(/^To print/).click();
  // The class: after it, one tap a folder. The next name comes by itself; the racks go down.
  for (const present of [true, false]) for (const id of ids) await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id, present });
  await backend.push();
  await contains(C.locator(".boss-say.t-amber"), "15 folders of today's class are not tapped yet.");
  await contains(seg(/^Folders/), "15");
  await C.locator(".prt-say").getByRole("button", { name: "Folders" }).click();
  await contains(C.locator(".prt-day"), "0 of 15 folders tapped");
  const square = (name: RegExp) => pad.getByRole("button", { name });
  await contains(pad.locator(".mnx-who"), "Asha");
  await square(/^Theory sheet, skill 3,/).click();
  await visible(toast(C, "Asha: next 7·05·3 T1."));
  await contains(pad.locator(".mnx-who"), "Bala");
  await contains(C.locator('.mnx-p[data-name="Asha"]'), "3 T");
  // A double tap never lands on the next student.
  await C.waitForTimeout(400);
  await square(/^Theory sheet, skill 2,/).dblclick({ delay: 20 });
  await contains(pad.locator(".mnx-who"), "Deepa");
  await contains(C.locator('.mnx-p[data-name="Bala"]'), "2 T");
  await contains(C.locator(".prt-day"), "2 of 15 folders tapped");
  // A wrong tap: Undo, he is picked again.
  await C.waitForTimeout(400);
  await square(/^Practice sheet, skill 8,/).click();
  await toast(C, "Deepa: next 7·05·8 P1.").getByRole("button", { name: "Undo" }).click();
  await contains(pad.locator(".mnx-who"), "Deepa");
  await contains(pad.locator(".mnx-who"), "new: he starts with the skill check");
  await C.waitForTimeout(400);
  for (const [i, name] of NAMES.slice(2).entries()) {
    await contains(pad.locator(".mnx-who"), name);
    await C.waitForTimeout(380);
    await (i < 5 ? square(/^Theory sheet, skill 3,/) : square(/^Theory sheet, skill 2,/)).click();
    await contains(C.locator(`.mnx-p[data-name="${name}"]`), i < 5 ? "3 T" : "2 T");
  }
  await contains(pad.locator(".mnx-who"), "All folders are done");
  await contains(C.locator(".prt-day"), "every folder is tapped");
  await shot(C, "pr08-all-done");
  // A folder looked at again: his next sheet dark, what he had pale.
  await C.locator('.mnx-p[data-name="Fathima"]').click();
  await contains(pad.locator(".mnx-who"), "next: 7·05·3 T1");
  await count(pad.locator(".prt-c.on"), 1);
  await count(pad.locator(".prt-c.past"), 5);
  await shot(C, "pr09-one-again");
  await C.locator('.mnx-p[data-name="Fathima"]').click();

  // The next list, by hand: 6 at T3, 9 at T2, each 6 + 2 sheets; the racks lack only skill 5 and 6. Nobody has unit 6 yet.
  await C.locator(".prt-page .mn-seg").getByRole("button", { name: /^To print/ }).click();
  await contains(C.locator(".prt-end"), "Grade 7: Unit 6 (");
  await contains(C.locator(".prt-end"), "15 students get there: all in 3 classes.");
  await textsAre(sheets, ["7·05·5 T1", "7·05·6 T1", "7·05·5 P1", "7·05·6 P1"]);
  await textsAre(C.locator(".prt-line .prt-n > b"), ["15", "6", "15", "6"]);
  await C.locator(".prt-all").click();
  await contains(lineOf("7·05·3 T1"), "15 need it · 15 in the rack");
  await contains(lineOf("7·05·2 P1"), "9 need it · 9 in the rack");
  await shot(C, "pr10-next-list");

  // The money: the shop's bill is in the books as sheets, not as books sold.
  await C.getByRole("button", { name: "Fees" }).click();
  await C.locator(".mn-seg, .segc").getByRole("button", { name: "Business" }).first().click();
  await contains(C.locator(".mn-sheets"), "Sheets of the class of two halls (the Print page): 195 papers = Rs 1,365, beside the books.");
  await contains(C.locator(".boss-card", { hasText: "books' profit" }), "0 copies");
  expect(await C.locator(".boss-card", { hasText: "books' profit" }).locator(".boss-tiles").innerText()).not.toContain("1,365");
  await shot(C, "pr11-business", true);
  // The Books page never lists it.
  await C.getByRole("button", { name: "Books", exact: true }).click();
  await visible(C.locator(".mn-seg"));
  expect(await C.locator("main").innerText()).not.toContain("1,365");
  expect(problems).toEqual([]);
});

test("Print, weeks later: last time's sheet ringed, two grades and two units, who was not there, where the sheets end; the racks counted slot by slot; an old version thrown away; a person with this page alone", async () => {
  problems.length = 0;
  const backend = await newClass();
  await backend.t.mutation(api.money.setup, { token: OWNER_TOKEN, fee: 350, paper: 7, start: "today" });
  const u05 = await putSheets(backend.t, "G7-U05", [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 1, SKILLS);
  const u06 = await putSheets(backend.t, "G7-U06", [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 1, [...SKILLS, "பதினொன்றாம் திறன்", "பன்னிரண்டாம் திறன்"]);
  const u1 = await putSheets(backend.t, "G8-U01", [1, 1, 1], 1);
  const [hana, kumar] = await kids(backend, ["Hana", "Kumar"], { sheet: true });
  const [mala] = await kids(backend, ["Mala"], { grade: 8, sheet: true });
  await kids(backend, ["Tara"], { grade: 9, sheet: true });
  const DAY = 86_400_000;
  const day = (ago: number) => new Date(Date.now() - ago * DAY + 330 * 60_000).toISOString().slice(0, 10);
  // Two classes ago and last week, straight into the register: Hana 4 sheets a class, Kumar at the unit's end, Mala finished
  // hers, Ravi away for three weeks.
  const ravi = await backend.t.run(async (ctx) => {
    const visit = (studentId: Id<"students">, ago: number) => ctx.db.insert("attendance", { studentId, day: day(ago), inAt: Date.now() - ago * DAY, outAt: Date.now() - ago * DAY + 7_200_000 });
    const step = (sid: Id<"students">, ago: number, u: Id<"units">, k: "T" | "P" | "N", s: number, n?: number) =>
      ctx.db.insert("sheetSteps", { sid, day: day(ago), u, k, s, at: Date.now() - ago * DAY, ...(n === undefined ? {} : { n, c: 1 }), used: [], had: [u] });
    for (const id of [hana, kumar, mala]) for (const ago of [14, 7]) await visit(id, ago);
    await step(hana, 14, u05, "T", 1);
    await step(hana, 7, u05, "T", 3, 4);
    await step(kumar, 14, u05, "T", 7);
    await step(kumar, 7, u05, "P", 9, 5);
    await step(mala, 14, u1, "T", 2);
    await step(mala, 7, u1, "N", 0, 3);
    const old = await ctx.db.insert("students", { name: "Ravi", archived: false, present: false, grade: 7, term: 1, stage: "master", idleMs: 0, sheet: true });
    await visit(old, 21);
    await step(old, 21, u05, "T", 4);
    // A file sent the day before last week's class; nobody ever tapped Printed.
    await ctx.db.insert("sheetPrints", {
      state: "sent",
      items: [{ u: u05, k: "T", s: 3, v: 1, n: 2 }, { u: u05, k: "P", s: 4, v: 1, n: 3 }],
      copies: 5, papers: 7, pages: 14, rs: 49, at: Date.now() - 8 * DAY, by: "Kavi", sentAt: Date.now() - 8 * DAY,
    });
    return old;
  });
  expect(ravi).toBeTruthy();
  // A person whose app is this page alone (Settings → Roles: Print brings Money).
  await addPerson(backend.t, { name: "Kavi", token: "kavi-sheets-token-0123456789abcdefghijklmnop", tabs: [], can: ["money"], pages: ["print", "us"] });
  const C = await phone(backend, "print", "kavi-sheets-token-0123456789abcdefghijklmnop");
  await textsAre(C.locator(".tabs .tab > span:not(.tab-badge)"), ["Print", "Us"]);
  const names = (i: number) => C.locator(".mnx-names").nth(i).locator(".mnx-p");
  const pad = C.locator(".prt-pad");
  await textsAre(names(0), ["Hana 7", "Kumar 7", "Mala 8", "Tara 9 no sheets"]);
  await textsAre(names(1), ["Ravi 7 4 T"]);
  // Hana: last time her next was skill 3's theory: ringed; what she had is pale.
  await contains(pad.locator(".mnx-who"), "Hana");
  await contains(pad.locator(".mnx-who"), "next: 7·05·3 T1");
  await textsAre(pad.locator(".prt-c.was"), ["3"]);
  await count(pad.locator(".prt-c.past"), 5);
  expect(await pad.getByRole("button", { name: /^Theory sheet, skill 3,.*his next sheet last time/ }).count()).toBe(1);
  await shot(C, "pr20-ringed");
  await pad.getByRole("button", { name: /^Practice sheet, skill 5,/ }).click();
  // Kumar goes over into the next unit: its pill, its twelve skills in two lines of six; every square is on the screen.
  await contains(pad.locator(".mnx-who"), "Kumar");
  await C.waitForTimeout(400);
  await pad.locator(".prt-u", { hasText: "06" }).click();
  await count(pad.locator(".prt-road .prt-c"), 24);
  for (const [w, h] of [[390, 844], [320, 640]] as const) {
    await C.setViewportSize({ width: w, height: h });
    expect(await fits(C)).toBe("");
    await shot(C, `pr21-twelve-skills-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
  await pad.getByRole("button", { name: /^Practice sheet, skill 1,/ }).click();
  await visible(toast(C, "Kumar: next 7·06·1 P1."));
  // Mala finished Grade 8's only unit: tapped again as finished. Tara's grade has no sheets: nothing to tap, nobody waits for
  // her folder.
  await contains(pad.locator(".mnx-who"), "Mala");
  await contains(pad.locator(".mnx-who"), "8·01 is finished: the next unit");
  await C.waitForTimeout(400);
  await pad.getByRole("button", { name: "The unit is finished (his next sheet last time)" }).click();
  await contains(pad.locator(".mnx-who"), "All folders are done");
  await contains(C.locator(".prt-day"), "every folder is tapped");
  await C.locator('.mnx-p[data-name="Tara"]').click();
  await contains(pad.locator(".prt-nounit"), "Grade 9 has no unit with sheets in the app yet.");
  expect(await pad.locator(".prt-c:not(:disabled)").count()).toBe(0);
  await shot(C, "pr22-no-unit");

  // To print: where the sheets end, in red, the soonest first.
  const seg = (name: RegExp) => C.locator(".prt-page .mn-seg").getByRole("button", { name });
  await seg(/^To print/).click();
  await count(C.locator(".prt-end"), 2);
  await contains(C.locator(".prt-end").nth(0), "Grade 8: Unit 2 (");
  await contains(C.locator(".prt-end").nth(0), "1 student gets there: Mala now.");
  await contains(C.locator(".prt-end").nth(1), "Grade 9: Unit 1 (");
  await contains(C.locator(".prt-end").nth(1), "1 student gets there: Tara now.");
  await contains(C.locator(".prt-page"), "Not counted, away for 2 weeks or more: Ravi.");
  // Hana got 7·05·3 T1 and 7·05·4 P1 in this class, and only the file at the shop had them: Printed was forgotten, in red.
  const shop = C.locator(".prt-shop");
  await contains(shop, "Students have 2 of these copies already. Tap Printed: the racks and the bill come right.");
  expect(await shop.getAttribute("class")).toContain("late");
  // By hand: Hana 4 then 5 sheets (average of 2 classes 4.5 → 5) + 2 from P5; Kumar 5 then 4 (P9 T10 P10 | T1) → 5 + 2 from 7·06·1 P1.
  await textsAre(C.locator(".prt-line .prt-what > b"), ["7·05·6 T1", "7·05·7 T1", "7·05·8 T1", "7·06·2 T1", "7·06·3 T1", "7·06·4 T1", "7·05·5 P1", "7·05·6 P1", "7·05·7 P1", "7·05·8 P1", "7·06·1 P1", "7·06·2 P1", "7·06·3 P1", "7·06·4 P1"]);
  await shot(C, "pr23-ends", true);
  // Printed without sharing: asked once more, then in the racks.
  await C.locator(".prt-done").click();
  await C.waitForTimeout(500);
  await C.locator(".prt-done", { hasText: "Sure? Tap again" }).click();
  await contains(C.locator(".boss-say.t-green"), "Nothing to print");

  // Racks: the forgotten file is asked for before the count: only what is really left of it goes into the slots.
  await seg(/^Racks/).click();
  const card = C.locator(".prt-rackcard", { hasText: "05 ·" });
  const slot = (name: string) => C.getByLabel(`${name}: copies in the rack`);
  await contains(C.locator(".prt-racks > .boss-say").first(), "5 copies, 7 papers went to the shop");
  await C.setViewportSize({ width: 360, height: 740 });
  expect(await fits(C)).toBe("");
  await shot(C, "pr24-forgotten-360");
  await C.setViewportSize({ width: 390, height: 844 });
  await C.locator(".prt-racks").getByRole("button", { name: "Printed ✓" }).click();
  await visible(toast(C, "5 copies, 7 papers in the racks, Rs 49 in the books."));
  await until(async () => (await slot("7·05·4 P1").inputValue()) === "2" && (await slot("7·05·3 T1").inputValue()) === "1", "what is left of the file");
  await count(C.locator(".prt-racks > .boss-say"), 1);
  // One number a slot, saved as it is typed; Next goes to the next slot; the rest is right with one tap.
  await until(async () => (await slot("7·05·6 T1").inputValue()) === "1", "a copy in the slot");
  await slot("7·05·6 T1").click();
  await C.keyboard.type("4");
  await C.keyboard.press("Enter");
  expect(await C.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("7·05·7 T1: copies in the rack");
  await C.keyboard.type("12");
  const have = (u: Id<"units">, k: string, s: number) => backend.t.run(async (ctx) => (await ctx.db.query("sheetRack").collect()).filter((r) => r.u === u && r.k === k && r.s === s).map((r) => [r.v, r.have, r.cBy ?? null]));
  await until(async () => JSON.stringify(await have(u05, "T", 7)) === '[[1,12,"Kavi"]]', "typed and saved with no button");
  expect(await have(u05, "T", 6)).toEqual([[1, 4, "Kavi"]]);
  await count(card.locator(".prt-slot.ok"), 2);
  await card.getByRole("button", { name: "The rest is right" }).click();
  await contains(card.locator(".prt-rh").first(), "Counted today ✓");
  await count(card.locator(".prt-slot.ok"), 10);
  await contains(C.locator(".prt-racks > .boss-say"), "Counted today by Kavi.");
  for (const w of [390, 360, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C)).toBe("");
    await shot(C, `pr24-racks-${w}`, w === 390);
  }
  await C.setViewportSize({ width: 390, height: 844 });

  // A new version of Unit 6: its racks start at none, and the old copies are said, until they are thrown away.
  await putSheets(backend.t, "G7-U06", [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 2, SKILLS);
  await backend.push();
  const old = C.locator(".boss-say.t-red");
  await contains(old, "7·06: 7 old copies (version 1). Version 2 is in use: throw these away.");
  await until(async () => (await slot("7·06·2 T2").inputValue()) === "0", "the new version starts at none");
  await shot(C, "pr25-old-version");
  await old.getByRole("button", { name: "Thrown away" }).click();
  await C.waitForTimeout(500);
  await old.getByRole("button", { name: "Sure? Tap again" }).click();
  await count(old, 0);
  expect((await have(u06, "T", 2)).map((x) => x[1])).toEqual([0]);
  await seg(/^To print/).click();
  await contains(C.locator(".prt-line"), "7·06·2 T2");
  // This page alone: Settings has no list of students, and nothing else opens.
  await C.getByRole("button", { name: "Settings" }).click();
  await visible(C.locator(".settings-body, main"));
  expect(await C.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Students" }).count()).toBe(0);
  expect(problems).toEqual([]);
});

test("A ticked student on the old pages: out of work and red before the tick; after it never red, never waiting, no question book said; signing out and in stay; unticked, he is back", async () => {
  problems.length = 0;
  const backend = await newClass(["dash", "class", "correction", "fees", "print", "us"]);
  const u08 = await backend.t.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G7-U08")).first())!._id);
  // Both on the G7 U08 workbook with every level handed in: nothing to do until it is corrected.
  const ids: Id<"students">[] = [];
  for (const name of ["Kumar", "Mala"]) {
    const id = await backend.t.mutation(api.students.add, { token: OWNER_TOKEN, name, grade: 7, term: 1, stage: "master", unitId: u08 });
    await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id, present: true });
    for (const l of KNOWN_WORKBOOKS[0].data.levels) await backend.t.mutation(api.workbook.levelDone, { token: OWNER_TOKEN, studentId: id, level: l.n });
    ids.push(id);
  }
  // Here for seven minutes with no work, two hours in class.
  await backend.t.run(async (ctx) => {
    for (const id of ids) await ctx.db.patch(id, { idleSince: Date.now() - 7 * 60_000, lastInAt: Date.now() - 120 * 60_000 });
  });
  const C = await phone(backend, "hall");
  const hall = (name: string) => C.locator(".mg2-p", { hasText: name });
  await visible(C.locator(".mg2-p.h-red", { hasText: "Kumar" }));
  await visible(C.locator(".mg2-p.h-red", { hasText: "Mala" }));
  await contains(C.locator('.tab[aria-label^="Correction"] .tab-badge'), "16");
  await shot(C, "tk01-before");

  await backend.t.mutation(api.sheets.setClass, { token: OWNER_TOKEN, studentIds: [ids[0]], on: true });
  await backend.push();
  // The Class tab: he is there, plain; the other one is still red.
  await until(async () => !((await hall("Kumar").getAttribute("class")) ?? "").includes("h-red"), "Kumar is not red");
  await visible(C.locator(".mg2-p.h-red", { hasText: "Mala" }));
  expect(await hall("Kumar").getAttribute("aria-label")).toBe("Kumar: In the class of two halls");
  expect(await hall("Kumar").getAttribute("class")).not.toContain(" nt"); // not "no teacher yet" after two hours
  await contains(C.locator('.tab[aria-label^="Correction"] .tab-badge'), "8");
  await shot(C, "tk02-class-tab");
  // Correction: his name is plain. Grade 7 has a workbook with its old levels and no question book: his paper says so, and
  // offers no other book. She can sign him out and in there.
  await C.getByRole("button", { name: /^Correction/ }).last().click();
  const pill = (name: string) => C.locator(".fc-names .fc-nm", { hasText: name });
  await visible(pill("Mala"));
  expect(await pill("Mala").getAttribute("class")).toMatch(/red/);
  expect(await pill("Kumar").getAttribute("class")).not.toMatch(/red|amber|nb/);
  await pill("Kumar").click();
  await contains(C.locator(".fc-paper"), "No question book for Grade 7 yet");
  await contains(C.locator(".fc-paper"), "His practice sheets are its levels. The owner makes it: Settings → Books\u00a0→\u00a0T.");
  expect(await C.getByRole("button", { name: "Choose his stage and unit" }).count()).toBe(0);
  await count(C.locator(".fc-bk, .fc-lb, .fc-tries.has"), 0);
  for (const w of [390, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C)).toBe("");
    await shot(C, `tk03-correction-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
  await C.getByRole("button", { name: "Kumar went home: sign him out" }).click();
  await until(async () => (await backend.t.run(async (ctx) => (await ctx.db.get(ids[0]))!.present)) === false, "signed out");
  await contains(C.locator(".fc-out"), "Signed out: he is not in class now.");
  await contains(C.locator(".fc-paper"), "No question book for Grade 7 yet");
  await C.getByRole("button", { name: /Sign him in/ }).click();
  await until(async () => (await backend.t.run(async (ctx) => (await ctx.db.get(ids[0]))!.present)) === true, "signed in again");
  // His card (Marks): his class, no book, no stage.
  await C.getByRole("button", { name: "Kumar: his marks and buttons" }).click();
  await contains(C.locator(".book-title"), "Class of two halls");
  await shot(C, "tk04-card");
  await C.keyboard.press("Escape");
  await C.locator(".sheet").getByRole("button", { name: "Close" }).click().catch(() => undefined);

  // The register: his row, without one red word.
  await C.getByRole("button", { name: /Class register|Register/ }).first().click();
  await visible(C.locator("main", { hasText: "Mala" }));
  const words = await C.locator("main").innerText();
  expect(words).toContain("Two halls");
  await shot(C, "tk05-register");
  // The owner's page: he is counted apart.
  await C.getByRole("button", { name: /Owner/ }).first().click();
  await contains(C.locator("main"), "1 Master · 1 two halls");
  await shot(C, "tk06-owner");

  // Unticked: as he was, red again.
  await backend.t.mutation(api.sheets.setClass, { token: OWNER_TOKEN, studentIds: [ids[0]], on: false });
  await backend.push();
  await C.locator(".tabs").getByRole("button", { name: /^Class/ }).click();
  await visible(C.locator(".mg2-p.h-red", { hasText: "Kumar" }));
  expect(problems).toEqual([]);
});

test("His practice sheets on Correction (31 Dec 2026): a ticked student opens on his unit's question book like any workbook; the units of his grade in one row; after Save, Hall 2 or the next theory sheet; two strips, the Mixed level, the Types; half marked = amber; Take back; two correctors; unticked; 390/360/320 px", async () => {
  problems.length = 0;
  const backend = await newClass(["dash", "class", "correction", "fees", "print", "us"]);
  const u05 = await putHallBook(backend.t, "G7-U05");
  const u06 = await putHallBook(backend.t, "G7-U06");
  const u08 = await putHallBook(backend.t, "G7-U08");
  const [kumar, mala] = await kids(backend, ["Kumar", "Mala"], { here: true, sheet: true });
  const [asha] = await kids(backend, ["Asha"], { here: true });
  await backend.t.mutation(api.students.move, { token: OWNER_TOKEN, id: asha, grade: 7, term: 1, stage: "master", unitId: u05 });
  // Kumar's old book of before: Unit 8, one level corrected.
  await backend.t.run(async (ctx) => {
    await ctx.db.patch(kumar, { stage: "master", unitId: u08 });
    await ctx.db.insert("progress", { studentId: kumar, unitId: u08, stage: "master", marks: {}, m: { q: {}, lv: { "1": { done: 1, fixed: 1, got: 9 } } }, startedAt: 1, updatedAt: 1 });
  });
  const rows = (id: Id<"students">) => backend.t.run(async (ctx) => (await ctx.db.query("progress").withIndex("by_student", (q) => q.eq("studentId", id)).collect()).filter((p) => p.stage === "master"));
  const work = async (id: Id<"students">, u: Id<"units">) => (await rows(id)).find((p) => p.unitId === u)?.m ?? null;
  const F = await phone(backend, "focus");
  const pill = (name: string) => F.locator(".fc-names .fc-nm", { hasText: name });
  const paper = F.locator(".fc-paper");
  const unitsRow = F.locator(".fc-hallrow .fc-bk");
  const levels = F.locator(".fc-lvbar .fc-lb");
  const line = F.locator(".fc-lvline");
  const go = F.locator(".fc-go");
  const tap = async (l: L) => {
    await F.waitForTimeout(420);
    await l.click();
  };
  const widths = async (name: string) => {
    for (const [w, h] of [[390, 844], [360, 740], [320, 640]] as const) {
      await F.setViewportSize({ width: w, height: h });
      expect(await fits(F)).toBe("");
      await shot(F, `${name}-${w}`);
    }
    await F.setViewportSize({ width: 390, height: 844 });
  };
  /** Whole between the pinned names and the pad: on a short phone nothing she must read is behind a button. */
  const inView = (l: L) =>
    until(
      () =>
        l.first().evaluate((el) => {
          const r = el.getBoundingClientRect();
          const pads = document.querySelectorAll(".fc-paper .fc-pad");
          return r.top >= document.querySelector(".fc-stick")!.getBoundingClientRect().bottom - 1 && r.bottom <= pads[pads.length - 1].getBoundingClientRect().top + 1;
        }),
      `${l} in view`,
    );

  // His name: plain. His paper: the unit he was corrected in last (Unit 8, before he was ticked). His sheet says Unit 5: one
  // tap in the row, where another student's books are. An ordinary workbook's paper: no Later, no tries, no chart of the old class.
  await visible(pill("Kumar"));
  expect(await pill("Kumar").getAttribute("class")).not.toMatch(/red|amber|nb|\bd\b/);
  await pill("Kumar").click();
  await textsAre(unitsRow.locator("i"), ["5", "6", "8"]);
  await textsAre(F.locator(".fc-hallrow .fc-bk.on i"), ["8"]);
  await contains(line, "Level 2·1 · Q5–8 · S2");
  await tap(F.locator(".fc-hallrow").getByRole("button", { name: /^Unit 5 / }));
  await textsAre(F.locator(".fc-hallrow .fc-bk.on i"), ["5"]);
  await textsAre(levels, ["1", "2·1", "2·2", "3", "4"]);
  await contains(line, "Level 1 · Q1–4 · S1 · he is on it now");
  await contains(F.locator(".fc-ty"), "Type 1");
  await contains(F.locator(".fc-ans"), "1200");
  await count(F.locator(".fc-later"), 0);
  expect(await F.locator(".fc-tries").isDisabled()).toBe(true);
  expect(await F.locator(".fc-racebtn").isDisabled()).toBe(true);
  await widths("hl01-first-sheet");
  expect((await rows(kumar)).map((p) => p.unitId)).toEqual([u08]); // looking writes nothing
  // Q1, Q2 right, Q3 wrong, Q4's last part left blank.
  await tap(go);
  await tap(go);
  await contains(F.locator(".fc-ty"), "Type 2");
  await tap(F.getByRole("button", { name: "Q3: 0 of 2" }));
  await tap(F.getByRole("button", { name: "Part iii: ? left blank" }));
  await shot(F, "hl02-parts");
  await tap(go);
  await contains(F.locator(".fc-skroute"), "Hall 2 explains the wrong ones.");
  await count(F.locator(".fc-route, .fc-hall"), 0);
  await until(async () => !!(await work(kumar, u05)), "his row, made with his first mark");
  await F.setViewportSize({ width: 320, height: 640 }); // a short phone: the words come into view by themselves
  await tap(F.locator(".fc-save"));
  // Saved: what she tells him stays, and no other level opens by itself.
  await visible(toast(F, "Saved: Kumar, Level 1, 6 / 9. Wrong: Q3, Q4. Hall 2 explains."));
  await contains(F.locator(".fc-hall.no"), "Wrong: Q3, Q4. Hall 2 explains.");
  await inView(F.locator(".fc-hall"));
  await contains(line, "Level 1 · Q1–4 · S1 · corrected 6 / 9");
  await contains(F.locator(".fc-next"), "Next: Level 2·1 · S2");
  await count(F.locator(".fc-ts"), 0); // no E, no T
  expect((await work(kumar, u05))?.lv["1"]).toMatchObject({ got: 6 });
  await F.waitForTimeout(3600); // the toast goes, the words stay
  await count(F.locator(".toast"), 0);
  await shot(F, "hl03-saved-wrong-as-it-comes-320");
  await widths("hl03-saved-wrong");

  // Another name, and his again: the first level not corrected yet opens by itself. A big skill's sheet is two strips: the
  // second opens after the first; the words come with the last.
  await tap(pill("Mala"));
  await contains(line, "Level 1 ·");
  await tap(pill("Kumar"));
  await contains(line, "Level 2·1 · Q5–8 · S2");
  for (let i = 0; i < 4; i++) await tap(go);
  await tap(F.locator(".fc-save"));
  await visible(toast(F, "Saved: Kumar, Level 2·1, 8 / 8. All right. Now Level 2·2."));
  await contains(line, "Level 2·2 · Q9–10 · S2");
  await tap(go);
  await contains(F.locator(".fc-ty"), "Types 2, 3");
  await textsAre(F.locator(".fc-plt small"), ["Type 2", "Type 3"]);
  await F.waitForTimeout(3600);
  await widths("hl04-part-types");
  await tap(go);
  await tap(F.locator(".fc-save"));
  await contains(F.locator(".fc-hall.ok"), "100%: the next theory sheet.");
  await F.waitForTimeout(3600);
  await widths("hl05-saved-right");
  // His name again (he is back with the next sheet): Level 3; then the Mixed one.
  await tap(pill("Kumar"));
  await contains(line, "Level 3 · Q11–12 · S3");
  await tap(go);
  await tap(go);
  await tap(F.locator(".fc-save"));
  await contains(F.locator(".fc-hall.ok"), "100%: now the Mixed sheet.");
  await contains(F.locator(".fc-next"), "Next: Level 4 · Mixed");
  await tap(F.locator(".fc-next"));
  await contains(line, "Level 4 · Q13–14 · Mixed");
  await contains(F.locator(".fc-ty"), "S1, S2, S3");
  await textsAre(F.locator(".fc-plt"), ["i S1 Type 2", "ii S2 Type 1", "iii S2 Type 3", "iv S3 Type 1"]);
  await F.waitForTimeout(3600);
  await widths("hl06-mixed");
  // As printed: the answers and their marks under each part, the Types with them.
  await F.getByRole("button", { name: /Q13/ }).filter({ has: F.locator("svg") }).last().click();
  await visible(F.locator(".bq-view.bq-inline"));
  await count(F.locator(".fc-plt"), 4);
  await widths("hl07-mixed-printed");
  await F.getByRole("button", { name: /Q13/ }).filter({ has: F.locator("svg") }).last().click();
  await tap(F.getByRole("button", { name: "Part iii: 0 of 1" }));
  await tap(go);
  await tap(go);
  await tap(F.locator(".fc-save"));
  await contains(F.locator(".fc-hall.no"), "Wrong: Q13. Hall 2 explains.");
  await contains(F.locator(".fc-next"), "Unit 5 finished: its marks");
  await tap(F.locator(".fc-next"));
  await contains(F.locator(".fc-over-k"), "UNIT 5 FINISHED");
  await contains(F.locator(".fc-over"), "Every practice sheet of this unit is corrected.");
  await textsAre(F.locator(".mt-lv > span"), ["Level 1", "Level 2·1", "Level 2·2", "Level 3", "Level 4"]);
  await count(F.locator(".mt-w"), 0);
  await contains(F.locator(".mtable"), "Wrong: Q3, Q4, Q13.");
  await widths("hl08-unit-finished");
  // A sheet opened again from there and changed, as any corrected level: the words are said again.
  await tap(F.locator(".mt-lv", { hasText: "Level 1" }));
  await contains(line, "Level 1 · Q1–4 · S1 · corrected 6 / 9");
  await contains(F.locator(".fc-hall.no"), "Wrong: Q3, Q4.");
  await contains(F.locator(".fc-sum"), "Corrected before. Tap a question above to change its marks.");
  await tap(F.locator(".fc-strip button").nth(2));
  await tap(F.getByRole("button", { name: "Q3: 2 of 2" }));
  await contains(F.locator(".fc-save"), "Save changes · Kumar · 8 / 9");
  await tap(F.locator(".fc-save"));
  await visible(toast(F, "Changed: Kumar, Level 1, 8 / 9. Wrong: Q4. Hall 2 explains."));
  await contains(F.locator(".fc-hall.no"), "Wrong: Q4. Hall 2 explains.");
  expect((await work(kumar, u05))?.lv["1"]).toMatchObject({ got: 8 });
  await tap(F.locator(".fc-next"));
  await contains(F.locator(".fc-over-k"), "UNIT 5 FINISHED");

  // Every other page leaves him alone: nothing waits on the Correction tab, he is plain on the Class tab.
  await count(F.locator('.tab[aria-label^="Correction"] .tab-badge'), 0);
  await count(F.locator(".fc-grades .gp-badge"), 0);
  // The next unit, from there; half marked: kept, his name amber, that sheet opens first, also once he went home.
  await contains(F.locator(".fc-next"), "Next: Unit 6");
  await tap(F.locator(".fc-next"));
  await textsAre(F.locator(".fc-hallrow .fc-bk.on i"), ["6"]);
  await contains(line, "Level 1 · Q1–4 · S1");
  await tap(go);
  await until(async () => (await backend.t.run(async (ctx) => (await ctx.db.query("drafts").collect()).length)) === 1, "her mark is kept");
  await tap(pill("Mala"));
  await contains(line, "Level 1 · Q1–4 · S1");
  await until(async () => /amber/.test((await pill("Kumar").getAttribute("class")) ?? ""), "his name amber");
  expect(await pill("Kumar").getAttribute("aria-label")).toBe("Kumar: marked part of the way");
  await shot(F, "hl09-half-marked");
  await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id: kumar, present: false });
  await backend.push();
  await tap(pill("Kumar"));
  await contains(line, "Level 1 · Q1–4 · S1 · marked part of the way");
  await contains(F.locator(".fc-out"), "Signed out: he is not in class now.");
  await contains(F.locator(".fc-qn"), "2");
  await widths("hl10-gone-home");
  await F.getByRole("button", { name: "Sign him in" }).click();
  await count(F.locator(".fc-out"), 0);

  // Two correctors: another phone has him now: she is asked for the book, as for any.
  await addPerson(backend.t, { name: "Nisha", token: "nisha-halls-token-0123456789abcdefghijklmnop", tabs: ["correction"] });
  const N = await phone(backend, "focus", "nisha-halls-token-0123456789abcdefghijklmnop");
  await visible(N.locator(".fc-nm", { hasText: "Kumar" }));
  await contains(N.locator(".fc-nm", { hasText: "Kumar" }).locator(".fc-nm-who"), "O");
  await N.locator(".fc-nm", { hasText: "Kumar" }).click();
  await contains(N.locator(".sheet h2"), "Owner has Kumar's Unit 6");
  await N.locator(".sheet").getByRole("button", { name: "Close" }).last().click();
  // Another unit in one tap: Unit 8, his old book, with the level corrected there; it moves him nowhere.
  await tap(F.locator(".fc-hallrow").getByRole("button", { name: /^Unit 8 / }));
  await textsAre(F.locator(".fc-hallrow .fc-bk.on i"), ["8"]);
  await contains(line, "Level 2·1 · Q5–8 · S2");
  await count(F.locator(".fc-lb.fixed"), 1);
  expect(await F.locator(".fc-hallrow").getByRole("button", { name: /^Unit 6 / }).getAttribute("data-u")).toBe("amber");
  await shot(F, "hl11-another-unit");
  // His card: no room, no moving.
  await F.getByRole("button", { name: "Kumar: his marks and buttons" }).click();
  await contains(F.locator(".book-title"), "Class of two halls");
  await textsAre(F.locator(".sheet .book-acts button"), ["Going home"]);
  await shot(F, "hl12-card");
  await F.locator(".sheet").getByRole("button", { name: "Close" }).click();

  // Saved on the wrong student: taken back within 30 minutes, though he went home and his book left the board with him.
  await tap(pill("Mala"));
  for (let i = 0; i < 4; i++) await tap(go);
  await tap(F.locator(".fc-save"));
  await contains(F.locator(".fc-hall.ok"), "100%: the next theory sheet.");
  await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id: mala, present: false });
  await backend.push();
  await contains(paper, "To mark a sheet he left here, tap its unit above.");
  await F.locator(".fc-savedbtn").click();
  await contains(F.locator(".fc-sv").first(), "Mala · L1 · 9 / 9");
  await F.locator(".fc-sv").first().getByRole("button", { name: "Take back" }).click();
  await F.locator(".sheet").getByRole("button", { name: "Take back" }).click();
  await visible(toast(F, "Taken back: Mala's Level 1 is as it was."));
  expect((await work(mala, u05))?.lv["1"]).toBeUndefined();
  await contains(F.locator(".fc-carry"), "Marks taken back from Mala (Q1–4)");
  await F.locator(".fc-carry").getByRole("button", { name: "Drop" }).click();

  // The next day the Print page says Unit 8: his paper opens there. Gone home with nothing half marked: his paper says so.
  // A sheet he left is marked from the row; one tap signs him in.
  await backend.t.run((ctx) => ctx.db.insert("sheetSteps", { sid: mala, day: "2099-01-01", u: u08, k: "T", s: 1, at: Date.now(), used: [], had: [u08] }));
  await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id: mala, present: true });
  await backend.push();
  await tap(pill("Asha"));
  await tap(pill("Mala"));
  await textsAre(F.locator(".fc-hallrow .fc-bk.on i"), ["8"]);
  await tap(F.getByRole("button", { name: "Mala went home: sign him out" }));
  await contains(paper, "To mark a sheet he left here, tap its unit above.");
  await F.waitForTimeout(3600);
  await widths("hl13-signed-out");
  await tap(F.locator(".fc-hallrow").getByRole("button", { name: /^Unit 5 / }));
  await contains(line, "Level 1 · Q1–4 · S1");
  await visible(F.locator(".fc-out"));
  for (let i = 0; i < 4; i++) await tap(go);
  await tap(F.locator(".fc-save"));
  await contains(F.locator(".fc-hall.ok"), "100%: the next theory sheet.");
  expect((await work(mala, u05))?.lv["1"]).toMatchObject({ got: 9 });
  await F.getByRole("button", { name: "Sign him in" }).click();
  await count(F.locator(".fc-out"), 0);
  await contains(F.locator(".fc-hall.ok"), "100%: the next theory sheet."); // her paper stays as it was

  // The Class tab: he is plain there after all of it. Unticked: his old book is back on Correction.
  await F.locator(".tabs").getByRole("button", { name: /^Class/ }).click();
  await visible(F.locator(".mg2-p", { hasText: "Kumar" }));
  expect(await F.locator(".mg2-p", { hasText: "Kumar" }).getAttribute("aria-label")).toBe("Kumar: In the class of two halls");
  expect(await F.locator(".mg2-p", { hasText: "Kumar" }).getAttribute("class")).not.toMatch(/h-red|h-amber/);
  await shot(F, "hl14-class-tab");
  await backend.t.mutation(api.sheets.setClass, { token: OWNER_TOKEN, studentIds: [kumar], on: false });
  await backend.push();
  await F.locator(".tabs").getByRole("button", { name: /^Correction/ }).click();
  await tap(pill("Asha"));
  await count(F.locator(".fc-hallrow"), 0);
  await tap(pill("Kumar"));
  await textsAre(F.locator(".fc-bookrow .fc-bk.on i"), ["8"]);
  await count(F.locator(".fc-hallrow"), 0);
  await contains(line, "Level 2·1");
  await visible(F.locator(".fc-later"));
  await shot(F, "hl15-unticked");
  expect(problems).toEqual([]);
});

test("Where the owner finds the Print page: Dashboard → Management → Print ›, no place on his bar needed; Settings → Roles puts it there (six at most: one goes first)", async () => {
  problems.length = 0;
  const backend = await newClass(null);
  await putSheets(backend.t, "G7-U05", [1, 1, 1], 1, SKILLS);
  await kids(backend, ["Asha"], { sheet: true });
  const O = await phone(backend, "dash");
  const bar = () => O.locator(".tabs .tab").evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? "").split(",")[0]));
  const DEFAULT = ["Dashboard", "Class", "Fighter", "Master", "Correction", "Us"];
  await until(async () => JSON.stringify(await bar()) === JSON.stringify(DEFAULT), "his bar as it is today");
  await O.locator(".dash-seg .segc-b", { hasText: "Management" }).click();
  const open = O.locator(".dash-money").getByRole("button", { name: "Print ›" });
  await open.scrollIntoViewIfNeeded();
  await shot(O, "rl01-dashboard");
  await open.click();
  await contains(O.locator(".prt-pad .mnx-who"), "The first list is ready");
  expect(await fits(O)).toBe("");
  await shot(O, "rl02-from-the-dashboard");
  // On his bar: Print is offered under his pages, but six are on it already.
  await O.getByRole("button", { name: /^Settings/ }).click();
  await O.getByRole("button", { name: "Roles", exact: true }).click();
  await O.locator(".roles .rd-owner .role-p").click();
  const sheet = O.locator(".role-sheet .sheet");
  await visible(sheet);
  const print = sheet.getByRole("checkbox", { name: /^Print/ });
  await print.click();
  await visible(toast(O, "6 pages at most: they must fit the phone. Untick one first."));
  await sheet.getByRole("checkbox", { name: /^Fighter/ }).uncheck();
  await print.check();
  await print.scrollIntoViewIfNeeded();
  await shot(O, "rl03-roles");
  await sheet.getByRole("button", { name: "Save" }).click();
  await until(async () => JSON.stringify(await bar()) === JSON.stringify(["Dashboard", "Class", "Master", "Correction", "Print", "Us"]), "Print on his bar");
  await O.locator(".tabs .tab", { hasText: "Print" }).click();
  await contains(O.locator(".prt-pad .mnx-who"), "The first list is ready");
  await O.setViewportSize({ width: 320, height: 640 });
  expect(await fits(O)).toBe("");
  await shot(O, "rl04-on-his-bar-320");
  expect(problems).toEqual([]);
});
