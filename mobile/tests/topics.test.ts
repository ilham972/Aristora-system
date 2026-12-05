// Every Stage wears a picture of its own topic (Learn as Home, 5 Dec 2026): every unit of the syllabus and every O/L
// topic finds its topic, no two Stages of one World share a topic (so, once drawn, no two pictures repeat on a carousel),
// and every key always has a picture to wear.

import { OL_TOPICS, SYLLABUS } from "../../convex/lib/syllabus";
import { ART } from "../src/learn/artFiles";
import { ALIAS, artKey, topicOf } from "../src/learn/topics";

const worlds = () => {
  const m = new Map<string, { en: string; key: string }[]>();
  const add = (id: string, en: string) => {
    if (!m.has(id)) m.set(id, []);
    m.get(id)!.push({ en, key: topicOf({ en }) });
  };
  for (const u of SYLLABUS) add(`Grade ${u.grade} · term ${u.term}`, u.en);
  for (const [part, en] of OL_TOPICS) add(`O/L part ${part}`, en);
  return m;
};

test("every unit and O/L topic finds its topic (none falls to the generic picture)", () => {
  const lost: string[] = [];
  for (const [id, list] of worlds()) for (const x of list) if (x.key === "generic") lost.push(`${id}: ${x.en}`);
  expect(lost).toEqual([]);
});

test("no two Stages of one World share a topic", () => {
  const twice: string[] = [];
  for (const [id, list] of worlds()) {
    const seen = new Map<string, string>();
    for (const x of list) {
      if (seen.has(x.key)) twice.push(`${id}: ${seen.get(x.key)} = ${x.en} (${x.key})`);
      seen.set(x.key, x.en);
    }
  }
  expect(twice).toEqual([]);
});

test("names as the owner may type them, parts, and the Prediction Paper", () => {
  expect(topicOf({ en: "Fractions" })).toBe("fractions");
  expect(topicOf({ en: "  FRACTIONS  " })).toBe("fractions");
  expect(topicOf({ en: "Triangles II" })).toBe("triangles2");
  expect(topicOf({ en: "Triangles 2" })).toBe("triangles2");
  expect(topicOf({ en: "Triangles I" })).toBe("triangles");
  expect(topicOf({ en: "Parallelograms" })).toBe("parallelograms");
  expect(topicOf({ en: "Parallel lines" })).toBe("parallel");
  expect(topicOf({ en: "Circles" })).toBe("circle");
  expect(topicOf({ en: "Something new" })).toBe("generic");
  expect(topicOf({ en: "Anything", pp: true })).toBe("prediction");
});

test("a key wears its own picture, else its alias, its first part's, then the generic one", () => {
  const have = (...k: string[]) => (x: string) => k.includes(x);
  expect(artKey("fractions", have("fractions", "generic"))).toBe("fractions");
  expect(artKey("areapar", have("parallelograms", "generic"))).toBe("parallelograms");
  expect(artKey("fractions2", have("fractions", "generic"))).toBe("fractions");
  expect(artKey("tangents", have("generic"))).toBe("generic");
  for (const [k, a] of Object.entries(ALIAS)) expect(artKey(k, have(a))).toBe(a);
});

test("every drawn picture belongs to a topic (a typo in a drawing's name would never show)", () => {
  const keys = new Set<string>(["generic", "prediction"]);
  for (const list of worlds().values()) for (const x of list) keys.add(x.key);
  expect(Object.keys(ART).filter((k) => !keys.has(k))).toEqual([]);
  expect(ART.generic).toBeDefined();
});
