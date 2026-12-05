// Makes mobile/src/level/paperJs.ts (5 Dec 2026): the printed question's little page for the native Level, as strings
// the app hands its WebView: the family app's font (one 57 KB woff2, inline: the page needs no network), the family
// app's own paper CSS (src/family/play.tsx PAPER_CSS, read from its source: one copy of the look) and the drawing script
// (src/level/paper/entry.ts + src/questionView.ts, bundled by esbuild). A test (tests/level.test.ts) checks the file was
// made from the sources as they are now: change any of them, run this again.
//   node --experimental-strip-types? no: npx tsx scripts/paperJs.ts   (from mobile/; esbuild comes from the root's packages)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const here = join(__dirname, "..");
const root = join(here, "..");
export const PAPER_SOURCES = ["src/level/paper/entry.ts", "src/level/logic.ts", "../src/questionView.ts", "../src/family/play.tsx", "../src/family/fonts/baloo-thambi-2.woff2"];

/** The family app's paper CSS, out of play.tsx's source. */
export function paperCss(play: string): string {
  const m = /const PAPER_CSS = `([\s\S]*?)`;/.exec(play);
  if (!m) throw new Error("PAPER_CSS not found in src/family/play.tsx");
  return m[1];
}

export function sourcesHash(): string {
  const h = createHash("sha256");
  for (const f of PAPER_SOURCES) h.update(readFileSync(join(here, f)));
  return h.digest("hex").slice(0, 16);
}

async function main() {
  const esbuild = createRequire(join(root, "package.json"))("esbuild") as typeof import("esbuild");
  const out = await esbuild.build({ entryPoints: [join(here, "src/level/paper/entry.ts")], bundle: true, write: false, format: "iife", minify: true, target: "es2019", legalComments: "none" });
  const js = out.outputFiles[0].text.trim();
  const font = readFileSync(join(root, "src/family/fonts/baloo-thambi-2.woff2")).toString("base64");
  const css = paperCss(readFileSync(join(root, "src/family/play.tsx"), "utf8"));
  const file = `// Made by mobile/scripts/paperJs.ts from ${PAPER_SOURCES.join(", ")}: never edit it by hand.
/* eslint-disable */
export const PAPER_HASH = ${JSON.stringify(sourcesHash())};
/** The family app's font, inline (woff2, base64). */
export const PAPER_FONT = ${JSON.stringify(font)};
/** The family app's paper (src/family/play.tsx PAPER_CSS). */
export const PAPER_CSS = ${JSON.stringify(css)};
/** The drawing script (src/level/paper/entry.ts + src/questionView.ts). */
export const PAPER_JS = ${JSON.stringify(js)};
`;
  writeFileSync(join(here, "src/level/paperJs.ts"), file);
  console.log(`written src/level/paperJs.ts: script ${js.length} B, css ${css.length} B, font ${font.length} B`);
}

if (require.main === module) void main();
