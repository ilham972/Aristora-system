// The bottom bar: the family app's floating pill (src/family/app.tsx BottomBar, family.css .f-tabs), native. Learn ·
// Us · Race · Chats (Us and Chats once the owner opened Us); Learn is Home since 5 Dec 2026 (his ask: "remove the home
// page"); Thread became Chats on 6 Dec 2026 (his "4 tabs ... 4th one going to be like whatsapp": chat/OldChatsTab.tsx); Me
// is his face in each page's top row (12 Nov 2026). The open tab grows into a black pill with its name (his black
// chips, 5 Dec 2026: "sometime you can use the black color also"); its icon pops on a spring; Chats shows what is new
// on its list (chat/logic.ts chatsCount). Every change runs on the UI thread.

import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { Txt } from "./kit";
import { C } from "./theme";

// Since 8 Dec 2026 Learn · Us · Race: Chats joined Us (chat/ChatPage.tsx, his "combine the us page and chat page into one"),
// and Us carries the number Chats had.
export type TabId = "learn" | "us" | "race";

const TABS: { id: TabId; name: string; on: number; off: number }[] = [
  { id: "learn", name: "Learn", on: require("../../assets/tabs/learn-on.png"), off: require("../../assets/tabs/learn-off.png") },
  { id: "us", name: "Us", on: require("../../assets/tabs/us-on.png"), off: require("../../assets/tabs/us-off.png") },
  { id: "race", name: "Race", on: require("../../assets/tabs/race-on.png"), off: require("../../assets/tabs/race-off.png") },
];

/** The bar's height above the phone's own bottom edge (the pages leave this much room). */
export const BAR_SPACE = 62 + 10 + 12;

type Props = { tab: TabId; us: boolean; n: number; onTab: (t: TabId) => void };

export function TabBar({ tab, us, n, onTab }: Props) {
  const insets = useSafeAreaInsets();
  const shown = TABS.filter((t) => t.id !== "us" || us);
  return (
    <View style={[s.bar, { bottom: insets.bottom + 10 }]} accessibilityRole="tablist" testID="tabbar">
      {shown.map((t) => (
        <Tab
          key={t.id}
          name={t.name}
          on={t.on}
          off={t.off}
          active={tab === t.id}
          wide={shown.length >= 4 ? 2.0 : 2.2}
          count={t.id === "us" ? n : 0}
          onPress={() => {
            // The tab he is on: its screen decides (Us: back to its top, or Me over it closes; Learn: the map again).
            if (tab === t.id) return onTab(t.id);
            feel.tap();
            sound("tap");
            onTab(t.id);
          }}
        />
      ))}
    </View>
  );
}

function Tab(props: { name: string; on: number; off: number; active: boolean; wide: number; count: number; onPress: () => void }) {
  const a = useSharedValue(props.active ? 1 : 0);
  const pop = useSharedValue(1);
  useEffect(() => {
    a.set(withTiming(props.active ? 1 : 0, { duration: 300 }));
    if (props.active) pop.set(withSequence(withTiming(0.7, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 320 })));
  }, [props.active, a, pop]);
  const box = useAnimatedStyle(() => ({ flexGrow: 1 + (props.wide - 1) * a.get() }));
  const pill = useAnimatedStyle(() => ({ opacity: a.get() }));
  const iconOn = useAnimatedStyle(() => ({ opacity: a.get(), transform: [{ scale: pop.get() }] }));
  const iconOff = useAnimatedStyle(() => ({ opacity: 1 - a.get(), transform: [{ scale: pop.get() }] }));
  const label = useAnimatedStyle(() => ({ opacity: a.get(), maxWidth: 96 * a.get() }));
  return (
    <Animated.View style={[s.tabBox, box]}>
      <Pressable
        onPress={props.onPress}
        style={s.tab}
        accessibilityRole="tab"
        accessibilityLabel={props.name}
        accessibilityState={{ selected: props.active }}
        testID={`tab-${props.name.toLowerCase()}`}
      >
        <Animated.View style={[StyleSheet.absoluteFill, s.pill, pill]} />
        <View style={s.icon}>
          <Animated.Image source={props.off} style={[s.iconImg, iconOff]} fadeDuration={0} />
          <Animated.Image source={props.on} style={[s.iconImg, StyleSheet.absoluteFill, iconOn]} fadeDuration={0} />
        </View>
        <Animated.View style={[{ overflow: "hidden" }, label]}>
          <Txt w="bold" size={14.5} color="#ffffff" numberOfLines={1}>
            {props.name}
          </Txt>
        </Animated.View>
        {props.count > 0 && !props.active && (
          <View style={s.count}>
            <Txt w="heavy" size={11} color="#ffffff">
              {props.count > 9 ? "9+" : props.count}
            </Txt>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 12,
    right: 12,
    height: 62,
    flexDirection: "row",
    gap: 3,
    padding: 6,
    borderRadius: 31,
    backgroundColor: "#ffffff",
    elevation: 12,
    shadowColor: "#281e6e",
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  tabBox: { flexBasis: 0, minWidth: 0 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 25, overflow: "hidden" },
  pill: { backgroundColor: C.ink, borderRadius: 25 },
  icon: { width: 22, height: 22 },
  iconImg: { width: 22, height: 22 },
  count: {
    position: "absolute",
    top: 3,
    left: "55%",
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: C.gem,
    borderWidth: 2,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
});
