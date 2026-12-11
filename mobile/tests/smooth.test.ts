// Telegram's smoothness (11 Dec 2026, his words: "I can't get smooth transition feeling, but telegram is very smooth"):
// its pages' move (DrKLO/Telegram ViewPagerActivity, ViewPagerFixed), whole pixels, no React drawing while the pages
// slide, and no loop moving on a page out of sight. Pure files and the code's own words: Jest can't start Reanimated.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { atPixel } from "../src/ui/barLook";

const src = (p: string) => readFileSync(join(__dirname, "../src", p), "utf8");

test("a slide is Telegram's own: 320 ms, ease-out quint (the bar's pages and the leaderboard's lists)", () => {
  const m = src("ui/slides.tsx");
  expect(m).toMatch(/export const SLIDE_MS = 320;/);
  expect(m).toMatch(/Easing\.bezier\(0\.23, 1, 0\.32, 1\)/);
  expect(src("main/tabMotion.tsx")).toMatch(/useSlides\(TAB_ORDER\.length/);
  expect(src("leaderboard/LeaderboardPage.tsx")).toMatch(/useSlides\(LISTS\.length/);
});

test("pages move by whole pixels of his screen", () => {
  // His Redmi: 2.75 pixels a point. 100.3 points = 275.825 pixels: drawn at 276.
  expect(atPixel(100.3, 2.75) * 2.75).toBeCloseTo(276);
  expect(Number.isInteger(Math.round(atPixel(-57.123, 2.75) * 2.75 * 1e6) / 1e6)).toBe(true);
  expect(atPixel(0, 3)).toBe(0);
  // A page off to the right (his 393 points wide = 1080.75 pixels) sits at a whole pixel too.
  expect(atPixel(393, 2.75) * 2.75).toBeCloseTo(1081);
  // The slots and the pill use it.
  expect(src("ui/slides.tsx")).toMatch(/translateX: wholePx\(x \* width\)/);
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

test("the leaderboard's lists slide like the bar's pages (12 Dec 2026)", () => {
  const page = src("leaderboard/LeaderboardPage.tsx");
  const parts = src("leaderboard/parts.tsx");
  // Three lists, each its own layer that slides; the thumb is their pill, at whole pixels.
  expect(page).toMatch(/<SlidePage key=\{l\} m=\{slides\} i=\{i\}/);
  expect(page).toMatch(/<Pills list=\{list\} at=\{slides\.pill\}/);
  expect(parts).toMatch(/translateX: wholePx\(at\.get\(\) \* seg\.get\(\)\)/);
  // The touch gets the list ready; the tap only slides (no React state set), React's turn comes in `settle`.
  expect(parts).toMatch(/onPressIn=\{\(\) => onPrep\(k\)\}/);
  const at = page.indexOf("const go = useStable((l: RaceList) => {");
  expect(at).toBeGreaterThan(0);
  const body = page.slice(at, page.indexOf("\n  });\n", at));
  expect(body).toMatch(/scheduleOnUI\(slide,/);
  expect(body.replace(/make\(l\);/, "")).not.toMatch(/\bset[A-Z]\w*\(/);
  expect(page).toMatch(/const settle = useStable\(/);
  // The list he goes to starts where the one he leaves is, so the floating top never jumps.
  expect(page).toMatch(/scrollTo\(rs\[to\], 0, y, false\)/);
  // A list's loops sleep while it is off the screen.
  expect(page).toMatch(/useDerivedValue\(\(\) => \(page \? page\.get\(\) : 1\) \* slides\.awake\[0\]\.get\(\)\)/);
  // The list is memo: a slide's end redraws none of the lists.
  expect(page).toMatch(/const ListOf = memo\(/);
});

test("the Worlds panel pushes the home page and the bar, as smooth as the bar's pages (12 Dec 2026)", () => {
  const main = src("main/Main.tsx");
  const panel = src("home/WorldDrawer.tsx");
  // One value on the UI thread, the bar's own timing, whole pixels: the panel in from the left, the page and the bar
  // pushed to the right by as much.
  expect(main).toMatch(/withTiming\(open \? 1 : 0, SLIDE,/);
  expect(panel).toMatch(/withTiming\(open \? 1 : 0, SLIDE,/);
  expect(panel).toMatch(/translateX: wholePx\(\(v\.get\(\) - 1\) \* w\)/);
  expect(main).toMatch(/const pushed = useAnimatedStyle\(\(\) => \(\{ transform: \[\{ translateX: wholePx\(drawer\.get\(\) \* dw\) \}\] \}\)\);/);
  expect(main).toMatch(/<Animated\.View style=\{\[s\.page, pushed\]\}>\s*<HomePage/);
  expect(main).toMatch(/const barPushed = useAnimatedStyle\(\(\) => \(\{ transform: \[\{ translateX: wholePx\(drawer\.get\(\) \* dw\) \}\] \}\)\);/);
  expect(main).toMatch(/<Animated\.View style=\{\[StyleSheet\.absoluteFill, barPushed\]\} pointerEvents="box-none">\s*\{bar && <TabBar/);
  // Over the bar: its dim covers the pushed bar too.
  expect(main.indexOf("<WorldDrawer")).toBeGreaterThan(main.indexOf("{bar && <TabBar"));
  // The globe's touch makes the cards; its tap only moves the panel (no React state set).
  const at = main.indexOf("const slideWorlds = (open: boolean) => {");
  expect(at).toBeGreaterThan(0);
  expect(main.slice(at, main.indexOf("\n  };\n", at))).not.toMatch(/\bset[A-Z]\w*\(/);
  expect(main).toMatch(/if \(!go\) return setWorlds\(a\);/);
  // Back shuts the panel before anything else; the home page's loops rest while it is out.
  expect(main).toMatch(/hardwareBackPress", \(\) => \{\s*\/\/[^\n]*\n\s*if \(worldsOpen\.current\) \{\s*closeWorlds\(\);/);
  expect(main).toMatch(/useDerivedValue<number>\(\(\) => \(homeSlot\.get\(\) > 0\.5 && drawer\.get\(\) === 0 \? 1 : 0\)\);/);
  expect(main).toMatch(/<TabSlot m=\{motion\} id="home" width=\{width\} active=\{tab === "home"\} awake=\{homeAwake\}>/);
  // The chips left the home page: the Worlds are the panel's cards (the run-throughs' world-<key>), the globe beside START.
  expect(src("home/HomePage.tsx")).not.toMatch(/testID=\{`world-/);
  expect(panel).toMatch(/testID=\{`world-\$\{c\.key\}`\}/);
  expect(src("home/StageCard.tsx")).toMatch(/testID="learn-worlds"/);
  // A drag follows the finger, the list keeps its scroll.
  expect(panel).toMatch(/activeOffsetX: \[-12, 12\],\s*failOffsetY: \[-12, 12\],/);
});

test("a tap that takes him somewhere vibrates only, no sound (12 Dec 2026)", () => {
  const bar = src("ui/TabBar.tsx");
  expect(bar).toMatch(/if \(cur\.current !== t\) feel\.nav\(\);/);
  expect(bar).not.toMatch(/sound\(/);
  expect(src("leaderboard/parts.tsx")).toMatch(/if \(cur\.current !== k\) feel\.nav\(\);/);
  expect(src("home/WorldDrawer.tsx")).toMatch(/feel\.nav\(\);/);
  // Satisfying, not annoying (12 Dec 2026): Android's own light tick for switching between choices, no plain vibration.
  const feel = src("lib/feel.ts");
  expect(feel).toMatch(/export const NAV_TICK = API >= 34 \? Haptics\.AndroidHaptics\.Segment_Tick : Haptics\.AndroidHaptics\.Context_Click;/);
  expect(feel).toMatch(/nav: \(\) => safe\(Platform\.OS === "android" \? Haptics\.performAndroidHapticsAsync\(NAV_TICK\) : Haptics\.selectionAsync\(\)\),/);
  expect(feel).not.toMatch(/Vibration\.vibrate\(/);
  // The globe is a quiet button (Press's `quiet`: the vibration alone).
  expect(src("ui/kit.tsx")).toMatch(/if \(quiet\) feel\.nav\(\);/);
});
