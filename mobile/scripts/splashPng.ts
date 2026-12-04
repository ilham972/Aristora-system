// The splash owl as a data address, for the screen Android shows while the app restarts into a live update
// (ui/UpdateBar.tsx): expo-updates draws a picture there only from http, file or data addresses, and an APK's own
// pictures are none of these. Run after `node mobile/scripts/icons.ts`:  node mobile/scripts/splashPng.ts
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const png = readFileSync(join(here, "../assets/splash-owl.png")).toString("base64");
writeFileSync(
  join(here, "../src/owl/splashPng.ts"),
  `// Made by mobile/scripts/splashPng.ts from assets/splash-owl.png (tests/splashPng.test.ts keeps them the same).\n` +
    `export const SPLASH_OWL = "data:image/png;base64,${png}";\n`,
);
