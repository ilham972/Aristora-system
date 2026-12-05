// The Level's pad, native (5 Dec 2026): the family app's own keys in their places (logic.ts NUM_KEYS, exprKeys: a box of
// numbers, or one in letters with n, + and brackets, an equation's "=", a power's □ⁿ), our 3D keys, a tick and a buzz on
// every key. The last key moves on: → to his next box, "Check" on the question's last one.

import { Pressable, StyleSheet, View } from "react-native";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import type { Box } from "../../../convex/lib/phone";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { KEY_LABEL, keysOf } from "./logic";

type Props = { box: Box | null; go: "next" | "check" | "busy"; onKey: (k: string) => void };

export function Pad({ box, go, onKey }: Props) {
  const keys = keysOf(box);
  const body = keys.slice(0, -1);
  const rows: string[][] = [];
  for (let i = 0; i < body.length; i += 4) rows.push(body.slice(i, i + 4));
  // → shares the last row when there is room, else it has a row of its own (an equation's "=", a power's □ⁿ).
  const last = rows[rows.length - 1];
  const own = !last || last.length === 4;
  return (
    <View style={s.pad} testID="level-pad">
      {rows.map((r, i) => (
        <View key={i} style={s.row}>
          {r.map((k) => (
            <Key key={k} k={k} off={!box} onKey={onKey} />
          ))}
          {i === rows.length - 1 && !own && <Go go={go} onKey={onKey} flex={4 - r.length} />}
        </View>
      ))}
      {own && (
        <View style={s.row}>
          <Go go={go} onKey={onKey} flex={4} />
        </View>
      )}
    </View>
  );
}

function Key({ k, off, onKey }: { k: string; off: boolean; onKey: (k: string) => void }) {
  const digit = /^\d$/.test(k);
  const del = k === "⌫";
  const label = KEY_LABEL[k] ?? k;
  const letter = /^[a-z]$/i.test(k);
  return (
    <Pressable
      onPress={() => {
        if (off) return;
        feel.tap();
        sound("key");
        onKey(k);
      }}
      style={({ pressed }) => [s.key, digit ? s.digit : del ? s.del : s.op, off && s.off, pressed && !off && s.down]}
      accessibilityRole="button"
      accessibilityLabel={del ? "Delete" : k === " " ? "Space" : k === "^2" ? "squared" : k === "^" ? "power" : k}
      accessibilityState={{ disabled: off }}
      testID={`key-${k}`}
    >
      <Txt w="heavy" size={digit ? 24 : 21} color={off ? C.ink3 : del ? C.wrongInk : digit ? C.ink : C.brand2} style={letter ? s.letter : undefined}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Go({ go, onKey, flex }: { go: Props["go"]; onKey: (k: string) => void; flex: number }) {
  const check = go !== "next";
  return (
    <Pressable
      onPress={() => {
        if (go === "busy") return;
        feel.tap();
        sound(check ? "tap" : "key");
        onKey("→");
      }}
      style={({ pressed }) => [s.key, s.go, check && s.check, { flex }, pressed && s.down]}
      accessibilityRole="button"
      accessibilityLabel={check ? "Check" : "Next box"}
      testID="level-go"
    >
      <Txt w="heavy" size={check ? 20 : 24} color={check ? C.goldInk : "#ffffff"} style={{ letterSpacing: check ? 1 : 0 }}>
        {go === "busy" ? "…" : check ? "CHECK" : "→"}
      </Txt>
    </Pressable>
  );
}

const KEY_H = 52;
const s = StyleSheet.create({
  pad: { gap: 8, paddingHorizontal: 12, paddingTop: 10 },
  row: { flexDirection: "row", gap: 8 },
  key: { flex: 1, height: KEY_H, borderRadius: 16, alignItems: "center", justifyContent: "center", borderBottomWidth: 4 },
  digit: { backgroundColor: "#ffffff", borderBottomColor: C.line2 },
  op: { backgroundColor: C.brandSoft, borderBottomColor: C.lav },
  del: { backgroundColor: C.wrongSoft, borderBottomColor: "#f7c9d4" },
  go: { backgroundColor: C.brand, borderBottomColor: C.brand3 },
  check: { backgroundColor: C.gold, borderBottomColor: C.gold3d },
  off: { opacity: 0.45 },
  down: { transform: [{ translateY: 3 }], borderBottomWidth: 1 },
  letter: { fontStyle: "italic", fontFamily: "serif" },
});
