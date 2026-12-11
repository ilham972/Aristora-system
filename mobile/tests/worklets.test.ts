// A plain function called inside a worklet crashes the app on the UI thread the first time it runs (12 Dec 2026: the
// home page's awake called `tabIndex` in a useDerivedValue; every tap that moved something closed the app with a white
// screen). Neither the typecheck, the tests nor the bundle see it, so this reads the code: inside every worklet (the
// callbacks of useAnimatedStyle, useDerivedValue, useAnimatedReaction, useAnimatedProps, and every function marked
// "worklet"), a call to a function of our own files must be to a worklet.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const SRC = join(__dirname, "../src");

function filesIn(dir: string): string[] {
  const out: string[] = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...filesIn(p));
    else if (/\.tsx?$/.test(f) && !/\.d\.ts$/.test(f)) out.push(p);
  }
  return out;
}

/** The text from an opening bracket at `at` to its match (strings and comments are not parsed: good enough here). */
function block(code: string, at: number, open: string, close: string): string {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    if (code[i] === open) depth++;
    else if (code[i] === close && --depth === 0) return code.slice(at, i + 1);
  }
  return code.slice(at);
}

/** The worklets of a file: the hooks' callbacks, and every block that starts with "worklet". */
function workletsOf(code: string): string[] {
  const out: string[] = [];
  const hook = /\b(useAnimatedStyle|useDerivedValue|useAnimatedReaction|useAnimatedProps)\s*(<[^>(]*>)?\s*\(/g;
  for (let m = hook.exec(code); m; m = hook.exec(code)) out.push(block(code, m.index + m[0].length - 1, "(", ")"));
  const mark = /["']worklet["'];/g;
  for (let m = mark.exec(code); m; m = mark.exec(code)) {
    // The block the directive opens: back to its `{`.
    let depth = 0;
    let i = m.index;
    for (; i >= 0; i--) {
      if (code[i] === "}") depth++;
      else if (code[i] === "{") {
        if (depth === 0) break;
        depth--;
      }
    }
    if (i >= 0) out.push(block(code, i, "{", "}"));
  }
  return out;
}

/** Names imported from our own files: local name → [file, exported name]. */
function importsOf(file: string, code: string): Map<string, [string, string]> {
  const out = new Map<string, [string, string]>();
  const imp = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"(\.[^"]+)"/g;
  for (let m = imp.exec(code); m; m = imp.exec(code)) {
    const base = resolve(dirname(file), m[2]);
    const target = [`${base}.ts`, `${base}.tsx`, join(base, "index.ts")].find((p) => {
      try {
        return statSync(p).isFile();
      } catch {
        return false;
      }
    });
    if (!target) continue;
    for (const part of m[1].split(",")) {
      const p = part.trim();
      if (!p || p.startsWith("type ")) continue;
      const [name, as] = p.split(/\s+as\s+/);
      out.set((as ?? name).trim(), [target, name.trim()]);
    }
  }
  return out;
}

/** The start of a function's definition in a file (its first lines), or null. */
function definitionOf(code: string, name: string): string | null {
  const re = new RegExp(`(?:export\\s+)?(?:function\\s+${name}\\s*[(<]|const\\s+${name}\\s*(?::[^=]+)?=\\s*(?:\\([^)]*\\)|[A-Za-z_$][\\w$]*)\\s*(?::[^=]+)?=>)`);
  const m = re.exec(code);
  if (!m) return null;
  const brace = code.indexOf("{", m.index + m[0].length - 1);
  const arrowBody = code.slice(m.index + m[0].length, m.index + m[0].length + 3).trim();
  // An arrow with an expression body has no room for the directive: not a worklet.
  if (!arrowBody.startsWith("{") && !/function/.test(m[0])) return code.slice(m.index, m.index + m[0].length + 80);
  return code.slice(m.index, brace + 120);
}

test("inside a worklet, every call to our own code is a worklet too", () => {
  const bad: string[] = [];
  for (const file of filesIn(SRC)) {
    const code = readFileSync(file, "utf8");
    const imports = importsOf(file, code);
    for (const w of workletsOf(code)) {
      const call = /(^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g;
      for (let m = call.exec(w); m; m = call.exec(w)) {
        const name = m[2];
        const from = imports.get(name);
        const def = from ? definitionOf(readFileSync(from[0], "utf8"), from[1]) : definitionOf(code, name);
        if (!def) continue;
        if (!/["']worklet["']/.test(def)) bad.push(`${file.slice(SRC.length + 1)}: ${name}()`);
      }
    }
  }
  expect([...new Set(bad)]).toEqual([]);
});
