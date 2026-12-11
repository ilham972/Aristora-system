// The owl's understanding test (9 Dec 2026; the rules: lib/owlTest.ts). The owner's Settings → Owl → Understanding
// test: his students' real lines and what each means, a run through the owl on two brains with an AI judge, his own
// ✓ / ✗, each brain's score per run (before and after a change to the owl), and the last lines students really sent
// the owl with what it heard (+ Test). The owner only (viewer / actor "owner"); his lines never leave Convex.
//   tests            -> the page: his lines with the newest run's answers, the runs' scores, a run working, real lines
//   testAdd          -> lines pasted ("what he wrote = what it means"), or one from a real chat (with the owl's line before)
//   testRemove       -> a line and its answers (scores follow)
//   testTap          -> his ✓ / ✗ on one answer (wins over the judge; null = back to the judge's)
//   testRun          -> a new run of every line, or only the lines the newest run hasn't answered
//   testStop         -> stops a run (nothing more is asked)
//   testBatch …      -> the run itself: a few lines at a time, three at once, each to both brains, then the judge

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalAction, internalQuery, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { actor, viewer } from "./lib/auth";
import { internalMutation, mutation } from "./lib/fn";
import { allowGo, OWL_MODEL_DEFAULT, OWL_SAY_MAX, OWL_TEXT_MAX, owlBody, owlSystem, readReply, turnsOf, type ChatTurn } from "./lib/owl";
import { metaRow, owlCfg } from "./lib/owlDb";
import {
  emptyScore,
  judgeBody,
  lkrOf,
  moveScore,
  parseTestLines,
  pctOf,
  readJudge,
  running,
  runsOf,
  TEST_AT_ONCE,
  TEST_BATCH,
  TEST_LKR_LINE,
  TEST_LOOK,
  TEST_MAX,
  TEST_MEAN_MAX,
  TEST_RUNS,
  TEST_RUNS_KEPT,
  testModels,
  testState,
  verdictOf,
  versionOf,
  type TestRun,
  type Usage,
  type Verdict,
} from "./lib/owlTest";

const token = v.optional(v.string());
const env = (name: string): string | undefined => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name];
const brainNow = () => env("OWL_MODEL") || OWL_MODEL_DEFAULT;

async function runsNow(ctx: QueryCtx): Promise<TestRun[]> {
  return runsOf((await metaRow(ctx, TEST_RUNS))?.value);
}
async function putRuns(ctx: MutationCtx, runs: TestRun[]) {
  const row = await metaRow(ctx, TEST_RUNS);
  if (row) await ctx.db.patch(row._id, { value: { runs } });
  else await ctx.db.insert("meta", { key: TEST_RUNS, value: { runs } });
}
/** His lines, newest first (a pasted batch keeps its order). */
const linesOf = async (ctx: QueryCtx) => await ctx.db.query("owlTests").withIndex("by_at").order("desc").take(TEST_MAX);

// ---- The page ----

export type TestAnswer = {
  id: Id<"owlTestRes">;
  model: string;
  heard: string;
  kind: string;
  say: string;
  mood?: string;
  go?: string;
  /** What Aristoo would remember from the line (10 Dec 2026), or that it would forget. */
  mem?: string;
  err?: string;
  judge?: "y" | "n";
  why?: string;
  ok?: boolean;
  verdict: Verdict;
};
export type TestLineOut = { id: Id<"owlTests">; t: string; mean: string; before?: string; res: TestAnswer[] };
export type RealLine = { id: Id<"owlTalk">; grade: number | null; t: string; before?: string; heard?: string; kind?: string; owl?: string; mem?: string; at: number; tested: boolean };
export type OwlTests = {
  /** The owl now ("1 · the first owl · 3fa9") and the brains a new run compares. */
  v: string;
  models: string[];
  lines: TestLineOut[];
  /** Newest first, each with each brain's percent. */
  runs: (TestRun & { pct: Record<string, number | null> })[];
  busy: boolean;
  /** Lines the newest run hasn't answered (it can answer just these when the owl hasn't changed since). */
  fresh: number;
  real: RealLine[];
  key: boolean;
  lkr: number;
  /** Each brain's average rupees a reply in the last run (its real tokens), null when not known. */
  cost: Record<string, number | null>;
};

export const tests = query({
  args: { token },
  handler: async (ctx, args): Promise<OwlTests> => {
    await viewer(ctx, args.token, "owner");
    const now = Date.now();
    const cfg = await owlCfg(ctx);
    const models = testModels(brainNow());
    const v = versionOf(cfg.style);
    const runs = await runsNow(ctx);
    const latest = runs[0];
    const lines = await linesOf(ctx);
    const byLine = new Map<string, TestAnswer[]>();
    const spent = new Map<string, { lkr: number; n: number }>();
    if (latest) {
      for (const r of await ctx.db
        .query("owlTestRes")
        .withIndex("by_run", (q) => q.eq("run", latest.id))
        .collect()) {
        if (r.lkr !== undefined) {
          const c = spent.get(r.model) ?? { lkr: 0, n: 0 };
          spent.set(r.model, { lkr: c.lkr + r.lkr, n: c.n + 1 });
        }
        const list = byLine.get(r.line) ?? [];
        list.push({
          id: r._id,
          model: r.model,
          heard: r.heard,
          kind: r.kind,
          say: r.say,
          ...(r.mood ? { mood: r.mood } : {}),
          ...(r.go ? { go: r.go } : {}),
          ...(r.mm ? { mem: r.mm } : {}),
          ...(r.err ? { err: r.err } : {}),
          ...(r.judge ? { judge: r.judge } : {}),
          ...(r.why ? { why: r.why } : {}),
          ...(r.ok !== undefined ? { ok: r.ok } : {}),
          verdict: verdictOf(r),
        });
        byLine.set(r.line, list);
      }
      for (const list of byLine.values()) list.sort((a, b) => latest.models.indexOf(a.model) - latest.models.indexOf(b.model));
    }
    const same = !!latest && latest.v === v && latest.models.join() === models.join();
    const tested = new Set(lines.map((l) => l.t.toLowerCase()));
    // The last lines students really sent the owl (no names: the grade only), with what it heard and said.
    const real: RealLine[] = [];
    for (const m of (
      await ctx.db
        .query("owlTalk")
        .withIndex("by_at")
        .order("desc")
        .take(200)
    )
      .filter((x) => x.by === "me")
      .slice(0, 20)) {
      const s = await ctx.db.get(m.s);
      const after = await ctx.db
        .query("owlTalk")
        .withIndex("by_s", (q) => q.eq("s", m.s).gt("at", m.at))
        .first();
      const before = await ctx.db
        .query("owlTalk")
        .withIndex("by_s", (q) => q.eq("s", m.s).lt("at", m.at))
        .order("desc")
        .first();
      const owl = after?.by === "owl" ? after : null;
      real.push({
        id: m._id,
        grade: s?.grade ?? null,
        t: m.ta,
        ...(before?.by === "owl" ? { before: before.ta } : {}),
        ...(owl?.hd ? { heard: owl.hd } : {}),
        ...(owl?.kd ? { kind: owl.kd } : {}),
        ...(owl ? { owl: owl.ta } : {}),
        ...(owl?.mm ? { mem: owl.mm } : owl?.mf ? { mem: FORGOT } : {}),
        at: m.at,
        tested: tested.has(m.ta.toLowerCase()),
      });
    }
    return {
      v,
      models,
      lines: lines.map((l) => ({ id: l._id, t: l.t, mean: l.mean, ...(l.before ? { before: l.before } : {}), res: byLine.get(l._id) ?? [] })),
      runs: runs.map((r) => ({ ...r, pct: Object.fromEntries(r.models.map((m) => [m, pctOf(r.sc[m] ?? emptyScore())])) })),
      busy: running(latest, now),
      fresh: same ? lines.filter((l) => !byLine.has(l._id)).length : 0,
      real,
      key: !!env("ANTHROPIC_API_KEY"),
      lkr: TEST_LKR_LINE,
      cost: Object.fromEntries((latest?.models ?? []).map((m) => {
        const c = spent.get(m);
        return [m, c && c.n ? c.lkr / c.n : null];
      })),
    };
  },
});

// ---- His lines and taps ----

export const testAdd = mutation({
  args: { token, text: v.optional(v.string()), t: v.optional(v.string()), mean: v.optional(v.string()), before: v.optional(v.string()) },
  handler: async (ctx, args): Promise<{ added: number; dup: number; bad: string[]; full: boolean }> => {
    await actor(ctx, args.token, ["owner"]);
    const one = args.text === undefined;
    const parsed = one
      ? (() => {
          const t = (args.t ?? "").replace(/\s+/g, " ").trim().slice(0, OWL_TEXT_MAX);
          const mean = (args.mean ?? "").replace(/\s+/g, " ").trim().slice(0, TEST_MEAN_MAX);
          return t && mean ? { ok: [{ t, mean }], bad: [] } : { ok: [], bad: t ? [t.slice(0, 80)] : [] };
        })()
      : parseTestLines(args.text ?? "");
    const have = await ctx.db.query("owlTests").collect();
    const seen = new Set(have.map((h) => h.t.toLowerCase()));
    const now = Date.now();
    let added = 0;
    let dup = 0;
    let full = false;
    for (const l of parsed.ok) {
      if (seen.has(l.t.toLowerCase())) {
        dup++;
        continue;
      }
      if (have.length + added >= TEST_MAX) {
        full = true;
        break;
      }
      const before = one ? (args.before ?? "").trim().slice(0, OWL_SAY_MAX) : "";
      await ctx.db.insert("owlTests", { t: l.t, mean: l.mean, ...(before ? { before } : {}), at: now - added });
      seen.add(l.t.toLowerCase());
      added++;
    }
    return { added, dup, bad: parsed.bad, full };
  },
});

export const testRemove = mutation({
  args: { token, id: v.id("owlTests") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    let runs = await runsNow(ctx);
    for (const r of await ctx.db
      .query("owlTestRes")
      .withIndex("by_line", (q) => q.eq("line", args.id))
      .collect()) {
      runs = runs.map((x) => (x.id === r.run ? { ...x, sc: moveScore(x.sc, r.model, verdictOf(r), null) } : x));
      await ctx.db.delete(r._id);
    }
    await putRuns(ctx, runs);
    if (await ctx.db.get(args.id)) await ctx.db.delete(args.id);
  },
});

export const testTap = mutation({
  args: { token, id: v.id("owlTestRes"), ok: v.union(v.boolean(), v.null()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const r = await ctx.db.get(args.id);
    if (!r) return;
    const from = verdictOf(r);
    const ok = args.ok ?? undefined;
    await ctx.db.patch(r._id, { ok });
    const to = verdictOf({ ...r, ok });
    if (from !== to) await putRuns(ctx, (await runsNow(ctx)).map((x) => (x.id === r.run ? { ...x, sc: moveScore(x.sc, r.model, from, to) } : x)));
  },
});

// ---- A run ----

export const testRun = mutation({
  args: { token, only: v.optional(v.literal("new")) },
  handler: async (ctx, args): Promise<{ run: string; n: number }> => {
    await actor(ctx, args.token, ["owner"]);
    if (!env("ANTHROPIC_API_KEY")) throw new Error("ANTHROPIC_API_KEY is missing in Convex: the test can't run.");
    const now = Date.now();
    const cfg = await owlCfg(ctx);
    const models = testModels(brainNow());
    const v = versionOf(cfg.style);
    const runs = await runsNow(ctx);
    const latest = runs[0];
    if (latest && running(latest, now)) throw new Error(`A test is running (${latest.done} of ${latest.n}).`);
    const lines = await linesOf(ctx);
    if (!lines.length) throw new Error("Add some lines first.");
    if (args.only === "new") {
      if (!latest || latest.v !== v || latest.models.join() !== models.join()) throw new Error("The owl changed since the last run: run the whole test.");
      const have = new Set(
        (
          await ctx.db
            .query("owlTestRes")
            .withIndex("by_run", (q) => q.eq("run", latest.id))
            .collect()
        ).map((r) => r.line as string),
      );
      const ids = lines.filter((l) => !have.has(l._id)).map((l) => l._id);
      if (!ids.length) throw new Error("Every line already has its answers.");
      await putRuns(ctx, [{ ...latest, n: latest.done + ids.length, end: undefined, err: undefined, last: now }, ...runs.slice(1)]);
      await ctx.scheduler.runAfter(0, internal.owlTest.testBatch, { run: latest.id, ids });
      return { run: latest.id, n: ids.length };
    }
    const id = `r${now.toString(36)}`;
    const run: TestRun = { id, at: now, v, models, n: lines.length, done: 0, sc: Object.fromEntries(models.map((m) => [m, emptyScore()])) };
    // Runs that drop off the list take their answers with them.
    for (const old of runs.slice(TEST_RUNS_KEPT - 1))
      for (const r of await ctx.db
        .query("owlTestRes")
        .withIndex("by_run", (q) => q.eq("run", old.id))
        .collect())
        await ctx.db.delete(r._id);
    await putRuns(ctx, [run, ...runs].slice(0, TEST_RUNS_KEPT));
    await ctx.scheduler.runAfter(0, internal.owlTest.testBatch, { run: id, ids: lines.map((l) => l._id) });
    return { run: id, n: lines.length };
  },
});

export const testStop = mutation({
  args: { token },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const runs = await runsNow(ctx);
    if (runs[0] && !runs[0].end) await putRuns(ctx, [{ ...runs[0], end: Date.now(), err: "Stopped." }, ...runs.slice(1)]);
  },
});

type Job = { style: string; models: string[]; lines: { id: Id<"owlTests">; t: string; mean: string; before?: string }[] };

export const testJob = internalQuery({
  args: { run: v.string(), ids: v.array(v.id("owlTests")) },
  handler: async (ctx, args): Promise<Job | null> => {
    const run = (await runsNow(ctx)).find((r) => r.id === args.run);
    if (!run || run.end) return null;
    const cfg = await owlCfg(ctx);
    const lines: Job["lines"] = [];
    for (const id of args.ids) {
      const l = await ctx.db.get(id);
      if (l) lines.push({ id: l._id, t: l.t, mean: l.mean, ...(l.before ? { before: l.before } : {}) });
    }
    return { style: cfg.style, models: run.models, lines };
  },
});

type Content = { type: string; id?: string; name?: string; input?: unknown; text?: string };
type Answer = { model: string; heard: string; kind: string; say: string; mood?: string; go?: string; mm?: string; ms: number; lkr?: number; err?: string };
/** What the owner reads when Aristoo forgot everything (his word). */
const FORGOT = "(forgot everything, as he asked)";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One request to the AI; a busy or overloaded answer (429, 5xx) is asked again twice, after Anthropic's own wait. */
async function post(key: string, body: Record<string, unknown>): Promise<{ content: Content[]; stop: string; usage?: Usage } | { err: string }> {
  for (let i = 0; ; i++) {
    let res: Response;
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify(body),
      });
    } catch {
      if (i < 2) {
        await wait(3000);
        continue;
      }
      return { err: "The AI couldn't be reached." };
    }
    const text = await res.text();
    if ((res.status === 429 || res.status >= 500) && i < 2) {
      const after = Number(res.headers?.get?.("retry-after"));
      await wait(Number.isFinite(after) && after > 0 ? Math.min(after, 30) * 1000 : 5000 * (i + 1));
      continue;
    }
    if (!res.ok) return { err: `The AI said ${res.status}: ${text.slice(0, 200)}` };
    try {
      const j = JSON.parse(text) as { content?: Content[]; stop_reason?: string; usage?: Usage };
      return { content: j.content ?? [], stop: j.stop_reason ?? "", ...(j.usage ? { usage: j.usage } : {}) };
    } catch {
      return { err: "The AI's answer wasn't readable." };
    }
  }
}

/** One test line through the owl on one brain, exactly as a student's reply is made (a made-up student). */
async function hearOne(key: string, model: string, system: string, l: Job["lines"][number], now: number): Promise<Answer> {
  const chat = [...(l.before ? [{ by: "owl" as const, ta: l.before }] : []), { by: "me" as const, ta: l.t }];
  const messages: ChatTurn[] = turnsOf(chat, testState(now), null, now);
  const t0 = Date.now();
  let cost: number | null = 0;
  const spentNow = () => (cost === null ? {} : { lkr: Math.round(cost * 1000) / 1000 });
  const fail = (err: string): Answer => ({ model, heard: "", kind: "", say: "", ms: Date.now() - t0, ...spentNow(), err });
  for (let round = 0; round < 3; round++) {
    const res = await post(key, owlBody(model, system, messages));
    if ("err" in res) return fail(res.err);
    const c = lkrOf(model, res.usage);
    cost = cost === null || c === null ? null : cost + c;
    if (res.stop === "refusal") return fail("Refused (the AI's safety check).");
    const r = res.content.find((c) => c.type === "tool_use" && c.name === "reply");
    if (r) {
      const rep = readReply(r.input);
      if (!rep) return fail("Its reply was empty.");
      // The button a student would see (the server's rule: study buttons only when he opened the door).
      const go = allowGo(rep.kind, rep.go);
      return {
        model,
        heard: rep.heard,
        kind: rep.kind,
        say: rep.say,
        mood: rep.mood,
        ...(go.length ? { go: go.map((g) => (g.n > 0 ? `Stage ${g.no} · Level ${g.n}` : `Stage ${g.no}`)).join(", ") } : {}),
        ...(rep.mem ? { mm: rep.mem.ask ? `${rep.mem.t} · asks in ${rep.mem.days} day${rep.mem.days === 1 ? "" : "s"}: ${rep.mem.ask}` : rep.mem.t } : rep.forget ? { mm: FORGOT } : {}),
        ms: Date.now() - t0,
        ...spentNow(),
      };
    }
    const lk = res.content.find((c) => c.type === "tool_use" && c.name === "look");
    if (lk && round < 2) {
      messages.push({ role: "assistant", content: res.content as Record<string, unknown>[] });
      messages.push({ role: "user", content: [{ type: "tool_result", tool_use_id: lk.id, content: TEST_LOOK }] });
      continue;
    }
    const words = readReply(null, res.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join(" "));
    return words ? { model, heard: "", kind: "", say: words.say, ms: Date.now() - t0, ...spentNow(), err: "It answered without its reply tool (nothing heard)." } : fail("No answer.");
  }
  return fail("No answer.");
}

/** The judge's verdict for each brain's answer (null = none: the judge failed). */
async function judgeOne(key: string, l: Job["lines"][number], answers: Answer[]) {
  if (answers.every((a) => !a.heard.trim())) return answers.map(() => null);
  const res = await post(
    key,
    judgeBody(
      l.t,
      l.mean,
      l.before,
      answers.map((a) => a.heard),
    ),
  );
  if ("err" in res) return answers.map(() => null);
  return readJudge(res.content.find((c) => c.type === "tool_use" && c.name === "verdict")?.input, answers.length);
}

/** Each item through `f`, `n` at a time. */
async function inTurns<T>(items: T[], n: number, f: (x: T) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) await f(items[next++]);
    }),
  );
}

export const testBatch = internalAction({
  args: { run: v.string(), ids: v.array(v.id("owlTests")) },
  handler: async (ctx, args): Promise<void> => {
    const here = args.ids.slice(0, TEST_BATCH);
    const rest = args.ids.slice(TEST_BATCH);
    const job: Job | null = await ctx.runQuery(internal.owlTest.testJob, { run: args.run, ids: here });
    if (!job) return;
    const key = env("ANTHROPIC_API_KEY");
    if (!key) {
      await ctx.runMutation(internal.owlTest.testEnd, { run: args.run, err: "ANTHROPIC_API_KEY is missing in Convex." });
      return;
    }
    const system = owlSystem(job.style);
    const now = Date.now();
    await inTurns(job.lines, TEST_AT_ONCE, async (l) => {
      const answers = await Promise.all(job.models.map((m) => hearOne(key, m, system, l, now)));
      const said = await judgeOne(key, l, answers);
      await ctx.runMutation(internal.owlTest.testSaved, {
        run: args.run,
        line: l.id,
        rows: answers.map((a, i) => {
          const j = a.err ? null : said[i];
          return { ...a, ...(j ? { judge: j.same ? ("y" as const) : ("n" as const), why: j.why } : {}) };
        }),
      });
    });
    if (rest.length) await ctx.scheduler.runAfter(0, internal.owlTest.testBatch, { run: args.run, ids: rest });
    else await ctx.runMutation(internal.owlTest.testEnd, { run: args.run });
  },
});

const rowV = v.object({
  model: v.string(),
  heard: v.string(),
  kind: v.string(),
  say: v.string(),
  mood: v.optional(v.string()),
  go: v.optional(v.string()),
  mm: v.optional(v.string()),
  ms: v.number(),
  lkr: v.optional(v.number()),
  err: v.optional(v.string()),
  judge: v.optional(v.union(v.literal("y"), v.literal("n"))),
  why: v.optional(v.string()),
});

/** One line's answers into the run (an answer given again replaces the old one); the run's score and count follow. */
export const testSaved = internalMutation({
  args: { run: v.string(), line: v.id("owlTests"), rows: v.array(rowV) },
  handler: async (ctx, args) => {
    const runs = await runsNow(ctx);
    const run = runs.find((r) => r.id === args.run);
    if (!run || !(await ctx.db.get(args.line))) return;
    const now = Date.now();
    let sc = run.sc;
    const had: Doc<"owlTestRes">[] = await ctx.db
      .query("owlTestRes")
      .withIndex("by_run", (q) => q.eq("run", args.run).eq("line", args.line))
      .collect();
    for (const r of args.rows) {
      for (const old of had.filter((x) => x.model === r.model)) {
        sc = moveScore(sc, old.model, verdictOf(old), null);
        await ctx.db.delete(old._id);
      }
      await ctx.db.insert("owlTestRes", { run: args.run, line: args.line, ...r, at: now });
      sc = moveScore(sc, r.model, null, verdictOf(r));
    }
    await putRuns(
      ctx,
      runs.map((x) => (x.id === args.run ? { ...x, sc, done: Math.min(x.n, x.done + (had.length ? 0 : 1)), last: now } : x)),
    );
  },
});

export const testEnd = internalMutation({
  args: { run: v.string(), err: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const runs = await runsNow(ctx);
    if (!runs.some((r) => r.id === args.run)) return;
    await putRuns(
      ctx,
      runs.map((x) => (x.id === args.run && !x.end ? { ...x, end: Date.now(), ...(args.err ? { err: args.err } : {}) } : x)),
    );
  },
});
