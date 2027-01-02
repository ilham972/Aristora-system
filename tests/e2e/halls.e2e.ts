/// <reference types="vite/client" />
// The Halls page (1 Jan 2027, part 2 of the class of two halls), acted out on five simulated phones at once: Desk, Hall 1,
// Room 1, Hall 2, Room 2, each a teacher of her own; the corrector of Room 2 marks on the Correction page, and Save there
// moves the student on. The walks of his SOPs (a new student through a whole unit with its Mixed sheet, wrong questions explained
// and signed, a red sheet, one who stopped in the middle last time), a whole class tapped by all five at the same moment, weak
// data, two phones on one student, two correctors, Undo, Put him right, the rehearsal, and every post on four sizes of phone.
// Made-up sheets only (the repo is public).

import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { MasterData } from "../../convex/lib/book";
import type { Place, Post, Put } from "../../convex/lib/halls";
import type { TheorySkill } from "../../convex/lib/theory";
import { addPerson, OWNER_TOKEN } from "../helpers";
import { putHallUnit } from "../hallUnit";
import { makeBackend, playwright, serveDist } from "./harness";

type Page = import("playwright").Page;
type Browser = import("playwright").Browser;
type L = import("playwright").Locator;

const modules = import.meta.glob("../../convex/**/*.ts");
const SHOTS = process.env.SHOTS ?? resolve("test-results/shots");
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SIZES = [
  [390, 844],
  [375, 667],
  [360, 740],
  [320, 568],
] as const;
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
const TYPES = [2, 1, 3, 4, 2, 1, 1, 1, 1, 1];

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

/** The five who work in the class, each with her own sign-in and the Halls page; the manager also has Fees and Print, whoever corrects the Correction page. */
const TEAM: Record<Post, { name: string; token: string }> = {
  desk: { name: "Dina", token: "dina-halls-token-0123456789abcdefghijklmnop" },
  hall1: { name: "Hema", token: "hema-halls-token-0123456789abcdefghijklmnop" },
  room1: { name: "Eva", token: "eva-halls-token-0123456789abcdefghijklmnopq" },
  hall2: { name: "Hari", token: "hari-halls-token-0123456789abcdefghijklmnop" },
  room2: { name: "Cora", token: "cora-halls-token-0123456789abcdefghijklmnop" },
};
const POST_NAME: Record<Post, string> = { desk: "Desk", hall1: "Hall 1", room1: "Room 1", hall2: "Hall 2", room2: "Room 2" };

/** Words and sums as long as real ones: two parts, a box to fill, the working before the answer. All made up here. */
const LONG: { q: string; a: string }[] = [
  { q: "$12 + 5 × 2$ இன் பெறுமானத்தைக் காண்க.", a: "$5 × 2 = 10$ , $12 + 10 =$ **$22$**" },
  { q: "இடைவெளியை நிரப்புக.   $8 + [ ] = 15$", a: "$8 + [7] = 15$" },
  { q: "ஒரு பெட்டியில் $24$ பேனாக்கள் உள்ளன.\ni. $3$ பெட்டிகளில் எத்தனை பேனாக்கள்?\nii. அவற்றை $8$ பேருக்குச் சமமாகப் பிரித்தால் ஒருவருக்கு எத்தனை?", a: "i. $24 × 3 =$ **$72$**\nii. $72 ÷ 8 =$ **$9$**" },
  { q: "$4730$ ஐக் கிட்டிய நூறுக்கு மட்டந்தட்டுக.", a: "$30$ ஐ விட்டுவிடுக: **$4700$**" },
  { q: "“ஏழாயிரத்து முப்பத்து நான்கு” என்பதை எண்களில் எழுதுக.", a: "$7034$" },
];
const CARD = {
  why: "எண்ணின் கடைசி இரண்டு இலக்கத்தைப் பார்க்க வேண்டும். அது ஐம்பதை விடக் குறைவு என்றால் நூறு மாறாது; ஐம்பது அல்லது அதற்கு மேல் என்றால் ஒரு நூறு கூடும்.",
  good: "முப்பது ஐம்பதை விடக் குறைவு. அதனால் நூறு அப்படியே இருக்கும்.",
  wrong: "“எப்பவும் ஒரு நூறு கூட்டணும்” என்று சொன்னால்",
};
/** The book's answers as its key writes them: one number, a working before it, a fraction, words, two lines. */
const ANSWERS = ["**4700**", "4 × 3 + 2 = 12 + 2 = **14**", "**3/8**", "ஏழாயிரத்து முப்பத்து நான்கு: **7034**"];
const TYPE_NAMES = ["முதலில் பெருக்கல், பின்பு கூட்டல்", "நூறுக்கு மட்டந்தட்டல்", "இடைவெளியை நிரப்புதல்", "சொல்லிலிருந்து எண்"];

type B = ReturnType<typeof makeBackend>;
/** The class: the owner, the five, one made-up unit that is ready for the halls, with words as long as real ones. */
async function newClass(types: number[] = TYPES): Promise<B & { unit: Id<"units"> }> {
  const backend = makeBackend(modules);
  await addPerson(backend.t, { name: "Owner", token: OWNER_TOKEN, role: "owner", pages: ["dash", "halls", "correction", "fees", "print", "us"] });
  await backend.t.mutation(api.setup.ensure, { token: OWNER_TOKEN });
  await backend.t.mutation(api.money.setup, { token: OWNER_TOKEN, fee: 350, paper: 7, start: "today" });
  for (const [post, p] of Object.entries(TEAM)) {
    const corrects = post === "room2" || post === "hall2";
    await addPerson(backend.t, { ...p, tabs: corrects ? ["correction"] : [], can: post === "desk" ? ["halls", "money"] : ["halls"], pages: post === "desk" ? ["halls", "fees", "print"] : corrects ? ["halls", "correction"] : ["halls"] });
  }
  const unit = await putHallUnit(backend.t, "G7-U05", types, { names: SKILLS.slice(0, types.length) });
  await backend.t.run(async (ctx) => {
    for (const r of await ctx.db.query("theorySheets").collect()) {
      const x = r.sheet as TheorySkill;
      const guided = Array.from({ length: types[r.s - 1] * 2 }, (_, i) => ({ type: Math.floor(i / 2) + 1, ...LONG[i % 5] }));
      await ctx.db.patch(r._id, { sheet: { ...x, why: CARD.why, guided, card: { ...x.card, good: CARD.good, wrong: CARD.wrong, ask: x.card.ask.map((a, i) => ({ ...a, ...LONG[[0, 3, 4][i]] })) } } });
    }
    const key = (await ctx.db.query("keys").collect()).find((k) => k.unitId === unit)!;
    await ctx.db.patch(key._id, { answers: key.answers.map((k: { q: number; a?: string }) => (k.a ? { ...k, a: ANSWERS[k.q % 4] } : k)) });
    const tags = (await ctx.db.query("skillTags").collect()).find((k) => k.unitId === unit)!;
    await ctx.db.patch(tags._id, { skills: tags.skills.map((x) => (x.types ? { ...x, types: x.types.map((t, i) => ({ ...t, ta: TYPE_NAMES[i % 4] })) } : x)) });
  });
  return { ...backend, unit };
}

async function phone(backend: B, role: string, token: string, size: { width: number; height: number } = PHONE.viewport): Promise<Page> {
  const ctx = await browser.newContext({ ...PHONE, viewport: size });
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
  // Headless Chrome has no voices: record what the phone would say.
  await ctx.addInitScript(() => {
    const said: string[] = [];
    const none = () => undefined;
    const fake = { speaking: false, pending: false, paused: false, getVoices: () => [], speak: (u: SpeechSynthesisUtterance) => void (u.text.trim() && said.push(u.text)), cancel: none, pause: none, resume: none, addEventListener: none, removeEventListener: none };
    Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
    (window as unknown as { __said: string[] }).__said = said;
  });
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problems.push(`[${role} ${m.type()}] ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`[${role} pageerror] ${e.message}`));
  await page.goto(site.url);
  return page;
}
/** A teacher's phone, at her post. */
async function at(backend: B, post: Post, size?: { width: number; height: number }): Promise<Page> {
  const p = await phone(backend, "halls", TEAM[post].token, size);
  await posts(p).getByRole("button", { name: new RegExp(`^${POST_NAME[post]}`) }).click();
  await until(async () => (await p.locator(".hls-page").getAttribute("data-mode")) === post, `${post} open`);
  return p;
}
const posts = (p: Page) => p.getByRole("navigation", { name: "Posts" });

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
  await until(async () => (seen = (await l.first().innerText()).replace(/\s+/g, " ")).includes(text), `"${text}" in ${l}`).catch((e: Error) => {
    throw new Error(`${e.message}; on screen: ${JSON.stringify(seen)}`);
  });
};
const shot = async (p: Page, name: string, full = false) => {
  await p.waitForTimeout(260);
  return p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: full });
};
const toast = (p: Page, text: string | RegExp) => p.locator(".toast", { hasText: text });
const said = (p: Page) => p.evaluate(() => (window as unknown as { __said: string[] }).__said);

/** Grade 7 students of the class of two halls, signed in. */
async function kids(backend: B, names: string[], o: { grade?: number; here?: boolean } = {}): Promise<Record<string, Id<"students">>> {
  const out: Record<string, Id<"students">> = {};
  for (const name of names) {
    out[name] = await backend.t.mutation(api.students.add, { token: OWNER_TOKEN, name, grade: o.grade ?? 7, term: 1 });
  }
  await backend.t.mutation(api.sheets.setClass, { token: OWNER_TOKEN, studentIds: Object.values(out), on: true });
  if (o.here !== false) for (const id of Object.values(out)) await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id, present: true });
  return out;
}
let tapNo = 0;
/** He is where the paper says, since so many minutes; `x` = his wrong questions, `ty` = the circled Types. */
async function place(backend: B, sid: Id<"students">, put: Omit<Put, "u"> & { u: string }, minutes: number, more: { x?: number[]; pct?: number; ty?: number[]; away?: true; tries?: number; g?: boolean } = {}) {
  await backend.t.mutation(api.halls.tap, { token: OWNER_TOKEN, sid, id: `place-${String(++tapNo).padStart(8, "0")}`, o: "put", put: put as never });
  await backend.t.run(async (ctx) => {
    const d = (await ctx.db.query("sheetSeats").withIndex("by_sid", (q) => q.eq("sid", sid)).first())!;
    const since = Date.now() - minutes * 60_000 - 5000;
    await ctx.db.patch(d._id, { since, q: since, ...(d.dry !== undefined ? { dry: since } : {}), ...more, last: undefined });
  });
}
const seatOf = (backend: B, sid: Id<"students">) => backend.t.run(async (ctx) => (await ctx.db.query("sheetSeats").withIndex("by_sid", (q) => q.eq("sid", sid)).first())!);

const padOf = (p: Page) => p.locator(".hls-pad");
const who = (p: Page) => padOf(p).locator(".mnx-who > b");
const main = (p: Page) => padOf(p).locator(".hls-main");
const alt = (p: Page) => padOf(p).locator(".hls-alt");
const nameOf = (p: Page, name: string) => p.locator(`.hls-page [data-name="${name}"]`);
/** A name that has just walked to another place takes no tap for a moment: tapped again, as a finger does. */
const pick = async (p: Page, name: string) => {
  await until(async () => (await nameOf(p, name).count()) === 1, `${name} once on the page`);
  await until(async () => {
    if ((await nameOf(p, name).getAttribute("aria-pressed")) === "true") return true;
    await nameOf(p, name).click();
    await p.waitForTimeout(120);
    return (await nameOf(p, name).getAttribute("aria-pressed")) === "true";
  }, `${name} picked`);
  await contains(who(p), name);
};
const placeOf = (p: Page, name: string, place: Place) => until(async () => (await nameOf(p, name).getAttribute("data-place")) === place, `${name}: ${place}`);
/** In Room 2 a tap on a name that writes = he came in. */
const comesIn = async (p: Page, name: string) => {
  await until(async () => {
    if ((await nameOf(p, name).getAttribute("data-place")) === "hand") return true;
    await nameOf(p, name).click();
    await p.waitForTimeout(120);
    return (await nameOf(p, name).getAttribute("data-place")) === "hand";
  }, `${name} came in`);
};
/** The big button for him: it says this, and is tapped (after the pad has stood still a moment, as a finger does). */
const does = async (p: Page, name: string, label: string) => {
  await contains(who(p), name);
  await contains(main(p), label);
  await p.waitForTimeout(400);
  await main(p).click();
};

/** Nothing runs off the side; the pad is whole above the tabs; every button on it is big enough for a thumb. */
async function fits(p: Page): Promise<string> {
  // (The phone's own width: `innerWidth` grows with whatever sticks out, and then nothing ever does.)
  return await p.evaluate((w) => {
    const bad: string[] = [];
    if (document.documentElement.scrollWidth > w) {
      const out = [...document.querySelectorAll<HTMLElement>(".hls-page *")].filter((x) => x.getBoundingClientRect().right > w + 0.5 && !x.closest(".hrow"));
      bad.push(`the page is ${document.documentElement.scrollWidth} wide: ${out.slice(-3).map((x) => `${x.className || x.tagName} "${x.textContent?.slice(0, 20)}"`).join(", ")}`);
    }
    for (const x of document.querySelectorAll<HTMLElement>(".hls-page button, .hls-page input, .hls-page .hls-card, .hls-him button")) {
      if (x.closest(".hrow, .prt-units")) continue;
      const r = x.getBoundingClientRect();
      if (r.width > 0 && (r.right > w + 0.5 || r.left < -0.5)) bad.push(`out: ${x.getAttribute("aria-label") ?? x.textContent}`);
    }
    const pad = document.querySelector(".hls-pad");
    const tabs = document.querySelector(".tabs");
    if (pad) {
      const b = pad.getBoundingClientRect();
      const end = tabs ? tabs.getBoundingClientRect().top : window.innerHeight;
      if (b.bottom > end + 0.5) bad.push(`the pad ends ${Math.round(b.bottom - end)} px under the tabs`);
      for (const x of pad.querySelectorAll<HTMLElement>("button")) {
        const r = x.getBoundingClientRect();
        if (r.width < 30 || r.height < 26) bad.push(`small: ${x.getAttribute("aria-label") ?? x.textContent} ${Math.round(r.width)}×${Math.round(r.height)}`);
        for (const y of x.querySelectorAll<HTMLElement>("b, small")) if (y.scrollWidth > y.clientWidth + 1 && getComputedStyle(y).display !== "inline") bad.push(`cut: ${y.textContent}`);
      }
      const stick = document.querySelector(".mnx-stick")!.getBoundingClientRect();
      const room = b.top - stick.bottom;
      if (room < 140) bad.push(`only ${Math.round(room)} px between the posts and the pad`);
    }
    // The five posts stand on one line, whole.
    for (const x of document.querySelectorAll<HTMLElement>(".hls-heads > button")) if (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1 || x.getBoundingClientRect().height > 46) bad.push(`post cut: ${x.textContent}`);
    // A name and what stands under it: whole, and big enough for a thumb.
    for (const x of document.querySelectorAll<HTMLElement>(".hls-t")) {
      const r = x.getBoundingClientRect();
      if (r.width < 48 || r.height < 35) bad.push(`small name: ${x.textContent} ${Math.round(r.width)}×${Math.round(r.height)}`);
      for (const y of x.querySelectorAll<HTMLElement>("b, b > span, small, small > em")) if (y.scrollWidth > y.clientWidth + 1) bad.push(`name cut: ${y.textContent}`);
    }
    return bad.join(" | ");
  }, p.viewportSize()!.width);
}

/**
 * The desk's board: every name once; each under the head of the post that has him, or on that post's ground below the columns;
 * no two on one place; `all` = everybody above the pad, without a scroll.
 */
const boardIsRight = (p: Page, all: boolean): Promise<string> =>
  p.evaluate((all) => {
    const bad: string[] = [];
    const POST: Record<string, string> = { desk: "desk", other: "desk", learn: "hall1", next: "hall1", guided: "hall1", fix: "hall1", rescue: "hall1", first: "room1", room1: "room1", door: "hall2", exam: "hall2", repair: "hall2", back: "hall2", red: "hall2", hand: "room2" };
    const mid = (r: DOMRect) => ({ x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 });
    const inside = (r: DOMRect, m: { x: number; y: number }) => m.x > r.left && m.x < r.right && m.y > r.top && m.y < r.bottom;
    const tiles = [...document.querySelectorAll<HTMLElement>(".hls-board .hls-t")];
    const pad = document.querySelector(".hls-pad")!.getBoundingClientRect().top;
    const seen = new Set<string>();
    for (const t of tiles) {
      const r = t.getBoundingClientRect();
      const name = t.dataset.name ?? "free";
      const post = t.dataset.place ? POST[t.dataset.place] : "room1";
      const on = [...document.querySelectorAll<HTMLElement>(".hls-ground")].filter((g) => inside(g.getBoundingClientRect(), mid(r)));
      if (on.length !== 1 || !on[0].classList.contains(`at-${post}`)) bad.push(`${name} (${t.dataset.place}) stands on ${on.map((g) => g.className).join(", ") || "nothing"}`);
      if (t.dataset.name && seen.has(name)) bad.push(`${name} twice`);
      if (t.dataset.name) seen.add(name);
      if (all && r.bottom > pad + 0.5) bad.push(`${name} under the pad`);
      for (const o of tiles) if (o !== t && inside(o.getBoundingClientRect(), mid(r))) bad.push(`${name} on ${o.dataset.name ?? "free"}`);
    }
    // Each column's ground hangs right under its own head.
    for (const h of document.querySelectorAll<HTMLElement>(".hls-heads > button")) {
      const r = h.getBoundingClientRect();
      const g = document.querySelector<HTMLElement>(`.hls-ground.${[...h.classList].find((c) => c.startsWith("at-"))}`)!.getBoundingClientRect();
      if (Math.abs(g.left - r.left) > 1 || Math.abs(g.right - r.right) > 1 || Math.abs(g.top - r.bottom) > 1) bad.push(`${h.textContent}: its column hangs ${Math.round(g.left - r.left)} px aside, ${Math.round(g.top - r.bottom)} px below`);
    }
    return bad.join(" | ");
  }, all);

const NAMES = ["Asha", "Bala", "Deepa", "Fathima", "Hana", "Ilham K", "Kumar", "Mala", "Nila", "Priya", "Raj", "Sana", "Tharun", "Vimal", "Zara"];

/** Fifteen students all over the halls, some for a while. */
async function fullClass(backend: B & { unit: Id<"units"> }) {
  const u = backend.unit;
  const id = await kids(backend, NAMES);
  const S = (s: number, p: Place, more: Partial<Put> = {}) => ({ u, k: "S" as const, s, p, ...more });
  // Room 1 first: its chairs would fill by themselves.
  await place(backend, id["Ilham K"], S(4, "first"), 3);
  await place(backend, id["Kumar"], S(4, "first"), 2);
  await place(backend, id["Hana"], S(1, "first"), 5);
  await place(backend, id["Fathima"], S(3, "next"), 4);
  await place(backend, id["Asha"], S(3, "desk", { to: { u, k: "T", s: 4 } }), 1);
  await place(backend, id["Bala"], S(2, "learn"), 12);
  await place(backend, id["Deepa"], S(5, "learn"), 23);
  await place(backend, id["Mala"], S(4, "fix"), 3, { ty: [2] });
  await place(backend, id["Nila"], S(4, "rescue"), 4, { ty: [1], tries: 2 });
  await place(backend, id["Priya"], S(3, "door"), 2);
  await place(backend, id["Raj"], S(3, "exam"), 7);
  await place(backend, id["Sana"], S(2, "hand"), 1);
  // (Skill 4's sheet is Q16–20; Q20 is in two parts.)
  await place(backend, id["Tharun"], S(4, "repair"), 3, { x: [17, 20], pct: 64 });
  await place(backend, id["Vimal"], S(4, "back"), 2, { x: [18], pct: 82 });
  await place(backend, id["Zara"], S(4, "red"), 0, { x: [16, 17, 19], pct: 45 });
  return id;
}

test("every post with fifteen students in class, on four sizes of phone", async () => {
  problems.length = 0;
  const backend = await newClass();
  const id = await fullClass(backend);
  const looks = async (p: Page, name: string) => {
    for (const [w, h] of SIZES) {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate(() => window.scrollTo(0, 0));
      await shot(p, `${name}-${w}`);
      if (w === 390 || w === 320) await shot(p, `${name}-${w}-full`, true);
      expect.soft(await fits(p), `${name} at ${w}`).toBe("");
      if (name === "h1-desk") expect.soft(await boardIsRight(p, h > 600), `the board at ${w}`).toBe("");
    }
    await p.setViewportSize(PHONE.viewport);
  };
  for (const post of ["desk", "hall1", "room1", "hall2", "room2"] as const) {
    const p = await at(backend, post);
    await visible(who(p));
    await p.waitForTimeout(300);
    await looks(p, `h1-${post}`);
    if (post === "hall1") {
      // Hana has waited longest for signature 2: every answer of her guided questions.
      await contains(who(p), "Hana");
      await contains(p.locator(".hls-head"), "Hana waits for signature 2");
      await contains(p.locator(".hls-card"), "Guided questions: every answer");
      await p.locator(".hls-card").scrollIntoViewIfNeeded();
      await shot(p, "h1-hall1-answers");
    }
    if (post === "hall2") {
      // His wrong questions with their Types and big answers; a red sheet.
      await pick(p, "Tharun");
      await contains(p.locator(".hls-card"), "Q17");
      await looks(p, "h1-hall2-wrong");
      await pick(p, "Zara");
      await contains(p.locator(".hls-card"), "A red sheet, 45%: don't explain");
      await looks(p, "h1-hall2-red");
    }
    if (post === "room2") {
      // After a red sheet: his wrong questions again, right there, big answers; one is still wrong.
      await place(backend, id.Sana, { u: backend.unit, k: "S", s: 4, p: "hand", back: true }, 1, { x: [16, 18, 20], pct: 36 });
      await backend.push();
      await pick(p, "Sana");
      await visible(p.getByRole("list", { name: "Sana's wrong questions again" }));
      await p.getByRole("button", { name: "Question 18: right now" }).click();
      await contains(main(p), "1 still wrong");
      await looks(p, "h1-room2-again");
    }
    await p.context().close();
  }
  // A phone at Room 2 that may not correct says who can.
  const h = await at(backend, "room2").then(async (p) => (await p.context().close(), phone(backend, "halls", TEAM.hall1.token)));
  await place(backend, id.Raj, { u: backend.unit, k: "S", s: 3, p: "hand" }, 2);
  await backend.push();
  await posts(h).getByRole("button", { name: /^Room 2/ }).click();
  await pick(h, "Raj");
  await contains(h.locator(".hls-none"), "A practice sheet is marked on the Correction page, not on this phone. Who can: Cora, Hari, Owner.");
  expect(await main(h).isDisabled()).toBe(true);
  await looks(h, "h1-room2-cannot");
  expect(problems).toEqual([]);
});

// ---------------------------------------------------------------- the four walks

type Five = Record<Post, Page>;
const five = async (backend: B): Promise<Five> => ({ desk: await at(backend, "desk"), hall1: await at(backend, "hall1"), room1: await at(backend, "room1"), hall2: await at(backend, "hall2"), room2: await at(backend, "room2") });
/** Every name once on a phone, and every phone says the same about him: nobody is in two places. */
async function oneplace(P: Five, names: string[]) {
  const seen = async () => {
    const all: Record<string, string[]> = {};
    for (const [post, p] of Object.entries(P)) {
      const here = await p.locator(".hls-page .hls-t[data-name]").evaluateAll((xs) => xs.map((x) => [(x as HTMLElement).dataset.name!, (x as HTMLElement).dataset.place!] as const));
      const twice = here.map((x) => x[0]).filter((n, i, a) => a.indexOf(n) !== i);
      if (twice.length) return `${twice.join(", ")} twice on ${post}`;
      if (post === "desk" && JSON.stringify(here.map((x) => x[0]).sort()) !== JSON.stringify([...names].sort())) return `the desk shows ${here.map((x) => x[0]).join(", ")}`;
      const wrong = post === "desk" ? await boardIsRight(p, false) : "";
      if (wrong) return wrong;
      for (const [n, place] of here) (all[n] ??= []).push(place);
    }
    const bad = Object.entries(all).filter(([, places]) => new Set(places).size > 1);
    return bad.map(([n, places]) => `${n}: ${places.join(" / ")}`).join("; ");
  };
  let last = "";
  await until(async () => (last = await seen()) === "", "every name in one place").catch(() => {
    throw new Error(`A name in two places: ${last}`);
  });
}
const hears = async (p: Page, words: string | RegExp) => {
  await until(async () => (await said(p)).some((x) => (typeof words === "string" ? x === words : words.test(x))), `the phone says "${words}"`).catch(async (e: Error) => {
    throw new Error(`${e.message}; it said ${JSON.stringify(await said(p))}`);
  });
};
/** One of her lists, by its key (`groupsOf`): who is on it, in its order. */
const namesIn = async (p: Page, key: string, list: string[]) => {
  let seen: string[] = [];
  await until(async () => JSON.stringify((seen = await p.locator(`.hls-page .hls-t[data-list="${key}"]`).evaluateAll((xs) => xs.map((x) => (x as HTMLElement).dataset.name!)))) === JSON.stringify(list), `${list.join(", ")} on the list ${key}`).catch((e: Error) => {
    throw new Error(`${e.message}; on screen: ${seen.join(", ")}`);
  });
};
/** Whose turn it is for Room 1, as the number on his name says. */
const turnOf = (p: Page, name: string) => nameOf(p, name).locator(".hls-turn");
/** The Correction page with his sheet open: every question has its full marks but these (nothing right), saved; what she reads then. */
const marksSheet = async (p: Page, wrong: (from: number, to: number) => number[], words: string | ((x: number[], mixed: boolean) => string)) => {
  const line = await until1(p.locator(".fc-lvline"), /Q\d+/);
  const [from, to] = /Q(\d+)[–-](\d+)/.exec(line)!.slice(1).map(Number);
  const x = wrong(from, to);
  for (let q = from; q <= to; q++) {
    await until(async () => (await p.locator(".fc-qn").innerText()).replace(/\D/g, "") === String(q), `Q${q} on the card`).catch(async (e) => {
      await shot(p, "h-stuck");
      throw e;
    });
    await count(p.getByText("Loading the answer…"), 0);
    await p.waitForTimeout(390);
    const parts = x.includes(q) ? await p.getByRole("button", { name: /^Part \w+: 0 of/ }).all() : [];
    for (const one of parts) await one.click();
    if (parts.length) await p.waitForTimeout(390);
    await (x.includes(q) && !parts.length ? p.getByRole("button", { name: `Q${q}: 0 of 2` }) : p.locator(".fc-go")).click();
  }
  await p.waitForTimeout(390);
  await p.locator(".fc-save").click();
  await contains(p.locator(".fc-hall"), typeof words === "string" ? words : words(x, / Mixed/.test(line)));
};
/** The text of a line once it says this. */
const until1 = async (l: L, what: RegExp): Promise<string> => {
  let seen = "";
  await until(async () => what.test((seen = (await l.first().innerText()).replace(/\s+/g, " "))), `${what} in ${l}`);
  return seen;
};
const toHalls = async (p: Page) => {
  await p.locator(".tabs .tab.halls").click();
  await visible(p.locator(".hls-page"));
};
/** Room 2: he comes in, "Correct ›", his sheet on the Correction page, saved, and back to the post. */
const corrects = async (p: Page, name: string, wrong: number[], words: string, sheet: string) => {
  await comesIn(p, name);
  await contains(main(p), sheet);
  await does(p, name, "Correct ›");
  await contains(p.locator(".fc-names .fc-nm.on"), name);
  await marksSheet(p, () => wrong, words);
  await toHalls(p);
};

test("the walks of the SOPs on five phones at once: a new student through a whole unit with its Mixed sheet, wrong ones explained and signed, a red sheet, one who stopped in the middle last time", async () => {
  problems.length = 0;
  // Skill 1: Q1–5, skill 2: Q6–10, skill 3: Q11–15, Mixed: Q16–17.
  const backend = await newClass([2, 1, 3]);
  // Deepa was here before: signed by Room 1, her guided questions still open, when the class ended.
  const last = await kids(backend, ["Deepa"]);
  await place(backend, last.Deepa, { u: backend.unit, k: "S", s: 2, p: "guided" }, 30);
  await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id: last.Deepa, present: false });
  const id = await kids(backend, ["Asha", "Bala", "Chitra"]);
  const P = await five(backend);
  const { desk: D, hall1: H1, room1: R1, hall2: H2, room2: R2 } = P;
  await oneplace(P, ["Asha", "Bala", "Chitra"]);

  // Walk 4 begins at the desk: + Sign in, and she goes on where she stopped, her minutes from now.
  await D.getByRole("button", { name: /^Attendance/ }).last().click();
  await D.locator(".att-sheet, .sheet").getByRole("button", { name: /Deepa/ }).first().click();
  await D.locator(".sheet").getByRole("button", { name: "Close" }).first().click();
  await oneplace(P, ["Asha", "Bala", "Chitra", "Deepa"]);
  expect(await nameOf(D, "Deepa").getAttribute("aria-label")).toBe("Deepa: signed by Room 1, at his guided questions · just now");

  // Walk 1: Asha is new: her first theory sheet.
  await contains(D.locator(".hls-head"), "3 without work");
  await contains(alt(D), "All 3 given");
  await contains(padOf(D), "new");
  await shot(D, "h2-01-desk-start");
  await does(D, "Asha", "Give 7·05·1 T");
  await contains(padOf(D).locator(".hls-last"), "Asha: sheet given · learning his theory sheet");
  await namesIn(H1, "learn", ["Asha"]);

  // Bala and Chitra came with a sheet from the paper days: put right, once each.
  for (const n of ["Bala", "Chitra"]) {
    await pick(D, n);
    await padOf(D).getByRole("button", { name: new RegExp(`^More about ${n}`) }).click();
    const S = D.locator(".hls-him");
    await S.getByRole("button", { name: "Theory sheet, skill 1" }).click();
    if (n === "Bala") await shot(D, "h2-02-put-right");
    await S.getByRole("button", { name: "Learning it" }).click();
    await count(S, 0);
    await contains(padOf(D).locator(".hls-last"), `${n}: put right · learning his theory sheet`);
  }
  await contains(D.locator(".hls-head"), "All 4 have work");

  // Hall 1: Bala has both done at once, and she signs his guided questions; the chairs are free, so he is called before anybody sends him.
  await pick(H1, "Bala");
  await contains(main(H1), "Theory is done");
  await contains(alt(H1), "Signature 2");
  await alt(H1).click();
  await hears(D, "Bala, Room 1.");
  await hears(R1, "Bala is coming to you.");
  await contains(R1.locator(".hls-seat"), "talks Bala");
  await pick(H1, "Chitra");
  await does(H1, "Chitra", "Theory is done");
  await hears(D, "Bala and Chitra, Room 1."); // a moment after his: both names, or his would be cut off
  await count(R1.locator(".hls-seat"), 2);
  // Never the same question: one has A, the other B.
  const letter = (n: string) => R1.locator(`.hls-seat[aria-label="${n} in Room 1"] .hls-abc .on`);
  await contains(letter("Bala"), "A");
  await contains(letter("Chitra"), "B");
  expect(await R1.locator('.hls-seat[aria-label="Chitra in Room 1"]').getByRole("button", { name: "Question A: the other one has it" }).isDisabled()).toBe(true);
  // His answer and the why are open; of her only the question, until he leaves.
  await count(R1.locator('.hls-seat[aria-label="Bala in Room 1"] .hls-why > p'), 3);
  await count(R1.locator('.hls-seat[aria-label="Chitra in Room 1"] .hls-why'), 0);
  // As many Types to circle as the skill has.
  await count(R1.locator(".hls-types button"), 3);
  await shot(R1, "h2-04-room1");
  await pick(H1, "Asha");
  await does(H1, "Asha", "Theory is done");
  await contains(turnOf(D, "Asha"), "1"); // both chairs are taken: hers is the next one free
  await oneplace(P, ["Asha", "Bala", "Chitra", "Deepa"]);

  // Room 1: Bala is signed; Asha gets his chair. Chitra: Type 2 circled.
  await does(R1, "Bala", "Signature 1");
  await hears(D, /\bAsha, Room 1\.$/);
  await placeOf(D, "Asha", "room1");
  await count(D.locator(".hls-turn:visible").and(D.locator(".hls-t *")), 0); // nobody waits for a chair
  await contains(who(R1), "Chitra");
  await R1.waitForTimeout(400);
  await padOf(R1).getByRole("button", { name: /^Not yet: circle Type 2/ }).click();
  await namesIn(H1, "fix", ["Chitra"]);
  await contains(who(R1), "Asha");
  await contains(main(R1), "first his guided questions");
  await does(R1, "Asha", "Signature 1");
  await contains(R1.locator(".hls-none"), "Both chairs are free.");
  await contains(R1.locator(".hls-head"), "Nobody waits: walk in Hall 1");

  // Hall 2's door: both signatures are on Bala's theory sheet, one sheet for the other.
  await contains(H2.locator(".hls-head"), "1 at your table");
  await contains(H2.locator(".hls-card"), "Are both signatures on his theory sheet, 1 and 2?");
  await namesIn(H2, "coming", ["Deepa", "Asha"]);
  await shot(H2, "h2-05-door");
  await contains(main(H2), "both signatures are there");
  await does(H2, "Bala", "Give 7·05·1 P");
  // Walk 4: Deepa has finished hers. She stands beside her with the answers, and signs.
  await pick(H1, "Deepa");
  await contains(H1.locator(".hls-card"), "Guided questions: every answer");
  await count(H1.locator(".hls-keys li"), 2);
  await shot(H1, "h2-05-signature-2");
  await does(H1, "Deepa", "Signature 2");
  await does(H2, "Deepa", "Give 7·05·2 P");
  await namesIn(H2, "exam", ["Bala", "Deepa"]);
  // Asha raises her sheet again: the manager taps it, she waits without work, and Hall 1 has her at once. A mistake is left:
  // she goes on with it, raises it once more, and it is signed.
  await pick(D, "Asha");
  await does(D, "Asha", "Guided questions done");
  await contains(D.locator(".hls-head"), "1 without work · Asha just now, Hall 1");
  await contains(H1.locator(".hls-head"), "Asha waits for signature 2");
  await contains(R1.locator(".hls-head"), "1 waits for signature 2: help there");
  await contains(who(H1), "Asha");
  await namesIn(H1, "sign", ["Asha"]);
  await contains(alt(H1), "Still mistakes");
  await H1.waitForTimeout(400);
  await alt(H1).click();
  await contains(D.locator(".hls-head"), "All 4 have work");
  await pick(D, "Asha");
  await does(D, "Asha", "Guided questions done");
  await does(H1, "Asha", "Signature 2");
  await does(H2, "Asha", "Give 7·05·1 P");
  await oneplace(P, ["Asha", "Bala", "Chitra", "Deepa"]);
  await contains(R2.locator(".hls-head"), "3 still writing: tap his name when he comes in");

  // Walk 2: one wrong. He comes in, his sheet opens on the Correction page, its save sends him to Hall 2.
  await comesIn(R2, "Bala");
  await contains(main(R2), "7·05·1 P");
  await shot(R2, "h2-06-room2-correct");
  await does(R2, "Bala", "Correct ›");
  await contains(R2.locator(".fc-names .fc-nm.on"), "Bala");
  await contains(R2.locator(".fc-lvline"), "Level 1 · Q1–5 · S1");
  await shot(R2, "h2-07-correction");
  await marksSheet(R2, () => [3], "82%: Hall 2 explains. Wrong: Q3.");
  await contains(R2.locator(".fc-next"), "Nobody else waits in Room 2");
  await contains(H2.locator(".hls-card"), "His wrong questions");
  await contains(H2.locator(".hls-card"), "Q3");
  await shot(H2, "h2-08-wrong");
  // Deepa comes to Room 2 meanwhile, tapped in at the other phone: the corrector stays on her page, the next one a tap away.
  await posts(H2).getByRole("button", { name: /^Room 2/ }).click();
  await comesIn(H2, "Deepa");
  await contains(R2.locator(".fc-r2"), "Deepa");
  await contains(R2.locator(".fc-next"), "Next: Deepa");
  await shot(R2, "h2-09-next-in-room2");
  await posts(H2).getByRole("button", { name: /^Hall 2/ }).click();
  await R2.waitForTimeout(800);
  await R2.locator(".fc-next").click();
  await contains(R2.locator(".fc-names .fc-nm.on"), "Deepa");
  await contains(R2.locator(".fc-lvline"), "Level 2 · Q6–10 · S2"); // her seat's sheet, though level 1 was never corrected here
  await marksSheet(R2, () => [], "100%: the next theory sheet.");
  await toHalls(R2);

  await pick(H2, "Bala");
  await does(H2, "Bala", "Explained");
  await pick(H2, "Bala");
  await contains(H2.locator(".hls-card"), "He does them again, alone");
  await does(H2, "Bala", "Practice sheet signed");
  await pick(D, "Bala");
  await contains(padOf(D), "7·05·1 ✓");
  await does(D, "Bala", "Give 7·05·2 T");
  // Walk 4 ends: 100%, straight to the desk.
  await does(D, "Deepa", "Give 7·05·3 T");

  // Walk 3: Chitra comes back from her repair: First at once, a question of the circled Type, her second try.
  await pick(H1, "Chitra");
  await contains(H1.locator(".hls-card"), "The circled Type");
  await contains(H1.locator(".hls-card"), "Type 2 நூறுக்கு மட்டந்தட்டல்");
  await does(H1, "Chitra", "Raised again");
  await contains(R1.locator(".hls-seat"), "2nd try · Type 2");
  await contains(main(R1), "first his guided questions"); // she had not finished them
  await does(R1, "Chitra", "Signature 1");
  await pick(H1, "Chitra");
  await does(H1, "Chitra", "Signature 2");
  // The app says signature 2, his sheet doesn't: back to Hall 1, where she waits for it, and signs.
  await contains(who(H2), "Chitra");
  await contains(alt(H2), "No signature 2");
  await H2.waitForTimeout(400);
  await alt(H2).click();
  await contains(padOf(H1).locator(".hls-state"), "waiting for signature 2 in Hall 1");
  await does(H1, "Chitra", "Signature 2");
  await does(H2, "Chitra", "Give 7·05·1 P");
  // Three wrong, 45%: the words are red and say what to write.
  await corrects(R2, "Chitra", [1, 2, 4], "RED, 45%: write RED on his sheet. Wrong: Q1, Q2, Q4. To Hall 2.", "7·05·1 P");
  await contains(H2.locator(".hls-card"), "A red sheet, 45%: don't explain");
  await contains(H2.locator(".hls-card"), "circle Type 1 and 2 on his theory sheet and give it back");
  await shot(H2, "h2-10-red");
  await does(H2, "Chitra", "Theory sheet back");
  await pick(H1, "Chitra");
  await contains(padOf(H1).locator(".hls-state"), "repairing Type 1 and 2");
  await does(H1, "Chitra", "Raised again");
  await contains(R1.locator(".hls-seat"), "after a red sheet · Type 1, 2");
  await does(R1, "Chitra", "Signature 1");
  // Her own practice sheet again: the wrong questions, alone, are her exam now. Room 2 taps what is still wrong, right there.
  await contains(H2.locator(".hls-card"), "Signature 1 is new");
  await contains(H2.locator(".hls-card"), "Q1, Q2, Q4 again, alone");
  await does(H2, "Chitra", "His sheet given back");
  await comesIn(R2, "Chitra");
  await visible(R2.getByRole("list", { name: "Chitra's wrong questions again" }));
  await count(padOf(R2).locator(".hls-squares button"), 3);
  await contains(main(R2), "All right now");
  await R2.getByRole("button", { name: "Question 4: right now" }).click(); // on the answer itself …
  await padOf(R2).getByRole("button", { name: "Question 1 is still wrong" }).click(); // … or on its square
  await padOf(R2).getByRole("button", { name: "Question 1 is still wrong" }).click(); // (right after all)
  await shot(R2, "h2-11-again");
  await does(R2, "Chitra", "1 still wrong");
  await contains(H2.locator(".hls-card"), "Q4");
  await H2.waitForTimeout(400);
  await contains(alt(H2), "Signed");
  await alt(H2).click(); // explained and signed in one
  await does(D, "Chitra", "Give 7·05·2 T");

  // Walk 1 goes on through the unit: 100% three times, then the Mixed sheet from Hall 2's own rack, and the unit is finished.
  await corrects(R2, "Asha", [], "100%: the next theory sheet.", "7·05·1 P");
  for (const s of [2, 3]) {
    await does(D, "Asha", `Give 7·05·${s} T`);
    await pick(H1, "Asha");
    await H1.waitForTimeout(400);
    await alt(H1).click(); // Signature 2
    await contains(main(R1), "to Hall 2");
    await does(R1, "Asha", "Signature 1");
    await pick(H2, "Asha");
    await does(H2, "Asha", `Give 7·05·${s} P`);
    await corrects(R2, "Asha", [], s === 3 ? "100%: now the Mixed sheet." : "100%: the next theory sheet.", `7·05·${s} P`);
  }
  await pick(D, "Asha");
  await contains(main(D), "the unit's last sheet");
  await does(D, "Asha", "To Hall 2: 7·05 Mixed");
  await pick(H2, "Asha");
  await contains(H2.locator(".hls-card"), "He writes it alone, like an exam.");
  await shot(H2, "h2-12-mixed-door");
  await does(H2, "Asha", "Give 7·05 Mixed");
  await contains(nameOf(H2, "Asha"), "Mix");
  await comesIn(R2, "Asha");
  await does(R2, "Asha", "Correct ›");
  await contains(R2.locator(".fc-lvline"), "Level 4 · Q16–17 · Mixed");
  // Both of its questions have nothing right: explained one by one, never red.
  await marksSheet(R2, () => [16, 17], "0%: Hall 2 explains. Wrong: Q16, Q17.");
  await pick(H2, "Asha");
  await contains(H2.locator(".hls-card"), "S1 · Type 1");
  await shot(H2, "h2-13-mixed-wrong");
  await does(H2, "Asha", "Explained");
  await pick(H2, "Asha");
  await does(H2, "Asha", "Mixed sheet signed");
  await pick(D, "Asha");
  await contains(padOf(D), "7·05 finished");
  await contains(main(D), "Other work");
  await contains(main(D), "no sheet left for him in the app");
  await shot(D, "h2-14-unit-finished");
  await does(D, "Asha", "Other work");
  await contains(D.locator(".hls-head"), "All 4 have work");
  await toHalls(R2);
  await oneplace(P, ["Asha", "Bala", "Chitra", "Deepa"]);

  // What the walks left behind: every skill's story, true to what was tapped.
  const runs = await backend.t.run(async (ctx) => await ctx.db.query("sheetRuns").collect());
  const of = (n: string, k: "S" | "M", s: number) => runs.find((r) => r.sid === ({ ...id, ...last } as Record<string, string>)[n] && r.k === k && r.s === s)!;
  const any = expect.any(Number);
  expect(of("Bala", "S", 1)).toMatchObject({ x: [3], pct: 82, tries: 0, reds: 0, sig1: any, sig2: any, sig3: any, done: any });
  expect(of("Chitra", "S", 1)).toMatchObject({ x: [1, 2, 4], pct: 45, again: [4], tries: 1, reds: 1, done: any });
  expect(of("Asha", "S", 2)).toMatchObject({ x: [], pct: 100, done: any });
  expect(of("Asha", "M", 0)).toMatchObject({ x: [16, 17], pct: 0, reds: 0, done: any });
  expect(of("Deepa", "S", 2).ev.map((e) => e.o)).toEqual(["put", "home", "here", "checked", "out", "in", "marks"]);
  for (const p of Object.values(P)) expect(await p.locator(".toast.error").count()).toBe(0);
  expect(problems).toEqual([]);
});

// ---------------------------------------------------------------- all five tapped at the same moment

/** Always the same number for the same words, 0 to 99: how a student does on a paper. */
const luck = (words: string) => [...words].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % 100;
/** His wrong questions on the sheet that runs from … to …: mostly none, now and then one, now and then three (a red sheet; of the Mixed sheet both). */
const wrongs = (name: string, from: number, to: number): number[] => {
  const n = luck(`${name} sheet ${from}`);
  return (n < 50 ? [] : n < 75 ? [from + (n % Math.min(4, to - from + 1))] : [from, from + 1, from + 2]).filter((q) => q <= to);
};
/** After a red sheet, his own sheet a second time: what is still wrong. */
const still = (name: string, from: number): number[] => (luck(`${name} sheet ${from} again`) < 50 ? [] : [from + 1]);

test("a class of eight through a whole unit, all five phones tapped by their own teachers at the same moment: everybody finishes, no tap is lost, the racks are right", async () => {
  problems.length = 0;
  // Skill 1: Q1–5, skill 2: Q6–10, Mixed: Q11–12.
  const backend = await newClass([2, 3]);
  const names = ["Asha", "Bala", "Chitra", "Deepa", "Hana", "Kumar", "Raj", "Zara"];
  const id = await kids(backend, names);
  const u = backend.unit;
  await backend.t.mutation(api.sheets.count, { token: OWNER_TOKEN, items: ([["T", 1], ["T", 2], ["P", 1], ["P", 2], ["M", 0]] as const).map(([k, s]) => ({ u, k, s, n: 20 })) });
  const P = await five(backend);
  let taps = 0;
  const refused: string[] = [];
  let over = false;
  const word = async (l: L) => ((await l.textContent({ timeout: 400 }).catch(() => "")) ?? "").trim();
  const placeNow = async (p: Page, name: string) => (await nameOf(p, name).getAttribute("data-place", { timeout: 300 }).catch(() => null)) as Place | null;
  /** One teacher: looks, thinks a moment, taps; what the app refuses is written down. */
  const works = async (post: Post, turn: (p: Page, name: string, label: string) => Promise<boolean>) => {
    const p = P[post];
    while (!over) {
      const name = await word(who(p));
      const label = await word(main(p));
      const did = await turn(p, name, label).catch(() => false);
      if (did) taps++;
      for (const x of await p.locator(".toast.error").allInnerTexts()) {
        refused.push(`${post}: ${x}`);
        await p.locator(".toast.error").first().click({ timeout: 300 }).catch(() => undefined);
      }
      await p.waitForTimeout(did ? 60 : 120);
    }
  };
  /** The big button, once the pad has stood still for him. */
  const press = async (p: Page, name: string, label: string): Promise<boolean> => {
    await p.waitForTimeout(370);
    if ((await word(who(p))) !== name || (await word(main(p))) !== label || (await main(p).isDisabled())) return false;
    await main(p).click({ timeout: 500 });
    return true;
  };
  /** Somebody in her lists, picked by hand (moved by another phone meanwhile: the button leads to that post, and she stays at hers). */
  const take = async (p: Page, places: Place[]): Promise<boolean> => {
    const all = await p.locator(".hls-page .hls-t[data-name]").evaluateAll((xs) => xs.map((x) => ({ n: (x as HTMLElement).dataset.name!, p: (x as HTMLElement).dataset.place! })));
    const one = all.find((x) => places.includes(x.p as Place));
    if (!one) return false;
    await nameOf(p, one.n).click({ timeout: 500 });
    await p.waitForTimeout(60);
    const [name, label] = [await word(who(p)), await word(main(p))];
    return name === one.n && !/›/.test(label) && !(await main(p).isDisabled()) && (await main(p).click({ timeout: 500 }).then(() => true));
  };
  const openName = async (p: Page) => ((await p.locator(".fc-names .fc-nm.on").getAttribute("aria-label", { timeout: 8000 })) ?? "").split(":")[0];
  /** Cora on the Correction page: the sheet that is open, then whoever waits in Room 2 by then, one after the other; then back to her post. */
  const sheets = async (p: Page) => {
    for (let name = await openName(p); ; ) {
      await marksSheet(p, (from, to) => wrongs(name, from, to), (x, mixed) => (!x.length ? "100%: " : x.length > 2 && !mixed ? "RED, 45%: " : `%: Hall 2 explains. Wrong: ${x.map((q) => `Q${q}`).join(", ")}.`));
      taps++;
      if (!/^Next: /.test(await word(p.locator(".fc-next")))) return await toHalls(p);
      await p.waitForTimeout(700);
      await p.locator(".fc-next").click();
      const before = name;
      await until(async () => (name = await openName(p)) !== before, `the next sheet after ${before}'s is open`);
    }
  };
  const began = Date.now();
  let broken = "";
  const teachers = Promise.all([
    // The manager also taps a sheet raised again; now and then the Hall 1 teacher is there before her.
    works("desk", async (p, name, label) => (/^(Give|To Hall 2|Other work)/.test(label) ? await press(p, name, label) : await take(p, ["next"]))),
    works("hall1", async (p, name, label) => (/^(Sat with him|Signature 2)/.test(label) ? await press(p, name, label) : await take(p, ["learn", "guided", "fix", "next"]))),
    works("room1", async (p, name, label) => {
      if (!label.startsWith("Signature 1")) return false;
      const card = await word(p.locator(`.hls-seat[aria-label="${name} in Room 1"] .hls-who`));
      // Now and then a "why" that is not right yet: a Type circled, at most twice.
      const again = !/3rd try/.test(card) && luck(`${name} ${card} why`) < 30;
      if (!again) return await press(p, name, label);
      await p.waitForTimeout(370);
      if ((await word(who(p))) !== name) return false;
      await padOf(p).getByRole("button", { name: /^Not yet: circle Type 1/ }).click({ timeout: 500 });
      return true;
    }),
    works("hall2", async (p, name, label) => (["door", "repair", "red"].includes((await placeNow(p, name)) ?? "") ? await press(p, name, label) : await take(p, ["back"]))),
    works("room2", async (p, name, label) => {
      if ((await placeNow(p, name)) !== "hand") return await take(p, ["exam"]).then(() => false);
      if (label.startsWith("Correct ›")) {
        if (!(await press(p, name, label))) return false;
        await sheets(p).catch((e: Error) => {
          broken ||= e.message;
          over = true;
        });
        return true;
      }
      // After a red sheet: his own sheet, what is still wrong, right here.
      const mine = names.includes(name) ? (await padOf(p).locator(".hls-squares button").allInnerTexts()).map(Number) : [];
      for (const q of still(name, mine[0])) await padOf(p).getByRole("button", { name: `Question ${q} is still wrong` }).click({ timeout: 500 });
      return await press(p, name, await word(main(p)));
    }),
  ]);
  const seats = () => backend.t.run(async (ctx) => await ctx.db.query("sheetSeats").collect());
  const finished = async () => (await seats()).every((x) => x.p === "other" && x.k === "M");
  await until(async () => over || (await finished()), "everybody finished the unit and does other work", 400_000).catch((e: Error) => void (broken ||= e.message));
  over = true;
  await teachers;
  if (broken) {
    for (const [post, p] of Object.entries(P)) await shot(p, `h3-stuck-${post}`);
    throw new Error(`${broken}: ${(await seats()).map((x) => `${x.name} ${x.k}${x.s} ${x.p}`).join(", ")}; refused: ${refused.join(" | ")}`);
  }
  console.log(`${taps} taps in ${Math.round((Date.now() - began) / 1000)} s; refused: ${refused.join(" | ") || "none"}`);

  // Nobody was refused for nothing: only a tap whose student another phone had just moved.
  for (const x of refused) expect(x).toMatch(/ by now /);
  await oneplace(P, names);
  await contains(P.desk.locator(".hls-head"), "All 8 have work"); // (the next unit is not ready for the halls: past papers)
  const runs = await backend.t.run(async (ctx) => await ctx.db.query("sheetRuns").collect());
  let reds = 0;
  for (const n of names) {
    for (const [s, from, to] of [[1, 1, 5], [2, 6, 10], [0, 11, 12]] as const) {
      const r = runs.find((x) => x.sid === id[n] && x.k === (s ? "S" : "M") && x.s === s)!;
      const x = wrongs(n, from, to);
      const red = s > 0 && x.length > 2;
      if (red) reds++;
      const again = red ? still(n, from) : undefined;
      // What Cora marked on his sheet is his, and no one else's; each signature is there when it was due.
      expect([n, s, r.x, r.pct, r.reds, r.again]).toEqual([n, s, x, s ? [100, 82, 0, 45][x.length] : [100, 50, 0][x.length], red ? 1 : 0, again]);
      expect([n, s, !!r.sig1, !!r.sig2, !!r.sig3, !!r.done]).toEqual([n, s, s > 0, s > 0, red ? again!.length > 0 : x.length > 0, true]);
    }
  }
  expect(reds).toBeGreaterThan(0); // the walk had red sheets in it
  // Every sheet left its rack once: a red one's theory sheet and practice sheet are his own.
  const left = await backend.t.run(async (ctx) => await ctx.db.query("sheetRack").collect());
  expect(Object.fromEntries(left.map((r) => [`${r.k}${r.s || ""}`, 20 - r.have]))).toEqual({ T1: 8, T2: 8, P1: 8, P2: 8, M: 8 });
  // The same saves are his workbook's marks: every level of the unit, with the marks that sent him on.
  const books = await backend.t.run(async (ctx) => (await ctx.db.query("progress").collect()).filter((w) => w.unitId === u && w.stage === "master"));
  for (const n of names) {
    const lv = books.find((w) => w.studentId === id[n])!.m!.lv;
    expect([n, ...["1", "2", "3"].map((k) => lv[k]?.got)]).toEqual([n, 11 - 2 * wrongs(n, 1, 5).length, 11 - 2 * wrongs(n, 6, 10).length, 6 - 3 * wrongs(n, 11, 12).length]);
  }
  await shot(P.desk, "h3-everybody-finished");
  expect(problems).toEqual([]);
}, 480_000);

// ---------------------------------------------------------------- weak data, two phones, Undo

/** The phone loses its signal: a tap waits, as the app's own connection waits. Back again: everything held goes. */
const signal = (p: Page, on: boolean) =>
  p.evaluate((ok) => {
    type Send = (n: string, a: unknown) => Promise<unknown>;
    const w = window as unknown as { __ARISTORA_TEST_BACKEND__: { mutation: Send }; __send?: Send; __held?: (() => void)[] };
    const b = w.__ARISTORA_TEST_BACKEND__;
    w.__send ??= b.mutation.bind(b);
    w.__held ??= [];
    b.mutation = ok ? w.__send : (n, a) => new Promise((res, rej) => w.__held!.push(() => void w.__send!(n, a).then(res, rej)));
    if (ok) for (const f of w.__held.splice(0)) f();
  }, on);

test("weak data: a tap shows at once, is kept over a closed page and counts at its own minute; two phones on one student; Undo of one tap, of all at once, of somebody else's", async () => {
  problems.length = 0;
  const backend = await newClass();
  const id = await kids(backend, ["Asha", "Bala", "Chitra"]);
  for (const n of ["Asha", "Bala", "Chitra"]) await place(backend, id[n], { u: backend.unit, k: "S", s: 1, p: "learn" }, 10);
  const H1 = await at(backend, "hall1");
  const D = await at(backend, "desk");

  // No signal in the hall: two taps on Asha. Her phone goes on as if nothing were wrong, and says what waits.
  await signal(H1, false);
  await pick(H1, "Asha");
  await does(H1, "Asha", "Theory is done");
  await placeOf(H1, "Asha", "next");
  await pick(H1, "Asha");
  await does(H1, "Asha", "Signature 2");
  await placeOf(H1, "Asha", "first");
  await contains(padOf(H1).locator(".hls-wait"), "2 to send");
  await shot(H1, "h4-01-no-signal");
  await placeOf(D, "Asha", "learn");
  const kept = Date.now();
  // The page closed and opened again: both go, in their order, at their own minutes; a chair was free: she is called.
  await H1.reload();
  await placeOf(D, "Asha", "room1");
  await count(H1.locator(".hls-wait"), 0);
  await until(async () => (await H1.evaluate(() => localStorage.getItem("aristora.hallTaps"))) === null, "nothing waits on the phone any more");
  const run = await backend.t.run(async (ctx) => (await ctx.db.query("sheetRuns").withIndex("by_sid", (q) => q.eq("sid", id.Asha)).collect()).find((r) => r.k === "S")!);
  expect(run.ev.map((e) => e.o)).toEqual(["put", "theory", "send", "checked"]);
  expect(run.ev[1].at).toBeLessThan(kept);
  expect(await H1.locator(".hls-page").getAttribute("data-mode")).toBe("hall1"); // the phone keeps its post

  // A tap that waited while another phone moved him: refused in words, and the page shows what is true.
  await signal(H1, false);
  await pick(H1, "Bala");
  await does(H1, "Bala", "Theory is done");
  await placeOf(H1, "Bala", "next");
  await pick(D, "Bala");
  await padOf(D).getByRole("button", { name: /^More about Bala/ }).click();
  await D.locator(".hls-him").getByRole("button", { name: "At the rescue table" }).click();
  await placeOf(D, "Bala", "rescue");
  await signal(H1, true);
  await visible(toast(H1, "Bala is at the rescue table by now (Dina, just now)."));
  await placeOf(H1, "Bala", "rescue");
  await shot(H1, "h4-02-refused");

  // The same tap on two phones: one of them changes nothing, and nobody has to read about it.
  await toast(H1, "Bala is").click().catch(() => undefined);
  await pick(H1, "Chitra");
  await pick(D, "Chitra");
  await H1.waitForTimeout(400);
  await Promise.all([main(H1).click(), main(D).click()]);
  await placeOf(D, "Chitra", "room1");
  await count(H1.locator(".toast.error"), 0);
  await count(D.locator(".toast.error"), 0);
  const chitra = await seatOf(backend, id.Chitra);
  expect(chitra).toMatchObject({ p: "room1", last: { o: "theory" } });

  // Undo: her own last tap on the pad (the other phone may have been first: whoever's tap counted has it) …
  const first = chitra.last!.by === "Hema" ? H1 : D;
  await contains(padOf(first).locator(".hls-last"), "Chitra: theory done");
  await padOf(first).getByRole("button", { name: "Undo" }).click();
  await placeOf(D, "Chitra", "learn");
  await placeOf(H1, "Chitra", "learn");
  expect(await nameOf(H1, "Chitra").getAttribute("aria-label")).toContain("10 min"); // her minutes go on where they were
  await contains(D.locator(".hls-t.free"), "free");
  // … somebody else's, behind ⋯, with who it was.
  await pick(H1, "Chitra");
  await does(H1, "Chitra", "Theory is done");
  await placeOf(D, "Chitra", "room1");
  await pick(D, "Chitra");
  await padOf(D).getByRole("button", { name: /^More about Chitra/ }).click();
  await contains(D.locator(".hls-undo"), "theory done (Hema, just now)");
  await D.locator(".hls-undo").getByRole("button", { name: "Undo" }).click();
  await placeOf(H1, "Chitra", "learn");

  // The class begins: everybody new gets his first theory sheet with one tap, and one Undo takes it back from all of them.
  const more = await kids(backend, ["Deepa", "Hana", "Raj"]);
  await backend.push();
  await contains(who(D), "Deepa");
  await contains(alt(D), "All 3 given");
  await D.waitForTimeout(400);
  await alt(D).click();
  for (const n of Object.keys(more)) await placeOf(D, n, "learn");
  await contains(padOf(D).locator(".hls-last"), "3 students have their sheet");
  await padOf(D).getByRole("button", { name: "Undo" }).click();
  for (const n of Object.keys(more)) await placeOf(D, n, "desk");
  await contains(alt(D), "All 3 given");
  await count(D.locator(".toast.error"), 0);
  expect(problems).toEqual([]);
});

// ---------------------------------------------------------------- two teachers at one post

test("four papers wait: Hall 2's teacher comes to correct too; each has her own paper on the Correction page and sees whom the other one has; one is asked for and given; nobody's marks land on somebody else", async () => {
  problems.length = 0;
  const backend = await newClass();
  const names = ["Asha", "Bala", "Chitra", "Deepa"];
  const id = await kids(backend, names);
  // Everybody writes the same paper: a wrong name would look right.
  for (const [i, n] of names.entries()) await place(backend, id[n], { u: backend.unit, k: "S", s: 1, p: "exam" }, 9 - i);
  const R2 = await at(backend, "room2");
  const H2 = await at(backend, "hall2");
  const heldBy = (n: string, who: string | undefined) => until(async () => (await seatOf(backend, id[n])).held?.by === who, `${n} is ${who ?? "nobody"}'s`);
  const open = (p: Page) => p.locator(".fc-names .fc-nm.on");
  const next = async (p: Page, name: string) => {
    await contains(p.locator(".fc-next"), `Next: ${name}`);
    await p.waitForTimeout(800);
    await p.locator(".fc-next").click();
    await contains(open(p), name);
  };
  // The four come in one after the other; Cora begins with the first, and her phone says so.
  for (const n of names) {
    await comesIn(R2, n);
  }
  await contains(who(R2), "Asha");
  await heldBy("Asha", "Cora");
  // Hari has nobody at his table: his line sends him over, and his pad has the next paper, not hers.
  await contains(H2.locator(".hls-head"), "4 papers wait in Room 2: correct too");
  await H2.locator(".hls-head").getByRole("button", { name: "Room 2 ›" }).click();
  await contains(who(H2), "Bala");
  await contains(nameOf(H2, "Asha"), "Cora");
  await heldBy("Bala", "Hari");
  await contains(nameOf(R2, "Bala"), "Hari");
  await shot(R2, "h7-01-cora");
  await shot(H2, "h7-02-hari");
  // Both open their papers; each page knows whom the other one has, and that Chitra is the next one free.
  await does(R2, "Asha", "Correct ›");
  await does(H2, "Bala", "Correct ›");
  await contains(open(R2), "Asha");
  await contains(open(H2), "Bala");
  await until(async () => /Hari is correcting/.test((await R2.locator(".fc-names .fc-nm", { hasText: "Bala" }).getAttribute("aria-label")) ?? ""), "Cora sees that Hari has Bala");
  for (const p of [R2, H2]) await contains(p.locator(".fc-r2"), "+1 Chitra"); // (and Deepa after her)
  await shot(R2, "h7-03-cora-corrects");
  // Cora is done first: Chitra is hers, so Hari's next one is Deepa.
  await marksSheet(R2, () => [], "100%: the next theory sheet.");
  await next(R2, "Chitra");
  await heldBy("Chitra", "Cora");
  await marksSheet(H2, () => [2], "82%: Hall 2 explains. Wrong: Q2.");
  await contains(H2.locator(".fc-next"), "Next: Deepa");
  // Chitra went to Hari's table all the same: he taps her name, asks Cora for her, and Cora gives her.
  await H2.waitForTimeout(800);
  await H2.locator(".fc-names .fc-nm", { hasText: "Chitra" }).click();
  await contains(H2.locator(".sheet"), "Cora is correcting it now.");
  await H2.locator(".sheet").getByRole("button", { name: "Ask Cora" }).click();
  await contains(R2.locator(".sheet"), "Hari asks for Chitra's");
  await shot(R2, "h7-04-asked");
  await R2.locator(".sheet").getByRole("button", { name: /^Give/ }).click();
  await contains(open(H2), "Chitra");
  await heldBy("Chitra", "Hari");
  // Cora's own next one stands in the same place as ever.
  await contains(R2.locator(".fc-r2"), "Deepa");
  await R2.locator(".fc-r2").click();
  await contains(open(R2), "Deepa");
  await heldBy("Deepa", "Cora");
  await marksSheet(H2, () => [1, 3, 4], "RED, 45%: write RED on his sheet. Wrong: Q1, Q3, Q4. To Hall 2.");
  await contains(H2.locator(".fc-next"), "Nobody else waits in Room 2");
  await marksSheet(R2, () => [4], "82%: Hall 2 explains. Wrong: Q4.");
  await contains(R2.locator(".fc-next"), "Nobody else waits in Room 2");
  const seen = async (n: string) => (await backend.t.run(async (ctx) => (await ctx.db.query("sheetRuns").withIndex("by_sid", (q) => q.eq("sid", id[n])).collect())[0].ev.filter((e) => e.o === "marks").map((e) => [e.by, (e.x ?? []).join()])));
  expect(await Promise.all(names.map(seen))).toEqual([[["Cora", ""]], [["Hari", "2"]], [["Hari", "1,3,4"]], [["Cora", "4"]]]);
  for (const p of [R2, H2]) await count(p.locator(".toast.error"), 0);
  expect(problems).toEqual([]);
});

// ---------------------------------------------------------------- the desk's other work

test("the desk: put right from a folder of someone who is not here, sign in, other work, went home and back; the voice and the red number while she takes fees; the old rooms' calls are not hers", async () => {
  problems.length = 0;
  const backend = await newClass();
  const u = backend.unit;
  const id = await kids(backend, ["Asha", "Bala", "Chitra"]);
  await kids(backend, ["Vimal", "Zara"], { here: false });
  const D = await at(backend, "desk");

  // Not in class: the folders after a class on paper.
  await D.getByRole("button", { name: "Not in class: put somebody right" }).click();
  const others = D.locator(".hls-others");
  await contains(others, "Vimal new");
  await others.locator('.mnx-p[data-name="Vimal"]').click();
  await contains(padOf(D), "new: he starts with his first theory sheet");
  await padOf(D).getByRole("button", { name: "Put him right", exact: true }).click();
  const S = D.locator(".hls-him");
  await contains(S, "not in class");
  await S.getByRole("button", { name: "Practice sheet, skill 4" }).click();
  for (const [w, h] of SIZES) {
    await D.setViewportSize({ width: w, height: h });
    expect.soft(await fits(D), `put right at ${w}`).toBe("");
    await shot(D, `h5-01-put-right-${w}`);
  }
  await D.setViewportSize(PHONE.viewport);
  await S.getByRole("button", { name: "Wrong questions to explain" }).click();
  await contains(others, "Vimal P4");
  // He comes after all: signed in from here, and he stands where his paper says.
  await others.locator('.mnx-p[data-name="Vimal"]').click();
  await contains(padOf(D).locator(".hls-state"), "next time he starts here: P4");
  await padOf(D).getByRole("button", { name: /^Sign him in/ }).click();
  await placeOf(D, "Vimal", "repair");
  await contains(D.locator(".hls-head"), "4 without work");

  // No sheet for him in the rack: other work, and he is nobody's red number until the shop has been.
  await does(D, "Asha", "Give 7·05·1 T");
  await pick(D, "Bala");
  await contains(alt(D), "Other work");
  await D.waitForTimeout(400);
  await alt(D).click();
  await placeOf(D, "Bala", "other");
  await contains(D.locator(".hls-head"), "2 without work");
  await pick(D, "Bala");
  await contains(main(D), "Give 7·05·1 T"); // the sheet came

  // Went home, by mistake: Undo, and he is where he was.
  await padOf(D).getByRole("button", { name: /^More about Bala/ }).click();
  await S.getByRole("button", { name: "Went home" }).click();
  await count(D.locator('.hls-board [data-name="Bala"]'), 0);
  await contains(others, "Bala T1"); // his folder is with the others now
  await toast(D, "Bala went home. He starts here next time.").getByRole("button", { name: "Undo" }).click();
  await count(others.locator('.mnx-p[data-name="Bala"]'), 0);
  await placeOf(D, "Bala", "desk"); // other work was for then: a sheet comes first

  // She takes fees: her phone still says who goes into Room 1, and the tab counts who sits without work.
  await place(backend, id.Chitra, { u, k: "S", s: 1, p: "learn" }, 5);
  await backend.push();
  await D.locator(".tabs .tab.fees").click();
  await visible(D.locator(".mnx-page:not(.hls-page)"));
  await contains(D.locator(".tabs .tab.halls"), "2");
  // The owner looks from home, at the desk too: his phone is not the desk's, it says nothing.
  const O = await phone(backend, "halls", OWNER_TOKEN);
  await count(O.locator(".hls-board [data-name]"), 4);
  const H1 = await at(backend, "hall1");
  await pick(H1, "Chitra");
  await does(H1, "Chitra", "Theory is done");
  await hears(D, "Chitra, Room 1.");
  await shot(D, "h5-02-fees");
  await placeOf(O, "Chitra", "room1");
  // She helps in Hall 1 now (somebody else has the desk): her phone takes no voice with her.
  await place(backend, id.Asha, { u, k: "S", s: 1, p: "fix" }, 2);
  await backend.push();
  await D.locator(".tabs .tab.halls").click();
  await posts(D).getByRole("button", { name: /^Hall 1/ }).click();
  await pick(D, "Asha");
  await does(D, "Asha", "Raised again");
  await placeOf(O, "Asha", "room1");
  await D.waitForTimeout(1500);
  expect(await said(D)).toEqual(["Chitra, Room 1."]);
  expect(await said(O)).toEqual([]);
  await posts(D).getByRole("button", { name: /^Desk/ }).click();

  // The one hall of before runs beside it: its calls are for its own people.
  for (const [name, grade] of [["Old hall", 8], ["Ticked by nobody", 7]] as const) {
    const s = await backend.t.mutation(api.students.add, { token: OWNER_TOKEN, name, grade, term: 1 });
    await backend.t.mutation(api.students.setPresent, { token: OWNER_TOKEN, id: s, present: true });
  }
  await backend.push();
  await D.waitForTimeout(500);
  expect((await said(D)).filter((x) => !/Room 1\.$/.test(x))).toEqual([]);
  // A Grade 7 student signed in whom nobody ticked: the desk is told; Grade 8 has no sheets, so its students are elsewhere.
  await contains(D.locator(".hls-missed"), "Signed in, but not in the class of two halls: Ticked by nobody.");
  await shot(D, "h5-03-not-ticked");
  expect(await nameOf(D, "Old hall").count()).toBe(0);
  expect(problems).toEqual([]);
});

test("the owner: Halls from the Dashboard, a rehearsal with made-up students, the page given to a teacher in Settings → Roles", async () => {
  problems.length = 0;
  const backend = await newClass([2, 1, 3]);
  await backend.t.run(async (ctx) => {
    // His bar as it is before he picks his own pages.
    const o = (await ctx.db.query("users").collect()).find((x) => x.role === "owner")!;
    await ctx.db.patch(o._id, { pages: undefined });
  });
  await addPerson(backend.t, { name: "Nila", token: "nila-halls-token-0123456789abcdefghijklmnop", tabs: ["correction"], can: [] });
  await kids(backend, ["Kumar"], { here: false });
  const O = await phone(backend, "dash", OWNER_TOKEN);
  await O.locator(".dash-seg .segc-b", { hasText: "Management" }).click();
  await O.locator(".dash-money").getByRole("button", { name: "Halls ›" }).click();
  await visible(O.locator(".hls-page"));
  await contains(O.locator(".mnx-empty"), "Nobody is in class. Tap + Sign in.");
  await contains(O.locator(".hls-reh"), "Rehearse with your team.");
  await shot(O, "h6-01-rehearse");
  await O.getByRole("button", { name: "5 students", exact: true }).click();
  await contains(O.locator(".hls-reh.on"), "Rehearsal. The demo students count nowhere.");
  await count(O.locator(".hls-board [data-name]"), 5);
  await contains(O.locator(".top"), "0"); // in class: nobody
  await O.waitForTimeout(400);
  await contains(alt(O), "All 5 given");
  await alt(O).click();
  await contains(O.locator(".hls-head"), "All 5 have work");
  // The Class page says that the halls are at work, and opens them.
  await O.locator(".tabs .tab.class").click();
  await contains(O.locator(".hls-banner"), "Two halls: 5 students · all have work");
  await shot(O, "h6-01-class-page");
  await O.locator(".hls-banner").click();
  await visible(O.locator(".hls-page"));
  // The others play their posts.
  const R2 = await at(backend, "room2");
  await contains(R2.locator(".hls-reh.on"), "Rehearsal.");
  expect(await R2.getByRole("button", { name: "End it" }).count()).toBe(0);
  // One of them has written his practice sheet already: corrected on the Correction page like anybody's.
  await pick(O, "Asha demo");
  await padOf(O).getByRole("button", { name: /^More about Asha demo/ }).click();
  await O.locator(".hls-him").getByRole("button", { name: "Practice sheet, skill 1" }).click();
  await O.locator(".hls-him").getByRole("button", { name: "Writing it" }).click();
  await comesIn(R2, "Asha demo");
  await does(R2, "Asha demo", "Correct ›");
  // Her name is in the row, as in a real class; nobody can sign her in from here, and Grade 7 counts only the real ones.
  await contains(R2.locator(".fc-names .fc-nm.on"), "Asha demo");
  await count(R2.locator(".fc-names .fc-nm"), 5);
  await contains(R2.locator(".fc-out"), "Rehearsal. His marks count nowhere.");
  await count(R2.getByRole("button", { name: "Sign him in" }), 0);
  await contains(R2.locator(".fc-grades .gp.on"), "0/1");
  await shot(R2, "h6-02-rehearsal-correction");
  await marksSheet(R2, () => [2], "82%: Hall 2 explains. Wrong: Q2.");
  await toHalls(R2);
  await posts(O).getByRole("button", { name: /^Hall 2/ }).click();
  await pick(O, "Asha demo");
  await contains(O.locator(".hls-card"), "Q2");
  await does(O, "Asha demo", "Explained");
  await pick(O, "Asha demo");
  await does(O, "Asha demo", "Practice sheet signed");
  await posts(O).getByRole("button", { name: /^Desk/ }).click();
  await does(O, "Asha demo", "Give 7·05·2 T");
  await shot(O, "h6-02-rehearsal");
  await O.setViewportSize({ width: 320, height: 568 });
  expect.soft(await fits(O), "the rehearsal at 320").toBe("");
  await shot(O, "h6-02-rehearsal-320");
  await O.setViewportSize(PHONE.viewport);
  // Nothing of it reaches the print list or the numbers.
  expect(await backend.t.run(async (ctx) => (await ctx.db.query("sheetSteps").collect()).length)).toBe(0);
  await O.getByRole("button", { name: "End it" }).click();
  await O.waitForTimeout(600);
  await O.getByRole("button", { name: "Sure? Tap again" }).click();
  await contains(O.locator(".mnx-empty"), "Nobody is in class.");
  await count(R2.locator(".hls-t"), 0);
  // Nothing of the made-up students stays: no seat, no story, no marks, no line of history (Kumar's own are still there).
  const stays = await backend.t.run(async (ctx) => {
    const of = async (x: { studentId?: Id<"students"> }) => (x.studentId ? ((await ctx.db.get(x.studentId))?.name ?? "somebody who is gone") : "nobody");
    const rows = [...(await ctx.db.query("progress").collect()), ...(await ctx.db.query("events").collect())];
    return { seats: (await ctx.db.query("sheetSeats").collect()).length, runs: (await ctx.db.query("sheetRuns").collect()).length, whose: [...new Set(await Promise.all(rows.map(of)))].sort(), told: (await ctx.db.query("events").collect()).filter((e) => /demo/.test(e.name ?? "")).length };
  });
  expect(stays).toEqual({ seats: 0, runs: 0, whose: ["Kumar", "nobody"], told: 0 });

  // Nila has no Halls page; the owner gives it to her, and her phone has it at once.
  const N = await phone(backend, "class", "nila-halls-token-0123456789abcdefghijklmnop");
  await visible(N.locator(".tabs"));
  expect(await N.locator(".tabs .tab.halls").count()).toBe(0);
  await O.getByRole("button", { name: "Settings" }).click();
  await O.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Roles" }).click();
  await O.locator(".role-p", { hasText: "Nila" }).click();
  await O.locator(".role-sheet label", { hasText: /^Halls/ }).first().click();
  await shot(O, "h6-03-roles");
  await O.locator(".role-sheet").getByRole("button", { name: "Save" }).click();
  await visible(N.locator(".tabs .tab.halls"));
  await N.locator(".tabs .tab.halls").click();
  await visible(N.locator(".hls-page"));
  expect(problems).toEqual([]);
});
