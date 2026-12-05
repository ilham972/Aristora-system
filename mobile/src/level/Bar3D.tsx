// The Level's bar (5 Dec 2026, his ask: "the progress bar ... each question we get 1 step, but that's not good.
// Psychologically we don't want to show that. This needs to be unpredictable ... a 3D progress bar, beautiful"). One
// bar, no steps and no count: how far it moves comes from logic.ts barOf (the marks, on a curve). It is thick and lit like
// a 3D button (a darker groove, a shine along its top), springs forward after every Check with a glint running over it,
// and turns gold with "3 IN A ROW" while he keeps getting them right (the family app's colours: violet is the app, gold
// is a win; never green). Transform and opacity only, on the UI thread.

import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";

const H = 20;

export function Bar3D({ value, run, hot }: { value: number; run: number; hot: boolean }) {
  const [w, setW] = useState(0);
  const v = useSharedValue(value);
  const gold = useSharedValue(hot ? 1 : 0);
  const glint = useSharedValue(-1);
  const tag = useSharedValue(0);
  useEffect(() => {
    if (value > v.get() + 0.001) glint.set(withSequence(withTiming(-1, { duration: 0 }), withTiming(1.4, { duration: 720, easing: Easing.out(Easing.quad) })));
    v.set(withSpring(value, { damping: 14, stiffness: 120, mass: 0.9 }));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    gold.set(withTiming(hot ? 1 : 0, { duration: 380 }));
    tag.set(hot ? withSequence(withTiming(0, { duration: 0 }), withSpring(1, { damping: 9, stiffness: 180 })) : withTiming(0, { duration: 200 }));
  }, [hot, run]); // eslint-disable-line react-hooks/exhaustive-deps

  const fill = useAnimatedStyle(() => ({
    width: Math.max(H, w * Math.min(1, Math.max(0, v.get()))),
    backgroundColor: interpolateColor(gold.get(), [0, 1], [C.brand, C.gold]),
    borderBottomColor: interpolateColor(gold.get(), [0, 1], [C.brand3, C.gold3d]),
  }));
  const shine = useAnimatedStyle(() => ({ opacity: 0.42 + 0.18 * gold.get() }));
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: glint.get() * w }], opacity: glint.get() > -1 && glint.get() < 1.3 ? 0.55 : 0 }));
  const pill = useAnimatedStyle(() => ({ opacity: tag.get(), transform: [{ translateY: (1 - tag.get()) * 8 }, { scale: 0.8 + 0.2 * tag.get() }] }));

  return (
    <View style={s.wrap} accessibilityRole="progressbar" accessibilityLabel="Level progress" testID="level-bar">
      <View style={s.track} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Animated.View style={[s.fill, fill]}>
          <Animated.View style={[s.shine, shine]} />
          <Animated.View style={[s.glint, sweep]} />
        </Animated.View>
      </View>
      <Animated.View style={[s.pill, pill]} pointerEvents="none">
        <Txt w="heavy" size={11.5} color={C.goldInk} style={{ letterSpacing: 1 }}>
          {run} IN A ROW
        </Txt>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, height: H + 6, justifyContent: "center" },
  track: { height: H, borderRadius: H / 2, backgroundColor: C.lav, borderBottomWidth: 3, borderBottomColor: "#d6cff8", overflow: "hidden" },
  fill: { height: H - 3, borderRadius: H / 2, borderBottomWidth: 3, overflow: "hidden" },
  shine: { position: "absolute", left: 8, right: 8, top: 3, height: 5, borderRadius: 3, backgroundColor: "#ffffff" },
  glint: { position: "absolute", top: 0, bottom: 0, width: 26, backgroundColor: "#ffffff", transform: [{ skewX: "-20deg" }] },
  pill: { position: "absolute", right: 0, top: -24, paddingHorizontal: 8, height: 20, borderRadius: 10, backgroundColor: C.goldSoft, borderWidth: 1, borderColor: C.goldHi, justifyContent: "center" },
});
