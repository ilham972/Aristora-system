// The families' order page (src/order/main.ts + public/order/index.html) has one flat set of class names. A class the
// script adds to an element at run time gives that element every style of that name: on 29 Nov 2026 a step going back
// took "back" (the ← button's class: a 56 px strip), then "rev" (the Check step's row: 3 squeezed columns). These read
// the page's own files; the run-through "The book in the app" checks each step looks the same coming back.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const main = readFileSync(resolve("src/order/main.ts"), "utf8");
const css = readFileSync(resolve("public/order/index.html"), "utf8");

/** The classes the script adds to an element that is already on the page (a state: on, bad, busy …). */
const states = () => new Set([...main.matchAll(/classList\.(?:add|toggle)\(\s*"([\w-]+)"/g)].map((m) => m[1]));

/** The classes elements are made with: `class: "…"`, the static words of `class: \`…\``, btn("…") / link("…"), className = "…". */
function made(): Set<string> {
  const out = new Set<string>();
  const words = (s: string) => s.split(/\s+/).filter((w) => /^[a-z][\w-]*$/i.test(w)).forEach((w) => out.add(w));
  for (const m of main.matchAll(/class:\s*"([^"]*)"/g)) words(m[1]);
  for (const m of main.matchAll(/class:\s*`([^`]*)`/g)) words(m[1].replace(/\$\{[^}]*\}/g, " "));
  for (const m of main.matchAll(/\b(?:btn|link)\(\s*"([^"]*)"/g)) words(m[1]);
  for (const m of main.matchAll(/className\s*=\s*"([^"]*)"/g)) words(m[1]);
  return out;
}

test("a class added at run time is never another element's own class (a step going back once took the ← button's look, then the Check row's)", () => {
  const own = made();
  // the reader works: these are elements' own classes
  for (const c of ["back", "rev", "fld", "opt", "chip", "go"]) expect(own.has(c), c).toBe(true);
  // (panel: a gift pass's card is made a panel on purpose, the same look as a step)
  const clash = [...states()].filter((c) => own.has(c) && c !== "panel");
  expect(clash).toEqual([]);
});

test("a step's panel takes only the class panel; the slide's direction is an attribute", () => {
  expect([...main.matchAll(/s\.el\.classList\.(?:add|toggle)\(([^)]*)\)/g)].map((m) => m[1])).toEqual(['"panel"']);
  expect(main).toMatch(/s\.el\.dataset\.dir = /);
  expect(css).toMatch(/\.panel\[data-dir="back"\]\s*\{\s*animation-name:\s*inB;/);
  // (the states the script adds today; a new one: grep -n "\.<name>\b" public/order/index.html first, then add it here)
  expect([...states()].sort()).toEqual(["bad", "busy", "bye", "on", "panel", "reveal"]);
});

test("no emoji on the families' page: every icon is drawn (his rule, 29 Nov 2026 evening: \"they look like a scam\")", () => {
  const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
  const icons = readFileSync(resolve("src/order/icons.ts"), "utf8");
  for (const [name, text] of [
    ["src/order/main.ts", main],
    ["public/order/index.html", css],
    ["src/order/icons.ts", icons],
  ] as const) {
    const lines = text.split("\n").flatMap((l, i) => (EMOJI.test(l) ? [`${i + 1}: ${l.trim().slice(0, 80)}`] : []));
    expect(lines, name).toEqual([]);
  }
  // the drawn ones: each icon the script asks for exists
  const asked = new Set([...main.matchAll(/\bicon\("([a-z]+)"/g)].map((m) => m[1]));
  for (const n of asked) expect(icons, n).toMatch(new RegExp(`\\n  ${n}: \\[`));
});
