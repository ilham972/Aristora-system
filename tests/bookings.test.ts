// Bookings from the website (26 Nov 2026, temporary: the O/L Prediction Paper 2026 on aristora.org/ol-prediction-2026).
// `bookings.add` is open on purpose (no sign-in on the website): what it keeps, what it refuses, the same person once,
// robots, the daily cap. Everything else is the owner's. Made-up names and numbers only.

import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import {
  BOOK_CFG,
  BOOK_DAY_CAP,
  bookAddr,
  bookPhone,
  bookText,
  cleanBooking,
  cleanDetails,
  fillMsg,
  M6_FROM,
  M7_FROM,
  MSGS,
  nextMsg,
  NOBODY,
  personRef,
  prettyPhone,
  readCfg,
  referrals,
  stepOf,
  taDate,
} from "../convex/lib/bookings";
import schema from "../convex/schema";
import { addPerson, asOwner, asPhone } from "./helpers";

const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
const NILA = "teacher-phone-nila-0123456789abcdefghijklmnopqrst";
const one = { item: "ol-2026", name: "Test Student", phone: "077 000 0001", ref: "Test Friend", code: "OL26-AB2C" };

describe("what a booking may hold (lib/bookings.ts)", () => {
  test("Sri Lankan mobile numbers in their usual forms; anything else is refused", () => {
    expect(bookPhone("077 000 0001")).toBe("0770000001");
    expect(bookPhone("77 000 0001")).toBe("0770000001");
    expect(bookPhone("+94 77 000 0001")).toBe("0770000001");
    expect(bookPhone("94770000001")).toBe("0770000001");
    expect(bookPhone("0112345678")).toBe(""); // a land line
    expect(bookPhone("07700000")).toBe("");
    expect(bookPhone(42)).toBe("");
  });

  test("names: single spaces, no control characters, at most 60 letters", () => {
    expect(bookText("  Test \n  Student ")).toBe("Test Student");
    expect(bookText("x".repeat(80))).toHaveLength(60);
  });

  test("a booking is checked field by field", () => {
    expect(cleanBooking(one)).toEqual({ item: "ol-2026", name: "Test Student", phone: "0770000001", ref: "Test Friend", code: "OL26-AB2C" });
    expect(cleanBooking({ ...one, item: "other" })).toBe("Unknown item.");
    expect(cleanBooking({ ...one, name: " a " })).toBe("A name is needed.");
    expect(cleanBooking({ ...one, phone: "123" })).toBe("A Sri Lankan mobile number is needed.");
    expect(cleanBooking({ ...one, ref: "" })).toBe("Who told them is needed.");
    expect(cleanBooking({ ...one, code: "OL26-0000" })).toBe("Bad booking code."); // 0 is never in a code
    expect(cleanBooking({ ...one, code: "ol26-ab2c" })).toMatchObject({ code: "OL26-AB2C" });
    expect(prettyPhone("0770000001")).toBe("077 000 0001");
  });

  test("who brought how many: spellings counted together, confirmed ones apart, nobody apart", () => {
    const r = referrals([{ ref: "Test Friend" }, { ref: " test  friend ", ok: 1 }, { ref: "Other" }, { ref: NOBODY }, { ref: NOBODY }]);
    expect(r.nobody).toBe(2);
    expect(r.byRef).toEqual([
      { ref: "Test Friend", n: 2, ok: 1 },
      { ref: "Other", n: 1, ok: 0 },
    ]);
  });
});

describe("bookings on the server", () => {
  test("the website books with no sign-in; the owner sees it, the count on the gear, and confirms it", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    expect(await raw.mutation(api.bookings.add, one)).toEqual({ code: "OL26-AB2C", again: false });

    const list = await owner.query(api.bookings.list, {});
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ name: "Test Student", phone: "0770000001", ref: "Test Friend", code: "OL26-AB2C", ok: null });
    expect((await owner.query(api.bookings.newCount, {})).n).toBe(1);
    expect((await owner.query(api.bookings.newCount, {})).last).toMatchObject({ name: "Test Student", ref: "Test Friend" });

    await owner.mutation(api.bookings.seen, { at: list.items[0].at });
    expect((await owner.query(api.bookings.newCount, {})).n).toBe(0);
    // read, the newest booking is still told (the app chimes when it changes)
    expect((await owner.query(api.bookings.newCount, {})).last).toMatchObject({ name: "Test Student" });

    await owner.mutation(api.bookings.confirm, { id: list.items[0].id, ok: true });
    expect((await owner.query(api.bookings.list, {})).items[0].ok).toBeGreaterThan(0);
    await owner.mutation(api.bookings.confirm, { id: list.items[0].id, ok: false });
    expect((await owner.query(api.bookings.list, {})).items[0].ok).toBeNull();

    await owner.mutation(api.bookings.remove, { id: list.items[0].id });
    expect((await owner.query(api.bookings.list, {})).items).toHaveLength(0);
  });

  test("the same number and name book once (the first code comes back); a sister on the same phone is her own booking", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    await raw.mutation(api.bookings.add, one);
    expect(await raw.mutation(api.bookings.add, { ...one, name: " test student ", code: "OL26-ZZ9Z" })).toEqual({ code: "OL26-AB2C", again: true });
    expect(await raw.mutation(api.bookings.add, { ...one, name: "Test Sister", code: "OL26-QQ3Q" })).toEqual({ code: "OL26-QQ3Q", again: false });
    expect((await owner.query(api.bookings.list, {})).items).toHaveLength(2);
  });

  test("bad fields are refused; a robot (the hidden field) is told all went well and nothing is kept", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    await expect(raw.mutation(api.bookings.add, { ...one, phone: "0112345678" })).rejects.toThrow(/mobile number/);
    await expect(raw.mutation(api.bookings.add, { ...one, item: "free-books" })).rejects.toThrow(/Unknown item/);
    expect(await raw.mutation(api.bookings.add, { ...one, hp: "http://spam" })).toEqual({ code: "OL26-AB2C", again: false });
    expect((await owner.query(api.bookings.list, {})).items).toHaveLength(0);
  });

  test("at most BOOK_DAY_CAP bookings in a day", async () => {
    const raw = fresh();
    await raw.run(async (ctx) => {
      const now = Date.now();
      for (let i = 0; i < BOOK_DAY_CAP; i++) {
        await ctx.db.insert("bookings", { item: "ol-2026", name: `N${i}`, phone: "0770000002", ref: "R", code: "OL26-AAAA", at: now - i });
      }
    });
    await expect(raw.mutation(api.bookings.add, one)).rejects.toThrow(/Too many bookings today/);
  });

  test("only the owner reads, counts, confirms or removes them: not a teacher, not a signed-out phone", async () => {
    const raw = fresh();
    await asOwner(raw);
    await raw.mutation(api.bookings.add, one);
    await addPerson(raw, { name: "Nila", token: NILA, tabs: ["correction"], can: ["feedback", "reports", "students"] });
    const nila = asPhone(raw, NILA);
    await expect(nila.query(api.bookings.list, {})).rejects.toThrow();
    await expect(nila.query(api.bookings.newCount, {})).rejects.toThrow();
    await expect(raw.query(api.bookings.list, {})).rejects.toThrow(/signed out/);
    const id = await raw.run(async (ctx) => (await ctx.db.query("bookings").first())!._id);
    await expect(nila.mutation(api.bookings.confirm, { id, ok: true })).rejects.toThrow();
    await expect(nila.mutation(api.bookings.remove, { id })).rejects.toThrow();
    await expect(raw.mutation(api.bookings.seen, { at: Date.now() })).rejects.toThrow(/signed out/);
  });
});

// ---- After the booking (28 Nov 2026, the plan after booking): the steps, the messages, the family's link. Made-up
// names, numbers and addresses only. ----

const KEY = "Fam1lyL1nk_made-on-phone_0001";
const det = { kid: "Test Student", school: "Test School", district: "Batticaloa", way: "post", addr: "No 1, Test Road\nTest Town", tel: "", sibs: [] as { name: string; grade: number }[] };

describe("after the booking: the rules (lib/bookings.ts)", () => {
  test("details: every field checked; the address only for the post; younger ones in grade 6 to 11", () => {
    expect(cleanDetails(det)).toEqual({ kid: "Test Student", school: "Test School", district: "Batticaloa", way: "post", addr: "No 1, Test Road\nTest Town", tel: "", sibs: [] });
    expect(cleanDetails({ ...det, school: "" })).toMatch(/school/);
    expect(cleanDetails({ ...det, district: "Atlantis" })).toMatch(/district/);
    expect(cleanDetails({ ...det, addr: "short" })).toMatch(/address/);
    expect(cleanDetails({ ...det, way: "collect", addr: "short" })).toMatchObject({ way: "collect", addr: "" });
    expect(cleanDetails({ ...det, tel: "0112345678" })).toMatch(/mobile/);
    expect(cleanDetails({ ...det, tel: "77 000 0009" })).toMatchObject({ tel: "0770000009" });
    expect(cleanDetails({ ...det, sibs: [{ name: "Test Brother", grade: 7 }, { name: " ", grade: 3 }] })).toMatchObject({ sibs: [{ name: "Test Brother", grade: 7 }] });
    expect(cleanDetails({ ...det, sibs: [{ name: "Test Baby", grade: 3 }] })).toMatch(/grade 6 to 11/);
    expect(cleanDetails({ ...det, sibs: Array(5).fill({ name: "X Y", grade: 7 }) })).toMatch(/4/);
    expect(bookAddr("  a\u0007b \r\n\n  c  ")).toBe("a b\nc");
  });

  test("the step and the next message follow the family's progress and the date", () => {
    const cfg = BOOK_CFG;
    const t0 = cfg.lastAt - 60_000;
    expect(stepOf({})).toBe("new");
    expect(nextMsg({}, t0, cfg)).toBe("m1");
    const sent = { m1: 1 };
    expect(stepOf({ sent })).toBe("messaged");
    expect(nextMsg({ sent }, t0, cfg)).toBe("m2");
    expect(nextMsg({ sent: { ...sent, m2: 2 } }, t0, cfg)).toBeNull();
    // too late for the post: M9 once; a village family still collects
    expect(nextMsg({ sent }, cfg.lastAt + 1, cfg)).toBe("m9");
    expect(stepOf({ sent: { m1: 1, m9: 2 } })).toBe("closed");
    expect(nextMsg({ sent, det: { way: "collect" } }, cfg.lastAt + 1, cfg)).toBe("m5");
    // paid: the receipt; posted: the number; the plan from 9 Dec; after maths
    const paid = { sent, det: { way: "post" as const }, paidAt: 5 };
    expect(stepOf(paid)).toBe("paid");
    expect(nextMsg(paid, t0, cfg)).toBe("m3");
    expect(nextMsg({ ...paid, sent: { m1: 1, m3: 2 } }, t0, cfg)).toBeNull(); // the next thing is a tap: Posted
    const posted = { ...paid, sent: { m1: 1, m3: 2 }, postAt: 6 };
    expect(stepOf(posted)).toBe("posted");
    expect(nextMsg(posted, t0, cfg)).toBe("m4");
    expect(nextMsg({ ...posted, sent: { m1: 1, m3: 2, m4: 3 } }, M6_FROM, cfg)).toBe("m6");
    expect(nextMsg({ ...posted, sent: { m1: 1, m3: 2, m4: 3, m6: 4 } }, M7_FROM, cfg)).toBe("m7");
    expect(stepOf({ ...posted, arrAt: 7 })).toBe("done");
    expect(stepOf({ ...posted, refAt: 8 })).toBe("refund");
    expect(nextMsg({ ...posted, refAt: 8 }, M7_FROM, cfg)).toBeNull();
  });

  test("a message filled in: braces, a line with an empty brace left out, tagged lines for that family only", () => {
    const t = "Hi {name}\nVideo: {video}\n[post] Posted soon\n[collect] Come to {place}\n[unpaid] Bring Rs {total}\nKeep {unknown}";
    expect(fillMsg(t, { name: "A", video: "", place: "the class", total: "500" }, { post: true, collect: false, app: false, paid: false })).toBe(
      "Hi A\nPosted soon\nBring Rs 500\nKeep {unknown}",
    );
    expect(fillMsg(t, { name: "A", video: "https://v", place: "the class", total: "500" }, { post: false, collect: true, app: false, paid: true })).toBe(
      "Hi A\nVideo: https://v\nCome to the class\nKeep {unknown}",
    );
    // the default M1 with no video link and a channel as "who told": both lines go
    const m1 = MSGS.find((m) => m.id === "m1")!.text;
    const out = fillMsg(m1, { name: "Test Student", me: "", ref: personRef("Facebook"), video: "", link: "https://app.aristora.org/b/#x", code: "OL26-AB2C", deadline: "D" }, { post: false, collect: false, app: false, paid: false });
    expect(out).not.toMatch(/\{/);
    expect(out).not.toMatch(/video-ல/);
    expect(out).toMatch(/OL26-AB2C/);
    expect(personRef("Test Friend")).toBe("Test Friend");
    expect(personRef(NOBODY)).toBe("");
    expect(personRef(" whatsapp status ")).toBe("");
    expect(taDate(Date.parse("2026-12-03T21:00:00+05:30"), true)).toBe("டிசம்பர் 3, வியாழன் இரவு 9 மணி");
    expect(taDate(Date.parse("2026-12-12T10:30:00+05:30"), true)).toBe("டிசம்பர் 12, சனி காலை 10.30 மணி");
  });

  test("settings read safely: missing or odd values are the defaults", () => {
    expect(readCfg(undefined)).toEqual(BOOK_CFG);
    expect(readCfg({ price: -3, post: 150, wa: "77 000 0005", msgs: { m1: "Hi", zz: "x", m2: 5 } })).toMatchObject({ price: 500, post: 150, wa: "0770000005", msgs: { m1: "Hi" } });
  });
});

describe("after the booking: on the server", () => {
  const book = async (raw: ReturnType<typeof fresh>) => {
    await raw.mutation(api.bookings.add, one);
    return await raw.run(async (ctx) => (await ctx.db.query("bookings").first())!._id);
  };

  test("the family's link: a secret per booking made on the phone, kept for good; the page sees only its own booking and saves its details", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const id = await book(raw);
    // the secret is checked and kept once
    await expect(owner.mutation(api.bookings.setKeys, { items: [{ id, key: "short" }] })).rejects.toThrow(/safe link/);
    expect(await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY }] })).toBe(1);
    expect(await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY.replace("0001", "0002") }] })).toBe(0);
    expect((await owner.query(api.bookings.list, {})).items[0].key).toBe(KEY);
    // open: only with the secret, only that booking
    expect(await raw.query(api.bookings.order, { key: "OL26-AB2C" })).toBeNull();
    expect(await raw.query(api.bookings.order, { key: KEY.replace("0001", "9999") })).toBeNull();
    const v = await raw.query(api.bookings.order, { key: KEY });
    expect(v).toMatchObject({ name: "Test Student", code: "OL26-AB2C", det: null, price: 500, post: 0, paidAt: null, app: null, closed: false });
    await expect(raw.mutation(api.bookings.orderSave, { key: KEY, ...det, school: "" })).rejects.toThrow(/school/);
    await expect(raw.mutation(api.bookings.orderSave, { key: "OL26-AB2C", ...det })).rejects.toThrow(/link/);
    await raw.mutation(api.bookings.orderSave, { key: KEY, ...det, sibs: [{ name: "Test Brother", grade: 7 }] });
    const row = (await owner.query(api.bookings.list, {})).items[0];
    expect(row.det).toMatchObject({ kid: "Test Student", district: "Batticaloa", way: "post", by: "family", sibs: [{ name: "Test Brother", grade: 7 }] });
    // his settings reach the page (the bank only as he typed it)
    await owner.mutation(api.bookings.setCfg, { post: 150, bank: "Test Bank\nAcc 000", wa: "077 000 0005" });
    expect(await raw.query(api.bookings.order, { key: KEY })).toMatchObject({ post: 150, bank: "Test Bank\nAcc 000", wa: "0770000005" });
    // once posted, the family can't change it any more
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    await owner.mutation(api.bookings.setPost, { id, no: "rr 123 lk" });
    await expect(raw.mutation(api.bookings.orderSave, { key: KEY, ...det })).rejects.toThrow(/Already sent/);
    expect(await raw.query(api.bookings.order, { key: KEY })).toMatchObject({ paid: 650, postNo: "RR 123 LK" });
  });

  test("paid, posted, arrived, refunded; collected with the cash; the take-backs; messages marked sent", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const id = await book(raw);
    const get = async () => (await owner.query(api.bookings.list, {})).items[0];
    await owner.mutation(api.bookings.mark, { id, m: "m1", on: true });
    expect((await get()).sent.m1).toBeGreaterThan(0);
    await owner.mutation(api.bookings.mark, { id, m: "m1", on: false });
    expect((await get()).sent.m1).toBeUndefined();
    await expect(owner.mutation(api.bookings.setPost, { id, no: "RR1" })).rejects.toThrow(/paid first/);
    await expect(owner.mutation(api.bookings.pay, { id, amount: 0 })).rejects.toThrow(/amount/);
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    expect(await get()).toMatchObject({ paid: 650 });
    await owner.mutation(api.bookings.setPost, { id, no: "RR1234" });
    await expect(owner.mutation(api.bookings.pay, { id, amount: null })).rejects.toThrow(/posted or collected/);
    await owner.mutation(api.bookings.setArrived, { id, v: "no" });
    expect((await get()).missAt).toBeGreaterThan(0);
    await owner.mutation(api.bookings.setArrived, { id, v: "yes" });
    expect(await get()).toMatchObject({ missAt: null });
    expect((await get()).arrAt).toBeGreaterThan(0);
    await owner.mutation(api.bookings.setRefund, { id, on: true });
    expect((await get()).refAt).toBeGreaterThan(0);
    await owner.mutation(api.bookings.setRefund, { id, on: false });
    await owner.mutation(api.bookings.setPost, { id, no: null });
    expect(await get()).toMatchObject({ postAt: null, post: null, arrAt: null });
    await owner.mutation(api.bookings.pay, { id, amount: null });
    expect(await get()).toMatchObject({ paidAt: null, paid: null });
    // the village: collected, the cash taken then
    await expect(owner.mutation(api.bookings.setCollected, { id, on: true })).rejects.toThrow(/cash/);
    await owner.mutation(api.bookings.setCollected, { id, on: true, cash: 500 });
    expect(await get()).toMatchObject({ paid: 500 });
    expect((await get()).collAt).toBeGreaterThan(0);
  });

  test("a helper with the Bookings extra works the bookings, but not the settings or Remove; a teacher without it can't", async () => {
    const raw = fresh();
    await asOwner(raw);
    const id = await book(raw);
    await addPerson(raw, { name: "Nila", token: NILA, tabs: ["correction"], can: ["bookings"] });
    const nila = asPhone(raw, NILA);
    expect((await nila.query(api.bookings.list, {})).items).toHaveLength(1);
    expect((await nila.query(api.bookings.cfg, {})).owner).toBe(false);
    await nila.mutation(api.bookings.pay, { id, amount: 500 });
    await nila.mutation(api.bookings.saveDetails, { id, ...det, way: "collect" });
    expect((await nila.query(api.bookings.list, {})).items[0].det).toMatchObject({ way: "collect", by: "staff" });
    await expect(nila.mutation(api.bookings.setCfg, { price: 1 })).rejects.toThrow(/owner/);
    await expect(nila.mutation(api.bookings.remove, { id })).rejects.toThrow(/owner/);
    const other = "teacher-phone-raj-0123456789abcdefghijklmnopqrstu";
    await addPerson(raw, { name: "Raj", token: other, tabs: ["correction"], can: ["money"] });
    await expect(asPhone(raw, other).query(api.bookings.list, {})).rejects.toThrow(/Bookings/);
  });

  test("settings (the owner): bad values refused, his words kept and reset, the taste picture is an image", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    await expect(owner.mutation(api.bookings.setCfg, { price: 0 })).rejects.toThrow(/price/);
    await expect(owner.mutation(api.bookings.setCfg, { wa: "0112345678" })).rejects.toThrow(/WhatsApp/);
    await expect(owner.mutation(api.bookings.setCfg, { video: "youtube.com/x" })).rejects.toThrow(/https/);
    await owner.mutation(api.bookings.setCfg, { msg: { id: "m2", text: "  My words {name}  " } });
    expect((await owner.query(api.bookings.cfg, {})).msgs).toEqual({ m2: "My words {name}" });
    await owner.mutation(api.bookings.setCfg, { msg: { id: "m2", text: "" } });
    expect((await owner.query(api.bookings.cfg, {})).msgs).toEqual({});
    const txt = await raw.run(async (ctx) => await ctx.storage.store(new Blob(["x"], { type: "text/plain" })));
    await expect(owner.mutation(api.bookings.setTaste, { file: txt })).rejects.toThrow(/picture/);
    const pic = await raw.run(async (ctx) => await ctx.storage.store(new Blob(["x"], { type: "image/png" })));
    await owner.mutation(api.bookings.setTaste, { file: pic });
    expect((await owner.query(api.bookings.cfg, {})).taste).toBe(pic);
  });

  test("a booking typed in by hand (a WhatsApp one): checked like the website's, the same person once", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const r = await owner.mutation(api.bookings.addHand, { name: "Hand Student", phone: "077 000 0007", ref: NOBODY, code: "OL26-HH7H" });
    expect(r.again).toBe(false);
    expect(await owner.mutation(api.bookings.addHand, { name: "hand student", phone: "0770000007", ref: NOBODY, code: "OL26-JJ8J" })).toEqual({ id: r.id, again: true });
    await expect(owner.mutation(api.bookings.addHand, { name: "X", phone: "1", ref: NOBODY, code: "OL26-KK9K" })).rejects.toThrow();
    expect((await owner.query(api.bookings.list, {})).items[0]).toMatchObject({ name: "Hand Student", hand: true });
  });
});
