// Touch: a small buzz at every win (aristora-android-app §3: light on taps and ✓, success on a finished Level, a soft
// warning on ✗). Never more than the moment deserves: a phone that buzzes all the time is a phone that annoys.

import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

const safe = (p: Promise<unknown>) => void p.catch(() => {});

/** The phone's Android version (its API level; 0 off Android). */
const API = Platform.OS === "android" && typeof Platform.Version === "number" ? Platform.Version : 0;

/**
 * Android's own light tick for "switching between a series of potential choices" (SEGMENT_TICK, Android 14+); before
 * Android 14 the context click, which plays the same tick (EFFECT_TICK). A clear haptic, not a buzz.
 */
export const NAV_TICK = API >= 34 ? Haptics.AndroidHaptics.Segment_Tick : Haptics.AndroidHaptics.Context_Click;

export const feel = {
  /** A key, a tap on a button. */
  tap: () => safe(Haptics.selectionAsync()),
  /**
   * A tap that takes him somewhere (the bar's icons, the leaderboard's lists, the globe and the Worlds): a vibration
   * only, no sound (12 Dec 2026, his ask: "I don't want small sound. Instead, I want vibration only"), and a satisfying
   * one (his next words: "very strong, instead giving satisfaction, it's annoying"). Android's haptics guide: less is
   * more; clear haptics (crisp, like a real button) over buzzy ones; use the system's constants. So the system's light
   * tick alone (NAV_TICK): crisp, short, at the strength the phone's own Haptic feedback level sets. Never a plain
   * vibration here (a 40 ms pulse with the key click was the annoying one; 20 ms alone wasn't felt).
   */
  nav: () => safe(Platform.OS === "android" ? Haptics.performAndroidHapticsAsync(NAV_TICK) : Haptics.selectionAsync()),
  /** A right answer: firmer the longer his run of right answers. */
  right: (run: number) => safe(Haptics.impactAsync(run >= 5 ? Haptics.ImpactFeedbackStyle.Heavy : run >= 3 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light)),
  /** A wrong answer: soft, never a punishment. */
  wrong: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** A Level finished, a new flame day, a record. */
  win: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** A gem landing in the top row. */
  tick: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)),
};
