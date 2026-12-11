// The bottom bar (10 Dec 2026, his ask with two Telegram screenshots: "I don't want name ... just navigation icons ...
// push that navigation bar even below ... the pill ... make it even smoother ... same like that in a size wise"):
// Telegram's measures (ui/barLook.ts): 28 dp from each side, 58 dp tall, round ends, a 1-pixel outline and a short soft
// shadow, 25 dp above the screen's edge. Icons only, each page's own (ui/tabIcons.ts, made by scripts/tabIcons.py): the
// home page a house, the chat page two speech bubbles (his "like a Telegram chat page icon"), the leaderboard a podium
// (his "don't use that cup icon"), the profile page his own photo (it left the top row). One pill slides to the chosen
// page on the UI thread, stretching a little on its way: since 12 Dec 2026 a see-through violet (his words: "they
// didn't use black color pill ... the transparent pill, smooth, soft, creamy ... purple color with transparency ... the
// color is the only change"; Telegram's accent at 9 %, ui/barLook.ts `PILL_TINT`), the chosen icon filled violet while
// the pill is under it, an outline (ink) elsewhere, his photo with a thin violet ring. The pages slide with it
// (main/tabMotion.tsx). Under the bar the page fades away (Telegram's fade: clear above the bar, about 80 % hidden
// below it). The chat page's number on its icon, in the app's red for a count (the bell's).
// Telegram's smoothness (11 Dec 2026, main/tabMotion.tsx): the finger's touch on an icon gets its page ready
// (`onPrep`), the tap only starts the slide; the chosen icon's pop starts on the UI thread with the pill (no React
// drawing at the tap); an icon's layers change only while the pill is near it; the pill moves by whole pixels.

import { memo, type RefObject } from "react";
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import type { TabMotion } from "../main/tabMotion";
import { feel } from "../lib/feel";
import { Face } from "../chat/parts";
import { wholePx } from "./awake";
import { PILL_TINT, BAR_H, barBottom, barFade, barSide, PILL_H, PILL_IN, pillStretch, pillWidth, type TabId } from "./barLook";
import { Txt } from "./kit";
import { TAB_ICONS } from "./tabIcons";
import { C } from "./theme";

export type { TabId };

/** What each page is called to TalkBack and the run-throughs (the bar itself shows no words). */
const NAME: Record<TabId, string> = { home: "Home", chat: "Chat", leaderboard: "Leaderboard", profile: "Profile" };
const ICON = 27;
const PHOTO = 29;

type Props = {
  /** The page on the screen (its slide ended): what TalkBack calls selected. */
  tab: TabId;
  /** The page on the screen or on its way (Main's own): a tap on it is the page again, no buzz. */
  cur: RefObject<TabId>;
  /** The pages in the bar, left to right (barTabs). */
  tabs: TabId[];
  /** The chat page's number (chatsCount). */
  count: number;
  /** His photo and name, for the profile page's icon. */
  pic?: string | null;
  name: string;
  m: TabMotion;
  onTab: (t: TabId) => void;
  /** The finger touched an icon: its page is made ready before the finger lifts (the slide then has nothing to wait for). */
  onPrep: (t: TabId) => void;
};

export const TabBar = memo(function TabBar({ tab, cur, tabs, count, pic, name, m, onTab, onPrep }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const side = barSide(width);
  const pw = pillWidth(tabs.length, width - 2 * side);
  const fade = barFade(insets.bottom);
  const pill = useAnimatedStyle(() => {
    const at = m.pill.get();
    const k = pillStretch(at, m.pillFrom.get(), m.pillTo.get());
    return { transform: [{ translateX: wholePx(PILL_IN + at * pw) }, { scaleX: k }, { scaleY: 1 - (k - 1) * 0.4 }] };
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
            to={m.pillTo}
            onPressIn={() => onPrep(t)}
            onPress={() => {
              // A vibration only, no sound (12 Dec 2026, his ask: "I don't want small sound. Instead, I want vibration only").
              if (cur.current !== t) feel.nav();
              // The page he is on: its own decides (the chat page back to its top, the home page its map again...).
              onTab(t);
            }}
          />
        ))}
      </View>
    </>
  );
});

function Tab(props: {
  id: TabId;
  slot: number;
  active: boolean;
  count: number;
  pic?: string | null;
  name: string;
  at: SharedValue<number>;
  to: SharedValue<number>;
  onPressIn: () => void;
  onPress: () => void;
}) {
  const { id, slot, at, to } = props;
  const pop = useSharedValue(1);
  // Chosen: a small pop as the pill sets off for it, on the UI thread, the same frame as the slide (not when the app
  // opens on it: the first value only sets where it is).
  useAnimatedReaction(
    () => to.get(),
    (now, was) => {
      if (was === null || now === was || now !== slot) return;
      pop.set(withSequence(withTiming(0.84, { duration: 70 }), withSpring(1, { damping: 9, stiffness: 340 })));
    },
    [slot],
  );
  // How much of the pill is under this icon (1 = all of it): the filled white icon shows that much, the outline the rest.
  // A number that stays the same (the pill far away) moves nothing: its layers change only while the pill is near.
  const k = useDerivedValue(() => Math.max(0, 1 - Math.abs(at.get() - slot) * 1.6));
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const on = useAnimatedStyle(() => ({ opacity: k.get() }));
  const off = useAnimatedStyle(() => ({ opacity: 1 - k.get() }));
  // His photo chosen: a thin violet ring round it (Telegram's own mark for a chosen photo), the photo a touch bigger.
  const ring = useAnimatedStyle(() => ({ opacity: k.get(), transform: [{ scale: 0.9 + 0.1 * k.get() }] }));
  const photo = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.04 * k.get() }] }));
  return (
    <Pressable
      onPressIn={props.onPressIn}
      onPress={props.onPress}
      style={s.tab}
      accessibilityRole="tab"
      accessibilityLabel={props.count > 0 ? `${NAME[id]}: ${props.count} new` : NAME[id]}
      accessibilityState={{ selected: props.active }}
      testID={`tab-${id}`}
    >
      {id === "profile" ? (
        <Animated.View style={[s.photoBox, popped]}>
          <Animated.View style={[s.photoRing, ring]} />
          <Animated.View style={photo}>
            <Face name={props.name || "?"} pic={props.pic} size={PHOTO} />
          </Animated.View>
        </Animated.View>
      ) : (
        <Animated.View style={[s.icon, popped]}>
          <Animated.View style={[StyleSheet.absoluteFill, off]}>
            <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
              <Path d={TAB_ICONS[id].off} fill={C.ink} fillRule="evenodd" />
            </Svg>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, on]}>
            <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
              <Path d={TAB_ICONS[id].on} fill={C.brand} fillRule="evenodd" />
            </Svg>
          </Animated.View>
        </Animated.View>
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
  pill: { position: "absolute", left: 0, top: PILL_IN - StyleSheet.hairlineWidth, height: PILL_H, borderRadius: PILL_H / 2, backgroundColor: PILL_TINT },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
  icon: { width: ICON, height: ICON },
  photoBox: { width: PHOTO + 8, height: PHOTO + 8, alignItems: "center", justifyContent: "center" },
  photoRing: { position: "absolute", width: PHOTO + 8, height: PHOTO + 8, borderRadius: (PHOTO + 8) / 2, borderWidth: 1.5, borderColor: C.brand },
  count: {
    position: "absolute",
    top: 8,
    left: "52%",
    minWidth: 19,
    height: 19,
    paddingHorizontal: 5,
    borderRadius: 10,
    // The app's own colour for a count (the bell's, chat/parts.tsx `Badge`), with the bar's white round it (12 Dec 2026,
    // his words: "pink color is irrelevant to our design system ... use our notification count color").
    backgroundColor: C.wrong,
    borderWidth: 2,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
});
