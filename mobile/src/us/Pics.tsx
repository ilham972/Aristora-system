// Photos in a message or a line (the family app's Pics): the small copies in the list; a tap = the big one full
// screen, where two fingers (or a double tap) zoom and a finger moves it; the page itself never zooms.

import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { UsPic } from "../../../convex/lib/us";
import { Icon } from "../ui/Icon";
import { C } from "../ui/theme";
import { tick } from "./parts";

/** One or two photos, as wide as they may be in a bubble or a card. */
export function Pics({ ph, max = 236 }: { ph: UsPic[]; max?: number }) {
  const [open, setOpen] = useState<UsPic | null>(null);
  const two = ph.length > 1;
  return (
    <View style={s.row}>
      {ph.map((p) => {
        const w = two ? (max - 6) / 2 : max;
        const h = Math.min(two ? w : 300, Math.max(90, (w * p.h) / Math.max(1, p.w)));
        return (
          <Pressable
            key={p.s}
            accessibilityRole="imagebutton"
            accessibilityLabel="Photo"
            onPress={() => {
              tick();
              setOpen(p);
            }}
          >
            <Image source={{ uri: p.s }} style={[s.thumb, { width: w, height: h }]} resizeMode="cover" />
          </Pressable>
        );
      })}
      {open && <Viewer uri={open.b} w={open.w} h={open.h} onClose={() => setOpen(null)} />}
    </View>
  );
}

/** A photo full screen: pinch or double tap to zoom, a finger to move it; ✕ or the phone's Back closes it. */
export function Viewer({ uri, w, h, onClose }: { uri: string; w: number; h: number; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(1);
  const kept = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const reset = () => {
    "worklet";
    scale.set(withTiming(1));
    kept.set(1);
    tx.set(withTiming(0));
    ty.set(withTiming(0));
    sx.set(0);
    sy.set(0);
  };
  const pinch = usePinchGesture({
    onUpdate: (e) => {
      "worklet";
      scale.set(Math.min(5, Math.max(1, kept.get() * e.scale)));
    },
    onDeactivate: () => {
      "worklet";
      kept.set(scale.get());
      if (scale.get() < 1.05) reset();
    },
  });
  const pan = usePanGesture({
    onUpdate: (e) => {
      "worklet";
      if (kept.get() <= 1 && scale.get() <= 1) return;
      tx.set(sx.get() + e.translationX);
      ty.set(sy.get() + e.translationY);
    },
    onDeactivate: () => {
      "worklet";
      sx.set(tx.get());
      sy.set(ty.get());
    },
  });
  const twice = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      "worklet";
      if (kept.get() > 1) reset();
      else {
        scale.set(withTiming(2.5));
        kept.set(2.5);
      }
    },
  });
  const all = useSimultaneousGestures(pinch, pan, twice);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: scale.get() }] }));
  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={s.full}>
        <GestureDetector gesture={all}>
          <Animated.View style={[s.full, s.center]} collapsable={false}>
            <Animated.Image source={{ uri }} style={[{ width: "100%", aspectRatio: w / Math.max(1, h) }, moved]} resizeMode="contain" />
          </Animated.View>
        </GestureDetector>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[s.x, { top: insets.top + 10 }]} hitSlop={8}>
          <Icon name="close" size={22} color="#ffffff" />
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 6, marginTop: 6 },
  thumb: { borderRadius: 14, backgroundColor: C.lav },
  full: { flex: 1, backgroundColor: "#0d0b1f" },
  center: { alignItems: "center", justifyContent: "center" },
  x: { position: "absolute", right: 14, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
});
