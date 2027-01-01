/// <reference types="vite/client" />
// The class of two halls (31 Dec 2026; 1 Jan 2027: nothing is uploaded), acted out on simulated phones: the tick in Settings, the
// Print page after class (the list, the sheets' files made by the server as the page opens, one PDF for the shop, the racks, the
// money), and a ticked student on the old pages. The PDFs are made by the PDF server's own code (api/pdf.mjs, its handler, with
// this machine's Chrome), asked by the app's own action with its ticket. Made-up sheets only (the repo is public).

import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { KNOWN_WORKBOOKS } from "../../convex/lib/book";
import { versionOf } from "../../convex/lib/sheets";
import { putHallUnit } from "../hallUnit";
import { addPerson, OWNER_TOKEN } from "../helpers";
import { plainPlan } from "../sheetsPlan";
import { putTheory } from "../theoryPlan";
import { makeBackend, playwright, serveDist, serveQueries } from "./harness";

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
let queries: typeof site;
/** The run-through that is on. */
let now: B;
const problems: string[] = [];

beforeAll(async () => {
  await mkdir(SHOTS, { recursive: true });
  // As on Vercel: the PDF server stands on the site itself and asks the backend over HTTP.
  queries = await serveQueries(() => now.t);
  process.env.ARISTORA_CONVEX_URL = queries.url;
  process.env.PDF_CHROME ??= playwright.chromium.executablePath();
  const { default: pdf } = (await import("../../api/pdf.mjs")) as { default: Parameters<typeof serveDist>[1] };
  site = await serveDist(resolve("dist"), pdf);
  process.env.ARISTORA_SITE = site.url;
  browser = await playwright.chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  await site?.close();
  await queries?.close();
});

/** `pages`: the owner's bar (null = the one he has until he picks his own). */
async function newClass(pages: ("dash" | "class" | "correction" | "fees" | "books" | "print" | "us")[] | null = ["class", "correction", "fees", "books", "print", "us"]) {
  const backend = makeBackend(modules);
  await addPerson(backend.t, { name: "Owner", token: OWNER_TOKEN, role: "owner", ...(pages ? { pages } : {}) });
  await backend.t.mutation(api.setup.ensure, { token: OWNER_TOKEN });
  return (now = backend);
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

/** Every sheet's own file as it stands: "T1 4" (made, its pages), "P1 …" (being made), "P2 ✗" (it failed). */
const made = (backend: B, u: Id<"units">) =>
  backend.t.run(async (ctx) =>
    (await ctx.db.query("sheetMade").withIndex("by_sheet", (q) => q.eq("u", u)).collect())
      .map((r) => ({ name: `${r.k}${r.s || ""}`, pages: r.made?.pages ?? 0, at: r.made?.at ?? 0, st: r.job ? (r.job.err ? "✗" : "…") : String(r.made?.pages) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
/** Nothing is being made any more; the phones hear of every file meanwhile, as they do from the real server. */
const quiet = (backend: B) =>
  until(async () => {
    const busy = await backend.t.run(async (ctx) => (await ctx.db.query("sheetMade").collect()).some((r) => r.job && !r.job.err));
    await backend.push(); // (after the look: the last file is heard of too)
    return !busy;
  }, "the files are made", 90_000);
/** What each page of a PDF says it is: "7·05·1 T 1/4", "7·05·1 P", "7·05 Mixed"; "" = a page with no name on it (a back). */
async function pagesOf(path: string): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await readFile(path)), verbosity: 0 }).promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const text = (await (await doc.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(" ").replace(/\s+/g, " ");
    const t = /(\d+·\d+·\d+) (?:Theory sheet · )?(\d\/\d)/.exec(text);
    out.push(t ? `${t[1]} T ${t[2]}` : (/\d+·\d+·\d+ P\b|\d+·\d+ Mixed/.exec(text)?.[0] ?? ""));
  }
  return out;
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
const contains = async (l: L, text: string) => {
  let seen = "";
  await until(async () => (seen = (await l.first().innerText()).replace(/[ \n]+/g, " ")).includes(text), `"${text}" in ${l}`).catch((e: Error) => {
    throw new Error(`${e.message}; on screen: ${JSON.stringify(seen.slice(0, 400))}`);
  });
};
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

const NAMES = ["Asha", "Bala", "Deepa", "Fathima", "Hana", "Ilham K", "Kumar", "Mala", "Nila", "Priya", "Raj", "Sana", "Tharun", "Vimal", "Zara"];

let puts = 0;
/** His folder put right: the sheet he gets next, as the Halls page's desk says it (its own run-through: halls.e2e.ts). */
const next = (backend: B, sid: Id<"students">, u: Id<"units">, k: "T" | "P" | "N", s: number) =>
  backend.t.mutation(api.halls.tap, {
    token: OWNER_TOKEN,
    sid,
    id: `folder-${String(++puts).padStart(8, "0")}`,
    o: "put",
    put:
      k === "P" ? { u, k: "S", s, p: "door" }
      : k === "N" ? { u, k: "M", s: 0, p: "desk" }
      : { u, k: "S", s: s - 1, p: "desk", to: { u, k, s } },
  });

test("Print: the class ticked in Settings; what 15 new students need; the sheets' files are made by themselves as the page opens; one PDF with every copy in the racks' order; at the shop, printed, taken back; the next class asks only for what is missing; a word changed makes that file anew", async () => {
  problems.length = 0;
  const backend = await newClass();
  await backend.t.mutation(api.money.setup, { token: OWNER_TOKEN, fee: 350, paper: 7, start: "today" });
  const u05 = await putHallUnit(backend.t, "G7-U05", [2, 1, 3, 1, 2, 1, 1, 1, 1, 1], { names: SKILLS });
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

  // Before the first class: they were in class today, but the old one: nobody is asked for. The first list is ready at once.
  const pad = C.locator(".prt-sendpad .mnx-who");
  await textsAre(C.locator(".prt-page .mn-seg .segc-b"), ["To print 120", "Racks"]);
  await count(C.locator(".boss-say.t-amber"), 0);
  // 12 papers a new student, as far as anybody knows: no sheet was ever made.
  await contains(pad, "120 copies");
  await contains(pad, "about 180 papers · A4, both sides");
  await contains(C.locator(".prt-share"), "Share · about Rs 1,260");
  const sheets = C.locator(".prt-line .prt-what > b");
  await textsAre(sheets, ["7·05·1 T", "7·05·2 T", "7·05·3 T", "7·05·4 T", "7·05·1 P", "7·05·2 P", "7·05·3 P", "7·05·4 P"]);
  const lineOf = (name: string) => C.locator(`.prt-line[data-sheet="${name}"]`);
  await contains(lineOf("7·05·3 T"), "15 need it · 0 in the rack");
  await contains(lineOf("7·05·3 T"), "about 30 papers · Rs 210");
  await C.setViewportSize({ width: 320, height: 640 });
  expect(await fits(C)).toBe("");
  await shot(C, "pr03-about-320");
  await C.setViewportSize({ width: 390, height: 844 });

  // Their files are being made already. Share in a hurry says how far it is, and the PDF comes.
  const S = C.locator(".prs-sheet");
  const state = S.locator(".prs-state");
  const ready = (pages: number) => until(async () => (await backend.push(), (await state.innerText()).includes(`✓ PDF ready · ${pages} pages`)), `the PDF of ${pages} pages`, 90_000);
  await until(async () => (await made(backend, u05)).length === 8, "eight files started by themselves");
  await backend.push();
  await C.locator(".prt-share").click();
  await contains(S, "The sheets for the next class · 120 copies, about 180 papers");
  await contains(state, "of 8 sheets …");
  expect(await state.innerText()).toMatch(/^Making [1-8] of 8 sheets …$/);
  await shot(C, "pr04-making");
  await quiet(backend);
  const first = await made(backend, u05);
  expect(first.map((x) => x.name)).toEqual(["P1", "P2", "P3", "P4", "T1", "T2", "T3", "T4"]);
  /** Whole papers, always: a theory sheet folds, a practice sheet has a back of its own. */
  const sides = new Map(first.map((x) => [x.name, x.pages]));
  expect([...sides.values()].every((n) => n > 0 && n % 2 === 0)).toBe(true);
  const paperOf = (n: (name: string) => number) => [...sides].reduce((a, [name, p]) => a + (n(name) * p) / 2, 0);
  const papers = paperOf(() => 15);
  await ready(2 * papers);
  await S.getByRole("button", { name: "Close" }).click();
  // The real pages from now on, no "about" any more.
  const rs = (n: number) => `Rs ${(7 * n).toLocaleString("en-US")}`;
  await until(async () => (await pad.innerText()).replace(/\s+/g, " ").includes(`120 copies ${papers} papers · A4`), "the real papers");
  await contains(C.locator(".prt-share"), `Share · ${rs(papers)}`);

  // − and +, and who needs it.
  await lineOf("7·05·4 P").getByRole("button", { name: "7·05·4 P: one copy less" }).click();
  await lineOf("7·05·2 T").getByRole("button", { name: "7·05·2 T: one copy more" }).click();
  await lineOf("7·05·2 T").getByRole("button", { name: "7·05·2 T: one copy more" }).click();
  const n = (name: string) => (name === "P4" ? 14 : name === "T2" ? 17 : 15);
  const papers2 = paperOf(n);
  await contains(pad, "121 copies");
  await contains(C.locator(".prt-share"), `Share · ${rs(papers2)}`);
  await lineOf("7·05·3 T").locator(".prt-what").click();
  await contains(lineOf("7·05·3 T").locator(".prt-who"), `${SKILLS[2]}: Asha, Bala`);
  for (const w of [390, 360, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C)).toBe("");
    await shot(C, `pr04-list-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });

  // Share: every sheet is there, the server only puts the copies together; its message says print it once.
  await C.locator(".prt-share").click();
  await contains(S, `The sheets for the next class · 121 copies, ${papers2} papers`);
  await ready(2 * papers2);
  await contains(S.locator(".prs-msg"), "Please print this file once — A4, both sides. Every copy is inside: keep the order.");
  await contains(S.locator(".prs-msg"), `${2 * papers2} pages → ${papers2} papers × Rs. 7 = Rs. ${(7 * papers2).toLocaleString("en-US")}`);
  expect(await S.locator(".prs-copies").count()).toBe(0);
  await shot(C, "pr05-share");
  const dl = C.waitForEvent("download");
  await S.getByRole("button", { name: /^Send/ }).click();
  const got = await dl;
  expect(got.suggestedFilename()).toMatch(/^ARISTORA_Sheets_\d{4}-\d\d-\d\d\.pdf$/);
  await got.saveAs(join(SHOTS, "shop.pdf"));
  // Every copy whole, in the racks' order, each from the front of a paper: read off the pages themselves.
  const printed = await pagesOf(await got.path());
  const order = ["T1", "T2", "T3", "T4", "P1", "P2", "P3", "P4"];
  const wanted = order.flatMap((x) => Array.from({ length: n(x) }, () => Array.from({ length: sides.get(x)! }, (_, i) => (x[0] === "T" ? `7·05·${x[1]} T ${i + 1}/${sides.get(x)}` : i === 0 ? `7·05·${x[1]} P` : "?"))).flat());
  expect(printed.length).toBe(2 * papers2);
  expect(printed.map((x, i) => (wanted[i] === "?" ? "?" : x))).toEqual(wanted);
  // Nothing was made twice.
  expect(await made(backend, u05)).toEqual(first);

  // At the shop: nothing is asked twice; Not printed asks twice, and brings the list back.
  const shop = C.locator(".prt-shop");
  await contains(shop, `121 copies, ${papers2} papers = ${rs(papers2)} · Owner`);
  await contains(pad, "1 copy"); // the P he took off is still needed
  await textsAre(sheets, ["7·05·4 P"]);
  await contains(lineOf("7·05·4 P"), "15 need it · 0 in the rack · 14 at the shop");
  await shot(C, "pr06-at-the-shop");
  await shop.getByRole("button", { name: "Not printed" }).click();
  await C.waitForTimeout(500);
  await shop.getByRole("button", { name: "Sure? Tap again" }).click();
  await count(shop, 0);
  await contains(pad, "120 copies");
  // Again, sent; Send again gives the same file; then Printed: the racks and the money; Undo puts it back at the shop.
  await C.locator(".prt-share").click();
  await ready(2 * papers);
  const dl2 = C.waitForEvent("download");
  await S.getByRole("button", { name: /^Send/ }).click();
  await dl2;
  await contains(shop, `120 copies, ${papers} papers = ${rs(papers)}`);
  await shop.getByRole("button", { name: "Send again" }).click();
  await ready(2 * papers);
  await S.getByRole("button", { name: "Close" }).click();
  await shop.getByRole("button", { name: /^Printed/ }).click();
  await count(shop, 0);
  await visible(toast(C, `120 copies, ${papers} papers in the racks, ${rs(papers)} in the books.`));
  await contains(C.locator(".boss-say.t-green"), "Nothing to print: the racks have enough for the next class.");
  await contains(C.locator(".prt-last"), `Today 120 copies, ${papers} papers = ${rs(papers)}`);
  await toast(C, "in the racks").getByRole("button", { name: "Undo" }).click();
  await contains(shop, "120 copies");
  await shop.getByRole("button", { name: /^Printed/ }).click();
  await count(shop, 0);
  await shot(C, "pr07-printed");

  // The class ran on paper: everybody came and went home again, nobody was tapped. The list says what comes first, and where.
  for (const present of [true, false]) for (const id of ids) await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id, present });
  await backend.push();
  const paper = C.locator(".boss-say.t-amber");
  await contains(paper, "Nobody was tapped on the Halls page in today's class: the list can't know their next sheet.");
  for (const w of [390, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C)).toBe("");
    await shot(C, `pr08-on-paper-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
  await paper.getByRole("button", { name: "Halls ›" }).click();
  await C.getByRole("button", { name: "Not in class: put somebody right" }).click();
  await count(C.locator(".hls-others .mnx-p"), 15);
  await C.getByRole("button", { name: "Print", exact: true }).click();
  // Fifteen folders put right: six go on with skill 3, nine with skill 2; their copies are out of the racks.
  for (const [i, name] of NAMES.entries()) {
    await next(backend, ids[i], u05, "T", i === 0 || (i > 1 && i < 7) ? 3 : 2);
    if (i === 6) {
      await backend.push();
      await contains(paper, "8 of the 15 who came were not tapped on the Halls page in today's class");
    }
    expect(name).toBeTruthy();
  }
  await backend.push();
  await count(paper, 0);

  // The next list, by hand: 6 at T3, 9 at T2, each 6 + 2 sheets; the racks lack only skill 5 and 6. Nobody has unit 6 yet.
  await contains(C.locator(".prt-end"), "Grade 7: Unit 6 (");
  await contains(C.locator(".prt-end"), "has no sheets yet. 15 students get there: all in 3 classes.");
  await textsAre(sheets, ["7·05·5 T", "7·05·6 T", "7·05·5 P", "7·05·6 P"]);
  await textsAre(C.locator(".prt-line .prt-n > b"), ["15", "6", "15", "6"]);
  await C.locator(".prt-all").click();
  await contains(lineOf("7·05·3 T"), "15 need it · 15 in the rack");
  await contains(lineOf("7·05·2 P"), "9 need it · 9 in the rack");
  await shot(C, "pr10-next-list");
  // The four new ones were started by themselves. He changes a word on two theory sheets: the copies in the racks stay good, and
  // only the file the list needs is made anew, by itself.
  await quiet(backend);
  const before = await made(backend, u05);
  expect(before.map((x) => x.st).join(" ")).not.toMatch(/[✗…]/);
  expect(before.length).toBe(12);
  for (const s of [3, 5]) await backend.t.mutation(api.theory.edit, { token: OWNER_TOKEN, unitId: u05, s, path: "min", to: 15 });
  await backend.push();
  await until(async () => (await made(backend, u05)).some((x) => x.name === "T5" && x.st === "…"), "skill 5's file is started");
  await quiet(backend);
  const after = await made(backend, u05);
  expect(after.filter((x) => x.at !== before.find((y) => y.name === x.name)!.at).map((x) => x.name)).toEqual(["T5"]);
  await contains(lineOf("7·05·3 T"), "15 need it · 15 in the rack");

  // The money: the shop's bill is in the books as sheets, not as books sold.
  await C.getByRole("button", { name: "Fees" }).click();
  await C.locator(".mn-seg, .segc").getByRole("button", { name: "Business" }).first().click();
  await contains(C.locator(".mn-sheets"), `Sheets of the class of two halls (the Print page): ${papers} papers = ${rs(papers)}, beside the books.`);
  await contains(C.locator(".boss-card", { hasText: "books' profit" }), "0 copies");
  expect(await C.locator(".boss-card", { hasText: "books' profit" }).locator(".boss-tiles").innerText()).not.toContain(rs(papers).slice(3));
  await shot(C, "pr11-business", true);
  // The Books page never lists it.
  await C.getByRole("button", { name: "Books", exact: true }).click();
  await visible(C.locator(".mn-seg"));
  expect(await C.locator("main").innerText()).not.toContain(rs(papers).slice(3));
  expect(problems).toEqual([]);
});

test("Print, weeks later: two grades and two units, who was not there, where the sheets end and what the next unit lacks; the PDF server down, then up; the racks counted slot by slot; the book made again: old copies thrown away; a unit that can't be printed now; a person with this page alone", async () => {
  problems.length = 0;
  const backend = await newClass();
  await backend.t.mutation(api.money.setup, { token: OWNER_TOKEN, fee: 350, paper: 7, start: "today" });
  const ONE = Array.from({ length: 12 }, () => 1);
  const names = [...SKILLS, "பதினொன்றாம் திறன்", "பன்னிரண்டாம் திறன்"];
  const u05 = await putHallUnit(backend.t, "G7-U05", ONE.slice(0, 10), { names: SKILLS });
  const u06 = await putHallUnit(backend.t, "G7-U06", ONE, { names });
  const u1 = await putHallUnit(backend.t, "G8-U01", [1, 1, 1]);
  // Grade 8's next unit has begun: its skills are on Teach, one theory sheet is not written yet.
  await backend.t.run(async (ctx) => {
    const unitId = (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G8-U03")).first())!._id;
    const plan = plainPlan([1, 1, 1, 1]);
    await ctx.db.insert("teachPlans", { unitId, plan });
    await ctx.db.insert("teachStages", { unitId, skills: 4, types: 4, by: "Test", updatedAt: 1 });
    return { unitId, plan };
  }).then(({ unitId, plan }) => putTheory(backend.t, unitId, plan, [1, 2, 3]));
  await backend.t.mutation(internal.halls.fillUnits, {});
  const unit05 = { v: 1, skills: SKILLS, types: ONE };
  // The PDF server is down for now: nothing can be made.
  process.env.ARISTORA_SITE = "http://127.0.0.1:9";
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
      items: [{ u: u05, k: "T", s: 3, v: versionOf(unit05, { k: "T", s: 3 }), n: 2 }, { u: u05, k: "P", s: 4, v: 1, n: 3 }],
      copies: 5, papers: 7, pages: 14, rs: 49, at: Date.now() - 8 * DAY, by: "Kavi", sentAt: Date.now() - 8 * DAY,
    });
    return old;
  });
  expect(ravi).toBeTruthy();
  // A person whose app is this page alone (Settings → Roles: Print brings Money).
  await addPerson(backend.t, { name: "Kavi", token: "kavi-sheets-token-0123456789abcdefghijklmnop", tabs: [], can: ["money"], pages: ["print", "us"] });
  const C = await phone(backend, "print", "kavi-sheets-token-0123456789abcdefghijklmnop");
  await textsAre(C.locator(".tabs .tab > span:not(.tab-badge)"), ["Print", "Us"]);
  // The class since: Hana goes on with skill 5's practice sheet, Kumar with the next unit's first, Mala finished Grade 8's only
  // unit; Tara's grade has no sheets.
  await next(backend, hana, u05, "P", 5);
  await next(backend, kumar, u06, "P", 1);
  await next(backend, mala, u1, "N", 0);
  await backend.push();

  // To print: where the sheets end, in red, the soonest first.
  const seg = (name: RegExp) => C.locator(".prt-page .mn-seg").getByRole("button", { name });
  await count(C.locator(".prt-end"), 2);
  await contains(C.locator(".prt-end").nth(0), "Grade 8: Unit 3 (");
  await contains(C.locator(".prt-end").nth(0), "is not ready: Skill 4 has no theory sheet yet. 1 student gets there: Mala now.");
  await contains(C.locator(".prt-end").nth(1), "Grade 9: Unit 1 (");
  await contains(C.locator(".prt-end").nth(1), "1 student gets there: Tara now.");
  await contains(C.locator(".prt-page"), "Not counted, away for 2 weeks or more: Ravi.");
  // Hana got 7·05·3 T and 7·05·4 P in this class, and only the file at the shop had them: Printed was forgotten, in red.
  const shop = C.locator(".prt-shop");
  await contains(shop, "Students have 2 of these copies already. Tap Printed: the racks and the bill come right.");
  expect(await shop.getAttribute("class")).toContain("late");
  // By hand: Hana 4 then 5 sheets (average of 2 classes 4.5 → 5) + 2 from P5; Kumar 5 then 4 (P9 T10 P10 | T1) → 5 + 2 from 7·06·1 P1.
  await textsAre(C.locator(".prt-line .prt-what > b"), ["7·05·6 T", "7·05·7 T", "7·05·8 T", "7·06·2 T", "7·06·3 T", "7·06·4 T", "7·05·5 P", "7·05·6 P", "7·05·7 P", "7·05·8 P", "7·06·1 P", "7·06·2 P", "7·06·3 P", "7·06·4 P"]);
  // The page started their files by itself, and nothing came: it says so, in words, with Try again; − and + and the list stay.
  const failed = C.locator(".prt-failed");
  await quiet(backend);
  await contains(failed, "14 sheets couldn't be made. 7·05·6 T, 7·05·7 T, 7·05·8 T and 11 more: the PDF server can't be reached.");
  for (const w of [390, 360, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C)).toBe("");
    await shot(C, `pr22-failed-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
  await shot(C, "pr23-ends", true);
  // Share says the same, and can try again too.
  const state = C.locator(".prs-sheet .prs-state");
  await C.locator(".prt-share").click();
  await until(async () => (await state.innerText()).includes("couldn't be made:"), "Share says it", 20_000);
  await contains(state, "The PDF couldn't be made: 7·05·6 T, 7·05·7 T, 7·05·8 T and 11 more: the PDF server can't be reached. Try again");
  await shot(C, "pr22-share-failed");
  await C.locator(".prs-sheet").getByRole("button", { name: "Close" }).click();
  // The server is back: Try again.
  process.env.ARISTORA_SITE = site.url;
  await failed.getByRole("button", { name: "Try again" }).click();
  await count(failed, 0);
  await quiet(backend);
  const ofList = ["P5", "P6", "P7", "P8", "T6", "T7", "T8"];
  expect((await made(backend, u05)).filter((x) => ofList.includes(x.name) && x.pages > 0 && /^\d+$/.test(x.st)).map((x) => x.name)).toEqual(ofList);
  await until(async () => !(await C.locator(".prt-sendpad").innerText()).includes("about"), "the real papers");
  await count(failed, 0);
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
  await until(async () => (await slot("7·05·4 P").inputValue()) === "2" && (await slot("7·05·3 T").inputValue()) === "1", "what is left of the file");
  await count(C.locator(".prt-racks > .boss-say"), 1);
  // One number a slot, saved as it is typed; Next goes to the next slot; the rest is right with one tap.
  await until(async () => (await slot("7·05·6 T").inputValue()) === "1", "a copy in the slot");
  await slot("7·05·6 T").click();
  await C.keyboard.type("4");
  await C.keyboard.press("Enter");
  expect(await C.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("7·05·7 T: copies in the rack");
  await C.keyboard.type("12");
  const have = (u: Id<"units">, k: string, s: number) => backend.t.run(async (ctx) => (await ctx.db.query("sheetRack").collect()).filter((r) => r.u === u && r.k === k && r.s === s).map((r) => [r.have, r.cBy ?? null]));
  await until(async () => JSON.stringify(await have(u05, "T", 7)) === '[[12,"Kavi"]]', "typed and saved with no button");
  expect(await have(u05, "T", 6)).toEqual([[4, "Kavi"]]);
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

  // Unit 6's question book is made again: its practice sheets have other questions or other numbers now. Their copies are said
  // until they are thrown away; its theory sheets are the same ones still.
  await putHallUnit(backend.t, "G7-U06", ONE, { v: 2, names });
  await backend.push();
  const old = C.locator(".boss-say.t-red");
  await contains(old, "7·06: 4 old copies (P1, P2, P3, P4): throw them away. The question book was made again since: other questions or other numbers.");
  await until(async () => (await slot("7·06·2 P").inputValue()) === "0" && (await slot("7·06·2 T").inputValue()) === "1", "its practice slots start at none");
  for (const w of [390, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C)).toBe("");
    await shot(C, `pr25-old-copies-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
  await old.getByRole("button", { name: "Thrown away" }).click();
  await C.waitForTimeout(500);
  await old.getByRole("button", { name: "Sure? Tap again" }).click();
  await count(old, 0);
  expect((await have(u06, "P", 2)).map((r) => r[0])).toEqual([0]);
  expect((await have(u06, "T", 2)).map((r) => r[0])).toEqual([1]);
  await seg(/^To print/).click();
  await textsAre(C.locator(".prt-line .prt-what > b"), ["7·06·1 P", "7·06·2 P", "7·06·3 P", "7·06·4 P"]);
  await quiet(backend);

  // A skill of Unit 6 gets another name on Teach: nothing of it can be printed till its sheet fits again. The page says why.
  await backend.t.run(async (ctx) => {
    const r = (await ctx.db.query("sheetUnits").withIndex("by_unit", (q) => q.eq("unitId", u06)).first())!;
    await ctx.db.patch(r._id, { miss: "Skill 4 changed on Teach: its theory sheet is the old one" });
  });
  await backend.push();
  await contains(C.locator(".prt-stuck"), "7·06 can't be printed now. Skill 4 changed on Teach: its theory sheet is the old one.");
  await contains(C.locator(".prt-sendpad .mnx-who"), "Nothing to print");
  await C.locator(".prt-all").click();
  await contains(C.locator('.prt-line[data-sheet="7·06·2 P"]'), "not now");
  expect(await C.getByRole("button", { name: "7·06·2 P: one copy more" }).isDisabled()).toBe(true);
  for (const w of [390, 320]) {
    await C.setViewportSize({ width: w, height: 740 });
    expect(await fits(C)).toBe("");
    await shot(C, `pr26-stuck-${w}`);
  }
  await C.setViewportSize({ width: 390, height: 844 });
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

test("Where the owner finds the Print page: Dashboard → Management → Print ›, no place on his bar needed; Settings → Roles puts it there (six at most: one goes first)", async () => {
  problems.length = 0;
  const backend = await newClass(null);
  await putHallUnit(backend.t, "G7-U05", [1, 1, 1], { names: SKILLS });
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
  await contains(O.locator(".prt-sendpad .mnx-who"), "7 copies");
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
  await contains(O.locator(".prt-sendpad .mnx-who"), "7 copies");
  await O.setViewportSize({ width: 320, height: 640 });
  expect(await fits(O)).toBe("");
  await shot(O, "rl04-on-his-bar-320");
  await quiet(backend); // the page started the sheets' files
  expect(problems).toEqual([]);
});
