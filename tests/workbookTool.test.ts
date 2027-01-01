// The chat's side of a whole unit (scripts/workbook.ts, 24 Nov 2026): the engine's book.html and answer-key.json read
// with the phone's own reader, laid out as a unit of the app, and judged by the app's own function before anything is
// sent. Offline (no link here): `known` and `ship` talk to the app and are the link tests' business. The book is the
// U01 skeleton with a style added; the answers are fake (the repo is public).
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { outOf } from "../convex/lib/book";
import { MIX_EN, type SkillFile } from "../convex/lib/skills";
import { check, read, sameSkills, written } from "../scripts/skills";
import { checkUnit, coverArt, lay, readBuild } from "../scripts/workbook";
import { readWorkbookHtml } from "../src/workbookFile";
import U01 from "./fixtures/workbook-g8-u01.html?raw";
import { madeUpPlan, own } from "./stagesPlan";

const BOOK = readWorkbookHtml(U01, "G8_U01_Workbook_source_v3.zip")[0];
const box = (v: string) => ({ k: "box", b: [{ v: [v] }] });

function keyFile(): string {
  const questions = [];
  for (let q = 1; q <= 52; q++) questions.push({ q, part: "I", marks: 2, a: `**${q * 7}**`, t: box(String(q * 7)) });
  for (let q = 53; q <= 73; q++) {
    const m = outOf(BOOK.data, q)!;
    questions.push({ q, part: "II", marks: m, a: [{ p: "i", a: `**${q + 100}**`, m, t: box(String(q + 100)) }] });
  }
  return JSON.stringify({ kind: "aristora-answer-key", version: 2, grade: 8, units: [{ no: 1, code: "U01", en: "Number patterns", ta: "எண்கோலங்கள்", questions }] });
}

describe("scripts/workbook.ts: lay and check, offline", () => {
  let dir: string;
  let build: string;
  let said: string[];
  beforeEach(() => {
    const tmp = mkdtempSync(join(tmpdir(), "whole-"));
    dir = join(tmp, "units");
    build = join(tmp, "build");
    mkdirSync(dir, { recursive: true });
    mkdirSync(build, { recursive: true });
    writeFileSync(join(build, "book.html"), `<style>.qn { font-weight: 700; }</style>\n${U01}`);
    writeFileSync(join(build, "answer-key.json"), keyFile());
    writeFileSync(join(dir, "books.json"), JSON.stringify({ ok: true, units: [{ unitId: "unit-g8-u01", key: "G8-U01", grade: 8, term: 1, code: "U01", en: "Number patterns", ta: "எண்கோலங்கள்", master: null }] }));
    writeFileSync(join(dir, "known.json"), JSON.stringify({ ok: true, units: [] }));
    said = [];
    vi.spyOn(console, "log").mockImplementation((...x: unknown[]) => void said.push(x.join(" ")));
  });
  afterEach(() => vi.restoreAllMocks());

  test("the book is read as the phone reads it: one unit, the right one, its key and every question", () => {
    const w = readBuild("G8-U01", build);
    expect(w.questions!.size).toBe(73);
    expect(w.key).toHaveLength(73);
    expect(() => readBuild("G8-U02", build)).toThrow("book.html is Grade 8 U01, not G8-U02.");
    expect(() => readBuild("OL-U01", build)).toThrow(/not a school unit's key/);
    writeFileSync(join(build, "book.html"), U01);
    expect(() => readBuild("G8-U01", build)).toThrow(/questions as printed aren't in book.html/);
  });

  test("laid out as a unit of the app, then judged: no skills yet = not ready; tagged = the skill book, a line a level", () => {
    lay(dir, "G8-U01", build);
    const unit = JSON.parse(readFileSync(join(dir, "G8-U01", "unit.json"), "utf8"));
    expect(unit.unit).toMatchObject({ unitId: "unit-g8-u01", key: "G8-U01", grade: 8 });
    expect(unit.questions).toHaveLength(73);
    expect(readFileSync(join(dir, "G8-U01", "sheet.txt"), "utf8")).toMatch(/^G8-U01 · Number patterns/);
    expect(said.join("\n")).toMatch(/G8-U01: 73 questions \(I 52, II 21\)/);

    said.length = 0;
    expect(checkUnit(dir, "G8-U01")).toBeNull();
    expect(said.join("\n")).toMatch(/G8-U01: NOT READY: fix skills.json, check again\./);

    // The skill-tags skill's own file: S1 for Q1–30, S2 for Q31–52, the cards S2 (Q60 beside S1).
    const tags: Record<string, string | string[]> = {};
    for (let q = 1; q <= 73; q++) tags[String(q)] = q <= 30 ? "S1" : q === 60 ? ["S2", "S1"] : "S2";
    writeFileSync(
      join(dir, "G8-U01", "skills.json"),
      JSON.stringify({
        skills: [
          { id: "S1", en: "A made-up first skill", ta: "முதல் திறன்", eg: 1 },
          { id: "S2", en: "A made-up second skill", ta: "இரண்டாம் திறன்", eg: 31 },
        ],
        tags,
      }),
    );
    said.length = 0;
    const got = checkUnit(dir, "G8-U01");
    expect(got).not.toBeNull();
    expect(got!.made.data.skills).toBe(true);
    // Level 1 = S1: Q1–30 (60 marks: three strips of 20); Level 2 = S2, the rest.
    expect(got!.made.data.levels.map((l) => l.name)).toEqual(expect.arrayContaining(["1·1", "1·2", "1·3", "2·1"]));
    const out = said.join("\n");
    expect(out).toMatch(/THE SKILL BOOK \(what the T page will show, and what prints\): 2 levels/);
    expect(out).toMatch(/Level 1 · A made-up first skill · Q1–30 · 30 questions · 60 marks · strips 1·1 \(20\) 1·2 \(20\) 1·3 \(20\)/);
    expect(out).toMatch(/G8-U01: READY to ship/);
    // The skill-tags check said its piece, without telling the chat to push.
    expect(out).not.toMatch(/READY to push/);
    // No drawing in the build (no u01_cover.py): it says so, and the book would print a plain cover.
    expect(out).toMatch(/LOOK AGAIN: No cover drawing/);
    expect(got!.req.cover).toBeUndefined();
  });

  test("the cover drawing (25 Nov 2026): taken from the engine's page only when u01_cover.py made it, and sent with the unit", () => {
    const art = '<div class="dg" style="width:120.00mm;height:150.00mm"><svg xmlns="http://www.w3.org/2000/svg" width="120.00mm" height="150.00mm" viewBox="0 0 120 150"><rect x="1" y="1" width="9" height="9"/></svg><div class="vl" style="left:1mm;top:1mm;width:30mm">படம் <div>உள்ளே</div></div></div>';
    const page = `<style>.qn { font-weight: 700; }</style>\n<div class="cover"><div class="cvu"><div class="cva">${art}</div><div class="cvx"><div class="dg">index</div></div></div></div>\n${U01}`;
    expect(coverArt(page)).toBe(art);
    expect(coverArt(U01)).toBeNull();
    writeFileSync(join(build, "book.html"), page);
    // The engine's stand-in is never sent: without u01_cover.py nothing is taken.
    lay(dir, "G8-U01", build);
    expect(said.join("\n")).toMatch(/NO COVER DRAWING: no u01_cover.py/);
    writeFileSync(join(build, "u01_cover.py"), "# the unit's own drawing (cover_art)\n");
    said.length = 0;
    lay(dir, "G8-U01", build);
    expect(said.join("\n")).toMatch(/The cover drawing: 120 × 150 mm \(cover.html\)/);
    expect(readFileSync(join(dir, "G8-U01", "cover.html"), "utf8")).toBe(art);
    const tags: Record<string, string> = {};
    for (let q = 1; q <= 73; q++) tags[String(q)] = "S1";
    writeFileSync(join(dir, "G8-U01", "skills.json"), JSON.stringify({ skills: [{ id: "S1", en: "A made-up skill", ta: "ஒரு திறன்", eg: 1 }], tags }));
    said.length = 0;
    const got = checkUnit(dir, "G8-U01");
    expect(got!.req.cover).toBe(art);
    expect(got!.made.cover).toBe(art);
    expect(said.join("\n")).not.toMatch(/No cover drawing/);
  });

  /** Teach's stages of the fixture: three skills, one question of ours, one card (Q60) whose two parts belong to two skills. */
  const planned = () => {
    const plan = madeUpPlan([
      [{ d: [1, 2, 3].map((q) => ({ q })), e: Array.from({ length: 27 }, (_, i) => ({ q: i + 4 })) }],
      [{ d: [{ q: 31 }, own(31)], e: Array.from({ length: 21 }, (_, i) => ({ q: i + 32 })) }, { d: [{ q: 53 }, { q: 60, p: ["i"] }] }],
      [{ d: [{ q: 54 }, { q: 60, p: ["ii"] }], e: Array.from({ length: 19 }, (_, i) => ({ q: i + 55 })).filter((x) => x.q !== 60) }],
    ]);
    const key = JSON.parse(keyFile()) as { units: { questions: { q: number; marks: number; a: unknown }[] }[] };
    const q60 = key.units[0].questions.find((x) => x.q === 60)!;
    q60.a = [{ p: "i", a: "**1**", m: 1, t: box("1") }, { p: "ii", a: "**2**", m: q60.marks - 1, t: box("2") }];
    writeFileSync(join(build, "answer-key.json"), JSON.stringify(key));
    return plan;
  };

  test("Teach's stages as plan.json (31 Dec 2026): the unit is judged as their cut, skills.json is not looked at", () => {
    const plan = planned();
    lay(dir, "G8-U01", build);
    writeFileSync(join(dir, "G8-U01", "skills.json"), "not even JSON");
    writeFileSync(join(dir, "G8-U01", "plan.json"), JSON.stringify(plan));
    said.length = 0;
    const got = checkUnit(dir, "G8-U01");
    const out = said.join("\n");
    expect(got, out).not.toBeNull();
    expect(out).toMatch(/G8-U01: from Teach's stages \(plan\.json\); skills\.json is not looked at\./);
    expect(got!.made.items).toHaveLength(74); // 73 and ours
    expect(got!.made.plan!.skills[1].types[0].d[1]).toMatchObject({ n: 32 });
    expect("skills" in got!.req).toBe(false);
    expect(out).toMatch(/THE SKILL BOOK \(what the T page will show, and what prints\): 4 levels/);
    expect(out).toMatch(new RegExp(`Level 4 · ${MIX_EN} · Q74 · 1 question`));
    expect(out).toMatch(/G8-U01: READY to ship/);
    // Mixed is no lesson: never "one question: is it a lesson of its own?".
    expect(out).not.toMatch(/Level 4 has one question/);
    // Something wrong in the stages: the app's own words, before anything is sent.
    plan.skills[2].types[0].t = [];
    writeFileSync(join(dir, "G8-U01", "plan.json"), JSON.stringify(plan));
    said.length = 0;
    expect(checkUnit(dir, "G8-U01")).toBeNull();
    expect(said.join("\n")).toMatch(/WRONG: Teach's plan: Skill 3, type 1: Stage 2 needs 1 to 4 questions of it\./);
  });

  test("a cut unit pulled and read again: its Types, each question's, and Mixed are carried (scripts/skills.ts)", () => {
    const plan = planned();
    lay(dir, "G8-U01", build);
    writeFileSync(join(dir, "G8-U01", "plan.json"), JSON.stringify(plan));
    const { made } = checkUnit(dir, "G8-U01")!;
    const udir = join(dir, "G8-U01");
    const kept: SkillFile = { skills: made.skills.map((s, i) => ({ ...s, k: `k${i + 1}` })), tags: made.tags };
    const file = written("G8-U01", kept);
    expect(file.skills[3]).toEqual({ id: "S4", ta: "கலந்த வினாக்கள்", en: MIX_EN, mix: true, k: "k4" });
    expect([file.tags["1"], file.tags["74"]]).toEqual(["S1.1", { i: "S2.2", ii: "S3.1" }]);
    // The laid-out folder as a pull of the unit now: the book of the cut.
    const unit = JSON.parse(readFileSync(join(udir, "unit.json"), "utf8"));
    writeFileSync(join(udir, "unit.json"), JSON.stringify({ ...unit, data: made.data, answers: made.answers }));
    writeFileSync(join(udir, "skills.json"), JSON.stringify(file));
    const back = read(udir, { ...unit, data: made.data, answers: made.answers });
    expect(back.wrong).toEqual([]);
    expect(back.file).toEqual(kept);
    said.length = 0;
    expect(check(udir), said.join("\n")).toBe(true);
    const out = said.join("\n");
    expect(out).toMatch(/74 questions · 3 skills/);
    expect(out).toMatch(/Mixed 1 q · they need two of this unit's skills or more: 74/);
    expect(out).toMatch(/This unit's skills are Teach's list, and its book is cut from it: change a skill there/);
    expect(out).not.toMatch(/No question carries/);
    // Read back from the app: the same, whatever keys the app gave; another Type is not the same.
    expect(sameSkills(back.file, made)).toBe(true);
    expect(sameSkills(back.file, { ...made, tags: made.tags.map((t) => (t.q === 1 ? { ...t, t: 2 } : t)) })).toBe(false);
    expect(sameSkills(back.file, { ...made, skills: made.skills.map((s) => (s.mix ? { ...s, mix: undefined } : s)) })).toBe(false);
  });
});
