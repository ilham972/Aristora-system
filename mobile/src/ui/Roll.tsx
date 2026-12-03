// A number that rolls like a car's odometer: each digit is a strip of 0–9 that spins on the UI thread, the higher digit
// turning over exactly as the lower one passes 9 (XP counting up, the flame's days, the score). Give it a shared value
// and animate that value; nothing here runs on the app's JavaScript while it rolls.

import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { Txt } from "./kit";
import { C, type W } from "./theme";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

type Props = {
  value: SharedValue<number>;
  /** How many digit columns (the most the number will reach). */
  digits: number;
  size: number;
  color?: string;
  w?: keyof typeof W;
};

export function Roll({ value, digits, size, color = C.ink, w = "heavy" }: Props) {
  const h = Math.round(size * 1.18);
  const colW = Math.round(size * 0.6);
  return (
    <View style={[s.row, { height: h }]} accessibilityElementsHidden>
      {Array.from({ length: digits }, (_, k) => (
        <Column key={k} place={digits - 1 - k} value={value} h={h} colW={colW} size={size} color={color} w={w} />
      ))}
    </View>
  );
}

function Column(props: { place: number; value: SharedValue<number>; h: number; colW: number; size: number; color: string; w: keyof typeof W }) {
  const { place, value, h } = props;
  const style = useAnimatedStyle(() => {
    const v = Math.max(0, value.get());
    const unit = Math.pow(10, place);
    const d = Math.floor(v / unit) % 10;
    // The lower digits' last step before carrying turns this one over (an odometer).
    const below = v % unit;
    const frac = place === 0 ? v - Math.floor(v) : Math.min(1, Math.max(0, below - (unit - 1)));
    return { transform: [{ translateY: -(d + frac) * h }] };
  });
  // A leading zero takes no room: the column opens as the number reaches it.
  const box = useAnimatedStyle(() => {
    const unit = Math.pow(10, place);
    const v = Math.max(0, value.get());
    const open = place === 0 ? 1 : Math.min(1, Math.max(0, v - (unit - 1)));
    return { width: props.colW * open, opacity: open };
  });
  return (
    <Animated.View style={[{ height: h, overflow: "hidden" }, box]}>
      <Animated.View style={style}>
        {DIGITS.map((n, i) => (
          <View key={i} style={{ height: h, alignItems: "center", justifyContent: "center" }}>
            <Txt w={props.w} size={props.size} color={props.color}>
              {n}
            </Txt>
          </View>
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
});
