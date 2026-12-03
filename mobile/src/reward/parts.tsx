// The reward moment's pieces (session 1's speed test): the score ring, the answer chips, the combo badge, the banner,
// the PERSONAL BEST tag. Each one moves on the UI thread (Reanimated, Skia); the moment's script is in Reveal.tsx.

import { Canvas, Group, Path, Skia } from "@shopify/react-native-skia";
import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { Txt } from "../ui/kit";
import { Roll } from "../ui/Roll";
import { C } from "../ui/theme";

// ---- The score ring: fills as the answers come, gold when it is full ----

export function ScoreRing({ size, fill, score, max }: { size: number; fill: SharedValue<number>; score: SharedValue<number>; max: number }) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const ring = useMemo(() => Skia.Path.Circle(size / 2, size / 2, r), [size, r]);
  const full = useAnimatedStyle(() => ({ opacity: fill.get() >= 0.999 ? 1 : 0, transform: [{ scale: fill.get() >= 0.999 ? 1 : 0.6 }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={{ width: size, height: size }}>
        <Group origin={{ x: size / 2, y: size / 2 }} transform={[{ rotate: -Math.PI / 2 }]}>
          <Path path={ring} style="stroke" strokeWidth={stroke} color={C.lav} />
          <Path path={ring} style="stroke" strokeWidth={stroke} strokeCap="round" color={C.brand} start={0} end={fill} />
        </Group>
      </Canvas>
      <Animated.View style={[StyleSheet.absoluteFill, s.ringGlow, { borderRadius: size / 2 }, full]} pointerEvents="none" />
      <View style={[StyleSheet.absoluteFill, s.center]} pointerEvents="none">
        <View style={s.scoreRow}>
          <Roll value={score} digits={String(max).length} size={44} color={C.ink} />
          <Txt w="bold" size={18} color={C.ink3} style={{ marginLeft: 2, marginTop: 14 }}>
            /{max}
          </Txt>
        </View>
        <Txt w="semi" size={12} color={C.ink2}>
          marks
        </Txt>
      </View>
    </View>
  );
}

// ---- One answer's chip: grey, then a flip to its colour ----
// 1 right (blue ✓) · 2 wrong (rose ✗) · 3 part of its marks (gold ½) · 4 the teacher marks it (grey ✎) · 5 free (gold 🎁)

export type ChipState = 0 | 1 | 2 | 3 | 4 | 5;
const TINT: Record<Exclude<ChipState, 0>, string> = { 1: C.right, 2: C.wrong, 3: C.gold, 4: C.ink3, 5: C.gold };
const MARK: Record<Exclude<ChipState, 0>, string> = { 1: "✓", 2: "✗", 3: "½", 4: "✎", 5: "🎁" };

export function Chip({ n, state, size = 28 }: { n: number; state: ChipState; size?: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (state === 0) p.set(0);
    else p.set(withSpring(1, { damping: 9, stiffness: 260, mass: 0.7 }));
  }, [state, p]);
  const tint = state === 0 ? C.line2 : TINT[state];
  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(Math.min(1, p.get()), [0, 1], ["#ffffff", tint]),
    borderColor: interpolateColor(Math.min(1, p.get()), [0, 1], [C.line2, tint]),
    transform: [{ perspective: 300 }, { scale: interpolate(p.get(), [0, 0.5, 1], [1, 1.25, 1]) }, { rotateY: `${interpolate(p.get(), [0, 1], [0, 360])}deg` }],
  }));
  const mark = useAnimatedStyle(() => ({ opacity: p.get() > 0.4 ? 1 : 0 }));
  const num = useAnimatedStyle(() => ({ opacity: p.get() > 0.4 ? 0 : 1 }));
  return (
    <Animated.View style={[s.chip, { width: size, height: size, borderRadius: size / 2 }, box]}>
      <Animated.View style={[StyleSheet.absoluteFill, s.center, num]}>
        <Txt w="bold" size={size * 0.46} color={C.ink3}>
          {n}
        </Txt>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, s.center, mark]}>
        <Txt w="heavy" size={size * 0.6} color={state === 3 || state === 5 ? C.goldInk : "#ffffff"}>
          {state === 0 ? "" : MARK[state]}
        </Txt>
      </Animated.View>
    </Animated.View>
  );
}

// ---- The combo badge: "4 in a row!", bigger and hotter with every one ----

export function Combo({ run }: { run: number }) {
  const shown = run >= 3;
  const pop = useSharedValue(0);
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!shown) {
      pop.set(withTiming(0, { duration: 180 }));
      return;
    }
    pop.set(withSequence(withTiming(1.35, { duration: 110 }), withSpring(1, { damping: 7, stiffness: 300 })));
    shake.set(withSequence(withTiming(-1, { duration: 50 }), withTiming(1, { duration: 70 }), withTiming(-0.6, { duration: 60 }), withTiming(0, { duration: 60 })));
  }, [run, shown, pop, shake]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.get()),
    transform: [{ scale: pop.get() * (1 + Math.min(run, 10) * 0.035) }, { rotate: `${shake.get() * 7 - 4}deg` }],
  }));
  const hot = run >= 6;
  return (
    <Animated.View style={[s.combo, { backgroundColor: hot ? C.flame : C.gold }, style]} pointerEvents="none">
      <Txt w="heavy" size={15} color={hot ? "#ffffff" : C.goldInk}>
        {run} in a row!
      </Txt>
    </Animated.View>
  );
}

// ---- The banner: LEVEL COMPLETE (or PERFECT), sliding up ----

export function Banner({ shown, perfect, xp, note }: { shown: SharedValue<number>; perfect: boolean; xp: number; note?: string | null }) {
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: interpolate(shown.get(), [0, 1], [40, 0]) }, { scale: interpolate(shown.get(), [0, 1], [0.9, 1]) }],
  }));
  return (
    <Animated.View style={[s.banner, style]}>
      <Txt w="heavy" size={13} color={perfect ? C.gold : C.brandMid} style={{ letterSpacing: 2 }}>
        {perfect ? "PERFECT!" : "LEVEL COMPLETE"}
      </Txt>
      <Txt w="heavy" size={26} color="#ffffff">
        +{xp} XP
      </Txt>
      {note ? (
        <Txt w="semi" size={13} color={C.brandMid}>
          {note}
        </Txt>
      ) : null}
    </Animated.View>
  );
}

// ---- PERSONAL BEST: a gold tag that slams in, a shine sweeping across it ----

export function Best({ shown, words = "PERSONAL BEST" }: { shown: SharedValue<number>; words?: string }) {
  const sweep = useSharedValue(0);
  useAnimatedReaction(
    () => shown.get() > 0.98,
    (landed, before) => {
      if (landed && !before) sweep.set(withDelay(120, withTiming(1, { duration: 700, easing: Easing.inOut(Easing.cubic) })));
      if (!landed) sweep.set(0);
    },
  );
  const style = useAnimatedStyle(() => ({
    opacity: shown.get() > 0.01 ? 1 : 0,
    transform: [{ scale: interpolate(shown.get(), [0, 1], [2.2, 1]) }, { rotate: `${interpolate(shown.get(), [0, 1], [-14, -4])}deg` }],
  }));
  const shine = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(sweep.get(), [0, 1], [-80, 220]) }, { rotate: "20deg" }] }));
  return (
    <Animated.View style={[s.best, style]} pointerEvents="none">
      <Animated.View style={[s.shine, shine]} />
      <Txt w="heavy" size={15} color={C.goldInk} style={{ letterSpacing: 1.5 }}>
        {words}
      </Txt>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  scoreRow: { flexDirection: "row", alignItems: "flex-start" },
  ringGlow: { borderWidth: 6, borderColor: C.gold, opacity: 0 },
  chip: { borderWidth: 2, overflow: "hidden" },
  combo: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16 },
  banner: { alignItems: "center", backgroundColor: C.brand, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 26, borderBottomWidth: 5, borderBottomColor: C.brand3 },
  best: { overflow: "hidden", backgroundColor: C.gold, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 7, borderBottomWidth: 4, borderBottomColor: C.gold3d },
  shine: { position: "absolute", top: -20, bottom: -20, width: 26, backgroundColor: "rgba(255,255,255,0.65)" },
});
