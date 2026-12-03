// Writes src/owl/drawing.ts from the loading page's owl (public/splash.html): run it whenever that drawing changes.
//   node mobile/scripts/owl.ts        (Node 22.18+ runs TypeScript as it is)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractOwl } from "../src/owl/extract.ts";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "../../public/splash.html"), "utf8");
const owl = extractOwl(html);
const out = join(here, "../src/owl/drawing.ts");
writeFileSync(
  out,
  `// Made by scripts/owl.ts from public/splash.html (the logo's owl, the one drawing both web apps show): never edit by
// hand. tests/owl.test.ts fails when the splash changes and this file doesn't.
import type { OwlDrawing } from "./extract";

export const OWL: OwlDrawing = ${JSON.stringify(owl, null, 2)};
`,
);
console.log(`wrote ${out}`);
