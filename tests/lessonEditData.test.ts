// A lesson's Edit, its rules (src/lessonEditData.ts; the server's side: tests/lessons.test.ts "his edit in the app").
import { describe, expect, test } from "vitest";
import type { Script } from "../convex/lib/lessonCore";
import { editScript, movesOnEdit, movingWords } from "../convex/lib/lessons";
import { feelingSpot, lineProblem, roleWords, rolesOf, tagsIn, withFeeling } from "../src/lessonEditData";

const script = (): Script => ({
  v: 1,
  unit: "G8-U01",
  sk: "kx1",
  skill: "G8-U01-S2",
  tool: "pattern",
  lines: [
    { id: "l01", ta: "[curious] Look: {4, 10, 16|four comma, ten comma, sixteen}. [intrigued] What next?" },
    { id: "l02", ta: "The next one?" },
    { id: "r02", ta: "[happy] Yes!" },
    { id: "m02", ta: "Add, don't take away." },
    { id: "w02", ta: "Not quite." },
    { id: "s02", ta: "It is {22.|twenty two.}" },
    { id: "l03", ta: "Up or down?" },
    { id: "r03", ta: "Up!" },
  ],
  steps: [
    { say: "l01", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16"] }] }, at: [{ w: 1, tool: { hi: ["t1"] } }, { w: 3, tool: { hi: ["t2"] } }, { w: 5, tool: { hi: ["t3"] } }] },
    { say: "l02", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16", "?a"] }] }, ask: { k: "fill", want: { a: "22" } }, right: "r02", miss: [{ is: { a: "10" }, say: "m02" }], wrong: "w02", show: "s02" },
    { say: "l03", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16", "22"] }] }, ask: { k: "pick", opts: ["up", "down"], ok: 0 }, right: "r03", miss: [{ is: 1, say: "w02" }], wrong: "w02" },
  ],
});

describe("a lesson's Edit: when each line plays", () => {
  test("every place a line is said, in words he reads", () => {
    const r = rolesOf(script());
    expect(r.get("l01")).toEqual([{ step: 1, kind: "say" }]);
    expect(r.get("m02")).toEqual([{ step: 2, kind: "miss", what: "10" }]);
    expect(r.get("w02")).toEqual([
      { step: 2, kind: "wrong" },
      { step: 3, kind: "miss", what: "down" },
      { step: 3, kind: "wrong" },
    ]);
    expect(roleWords(r.get("l01")![0])).toBe("the first line");
    expect(roleWords(r.get("l02")![0])).toBe("the step's line");
    expect(roleWords(r.get("m02")![0])).toBe("✗ when he answers 10");
    expect(roleWords(r.get("s02")![0])).toBe("◉ the answer shown");
    expect(roleWords(r.get("r03")![0])).toBe("✓ when he is right");
  });
  test("the words the screen moves on", () => {
    expect(movingWords(script()).get("l01")).toEqual(["four", "ten", "sixteen"]);
    expect(movingWords(script()).get("l02")).toBeUndefined();
  });
});

describe("a lesson's Edit: feelings", () => {
  const line = "[curious] Look: {4, 10, 16|four comma, ten comma, sixteen}. [intrigued] What next?";
  test("found with where each starts", () => {
    expect(tagsIn(line)).toEqual([
      { name: "curious", at: 0 },
      { name: "intrigued", at: line.indexOf("[intrigued]") },
    ]);
  });
  test("changed, taken out, added where the cursor is (before its word, never inside a group)", () => {
    expect(withFeeling(line, "excited", 0)).toBe(line.replace("[curious]", "[excited]"));
    expect(withFeeling(line, null, line.indexOf("[intrigued]"))).toBe("[curious] Look: {4, 10, 16|four comma, ten comma, sixteen}. What next?");
    expect(withFeeling("Up or down?", "warm", null, 0)).toBe("[warm] Up or down?");
    // The cursor in the middle of "down": the feeling goes before the word.
    expect(withFeeling("Up or down?", "surprised", null, 8)).toBe("Up or [surprised] down?");
    // The cursor inside a {shown|spoken} group: before the group.
    const inGroup = line.indexOf("ten comma");
    expect(feelingSpot(line, inGroup)).toBe(line.indexOf("{4"));
    expect(withFeeling("It is {22.|twenty two.}", "proud", null, 12)).toBe("It is [proud] {22.|twenty two.}");
    // Name null with no feeling there changes nothing.
    expect(withFeeling("Up!", null, null, 0)).toBe("Up!");
  });
});

describe("a lesson's Edit: a changed line, checked as he types", () => {
  test("fine: words added before the moving words, a feeling changed", () => {
    const s = script();
    expect(lineProblem(s, "l01", "[excited] Now look: {4, 10, 16|four comma, ten comma, sixteen}. What next?")).toBe("");
    const r = editScript(s, [{ id: "l01", ta: "[excited] Now look: {4, 10, 16|four comma, ten comma, sixteen}. What next?" }]);
    expect("error" in r ? r.error : r.script.steps[0].at?.map((a) => a.w)).toEqual([2, 4, 6]);
  });
  test("refused, in his words: a moving word gone, broken markup, only a feeling, empty, too long", () => {
    const s = script();
    expect(lineProblem(s, "l01", "[curious] Look: {4, 16|four comma, sixteen}.")).toBe("The screen moves on the word «ten»: keep it, or ask Claude to move it.");
    expect(lineProblem(s, "l02", "The {next one?")).toMatch(/^A "\{" needs its "\|" and "\}"/);
    expect(lineProblem(s, "r02", "[happy]")).toBe("It says nothing: only feelings.");
    expect(lineProblem(s, "r02", "   ")).toBe("Write something: a line can't be empty.");
    expect(lineProblem(s, "r02", "a".repeat(401))).toBe("400 letters at most (now 401).");
  });
  test("a word changed in place keeps its move; the same word twice keeps its own occurrence", () => {
    expect(movesOnEdit("Look: one two three.", "Look: one TWO three.", [{ w: 2, tool: { hi: ["t2"] } }])).toEqual({ at: [{ w: 2, tool: { hi: ["t2"] } }] });
    expect(movesOnEdit("this and this again", "now this and this again", [{ w: 0, tool: {} }, { w: 2, tool: {} }])).toEqual({ at: [{ w: 1, tool: {} }, { w: 3, tool: {} }] });
  });
});
