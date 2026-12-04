// The owl's bubble and his keys in a lesson (4 Dec 2026).
// - Words: the line's pieces (lib/lessonCore.ts parseLine: maths in digits as one piece, never broken), each lit as the
//   voice reaches it (its word times), the one being said on a lavender pill. One clock on the UI thread drives them
//   all: opacity only.
// - Pad: digits in two rows of six (thumb-sized on a 360-point phone), ⌫, and only the keys his answer needs (n + − ( )
//   . /): a minus sign appears for a negative answer, n for a general term.
// - Chips: 2 to 4 choices.

import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import type { Piece } from "./core";

export function Words({ pieces, at, end, clock, size = 19 }: { pieces: Piece[]; at: number[]; end: number[]; clock: SharedValue<number>; size?: number }) {
  return (
    <View style={s.words} accessibilityRole="text" accessibilityLabel={pieces.map((p) => p.t).join(" ")}>
      {pieces.map((p, i) => (
        <Word key={i} t={p.t} a={at[i] ?? 0} b={end[i] ?? at[i] ?? 0} clock={clock} size={size} />
      ))}
    </View>
  );
}

function Word({ t, a, b, clock, size }: { t: string; a: number; b: number; clock: SharedValue<number>; size: number }) {
  const lit = useAnimatedStyle(() => ({ opacity: interpolate(clock.get(), [a - 0.1, a + 0.04], [0.32, 1], Extrapolation.CLAMP) }));
  const now = useAnimatedStyle(() => {
    const c = clock.get();
    return { opacity: c >= a - 0.04 && c < Math.max(b, a + 0.18) ? 1 : 0 };
  });
  return (
    <View>
      <Animated.View pointerEvents="none" style={[s.now, now]} />
      <Animated.View style={lit}>
        <Txt w="semi" size={size} color={C.ink} style={{ lineHeight: Math.round(size * 1.45) }}>
          {t.replace(/-/g, "−")}
        </Txt>
      </Animated.View>
    </View>
  );
}

// ---- The pad ----

function Key({ label, onPress, wide = false, dim = false, testID }: { label: string; onPress: () => void; wide?: boolean; dim?: boolean; testID?: string }) {
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * 3 }] }));
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label === "⌫" ? "Delete" : label}
      disabled={dim}
      onPressIn={() => {
        down.set(withTiming(1, { duration: 50 }));
        feel.tap();
        sound("key");
      }}
      onPressOut={() => down.set(withSpring(0, { damping: 14, stiffness: 420 }))}
      onPress={onPress}
      style={[s.key, wide && s.keyWide, dim && s.dim]}
    >
      <View style={s.keyEdge} />
      <Animated.View style={[s.keyFace, face]}>
        <Txt w="heavy" size={label.length > 1 ? 18 : 22} color={label === "⌫" ? C.ink2 : C.ink}>
          {label === "-" ? "−" : label}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

/** Digits in two rows of six (1–5 ⌫, 6–0 and a first extra key), the other extra keys in a third row. */
export function Pad({ extra, onKey, off = false }: { extra: string[]; onKey: (k: string) => void; off?: boolean }) {
  const rest = extra.slice(1);
  return (
    <View style={s.pad} testID="pad">
      <View style={s.padRow}>
        {["1", "2", "3", "4", "5"].map((k) => (
          <Key key={k} label={k} onPress={() => onKey(k)} dim={off} testID={`key-${k}`} />
        ))}
        <Key label="⌫" onPress={() => onKey("⌫")} dim={off} testID="key-back" />
      </View>
      <View style={s.padRow}>
        {["6", "7", "8", "9", "0"].map((k) => (
          <Key key={k} label={k} onPress={() => onKey(k)} dim={off} testID={`key-${k}`} />
        ))}
        {extra[0] !== undefined ? <Key label={extra[0]} onPress={() => onKey(extra[0])} dim={off} testID={`key-${extra[0]}`} /> : <View style={s.key} />}
      </View>
      {rest.length > 0 && (
        <View style={s.padRow}>
          {rest.map((k) => (
            <Key key={k} label={k} onPress={() => onKey(k)} dim={off} testID={`key-${k}`} />
          ))}
        </View>
      )}
    </View>
  );
}

/** Chips for a pick: one chosen (violet), then blue if right, rose if wrong. */
export function Chips({ opts, pick, mark, onPick, off = false }: { opts: string[]; pick: number | null; mark?: "ok" | "no"; onPick: (i: number) => void; off?: boolean }) {
  return (
    <View style={s.chips} testID="chips">
      {opts.map((o, i) => {
        const on = pick === i;
        const look = on ? (mark === "ok" ? s.chipOk : mark === "no" ? s.chipNo : s.chipOn) : null;
        return (
          <Pressable
            key={i}
            testID={`chip-${i}`}
            accessibilityRole="button"
            accessibilityLabel={o}
            disabled={off}
            onPress={() => {
              feel.tap();
              sound("tap");
              onPick(i);
            }}
            style={[s.chip, look, off && !on && s.dim]}
          >
            <Txt w="heavy" size={18} color={on ? (mark === "ok" ? C.rightInk : mark === "no" ? C.wrongInk : C.brand) : C.ink}>
              {o.replace(/-/g, "−")}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  words: { flexDirection: "row", flexWrap: "wrap", columnGap: 5, rowGap: 0 },
  now: { position: "absolute", left: -3, right: -3, top: 2, bottom: 0, borderRadius: 8, backgroundColor: C.lav },
  pad: { gap: 7, alignSelf: "stretch" },
  padRow: { flexDirection: "row", gap: 7, justifyContent: "center" },
  key: { flex: 1, maxWidth: 62, height: 50 },
  keyWide: { maxWidth: 90 },
  keyEdge: { position: "absolute", left: 0, right: 0, top: 4, height: 46, borderRadius: 12, backgroundColor: C.line2 },
  keyFace: { height: 46, borderRadius: 12, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line },
  dim: { opacity: 0.45 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" },
  chip: { minWidth: 92, paddingHorizontal: 18, height: 50, borderRadius: 16, borderWidth: 2, borderBottomWidth: 5, borderColor: C.line2, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  chipOn: { borderColor: C.brand, backgroundColor: C.brandSoft },
  chipOk: { borderColor: C.right, backgroundColor: C.rightSoft },
  chipNo: { borderColor: C.wrong, backgroundColor: C.wrongSoft },
});
