// The sheets' own files (1 Jan 2027: nothing is uploaded, the shop's file is made from what the app holds now): what a file is
// made from, one job a sheet, the ticket that opens one sheet to the PDF server, the shop's one file, what failed. The rules:
// convex/lib/sheetMade.ts; the PDF server's stand-in: tests/pdfServer.ts (the real one runs in tests/e2e/sheets.e2e.ts).
import { convexTest, type TestConvex } from "convex-test";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { pagesIn, printFile } from "../convex/lib/printFile";
import { JOB_MS } from "../convex/lib/sheetMade";
import { sheetPill } from "../convex/lib/sheets";
import { TICKET_MS, ticketHash } from "../convex/lib/sheetTicket";
import schema from "../convex/schema";
import { inTurnStores } from "./actionStore";
import { PER_SKILL, putHallUnit } from "./hallUnit";
import { addPerson, asOwner, asPhone } from "./helpers";
import { pageOf, pdfServer, sheetPdf } from "./pdfServer";

const fresh = () => {
  const t: TestConvex<typeof schema> = convexTest(schema, inTurnStores(import.meta.glob("../convex/**/*.ts"), () => t));
  return t;
};
type Ref = { k: "T" | "P" | "M"; s: number };
const refs = (...names: string[]): Ref[] => names.map((x) => (x === "M" ? { k: "M", s: 0 } : { k: x[0] as "T", s: Number(x.slice(1)) }));
const MIN = 60_000;

describe("one file for the shop (pdf-lib)", () => {
  const pagesOf = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPages().map((p) => pageOf(p.getSize()));

  test("every copy whole, all copies of a sheet together, in the list's order; after an odd number of pages an empty back", async () => {
    const out = await printFile([{ bytes: await sheetPdf("T", 1, 4), n: 2 }, { bytes: await sheetPdf("P", 3, 3), n: 2 }, { bytes: await sheetPdf("M", 0, 1), n: 1 }], "ARISTORA_Sheets");
    expect(out.pages).toBe(18);
    expect(await pagesOf(out.bytes)).toEqual(["T1·1", "T1·2", "T1·3", "T1·4", "T1·1", "T1·2", "T1·3", "T1·4", "P3·1", "P3·2", "P3·3", "", "P3·1", "P3·2", "P3·3", "", "M·1", ""]);
  });

  test("the copies share their drawing: thirty weigh about as much as one", async () => {
    const bytes = await sheetPdf("T", 1, 4, 20_000);
    const [one, thirty] = [await printFile([{ bytes, n: 1 }], "x"), await printFile([{ bytes, n: 30 }], "x")];
    expect(one.bytes.length).toBeGreaterThan(40_000);
    expect(thirty.pages).toBe(120);
    expect(thirty.bytes.length).toBeLessThan(1.3 * one.bytes.length);
  });

  test("what came from the PDF server is looked at: its pages, or what is wrong with it", async () => {
    expect(await pagesIn(await sheetPdf("P", 2, 6))).toBe(6);
    expect(await pagesIn(new TextEncoder().encode("<html>502</html>"))).toBe("what came is not a PDF");
    const letter = await PDFDocument.create();
    letter.addPage([612, 792]);
    expect(await pagesIn(await letter.save())).toBe("a page of it is not A4");
  });
});

describe("the sheets' files on the server", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let u05: Id<"units">;

  const items = (n: number, ...names: string[]) => refs(...names).map((r) => ({ u: u05, ...r, n }));
  const warm = (names: string[], again?: boolean) => t.mutation(api.sheetMade.warm, { sheets: refs(...names).map((r) => ({ u: u05, ...r })), again });
  const until = async <T>(look: () => Promise<T | undefined | false>, what: string): Promise<T> => {
    for (let i = 0; i < 1600; i++) {
      const x = await look();
      if (x) return x;
      await new Promise((ok) => setTimeout(ok, 5));
    }
    throw new Error(`waited for ${what}`);
  };
  /** A print's file once it is there, or the words why not. */
  const end = (id: Id<"sheetPrints">) => until(async () => { const f = await t.query(api.sheets.printFile, { id }); return f && f.state !== "making" && f; }, "the shop's file");
  const print = async (list: ReturnType<typeof items>) => {
    const id = await t.mutation(api.sheets.makePrint, { items: list });
    return { id, ...(await end(id)) };
  };
  /** How each sheet of the unit stands: "T1 ok 4", "P1 none ~2" (~ = about). */
  const files = async () => {
    const { files: all } = await t.query(api.sheets.print, {});
    return ["T:1", "P:1", "T:2", "P:2", "M:0"].map((x) => ({ x, f: all[`${u05}:${x}`] })).map(({ x, f }) => `${sheetPill({ k: x[0], s: Number(x[2]) })} ${f.st} ${f.about ? "~" : ""}${f.pages}`);
  };
  const stored = () => raw.run(async (ctx) => (await ctx.db.system.query("_storage").collect()).length);
  const rows = () => raw.run(async (ctx) => await ctx.db.query("sheetMade").collect());
  const row = async (name: string) => (await rows()).find((r) => sheetPill(r) === name)!;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.parse("2027-01-15T12:30:00Z"));
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    u05 = await putHallUnit(raw, "G7-U05", [2, 1]);
    await raw.run((ctx) => ctx.db.insert("students", { name: "Kumar", archived: false, present: false, grade: 7, term: 1, stage: "master", idleMs: 0, sheet: true }));
    vi.setSystemTime(Date.now() + MIN);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("a print makes each of its sheets once, then one file with every copy; its papers, rupees and bill are those of the real pages", async () => {
    const { asked } = pdfServer(raw, { pages: (name) => ({ T1: 6, P2: 3 })[name] ?? (name === "M" ? 6 : name[0] === "T" ? 4 : 2) });
    expect(await files()).toEqual(["T1 none ~4", "P1 none ~2", "T2 none ~4", "P2 none ~2", "Mixed none ~2"]);
    const f = await print([...items(2, "T1", "P2"), ...items(1, "M")]);
    expect(f).toMatchObject({ state: "ready", err: null, pages: 2 * 6 + 2 * 4 + 6, papers: 13, rs: 91 });
    expect(asked.map((x) => x.name).sort()).toEqual(["M", "P2", "T1"]);
    const got = await raw.run(async (ctx) => {
      const p = (await ctx.db.get(f.id))!;
      return [...new Uint8Array(await (await ctx.storage.get(p.file!))!.arrayBuffer())];
    });
    const pages = (await PDFDocument.load(new Uint8Array(got))).getPages().map((p) => pageOf(p.getSize()));
    const t1 = [1, 2, 3, 4, 5, 6].map((i) => `T1·${i}`);
    expect(pages).toEqual([...t1, ...t1, "P2·1", "P2·2", "P2·3", "", "P2·1", "P2·2", "P2·3", "", "M·1", "M·2", "M·3", "M·4", "M·5", "M·6"]);
    // The page knows the real pages from now on, for the next list and for "Printed already".
    expect(await files()).toEqual(["T1 ok 6", "P1 none ~2", "T2 none ~4", "P2 ok 3", "Mixed ok 6"]);
    await t.mutation(api.sheets.printed, { id: f.id });
    await t.mutation(api.sheets.printed, { items: items(1, "T1") });
    expect(await raw.run(async (ctx) => (await ctx.db.query("cash").collect()).map((c) => [c.a, c.papers]))).toEqual([[91, 13], [21, 3]]);
  }, 60_000);

  test("a file is kept while nothing on it changes: a word on a theory sheet makes that one anew, a question put right every practice sheet, the unit's name or another look of the sheets all of them; the old files go", async () => {
    let look = "ONE";
    const { asked } = pdfServer(raw, { look: () => look });
    const all = ["T1", "P1", "T2", "P2", "M"];
    await print(items(2, ...all));
    const files0 = await stored();
    const again = async () => {
      const before = asked.length;
      vi.setSystemTime(Date.now() + MIN);
      await print(items(3, ...all));
      return asked.slice(before).map((x) => x.name).sort().join(" ");
    };
    expect(await again()).toBe("");
    await t.mutation(api.theory.edit, { unitId: u05, s: 2, path: "min", to: 15 });
    expect((await files()).filter((x) => !x.includes(" ok "))).toEqual(["T2 none 4"]); // its last file's pages, no "about"
    expect(await again()).toBe("T2");
    // (As the Claude link's save of one question does: convex/link.ts saveUnit.)
    await raw.run(async (ctx) => {
      const b = (await ctx.db.query("books").withIndex("by_unit_stage", (q) => q.eq("unitId", u05).eq("stage", "master")).first())!;
      await ctx.db.patch(b._id, { updatedAt: Date.now() });
    });
    expect(await again()).toBe("M P1 P2");
    await t.mutation(api.catalog.renameUnit, { unitId: u05, en: "Whole numbers", ta: "முழு எண்கள் (புதிது)" });
    expect(await again()).toBe("M P1 P2 T1 T2");
    expect(await again()).toBe("");
    // The site draws the sheets another way now: a print finds out by itself; so does the page as it opens, with nothing to start.
    look = "TWO";
    expect(await again()).toBe("M P1 P2 T1 T2");
    look = "THREE";
    expect((await files()).every((x) => x.includes(" ok "))).toBe(true);
    expect(await warm([])).toBe(0);
    await until(async () => (await files()).every((x) => x.includes(" none ")), "every file is old");
    // Seven prints, five sheets: nothing else is kept.
    expect(await stored()).toBe(files0 + 6);
    expect((await rows()).length).toBe(5);
  }, 60_000);

  test("one job a sheet, never twice: two phones open the page, a print asks meanwhile and waits for them", async () => {
    let open = () => {};
    const { asked } = pdfServer(raw, { gate: new Promise<void>((ok) => (open = ok)) });
    expect(await warm(["T1", "P1", "T2"])).toBe(3);
    expect(await warm(["T1", "P1", "T2", "P2"])).toBe(1);
    expect(await warm(["T1", "P1", "T2", "P2"])).toBe(0);
    const id = await t.mutation(api.sheets.makePrint, { items: items(1, "T1", "P1", "T2", "P2") });
    await until(async () => asked.length === 4, "all four asked for");
    expect((await files()).map((x) => x.split(" ")[1])).toEqual(["making", "making", "making", "making", "none"]);
    open();
    expect(await end(id)).toMatchObject({ state: "ready", pages: 12 });
    expect(asked.map((x) => x.name).sort()).toEqual(["P1", "P2", "T1", "T2"]);
  }, 60_000);

  test("a server that stopped in the middle: after some minutes another job may have the sheet, and the late one's file is not kept twice", async () => {
    pdfServer(raw);
    // Claimed, then nothing (its action never ran).
    await raw.run((ctx) => ctx.db.insert("sheetMade", { u: u05, k: "T", s: 1, job: { of: "x", at: Date.now() } }));
    const id = (await rows())[0]._id;
    await warm(["T1"]); // the sheet is another one by now: this is another job
    await until(async () => (await row("T1")).made, "T1");
    const of = (await row("T1")).made!.of;
    await raw.run((ctx) => ctx.db.patch(id, { made: undefined, job: { of, at: Date.now() } }));
    expect(await warm(["T1"])).toBe(0);
    vi.setSystemTime(Date.now() + JOB_MS + 1000);
    expect(await warm(["T1"])).toBe(1);
    await until(async () => (await row("T1")).made, "T1 again");
    const n = await stored();
    const late = await raw.run((ctx) => ctx.storage.store(new Blob(["late"])));
    await raw.mutation(internal.sheetMade.done, { id, of, file: late, pages: 4, bytes: 4 });
    expect([await stored(), (await row("T1")).job]).toEqual([n, undefined]);
  }, 60_000);

  test("what fails is said with the sheet's name, tried again only by a tap or by the next print; a file with letters or questions missing is never kept", async () => {
    const bad: Record<string, () => Response> = { P1: () => new Response("{}", { status: 500 }) };
    const { asked } = pdfServer(raw, { say: (name) => bad[name]?.() });
    const first = await print(items(1, "T1", "P1"));
    expect(first).toMatchObject({ state: "failed", url: null, err: "7·05·1 P: the PDF server answered 500." });
    expect(asked.map((x) => x.name).sort()).toEqual(["P1", "P1", "T1"]); // once more by itself, then it says so
    expect((await t.query(api.sheets.print, {})).files[`${u05}:P:1`]).toMatchObject({ st: "failed", err: "the PDF server answered 500" });
    expect(await warm(["T1", "P1"])).toBe(0); // the page opened again: not by itself
    const pdf = async (k: string, s: number, head: Record<string, string>) => new Response((await sheetPdf(k, s, 2)).slice().buffer as ArrayBuffer, { headers: { "Content-Type": "application/pdf", "X-Fonts": "1", "X-Missing": "0", ...head } });
    const [noFonts, holes, one] = [await pdf("P", 1, { "X-Fonts": "0" }), await pdf("P", 1, { "X-Missing": "2" }), await pdf("P", 1, { "X-Missing": "1" })];
    const say = async (r: Response) => {
      bad.P1 = () => r.clone() as unknown as Response;
      expect(await warm(["P1"], true)).toBe(1);
      return (await until(async () => (await row("P1")).job?.err, "the reason"));
    };
    expect(await say(noFonts)).toBe("the book's letters didn't load on the PDF server");
    expect(await say(holes)).toBe("2 of its questions are not in the app as printed");
    expect(await say(one)).toBe("1 of its questions is not in the app as printed");
    expect(await say(new Response("<html>", { headers: { "Content-Type": "application/pdf" } }))).toBe("what came is not a PDF");
    expect((await row("P1")).made).toBeUndefined();
    // The server is back: the next print makes what had failed before it was asked for.
    delete bad.P1;
    vi.setSystemTime(Date.now() + MIN);
    expect(await print(items(1, "T1", "P1"))).toMatchObject({ state: "ready", pages: 6 });
  }, 60_000);

  test("a skill all of whose questions are on the Mixed sheet has no practice sheet: said in words, the rest can go without it", async () => {
    const { asked } = pdfServer(raw);
    await raw.run(async (ctx) => {
      const b = (await ctx.db.query("books").withIndex("by_unit_stage", (q) => q.eq("unitId", u05).eq("stage", "master")).first())!;
      if (b.data.kind === "master") await ctx.db.patch(b._id, { data: { ...b.data, levels: b.data.levels.filter((l) => l.skill !== "G7-U05-S2") } });
    });
    expect((await print(items(1, "T2", "P2"))).err).toBe("7·05·2 P: this skill has no question of its own (they are all on the Mixed sheet): take it off the list with −.");
    expect(asked.map((x) => x.name)).toEqual(["T2"]);
    expect(await print(items(1, "T2"))).toMatchObject({ state: "ready" });
  }, 60_000);

  test("the page's papers: what a phone counted of a theory sheet before its file was made; a unit that has begun says what it lacks", async () => {
    await raw.run(async (ctx) => {
      const h = (await ctx.db.query("theoryUnits").withIndex("by_unit", (q) => q.eq("unitId", u05)).first())!;
      await ctx.db.patch(h._id, { list: h.list.map((l) => (l.s === 2 ? { ...l, sides: 6 } : l)) });
    });
    expect(await files()).toEqual(["T1 none ~4", "P1 none ~2", "T2 none ~6", "P2 none ~2", "Mixed none ~2"]);
    const u06 = await putHallUnit(raw, "G7-U06", [1, 1]);
    await raw.run(async (ctx) => {
      const r = (await ctx.db.query("sheetUnits").withIndex("by_unit", (q) => q.eq("unitId", u06)).first())!;
      await ctx.db.patch(r._id, { v: 0, miss: "Skill 2 has no theory sheet yet" });
    });
    expect((await t.query(api.sheets.print, {})).soon).toEqual({ [u06]: "Skill 2 has no theory sheet yet" });
  }, 60_000);

  // ---------------------------------------------------------------- the ticket

  const TICKET = "0123456789abcdef".repeat(4);
  const OTHER = "fedcba9876543210".repeat(4);
  /** This sheet's job, begun with a ticket of the test's own. */
  const ticketFor = async (name: string, ticket: string) => {
    const [r] = refs(name);
    const id = await raw.run((ctx) => ctx.db.insert("sheetMade", { u: u05, ...r, job: { of: "claimed", at: Date.now() } }));
    return { id, of: (await raw.mutation(internal.sheetMade.start, { id, h: ticketHash(ticket) }))!.of };
  };
  const open = (ticket: string) => raw.query(api.sheetMade.paper, { ticket });

  test("a ticket opens the one sheet it was made for, with nobody signed in: a theory sheet without the interview's answers, a practice sheet's own questions and no key, no student", async () => {
    await ticketFor("T2", TICKET);
    await ticketFor("P1", OTHER);
    const a = (await open(TICKET))!;
    if (!("theory" in a)) throw new Error("a theory sheet");
    expect([a.only, a.theory.unit.code, a.theory.plan.skills.map((s) => s.types.length)]).toEqual([1, "U05", [0, 1]]); // skill 1: its title alone
    expect(a.theory.plan.skills.every((s) => s.card.ask.length === 0 && !s.card.good)).toBe(true);
    const b = (await open(OTHER))!;
    if (!("level" in b)) throw new Error("a practice sheet");
    expect([b.level.only, b.level.qs.map((x) => x.q)]).toEqual([1, Array.from({ length: PER_SKILL }, (_, i) => i + 1)]);
    expect(b.level.u.stats).toEqual([]);
    const said = JSON.stringify([a, b]);
    expect(said).not.toContain("answers");
    expect(said).not.toContain("Kumar");
  }, 60_000);

  test("a ticket that is unknown, over, used up or no ticket at all opens nothing", async () => {
    const { id, of } = await ticketFor("T1", TICKET);
    expect(await open(TICKET)).not.toBeNull();
    for (const x of [OTHER, "", "x", TICKET.toUpperCase(), `${TICKET}0`, ticketHash(TICKET)]) expect(await open(x)).toBeNull();
    vi.setSystemTime(Date.now() + TICKET_MS + 1000);
    expect(await open(TICKET)).toBeNull();
    vi.setSystemTime(Date.now() - 2 * MIN);
    expect(await open(TICKET)).not.toBeNull();
    // Made, or failed: over at once.
    await raw.mutation(internal.sheetMade.done, { id, of, err: "the PDF server took too long" });
    expect(await open(TICKET)).toBeNull();
    // A sheet he takes up again begins with another one.
    await raw.mutation(internal.sheetMade.start, { id, h: ticketHash(TICKET) });
    expect(await open(TICKET)).toBeNull();
  }, 60_000);

  test("he changes a word between the claim and the sheet's turn: the file is stamped with the words it is made from; a unit that can't be printed any more: no ticket at all", async () => {
    const id = await raw.run((ctx) => ctx.db.insert("sheetMade", { u: u05, k: "T", s: 1, job: { of: "claimed", at: Date.now() } }));
    await t.mutation(api.theory.edit, { unitId: u05, s: 1, path: "min", to: 20 });
    const now = (await raw.mutation(internal.sheetMade.start, { id, h: ticketHash(TICKET) }))!.of;
    // Claimed twice meanwhile (the word changed while it waited): the second job finds the first one at it.
    expect(await raw.mutation(internal.sheetMade.start, { id, h: ticketHash(OTHER) })).toBeNull();
    const a = (await open(TICKET))!;
    expect("theory" in a && a.theory.plan.skills[0].min).toBe(20);
    const file = await raw.run((ctx) => ctx.storage.store(new Blob(["x"])));
    await raw.mutation(internal.sheetMade.done, { id, of: now, file, pages: 4, bytes: 1 });
    expect((await files())[0]).toBe("T1 ok 4");
    await raw.run(async (ctx) => {
      await ctx.db.patch(id, { made: undefined, job: { of: "claimed", at: Date.now() } });
      const r = (await ctx.db.query("sheetUnits").collect())[0];
      await ctx.db.patch(r._id, { miss: "Skill 2 has no theory sheet yet" });
    });
    expect(await raw.mutation(internal.sheetMade.start, { id, h: ticketHash(OTHER) })).toBeNull();
    expect([await open(OTHER), (await row("T1")).job]).toEqual([null, undefined]);
  }, 60_000);

  test("no secret is kept: the app has the tickets' hashes alone, and nothing scheduled carries a ticket or anybody's sign-in", async () => {
    let go = () => {};
    const { asked } = pdfServer(raw, { gate: new Promise<void>((ok) => (go = ok)) });
    const id = await t.mutation(api.sheets.makePrint, { items: items(1, "T1", "P1") });
    await until(async () => asked.length === 2, "both asked for");
    const kept = JSON.stringify(await raw.run(async (ctx) => [await ctx.db.query("sheetMade").collect(), await ctx.db.query("sheetPrints").collect(), await ctx.db.system.query("_scheduled_functions").collect()]));
    for (const { ticket } of asked) {
      expect(ticket).toMatch(/^[0-9a-f]{64}$/);
      expect(kept).not.toContain(ticket);
      expect(kept).toContain(ticketHash(ticket));
    }
    expect(kept).not.toMatch(/token/i);
    expect(new Set(asked.map((x) => x.ticket)).size).toBe(2);
    go();
    await end(id);
    for (const { ticket } of asked) expect(await open(ticket)).toBeNull();
  }, 60_000);

  test("who may start the files: whoever has the Print page (Money); not a teacher with Books, not a phone that is signed out", async () => {
    pdfServer(raw);
    const [MONEY, BOOKS] = ["money-teacher-token-made-0123456789abcdefghij", "books-teacher-token-made-0123456789abcdefghij"];
    await addPerson(raw, { name: "Mona", token: MONEY, tabs: [], can: ["money"], pages: ["print"] });
    await addPerson(raw, { name: "Bina", token: BOOKS, tabs: ["correction"], can: ["books"] });
    const sheets = [{ u: u05, k: "T" as const, s: 1 }];
    await expect(raw.mutation(api.sheetMade.warm, { sheets })).rejects.toThrow(/signed out/);
    await expect(asPhone(raw, BOOKS).mutation(api.sheetMade.warm, { sheets })).rejects.toThrow(/Money/);
    expect(await rows()).toEqual([]);
    expect(await asPhone(raw, MONEY).mutation(api.sheetMade.warm, { sheets })).toBe(1);
    // A sheet the unit doesn't have is nobody's job.
    expect(await asPhone(raw, MONEY).mutation(api.sheetMade.warm, { sheets: [{ u: u05, k: "T", s: 3 }] })).toBe(0);
    await until(async () => (await row("T1")).made, "T1");
  }, 60_000);

  test("every night the files of sheets no unit has any more go; the others stay", async () => {
    pdfServer(raw);
    await print(items(1, "T1", "T2", "P2"));
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(0);
    const n = await stored();
    await putHallUnit(raw, "G7-U05", [2], { mix: 0, v: 2 });
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(2);
    expect([(await rows()).map(sheetPill), await stored()]).toEqual([["T1"], n - 2]);
  }, 60_000);
});
