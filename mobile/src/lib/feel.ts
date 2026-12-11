// Touch: a small buzz at every win (aristora-android-app §3: light on taps and ✓, success on a finished Level, a soft
// warning on ✗). Never more than the moment deserves: a phone that buzzes all the time is a phone that annoys.

import { Platform, Vibration } from "react-native";
import * as Haptics from "expo-haptics";

const safe = (p: Promise<unknown>) => void p.catch(() => {});

/** How long a navigation tap's pulse is (ms): long enough for a slow motor to spin up (20 wasn't felt on his Redmi). */
export const NAV_MS = 40;

export const feel = {
  /** A key, a tap on a button. */
  tap: () => safe(Haptics.selectionAsync()),
  /**
   * A tap that takes him somewhere (the bar's icons, the leaderboard's lists, the globe and the Worlds): a vibration
   * only, no sound (12 Dec 2026, his ask: "I don't want small sound. Instead, I want vibration only"). His Redmi felt
   * neither `tap` (a 50 ms wave at 30 of 255) nor a 20 ms pulse, so on Android both ways at once: the phone's own
   * click for a key (Settings → Sound & vibration → Haptic feedback, on by default on Xiaomi: the crisp one) and a
   * pulse at the motor's strength (NAV_MS) for a phone whose click is off or faint. Started together, they feel as one.
   */
  nav: () => {
    if (Platform.OS !== "android") return safe(Haptics.selectionAsync());
    safe(Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key));
    try {
      Vibration.vibrate(NAV_MS);
    } catch {
      // The click is there.
    }
  },
  /** A right answer: firmer the longer his run of right answers. */
  right: (run: number) => safe(Haptics.impactAsync(run >= 5 ? Haptics.ImpactFeedbackStyle.Heavy : run >= 3 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light)),
  /** A wrong answer: soft, never a punishment. */
  wrong: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** A Level finished, a new flame day, a record. */
  win: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** A gem landing in the top row. */
  tick: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)),
};
