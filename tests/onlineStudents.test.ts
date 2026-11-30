// Online students (28 Nov 2026, the plan after booking): a paid O/L book family gets the family app (his answer:
// "minutes after paying"). Kept archived + online: never on a class list or the removed list; his phone gets in by the
// join link or index + code. Paid (30 Nov 2026, his answer: "give all the features to the paid students"): the race,
// Us, the chats, the Shop, like a class student; a trial family only its own map. Made-up names and numbers only.

import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { notHere, ONLINE_TRIAL, secretHash } from "../convex/lib/auth";
import { classList } from "../convex/lib/roster";
import { FREE_UNTIL, rewardGift, shortName } from "../convex/lib/onlineStudent";
import { M8_FROM, MONTH_MS } from "../convex/lib/bookings";
import schema from "../convex/schema";
import { asOwner } from "./helpers";

const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
const LINK = "online-join-link-made-on-phone-0001";
const FAM = "family-phone-token-online-0123456789abcdefghijklmn";
const KEY = "Fam1lyL1nk_made-on-phone_0001";
const det = { kid: "Test Online Student", school: "Test School", district: "Jaffna", way: "app", addr: "", tel: "", sibs: [] };

async function paidBooking(raw: ReturnType<typeof fresh>) {
  const owner = await asOwner(raw);
  await raw.mutation(api.bookings.add, { item: "ol-2026", name: "Test Online", phone: "077 000 0011", ref: "Test Friend", code: "OL26-ONEN" });
  const id = await raw.run(async (ctx) => (await ctx.db.query("bookings").first())!._id);
  await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY }] });
  await raw.mutation(api.bookings.orderSave, { key: KEY, ...det });
  return { owner, id };
}

describe("online students: the O/L book's paid families in the family app", () => {
  test("first name and initial only", () => {
    expect(shortName("  test   online student ")).toBe("test S");
    expect(shortName("Hana")).toBe("Hana");
  });

  test("Paid → the app: an online student (grade 11, the O/L map, free till FREE_UNTIL), his index and code on the list and the family's link; again = a new link, the same code", async () => {
    const raw = fresh();
    const { owner, id } = await paidBooking(raw);
    await expect(owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: secretHash("family-link", LINK) })).rejects.toThrow(/paid first/);
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    const made = await owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: secretHash("family-link", LINK) });
    expect(made.code).toBe("4821");
    const s = await raw.run(async (ctx) => (await ctx.db.query("students").collect())[0]);
    expect(s).toMatchObject({ name: "Test S", archived: true, online: true, grade: 11, olMap: true, until: FREE_UNTIL, index: made.index });
    // (on: never opened on a phone yet: his list says "not opened yet")
    expect((await owner.query(api.bookings.list, {})).items[0].app).toEqual({ index: made.index, code: "4821", trial: false, until: FREE_UNTIL, on: false });
    expect((await raw.query(api.bookings.order, { key: KEY }))?.app).toEqual({ index: made.index, pin: "4821", trial: false, until: FREE_UNTIL });
    const again = await owner.mutation(api.bookings.makeApp, { id, code: "7395", linkHash: secretHash("family-link", LINK + "x") });
    expect(again).toEqual({ index: made.index, code: "4821" });
    expect(await raw.run(async (ctx) => (await ctx.db.query("students").collect()).length)).toBe(1);
    const links = await raw.run(async (ctx) => await ctx.db.query("familyLinks").collect());
    expect(links.filter((l) => l.cancelledAt === undefined)).toHaveLength(1);
  });

  test("never in the class: not on the roster, not on the removed list, can't be brought back into the class", async () => {
    const raw = fresh();
    const { owner, id } = await paidBooking(raw);
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    await owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: secretHash("family-link", LINK) });
    const sid = await raw.run(async (ctx) => (await ctx.db.query("students").first())!._id);
    expect((await raw.run(async (ctx) => await classList(ctx))).ids).not.toContain(sid);
    expect(await owner.query(api.state.archived, {})).toEqual([]);
    await expect(owner.mutation(api.students.setArchived, { id: sid, archived: false })).rejects.toThrow(/online student/);
  });

  test("his phone: in by the join link (or index + code); paid = every part of the app like a class student (30 Nov 2026, his answer: \"give all the features to the paid students\")", async () => {
    const raw = fresh();
    const { owner, id } = await paidBooking(raw);
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    const made = await owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: secretHash("family-link", LINK) });
    // A class student of his grade, and Us open on the phones.
    const mate = await raw.run(async (ctx) => await ctx.db.insert("students", { name: "Test Classmate", grade: 11, term: 1, stage: "master" as const, archived: false, present: false, idleMs: 0 }));
    await owner.mutation(api.us.setCfg, { open: true } as never);
    await raw.mutation(api.family.join, { code: LINK, token: FAM, label: "Android" });
    const me = await raw.query(api.family.me, { token: FAM });
    expect(me).toMatchObject({ online: true, until: FREE_UNTIL, us: true });
    expect(me.trial).toBeUndefined();
    expect(me.coins).toEqual({ n: 0, wk: 0, last: 0 });
    expect(Array.isArray(me.gifts)).toBe(true);
    expect(me.fees).toBeUndefined();
    // The race: he and the class student, his row saying he is online (no class badge), theirs not.
    const sid = await raw.run(async (ctx) => (await ctx.db.query("students").withIndex("by_archived", (q) => q.eq("archived", true)).first())!._id);
    const board = await raw.query(api.family.board, { token: FAM });
    const mine = board.rows.find((r) => r.id === sid);
    expect(mine).toMatchObject({ n: "Test S", g: 11, o: true });
    expect(board.rows.find((r) => r.id === mate)?.o).toBeUndefined();
    // Us, a classmate's profile, a cheer, the Shop: his like any student's.
    expect((await raw.query(api.us.feed, { token: FAM } as never)).open).toBe(true);
    const prof = await raw.query(api.family.mate, { token: FAM, id: mate });
    expect(prof.online).toBeUndefined();
    await raw.mutation(api.family.cheer, { token: FAM, id: mate });
    expect(await raw.query(api.coins.shop, { token: FAM } as never)).toBeTruthy();
    // Still never in the hall: no class list, no removed list.
    expect((await raw.run(async (ctx) => await classList(ctx))).ids).not.toContain(sid);
    expect(await owner.query(api.state.archived, {})).toEqual([]);
    // index + code on another phone
    const other = "family-phone-token-online-other-0123456789abcdefgh";
    expect(await raw.mutation(api.family.signIn, { index: made.index, code: "4821", token: other, label: "iPhone" })).toMatchObject({ ok: true });
    expect((await raw.query(api.family.me, { token: other })).online).toBe(true);
    // feedback from an online family reaches the owner
    await raw.mutation(api.family.feedback, { token: FAM, mood: 5, text: "Good", named: true });
    expect((await owner.query(api.families.feedback, {})).items.length).toBe(1);
  });

  test("a trial family: its own map only (the race, Us and the Shop ask for the Rs 500); paying puts him in the race at once", async () => {
    const raw = fresh();
    const { owner, id } = await paidBooking(raw);
    await owner.mutation(api.us.setCfg, { open: true } as never);
    await raw.mutation(api.bookings.orderTrial, { key: KEY, code: "4821", linkHash: secretHash("family-link", LINK) });
    await raw.mutation(api.family.join, { code: LINK, token: FAM, label: "Android" });
    const me = await raw.query(api.family.me, { token: FAM });
    expect(me).toMatchObject({ online: true, trial: true, us: false, gifts: [], cheers: { n: 0, from: [] } });
    expect(me.coins).toBeUndefined();
    for (const call of [
      () => raw.query(api.family.board, { token: FAM }),
      () => raw.query(api.us.feed, { token: FAM } as never),
      () => raw.query(api.coins.shop, { token: FAM } as never),
    ]) {
      await expect(call()).rejects.toThrow(ONLINE_TRIAL);
    }
    const row = () => raw.run(async (ctx) => await ctx.db.query("raceRows").first());
    expect(await row()).toMatchObject({ gone: true, o: true });
    // Paid: his row comes into the race (the bookings side clears `trial`), and the race opens on his phone.
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    expect(await row()).toMatchObject({ gone: false, o: true });
    expect((await raw.query(api.family.board, { token: FAM })).rows.map((r) => r.o)).toEqual([true]);
  });

  test("Settings → Students: each grade's online students after its class list, a trial family's \"not paid\"; never in its numbers", async () => {
    const raw = fresh();
    const { owner, id } = await paidBooking(raw);
    await raw.mutation(api.bookings.orderTrial, { key: KEY, code: "4821", linkHash: secretHash("family-link", LINK) });
    const list = await owner.query(api.state.online, {});
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Test S", grade: 11, paid: false });
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    expect((await owner.query(api.state.online, {}))[0]).toMatchObject({ paid: true });
    expect(await owner.query(api.state.archived, {})).toEqual([]);
  });

  test("paid, he sends the photo of a drawing like any student: the upload address is his, and \u201cgone from ARISTORA\u201d never means him", async () => {
    const raw = fresh();
    const { owner, id } = await paidBooking(raw);
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    await owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: secretHash("family-link", LINK) });
    await raw.mutation(api.family.join, { code: LINK, token: FAM, label: "Android" });
    expect(typeof (await raw.mutation(api.family.photoUrl, { token: FAM }))).toBe("string");
    // He is archived, so every class list, roster, race and count leaves him out \u2014 but he has not left ARISTORA.
    // `photos.ts` and `ai.ts` ask `notHere`, not `archived`: on `archived` alone his photo would be invisible to
    // every teacher AND deleted by the nightly sweep.
    const s = await raw.run(async (ctx) => (await ctx.db.query("students").collect())[0]);
    expect(s.archived).toBe(true);
    expect(notHere(s)).toBe(false);
    expect(notHere({ archived: true, online: undefined })).toBe(true);
    expect(notHere({ archived: false, online: undefined })).toBe(false);
  });

  test("not paid yet, the camera asks for the Rs 500 in Tamil \u2014 never \"this is for the class's students\" in English", async () => {
    const raw = fresh();
    const { owner, id } = await paidBooking(raw);
    await raw.mutation(api.bookings.orderTrial, { key: KEY, code: "4821", linkHash: secretHash("family-link", LINK) });
    await raw.mutation(api.family.join, { code: LINK, token: FAM, label: "Android" });
    expect((await raw.query(api.family.me, { token: FAM })).trial).toBe(true);
    for (const call of [
      () => raw.mutation(api.family.photoUrl, { token: FAM }),
      () => raw.query(api.family.photos, { token: FAM, keys: [] }),
      () => raw.mutation(api.family.setPhoto, { token: FAM, data: "x", type: "image/jpeg" }),
    ]) {
      await expect(call()).rejects.toThrow(ONLINE_TRIAL);
    }
    // Paid: the same camera works.
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    expect(typeof (await raw.mutation(api.family.photoUrl, { token: FAM }))).toBe("string");
  });
});

describe("after the exam (from 18 Dec): gift passes, the younger children's accounts, the family thanked", () => {
  afterEach(() => vi.useRealTimers());
  const keys = (n: number, tag: string) => Array.from({ length: n }, (_, i) => `PassKey_made_on_phone_${tag}${i}xx`);

  test("3 passes with secrets from their phone; a pass used once, by a new number, makes the child's app; his first Level gives the family a pass and a month", async () => {
    const raw = fresh();
    const { owner, id } = await paidBooking(raw);
    await raw.mutation(api.bookings.orderSave, { key: KEY, ...det, sibs: [{ name: "Test Brother", grade: 7 }] });
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    await owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: secretHash("family-link", LINK) });
    await expect(raw.mutation(api.bookings.orderPasses, { key: KEY, keys: keys(3, "a") })).rejects.toThrow(/18 December/);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(M8_FROM + 60_000);
    await raw.mutation(api.bookings.orderPasses, { key: KEY, keys: keys(6, "a") });
    let v = (await raw.query(api.bookings.order, { key: KEY }))!;
    expect(v.passes).toHaveLength(3);
    expect(v.passes.every((p) => p.key && !p.used)).toBe(true);
    // again: no more passes, the same secrets
    await raw.mutation(api.bookings.orderPasses, { key: KEY, keys: keys(6, "b") });
    expect((await raw.query(api.bookings.order, { key: KEY }))!.passes.map((p) => p.key)).toEqual(v.passes.map((p) => p.key));
    const pk = v.passes[0].key!;
    expect(await raw.query(api.bookings.pass, { key: pk })).toMatchObject({ from: "Test Online Student", used: false });
    const claim = { key: pk, name: "Test Cousin", grade: 8, code: "5930", linkHash: secretHash("family-link", "cousin-link-0001") };
    await expect(raw.mutation(api.bookings.claimPass, { ...claim, phone: "077 000 0011" })).rejects.toThrow(/already with ARISTORA/);
    await expect(raw.mutation(api.bookings.claimPass, { ...claim, grade: 5, phone: "077 000 0022" })).rejects.toThrow(/Grade 6 to 11/);
    const got = await raw.mutation(api.bookings.claimPass, { ...claim, phone: "077 000 0022" });
    expect(got.code).toBe("5930");
    await expect(raw.mutation(api.bookings.claimPass, { ...claim, phone: "077 000 0033" })).rejects.toThrow(/Already used/);
    const cousin = await raw.run(async (ctx) => (await ctx.db.query("students").collect()).find((x) => x.name === "Test C")!);
    expect(cousin).toMatchObject({ online: true, archived: true, grade: 8, until: FREE_UNTIL });
    expect(cousin.gift).toBeTruthy();
    // the younger brother's app, made on their link
    const kids = await raw.mutation(api.bookings.orderKids, { key: KEY, items: [{ i: 0, code: "6142", linkHash: secretHash("family-link", "brother-link-0001") }] });
    expect(kids[0]).toMatchObject({ i: 0, code: "6142" });
    v = (await raw.query(api.bookings.order, { key: KEY }))!;
    expect(v.kids[0]).toEqual({ index: kids[0].index, pin: "6142" });
    expect(v.passes[0]).toMatchObject({ used: true, child: "Test", grade: 8, done: false });
    // the cousin's first Level: the family gets a 4th pass (no secret until their page gives it one) and a month
    await raw.run(async (ctx) => await rewardGift(ctx, (await ctx.db.get(cousin._id))!, Date.now()));
    await raw.run(async (ctx) => await rewardGift(ctx, (await ctx.db.get(cousin._id))!, Date.now())); // once only
    v = (await raw.query(api.bookings.order, { key: KEY }))!;
    expect(v.bonus).toBe(1);
    expect(v.passes).toHaveLength(4);
    expect(v.passes[3]).toMatchObject({ key: null, earned: true });
    expect(v.passes[0].done).toBe(true);
    const family = await raw.run(async (ctx) => (await ctx.db.query("students").collect()).filter((x) => x.bk === id));
    expect(family.map((x) => x.until)).toEqual([FREE_UNTIL + MONTH_MS, FREE_UNTIL + MONTH_MS]);
    expect((await owner.query(api.bookings.list, {})).stats).toEqual({ apps: 1, inApp: 0, kids: 1, passes: 3, used: 1, done: 1 });
  });
});
