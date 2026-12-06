// Ask help in Us (5 Dec 2026, his answers): who sees a question asked for everyone (a senior, a classmate past that
// Level; on that Level now = blurred), what a helper may write (words only), a name hidden from students but never
// from teachers, the 2 coins for asking with his name, Us's help cards, and one teacher only (his own thread with the
// teacher he picked: nobody else sees it, joins it or gets it), and where each student's question stands (6 Dec 2026:
// nobody yet, the AI, a teacher, a student, his turn, solved). Fake answers only (the repo is public);
// the book is the U01 skeleton, as in help.test.ts.

import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { secretHash } from "../convex/lib/auth";
import { outOf } from "../convex/lib/book";
import { AI_NAME } from "../convex/ai";
import { AI_WORD, askState, finished, HELPER_A_DAY } from "../convex/lib/helpUs";
import { linkThreads } from "../convex/linkThreads";
import type { KeyAnswer } from "../convex/lib/key";
import schema from "../convex/schema";
import { readWorkbookHtml } from "../src/workbookFile";
import { addPerson, asOwner, asPhone } from "./helpers";
import U01 from "./fixtures/workbook-g8-u01.html?raw";

const BOOK = readWorkbookHtml(U01, "G8_U01_Workbook_source_v3.zip")[0];
const tok = (n: string) => `${n}-phone-token-0123456789abcdefghijklmnopqrstuvwxyz`;
const NILA = "nila-teacher-token-0123456789abcdefghijklmnopqrstu";
const RAJ = "raj-teacher-token-0123456789abcdefghijklmnopqrstuv";
const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));

test("a question's state: nobody yet, the AI, a teacher, a student who helps; his turn; solved or left for the class", () => {
  expect(AI_WORD).toBe(AI_NAME);
  const a = { st: "open" as const, sid: "s1" as Id<"students">, at: 100, ta: 100 };
  const m = (at: number, x: { by?: string; sid?: string; n?: string; hl?: boolean }) => ({ at, n: x.n ?? "Nila", ...(x.by ? { by: x.by as Id<"users"> } : {}), ...(x.sid ? { sid: x.sid as Id<"students"> } : {}), ...(x.hl ? { hl: true } : {}) });
  expect(askState(a, [])).toEqual({ s: "none" });
  // Another asker's words answer nobody; his own neither.
  expect(askState(a, [m(150, { sid: "s2", n: "Mira J" }), m(120, { sid: "s1", n: "Hana K" })])).toEqual({ s: "none" });
  // The newest answer says who: a teacher (her first name), the AI, a student who helps.
  expect(askState(a, [m(150, { by: "u1", n: "Nila Devi" })])).toEqual({ s: "t", turn: true, bn: "Nila" });
  expect(askState(a, [m(160, { by: "u0", n: AI_WORD }), m(150, { by: "u1" })])).toEqual({ s: "ai", turn: true });
  expect(askState(a, [m(170, { sid: "s3", n: "Sara P", hl: true }), m(150, { by: "u1" })])).toEqual({ s: "kid", turn: true, bn: "Sara" });
  // Before he asked (a question asked again): no answer.
  expect(askState({ ...a, at: 200, ta: 200 }, [m(150, { by: "u1" })])).toEqual({ s: "none" });
  // He wrote after it: not his turn; he said ✓: not his turn; a teacher asked for his photo: his turn.
  expect(askState({ ...a, sw: 180 }, [m(150, { by: "u1" })])).toEqual({ s: "t", bn: "Nila" });
  expect(askState({ ...a, su: 190 }, [m(150, { by: "u1" })])).toEqual({ s: "t", bn: "Nila" });
  expect(askState({ ...a, pw: true }, [])).toEqual({ s: "none", turn: true });
  // A teacher answered long ago (past the messages read): still a teacher's.
  expect(askState({ ...a, tw: 130 }, [])).toEqual({ s: "t", turn: true });
  expect([askState({ ...a, st: "done" }, []), askState({ ...a, st: "class" }, []), askState({ ...a, st: "skip" }, [])]).toEqual([{ s: "done" }, { s: "done" }, { s: "class" }]);
});

function fakeKey(): KeyAnswer[] {
  const out: KeyAnswer[] = [];
  for (let q = 1; q <= 52; q++) out.push({ q, a: q % 10 === 0 ? "சிறப்புப் பெயர்" : String(q * 3) });
  out[7] = { q: 8, parts: [{ p: "i", a: "24", m: 1 }, { p: "ii", a: "work = **48**", m: 1 }] };
  for (let q = 53; q <= 73; q++) out.push({ q, parts: [{ p: "i", a: `**${q}**`, m: outOf(BOOK.data, q)! }] });
  return out;
}
/** Level 1 with Q8's (i) wrong; and the same with Q8 right. */
const WRONG8 = [1, 2, 3, 4, 5, 6, 7, 9].map((q) => ({ q, a: [String(q * 3)] })).concat([{ q: 8, a: ["42", "48"] }]);
const RIGHT8 = [1, 2, 3, 4, 5, 6, 7, 9].map((q) => ({ q, a: [String(q * 3)] })).concat([{ q: 8, a: ["24", "48"] }]);

test("a Level he is past: marked, handed in, or done on paper", () => {
  expect([finished({ fixed: 1 }), finished({ done: 1 }), finished({ pre: 1 }), finished({}), finished(undefined)]).toEqual([true, true, true, false, false]);
});

describe("Ask help in Us", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let u01: Id<"units">;
  let nila: Id<"users">;
  const ids: Record<string, Id<"students">> = {};
  const as = (n: string) => asPhone(raw, tok(n));
  const file = async (type: string, bytes = 60 * 1024) => await raw.run(async (ctx) => await ctx.storage.store(new Blob([new Uint8Array(bytes)], { type })));
  const photo = async () => ({ s: await file("image/jpeg", 20_000), b: await file("image/jpeg"), w: 800, h: 600 });
  const ask = async (n: string, x: { pub?: boolean; hide?: boolean } = {}) => (await as(n).mutation(api.help.ask, { unitId: u01, q: 8, tid: nila, ph: [await photo()], ...x })).id;
  const row = async (n: string) =>
    (await raw.run(async (ctx) => await ctx.db.query("helpAsks").withIndex("by_sid", (x) => x.eq("sid", ids[n]).eq("unitId", u01).eq("q", 8)).first()))!;
  const wallet = async (n: string) => await raw.run(async (ctx) => await ctx.db.query("wallets").withIndex("by_sid", (x) => x.eq("sid", ids[n])).first());

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T19:00:00+05:30"));
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    await t.mutation(api.us.setCfg, { open: true });
    u01 = await raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G8-U01")).first())!._id);
    await t.mutation(api.catalog.saveWorkbook, {
      unitId: u01,
      parts: BOOK.data.parts.map((p) => ({ id: p.id, to: p.to, ...(p.each ? { each: p.each } : {}) })),
      levels: BOOK.data.levels.map((l) => ({ to: l.to, max: l.max })),
      marks: BOOK.data.marks ?? {},
      replace: true,
      key: fakeKey(),
    });
    // Hana and Mira asked (Q8 wrong); Sara got Q8 right; Ravi hasn't done Level 1 yet; Kavi is in Grade 9; Tara in Grade 7.
    for (const [n, name, grade] of [
      ["hana", "Hana K", 8],
      ["mira", "Mira J", 8],
      ["sara", "Sara P", 8],
      ["ravi", "Ravi M", 8],
      ["kavi", "Kavi R", 9],
      ["tara", "Tara S", 7],
    ] as const) {
      ids[n] = await t.mutation(api.students.add, { name, grade, term: 1, stage: "master", ...(grade === 8 ? { unitId: u01 } : {}) });
      await t.mutation(api.families.makeLink, { studentId: ids[n], codeHash: secretHash("family-link", `${n}-help-us-link-0123`) });
      await raw.mutation(api.family.join, { code: `${n}-help-us-link-0123`, token: tok(n), label: "Android" });
    }
    nila = await addPerson(raw, { name: "Nila", token: NILA, tabs: ["evaluation"] });
    for (const n of ["hana", "mira"]) await as(n).mutation(api.family.check, { unitId: u01, n: 1, typed: WRONG8 });
    await as("sara").mutation(api.family.check, { unitId: u01, n: 1, typed: RIGHT8 });
  });
  afterEach(() => vi.useRealTimers());

  test("his choices are kept; a call from before Ask help stays private (only its students and the teachers)", async () => {
    await ask("hana");
    expect(await row("hana")).not.toHaveProperty("pub");
    await expect(as("sara").query(api.chat.room, { id: (await row("hana")).rid })).rejects.toThrow(/isn't yours/);
    expect(await as("sara").query(api.help.feed, {})).toEqual([]);
    await ask("mira", { pub: true, hide: true });
    expect(await row("mira")).toMatchObject({ pub: true, hn: true });
  });

  test("who sees a help post: a classmate past that Level, a senior; on that Level now = blurred; younger and private = nothing", async () => {
    const id = await ask("hana", { pub: true });
    // Sara got it right: she helps.
    const sara = await as("sara").query(api.help.feed, {});
    expect(sara).toMatchObject([{ id, q: 8, n: 1, no: 1, k: 1, me: "help", who: [{ n: "Hana K", g: 8 }] }]);
    expect(sara[0].sr).toBeUndefined();
    // Mira got it wrong too and hasn't asked: "me too" (she joins with Ask help).
    expect(await as("mira").query(api.help.feed, {})).toMatchObject([{ id, me: "metoo" }]);
    // Ravi is on Level 1 now: blurred (no names, no words).
    const ravi = await as("ravi").query(api.help.feed, {});
    expect(ravi).toEqual([{ id, unitId: u01, no: 1, unit: expect.any(String), n: 1, q: 8, la: expect.any(Number), k: 1, me: "blur" }]);
    await expect(as("ravi").query(api.chat.room, { id })).rejects.toThrow(/Level 1 ஐ முடித்தால்/);
    // Kavi (Grade 9) helps as a senior; Tara (Grade 7) sees nothing.
    expect(await as("kavi").query(api.help.feed, {})).toMatchObject([{ id, me: "help", sr: true }]);
    expect(await as("tara").query(api.help.feed, {})).toEqual([]);
    await expect(as("tara").query(api.chat.room, { id })).rejects.toThrow(/isn't yours/);
    // Hana sees her own, with where it stands.
    expect(await as("hana").query(api.help.feed, {})).toMatchObject([{ id, me: "mine", sg: "pend", who: [{ n: "Hana K", mine: true }] }]);
  });

  test("a helper writes words only, 20 a day; the students who chose only the teachers are never shown to him", async () => {
    const id = await ask("hana", { pub: true });
    // Mira joins the same thread for the teachers only: Sara never sees her, her name or her words.
    await ask("mira", { pub: false });
    await as("mira").mutation(api.chat.send, { id, text: "என் விடை 42" });
    const room = await as("sara").query(api.chat.room, { id });
    expect(room.head).toMatchObject({ k: "h", hl: true, can: { write: true, photos: false } });
    expect(room.head.help!.asks.map((a) => a.n)).toEqual(["Hana K"]);
    expect(room.msgs.some((m) => m.t === "என் விடை 42")).toBe(false);
    expect(JSON.stringify(room)).not.toContain("Mira");
    // Words: yes, and Hana is rung; a photo or a voice note: no.
    await as("sara").mutation(api.chat.send, { id, text: "(i) 24: 8 × 3" });
    const seen = await as("hana").query(api.chat.room, { id });
    expect(seen.msgs.find((m) => m.t === "(i) 24: 8 × 3")).toMatchObject({ n: "Sara P" });
    await expect(as("sara").mutation(api.chat.send, { id, ph: [await photo()] })).rejects.toThrow(/படங்கள் இல்லை/);
    await expect(as("sara").mutation(api.chat.send, { id, au: { f: await file("audio/mp4", 20_000), d: 10 } })).rejects.toThrow(/எழுதி மட்டும்/);
    // The help a day.
    for (let i = 1; i < HELPER_A_DAY; i++) await as("sara").mutation(api.chat.send, { id, text: `உதவி ${i}` });
    await expect(as("sara").mutation(api.chat.send, { id, text: "one more" })).rejects.toThrow(/உதவிகள் போதும்/);
    // Mira (wrong too) reads it but joins with Ask help, never as a helper.
    const mira = await as("mira").query(api.chat.room, { id });
    expect(mira.head.hl).toBeUndefined(); // she is one of its students (for the teachers only)
  });

  test("a name hidden: no name, face or id for students, all of it for teachers", async () => {
    const id = await ask("hana", { pub: true, hide: true });
    const sara = await as("sara").query(api.help.feed, {});
    expect(sara[0].who).toEqual([{ hid: true, g: 8, at: expect.any(Number), hs: { s: "none" } }]);
    const room = await as("sara").query(api.chat.room, { id });
    expect(room.head.help!.asks[0]).toMatchObject({ n: "மாணவர்" });
    expect(room.head.help!.asks[0].sid).toBeUndefined();
    expect(JSON.stringify(room)).not.toContain("Hana");
    const teacher = await asPhone(raw, NILA).query(api.chat.troom, { id });
    expect(teacher.head.help!.asks[0]).toMatchObject({ n: "Hana K", hn: true });
  });

  test("2 coins for asking with his name, once, at his ✓ I understood; none when hidden or for the teachers only", async () => {
    const id = await ask("hana", { pub: true });
    expect(await as("hana").mutation(api.help.understood, { id })).toEqual({ closed: false, coins: 2 });
    expect(await wallet("hana")).toMatchObject({ n: 2, paid: 2 });
    expect(await as("hana").mutation(api.help.understood, { id })).toEqual({ closed: false });
    expect(await wallet("hana")).toMatchObject({ n: 2 });
    const log = await raw.run(async (ctx) => await ctx.db.query("coinLog").withIndex("by_sid", (x) => x.eq("sid", ids.hana)).collect());
    expect(log).toMatchObject([{ n: 2, k: "help" }]);
    await ask("mira", { pub: true, hide: true });
    expect(await as("mira").mutation(api.help.understood, { id })).toEqual({ closed: false });
    expect(await wallet("mira")).toBeNull();
  });

  test("one teacher only: his own thread with the one he picked; nobody else sees it, joins it, gets it or takes it", async () => {
    const raj = await addPerson(raw, { name: "Raj", token: RAJ, tabs: ["evaluation"] });
    const R = asPhone(raw, RAJ);
    const N = asPhone(raw, NILA);
    // Mira asked Q8 for the teachers (Nila's thread); Hana wants Raj alone: her own thread, never Mira's.
    const shared = await ask("mira", { pub: false });
    const id = (await as("hana").mutation(api.help.ask, { unitId: u01, q: 8, tid: raj, ph: [await photo()], one: true, pub: true })).id;
    expect(id).not.toBe(shared);
    expect(await row("hana")).toMatchObject({ rid: id, tid: raj, one: true, pub: false });
    expect(await row("mira")).toMatchObject({ rid: shared, tid: nila });
    // Students: Mira (the same question) and Sara (past that Level) never reach it; Us shows it to nobody else.
    for (const n of ["mira", "sara", "kavi"]) {
      await expect(as(n).query(api.chat.room, { id })).rejects.toThrow(/isn't yours/);
      expect((await as(n).query(api.help.feed, {})).map((c) => c.id)).not.toContain(id);
    }
    await expect(as("sara").query(api.help.question, { id })).rejects.toThrow(/isn't yours/);
    // Hana: her thread, with Raj; sending another photo keeps it hers.
    const mine = await as("hana").query(api.chat.room, { id });
    expect(mine.head.help).toMatchObject({ one: true, tname: "Raj" });
    expect(mine.head.help!.asks.map((a) => a.n)).toEqual(["Hana K"]);
    expect((await as("hana").query(api.help.start, { unitId: u01, q: 8 })).mine).toMatchObject({ id, st: "open", one: true });
    await as("hana").mutation(api.help.ask, { unitId: u01, q: 8, ph: [await photo()], pub: true });
    expect(await row("hana")).toMatchObject({ rid: id, one: true, pub: false });
    // Nobody joins it.
    expect(await as("hana").query(api.help.addableFor, { id })).toEqual([]);
    await expect(as("hana").mutation(api.help.add, { id, sid: ids.mira })).rejects.toThrow(/தனி thread/);
    // Raj: on his list, his to explain; it never goes to another teacher.
    expect((await R.query(api.help.tlist, {})).lines.map((l) => l.id)).toEqual(expect.arrayContaining([id, shared]));
    expect((await R.query(api.chat.troom, { id })).head).toMatchObject({ can: { write: true }, help: { one: true, own: true } });
    await expect(R.mutation(api.help.tpass, { id, to: nila })).rejects.toThrow(/can't go to another teacher/);
    expect(await R.query(api.help.taddable, { id })).toEqual([]);
    await expect(R.mutation(api.help.tadd, { id, sid: ids.mira })).rejects.toThrow(/தனி thread/);
    // Nila: not on her list, not even after 12 hours (nobody answered); she can't open it, act on it or read its question.
    const nilaSees = async () => (await N.query(api.help.tlist, {})).lines.map((l) => l.id);
    expect(await nilaSees()).toEqual([shared]);
    expect(await N.query(api.chat.tunread, {})).toBe(1);
    vi.setSystemTime(new Date("2026-12-06T08:00:00+05:30"));
    expect(await nilaSees()).toEqual([shared]);
    expect(await N.query(api.chat.tunread, {})).toBe(1);
    expect(await R.query(api.chat.tunread, {})).toBe(2); // his own, and Mira's nobody answered for 12 hours
    await expect(N.query(api.chat.troom, { id })).rejects.toThrow(/He asked only Raj/);
    await expect(N.query(api.help.tquestion, { id })).rejects.toThrow(/He asked only Raj/);
    await expect(N.mutation(api.help.tdone, { id })).rejects.toThrow(/He asked only Raj/);
    await expect(N.mutation(api.help.tskip, { aid: (await row("hana"))._id })).rejects.toThrow(/He asked only Raj/);
    await expect(N.mutation(api.chat.tsend, { id, text: "hello" })).rejects.toThrow(/He asked only Raj/);
    // The owner may look (as into any private chat), never write; and his threads link never lists it.
    expect((await t.query(api.chat.troom, { id })).head).toMatchObject({ look: true, can: { write: false } });
    const owner = await raw.run(async (ctx) => (await ctx.db.query("users").collect()).find((u) => u.role === "owner")!._id);
    expect((await raw.run(async (ctx) => await linkThreads(ctx, Date.now(), owner))).map((l) => l.id)).toEqual([shared]);
    expect((await raw.run(async (ctx) => await linkThreads(ctx, Date.now(), raj))).map((l) => l.id).sort()).toEqual([id, shared].sort());
  });

  test("where it stands, on his line and on the help post: nobody yet, a teacher, his turn, the AI, a student; faces only", async () => {
    const id = await ask("hana", { pub: true });
    await ask("mira", { pub: true, hide: true });
    const line = async () => (await as("hana").query(api.help.mine, {})).find((l) => l.id === id)!;
    const card = async () => (await as("sara").query(api.help.feed, {})).find((c) => c.id === id)!;
    // Nobody yet: both wait; the help post says how many and since when.
    expect((await line()).hs).toEqual({ s: "none" });
    expect(await card()).toMatchObject({ wait: 2, old: expect.any(Number), open: 2 });
    expect((await card()).who!.map((w) => w.hs)).toEqual([{ s: "none" }, { s: "none" }]);
    // Nila answers: a teacher's, and Hana's turn; her face first, then Mira's hidden one.
    vi.setSystemTime(new Date("2026-12-05T19:05:00+05:30"));
    await asPhone(raw, NILA).mutation(api.chat.tsend, { id, text: "(ii) மீண்டும் பார்" });
    expect(await line()).toMatchObject({ hs: { s: "t", turn: true, bn: "Nila" }, faces: [{ n: "Nila", tch: true }, { hid: true }] });
    expect(await card()).toMatchObject({ open: 2 });
    expect((await card()).wait).toBeUndefined();
    // Hana writes back: not her turn now.
    vi.setSystemTime(new Date("2026-12-05T19:06:00+05:30"));
    await as("hana").mutation(api.chat.send, { id, text: "ஏன் 48?" });
    expect((await line()).hs).toEqual({ s: "t", bn: "Nila" });
    // Sara helps: a student's, Hana's turn again.
    vi.setSystemTime(new Date("2026-12-05T19:07:00+05:30"));
    await as("sara").mutation(api.chat.send, { id, text: "24 × 2 = 48" });
    expect(await line()).toMatchObject({ hs: { s: "kid", turn: true, bn: "Sara" }, faces: [{ n: "Sara P" }, { hid: true }] });
    // The AI explains: the AI's.
    vi.setSystemTime(new Date("2026-12-05T19:08:00+05:30"));
    await raw.run(async (ctx) => {
      await ctx.db.insert("usChat", { rid: id as Id<"usRooms">, by: nila, n: AI_WORD, t: "படி 1: …", kp: true, at: Date.now(), demo: false });
    });
    expect(await line()).toMatchObject({ hs: { s: "ai", turn: true }, faces: [{ ai: true }, { hid: true }] });
    // Hana understood and Nila closed it: solved; the post folds once Mira is solved too.
    await as("hana").mutation(api.help.understood, { id });
    expect((await line()).hs).toEqual({ s: "ai" });
    await asPhone(raw, NILA).mutation(api.help.tdone, { id });
    expect((await line()).hs).toEqual({ s: "done" });
    expect(await card()).toMatchObject({ open: 1 });
    await as("mira").mutation(api.help.understood, { id });
    expect(await card()).toMatchObject({ open: 0 });
  });
});
