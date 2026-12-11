// What moves on a page of the bar, and when (11 Dec 2026: Telegram's smoothness, main/tabMotion.tsx). Telegram's pages
// do nothing while they slide; ours had loops that never stopped (the leaderboard's crown and coins, its online dots,
// START bobbing on the map), on every page, even out of sight. Each page of the bar is awake only while it is on the
// screen and its slide has ended; its loops (`useLoop`) and the owl rest otherwise. Pages move by whole pixels.

import { createContext, useContext } from "react";
import { PixelRatio } from "react-native";
import { cancelAnimation, useAnimatedReaction, type SharedValue } from "react-native-reanimated";
import { atPixel } from "./barLook";

/** A page's "awake": 1 on the screen with its slide ended, 0 asleep (a shared or a derived value: a page in a page). */
export type AwakeValue = Readonly<SharedValue<number>>;

/** The page's own "awake": given by its layer (ui/slides.tsx `SlidePage`: the bar's pages, the leaderboard's lists). */
export const Awake = createContext<AwakeValue | null>(null);

/** The page this is drawn on: awake or not (null: not on a page of the bar, such as a sheet or a Level: always awake). */
export const useAwake = () => useContext(Awake);

/**
 * A decoration that loops (a crown that bobs, a coin's shine, a dot that pulses): it moves only while its page is awake,
 * so a page out of sight costs the phone nothing and a slide has the UI thread to itself. `start` makes the loop (a
 * worklet; it starts from `rest`); asleep, the value rests at `rest`. Off the bar's pages it always moves. `on` false
 * (reduced motion, nothing to show): it never moves.
 */
export function useLoop(sv: SharedValue<number>, start: () => number, on = true, rest = 0): void {
  const awake = useAwake();
  useAnimatedReaction(
    () => (on && (awake === null || awake.get() > 0.5) ? 1 : 0),
    (run, was) => {
      if (run === was) return;
      // From its rest each time (a loop restarted mid-way would swing from there); asleep or off: still, at its rest
      // (also when `on` just turned off: the reaction is new then, `was` is null).
      cancelAnimation(sv);
      sv.set(rest);
      if (run) sv.set(start());
    },
    [on, rest],
  );
}

/** The screen's pixels per point. */
const PX = PixelRatio.get();

/** A place in points, at a whole pixel of this screen (ui/barLook.ts `atPixel`). A worklet. */
export function wholePx(dp: number): number {
  "worklet";
  return atPixel(dp, PX);
}
