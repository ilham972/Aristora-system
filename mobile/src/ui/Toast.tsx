// A short word at the bottom, over everything (a locked Stage, "soon"): one at a time, gone by itself.

import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { Txt } from "./kit";
import { C } from "./theme";

let show: ((text: string) => void) | null = null;

export function toast(text: string): void {
  show?.(text);
}

export function ToastHost({ bottom }: { bottom: number }) {
  const [t, setT] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => {
    show = (text) => setT({ text, id: Date.now() });
    return () => {
      show = null;
    };
  }, []);
  useEffect(() => {
    if (!t) return;
    const h = setTimeout(() => setT(null), 2800);
    return () => clearTimeout(h);
  }, [t]);
  if (!t) return null;
  return (
    <Animated.View key={t.id} entering={FadeInDown.springify().damping(16)} exiting={FadeOutDown.duration(180)} style={[s.wrap, { bottom }]} pointerEvents="none" testID="toast">
      <View style={s.pill}>
        <Txt w="semi" size={14} color="#fff" style={s.text}>
          {t.text}
        </Txt>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 20, right: 20, alignItems: "center" },
  pill: { backgroundColor: C.ink, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 11, maxWidth: 360 },
  text: { textAlign: "center", lineHeight: 21 },
});
