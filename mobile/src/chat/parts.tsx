// The Us hub's small pieces, in the app's own look (his answer, 4 Dec 2026: "Today's look": the lavender page, white
// cards, ARISTORA's violet headers with rounded bottoms): a face (his photo, or his letter on his own colour), the grade
// chip and the teacher's tag, a screen's violet header, a round button, a chip, a sheet from the bottom, an empty state.

import type { ReactNode } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { Icon, type IconName } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { picOf } from "./pics";

/** A tap's touch: the soft tick and the buzz every button of the app has. */
export function tick(): void {
  feel.tap();
  sound("tap");
}

// ---- faces ----

const HUES = [250, 272, 296, 322, 345, 12, 28, 196, 214];
/** His own colour (the family app's hueOf: the same name, the same colour on both apps). */
export function hueOf(name: string): number {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return HUES[h % HUES.length];
}

/** A face: his photo (by its key), else his first letter on his own colour. A teacher's has a violet ring. */
export function Face({ name, pic, size = 40, tch = false, ring }: { name: string; pic?: string | null; size?: number; tch?: boolean; ring?: string }) {
  const url = picOf(pic);
  const h = hueOf(name);
  const edge = tch ? C.brand : ring;
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: `hsl(${h + 10}, 74%, 64%)`, alignItems: "center", justifyContent: "center", overflow: "hidden" }, edge ? { borderWidth: 2, borderColor: edge } : null]}>
      {url ? (
        <Image source={{ uri: url }} style={{ width: size, height: size }} fadeDuration={0} />
      ) : (
        <Txt w="heavy" size={Math.round(size * 0.44)} color="#ffffff">
          {(name.trim()[0] ?? "?").toUpperCase()}
        </Txt>
      )}
    </View>
  );
}

/** A student's grade, small, beside his name. */
export function GChip({ g }: { g: number }) {
  return (
    <View style={s.gchip}>
      <Txt w="heavy" size={11} color={C.brand}>
        {g}
      </Txt>
    </View>
  );
}

/** "ஆசிரியர்" beside a teacher's name. */
export function TchTag() {
  return (
    <View style={s.tch}>
      <Txt w="bold" size={10.5} color="#ffffff">
        ஆசிரியர்
      </Txt>
    </View>
  );
}

// ---- the header of a screen in the hub ----

/** A round button on the violet header (Back, a tool). */
export function Round({ icon, label, onPress, glyph }: { icon?: IconName; glyph?: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [s.round, pressed && { transform: [{ scale: 0.92 }] }]}
      hitSlop={6}
    >
      {icon ? (
        <Icon name={icon} size={20} color={C.ink} />
      ) : (
        <Txt w="heavy" size={18} color={C.ink}>
          {glyph}
        </Txt>
      )}
    </Pressable>
  );
}

/** A screen's violet header with its rounded bottom: Back, its picture and title, a line under it, tools on the right. */
/**
 * A room's head (8 Dec 2026, his "I don't like that purple color ... in the above ... please remove that"): white, as
 * the skeleton drew it: ‹, the room's sign, its name and one line, what it offers on the right, a thin line under it.
 */
export function Head({ title, sub, onBack, face, right, children }: { title: string; sub?: string; onBack: () => void; face?: ReactNode; right?: ReactNode; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.head, { paddingTop: insets.top + 4 }]}>
      <View style={s.headRow}>
        <Pressable testID="head-back" accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (tick(), onBack())} style={s.back}>
          <Icon name="back" size={24} color={C.ink} />
        </Pressable>
        {face}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt w="heavy" size={17} numberOfLines={1}>
            {title}
          </Txt>
          {!!sub && (
            <Txt size={12.5} color={C.ink2} numberOfLines={1}>
              {sub}
            </Txt>
          )}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

/** A plain magnifier for a search box (the icon set's "zoom" has a plus: that one zooms). */
export function SearchGlyph({ size = 19, color = C.ink3 }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={10.5} cy={10.5} r={6.5} stroke={color} strokeWidth={2.4} />
      <Path d="M15.6 15.6 L20.5 20.5" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}

/** A room's sign in its head and on the list: a rounded square (a place; a circle is a person). */
export function Sign({ glyph, size = 38 }: { glyph: ReactNode; size?: number }) {
  return <View style={[s.sign, { width: size, height: size, borderRadius: size * 0.32 }]}>{typeof glyph === "string" ? <Txt size={size * 0.5}>{glyph}</Txt> : glyph}</View>;
}

// ---- chips, counts, sheets, empty ----

/** A chip that filters a list (one picked at a time). */
export function Chip({ label, on, onPress, n }: { label: string; on: boolean; onPress: () => void; n?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={() => {
        if (on) return;
        tick();
        onPress();
      }}
      style={[s.chip, on && s.chipOn]}
    >
      <Txt w="heavy" size={13.5} color={on ? "#ffffff" : C.ink2} numberOfLines={1}>
        {label}
      </Txt>
      {!!n && (
        <View style={[s.chipN, on && { backgroundColor: "#ffffff" }]}>
          <Txt w="heavy" size={10.5} color={on ? C.brand : "#ffffff"}>
            {n > 20 ? "20+" : n}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/** The honest red number (only what is for him), or a dot when only chatter is new. */
export function Badge({ n, dot, style }: { n: number; dot?: boolean; style?: StyleProp<ViewStyle> }) {
  if (n > 0)
    return (
      <View style={[s.badge, style]}>
        <Txt w="heavy" size={11} color="#ffffff">
          {n > 20 ? "20+" : n}
        </Txt>
      </View>
    );
  if (dot) return <View style={[s.dot, style]} />;
  return null;
}

/** A sheet from the bottom: a title, a line under it, its content; the phone's Back or a tap outside closes it. */
export function Sheet({ title, sub, onClose, children, scroll = true }: { title: string; sub?: string; onClose: () => void; children: ReactNode; scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={s.veil} onPress={onClose} accessibilityLabel="Close" />
      <View style={[s.sheet, { paddingBottom: insets.bottom + 14 }]}>
        <View style={s.grip} />
        <View style={s.sheetHead}>
          <View style={{ flex: 1 }}>
            <Txt w="heavy" size={19}>
              {title}
            </Txt>
            {!!sub && (
              <Txt size={13.5} color={C.ink2} style={{ marginTop: 2 }}>
                {sub}
              </Txt>
            )}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={s.sheetX}>
            <Icon name="close" size={18} color={C.ink2} />
          </Pressable>
        </View>
        {scroll ? <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 520 }}>{children}</ScrollView> : children}
      </View>
    </Modal>
  );
}

/** Nothing here yet: a short line (and what to do). */
export function Empty({ text, emoji = "🦉" }: { text: string; emoji?: string }) {
  return (
    <View style={s.empty}>
      <Txt size={34}>{emoji}</Txt>
      <Txt w="semi" size={14.5} color={C.ink2} style={{ textAlign: "center" }}>
        {text}
      </Txt>
    </View>
  );
}

const s = StyleSheet.create({
  gchip: { minWidth: 20, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  tch: { height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  // A round button on a white head or a sheet (8 Dec 2026: the heads are white now).
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.lav, alignItems: "center", justifyContent: "center" },
  head: { backgroundColor: "#ffffff", paddingHorizontal: 6, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  headRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
  back: { width: 38, height: 44, alignItems: "center", justifyContent: "center" },
  sign: { backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  // Us's chip (UsPage.tsx), the chosen one black (his choice, 5 Dec 2026): Members on the Chats tab use it (6 Dec 2026).
  chip: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 13, borderRadius: 17, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.line2 },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipN: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: C.wrong, alignItems: "center", justifyContent: "center" },
  badge: { minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: C.wrong, borderWidth: 2, borderColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: "#ffffff", borderWidth: 2, borderColor: C.brand2 },
  veil: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(28,26,58,0.45)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "#ffffff", borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 16, paddingTop: 8 },
  grip: { alignSelf: "center", width: 42, height: 5, borderRadius: 3, backgroundColor: C.line2, marginBottom: 8 },
  sheetHead: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 10 },
  sheetX: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", gap: 8, paddingVertical: 28, paddingHorizontal: 22 },
});

/** His coins: the family app's gold coin (src/family/ui.tsx Coin), drawn the same. */
export function Coin({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={10.5} fill={C.gold3d} />
      <Circle cx={12} cy={11} r={9} fill={C.gold} />
      <Circle cx={12} cy={11} r={6} fill="none" stroke={C.gold3d} strokeWidth={1.6} opacity={0.55} />
      <Path d="M7.2 8.4a5.6 5.6 0 0 1 4-2.9" fill="none" stroke={C.goldHi} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
