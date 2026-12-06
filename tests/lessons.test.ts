// A skill's lesson on the server (4 Dec 2026): saved through the Claude link (checked, one a skill key, hidden until
// shown), its lines voiced in clips (each checked against its line; only changed lines need voicing again), the T page's
// list, Shown / Hidden, the student's road (only inside the Android app's page: familyLessons.stage), playing it, what he
// did, and the owner's Preview link. Made-up names, lines and numbers only.
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { secretHash } from "../convex/lib/auth";
import { parseLine, type Script } from "../convex/lib/lessonCore";
import { lineHash, LESSON_VOICE } from "../convex/lib/lessons";
import { seal, sha256, toB64, unseal } from "../convex/lib/seal";
import schema from "../convex/schema";
import { addPerson, asOwner, asPhone } from "./helpers";

const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
const ID = "TestLink0002";
const KEY = new Uint8Array(32).map((_, i) => (i * 11 + 5) & 255);
let seq = 0;
const nonce = () => sha256(new TextEncoder().encode(`lesson nonce ${++seq}`)).subarray(0, 16);
const BOOKS = "books-teacher-token-lessons-0123456789abcdefghijk";
const FAM = "family-phone-token-lessons-0123456789abcdefghijklm";

/** A made-up mp3: the frame sync bits, then noise. */
const mp3 = (n: number, seed = 1) => {
  const b = new Uint8Array(n).map((_, i) => (i * 31 + seed * 7) & 255);
  b[0] = 0xff;
  b[1] = 0xfb;
  return b;
};
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64");

function script(sk: string, line2 = "What comes next?"): Script {
  return {
    v: 1,
    unit: "G8-U01",
    sk,
    skill: "G8-U01-S2",
    tool: "pattern",
    title: "A made-up lesson",
    lines: [
      { id: "l01", ta: "[curious] Look: {4, 10, 16|four comma, ten comma, sixteen}.", en: "Look." },
      { id: "l02", ta: line2 },
      { id: "r01", ta: "Yes!" },
      { id: "w01", ta: "Not quite." },
    ],
    steps: [
      { say: "l01", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16"] }] } },
      { say: "l02", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16", "?a"] }] }, ask: { k: "fill", want: { a: "22" } }, right: "r01", wrong: "w01" },
    ],
  };
}

describe("a skill's lesson on the server", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let u01: Id<"units">;
  let hana: Id<"students">;
  let k1: string;
  let k2: string;
  let now = 0;

  const ask = async (req: Record<string, unknown>) => {
    const r = await raw.query(api.link.ask, { id: ID, box: seal(KEY, nonce(), JSON.stringify({ t: now, ...req })) });
    const o = r.box ? unseal(KEY, r.box) : null;
    return o ? (JSON.parse(o.words) as Record<string, any>) : null;
  };
  const tell = async (req: Record<string, unknown>) => {
    const r = await raw.mutation(api.link.tell, { id: ID, box: seal(KEY, nonce(), JSON.stringify({ t: ++now, ...req })) });
    const o = r.box ? unseal(KEY, r.box) : null;
    return o ? (JSON.parse(o.words) as Record<string, any>) : null;
  };
  /** Every line still to voice, voiced (made-up clips with even word times), then stored as the scheduler would. */
  const voiceAll = async (lessonId: string) => {
    const got = await ask({ op: "lessons", unit: "G8-U01" });
    const l = got!.lessons.find((x: { id: string }) => x.id === lessonId);
    const clips = l.need.map((n: { id: string; h: string; words: number }, i: number) => ({ line: n.id, h: n.h, b64: b64(mp3(2000 + i, i)), sec: n.words * 0.5, w: Array.from({ length: n.words * 2 }, (_, k) => Math.floor(k / 2) * 0.5 + (k % 2) * 0.4) }));
    const r = await tell({ op: "voice", lessonId, clips });
    await raw.finishAllScheduledFunctions(vi.runAllTimers);
    return r;
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    await addPerson(raw, { name: "Mala", token: BOOKS, tabs: ["correction"], can: ["books"] });
    u01 = await raw.run(async (ctx) => {
      const u = (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G8-U01")).first())!;
      await ctx.db.insert("books", {
        unitId: u._id,
        stage: "master",
        data: {
          kind: "master",
          parts: [{ id: "I", from: 1, to: 4, kind: "short", each: 1 }],
          levels: [
            { n: 1, from: 1, to: 2, max: 2 },
            { n: 2, from: 3, to: 4, max: 2 },
          ],
        },
        updatedAt: 1,
      });
      await ctx.db.insert("skillTags", {
        unitId: u._id,
        stage: "master",
        skills: [
          { id: "G8-U01-S1", ta: "முதல்", en: "First", k: "kt1" },
          { id: "G8-U01-S2", ta: "இரண்டாம்", en: "Second", k: "kt2" },
        ],
        tags: [
          { q: 1, s: "G8-U01-S1" },
          { q: 2, s: "G8-U01-S1" },
          { q: 3, s: "G8-U01-S2" },
          { q: 4, s: "G8-U01-S2" },
        ],
        by: "test",
        updatedAt: 1,
      });
      return u._id;
    });
    k1 = "kt1";
    k2 = "kt2";
    await t.mutation(api.link.open, { id: ID, key: toB64(KEY) });
    hana = await t.mutation(api.students.add, { name: "Hana K", grade: 8, term: 1, stage: "master", unitId: u01 });
    await t.mutation(api.families.makeLink, { studentId: hana, codeHash: secretHash("family-link", "lesson-test-code-0001") });
    await raw.mutation(api.family.join, { code: "lesson-test-code-0001", token: FAM, label: "Android app" });
    now = Date.now();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("signed out: the students' functions answer nobody; the Preview answers only its key", async () => {
    const id = (await tell({ op: "lesson", unit: "G8-U01", script: script(k2) }))!.saved.id as Id<"lessons">;
    await expect(raw.query(api.familyLessons.stage, { unitId: u01 })).rejects.toThrow(/signed out/);
    await expect(raw.query(api.familyLessons.lesson, { lessonId: id })).rejects.toThrow(/signed out/);
    await expect(raw.mutation(api.familyLessons.seen, { lessonId: id, v: 1, step: 0 })).rejects.toThrow(/signed out/);
    await expect(raw.query(api.lessons.list, { unitId: u01 })).rejects.toThrow(/signed out/);
    expect(await raw.query(api.familyLessons.look, { p: "x".repeat(40) })).toBeNull();
    expect(await raw.query(api.familyLessons.look, { p: "bad key!" })).toBeNull();
  });

  test("saved through the link: checked, hidden at first, one a skill key, its version climbing", async () => {
    const bad = await tell({ op: "lesson", unit: "G8-U01", script: { ...script(k2), sk: "kq9" } });
    expect(bad).toMatchObject({ ok: false, error: expect.stringMatching(/not one of G8-U01's skills/) });
    const s1 = await tell({ op: "lesson", unit: "G8-U01", script: script(k2) });
    expect(s1).toMatchObject({ ok: true, saved: { unit: "G8-U01", sk: k2, skill: "G8-U01-S2", v: 1, live: false, steps: 2, checks: 1, lines: 4, need: ["l01", "l02", "r01", "w01"] } });
    const s2 = await tell({ op: "lesson", unitId: u01, script: script(k2) });
    expect(s2?.saved).toMatchObject({ id: s1!.saved.id, v: 2, live: false });
    // Shown through the chat when he asks (6 Dec 2026); a later save that doesn't say keeps it Shown.
    expect((await tell({ op: "lesson", unitId: u01, script: script(k2), live: true }))?.saved).toMatchObject({ v: 3, live: true });
    expect((await tell({ op: "lesson", unitId: u01, script: script(k2) }))?.saved).toMatchObject({ v: 4, live: true });
    expect((await tell({ op: "lesson", unitId: u01, script: script(k2), live: false }))?.saved).toMatchObject({ v: 5, live: false });
    const all = await ask({ op: "lessons", unit: "G8-U01" });
    expect(all).toMatchObject({ ok: true, voice: LESSON_VOICE, unit: { key: "G8-U01" }, skills: [{ id: "G8-U01-S1", k: k1 }, { id: "G8-U01-S2", k: k2 }] });
    expect(all!.lessons).toHaveLength(1);
    expect(all!.lessons[0].need.map((n: { id: string }) => n.id)).toEqual(["l01", "l02", "r01", "w01"]);
    expect(all!.lessons[0].need[0]).toMatchObject({ h: lineHash(LESSON_VOICE, parseLine(script(k2).lines[0].ta).voiced), words: 6 });
    // The history says what came in.
    const h = await raw.run(async (ctx) => (await ctx.db.query("events").collect()).filter((e) => e.kind === "lesson-save").map((e) => e.value));
    expect(h.at(-1)).toMatch(/G8-U01-S2 lesson v5, 2 steps, 4 lines, 4 to voice/);
  });

  test("voiced: each clip checked against its line; a changed line alone needs voicing again; the same words reuse a clip", async () => {
    const id = (await tell({ op: "lesson", unit: "G8-U01", script: script(k2) }))!.saved.id;
    const need = (await ask({ op: "lessons", unit: "G8-U01" }))!.lessons[0].need;
    const one = (over: Record<string, unknown>) => ({ line: "l02", h: need[1].h, b64: b64(mp3(3000)), sec: 1.5, w: [0, 0.4, 0.5, 0.9, 1.0, 1.4], ...over });
    expect(await tell({ op: "voice", lessonId: id, clips: [one({ h: need[0].h })] })).toMatchObject({ ok: false, error: expect.stringMatching(/other words/) });
    expect(await tell({ op: "voice", lessonId: id, clips: [one({ b64: Buffer.from("%PDF-1.4 not audio").toString("base64") })] })).toMatchObject({ ok: false, error: expect.stringMatching(/not an mp3/) });
    expect(await tell({ op: "voice", lessonId: id, clips: [one({ w: [0, 0.4] })] })).toMatchObject({ ok: false, error: expect.stringMatching(/3 words/) });
    expect(await tell({ op: "voice", lessonId: id, clips: [one({ sec: 999 })] })).toMatchObject({ ok: false, error: expect.stringMatching(/0 to 60 seconds/) });
    expect(await voiceAll(id)).toMatchObject({ ok: true, queued: 4 });
    expect((await ask({ op: "lessons", unit: "G8-U01" }))!.lessons[0].need).toEqual([]);
    // One word changed: only that line has no clip now.
    await tell({ op: "lesson", unit: "G8-U01", script: script(k2, "What comes next, then?") });
    expect((await ask({ op: "lessons", unit: "G8-U01" }))!.lessons[0].need.map((n: { id: string }) => n.id)).toEqual(["l02"]);
    // Back to the old words: the old clip is still there.
    await tell({ op: "lesson", unit: "G8-U01", script: script(k2) });
    expect((await ask({ op: "lessons", unit: "G8-U01" }))!.lessons[0].need).toEqual([]);
  });

  test("the T page: lines as shown, voiced, Shown / Hidden for Books, removed by the owner only", async () => {
    const id = (await tell({ op: "lesson", unit: "G8-U01", script: script(k2) }))!.saved.id as Id<"lessons">;
    const books = asPhone(raw, BOOKS);
    await expect(asPhone(raw, FAM).query(api.lessons.list, { unitId: u01 })).rejects.toThrow();
    let l = (await books.query(api.lessons.list, { unitId: u01 })).lessons[0];
    expect(l).toMatchObject({ id, sk: k2, skill: "G8-U01-S2", title: "A made-up lesson", v: 1, live: false, steps: 2, checks: 1, voiced: 0, ready: false });
    expect(l.lines[0]).toMatchObject({ id: "l01", shown: "Look: 4, 10, 16.", voiced: "[curious] Look: four comma, ten comma, sixteen.", en: "Look.", steps: [1], url: null });
    expect(l.lines.map((x) => x.steps)).toEqual([[1], [2], [2], [2]]);
    await voiceAll(id);
    l = (await books.query(api.lessons.list, { unitId: u01 })).lessons[0];
    expect(l).toMatchObject({ voiced: 4, ready: true });
    expect(l.lines[0].url).toMatch(/^https?:/);
    expect(l.lines[0].sec).toBe(3);
    await books.mutation(api.lessons.setLive, { lessonId: id, live: true, by: "books" });
    expect((await books.query(api.lessons.list, { unitId: u01 })).lessons[0].live).toBe(true);
    await expect(books.mutation(api.lessons.remove, { lessonId: id })).rejects.toThrow();
    await t.mutation(api.lessons.remove, { lessonId: id });
    expect((await books.query(api.lessons.list, { unitId: u01 })).lessons).toEqual([]);
  });

  test("his edit in the app (T → Edit): the owner only; the screen's moves follow their words; a changed line alone needs voicing; refused when stale or broken; the link never saves over it without --base", async () => {
    const withMove = (): Script => {
      const s = script(k2);
      s.steps[0].at = [{ w: 3, tool: { hi: ["t2"] } }];
      return s;
    };
    const id = (await tell({ op: "lesson", unit: "G8-U01", script: withMove() }))!.saved.id as Id<"lessons">;
    await voiceAll(id);
    const books = asPhone(raw, BOOKS);
    await expect(books.query(api.lessons.script, { lessonId: id })).rejects.toThrow();
    await expect(books.mutation(api.lessons.edit, { lessonId: id, v: 1, lines: [{ id: "r01", ta: "[happy] Yes!" }] })).rejects.toThrow();
    expect(await t.query(api.lessons.script, { lessonId: id })).toMatchObject({ v: 1, script: { sk: k2, lines: [{ id: "l01" }, { id: "l02" }, { id: "r01" }, { id: "w01" }] } });
    // A feeling changed and a word added before the moving word ("ten"): its move follows it. An unchanged line sent along is not a change.
    const l01 = "[excited] Now look: {4, 10, 16|four comma, ten comma, sixteen}.";
    expect(await t.mutation(api.lessons.edit, { lessonId: id, v: 1, lines: [{ id: "l01", ta: l01 }, { id: "r01", ta: "[happy]  Yes! " }, { id: "w01", ta: "Not quite." }], by: "owner" })).toEqual({ v: 2, changed: ["l01", "r01"], need: 2 });
    const mine2 = (await t.query(api.lessons.script, { lessonId: id }))!;
    expect(mine2.script.steps[0].at).toEqual([{ w: 4, tool: { hi: ["t2"] } }]);
    expect(mine2.script.lines.find((l) => l.id === "r01")?.ta).toBe("[happy] Yes!");
    const row = (await books.query(api.lessons.list, { unitId: u01 })).lessons[0];
    expect(row).toMatchObject({ v: 2, voiced: 2, live: false, edited: { v: 2, lines: ["l01", "r01"] } });
    expect(row.lines[0]).toMatchObject({ voiced: "[excited] Now look: four comma, ten comma, sixteen.", url: null });
    // Refused, nothing saved: an old version, the moving word gone, broken markup, only a tag, nothing changed.
    await expect(t.mutation(api.lessons.edit, { lessonId: id, v: 1, lines: [{ id: "l02", ta: "Next?" }] })).rejects.toThrow(/saved again meanwhile \(now v2\)/);
    await expect(t.mutation(api.lessons.edit, { lessonId: id, v: 2, lines: [{ id: "l01", ta: "[excited] Look at {4, 16|four comma, sixteen} now." }] })).rejects.toThrow(/step 1\): the screen moves on the word «ten»/);
    await expect(t.mutation(api.lessons.edit, { lessonId: id, v: 2, lines: [{ id: "l02", ta: "What {comes next?" }] })).rejects.toThrow(/Line l02: a "\{" needs its/);
    await expect(t.mutation(api.lessons.edit, { lessonId: id, v: 2, lines: [{ id: "r01", ta: "[happy]" }] })).rejects.toThrow(/Not saved: Line r01 says nothing/);
    await expect(t.mutation(api.lessons.edit, { lessonId: id, v: 2, lines: [{ id: "l02", ta: "What comes next?" }] })).rejects.toThrow(/Nothing changed/);
    await expect(t.mutation(api.lessons.edit, { lessonId: id, v: 2, lines: [{ id: "zz9", ta: "Hello." }] })).rejects.toThrow(/not in this lesson/);
    expect((await t.query(api.lessons.script, { lessonId: id }))!.v).toBe(2);
    // A second edit adds up the lines he changed; the history names them.
    expect(await t.mutation(api.lessons.edit, { lessonId: id, v: 2, lines: [{ id: "l02", ta: "[curious] What comes next?" }] })).toMatchObject({ v: 3, changed: ["l02"] });
    const h = await raw.run(async (ctx) => (await ctx.db.query("events").collect()).filter((e) => e.kind === "lesson-edit").map((e) => e.value));
    expect(h).toEqual(["G8-U01-S2 lesson v2: lines l01, r01", "G8-U01-S2 lesson v3: line l02"]);
    // The Claude link: his edit is named, and never saved over unless the chat built on it.
    expect((await ask({ op: "lessons", unit: "G8-U01" }))!.lessons[0].edited).toMatchObject({ v: 3, lines: ["l01", "r01", "l02"] });
    expect(await tell({ op: "lesson", unit: "G8-U01", script: withMove() })).toMatchObject({ ok: false, error: expect.stringMatching(/He edited G8-U01-S2's lesson in the app \(v3, lines l01, r01, l02\)/) });
    expect(await tell({ op: "lesson", unit: "G8-U01", script: withMove(), base: 2 })).toMatchObject({ ok: false, error: expect.stringMatching(/is v3 in the app, not v2/) });
    const his = (await t.query(api.lessons.script, { lessonId: id }))!.script;
    expect((await tell({ op: "lesson", unit: "G8-U01", script: his, base: 3 }))?.saved).toMatchObject({ v: 4, live: false });
    expect((await ask({ op: "lessons", unit: "G8-U01" }))!.lessons[0].edited).toBeNull();
    expect((await books.query(api.lessons.list, { unitId: u01 })).lessons[0].edited).toBeNull();
    // No edit of his newest: the chat saves as before.
    expect((await tell({ op: "lesson", unit: "G8-U01", script: his }))?.saved).toMatchObject({ v: 5 });
  });

  test("the road: a shown lesson, before the Level its skill first comes (silent until voiced); a voiced one takes its video's place", async () => {
    const fam = asPhone(raw, FAM);
    const id = (await tell({ op: "lesson", unit: "G8-U01", script: script(k2) }))!.saved.id as Id<"lessons">;
    const vid = await raw.run(async (ctx) => ctx.db.insert("videos", { unitId: u01, sk: k2, kind: "skill", order: 1, host: { p: "mux" }, state: "ready", live: true, by: "t", at: 1, updatedAt: 1 }));
    expect(await fam.query(api.familyLessons.stage, { unitId: u01 })).toEqual({ at: [], hide: [] });
    await t.mutation(api.lessons.setLive, { lessonId: id, live: true });
    // Shown, not voiced yet (his call, 6 Dec 2026): on the road, silent; the skill's voiced video stays beside it.
    expect(await fam.query(api.familyLessons.stage, { unitId: u01 })).toEqual({ at: [{ id, n: 2, t: "A made-up lesson", steps: 2, done: false }], hide: [] });
    expect((await fam.query(api.familyLessons.lesson, { lessonId: id }))!.clips).toEqual({});
    await voiceAll(id);
    expect(await fam.query(api.familyLessons.stage, { unitId: u01 })).toEqual({ at: [{ id, n: 2, t: "A made-up lesson", steps: 2, done: false }], hide: [vid] });
    // Playing it: the script without his English notes, a clip for every line, the Level it comes before.
    const p = (await fam.query(api.familyLessons.lesson, { lessonId: id }))!;
    expect(p).toMatchObject({ id, v: 1, unit: "G8-U01", sk: k2, title: "A made-up lesson", n: 2, done: false });
    expect(p.script.lines[0]).toEqual({ id: "l01", ta: script(k2).lines[0].ta });
    expect(Object.keys(p.clips)).toEqual(["l01", "l02", "r01", "w01"]);
    expect(p.clips.l01).toMatchObject({ s: 3, w: expect.any(Array) });
    expect(p.look).toBeUndefined();
    // What he did: opened, a check (its first time kept), finished (counted once).
    await fam.mutation(api.familyLessons.seen, { lessonId: id, v: 1, step: 0, start: true });
    await fam.mutation(api.familyLessons.seen, { lessonId: id, v: 1, step: 1, check: { s: 1, t: 2, ok: false, m: "m01" } });
    await fam.mutation(api.familyLessons.seen, { lessonId: id, v: 1, step: 1, check: { s: 1, t: 1, ok: true } });
    expect(await fam.mutation(api.familyLessons.seen, { lessonId: id, v: 1, step: 1, end: true })).toEqual({ done: true });
    await fam.mutation(api.familyLessons.seen, { lessonId: id, v: 1, step: 0, start: true });
    await fam.mutation(api.familyLessons.seen, { lessonId: id, v: 1, step: 1, end: true });
    const w = await raw.run(async (ctx) => (await ctx.db.query("lessonViews").collect())[0]);
    expect(w).toMatchObject({ step: 1, n: 2, checks: [{ s: 1, t: 2, ok: false, m: "m01" }] });
    expect(w.done).toBeGreaterThan(0);
    const r = await raw.run(async (ctx) => ctx.db.get(id));
    expect(r).toMatchObject({ seen: 1, ended: 1 });
    expect((await fam.query(api.familyLessons.stage, { unitId: u01 })).at[0].done).toBe(true);
    // Hidden again: off the road, and it no longer plays.
    await t.mutation(api.lessons.setLive, { lessonId: id, live: false });
    expect(await fam.query(api.familyLessons.stage, { unitId: u01 })).toEqual({ at: [], hide: [] });
    expect(await fam.query(api.familyLessons.lesson, { lessonId: id })).toBeNull();
  });

  test("a lesson tester: his road shows every lesson before students (hidden, silent, marked), it plays, nothing counts; the owner or Students ticks him", async () => {
    const fam = asPhone(raw, FAM);
    const id = (await tell({ op: "lesson", unit: "G8-U01", script: script(k2) }))!.saved.id as Id<"lessons">;
    // Not a tester: nothing on his road, and it doesn't play.
    expect(await fam.query(api.familyLessons.stage, { unitId: u01 })).toEqual({ at: [], hide: [] });
    expect(await fam.query(api.familyLessons.lesson, { lessonId: id })).toBeNull();
    // Only the owner or a Students teacher ticks him (Books alone can't); a family phone never.
    await expect(asPhone(raw, BOOKS).mutation(api.families.setLessonTest, { studentId: hana, on: true })).rejects.toThrow();
    await expect(fam.mutation(api.families.setLessonTest, { studentId: hana, on: true })).rejects.toThrow();
    await t.mutation(api.families.setLessonTest, { studentId: hana, on: true, by: "owner" });
    expect((await t.query(api.families.phones, { studentId: hana })).lessonTest).toBe(true);
    // Hidden and not voiced: on his road all the same, marked "hidden"; it plays (silent), as a student's lesson does.
    expect(await fam.query(api.familyLessons.stage, { unitId: u01 })).toEqual({ at: [{ id, n: 2, t: "A made-up lesson", steps: 2, done: false, pre: "hidden" }], hide: [] });
    const p = (await fam.query(api.familyLessons.lesson, { lessonId: id }))!;
    expect(p).toMatchObject({ id, n: 2, clips: {}, done: false });
    expect(p.look).toBeUndefined();
    // What he does in a hidden lesson never counts as students'.
    expect(await fam.mutation(api.familyLessons.seen, { lessonId: id, v: 1, step: 1, start: true, end: true })).toEqual({ done: false });
    expect(await raw.run(async (ctx) => (await ctx.db.query("lessonViews").collect()).length)).toBe(0);
    const row = await raw.run(async (ctx) => ctx.db.get(id));
    expect([row?.seen, row?.ended]).toEqual([undefined, undefined]);
    // Shown (voiced or not): a student's stop, no mark.
    await t.mutation(api.lessons.setLive, { lessonId: id, live: true });
    expect((await fam.query(api.familyLessons.stage, { unitId: u01 })).at[0].pre).toBeUndefined();
    await voiceAll(id);
    expect((await fam.query(api.familyLessons.stage, { unitId: u01 })).at[0]).toEqual({ id, n: 2, t: "A made-up lesson", steps: 2, done: false });
    // Hidden again and the tick off: his road is every student's again.
    await t.mutation(api.lessons.setLive, { lessonId: id, live: false });
    await t.mutation(api.families.setLessonTest, { studentId: hana, on: false, by: "owner" });
    expect(await fam.query(api.familyLessons.stage, { unitId: u01 })).toEqual({ at: [], hide: [] });
    expect(await fam.query(api.familyLessons.lesson, { lessonId: id })).toBeNull();
    const h = await raw.run(async (ctx) => (await ctx.db.query("events").collect()).filter((e) => e.kind === "lesson-test").map((e) => e.value));
    expect(h).toEqual(["on", "off"]);
    // A demo student (the owner's own account) sees them without the tick; a practice student never.
    await raw.run(async (ctx) => ctx.db.patch(hana, { demo: true }));
    expect((await fam.query(api.familyLessons.stage, { unitId: u01 })).at).toEqual([{ id, n: 2, t: "A made-up lesson", steps: 2, done: false, pre: "hidden" }]);
    await raw.run(async (ctx) => ctx.db.patch(hana, { test: true }));
    await expect(t.mutation(api.families.setLessonTest, { studentId: hana, on: true })).rejects.toThrow(/practice/);
  });

  test("the owner's Preview: his phone's key opens it in the app for an hour, hidden and silent all the same; a family phone can't make one", async () => {
    const id = (await tell({ op: "lesson", unit: "G8-U01", script: script(k2) }))!.saved.id as Id<"lessons">;
    const key = "preview-key-0123456789abcdefghijklmnopqrstuvw";
    await expect(asPhone(raw, FAM).mutation(api.lessons.look, { lessonId: id, key })).rejects.toThrow();
    await expect(t.mutation(api.lessons.look, { lessonId: id, key: "short" })).rejects.toThrow(/can't be used/);
    await asPhone(raw, BOOKS).mutation(api.lessons.look, { lessonId: id, key });
    const p = (await raw.query(api.familyLessons.look, { p: key }))!;
    expect(p).toMatchObject({ id, look: true, n: 2, clips: {} });
    expect(await raw.query(api.familyLessons.look, { p: key.replace("w", "x") })).toBeNull();
    vi.setSystemTime(Date.now() + 61 * 60_000);
    expect(await raw.query(api.familyLessons.look, { p: key })).toBeNull();
  });
});
