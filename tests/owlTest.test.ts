// The owl's understanding test (convex/owlTest.ts, lib/owlTest.ts): his lines, a run through both brains and the
// judge with the AI stubbed (made-up answers), his taps, the scores, the real lines. The test lines here are made-up
// examples, not his students' words (those live in Convex only).

import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { OWL_VERSION } from "../convex/lib/owl";
import {
  judgeBody,
  lkrOf,
  moveScore,
  parseTestLines,
  pctOf,
  readJudge,
  running,
  TEST_JUDGE_MODEL,
  TEST_RUNS,
  TEST_RUNS_KEPT,
  TEST_STALE_MS,
  testModels,
  testState,
  verdictOf,
  versionOf,
  type TestRun,
} from "../convex/lib/owlTest";
import schema from "../convex/schema";
import { modelName } from "../src/owlNames";
import { addPerson, asOwner, asPhone } from "./helpers";

const NOW = new Date("2026-12-09T22:00:00+05:30").getTime();
const RAJ = "raj-teacher-token-0123456789abcdefghijklmnopqrstuv";
const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));

describe("the understanding test's rules", () => {
  test("his pasted lines: the last ' = ' splits; no meaning = bad; spaces tidied; empty lines skipped", () => {
    const r = parseTestLines("Ya loosu madhiri kadhekkira = he says the owl talks like a crazy person\n\n  x = 5 aa?  =  he asks if x is 5 \nno meaning here\n= only a meaning\nenakku aluppu=he is bored");
    expect(r.ok).toEqual([
      { t: "Ya loosu madhiri kadhekkira", mean: "he says the owl talks like a crazy person" },
      { t: "x = 5 aa?", mean: "he asks if x is 5" },
      { t: "enakku aluppu", mean: "he is bored" },
    ]);
    expect(r.bad).toEqual(["no meaning here", "= only a meaning"]);
    expect(parseTestLines(`${"a".repeat(400)} = ${"b".repeat(400)}`).ok[0]).toEqual({ t: "a".repeat(300), mean: "b".repeat(300) });
  });

  test("the brains compared: the owl's now, then the other; their names", () => {
    expect(testModels("claude-haiku-5-5")).toEqual(["claude-haiku-5-5", "claude-sonnet-5-5"]);
    expect(testModels("claude-sonnet-5-5")).toEqual(["claude-sonnet-5-5", "claude-haiku-5-5"]);
    expect(testModels("claude-opus-5")).toEqual(["claude-opus-5", "claude-sonnet-5-5"]);
    expect(modelName("claude-haiku-5-5")).toBe("Haiku 5.5");
    expect(modelName("claude-sonnet-5-5")).toBe("Sonnet 5.5");
    expect(modelName("something-else")).toBe("something-else");
  });

  test("the made-up student: a Level to play, a lost question; no real student", () => {
    const st = testState(NOW);
    expect(st.name).toBe("Kavin");
    expect(st.next).toMatchObject({ no: 4, n: 2 });
    expect(st.wrong[0]).toMatchObject({ no: 4, q: 8 });
  });

  test("the judge: Sonnet, no forced tool, thinks a little; his line, its meaning, each AI's words; its verdicts by letter", () => {
    const b = judgeBody("Ya loosu madhiri kadhekkira", "teasing the owl", "நான் ஆந்தை", ["He calls himself crazy.", "He says the owl talks nonsense, teasing."]);
    expect(b).toMatchObject({ model: TEST_JUDGE_MODEL, tool_choice: { type: "auto" }, output_config: { effort: "low" } });
    const text = (b.messages as { content: string }[])[0].content;
    expect(text).toContain("The owl had just said: «நான் ஆந்தை»");
    expect(text).toContain("His message: «Ya loosu madhiri kadhekkira»");
    expect(text).toContain("What his teacher says it means: «teasing the owl»");
    expect(text).toMatch(/A: He calls himself crazy\.\nB: He says the owl/);
    expect(
      readJudge(
        {
          each: [
            { ai: "B", same: true, why: "right" },
            { ai: "a", same: false, why: "thought he meant himself" },
            { ai: "C", same: true, why: "?" },
          ],
        },
        2,
      ),
    ).toEqual([
      { same: false, why: "thought he meant himself" },
      { same: true, why: "right" },
    ]);
    expect(readJudge(null, 2)).toEqual([null, null]);
    expect(readJudge({ each: [{ ai: "A", same: "yes" }] }, 1)).toEqual([null]);
  });

  test("what a reply costs: its tokens at each brain's prices (cache reads cheap), in rupees; an unknown brain has no price", () => {
    expect(lkrOf("claude-haiku-5-5", { input_tokens: 4000, output_tokens: 600 })).toBeCloseTo(0.21, 5);
    expect(lkrOf("claude-sonnet-5-5", { input_tokens: 4000, output_tokens: 600 })).toBeCloseTo(4.2, 5);
    expect(lkrOf("claude-haiku-5-5", { input_tokens: 300, cache_read_input_tokens: 3700, output_tokens: 600 })).toBeCloseTo(0.1101, 5);
    expect(lkrOf("claude-opus-5", { input_tokens: 1 })).toBeNull();
    expect(lkrOf("claude-haiku-5-5", undefined)).toBeNull();
  });

  test("verdicts and scores: his tap wins, then the judge; a failure is wrong; percent of what is known", () => {
    expect(verdictOf({ judge: "n", ok: true })).toBe("y");
    expect(verdictOf({ judge: "y", ok: false })).toBe("n");
    expect(verdictOf({ judge: "y" })).toBe("y");
    expect(verdictOf({})).toBe("open");
    expect(verdictOf({ err: "No answer." })).toBe("n");
    let sc = moveScore({}, "h", null, "y");
    sc = moveScore(sc, "h", null, "n");
    sc = moveScore(sc, "h", null, "open");
    expect(sc.h).toEqual({ y: 1, n: 1, open: 1 });
    sc = moveScore(sc, "h", "open", "y");
    expect(sc.h).toEqual({ y: 2, n: 1, open: 0 });
    expect(pctOf(sc.h)).toBe(67);
    expect(pctOf({ y: 0, n: 0, open: 4 })).toBeNull();
    expect(moveScore(sc, "h", "n", null).h).toEqual({ y: 2, n: 0, open: 0 });
  });

  test("a run is working until it ends, finishes, or nothing came for 15 minutes; the owl's version follows his lines", () => {
    const r: TestRun = { id: "r1", at: NOW, v: "1", models: ["a"], n: 4, done: 1, sc: {} };
    expect(running(r, NOW + 60_000)).toBe(true);
    expect(running({ ...r, last: NOW }, NOW + TEST_STALE_MS + 1)).toBe(false);
    expect(running({ ...r, end: NOW }, NOW + 1)).toBe(false);
    expect(running({ ...r, done: 4 }, NOW + 1)).toBe(false);
    expect(running(undefined, NOW)).toBe(false);
    expect(versionOf("")).toMatch(new RegExp(`^${OWL_VERSION.n} · ${OWL_VERSION.name} · [0-9a-f]{4}$`));
    expect(versionOf("Him: hi\nOwl: ஹாய்")).not.toBe(versionOf(""));
  });
});

// ---- On the server ----

type Sent = { url: string; body: Record<string, any> };
/** The owl's reply tool (every field, as the strict tool sends them). */
const owlReply = (input: Record<string, unknown>) =>
  JSON.stringify({
    stop_reason: "tool_use",
    usage: { input_tokens: 4000, output_tokens: 600 },
    content: [{ type: "tool_use", id: "toolu_r", name: "reply", input: { heard: "", kind: "chat", say: "சரி", mood: "talk", show: "", go: [], goal: 0, hint: [], ask: [], flag: false, ...input } }],
  });
const judged = (each: { ai: string; same: boolean; why: string }[]) => JSON.stringify({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "toolu_v", name: "verdict", input: { each } }] });

describe("the understanding test on the server", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  const sent: Sent[] = [];
  /** How each brain hears each line (by its words), and what else it answers. */
  let hears: (model: string, line: string) => { status?: number; text: string };
  let judge: (body: Record<string, any>) => { status?: number; text: string };
  const env = () => {
    const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
    g.process ??= {};
    g.process.env ??= {};
    return g.process.env;
  };
  const run = async () => await raw.finishAllScheduledFunctions(vi.runAllTimers);
  const page = async () => await t.query(api.owlTest.tests, {});
  const lastWords = (body: Record<string, any>) => {
    const m = body.messages as { role: string; content: unknown }[];
    const last = m[m.length - 1].content;
    return typeof last === "string" ? (/\[He says\]\n([\s\S]*?)(?:\n\n\[He wrote|$)/.exec(last)?.[1] ?? "") : "";
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
    vi.setSystemTime(new Date(NOW));
    sent.length = 0;
    hears = (model, line) => ({ text: owlReply({ heard: `${model} heard: ${line}`, kind: "banter", say: "என்னது?!", mood: "cool" }) });
    judge = () => ({ text: judged([{ ai: "A", same: false, why: "thought he meant himself" }, { ai: "B", same: true, why: "right" }]) });
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as Record<string, any>;
      sent.push({ url, body });
      const tools = (body.tools as { name: string }[]).map((x) => x.name);
      const r = tools.includes("verdict") ? judge(body) : hears(body.model as string, lastWords(body));
      return new Response(r.text, { status: r.status ?? 200 });
    });
    env().ANTHROPIC_API_KEY = "test-key-not-real";
    raw = fresh();
    t = await asOwner(raw);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete env().ANTHROPIC_API_KEY;
    delete env().OWL_MODEL;
  });

  test("the owner only: a teacher can't see, add, run, tap or remove", async () => {
    await addPerson(raw, { name: "Raj", token: RAJ, tabs: ["correction"] });
    const raj = asPhone(raw, RAJ);
    await expect(raj.query(api.owlTest.tests, {})).rejects.toThrow();
    await expect(raj.mutation(api.owlTest.testAdd, { text: "a = b" })).rejects.toThrow();
    await expect(raj.mutation(api.owlTest.testRun, {})).rejects.toThrow();
    await expect(raj.mutation(api.owlTest.testStop, {})).rejects.toThrow();
    await t.mutation(api.owlTest.testAdd, { text: "a = b" });
    const id = (await page()).lines[0].id;
    await expect(raj.mutation(api.owlTest.testRemove, { id })).rejects.toThrow();
  });

  test("his lines: pasted in order, a line twice once, lines without a meaning told back; one from a real chat with the owl's line before", async () => {
    let r = await t.mutation(api.owlTest.testAdd, { text: "Ya loosu madhiri kadhekkira = teasing the owl\nenakku aluppu = he is bored\nno meaning\nYA LOOSU MADHIRI KADHEKKIRA = again" });
    expect(r).toEqual({ added: 2, dup: 1, bad: ["no meaning"], full: false });
    r = await t.mutation(api.owlTest.testAdd, { t: "seri", mean: "he agrees", before: "ஒரு Level செய்வமா?" });
    expect(r.added).toBe(1);
    expect(await t.mutation(api.owlTest.testAdd, { t: "hmm", mean: "  " })).toEqual({ added: 0, dup: 0, bad: ["hmm"], full: false });
    const d = await page();
    expect(d.lines.map((l) => l.t)).toEqual(["seri", "Ya loosu madhiri kadhekkira", "enakku aluppu"]);
    expect(d.lines[0].before).toBe("ஒரு Level செய்வமா?");
    expect(d).toMatchObject({ models: ["claude-haiku-5-5", "claude-sonnet-5-5"], runs: [], busy: false, fresh: 0, key: true, lkr: 6 });
    expect(d.v).toBe(versionOf(""));
  });

  test("a run: each line to both brains exactly as a student's reply (a made-up student), then the judge; scores; his taps win", async () => {
    await expect(t.mutation(api.owlTest.testRun, {})).rejects.toThrow(/Add some lines/);
    await t.mutation(api.owlTest.testAdd, { text: "Ya loosu madhiri kadhekkira = he says the owl talks like a crazy person\nenakku aluppu = he is bored" });
    await t.mutation(api.owlTest.testAdd, { t: "seri", mean: "he agrees to do the Level", before: "ஒரு Level செய்வமா?" });
    const started = await t.mutation(api.owlTest.testRun, {});
    expect(started.n).toBe(3);
    expect((await page()).busy).toBe(true);
    await expect(t.mutation(api.owlTest.testRun, {})).rejects.toThrow(/running \(0 of 3\)/);
    await run();
    // 3 lines × (2 brains + the judge).
    expect(sent).toHaveLength(9);
    const owlCalls = sent.filter((x) => !(x.body.tools as { name: string }[]).some((y) => y.name === "verdict"));
    expect(owlCalls.map((x) => x.body.model).sort()).toEqual(["claude-haiku-5-5", "claude-haiku-5-5", "claude-haiku-5-5", "claude-sonnet-5-5", "claude-sonnet-5-5", "claude-sonnet-5-5"]);
    const h = owlCalls.find((x) => x.body.model === "claude-haiku-5-5" && lastWords(x.body) === "seri")!;
    expect(h.body.system[0]).toMatchObject({ cache_control: { type: "ephemeral" } });
    expect(h.body.system[0].text).toMatch(/Sri Lankan SPOKEN Tamil/);
    expect((h.body.tools as { name: string }[]).map((x) => x.name)).toEqual(["reply", "look"]);
    const msgs = h.body.messages as { role: string; content: string }[];
    expect(msgs.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(msgs[1].content).toBe("ஒரு Level செய்வமா?");
    expect(msgs[2].content).toContain("Student: Kavin, Grade 8.");
    expect(owlCalls.find((x) => x.body.model === "claude-sonnet-5-5")!.body).toMatchObject({ output_config: { effort: "low" }, tool_choice: { type: "auto" } });
    // The page: each line with both answers (the owl's brain first), the judge's verdicts, the scores.
    let d = await page();
    expect(d.busy).toBe(false);
    expect(d.runs).toHaveLength(1);
    expect(d.runs[0]).toMatchObject({ n: 3, done: 3, models: ["claude-haiku-5-5", "claude-sonnet-5-5"], sc: { "claude-haiku-5-5": { y: 0, n: 3, open: 0 }, "claude-sonnet-5-5": { y: 3, n: 0, open: 0 } } });
    expect(d.runs[0].end).toBeGreaterThan(0);
    expect(d.runs[0].pct).toEqual({ "claude-haiku-5-5": 0, "claude-sonnet-5-5": 100 });
    // What a reply cost on each brain (its real tokens).
    expect(d.cost["claude-haiku-5-5"]).toBeCloseTo(0.21, 3);
    expect(d.cost["claude-sonnet-5-5"]).toBeCloseTo(4.2, 3);
    const loosu = d.lines.find((l) => l.t.startsWith("Ya loosu"))!;
    expect(loosu.res.map((r) => [r.model, r.heard, r.kind, r.verdict, r.why])).toEqual([
      ["claude-haiku-5-5", "claude-haiku-5-5 heard: Ya loosu madhiri kadhekkira", "banter", "n", "thought he meant himself"],
      ["claude-sonnet-5-5", "claude-sonnet-5-5 heard: Ya loosu madhiri kadhekkira", "banter", "y", "right"],
    ]);
    expect(loosu.res[0].say).toBe("என்னது?!");
    // His tap wins (and moves the score); null gives it back to the judge.
    await t.mutation(api.owlTest.testTap, { id: loosu.res[0].id, ok: true });
    d = await page();
    expect(d.runs[0].sc["claude-haiku-5-5"]).toEqual({ y: 1, n: 2, open: 0 });
    expect(d.lines.find((l) => l.id === loosu.id)!.res[0]).toMatchObject({ ok: true, verdict: "y" });
    await t.mutation(api.owlTest.testTap, { id: loosu.res[0].id, ok: null });
    d = await page();
    expect(d.runs[0].sc["claude-haiku-5-5"]).toEqual({ y: 0, n: 3, open: 0 });
    expect(d.lines.find((l) => l.id === loosu.id)!.res[0].ok).toBeUndefined();
    // A line removed takes its answers and its score with it.
    await t.mutation(api.owlTest.testRemove, { id: loosu.id });
    d = await page();
    expect(d.lines).toHaveLength(2);
    expect(d.runs[0].sc).toEqual({ "claude-haiku-5-5": { y: 0, n: 2, open: 0 }, "claude-sonnet-5-5": { y: 2, n: 0, open: 0 } });
  });

  test("new lines only: the same owl answers just them in the same run; a changed owl needs a whole run", async () => {
    await t.mutation(api.owlTest.testAdd, { text: "enakku aluppu = he is bored" });
    await t.mutation(api.owlTest.testRun, {});
    await run();
    await t.mutation(api.owlTest.testAdd, { text: "naan 3 naal varala = he was away for 3 days" });
    let d = await page();
    expect(d.fresh).toBe(1);
    sent.length = 0;
    expect(await t.mutation(api.owlTest.testRun, { only: "new" })).toMatchObject({ n: 1 });
    await run();
    expect(sent).toHaveLength(3);
    d = await page();
    expect(d.runs).toHaveLength(1);
    expect(d.runs[0]).toMatchObject({ n: 2, done: 2 });
    expect(d.fresh).toBe(0);
    await expect(t.mutation(api.owlTest.testRun, { only: "new" })).rejects.toThrow(/already has its answers/);
    // His own example lines change the owl: the new lines need a whole run.
    await t.mutation(api.owl.setCfg, { style: "Him: hi\nOwl: ஹாய்" });
    await t.mutation(api.owlTest.testAdd, { text: "hi = he says hello" });
    expect((await page()).fresh).toBe(0);
    await expect(t.mutation(api.owlTest.testRun, { only: "new" })).rejects.toThrow(/owl changed/);
  });

  test("failures: a refusal, an error, words without the tool; the judge failing leaves it to him; stop; the key missing", async () => {
    await t.mutation(api.owlTest.testAdd, { text: "bad words = he swears at the owl\nhello = he greets the owl" });
    hears = (model, line) =>
      line === "bad words"
        ? model === "claude-haiku-5-5"
          ? { text: JSON.stringify({ stop_reason: "refusal", content: [] }) }
          : { status: 400, text: '{"error":{"message":"bad request"}}' }
        : model === "claude-haiku-5-5"
          ? { text: JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "வணக்கம்!" }] }) }
          : { text: owlReply({ heard: "He says hello to the owl.", kind: "chat", say: "வணக்கம்!" }) };
    judge = () => ({ status: 400, text: "{}" });
    await t.mutation(api.owlTest.testRun, {});
    await run();
    const d = await page();
    const bad = d.lines.find((l) => l.t === "bad words")!;
    expect(bad.res.map((r) => [r.err, r.verdict])).toEqual([
      ["Refused (the AI's safety check).", "n"],
      [expect.stringMatching(/^The AI said 400/), "n"],
    ]);
    const hi = d.lines.find((l) => l.t === "hello")!;
    expect(hi.res[0]).toMatchObject({ say: "வணக்கம்!", heard: "", verdict: "n", err: expect.stringMatching(/without its reply tool/) });
    expect(hi.res[1]).toMatchObject({ heard: "He says hello to the owl.", verdict: "open" });
    expect(d.runs[0].sc["claude-sonnet-5-5"]).toEqual({ y: 0, n: 1, open: 1 });
    // Stop: nothing more is asked.
    sent.length = 0;
    await t.mutation(api.owlTest.testRun, {});
    await t.mutation(api.owlTest.testStop, {});
    await run();
    expect(sent).toHaveLength(0);
    expect((await page()).runs[0]).toMatchObject({ err: "Stopped.", done: 0 });
    // No key: it can't start.
    delete env().ANTHROPIC_API_KEY;
    expect((await page()).key).toBe(false);
    await expect(t.mutation(api.owlTest.testRun, {})).rejects.toThrow(/ANTHROPIC_API_KEY/);
  });

  test("the real lines: students' last lines (grade only), the owl's line before, what it heard and said; + Test marks it", async () => {
    await t.mutation(api.setup.ensure, {});
    const u01 = await raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G8-U01")).first())!._id);
    const hana = await t.mutation(api.students.add, { name: "Hana K", grade: 8, term: 1, stage: "master", unitId: u01 });
    const u = await raw.run(async (ctx) => {
      const s = hana;
      await ctx.db.insert("owlTalk", { s, by: "owl", ta: "வணக்கம் Hana!", at: NOW - 3000 });
      await ctx.db.insert("owlTalk", { s, by: "me", ta: "Ya loosu madhiri kadhekkira", at: NOW - 2000 });
      await ctx.db.insert("owlTalk", { s, by: "owl", ta: "என்னது?!", hd: "He says the owl talks like a crazy person.", kd: "banter", at: NOW - 1000 });
      return s;
    });
    expect(u).toBeTruthy();
    let d = await page();
    expect(d.real).toHaveLength(1);
    expect(d.real[0]).toMatchObject({ grade: 8, t: "Ya loosu madhiri kadhekkira", before: "வணக்கம் Hana!", heard: "He says the owl talks like a crazy person.", kind: "banter", owl: "என்னது?!", tested: false });
    expect(JSON.stringify(d.real)).not.toContain("Hana K");
    await t.mutation(api.owlTest.testAdd, { t: d.real[0].t, mean: "teasing the owl", before: d.real[0].before });
    d = await page();
    expect(d.real[0].tested).toBe(true);
    expect(d.lines[0]).toMatchObject({ t: "Ya loosu madhiri kadhekkira", before: "வணக்கம் Hana!" });
  });

  test("old runs go with their answers: the newest 12 are kept", async () => {
    await t.mutation(api.owlTest.testAdd, { text: "hi = he says hello" });
    const line = (await page()).lines[0].id as Id<"owlTests">;
    await raw.run(async (ctx) => {
      const runs: TestRun[] = Array.from({ length: TEST_RUNS_KEPT }, (_, i) => ({ id: `old${i}`, at: NOW - (i + 1) * 60_000, v: "0", models: ["claude-haiku-5-5"], n: 1, done: 1, end: NOW, sc: {} }));
      await ctx.db.insert("meta", { key: TEST_RUNS, value: { runs } });
      await ctx.db.insert("owlTestRes", { run: `old${TEST_RUNS_KEPT - 1}`, line, model: "claude-haiku-5-5", heard: "x", kind: "chat", say: "x", ms: 1, at: NOW });
      await ctx.db.insert("owlTestRes", { run: "old0", line, model: "claude-haiku-5-5", heard: "x", kind: "chat", say: "x", ms: 1, at: NOW });
    });
    await t.mutation(api.owlTest.testRun, {});
    await run();
    const d = await page();
    expect(d.runs).toHaveLength(TEST_RUNS_KEPT);
    expect(d.runs.map((r) => r.id)).not.toContain(`old${TEST_RUNS_KEPT - 1}`);
    const left = await raw.run(async (ctx) => await ctx.db.query("owlTestRes").collect());
    expect(left.map((r) => r.run).sort()).toEqual([d.runs[0].id, d.runs[0].id, "old0"].sort());
  });
});
