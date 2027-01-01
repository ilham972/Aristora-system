/// <reference types="vite/client" />
// The Correction page with the class of two halls (1 Jan 2027), acted out on one phone: an afternoon of a ticked student whose
// unit's question book is his practice sheets. His seat in the halls says which sheet his name opens; Save tells the corrector
// what to tell him and moves his seat; two strips, the Mixed level, the Types; half marked, gone home, taken back, two correctors,
// another unit, unticked; 390/360/320 px. What the five posts do with it at the same moment: halls.e2e.ts; a ticked student on the
// old pages: sheets.e2e.ts. Made-up sheets only (the repo is public).

import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Put, TapKind } from "../../convex/lib/halls";
import { putHallBook } from "../hallBook";
import { addPerson, OWNER_TOKEN } from "../helpers";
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

async function newClass() {
  const backend = makeBackend(modules);
  await addPerson(backend.t, { name: "Owner", token: OWNER_TOKEN, role: "owner", pages: ["dash", "class", "correction", "fees", "print", "us"] });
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

/** Grade 7 students, signed in (`sheet`: of the class of two halls). */
async function kids(backend: B, names: string[], o: { sheet?: boolean } = {}): Promise<Id<"students">[]> {
  const out: Id<"students">[] = [];
  for (const name of names) {
    const id = await backend.t.mutation(api.students.add, { token: OWNER_TOKEN, name, grade: 7, term: 1 });
    if (o.sheet) await backend.t.mutation(api.sheets.setClass, { token: OWNER_TOKEN, studentIds: [id], on: true });
    await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id, present: true });
    out.push(id);
  }
  return out;
}

test("An afternoon of a ticked student: his seat opens his sheet; after Save, Hall 2 or the next theory sheet, and his seat with it; two strips, the Mixed level, the Types; half marked = amber; the wrong student taken back; two correctors; another unit; unticked; 390/360/320 px", async () => {
  problems.length = 0;
  const backend = await newClass();
  const u05 = await putHallBook(backend.t, "G7-U05");
  const u06 = await putHallBook(backend.t, "G7-U06");
  const u08 = await putHallBook(backend.t, "G7-U08");
  // Units 5 and 6 are in the halls; Unit 8 has its question book and no theory sheets yet.
  await backend.t.run(async (ctx) => {
    for (const unitId of [u05, u06]) {
      await ctx.db.insert("sheetUnits", { unitId, v: 1, n: 3, mix: true, skills: ["அ", "ஆ", "இ"], types: [2, 3, 1], at: 1 });
      await ctx.db.insert("teachStages", { unitId, skills: 3, types: 6, by: "test", updatedAt: 1 });
    }
  });
  const [kumar, mala] = await kids(backend, ["Kumar", "Mala"], { sheet: true });
  const [asha] = await kids(backend, ["Asha"]);
  await backend.t.mutation(api.students.move, { token: OWNER_TOKEN, id: asha, grade: 7, term: 1, stage: "master", unitId: u05 });
  // Kumar's old book of before: Unit 8, one level corrected.
  await backend.t.run(async (ctx) => {
    await ctx.db.patch(kumar, { stage: "master", unitId: u08 });
    await ctx.db.insert("progress", { studentId: kumar, unitId: u08, stage: "master", marks: {}, m: { q: {}, lv: { "1": { done: 1, fixed: 1, got: 9 } } }, startedAt: 1, updatedAt: 1 });
  });
  const rows = (id: Id<"students">) => backend.t.run(async (ctx) => (await ctx.db.query("progress").withIndex("by_student", (q) => q.eq("studentId", id)).collect()).filter((p) => p.stage === "master"));
  const work = async (id: Id<"students">, u: Id<"units">) => (await rows(id)).find((p) => p.unitId === u)?.m ?? null;
  const seat = (id: Id<"students">) => backend.t.run(async (ctx) => (await ctx.db.query("sheetSeats").withIndex("by_sid", (q) => q.eq("sid", id)).first())!);
  let no = 0;
  /** What the teachers of the halls tap on him meanwhile, one after the other. */
  const halls = async (id: Id<"students">, ...taps: (TapKind | Put)[]) => {
    for (const x of taps) {
      const d = await seat(id);
      const key = `halls-tap-${String(++no).padStart(6, "0")}`;
      if (typeof x !== "string") await backend.t.mutation(api.halls.tap, { token: OWNER_TOKEN, sid: id, id: key, o: "put", put: x as never });
      else await backend.t.mutation(api.halls.tap, { token: OWNER_TOKEN, sid: id, id: key, o: x, from: { p: d.p, since: d.since, k: d.k as "S" | "M", s: d.s } });
    }
    await backend.push();
  };
  const F = await phone(backend, "focus");
  const pill = (name: string) => F.locator(".fc-names .fc-nm", { hasText: name });
  const paper = F.locator(".fc-paper");
  const unitsRow = F.locator(".fc-hallrow .fc-bk");
  const unitOn = F.locator(".fc-hallrow .fc-bk.on i");
  const levels = F.locator(".fc-lvbar .fc-lb");
  const line = F.locator(".fc-lvline");
  const go = F.locator(".fc-go");
  const room2 = F.locator(".fc-r2");
  const tap = async (l: L) => {
    await F.waitForTimeout(420);
    await l.click();
  };
  const all = async (n: number) => {
    for (let i = 0; i < n; i++) await tap(go);
    await tap(F.locator(".fc-save"));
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

  // His name: plain. He has no sheet yet: his paper is the unit he was corrected in last (Unit 8, before he was ticked). An
  // ordinary workbook's paper: no Later, no tries, no chart of the old class.
  await visible(pill("Kumar"));
  expect(await pill("Kumar").getAttribute("class")).not.toMatch(/red|amber|nb|\bd\b/);
  await pill("Kumar").click();
  await textsAre(unitsRow.locator("i"), ["5", "6", "8"]);
  await textsAre(unitOn, ["8"]);
  await contains(line, "Level 2·1 · Q5–8 · S2");
  await count(room2, 0); // nobody of the halls is on a sheet
  // He gets Unit 5's first theory sheet and comes to Room 2 with the practice sheet: the old unit's paper, only looked at, is
  // put away, nothing opens by itself, and his name opens his sheet.
  await halls(kumar, "give", "theory", "checked", "sign", "out", "in");
  await contains(room2, "Kumar");
  await contains(F.locator(".page"), "Tap the name on the paper.");
  await tap(pill("Kumar"));
  await textsAre(unitOn, ["5"]);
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
  // Saved: what she tells him stays, his seat is in Hall 2, and no other level opens by itself.
  await visible(toast(F, "Saved: Kumar, Level 1, 6 / 9. 67%: Hall 2 explains. Wrong: Q3, Q4."));
  await contains(F.locator(".fc-hall.no"), "67%: Hall 2 explains. Wrong: Q3, Q4.");
  await inView(F.locator(".fc-hall"));
  await contains(line, "Level 1 · Q1–4 · S1 · corrected 6 / 9");
  await contains(F.locator(".fc-next"), "Nobody else waits in Room 2");
  await count(F.locator(".fc-ts"), 0); // no E, no T
  expect((await work(kumar, u05))?.lv["1"]).toMatchObject({ got: 6 });
  expect(await seat(kumar)).toMatchObject({ s: 1, p: "repair", x: [3, 4], pct: 67 });
  await F.waitForTimeout(3600); // the toast goes, the words stay
  await count(F.locator(".toast"), 0);
  await shot(F, "hl03-saved-wrong-as-it-comes-320");
  await widths("hl03-saved-wrong");

  // Another name, and his again while Hall 2 explains: the same sheet, with its wrong questions.
  await tap(pill("Mala"));
  await contains(line, "Level 1 · Q1–4 · S1 · he is on it now");
  await tap(pill("Kumar"));
  await contains(line, "Level 1 · Q1–4 · S1 · corrected 6 / 9");
  await contains(F.locator(".fc-hall.no"), "Wrong: Q3, Q4.");
  // Signed; then Room 2 with skill 2's sheet, a big one in two strips: the second opens after the first, the words and his
  // seat wait for the last.
  await halls(kumar, "explained", "sign2", "give", "theory", "checked", "sign", "out", "in");
  await tap(pill("Mala"));
  await contains(room2, "Kumar");
  await tap(room2);
  await contains(line, "Level 2·1 · Q5–8 · S2");
  await all(4);
  await visible(toast(F, "Saved: Kumar, Level 2·1, 8 / 8. All right. Now Level 2·2."));
  await contains(line, "Level 2·2 · Q9–10 · S2");
  expect(await seat(kumar)).toMatchObject({ s: 2, p: "hand" });
  await tap(go);
  await contains(F.locator(".fc-ty"), "Types 2, 3");
  await textsAre(F.locator(".fc-plt small"), ["Type 2", "Type 3"]);
  await F.waitForTimeout(3600);
  await widths("hl04-part-types");
  await all(1);
  await contains(F.locator(".fc-hall.ok"), "100%: the next theory sheet.");
  expect(await seat(kumar)).toMatchObject({ s: 2, p: "desk", to: { u: u05, k: "T", s: 3 } });
  await F.waitForTimeout(3600);
  await widths("hl05-saved-right");
  // No signal in the halls: nobody taps that he got sheet 3. He stands here with it all the same: his name opens the first
  // sheet not corrected yet, and the save takes his seat along.
  await tap(pill("Kumar"));
  await contains(line, "Level 3 · Q11–12 · S3");
  await all(2);
  await contains(F.locator(".fc-hall.ok"), "100%: now the Mixed sheet.");
  expect(await seat(kumar)).toMatchObject({ s: 3, p: "desk", to: { u: u05, k: "M", s: 0 } });
  await contains(F.locator(".fc-next"), "Next: Level 4 · Mixed"); // (nobody is on a sheet: her next one is the unit's)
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
  await all(2);
  await contains(F.locator(".fc-hall.no"), "86%: Hall 2 explains. Wrong: Q13.");
  expect(await seat(kumar)).toMatchObject({ k: "M", p: "repair", x: [13], pct: 86 });
  // Hall 2 signs it: the unit is finished.
  await halls(kumar, "explained", "sign2");
  await contains(F.locator(".fc-next"), "Unit 5 finished: its marks");
  await tap(F.locator(".fc-next"));
  await contains(F.locator(".fc-over-k"), "UNIT 5 FINISHED");
  await contains(F.locator(".fc-over"), "Every practice sheet of this unit is corrected.");
  await textsAre(F.locator(".mt-lv > span"), ["Level 1", "Level 2·1", "Level 2·2", "Level 3", "Level 4"]);
  await count(F.locator(".mt-w"), 0);
  await contains(F.locator(".mtable"), "Wrong: Q3, Q4, Q13.");
  await widths("hl08-unit-finished");
  // A sheet opened again from there and changed, as any corrected level: the words are said again, his seat stays, and nobody
  // is asked to put anything right.
  await tap(F.locator(".mt-lv", { hasText: "Level 1" }));
  await contains(line, "Level 1 · Q1–4 · S1 · corrected 6 / 9");
  await contains(F.locator(".fc-hall.no"), "Wrong: Q3, Q4.");
  await contains(F.locator(".fc-sum"), "Corrected before. Tap a question above to change its marks.");
  await tap(F.locator(".fc-strip button").nth(2));
  await tap(F.getByRole("button", { name: "Q3: 2 of 2" }));
  await contains(F.locator(".fc-save"), "Save changes · Kumar · 8 / 9");
  await tap(F.locator(".fc-save"));
  await visible(toast(F, "Changed: Kumar, Level 1, 8 / 9. 89%: Hall 2 explains. Wrong: Q4."));
  await count(F.locator(".fc-warn"), 0);
  expect((await work(kumar, u05))?.lv["1"]).toMatchObject({ got: 8 });
  const done = [u05, "M", "desk", undefined]; // (which unit comes next, the desk sees when it gives him a sheet)
  const his = async () => [(await seat(kumar)).u, (await seat(kumar)).k, (await seat(kumar)).p, (await seat(kumar)).to];
  expect(await his()).toEqual(done);
  await tap(F.locator(".fc-next"));
  await contains(F.locator(".fc-over-k"), "UNIT 5 FINISHED");

  // Every other page leaves him alone: nothing waits on the Correction tab, he is plain on the Class tab.
  await count(F.locator('.tab[aria-label^="Correction"] .tab-badge'), 0);
  await count(F.locator(".fc-grades .gp-badge"), 0);
  // The next unit, from there; half marked: kept, his name amber, that sheet opens first, also once he went home.
  await contains(F.locator(".fc-next"), "Next: Unit 6");
  await tap(F.locator(".fc-next"));
  await textsAre(unitOn, ["6"]);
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
  await textsAre(unitOn, ["8"]);
  await contains(line, "Level 2·1 · Q5–8 · S2");
  await count(F.locator(".fc-lb.fixed"), 1);
  expect(await F.locator(".fc-hallrow").getByRole("button", { name: /^Unit 6 / }).getAttribute("data-u")).toBe("amber");
  expect(await his()).toEqual(done);
  await shot(F, "hl11-another-unit");
  // His card: no room, no moving.
  await F.getByRole("button", { name: "Kumar: his marks and buttons" }).click();
  await contains(F.locator(".book-title"), "Class of two halls");
  await textsAre(F.locator(".sheet .book-acts button"), ["Going home"]);
  await shot(F, "hl12-card");
  await F.locator(".sheet").getByRole("button", { name: "Close" }).click();

  // Saved on the wrong student: Mala is still writing. Taken back within 30 minutes, though she went home and her book left the
  // board with her: her marks are as they were. Her seat could follow only while she was here: the page says where it stands.
  await halls(mala, "give", "theory", "checked", "sign", "out");
  await tap(pill("Mala"));
  await all(4);
  await contains(F.locator(".fc-hall.ok"), "100%: the next theory sheet.");
  expect(await seat(mala)).toMatchObject({ s: 1, p: "desk", to: { k: "T", s: 2 } });
  await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id: mala, present: false });
  await backend.push();
  await contains(paper, "To mark a sheet he left here, tap its unit above.");
  await F.locator(".fc-savedbtn").click();
  await contains(F.locator(".fc-sv").first(), "Mala · L1 · 9 / 9");
  await F.locator(".fc-sv").first().getByRole("button", { name: "Take back" }).click();
  await F.locator(".sheet").getByRole("button", { name: "Take back" }).click();
  await visible(toast(F, "Taken back: Mala's Level 1 is as it was. Tap the right student: these marks go to him. In Halls he waits for 7·05·2 T: put him right there."));
  expect((await work(mala, u05))?.lv["1"]).toBeUndefined();
  await contains(F.locator(".fc-carry"), "Marks taken back from Mala (Q1–4)");
  await F.locator(".fc-carry").getByRole("button", { name: "Drop" }).click();

  // The next class she learns Unit 6's first sheet (put right from her paper): her name opens that unit. Gone home with
  // nothing half marked: her paper says so. A sheet she left is marked from the row, and the line says where her seat is.
  await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id: mala, present: true });
  await halls(mala, { u: u06, k: "S", s: 1, p: "learn" });
  await tap(pill("Asha"));
  await tap(pill("Mala"));
  await textsAre(unitOn, ["6"]);
  await tap(F.getByRole("button", { name: "Mala went home: sign him out" }));
  await contains(paper, "To mark a sheet he left here, tap its unit above.");
  await F.waitForTimeout(3600);
  await widths("hl13-signed-out");
  await tap(F.locator(".fc-hallrow").getByRole("button", { name: /^Unit 5 / }));
  await contains(line, "Level 1 · Q1–4 · S1");
  await visible(F.locator(".fc-out"));
  await all(4);
  await contains(F.locator(".fc-hall.ok"), "100%: the next theory sheet.");
  await contains(F.locator(".fc-warn"), "In Halls he is at 7·06, skill 1: put him right there.");
  await F.waitForTimeout(3600);
  await widths("hl14-seat-elsewhere");
  expect((await work(mala, u05))?.lv["1"]).toMatchObject({ got: 9 });
  await F.getByRole("button", { name: "Sign him in" }).click();
  await count(F.locator(".fc-out"), 0);
  await contains(F.locator(".fc-hall.ok"), "100%: the next theory sheet."); // her paper stays as it was

  // The Class tab: he is plain there after all of it. Unticked: his old book is back on Correction.
  await F.locator(".tabs").getByRole("button", { name: /^Class/ }).click();
  await visible(F.locator(".mg2-p", { hasText: "Kumar" }));
  expect(await F.locator(".mg2-p", { hasText: "Kumar" }).getAttribute("aria-label")).toBe("Kumar: In the class of two halls");
  expect(await F.locator(".mg2-p", { hasText: "Kumar" }).getAttribute("class")).not.toMatch(/h-red|h-amber/);
  await shot(F, "hl15-class-tab");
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
  await shot(F, "hl16-unticked");
  expect(problems).toEqual([]);
});
