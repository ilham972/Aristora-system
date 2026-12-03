// Touch: a small buzz at every win (aristora-android-app §3: light on taps and ✓, success on a finished Level, a soft
// warning on ✗). Never more than the moment deserves: a phone that buzzes all the time is a phone that annoys.

import * as Haptics from "expo-haptics";

const safe = (p: Promise<unknown>) => void p.catch(() => {});

export const feel = {
  /** A key, a tap on a button. */
  tap: () => safe(Haptics.selectionAsync()),
  /** A right answer: firmer the longer his run of right answers. */
  right: (run: number) => safe(Haptics.impactAsync(run >= 5 ? Haptics.ImpactFeedbackStyle.Heavy : run >= 3 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light)),
  /** A wrong answer: soft, never a punishment. */
  wrong: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** A Level finished, a new flame day, a record. */
  win: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** A gem landing in the top row. */
  tick: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)),
};
