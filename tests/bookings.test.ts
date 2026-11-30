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
  lastOf,
  M6_FROM,
  M7_FROM,
  M8_FROM,
  MSG_IDS,
  MSG_WAYS,
  msgLabel,
  MSGS,
  msgsFor,
  msgsOn,
  nextMsg,
  nextStep,
  NOBODY,
  onWhatsApp,
  personRef,
  prettyPhone,
  readCfg,
  referrals,
  stepOf,
  taDate,
  totalOf,
} from "../convex/lib/bookings";
import { FREE_UNTIL } from "../convex/lib/onlineStudent";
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
    expect(await raw.mutation(api.bookings.add, one)).toMatchObject({ code: "OL26-AB2C", again: false });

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
    expect(await raw.mutation(api.bookings.add, { ...one, name: " test student ", code: "OL26-ZZ9Z" })).toMatchObject({ code: "OL26-AB2C", again: true });
    expect(await raw.mutation(api.bookings.add, { ...one, name: "Test Sister", code: "OL26-QQ3Q" })).toMatchObject({ code: "OL26-QQ3Q", again: false });
    expect((await owner.query(api.bookings.list, {})).items).toHaveLength(2);
  });

  test("bad fields are refused; a robot (the hidden field) is told all went well and nothing is kept", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    await expect(raw.mutation(api.bookings.add, { ...one, phone: "0112345678" })).rejects.toThrow(/mobile number/);
    await expect(raw.mutation(api.bookings.add, { ...one, item: "free-books" })).rejects.toThrow(/Unknown item/);
    expect(await raw.mutation(api.bookings.add, { ...one, hp: "http://spam" })).toMatchObject({ code: "OL26-AB2C", again: false });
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
/** The way most families take since 29 Nov 2026: the book in the app (no address). */
const app = { ...det, way: "app", addr: "" };

describe("after the booking: the rules (lib/bookings.ts)", () => {
  test("details: every field checked; the address only for the post; younger ones in grade 6 to 11", () => {
    expect(cleanDetails(det)).toEqual({ kid: "Test Student", school: "Test School", district: "Batticaloa", way: "post", addr: "No 1, Test Road\nTest Town", tel: "", sibs: [], gifts: [] });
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
    // cash on delivery (29 Nov 2026) needs the address like the post; any other way is refused
    expect(cleanDetails({ ...det, way: "cod" })).toMatchObject({ way: "cod", addr: "No 1, Test Road\nTest Town" });
    expect(cleanDetails({ ...det, way: "cod", addr: "short" })).toMatch(/address/);
    expect(cleanDetails({ ...det, way: "drone" })).toMatch(/how/);
    // the book in the app (29 Nov 2026): no address, no delivery phone kept
    expect(cleanDetails({ ...det, way: "app", tel: "077 000 0009" })).toMatchObject({ way: "app", addr: "", tel: "" });
    // the gifted children: grade 6 to 11, who they are (cousin when unknown), the parent's number checked, 6 at most
    const g = { name: "Test Cousin", grade: 8, rel: "friend", tel: "77 000 0042" };
    expect(cleanDetails({ ...det, gifts: [g, { name: " ", grade: 1, rel: "x", tel: "" }] })).toMatchObject({ gifts: [{ name: "Test Cousin", grade: 8, rel: "friend", tel: "0770000042" }] });
    expect(cleanDetails({ ...det, gifts: [{ ...g, rel: "stranger" }] })).toMatchObject({ gifts: [{ rel: "cousin" }] });
    expect(cleanDetails({ ...det, gifts: [{ ...g, grade: 12 }] })).toMatch(/grade 6 to 11/);
    expect(cleanDetails({ ...det, gifts: [{ ...g, tel: "0112345678" }] })).toMatch(/077 123 4567/);
    expect(cleanDetails({ ...det, gifts: Array(7).fill(g) })).toMatch(/6/);
  });

  test("two ways to pay (29 Nov 2026): bank + post until its day, cash on delivery until its own; what each costs", () => {
    const cfg = { ...BOOK_CFG, post: 150, cod: true, codFee: 400 };
    expect(totalOf(cfg, "post")).toBe(650);
    expect(totalOf(cfg, "cod")).toBe(900);
    expect(totalOf(cfg, "collect")).toBe(500);
    expect(lastOf(cfg, "post")).toBe(cfg.lastAt);
    expect(lastOf(cfg, "cod")).toBe(cfg.codLastAt);
    expect(lastOf(cfg, "collect")).toBe(Infinity);
    expect(lastOf(cfg, "app")).toBe(cfg.appLastAt);
    expect(lastOf(cfg, null)).toBe(cfg.appLastAt); // nothing chosen yet: the latest way offered (the app, 13 Dec)
    expect(lastOf({ ...cfg, appLastAt: 0, postOn: true, cod: false }, null)).toBe(cfg.lastAt);
    expect(totalOf(cfg, "app")).toBe(500);
    const sent = { m1: 1 };
    // their way (post) over while the app is open: ME once; every way over: M9
    expect(nextMsg({ sent, det: { way: "post" as const } }, cfg.lastAt + 1, cfg)).toBe("me");
    expect(nextMsg({ sent: { ...sent, me: 2 }, det: { way: "post" as const } }, cfg.lastAt + 1, cfg)).toBeNull();
    expect(nextMsg({ sent }, cfg.lastAt + 1, cfg)).toBe("m2");
    expect(nextMsg({ sent }, cfg.appLastAt + 1, cfg)).toBe("m9");
    // cash on delivery: MC (confirmed), then a tap (Sent), MD (the number and the app), delivered = paid, after maths M7
    const cod = { sent, det: { way: "cod" as const } };
    expect(nextMsg(cod, cfg.lastAt + 1, cfg)).toBe("mc");
    expect(nextMsg({ ...cod, sent: { m1: 1, mc: 2 } }, cfg.lastAt + 1, cfg)).toBeNull();
    expect(nextMsg(cod, cfg.codLastAt + 1, cfg)).toBe("m9"); // never confirmed, too late now
    // the book in the app: M1, one reminder, M9 after its day; paid = done: M3, the plan on 9 Dec, after maths, M8
    const dig = { sent, det: { way: "app" as const } };
    expect(nextMsg(dig, cfg.lastAt + 1, cfg)).toBe("m2");
    expect(nextMsg({ ...dig, sent: { m1: 1, m2: 2 } }, cfg.lastAt + 1, cfg)).toBeNull();
    expect(nextMsg(dig, cfg.appLastAt + 1, cfg)).toBe("m9");
    const paidApp = { ...dig, paidAt: 5 };
    expect(stepOf(paidApp)).toBe("paid"); // the book in the app ends at Paid: the word he taps and counts
    // the app's own day over while a later post day is open: too late for them (never ME: its words are the post's)
    expect(nextMsg(dig, cfg.appLastAt + 1, { ...cfg, postOn: true, lastAt: cfg.appLastAt + 86_400_000 })).toBe("m9");
    expect(nextMsg(paidApp, cfg.lastAt, cfg)).toBe("m3");
    expect(nextMsg({ ...paidApp, sent: { m1: 1, m3: 2 } }, M6_FROM, cfg)).toBe("m6");
    expect(nextMsg({ ...paidApp, sent: { m1: 1, m3: 2, m6: 3 } }, M7_FROM, cfg)).toBe("m7");
    const out = { ...cod, sent: { m1: 1, mc: 2 }, postAt: 6 };
    expect(stepOf(out)).toBe("posted");
    expect(nextMsg(out, cfg.codLastAt + 1, cfg)).toBe("md");
    const md = { ...out, sent: { m1: 1, mc: 2, md: 3 } };
    expect(nextMsg(md, M7_FROM, cfg)).toBeNull(); // not delivered yet: no M7
    expect(nextMsg({ ...md, paidAt: 7, arrAt: 7 }, M7_FROM, cfg)).toBe("m7");
    expect(nextMsg({ ...md, paidAt: 7, arrAt: 7, sent: { ...md.sent, m7: 8 } }, M8_FROM, cfg, true)).toBe("m8");
    expect(stepOf({ ...md, paidAt: 7, arrAt: 7 })).toBe("done");
    // refused at the door: it came back; nothing more to send
    expect(stepOf({ ...md, retAt: 9 })).toBe("returned");
    expect(nextMsg({ ...md, retAt: 9 }, M7_FROM, cfg)).toBeNull();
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
    // the post's day over: the app is still open (M2); after the app's day too: M9 once; a village family still collects
    expect(nextMsg({ sent }, cfg.lastAt + 1, cfg)).toBe("m2");
    expect(nextMsg({ sent }, cfg.appLastAt + 1, cfg)).toBe("m9");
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
    const out = fillMsg(
      m1,
      { name: "Test Student", me: "", ref: personRef("Facebook"), video: "", link: "https://app.aristora.org/b/#x", code: "OL26-AB2C", deadline: "D", codline: "", price: "500" },
      { post: false, collect: false, app: false, paid: false },
    );
    expect(out).not.toMatch(/\{/);
    expect(out).not.toMatch(/video/);
    expect(out).not.toMatch(/Cash on delivery/); // not offered: its line goes
    expect(out).toMatch(/book பண்ணினதுக்கு நன்றி!/); // the thanks stays when nobody told them
    expect(out).toMatch(/app\.aristora\.org\/b\/#x/);
    // with the video: it comes first, before the link (WhatsApp shows the first link's picture)
    const withVideo = fillMsg(m1, { name: "A", me: "M", ref: "Test Friend", video: "https://youtu.be/x", link: "https://app.aristora.org/b/#x", deadline: "D", codline: "C", price: "500" }, { post: false, collect: false, app: false, paid: false });
    expect(withVideo.indexOf("https://youtu.be/x")).toBeGreaterThan(0);
    expect(withVideo.indexOf("https://youtu.be/x")).toBeLessThan(withVideo.indexOf("https://app.aristora.org/b/#x"));
    expect(withVideo).toMatch(/Test Friend சொல்லித்தான்/);
    expect(withVideo).toMatch(/கடைசி நாள்: D/);
    expect(personRef("Test Friend")).toBe("Test Friend");
    expect(personRef(NOBODY)).toBe("");
    expect(personRef(" whatsapp status ")).toBe("");
    expect(taDate(Date.parse("2026-12-03T21:00:00+05:30"), true)).toBe("டிசம்பர் 3, வியாழன் இரவு 9 மணி");
    expect(taDate(Date.parse("2026-12-12T10:30:00+05:30"), true)).toBe("டிசம்பர் 12, சனி காலை 10.30 மணி");
  });

  test("each family sees only its own way's messages: the app's when post and cash on delivery are off (his ask, 29 Nov 2026 evening)", () => {
    const dig = BOOK_CFG; // the default: the book in the app only (no post, no cash on delivery, no village)
    // (the SMS first since 30 Nov 2026: the first contact for a family not on WhatsApp with him)
    const APP = ["sms", "m1", "m2", "m3", "m6", "m7", "m8", "m9"];
    expect(msgsFor(dig, null)).toEqual(APP);
    expect(msgsFor(dig, "app")).toEqual(APP);
    expect(msgsOn(dig)).toEqual(APP);
    expect(msgsFor(dig, "post")).toEqual(["sms", "m1", "m2", "me", "m3", "m4", "m6", "m7", "m8", "m9"]);
    expect(msgsFor(dig, "cod")).toEqual(["sms", "m1", "mc", "md", "m7", "m8", "m9"]);
    expect(msgsFor(dig, "collect")).toEqual(["sms", "m1", "m3", "m5", "m7", "m8"]);
    // a message already sent stays (with its undo), whatever the way now
    expect(msgsFor(dig, "app", { m1: 1, m4: 2 })).toEqual(["sms", "m1", "m2", "m3", "m4", "m6", "m7", "m8", "m9"]);
    // the ways he turns on bring their messages back (nothing chosen yet: every way offered)
    expect(msgsFor({ ...dig, place: "the class" }, null)).toContain("m5");
    expect(msgsOn({ ...dig, cod: true })).toEqual(["sms", "m1", "m2", "mc", "m3", "md", "m6", "m7", "m8", "m9"]);
    expect(msgsOn({ ...dig, postOn: true })).toEqual(["sms", "m1", "m2", "me", "m3", "m4", "m6", "m7", "m8", "m9"]);
    expect(Object.keys(MSG_WAYS).sort()).toEqual([...MSG_IDS].sort());
    // named for what they do in the app; the post's names for a posted book
    expect(msgLabel("m6", "app")).toBe("M6 · How far? + the last days' plan");
    expect(msgLabel("m6", null)).toBe("M6 · How far? + the last days' plan");
    expect(msgLabel("m6", "post")).toBe("M6 · Arrived? + the plan");
    expect(msgLabel("m3", "collect")).toBe("M3 · Paid: receipt (+ app)");
    expect(msgLabel("m1", "app")).toBe(MSGS[0].label);
  });

  test("every message the steps give a family is among its way's (a sweep over ways, taps and days)", () => {
    const cfg = { ...BOOK_CFG, postOn: true, cod: true, codFee: 400, place: "the class" };
    const days = [cfg.lastAt - 60_000, cfg.lastAt + 1, cfg.codLastAt + 1, M6_FROM, cfg.appLastAt + 1, M7_FROM, M8_FROM + 1];
    let seen = 0;
    for (const way of [null, "app", "post", "cod", "collect"] as const)
      for (const paid of [false, true])
        // (the server posts no book of the app or the class: setPost refuses)
        for (const posted of way === "app" || way === "collect" ? [false] : [false, true])
          for (const end of [false, true])
            for (const now of days)
              for (const passes of [false, true]) {
                const b = {
                  sent: {} as Record<string, number>,
                  det: way ? { way } : null,
                  paidAt: paid ? 5 : null,
                  postAt: posted ? 6 : null,
                  collAt: end && way === "collect" ? 7 : null,
                  arrAt: end && way !== "collect" ? 7 : null,
                };
                // send each next message in turn, as he would
                for (let i = 0; i < 12; i++) {
                  const id = nextMsg(b, now, cfg, passes);
                  if (!id) break;
                  expect(msgsFor(cfg, way, {}), `${way} paid=${paid} posted=${posted} at ${now}: ${id}`).toContain(id);
                  b.sent[id] = now;
                  seen++;
                }
              }
    expect(seen).toBeGreaterThan(300);
  });

  test("M9 (too late): the book in the app says the paying time is over; a printed book's words stay the post's", () => {
    const m9 = MSGS.find((m) => m.id === "m9")!.text;
    const vars = { name: "A" };
    const dig = fillMsg(m9, vars, { post: false, collect: false, app: false, paid: false, digital: true });
    expect(dig).toMatch(/காசு செலுத்தும் நேரம் முடிஞ்சுது/);
    expect(dig).toMatch(/all the best/);
    expect(dig).not.toMatch(/அனுப்பும் நேரம்/);
    const posted = fillMsg(m9, vars, { post: true, collect: false, app: false, paid: false, printed: true });
    expect(posted).toMatch(/book அனுப்பும் நேரம் முடிஞ்சுது/);
    expect(posted).not.toMatch(/all the best/);
    for (const out of [dig, posted]) expect(out).toMatch(/ARISTORA app பற்றிச் சொல்லுவோம்/);
  });

  test("the free time ends on the last day of February 2027 (his: \"not April 30, let's make February 30\"); M8 says that day", () => {
    expect(new Date(FREE_UNTIL).toISOString()).toBe("2027-02-28T18:29:59.000Z"); // 28 Feb, 23:59:59 in Sri Lanka
    expect(taDate(FREE_UNTIL).split(",")[0]).toBe("பெப்ரவரி 28");
    const m8 = fillMsg(MSGS.find((m) => m.id === "m8")!.text, { name: "A", link: "L", video2: "", until: taDate(FREE_UNTIL).split(",")[0] }, { post: false, collect: false, app: false, paid: true, digital: true });
    expect(m8).toMatch(/பெப்ரவரி 28 வரை இலவசம்/);
    expect(m8).not.toMatch(/ஏப்ரல்/);
  });

  test("settings read safely: missing or odd values are the defaults", () => {
    expect(readCfg(undefined)).toEqual(BOOK_CFG);
    expect(readCfg({ price: -3, post: 150, wa: "77 000 0005", msgs: { m1: "Hi", zz: "x", m2: 5 } })).toMatchObject({ price: 500, post: 150, wa: "0770000005", msgs: { m1: "Hi" } });
  });
});

describe("families write first (30 Nov 2026: WhatsApp restricted his number for starting chats with families who never wrote)", () => {
  const cfg = BOOK_CFG;
  const now = cfg.lastAt - 60_000;

  test("on WhatsApp with him = they wrote first, booked on WhatsApp, or a WhatsApp message already went; an SMS is not one", () => {
    expect(onWhatsApp({})).toBe(false); // a website booking nobody has written to
    expect(onWhatsApp({ sent: { sms: 1 } })).toBe(false);
    expect(onWhatsApp({ sent: { m1: 1 } })).toBe(true); // he wrote before: the chat exists
    expect(onWhatsApp({ hand: true })).toBe(true); // it came on WhatsApp
    expect(onWhatsApp({ hiAt: 5 })).toBe(true); // their page's button, or his "They wrote"
    expect(onWhatsApp({ hiAt: null, hand: false, sent: {} })).toBe(false);
  });

  test("his list: an SMS first, once, then nothing on WhatsApp until they write; then the next message as before", () => {
    expect(nextStep({}, now, cfg)).toBe("sms");
    expect(nextStep({ sent: { sms: 1 } }, now, cfg)).toBeNull(); // waiting for them (⋯ sends the SMS again)
    // they wrote after the SMS: it did M1's work (their link), so the next is M2 (pay, send the slip), or M3 once paid
    expect(nextStep({ sent: { sms: 1 }, hiAt: 2 }, now, cfg)).toBe("m2");
    expect(nextStep({ sent: { sms: 1 }, hiAt: 2, paidAt: 3 }, now, cfg)).toBe("m3");
    // a WhatsApp booking (or one who wrote with no SMS): M1 first, as before
    expect(nextStep({ hand: true }, now, cfg)).toBe("m1");
    expect(nextStep({ hiAt: 2 }, now, cfg)).toBe("m1");
    expect(nextStep({ sent: { m1: 1 } }, now, cfg)).toBe(nextMsg({ sent: { m1: 1 } }, now, cfg));
    // a paid family that never wrote still never gets a new WhatsApp chat
    expect(nextStep({ paidAt: 5, sent: { sms: 1 } }, now, cfg)).toBeNull();
    expect(nextStep({ refAt: 5 }, now, cfg)).toBeNull();
    // the SMS is a first contact: "Messaged"; never one of nextMsg's
    expect(stepOf({ sent: { sms: 1 } })).toBe("messaged");
    expect(nextMsg({ sent: {} }, now, cfg)).toBe("m1");
  });

  test("the SMS: their name, code and link, short (an SMS in Tamil letters goes in paid parts of 67)", () => {
    const link = "https://app.aristora.org/b/#Fam1lyL1nk_made-on-pho";
    const t = fillMsg(MSGS.find((m) => m.id === "sms")!.text, { name: "Test Student", code: "OL26-AB2C", link }, { post: false, collect: false, app: false, paid: false, digital: true });
    expect(t).toContain("Test Student");
    expect(t).toContain("OL26-AB2C");
    expect(t.endsWith(link)).toBe(true);
    expect(t).toContain("WhatsApp");
    expect(t.length).toBeLessThanOrEqual(67 * 3);
    // no link made yet: the line with the link goes, so his list waits for the link before it offers the SMS
    expect(fillMsg(MSGS.find((m) => m.id === "sms")!.text, { name: "A", code: "B", link: "" }, { post: false, collect: false, app: false, paid: false })).not.toContain("https://");
    expect(msgLabel("sms")).toMatch(/^SMS · /);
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
    // the post is off (29 Nov 2026): only the ways offered now
    await expect(raw.mutation(api.bookings.orderSave, { key: KEY, ...det })).rejects.toThrow(/not open now/);
    await raw.mutation(api.bookings.orderSave, { key: KEY, ...app, sibs: [{ name: "Test Brother", grade: 7 }] });
    const row = (await owner.query(api.bookings.list, {})).items[0];
    expect(row.det).toMatchObject({ kid: "Test Student", district: "Batticaloa", way: "app", addr: "", by: "family", sibs: [{ name: "Test Brother", grade: 7 }] });
    // his settings reach the page (the bank only as he typed it)
    await owner.mutation(api.bookings.setCfg, { post: 150, bank: "Test Bank\nAcc 000", wa: "077 000 0005" });
    expect(await raw.query(api.bookings.order, { key: KEY })).toMatchObject({ post: 150, bank: "Test Bank\nAcc 000", wa: "0770000005" });
    // the book in the app is never posted (29 Nov 2026: his list offered "Posted…" to every paid family)
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    await expect(owner.mutation(api.bookings.setPost, { id, no: "rr 123 lk" })).rejects.toThrow(/in the app: nothing to post/);
    // once posted (a family he moved to the post), the family can't change it any more
    await owner.mutation(api.bookings.saveDetails, { id, ...det });
    await owner.mutation(api.bookings.setPost, { id, no: "rr 123 lk" });
    await expect(raw.mutation(api.bookings.orderSave, { key: KEY, ...app })).rejects.toThrow(/Already sent/);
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

  test("the website's last step (1 Dec 2026): add hands it his number and their own words; the press is kept, and it is not a message", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    // No number set: no button for the website to draw.
    expect(await raw.mutation(api.bookings.add, one)).toMatchObject({ code: one.code, again: false, wa: "" });
    await owner.mutation(api.bookings.setCfg, { wa: "077 000 0009" });
    // Booking again gives the same code back, and the message with their own name and code in it.
    const r = await raw.mutation(api.bookings.add, one);
    expect(r).toMatchObject({ code: one.code, again: true, wa: "0770000009" });
    expect(r.hi).toContain("Test Student");
    expect(r.hi).toContain("OL26-AB2C");
    expect(r.hi).not.toContain("{name}");
    // His own words instead, filled in the same way.
    await owner.mutation(api.bookings.setCfg, { hiText: "  Hi! {name} / {code} booked  " });
    expect((await raw.mutation(api.bookings.add, one)).hi).toBe("Hi! Test Student / OL26-AB2C booked");
    expect((await owner.query(api.bookings.cfg, {})).hiText).toBe("Hi! {name} / {code} booked");

    // The press: their code and their number together, once; a wrong code changes nothing and says nothing.
    const get = async () => (await owner.query(api.bookings.list, {})).items[0];
    expect(await get()).toMatchObject({ tapAt: null });
    await raw.mutation(api.bookings.hiSent, { item: one.item, code: "OL26-ZZZZ", phone: one.phone });
    await raw.mutation(api.bookings.hiSent, { item: one.item, code: one.code, phone: "077 000 0002" });
    expect(await get()).toMatchObject({ tapAt: null });
    await raw.mutation(api.bookings.hiSent, { item: one.item, code: one.code, phone: one.phone });
    const tap = (await get()).tapAt!;
    expect(tap).toBeGreaterThan(0);
    await raw.mutation(api.bookings.hiSent, { item: one.item, code: one.code, phone: one.phone });
    expect((await get()).tapAt).toBe(tap);
    // Opening WhatsApp is not sending: his WhatsApp buttons stay shut until he really has their message.
    expect(await get()).toMatchObject({ hiAt: null });
    expect(onWhatsApp(await get())).toBe(false);
    await owner.mutation(api.bookings.setHi, { id: (await get()).id, on: true });
    expect(onWhatsApp(await get())).toBe(true);
  });

  test("families write first (30 Nov 2026): their page's WhatsApp button marks it once; his \"They wrote\"; the SMS marked like a message", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const id = await book(raw);
    await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY }] });
    const get = async () => (await owner.query(api.bookings.list, {})).items[0];
    expect(await get()).toMatchObject({ hiAt: null });
    expect(await raw.query(api.bookings.order, { key: KEY })).toMatchObject({ hiAt: null });
    // his SMS, marked (and taken back) like a WhatsApp message; still not on WhatsApp with him
    await owner.mutation(api.bookings.mark, { id, m: "sms", on: true });
    expect((await get()).sent.sms).toBeGreaterThan(0);
    expect(onWhatsApp(await get())).toBe(false);
    // the family presses WhatsApp on their page: only with their secret; the first press is kept
    await expect(raw.mutation(api.bookings.orderHi, { key: KEY.replace("0001", "9999") })).rejects.toThrow(/link/);
    await expect(raw.mutation(api.bookings.orderHi, { key: "OL26-AB2C" })).rejects.toThrow(/link/);
    await raw.mutation(api.bookings.orderHi, { key: KEY });
    const first = (await get()).hiAt!;
    expect(first).toBeGreaterThan(0);
    await raw.mutation(api.bookings.orderHi, { key: KEY });
    expect((await get()).hiAt).toBe(first);
    expect((await raw.query(api.bookings.order, { key: KEY }))!.hiAt).toBe(first);
    expect(onWhatsApp(await get())).toBe(true);
    // his "They wrote": off (a wrong tap) and on; only his helpers
    await owner.mutation(api.bookings.setHi, { id, on: false });
    expect(await get()).toMatchObject({ hiAt: null });
    await owner.mutation(api.bookings.setHi, { id, on: true });
    expect((await get()).hiAt).toBeGreaterThan(0);
    await expect(raw.mutation(api.bookings.setHi, { id, on: false })).rejects.toThrow();
    const other = "teacher-phone-raj-0123456789abcdefghijklmnopqrstu";
    await addPerson(raw, { name: "Raj", token: other, tabs: ["correction"], can: ["money"] });
    await expect(asPhone(raw, other).mutation(api.bookings.setHi, { id, on: false })).rejects.toThrow(/Bookings/);
  });

  test("a helper with the Bookings extra works the whole page, settings and Remove too; her changes carry her name; a teacher without it can't", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const id = await book(raw);
    await addPerson(raw, { name: "Nila", token: NILA, tabs: ["correction"], can: ["bookings"] });
    const nila = asPhone(raw, NILA);
    expect((await nila.query(api.bookings.list, {})).items).toHaveLength(1);
    await nila.mutation(api.bookings.pay, { id, amount: 500 });
    await nila.mutation(api.bookings.saveDetails, { id, ...det, way: "collect" });
    expect((await nila.query(api.bookings.list, {})).items[0].det).toMatchObject({ way: "collect", by: "staff" });

    // The settings are hers too (30 Nov 2026, his pick: "literally everything" on this page).
    await nila.mutation(api.bookings.setCfg, { price: 600, bank: "Helper Bank\nAcc 111", msg: { id: "m2", text: "Her words" } });
    const cfg = await nila.query(api.bookings.cfg, {});
    expect([cfg.price, cfg.bank, cfg.msgs.m2]).toEqual([600, "Helper Bank\nAcc 111", "Her words"]);
    await nila.mutation(api.bookings.tasteUrl, {});
    // Nothing there is silent: the history names her, and only the owner reads those lines.
    const money = (await owner.query(api.state.history, {})).filter((e) => e.kind === "book-cfg");
    expect(money[0]).toMatchObject({ who: "Nila" });
    expect(money.map((e) => e.value).join(" | ")).toMatch(/the price/);
    expect(money.map((e) => e.value).join(" | ")).toMatch(/the bank details/);
    expect(money.map((e) => e.value).join(" | ")).toMatch(/M2 message/);

    // Remove, and its line.
    await nila.mutation(api.bookings.remove, { id });
    expect((await nila.query(api.bookings.list, {})).items).toHaveLength(0);
    expect((await owner.query(api.state.history, {})).find((e) => e.kind === "book-remove")).toMatchObject({ who: "Nila" });

    // A teacher without the tick still reaches none of it.
    const other = "teacher-phone-raj-0123456789abcdefghijklmnopqrstu";
    await addPerson(raw, { name: "Raj", token: other, tabs: ["correction"], can: ["money", "reports"] });
    const raj = asPhone(raw, other);
    await expect(raj.query(api.bookings.list, {})).rejects.toThrow(/Bookings/);
    await expect(raj.mutation(api.bookings.setCfg, { price: 1 })).rejects.toThrow(/Bookings/);
    await expect(raj.mutation(api.bookings.setPaper, { file: null })).rejects.toThrow(/Bookings/);
    // Those two lines are the owner's: a teacher with Reports never reads what the money or the families did.
    const his = await raj.query(api.state.history, {});
    expect(his.some((e) => e.kind === "book-cfg" || e.kind === "book-remove")).toBe(false);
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

  test("cash on delivery (29 Nov 2026): only when offered and before its day; sent before it is paid; the app at Sent; delivered = paid; or it came back", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const id = await book(raw);
    await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY }] });
    const get = async () => (await owner.query(api.bookings.list, {})).items[0];
    const cod = { ...det, way: "cod" };
    await expect(raw.mutation(api.bookings.orderSave, { key: KEY, ...cod })).rejects.toThrow(/not open/);
    await expect(owner.mutation(api.bookings.setCfg, { codFee: -5 })).rejects.toThrow();
    await owner.mutation(api.bookings.setCfg, { cod: true, codFee: 400, courier: "Test Courier", codLastAt: Date.now() + 86_400_000 });
    expect(await raw.query(api.bookings.order, { key: KEY })).toMatchObject({ cod: true, codFee: 400, courier: "Test Courier" });
    await raw.mutation(api.bookings.orderSave, { key: KEY, ...cod });
    expect((await get()).det).toMatchObject({ way: "cod" });
    // no money yet: Sent with the courier's number; the app comes then
    await expect(owner.mutation(api.bookings.setDelivered, { id, cash: 900 })).rejects.toThrow(/sent first/);
    await owner.mutation(api.bookings.setPost, { id, no: "cod 777" });
    expect(await get()).toMatchObject({ post: "COD 777", paidAt: null });
    await owner.mutation(api.bookings.makeApp, { id, code: "4821", linkHash: "a".repeat(64) });
    expect((await get()).app).toMatchObject({ code: "4821" });
    await expect(raw.mutation(api.bookings.orderSave, { key: KEY, ...cod })).rejects.toThrow(/Already sent/);
    // delivered: the cash the courier collected is the payment, and it arrived
    await owner.mutation(api.bookings.setDelivered, { id, cash: 900 });
    expect(await get()).toMatchObject({ paid: 900 });
    expect((await get()).arrAt).toBeGreaterThan(0);
    await expect(owner.mutation(api.bookings.setReturned, { id, on: true })).rejects.toThrow(/paid/);
    await owner.mutation(api.bookings.setDelivered, { id, cash: null });
    expect(await get()).toMatchObject({ paid: null, paidAt: null, arrAt: null });
    await owner.mutation(api.bookings.setReturned, { id, on: true });
    expect((await get()).retAt).toBeGreaterThan(0);
    expect(await raw.query(api.bookings.order, { key: KEY })).toMatchObject({ ready: false });
    // only for cash on delivery
    const other = await owner.mutation(api.bookings.addHand, { name: "Bank Student", phone: "077 000 0008", ref: NOBODY, code: "OL26-BB8B" });
    await expect(owner.mutation(api.bookings.setDelivered, { id: other.id, cash: 500 })).rejects.toThrow(/Only for cash on delivery/);
    // bank + post can't be chosen after its day (unpaid); cash on delivery says it is still open
    await owner.mutation(api.bookings.setKeys, { items: [{ id: other.id, key: KEY.replace("0001", "0008") }] });
    await owner.mutation(api.bookings.setCfg, { lastAt: Date.now() - 1000, postOn: true });
    await expect(raw.mutation(api.bookings.orderSave, { key: KEY.replace("0001", "0008"), ...det })).rejects.toThrow(/App-ல/);
    await raw.mutation(api.bookings.orderSave, { key: KEY.replace("0001", "0008"), ...cod });
  });

  test("the children they name (29 Nov 2026): their apps when it is paid; a gifted child's app thanks the family; the apps follow the names; the 3 links stay 3", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const id = await book(raw);
    await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY }] });
    const sibs = [{ name: "Test Brother", grade: 7 }];
    const gifts = [
      { name: "Test Cousin", grade: 9, rel: "cousin", tel: "077 000 0042" },
      { name: "Test Friend Kid", grade: 6, rel: "friend", tel: "" },
    ];
    await raw.mutation(api.bookings.orderSave, { key: KEY, ...app, sibs, gifts });
    const item = (list: "sibs" | "gifts", i: number, n: number) => ({ list, i, code: `${4820 + n}`, linkHash: String(n).repeat(64).slice(0, 64) });
    await expect(raw.mutation(api.bookings.orderKids, { key: KEY, items: [item("sibs", 0, 1)] })).rejects.toThrow(/After paying/);
    await owner.mutation(api.bookings.pay, { id, amount: 650 });
    const r = await raw.mutation(api.bookings.orderKids, { key: KEY, items: [item("sibs", 0, 1), item("gifts", 0, 2), item("gifts", 1, 3)] });
    expect(r.map((x) => [x.list, x.i])).toEqual([
      ["sibs", 0],
      ["gifts", 0],
      ["gifts", 1],
    ]);
    const v = await raw.query(api.bookings.order, { key: KEY });
    expect(v?.kids.filter(Boolean)).toHaveLength(1);
    expect(v?.gifted.filter(Boolean)).toHaveLength(2);
    expect(v?.passes).toEqual([]); // the named children are not the 3 links
    expect((await owner.query(api.bookings.list, {})).items[0].kidsMade).toBe(3);
    // the gifted cousin: an online student with his pass (his first Level thanks the family), the parent's number kept
    const kids = await raw.run(async (ctx) => (await ctx.db.query("students").collect()).filter((s) => s.online).map((s) => ({ name: s.name, grade: s.grade, gift: !!s.gift, bk: !!s.bk })));
    expect(kids).toEqual([
      { name: "Test B", grade: 7, gift: false, bk: true },
      { name: "Test C", grade: 9, gift: true, bk: false },
      { name: "Test K", grade: 6, gift: true, bk: false },
    ]);
    const named = await raw.run(async (ctx) => (await ctx.db.query("passes").collect()).map((p) => ({ named: p.named, used: !!p.usedAt, phone: p.phone ?? null })));
    expect(named).toEqual([
      { named: true, used: true, phone: "0770000042" },
      { named: true, used: true, phone: null },
    ]);
    // again (new join links): the same children, no new passes
    await raw.mutation(api.bookings.orderKids, { key: KEY, items: [item("gifts", 0, 4)] });
    expect(await raw.run(async (ctx) => (await ctx.db.query("passes").collect()).length)).toBe(2);
    // a list changed: each app follows its child's name, never its old place
    await owner.mutation(api.bookings.saveDetails, { id, ...app, sibs, gifts: [gifts[1], { name: "New Kid", grade: 8, rel: "neighbour", tel: "" }, gifts[0]] });
    const after = await raw.query(api.bookings.order, { key: KEY });
    expect([!!after?.gifted[0], !!after?.gifted[1], !!after?.gifted[2]]).toEqual([true, false, true]);
    expect(after?.gifted[0]?.index).toBe(v?.gifted[1]?.index);
    expect(after?.gifted[2]?.index).toBe(v?.gifted[0]?.index);
  });

  test("the book in the app (29 Nov 2026): the app at Confirm with its first parts (24 free hours), the same end again; Paid opens everything; Close and Open again; refunded = closed", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const id = await book(raw);
    await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY }] });
    const trial = (n: number) => raw.mutation(api.bookings.orderTrial, { key: KEY, code: "4821", linkHash: String(n).repeat(64).slice(0, 64) });
    const stu = async () => raw.run(async (ctx) => (await ctx.db.query("students").collect()).find((s) => s.online)!);
    await expect(trial(1)).rejects.toThrow(/details first/);
    await raw.mutation(api.bookings.orderSave, { key: KEY, ...app });
    const t0 = Date.now();
    const a = await trial(1);
    expect(a).toMatchObject({ trial: true });
    expect(a.until! - t0).toBeGreaterThan(23.9 * 3_600_000);
    expect(a.until! - t0).toBeLessThan(24.1 * 3_600_000);
    expect(await stu()).toMatchObject({ trial: true, archived: true, online: true, grade: 11 });
    // again from another phone: the same student, code and end, a new join link
    const b = await trial(2);
    expect(b).toMatchObject({ index: a.index, code: a.code, until: a.until, trial: true });
    expect((await owner.query(api.bookings.list, {})).items[0].app).toMatchObject({ index: a.index, trial: true });
    // Paid: everything open, free till FREE_UNTIL (28 Feb 2027)
    await owner.mutation(api.bookings.pay, { id, amount: 500 });
    expect((await stu()).trial).toBeUndefined();
    expect((await stu()).until).toBe(FREE_UNTIL);
    expect(await raw.query(api.bookings.order, { key: KEY })).toMatchObject({ app: { trial: false }, ways: ["app"] });
    // taken back: locked again for the free hours; Close: closed at once, and the family's link can't open it
    await owner.mutation(api.bookings.pay, { id, amount: null });
    expect((await stu()).trial).toBe(true);
    await owner.mutation(api.bookings.closeApp, { id, on: true });
    expect((await stu()).until!).toBeLessThan(Date.now() + 1000); // closed now (not in 24 hours)
    await new Promise((ok) => setTimeout(ok, 20));
    await expect(trial(3)).rejects.toThrow(/free time is over/);
    await owner.mutation(api.bookings.closeApp, { id, on: false });
    expect((await stu()).until!).toBeGreaterThan(Date.now() + 23 * 3_600_000);
    // paid, then refunded: closed; taken back: open again
    await owner.mutation(api.bookings.pay, { id, amount: 500 });
    await owner.mutation(api.bookings.setRefund, { id, on: true });
    expect((await stu()).until!).toBeLessThan(Date.now() + 1000); // closed now (not in 24 hours)
    await owner.mutation(api.bookings.setRefund, { id, on: false });
    expect((await stu()).until).toBe(FREE_UNTIL);
    // his settings: the free hours (0 = until the app's last day), the post off, a PDF only for the paper
    await expect(owner.mutation(api.bookings.setCfg, { trialHours: 1000 })).rejects.toThrow(/0 to 720/);
    await owner.mutation(api.bookings.setCfg, { trialHours: 0 });
    const img = await raw.run(async (ctx) => await ctx.storage.store(new Blob(["x"], { type: "image/png" })));
    await expect(owner.mutation(api.bookings.setPaper, { file: img })).rejects.toThrow(/PDF/);
    const pdf = await raw.run(async (ctx) => await ctx.storage.store(new Blob(["%PDF-1.4"], { type: "application/pdf" })));
    await owner.mutation(api.bookings.setPaper, { file: pdf });
    expect((await owner.query(api.bookings.cfg, {})).paper).toBe(pdf);
  });

  test("the slip's photo from the family's link (29 Nov 2026): a picture only, the old one replaced, 5 at most, not after Paid; only his helpers see it", async () => {
    const raw = fresh();
    const owner = await asOwner(raw);
    const id = await book(raw);
    await owner.mutation(api.bookings.setKeys, { items: [{ id, key: KEY }] });
    await expect(raw.mutation(api.bookings.orderSlipUrl, { key: KEY })).rejects.toThrow(/link/);
    await raw.mutation(api.bookings.orderSave, { key: KEY, ...app });
    expect(typeof (await raw.mutation(api.bookings.orderSlipUrl, { key: KEY }))).toBe("string");
    const pic = () => raw.run(async (ctx) => await ctx.storage.store(new Blob(["jpeg"], { type: "image/jpeg" })));
    const txt = await raw.run(async (ctx) => await ctx.storage.store(new Blob(["x"], { type: "text/plain" })));
    await expect(raw.mutation(api.bookings.orderSlip, { key: KEY, file: txt })).rejects.toThrow(/photo/);
    const first = await pic();
    await raw.mutation(api.bookings.orderSlip, { key: KEY, file: first });
    const second = await pic();
    await raw.mutation(api.bookings.orderSlip, { key: KEY, file: second });
    expect(await raw.run(async (ctx) => await ctx.storage.getUrl(first))).toBeNull(); // the old one is gone
    expect((await owner.query(api.bookings.list, {})).items[0].slipAt).toBeGreaterThan(0);
    expect(await raw.query(api.bookings.order, { key: KEY })).toMatchObject({ slipAt: expect.any(Number) });
    expect(await owner.query(api.bookings.slipUrl, { id })).toEqual(expect.any(String));
    await expect(raw.query(api.bookings.slipUrl, { id })).rejects.toThrow();
    for (let i = 0; i < 3; i++) await raw.mutation(api.bookings.orderSlip, { key: KEY, file: await pic() });
    await expect(raw.mutation(api.bookings.orderSlipUrl, { key: KEY })).rejects.toThrow(/Too many/);
    await owner.mutation(api.bookings.pay, { id, amount: 500 });
    await expect(raw.mutation(api.bookings.orderSlip, { key: KEY, file: await pic() })).rejects.toThrow(/link/);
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
