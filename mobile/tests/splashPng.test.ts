// The restart screen's owl (ui/UpdateBar.tsx) is the splash's own picture: if assets/splash-owl.png changes, run
// `node mobile/scripts/splashPng.ts` again, or a live update shows the old owl.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SPLASH_OWL } from "../src/owl/splashPng";

test("the restart screen's owl is the splash's own picture", () => {
  const png = readFileSync(join(__dirname, "../assets/splash-owl.png")).toString("base64");
  expect(SPLASH_OWL).toBe(`data:image/png;base64,${png}`);
});
