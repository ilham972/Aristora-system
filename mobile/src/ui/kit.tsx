// The small pieces every screen uses: text in our font, a button that presses down like a real key (a 3D edge, a tick,
// a buzz), the flame (days in a row) and the gem (XP), and the pill that holds them in the top row.

import type { ReactNode } from "react";
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { C, FONT, W } from "./theme";

// ---- Text ----

type TxtProps = TextProps & { w?: keyof typeof W; size?: number; color?: string; style?: StyleProp<TextStyle> };

/** Text in the family app's font (Baloo Thambi 2: Tamil and Latin in one rhythm). */
export function Txt({ w = "body", size = 16, color = C.ink, style, ...rest }: TxtProps) {
  return <Text {...rest} allowFontScaling={false} style={[{ fontFamily: FONT, fontWeight: W[w], fontSize: size, color, includeFontPadding: false }, style]} />;
}

// ---- The 3D button ----

type Tone = "violet" | "gold" | "white" | "ghost" | "blue" | "rose";
const TONES: Record<Tone, { face: string; edge: string; ink: string }> = {
  violet: { face: C.brand, edge: C.brand3, ink: "#ffffff" },
  gold: { face: C.gold, edge: C.gold3d, ink: C.goldInk },
  white: { face: "#ffffff", edge: C.line2, ink: C.brand },
  ghost: { face: C.brandSoft, edge: C.lav, ink: C.brand },
  // A lesson's answer (4 Dec 2026): blue = right, rose = wrong (the family app's one meaning a colour).
  blue: { face: C.right, edge: C.rightInk, ink: "#ffffff" },
  rose: { face: C.wrong, edge: C.wrongInk, ink: "#ffffff" },
};
const EDGE = 5;

type PressProps = {
  label: string;
  onPress: () => void;
  tone?: Tone;
  disabled?: boolean;
  icon?: ReactNode;
  big?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** A button that takes him somewhere: the vibration only, no tick (12 Dec 2026, lib/feel.ts `nav`). */
  quiet?: boolean;
  /** The finger touched it (before it lifts): what it opens can get ready. */
  onPressIn?: () => void;
  /** What TalkBack says, for a button that is only an icon. */
  a11y?: string;
};

/** A button with a 3D edge: it sinks under the thumb (on the UI thread), with a soft tick and a buzz. */
export function Press({ label, onPress, tone = "violet", disabled = false, icon, big = false, style, testID, quiet = false, onPressIn, a11y }: PressProps) {
  const t = TONES[tone];
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * (EDGE - 1) }] }));
  const h = big ? 58 : 48;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={() => {
        down.set(withTiming(1, { duration: 60 }));
        if (quiet) feel.nav();
        else {
          feel.tap();
          sound("tap");
        }
        onPressIn?.();
      }}
      onPressOut={() => down.set(withSpring(0, { damping: 14, stiffness: 420 }))}
      onPress={onPress}
      style={[{ height: h + EDGE, opacity: disabled ? 0.45 : 1 }, style]}
    >
      <View style={[s.edge, { backgroundColor: t.edge, height: h, top: EDGE, borderRadius: big ? 20 : 16 }]} />
      <Animated.View style={[s.face, { backgroundColor: t.face, height: h, borderRadius: big ? 20 : 16 }, !label && s.only, face]}>
        {icon}
        {!!label && (
          <Txt w="heavy" size={big ? 20 : 17} color={t.ink} style={{ letterSpacing: 0.3 }}>
            {label}
          </Txt>
        )}
      </Animated.View>
    </Pressable>
  );
}

// ---- The flame and the gem (the family app's own icons: src/family/ui.tsx), as images ----
// Plain images, not Skia: every Skia canvas is its own GPU surface, and a screen full of small ones costs a cheap
// phone its smoothness. Skia is kept for what moves (the owl, the ring, the confetti).

const FLAME_IMG = require("../../assets/icons/flame.png") as number;
const FLAME_OUT_IMG = require("../../assets/icons/flame-out.png") as number;
const GEM_IMG = require("../../assets/icons/gem.png") as number;

/** Days in a row: an orange flame (grey when out). */
export function Flame({ size = 18, lit = true }: { size?: number; lit?: boolean }) {
  return <Image source={lit ? FLAME_IMG : FLAME_OUT_IMG} style={{ width: size, height: size }} fadeDuration={0} />;
}

/** XP: a pink gem. */
export function Gem({ size = 18 }: { size?: number }) {
  return <Image source={GEM_IMG} style={{ width: size, height: size }} fadeDuration={0} />;
}

const GEM_A = "M7 3.5h10l4.5 5.5L12 21 2.5 9z";
const GEM_B = "M2.5 9h19L12 21z";
const GEM_C = "M8.5 9 12 3.5 15.5 9 12 21z";

/** The gem's outline, for drawing many gems in one canvas (the XP that flies). */
export const GEM_PATHS = { a: GEM_A, b: GEM_B, c: GEM_C };

/** A pill in the top row (the flame, XP): white on violet, soft on white. */
export function Pill({ children, onViolet = false, style }: { children: ReactNode; onViolet?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.pill, onViolet ? s.pillOnViolet : s.pillOnWhite, style]}>{children}</View>;
}

const s = StyleSheet.create({
  edge: { position: "absolute", left: 0, right: 0 },
  face: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 18 },
  // An icon alone (the globe beside START): centred in a square.
  only: { paddingHorizontal: 0 },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 11, borderRadius: 17 },
  pillOnViolet: { backgroundColor: "rgba(255,255,255,0.16)" },
  pillOnWhite: { backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
});
