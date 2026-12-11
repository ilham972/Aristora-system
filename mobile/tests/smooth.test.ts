// Telegram's smoothness (11 Dec 2026, his words: "I can't get smooth transition feeling, but telegram is very smooth"):
// its pages' move (DrKLO/Telegram ViewPagerActivity, ViewPagerFixed), whole pixels, no React drawing while the pages
// slide, and no loop moving on a page out of sight. Pure files and the code's own words: Jest can't start Reanimated.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { atPixel } from "../src/ui/barLook";

const src = (p: string) => readFileSync(join(__dirname, "../src", p), "utf8");

test("a slide is Telegram's own: 320 ms, ease-out quint", () => {
  const m = src("main/tabMotion.tsx");
  expect(m).toMatch(/export const SLIDE_MS = 320;/);
  expect(m).toMatch(/Easing\.bezier\(0\.23, 1, 0\.32, 1\)/);
});

test("pages move by whole pixels of his screen", () => {
  // His Redmi: 2.75 pixels a point. 100.3 points = 275.825 pixels: drawn at 276.
  expect(atPixel(100.3, 2.75) * 2.75).toBeCloseTo(276);
  expect(Number.isInteger(Math.round(atPixel(-57.123, 2.75) * 2.75 * 1e6) / 1e6)).toBe(true);
  expect(atPixel(0, 3)).toBe(0);
  // A page off to the right (his 393 points wide = 1080.75 pixels) sits at a whole pixel too.
  expect(atPixel(393, 2.75) * 2.75).toBeCloseTo(1081);
  // The slots and the pill use it.
  expect(src("main/tabMotion.tsx")).toMatch(/translateX: wholePx\(x \* width\)/);
  expect(src("ui/TabBar.tsx")).toMatch(/translateX: wholePx\(PILL_IN \+ at \* pw\)/);
});

test("a tap on the bar draws nothing with React until the slide has ended", () => {
  const main = src("main/Main.tsx");
  const at = main.indexOf("const switchTab = (t: TabId, animate: boolean) => {");
  expect(at).toBeGreaterThan(0);
  const body = main.slice(at, main.indexOf("\n  };\n", at));
  // The jump at once (no slide) may set the page now; a slide sets nothing: React's turn comes in `onSettled`.
  const slideOnly = body.replace(/if \(!animate\) \{[\s\S]*?\n {4}\}/, "");
  expect(slideOnly).not.toMatch(/\bset(?!Timeout\b)[A-Z]\w*\(/);
  expect(main).toMatch(/const onSettled = useStable\(/);
  // What the page tells the app while the pages slide waits for the end.
  expect(main).toMatch(/onDepth=\{\(d\) => later\(\(\) => onDepth\(d\)\)\}/);
  expect(main).toMatch(/onMe=\{\(\) => later\(\(\) => setMeDrawn\(true\)\)\}/);
  // The touch gets the page ready before the finger lifts.
  expect(src("ui/TabBar.tsx")).toMatch(/onPressIn=\{\(\) => onPrep\(t\)\}/);
  // The pages draw again only for their own news.
  expect(src("home/HomePage.tsx")).toMatch(/export const HomePage = memo\(/);
  expect(src("chat/ChatPage.tsx")).toMatch(/export const ChatPage = memo\(forwardRef/);
  expect(src("leaderboard/LeaderboardPage.tsx")).toMatch(/export const LeaderboardPage = memo\(forwardRef/);
  expect(src("ui/TabBar.tsx")).toMatch(/export const TabBar = memo\(/);
});

/** Every .ts and .tsx file under a folder of src/. */
function filesIn(dir: string): string[] {
  const root = join(__dirname, "../src", dir);
  const out: string[] = [];
  for (const f of readdirSync(root)) {
    const p = join(root, f);
    if (statSync(p).isDirectory()) out.push(...filesIn(join(dir, f)));
    else if (/\.tsx?$/.test(f)) out.push(join(dir, f));
  }
  return out;
}

test("a loop on the bar's pages moves only while its page is on the screen (useLoop)", () => {
  const files = [...filesIn("home"), ...filesIn("leaderboard"), ...filesIn("stage"), "chat/ChatPage.tsx", "chat/parts.tsx", "main/sheets.tsx"];
  for (const f of files) {
    const code = src(f);
    // A loop started straight on its value (or by a timer) would never stop off the screen.
    expect({ f, direct: /\.set\(withRepeat\(/.test(code) }).toEqual({ f, direct: false });
    expect({ f, timer: /setInterval\(/.test(code) }).toEqual({ f, timer: false });
  }
  // The owl rests too.
  expect(src("ui/Owl.tsx")).toMatch(/if \(awake !== null && awake\.get\(\) < 0\.5\) return;/);
});
