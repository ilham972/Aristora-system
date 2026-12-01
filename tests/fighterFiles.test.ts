// A unit's Fighter book as print files (2 Dec 2026, his ask: "build the fighter book and directly upload inside the
// app ... so I can download from the skills page ... [the other academy] or Aristora ... that book have the watermark of
// it"): convex/lib/fighterFiles.ts, the Claude link's "fighter" and "brand" saves, and what the T page reads
// (convex/fighterFiles.ts, convex/brands.ts). Made-up PDFs and a made-up academy only (the repo is public).
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { brandProblem, fileName, filePartProblem, hex, FILE_CHUNK, FILE_PART_MAX } from "../convex/lib/fighterFiles";
import { b64Length } from "../convex/lib/gov";
import { seal, sha256, toB64, unseal } from "../convex/lib/seal";

/** Plain padded base64, as the chat sends a part (the link's own toB64 is base64url, for its keys). */
const b64 = (b: Uint8Array) => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};
import schema from "../convex/schema";
import { addPerson, asOwner, asPhone } from "./helpers";

const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
const enc = (s: string) => new TextEncoder().encode(s);
let seq = 0;
const nonce = () => sha256(enc(`fighter nonce ${++seq}`)).subarray(0, 16);
const ID = "TestFighterLink1";
const KEY = new Uint8Array(32).map((_, i) => (i * 7 + 3) & 255);
const BOOKS = "books-teacher-token-fighter-0123456789abcdefgh";
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

/** A made-up PDF of n bytes: "%PDF-" first, then bytes that differ with the seed. */
const pdf = (n: number, seed = 1) => {
  const b = new Uint8Array(n);
  b.set(enc("%PDF-1.7\n"));
  for (let i = 9; i < n; i++) b[i] = (i * seed + 31) & 255;
  return b;
};
const academy = (over: Record<string, unknown> = {}) => ({
  key: "testacad",
  name: "TEST ACADEMY",
  short: "TESTACAD",
  tagline: "LEARN · PRACTISE · CHECK",
  copyright: "© {y} Test Academy. All rights reserved.",
  author: "A. Teacher|Mathematics Teacher",
  logo: PNG,
  logoAr: 0.8,
  wm: PNG,
  wmOpacity: 0.06,
  ...over,
});

describe("the rules of a Fighter book's files", () => {
  test("a part is refused unless it holds together", () => {
    const b = pdf(40);
    const ok = { brand: "aristora", kind: "book" as const, part: 0, parts: 1, n: 40, b64: b64(b), pages: 11, bytes: 40, sha: hex(sha256(b)) };
    expect(filePartProblem(ok)).toBe("");
    expect(filePartProblem({ ...ok, brand: "Test Academy" })).toMatch(/Which academy/);
    expect(filePartProblem({ ...ok, kind: "poster" as never })).toMatch(/Which file/);
    expect(filePartProblem({ ...ok, part: 1 })).toMatch(/not one of/);
    expect(filePartProblem({ ...ok, pages: 0 })).toMatch(/pages/);
    expect(filePartProblem({ ...ok, b64: b64(pdf(39)) })).toMatch(/do not carry/);
    expect(filePartProblem({ ...ok, sha: "abc123" })).toMatch(/sha256/);
    // A part cut at FILE_CHUNK always fits in one part's letters.
    expect(b64Length(FILE_CHUNK)).toBeLessThanOrEqual(FILE_PART_MAX);
  });

  test("an academy is refused unless every field holds together, and ARISTORA is never sent", () => {
    expect(brandProblem(academy())).toBe("");
    expect(brandProblem(academy({ key: "aristora" }))).toMatch(/app's own/);
    expect(brandProblem(academy({ key: "Test Academy" }))).toMatch(/key/);
    expect(brandProblem(academy({ copyright: "© Test Academy" }))).toMatch(/\{y\}/);
    expect(brandProblem(academy({ logo: "data:image/svg+xml;base64,PHN2Zz4=" }))).toMatch(/PNG/);
    expect(brandProblem(academy({ name: "<b>TEST</b>" }))).toMatch(/name/);
    expect(brandProblem(academy({ wmOpacity: 0.5 }))).toMatch(/darkness/);
    expect(brandProblem(academy({ author: undefined }))).toBe("");
  });

  test("its file names say what each file is; only ARISTORA's book is the Fighter book", () => {
    expect(fileName(6, "U01", "book", "aristora")).toBe("G6_U01_Fighter_Book.pdf");
    expect(fileName(6, "U01", "book", "testacad")).toBe("G6_U01_Student_Book.pdf");
    expect(fileName(7, "U02", "testKey", "testacad")).toBe("G7_U02_Unit_Test_Key.pdf");
  });
});

describe("a Fighter book's files through the Claude link", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let u01: Id<"units">;
  let now = 0;

  const tell = async (req: Record<string, unknown>) => {
    const r = await raw.mutation(api.link.tell, { id: ID, box: seal(KEY, nonce(), JSON.stringify({ t: ++now, ...req })) });
    const o = r.box ? unseal(KEY, r.box) : null;
    return o ? (JSON.parse(o.words) as Record<string, any>) : null;
  };
  const ask = async (req: Record<string, unknown>) => {
    const r = await raw.query(api.link.ask, { id: ID, box: seal(KEY, nonce(), JSON.stringify({ t: now, ...req })) });
    const o = r.box ? unseal(KEY, r.box) : null;
    return o ? (JSON.parse(o.words) as Record<string, any>) : null;
  };
  /** One file in as many parts as it takes, then the store action run (as the scheduler would). */
  const send = async (unitId: Id<"units">, b: Uint8Array, kind = "book", brand = "aristora", partSize = FILE_CHUNK, sha = hex(sha256(b))) => {
    const parts = Math.ceil(b.length / partSize);
    let last: Record<string, any> | null = null;
    for (let i = 0; i < parts; i++) {
      const piece = b.subarray(i * partSize, (i + 1) * partSize);
      last = await tell({ op: "fighter", unitId, brand, kind, part: i, parts, n: piece.length, b64: b64(piece), pages: 11, bytes: b.length, sha });
      if (!last?.ok) return last;
    }
    await raw.finishAllScheduledFunctions(vi.runAllTimers);
    return last;
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    u01 = await raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G6-U01")).first())!._id);
    await t.mutation(api.link.open, { id: ID, key: toB64(KEY) });
    now = Date.now();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("a file goes up in parts, is checked whole, and only then counts", async () => {
    const b = pdf(2500, 3);
    const first = await tell({ op: "fighter", unitId: u01, brand: "aristora", kind: "book", part: 0, parts: 3, n: 1000, b64: b64(b.subarray(0, 1000)), pages: 11, bytes: 2500, sha: hex(sha256(b)) });
    expect(first?.ok).toBe(true);
    // Half a file is no file: F stays dark.
    expect(await t.query(api.fighterFiles.has, {})).toEqual([]);
    await tell({ op: "fighter", unitId: u01, brand: "aristora", kind: "book", part: 1, parts: 3, n: 1000, b64: b64(b.subarray(1000, 2000)), pages: 11, bytes: 2500, sha: hex(sha256(b)) });
    const last = await tell({ op: "fighter", unitId: u01, brand: "aristora", kind: "book", part: 2, parts: 3, n: 500, b64: b64(b.subarray(2000)), pages: 11, bytes: 2500, sha: hex(sha256(b)) });
    expect(last?.saved).toMatchObject({ storing: true, here: 3, of: 3 });
    await raw.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await t.query(api.fighterFiles.has, {})).toEqual([{ unitId: u01, brands: ["aristora"] }]);
    const list = await t.query(api.fighterFiles.list, { unitId: u01 });
    expect(list?.files).toEqual([expect.objectContaining({ brand: "aristora", kind: "book", name: "G6_U01_Fighter_Book.pdf", pages: 11, bytes: 2500 })]);
    expect(list?.academies.map((a) => a.key)).toEqual(["aristora"]);
    // The same bytes come back out of storage.
    const at = await t.query(api.fighterFiles.url, { unitId: u01, brand: "aristora", kind: "book" });
    expect(at?.name).toBe("G6_U01_Fighter_Book.pdf");
    const back = await raw.run(async (ctx) => {
      const row = await ctx.db.query("fighterFiles").first();
      const blob = await ctx.storage.get(row!.file);
      return hex(sha256(new Uint8Array(await blob!.arrayBuffer())));
    });
    expect(back).toBe(hex(sha256(b)));
    // The chat reads it back: the same sha, nothing on its way, the parts gone.
    const read = await ask({ op: "fighter", unitId: u01 });
    expect(read?.files).toEqual([expect.objectContaining({ brand: "aristora", kind: "book", sha: hex(sha256(b)) })]);
    expect(read?.coming).toEqual([]);
    expect(await raw.run(async (ctx) => (await ctx.db.query("fighterParts").collect()).length)).toBe(0);
    // The books list says which print files a unit has.
    const books = await ask({ op: "books" });
    expect(books?.units.find((u: any) => u.key === "G6-U01").prints).toEqual(["aristora/book"]);
  });

  test("a file whose bytes changed on the way, or that is no PDF, is refused whole and the old one stays", async () => {
    await send(u01, pdf(900, 2));
    const was = (await ask({ op: "fighter", unitId: u01 }))?.files[0].sha;
    // The sha part 0 promised is not the bytes that came.
    await send(u01, pdf(900, 5), "book", "aristora", FILE_CHUNK, hex(sha256(pdf(900, 6))));
    let read = await ask({ op: "fighter", unitId: u01 });
    expect(read?.files[0].sha).toBe(was);
    expect(read?.coming[0]).toMatchObject({ state: "failed", err: expect.stringMatching(/sha256/) });
    // Not a PDF at all.
    const png = enc("\x89PNG not a book at all, just letters");
    await send(u01, png);
    read = await ask({ op: "fighter", unitId: u01 });
    expect(read?.coming[0]).toMatchObject({ state: "failed", err: expect.stringMatching(/not a PDF/) });
    expect(read?.files[0].sha).toBe(was);
  });

  test("a file sent again replaces the one before; parts out of order are refused", async () => {
    await send(u01, pdf(700, 2));
    await send(u01, pdf(800, 9));
    const files = await raw.run(async (ctx) => await ctx.db.query("fighterFiles").collect());
    expect(files).toHaveLength(1);
    expect(files[0].bytes).toBe(800);
    // Part 1 with no part 0 before it.
    const b = pdf(600, 4);
    const bad = await tell({ op: "fighter", unitId: u01, brand: "aristora", kind: "key", part: 1, parts: 2, n: 300, b64: b64(b.subarray(300)), pages: 3, bytes: 600, sha: hex(sha256(b)) });
    expect(bad?.error).toMatch(/part 0 of that file first/);
  });

  test("another academy: saved once through the link, its files beside ARISTORA's, never mixed", async () => {
    // A file for an academy the app doesn't know is refused.
    expect((await tell({ op: "fighter", unitId: u01, brand: "testacad", kind: "book", part: 0, parts: 1, n: 30, b64: b64(pdf(30)), pages: 11, bytes: 30, sha: hex(sha256(pdf(30))) }))?.error).toMatch(/No academy/);
    expect((await tell({ op: "brand", ...academy({ key: "aristora" }) }))?.error).toMatch(/app's own/);
    expect((await tell({ op: "brand", ...academy() }))?.saved).toMatchObject({ key: "testacad", made: true });
    await send(u01, pdf(900, 2), "book", "aristora");
    await send(u01, pdf(950, 3), "book", "testacad");
    await send(u01, pdf(400, 4), "key", "testacad");
    const list = await t.query(api.fighterFiles.list, { unitId: u01 });
    expect(list?.academies.map((a) => a.key)).toEqual(["aristora", "testacad"]);
    expect(list?.files.map((f) => `${f.brand}/${f.kind}/${f.name}`)).toEqual(["aristora/book/G6_U01_Fighter_Book.pdf", "testacad/book/G6_U01_Student_Book.pdf", "testacad/key/G6_U01_Answer_Key.pdf"]);
    expect((await t.query(api.fighterFiles.has, {}))[0].brands.sort()).toEqual(["aristora", "testacad"]);
    // Its seal and words come whole only when a book is printed for it; ARISTORA's are the print code's.
    expect(await t.query(api.brands.get, { key: "testacad" })).toMatchObject({ name: "TEST ACADEMY", author: "A. Teacher|Mathematics Teacher", wmOpacity: 0.06 });
    expect(await t.query(api.brands.get, { key: "aristora" })).toBeNull();
    expect((await t.query(api.brands.list, {})).map((a) => a.name)).toEqual(["ARISTORA", "TEST ACADEMY"]);
    // Saved again: changed, not doubled.
    await tell({ op: "brand", ...academy({ author: "A. Teacher|Former Mathematics Teacher" }) });
    expect((await t.query(api.brands.list, {})).length).toBe(2);
    expect((await t.query(api.brands.get, { key: "testacad" }))?.author).toBe("A. Teacher|Former Mathematics Teacher");
  });

  test("the owner takes a file off; a books teacher may download but not throw away; others see nothing", async () => {
    await send(u01, pdf(500, 2));
    await addPerson(raw, { name: "Mala", token: BOOKS, tabs: ["correction"], can: ["books"] });
    const mala = asPhone(raw, BOOKS);
    expect(await mala.query(api.fighterFiles.url, { unitId: u01, brand: "aristora", kind: "book" })).not.toBeNull();
    await expect(mala.mutation(api.fighterFiles.drop, { unitId: u01, brand: "aristora", kind: "book" })).rejects.toThrow();
    await addPerson(raw, { name: "Nila", token: "no-books-teacher-token-fighter-0123456789ab", tabs: ["correction"], can: [] });
    await expect(asPhone(raw, "no-books-teacher-token-fighter-0123456789ab").query(api.fighterFiles.list, { unitId: u01 })).rejects.toThrow();
    await t.mutation(api.fighterFiles.drop, { unitId: u01, brand: "aristora", kind: "book" });
    expect(await t.query(api.fighterFiles.has, {})).toEqual([]);
    expect(await t.query(api.fighterFiles.url, { unitId: u01, brand: "aristora", kind: "book" })).toBeNull();
  });

  test("it never reaches the class: the board and the family app carry none of it", async () => {
    await tell({ op: "brand", ...academy() });
    await send(u01, pdf(700, 8), "book", "testacad");
    const board = JSON.stringify(await t.query(api.state.live, {}));
    expect(board).not.toContain("testacad");
    expect(board).not.toContain("TEST ACADEMY");
    expect(board).not.toContain("Student_Book");
  });
});
