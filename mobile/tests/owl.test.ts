// The Android owl is the logo's own drawing (public/splash.html): if the splash changes, src/owl/drawing.ts must be
// made again (node mobile/scripts/owl.ts), or the two apps' owls drift apart.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OWL } from "../src/owl/drawing";
import { extractOwl } from "../src/owl/extract";

test("the owl's drawing is the splash's own", () => {
  const html = readFileSync(join(__dirname, "../../public/splash.html"), "utf8");
  expect(extractOwl(html)).toEqual(OWL);
});

test("it has every moving part, each with its pivot", () => {
  expect(OWL.view).toEqual({ x: 329, y: 224, w: 599, h: 733 });
  expect(OWL.head.at).toEqual([631, 690]);
  expect(OWL.tassel.at).toEqual([411, 402]);
  expect(OWL.wingL.at).toEqual([618, 722]);
  expect(OWL.wingR.at).toEqual([644, 722]);
  for (const e of OWL.eyes) {
    expect(e.sock).toMatch(/^M/);
    expect(e.dark).toMatch(/^M/);
    expect(e.white.r).toBeGreaterThan(e.pupil.r);
    expect(e.lid.rx).toBeGreaterThan(100);
  }
});

test("a broken drawing says so", () => {
  expect(() => extractOwl("<div>no owl</div>")).toThrow(/no <svg class="owl">/);
});
