// The bottom bar (10 Dec 2026, his Telegram screenshots): its measures, its icons, the profile page's script and the
// family app's Me it leans on. Pure files only (barLook, tabIcons, scripts): Jest can't start Reanimated.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BAR_H, barBottom, barFade, barRoom, barSide, barTabs, BRAND_HEX, PILL_H, PILL_IN, PILL_TINT, pillLeft, pillStretch, pillWidth, TAB_ORDER, tabIndex, tintOf } from "../src/ui/barLook";
import { C } from "../src/ui/theme";
import { TAB_ICONS } from "../src/ui/tabIcons";
import { ME_CSS, openMe, TOP_SEL } from "../src/web/scripts";

test("the bar sits where Telegram's does on his phone, and keeps clear of Android's buttons", () => {
  // His Redmi: 1080 x 2400 at 2.75 = 393 dp wide. Telegram: 28 dp from each side, 58 dp tall, 25 dp above the edge.
  expect(barSide(393)).toBe(28);
  expect(barSide(411)).toBe(28);
  expect(barSide(360)).toBe(26);
  expect(barSide(320)).toBe(23);
  expect(BAR_H).toBe(58);
  expect(PILL_H).toBe(49);
  expect(barBottom(0)).toBe(25);
  expect(barBottom(24)).toBe(25);
  expect(barBottom(34)).toBe(25);
  // Three buttons: just above them.
  expect(barBottom(48)).toBe(54);
  // A page's last line scrolls clear above the bar.
  expect(barRoom(24)).toBe(25 + 58 + 12);
  expect(barRoom(48)).toBe(54 + 58 + 12);
});

test("the bar's pages: Chat only once the owner opened Us, the profile page always last", () => {
  expect(TAB_ORDER).toEqual(["home", "chat", "leaderboard", "profile"]);
  expect(barTabs(true)).toEqual(["home", "chat", "leaderboard", "profile"]);
  expect(barTabs(false)).toEqual(["home", "leaderboard", "profile"]);
  expect(tabIndex("profile")).toBe(3);
});

test("the pill fills its page's place, inside the bar, and stretches only on its way", () => {
  const w = 393 - 2 * 28;
  expect(pillWidth(4, w)).toBeCloseTo((w - 2 * PILL_IN) / 4);
  expect(pillLeft(0, 4, w)).toBe(PILL_IN);
  expect(pillLeft(3, 4, w) + pillWidth(4, w)).toBeCloseTo(w - PILL_IN);
  expect(pillStretch(0, 0, 3)).toBe(1);
  expect(pillStretch(3, 0, 3)).toBe(1);
  expect(pillStretch(1.5, 0, 3)).toBeCloseTo(1.1);
  expect(pillStretch(0.5, 0, 1)).toBeGreaterThan(1.05);
  expect(pillStretch(0.5, 0, 1)).toBeLessThan(1.08);
  expect(pillStretch(2, 2, 2)).toBe(1);
});

test("the fade under the bar: clear 10 dp above it, then soft, about 80 % hidden below it", () => {
  const f = barFade(24);
  expect(f.height).toBe(25 + 58 + 10);
  const stops = [...f.image.matchAll(/rgba\(246, 245, 253, ([\d.]+)\) ([\d.]+)%/g)].map((m) => [Number(m[1]), Number(m[2])]);
  expect(f.image.startsWith("linear-gradient(to bottom, ")).toBe(true);
  expect(stops[0]).toEqual([0, 0]);
  expect(stops[stops.length - 1]).toEqual([0.82, 100]);
  for (let i = 1; i < stops.length; i++) {
    expect(stops[i][0]).toBeGreaterThanOrEqual(stops[i - 1][0]);
    expect(stops[i][1]).toBeGreaterThan(stops[i - 1][1]);
  }
});

test("every page's icon has its outline and its filled shape, plain paths inside its 24 x 24 box", () => {
  for (const name of ["home", "chat", "leaderboard"] as const) {
    for (const d of [TAB_ICONS[name].off, TAB_ICONS[name].on]) {
      expect(d).toMatch(/^M[\d.\- LMZ]+Z$/);
      const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
      expect(Math.min(...nums)).toBeGreaterThanOrEqual(0.5);
      expect(Math.max(...nums)).toBeLessThanOrEqual(23.5);
    }
    expect(TAB_ICONS[name].on).not.toBe(TAB_ICONS[name].off);
  }
});

/** Runs openMe() on a pretend page: its history, what is drawn, its timers and frames, what it tells the app. */
function page(state: Record<string, unknown>, hero: boolean) {
  const said: string[] = [];
  const clicked: string[] = [];
  let backs = 0;
  let st = state;
  let drawn = hero;
  const history = {
    get state() {
      return st;
    },
    back: () => {
      backs++;
      st = {};
    },
  };
  const document = {
    querySelector: (q: string) => {
      if (q === ".f-hero.me") return drawn ? {} : null;
      if (q === TOP_SEL.me)
        return {
          click: () => {
            clicked.push(q);
            st = { f: 0, me: 1 };
            drawn = true;
          },
        };
      return null;
    },
  };
  const timers: (() => void)[] = [];
  const win = { ReactNativeWebView: { postMessage: (m: string) => said.push(m) }, requestAnimationFrame: (f: () => void) => timers.push(f) };
  new Function("window", "history", "document", "setTimeout", openMe())(win, history, document, (f: () => void) => timers.push(f));
  for (let i = 0; i < 500 && timers.length; i++) timers.shift()!();
  return { said, clicked, backs };
}

test("the profile page opens the page's own Me once, and says when it is drawn", () => {
  // On Me already: nothing pressed, "me" once drawn.
  expect(page({ f: 0, me: 1 }, true)).toEqual({ said: ['{"t":"me"}'], clicked: [], backs: 0 });
  // On its tabs: the face pressed once, then "me".
  expect(page({ f: 0 }, false)).toEqual({ said: ['{"t":"me"}'], clicked: [TOP_SEL.me], backs: 0 });
  // A screen open over its tabs (a Level's book): closed first.
  expect(page({ f: 1 }, false)).toEqual({ said: ['{"t":"me"}'], clicked: [TOP_SEL.me], backs: 1 });
});

test("Me's header in the family app is what the profile page hides its top row in", () => {
  const me = readFileSync(join(__dirname, "../../src/family/me.tsx"), "utf8");
  const head = me.slice(me.indexOf('<header class="f-hero me">'));
  expect(head.length).toBeGreaterThan(0);
  // Its top row is the header's first child (ME_CSS: .f-hero.me>.f-toprow), his photo and name next (.f-me-id).
  expect(head.slice(0, 120)).toMatch(/<header class="f-hero me">\s*\{props\.top\}\s*<div class="f-me-id">/);
  const app = readFileSync(join(__dirname, "../../src/family/app.tsx"), "utf8");
  expect(app).toContain('<div class="f-toprow">');
  expect(ME_CSS).toContain(".f-hero.me>.f-toprow{display:none!important}");
});

test("the chosen pill is Telegram's: see-through violet at its 9 % (12 Dec 2026), on the bar and the race's lists", () => {
  // Telegram: multAlpha(glass_tabSelected, 0.09f); ours: ARISTORA's violet (the theme's brand).
  expect(PILL_TINT).toBe("rgba(108, 92, 231, 0.09)");
  expect(tintOf("#ffffff", 0.5)).toBe("rgba(255, 255, 255, 0.5)");
  expect(BRAND_HEX).toBe(C.brand);
  const read = (p: string) => readFileSync(join(__dirname, "../src", p), "utf8");
  const bar = read("ui/TabBar.tsx");
  expect(bar).toMatch(/backgroundColor: PILL_TINT/);
  expect(bar).toMatch(/fill=\{C\.brand\}/);
  // The chat page's number: the app's red for a count, as the bell's (never the XP's pink).
  expect(bar).toMatch(/backgroundColor: C\.wrong/);
  expect(bar).not.toMatch(/C\.gem/);
  expect(read("leaderboard/parts.tsx")).toMatch(/thumb: \{[^}]*backgroundColor: PILL_TINT/);
});
