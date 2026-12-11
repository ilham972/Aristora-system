// The bottom bar (10 Dec 2026, his ask with two Telegram screenshots: "I don't want name ... just navigation icons ...
// push that navigation bar even below ... the pill ... make it even smoother ... same like that in a size wise"):
// Telegram's measures (ui/barLook.ts): 28 dp from each side, 58 dp tall, round ends, a 1-pixel outline and a short soft
// shadow, 25 dp above the screen's edge. Icons only, each page's own (ui/tabIcons.ts, made by scripts/tabIcons.py): the
// home page a house, the chat page two speech bubbles (his "like a Telegram chat page icon"), the leaderboard a podium
// (his "don't use that cup icon"), the profile page his own photo (it left the top row). One black pill (his black
// chips, kept: "that's what feel like we are switching") slides to the chosen page on the UI thread, stretching a
// little on its way; each icon is filled white while the pill is under it and an outline elsewhere, so an icon is never
// lost on the pill or the white. The pages slide with it (main/tabMotion.tsx). Under the bar the page fades away
// (Telegram's fade: clear above the bar, about 80 % hidden below it). The chat page's number on its icon.

import { useEffect, useRef } from "react";
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import type { TabMotion } from "../main/tabMotion";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { Face } from "../chat/parts";
import { BAR_H, barBottom, barFade, barSide, PILL_H, PILL_IN, pillStretch, pillWidth, type TabId } from "./barLook";
import { Txt } from "./kit";
import { TAB_ICONS } from "./tabIcons";
import { C } from "./theme";

export type { TabId };

/** What each page is called to TalkBack and the run-throughs (the bar itself shows no words). */
const NAME: Record<TabId, string> = { home: "Home", chat: "Chat", leaderboard: "Leaderboard", profile: "Profile" };
const ICON = 27;
const PHOTO = 29;

type Props = {
  tab: TabId;
  /** The pages in the bar, left to right (barTabs). */
  tabs: TabId[];
  /** The chat page's number (chatsCount). */
  count: number;
  /** His photo and name, for the profile page's icon. */
  pic?: string | null;
  name: string;
  m: TabMotion;
  onTab: (t: TabId) => void;
};

export function TabBar({ tab, tabs, count, pic, name, m, onTab }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const side = barSide(width);
  const pw = pillWidth(tabs.length, width - 2 * side);
  const fade = barFade(insets.bottom);
  const pill = useAnimatedStyle(() => {
    const at = m.pill.get();
    const k = pillStretch(at, m.pillFrom.get(), m.pillTo.get());
    return { transform: [{ translateX: PILL_IN + at * pw }, { scaleX: k }, { scaleY: 1 - (k - 1) * 0.4 }] };
  });
  return (
    <>
      <View pointerEvents="none" style={[s.fade, { height: fade.height, backgroundImage: fade.image }]} testID="tabbar-fade" />
      <View style={[s.bar, { left: side, right: side, bottom: barBottom(insets.bottom) }]} accessibilityRole="tablist" testID="tabbar">
        <Animated.View pointerEvents="none" style={[s.pill, { width: pw }, pill]} />
        {tabs.map((t, i) => (
          <Tab
            key={t}
            id={t}
            slot={i}
            active={tab === t}
            count={t === "chat" ? count : 0}
            pic={pic}
            name={name}
            at={m.pill}
            onPress={() => {
              if (tab !== t) {
                feel.tap();
                sound("tap");
              }
              // The page he is on: its own decides (the chat page back to its top, the home page its map again...).
              onTab(t);
            }}
          />
        ))}
      </View>
    </>
  );
}

function Tab(props: { id: TabId; slot: number; active: boolean; count: number; pic?: string | null; name: string; at: SharedValue<number>; onPress: () => void }) {
  const { id, slot, at } = props;
  const pop = useSharedValue(1);
  // Chosen: a small pop as the pill arrives (not when the app opens on it).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    if (props.active) pop.set(withSequence(withTiming(0.84, { duration: 70 }), withSpring(1, { damping: 9, stiffness: 340 })));
  }, [props.active, pop]);
  // How much of the pill is under this icon (1 = all of it): the filled white icon shows that much, the outline the rest.
  const on = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(at.get() - slot) * 1.6), transform: [{ scale: pop.get() }] }));
  const off = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.abs(at.get() - slot) * 1.6), transform: [{ scale: pop.get() }] }));
  const ring = useAnimatedStyle(() => {
    const k = Math.max(0, 1 - Math.abs(at.get() - slot) * 1.6);
    return { opacity: k, transform: [{ scale: pop.get() * (1 + 0.06 * k) }] };
  });
  const photo = useAnimatedStyle(() => {
    const k = Math.max(0, 1 - Math.abs(at.get() - slot) * 1.6);
    return { transform: [{ scale: pop.get() * (1 + 0.06 * k) }] };
  });
  return (
    <Pressable
      onPress={props.onPress}
      style={s.tab}
      accessibilityRole="tab"
      accessibilityLabel={props.count > 0 ? `${NAME[id]}: ${props.count} new` : NAME[id]}
      accessibilityState={{ selected: props.active }}
      testID={`tab-${id}`}
    >
      {id === "profile" ? (
        <View style={s.photoBox}>
          <Animated.View style={[s.photoRing, ring]} />
          <Animated.View style={photo}>
            <Face name={props.name || "?"} pic={props.pic} size={PHOTO} />
          </Animated.View>
        </View>
      ) : (
        <View style={s.icon}>
          <Animated.View style={[StyleSheet.absoluteFill, off]}>
            <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
              <Path d={TAB_ICONS[id].off} fill={C.ink} fillRule="evenodd" />
            </Svg>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, on]}>
            <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
              <Path d={TAB_ICONS[id].on} fill="#ffffff" fillRule="evenodd" />
            </Svg>
          </Animated.View>
        </View>
      )}
      {props.count > 0 && (
        <View style={s.count} pointerEvents="none">
          <Txt w="heavy" size={11} color="#ffffff">
            {props.count > 9 ? "9+" : props.count}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

// Telegram's outline is one light pixel; its shadow sits mostly under the bar, short and soft. Android draws such a
// shadow from Android 9 (API 28, boxShadow); older phones get the platform's own soft shadow instead.
const SHADOW =
  Platform.OS === "android" && typeof Platform.Version === "number" && Platform.Version < 28
    ? { elevation: 3, shadowColor: "#281e6e" }
    : { boxShadow: "0px 1.2px 3.5px rgba(28, 26, 58, 0.13)" };

const s = StyleSheet.create({
  fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
  bar: {
    position: "absolute",
    height: BAR_H,
    flexDirection: "row",
    paddingHorizontal: PILL_IN,
    borderRadius: BAR_H / 2,
    backgroundColor: "#ffffff",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(28, 26, 58, 0.085)",
    ...SHADOW,
  },
  pill: { position: "absolute", left: 0, top: PILL_IN - StyleSheet.hairlineWidth, height: PILL_H, borderRadius: PILL_H / 2, backgroundColor: C.ink },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
  icon: { width: ICON, height: ICON },
  photoBox: { width: PHOTO + 6, height: PHOTO + 6, alignItems: "center", justifyContent: "center" },
  photoRing: { position: "absolute", width: PHOTO + 5, height: PHOTO + 5, borderRadius: (PHOTO + 5) / 2, backgroundColor: "#ffffff" },
  count: {
    position: "absolute",
    top: 8,
    left: "52%",
    minWidth: 19,
    height: 19,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: C.gem,
    borderWidth: 2,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
});
