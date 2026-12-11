// The bottom bar's measures and order (10 Dec 2026, his ask with two Telegram screenshots: "look at the outline and
// shadow of the navigation bar ... side margin also ... same like that in a size wise"). Measured on his phone (1080 x
// 2400 at 2.75): 28 dp from each side, 58 dp tall, round ends, its bottom 25 dp above the screen's edge (gesture
// navigation), a 1-pixel light outline and a short soft shadow (about 4 dp below it, 2 dp above), the chosen pill 4.5 dp
// inside the bar. Under it the page fades: clear about 10 dp above the bar, about 80 % hidden from near its bottom down
// (his words: "from below to go up ... smoothly fading ... below is like hiding the page"). Pure: tests/bar.test.ts.

/** The bar's pages, left to right (his names, 10 Dec 2026: Learn = Home, Us = Chat, Race = Leaderboard, Me = Profile). */
export type TabId = "home" | "chat" | "leaderboard" | "profile";
export const TAB_ORDER: readonly TabId[] = ["home", "chat", "leaderboard", "profile"];
export const tabIndex = (t: TabId): number => TAB_ORDER.indexOf(t);

/**
 * The chosen pill's colour (12 Dec 2026, his ask: "they didn't use black color pill ... the transparent pill, smooth,
 * soft, creamy ... we have to use the purple color with transparency ... the color is the only change"): Telegram's is
 * its own accent at 9 % (MainTabsLayout, GlassTabView: `multAlpha(glass_tabSelected, 0.09f)`), the chosen icon in the
 * accent itself; ours is ARISTORA's violet, see-through at the same 9 %. The leaderboard's three names use it too.
 */
export const PILL_ALPHA = 0.09;
export const BRAND_HEX = "#6c5ce7";

/** A colour "#rrggbb" see-through at `a` (0 to 1). */
export function tintOf(hex: string, a: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
export const PILL_TINT = tintOf(BRAND_HEX, PILL_ALPHA);

/** The bar's height and the chosen pill's room inside it. */
export const BAR_H = 58;
export const PILL_IN = 4.5;
export const PILL_H = BAR_H - 2 * PILL_IN;

/** Space from each side of the screen: Telegram's 28 dp on his 393 dp wide phone, a little less on narrower phones. */
export function barSide(width: number): number {
  return Math.round(Math.min(28, Math.max(16, width * 0.0713)));
}

/**
 * The bar's bottom edge above the screen's: Telegram's 25 dp with gesture navigation (the line at the very bottom stays
 * clear under it); with Android's three buttons (an inset of about 48 dp) just above them.
 */
export function barBottom(insetBottom: number): number {
  return insetBottom >= 40 ? Math.round(insetBottom + 6) : 25;
}

/** The room a page leaves at its bottom so its last line scrolls clear above the bar. */
export function barRoom(insetBottom: number): number {
  return barBottom(insetBottom) + BAR_H + 12;
}

/** The pages in the bar: Chat only once the owner opened Us (me.us), as before. */
export function barTabs(chat: boolean): TabId[] {
  return TAB_ORDER.filter((t) => t !== "chat" || chat);
}

/** Where the chosen pill sits (its left, from the bar's left) for the tab in `slot` of `n`, in a bar `barW` wide. */
export function pillLeft(slot: number, n: number, barW: number): number {
  return PILL_IN + slot * pillWidth(n, barW);
}
export function pillWidth(n: number, barW: number): number {
  return (barW - 2 * PILL_IN) / Math.max(1, n);
}

/** The pill stretches a little while it moves (most at the middle of its way), and is itself again when it stops. */
/**
 * A place in points at a whole pixel of a screen with `px` pixels per point (11 Dec 2026: Telegram moves its pages by
 * whole pixels, `setTranslationX(Math.round(...))`, so words stay sharp while they move). A worklet.
 */
export function atPixel(dp: number, px: number): number {
  "worklet";
  return Math.round(dp * px) / px;
}

export function pillStretch(at: number, from: number, to: number): number {
  "worklet";
  const way = to - from;
  if (Math.abs(way) < 0.001) return 1;
  const p = Math.min(1, Math.max(0, (at - from) / way));
  // A longer way stretches a little more: 7 % for the next page, 10 % across the whole bar.
  const most = Math.min(0.1, 0.05 + 0.017 * Math.abs(way));
  return 1 + most * 4 * p * (1 - p);
}

/** The page's own colour (theme C.bg) the fade covers with. */
const BG = "246, 245, 253";

/** The fade under the bar: its height (from the screen's bottom) and its colours, top to bottom (a CSS gradient). */
export function barFade(insetBottom: number): { height: number; image: string } {
  const above = 10;
  const height = barBottom(insetBottom) + BAR_H + above;
  const at = (dp: number) => `${((dp / height) * 100).toFixed(1)}%`;
  const stops: [number, number][] = [
    [0, 0],
    [above * 0.5, 0.04],
    [above, 0.15],
    [above + BAR_H * 0.25, 0.32],
    [above + BAR_H * 0.5, 0.52],
    [above + BAR_H * 0.75, 0.7],
    [above + BAR_H, 0.8],
    [height, 0.82],
  ];
  return { height, image: `linear-gradient(to bottom, ${stops.map(([dp, a]) => `rgba(${BG}, ${a}) ${at(dp)}`).join(", ")})` };
}
