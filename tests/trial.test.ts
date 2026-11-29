// The O/L book's families before and after they pay (29 Nov 2026, the founder's digital plan): a trial online student
// (`trial: true`) has the first Sakarath unit and the prediction paper's Level 1, everything else locked (the server
// refuses it); `until` passed = the app closed (every call and sign-in says why); the prediction paper first on the
// buyer's map only; a paid buyer's own PDF with his name and code on every page. Made-up names, numbers and questions.

import { convexTest } from "convex-test";
import { PDFDocument } from "pdf-lib";
import { describe, expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { ONLINE_CLOSED, secretHash } from "../convex/lib/auth";
import type { MasterData } from "../convex/lib/book";
import { BOOK_CFG_KEY, orderLink } from "../convex/lib/bookings";
import type { KeyAnswer } from "../convex/lib/key";
import { PAY_LOCKED, PRED_KEY_DEFAULT } from "../convex/lib/predPaper";
import { stampWords } from "../convex/paper";
import schema from "../convex/schema";
import { asOwner } from "./helpers";

const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
const LINK = "trial-join-link-made-on-phone-0001";
const FAM = "family-phone-token-trial-0123456789abcdefghijklmnop";
const KEY = "Tr1alL1nk_made-on-phone_00001";
const det = { kid: "Test Trial Student", school: "Test School", district: "Jaffna", way: "app", addr: "", tel: "", sibs: [] };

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
const html = (q: number) => `<div class="sec"><div class="st">A made-up question ${q}</div></div>`;

type Raw = ReturnType<typeof fresh>;

/** A book on a unit of the O/L Sakarath book's grade (112): its unit, book, key and printed questions. */
async function addBook(raw: Raw, key: string, code: string, order: number): Promise<Id<"units">> {
  return await raw.run(async (ctx) => {
    const unitId = await ctx.db.insert("units", { grade: 112, code, key, term: 1, order, en: `Made-up ${code}`, ta: `பகுதி ${code}` });
    await ctx.db.insert("books", { unitId, stage: "master", title: "T", sk: true, data: DATA, keyCount: 3, qCount: 3, updatedAt: 1 });
    await ctx.db.insert("keys", { unitId, stage: "master", answers: answers(), updatedAt: 1 });
    for (const q of [1, 2, 3]) await ctx.db.insert("questions", { unitId, stage: "master", q, html: html(q) });
    return unitId;
  });
}

/** The O/L book (2 units) and the prediction paper; a paid family with its app on this phone. */
async function setup() {
  const raw = fresh();
  const owner = await asOwner(raw);
  const u1 = await addBook(raw, "OLS-U01-SK", "U01", 1);
  const u2 = await addBook(raw, "OLS-U02-SK", "U02", 2);
  const pp = await addBook(raw, PRED_KEY_DEFAULT, "U99", 99);
  await raw.mutation(api.bookings.add, { item: "ol-2026", name: "Test Trial", phone: "077 000 0061", ref: "Test Friend", code: "OL26-TRAL" });
  const id = await raw.run(async (ctx) => (await ctx.db.query("bookings").first())!._id);
  await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY }] });
  await raw.mutation(api.bookings.orderSave, { key: KEY, ...det });
  await owner.mutation(api.bookings.pay, { id, amount: 650 });
  const made = await owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: secretHash("family-link", LINK) });
  await raw.mutation(api.family.join, { code: LINK, token: FAM, label: "Android" });
  const sid = await raw.run(async (ctx) => (await ctx.db.query("students").first())!._id);
  /** The bookings side's switches (the main thread's): not paid yet, and until when the app works. */
  const set = (p: { trial?: boolean; until?: number }) => raw.run(async (ctx) => void (await ctx.db.patch(sid, p)));
  return { raw, owner, id, made, sid, set, u1, u2, pp };
}

describe("a trial family (not paid yet): the product with its locks", () => {
  test("the prediction paper first (Level 1 open), the first Sakarath unit open, the rest locked; the server refuses what is locked; paid = all open", async () => {
    const { raw, set, u1, u2, pp } = await setup();
    await set({ trial: true, until: Date.now() + 24 * 3_600_000 });
    const me = await raw.query(api.family.me, { token: FAM });
    expect(me).toMatchObject({ online: true, trial: true, payLink: orderLink(KEY) });
    expect(me.worlds.map((w) => [w.unitId, !!w.pp, w.open, !!w.pay])).toEqual([
      [pp, true, true, false],
      [u1, false, true, false],
      [u2, false, false, true],
    ]);
    const paper = me.worlds[0];
    expect(paper.levels.map((l) => [l.n, l.s, !!l.pay])).toEqual([
      [1, "play", false],
      [2, "later", true],
    ]);
    // Level 1 of the paper and the first unit: his. The rest: refused, whatever the phone asks.
    expect((await raw.query(api.family.level, { token: FAM, unitId: pp, n: 1 })).qs.map((q) => q.q)).toEqual([1, 2]);
    expect((await raw.query(api.family.questions, { token: FAM, unitId: pp, n: 1 })).qs.map((q) => q.q)).toEqual([1, 2]);
    await expect(raw.query(api.family.questions, { token: FAM, unitId: pp, n: 2 })).rejects.toThrow(PAY_LOCKED);
    await expect(raw.query(api.family.level, { token: FAM, unitId: pp, n: 2 })).rejects.toThrow(PAY_LOCKED);
    await expect(raw.query(api.family.level, { token: FAM, unitId: u2, n: 1 })).rejects.toThrow(PAY_LOCKED);
    await expect(raw.query(api.family.questions, { token: FAM, unitId: u2, n: 1 })).rejects.toThrow(PAY_LOCKED);
    await expect(raw.mutation(api.family.check, { token: FAM, unitId: u2, n: 1, typed: [{ q: 1, a: ["10"] }, { q: 2, a: ["20"] }] } as never)).rejects.toThrow(PAY_LOCKED);
    expect((await raw.query(api.family.level, { token: FAM, unitId: u1, n: 1 })).qs.map((q) => q.q)).toEqual([1, 2]);
    // Paid (the bookings side unsets trial): everything open, no way to pay shown.
    await set({ trial: false, until: Date.now() + 90 * 86_400_000 });
    const paid = await raw.query(api.family.me, { token: FAM });
    expect(paid.trial).toBeUndefined();
    expect(paid.payLink).toBeUndefined();
    expect(paid.worlds.map((w) => [w.open, !!w.pay])).toEqual([
      [true, false],
      [true, false],
      [true, false],
    ]);
    expect((await raw.query(api.family.questions, { token: FAM, unitId: pp, n: 2 })).qs.map((q) => q.q)).toEqual([3]);
    expect((await raw.query(api.family.level, { token: FAM, unitId: u2, n: 1 })).qs.map((q) => q.q)).toEqual([1, 2]);
  });

  test("the prediction paper is the buyer's only: not his younger brother's, not a class student's; its unit is never a Sakarath Stage", async () => {
    const { raw, id, u1, u2 } = await setup();
    // A younger brother (same booking, not its student) and a class Grade 11 student on the O/L map with exam mode OL.
    const ids = await raw.run(async (ctx) => {
      const bro = await ctx.db.insert("students", { name: "Test B", archived: true, online: true, present: false, grade: 11, olMap: true, idleMs: 0, bk: id });
      const cls = await ctx.db.insert("students", { name: "Class C", archived: false, present: false, grade: 11, olMap: true, idleMs: 0 });
      await ctx.db.insert("meta", { key: "exam.grades", value: [12] });
      return { bro, cls };
    });
    const { worldsOf } = await import("../convex/lib/family");
    const maps = await raw.run(async (ctx) => ({
      bro: (await worldsOf(ctx, (await ctx.db.get(ids.bro))!)).map((w) => w.unitId),
      cls: (await worldsOf(ctx, (await ctx.db.get(ids.cls))!)).map((w) => w.unitId),
    }));
    expect(maps.bro).toEqual([u1, u2]);
    expect(maps.cls).toEqual([u1, u2]);
  });
});

describe("his list: was the family's app opened? (29 Nov 2026: for a book in the app, who to call)", () => {
  test("opened once a phone signs in; not opened yet without one; the numbers line counts the opened ones", async () => {
    const { raw, owner } = await setup();
    const list = () => owner.query(api.bookings.list, {});
    expect((await list()).items[0].app).toMatchObject({ on: true });
    expect((await list()).stats).toMatchObject({ apps: 1, inApp: 1 });
    await raw.run(async (ctx) => {
      for (const d of await ctx.db.query("familyDevices").collect()) await ctx.db.delete(d._id);
    });
    expect((await list()).items[0].app).toMatchObject({ on: false });
    expect((await list()).stats).toMatchObject({ apps: 1, inApp: 0 });
  });
});

describe("a closed app (until passed: not paid in time, or closed by the class)", () => {
  test("every call, the index + code and a join link say why; signing out still works; paying (until moved) opens it again", async () => {
    const { raw, owner, id, made, set } = await setup();
    await set({ trial: true, until: Date.now() - 1000 });
    await expect(raw.query(api.family.me, { token: FAM })).rejects.toThrow(ONLINE_CLOSED);
    await expect(raw.mutation(api.family.hello, { token: FAM })).rejects.toThrow(ONLINE_CLOSED);
    await expect(raw.mutation(api.family.feedback, { token: FAM, mood: 5, named: true })).rejects.toThrow(ONLINE_CLOSED);
    // The right code: told why, no phone added. A wrong code: just wrong (nothing about his app).
    const other = "family-phone-token-trial-other-0123456789abcdefgh";
    await expect(raw.mutation(api.family.signIn, { index: made.index, code: "4821", token: other, label: "iPhone" })).rejects.toThrow(ONLINE_CLOSED);
    expect(await raw.mutation(api.family.signIn, { index: made.index, code: "1357", token: other, label: "iPhone" })).toMatchObject({ ok: false, why: "wrong" });
    expect(await raw.run(async (ctx) => (await ctx.db.query("familyDevices").collect()).length)).toBe(1);
    // A new join link (the class's ⋯): it waits too.
    await owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: secretHash("family-link", `${LINK}2`) });
    await set({ trial: true, until: Date.now() - 1000 }); // (Make the app opens a paid family's app: closed again here)
    expect(await raw.query(api.family.peek, { code: `${LINK}2` })).toEqual({ name: null, problem: ONLINE_CLOSED });
    await expect(raw.mutation(api.family.join, { code: `${LINK}2`, token: other, label: "iPhone" })).rejects.toThrow(ONLINE_CLOSED);
    // Paid: the bookings side moves until; the same phone is in again.
    await set({ trial: false, until: Date.now() + 86_400_000 });
    expect((await raw.query(api.family.me, { token: FAM })).online).toBe(true);
    // Sign-out works even when closed.
    await set({ until: Date.now() - 1000 });
    await raw.mutation(api.family.signOut, { token: FAM });
    expect((await raw.run(async (ctx) => await ctx.db.query("familyDevices").collect())).every((d) => d.revokedAt !== undefined)).toBe(true);
  });

  test("a class student is never closed, whatever is stored", async () => {
    const raw = fresh();
    const { onlineClosed } = await import("../convex/lib/auth");
    expect(onlineClosed({ online: undefined, until: 1 })).toBe(false);
    expect(onlineClosed({ online: true, until: undefined })).toBe(false);
    expect(onlineClosed({ online: true, until: Date.now() - 1 })).toBe(true);
    void raw;
  });
});

describe("the prediction paper's PDF (a paid buyer's own copy)", () => {
  async function master(raw: Raw, pages: number): Promise<string> {
    const doc = await PDFDocument.create();
    for (let i = 0; i < pages; i++) doc.addPage([595, 842]);
    const bytes = await doc.save();
    return await raw.run(async (ctx) => {
      const file = await ctx.storage.store(new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" }));
      const row = await ctx.db
        .query("meta")
        .withIndex("by_key", (q) => q.eq("key", BOOK_CFG_KEY))
        .first();
      if (row) await ctx.db.patch(row._id, { value: { ...(row.value as object), paper: file } });
      else await ctx.db.insert("meta", { key: BOOK_CFG_KEY, value: { paper: file } });
      return file as string;
    });
  }
  const copies = (raw: Raw) => raw.run(async (ctx) => await ctx.db.query("paperCopies").collect());

  test("his name, code and index on every page (Latin letters only); made once, again when the master changes; trial, class and not-ready refused", async () => {
    expect(stampWords({ name: "Test T", code: "OL26-TRAL", index: 1001 })).toBe("Only for Test T · OL26-TRAL · Index 1001 · Sharing is prohibited · ARISTORA");
    expect(stampWords({ name: "மது K", code: "OL26-TRAL", index: 1001 })).toBe("Only for · OL26-TRAL · Index 1001 · Sharing is prohibited · ARISTORA");
    const { raw, set } = await setup();
    await expect(raw.action(api.paper.pdf, { token: FAM })).rejects.toThrow(/Not ready/);
    const m1 = await master(raw, 3);
    await set({ trial: true, until: Date.now() + 3_600_000 });
    await expect(raw.action(api.paper.pdf, { token: FAM })).rejects.toThrow(PAY_LOCKED);
    await set({ trial: false });
    const url = await raw.action(api.paper.pdf, { token: FAM });
    expect(typeof url).toBe("string");
    let kept = await copies(raw);
    expect(kept).toHaveLength(1);
    expect(kept[0].master).toBe(m1);
    const made = await raw.run(async (ctx) => await (await ctx.storage.get(kept[0].file))!.arrayBuffer());
    expect((await PDFDocument.load(made)).getPageCount()).toBe(3);
    // Asked again: the same copy.
    await raw.action(api.paper.pdf, { token: FAM });
    expect((await copies(raw)).map((c) => c.file)).toEqual([kept[0].file]);
    // A new master: a new copy, the old one gone.
    const m2 = await master(raw, 2);
    await raw.action(api.paper.pdf, { token: FAM });
    kept = await copies(raw);
    expect(kept).toHaveLength(1);
    expect(kept[0].master).toBe(m2);
    // A class student's phone is refused.
    const cls = "family-phone-token-class-student-0123456789abcdef";
    await raw.run(async (ctx) => {
      const sid = await ctx.db.insert("students", { name: "Class C", archived: false, present: false, grade: 11, idleMs: 0 });
      await ctx.db.insert("familyDevices", { studentId: sid, tokenHash: secretHash("family-token", cls), label: "Phone", createdAt: Date.now(), lastSeenAt: Date.now() });
    });
    await expect(raw.action(api.paper.pdf, { token: cls })).rejects.toThrow(/families who bought/);
  });
});
