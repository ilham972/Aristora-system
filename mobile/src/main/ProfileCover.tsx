// The profile page's cover (10 Dec 2026). The profile page is still the family app's own Me inside the app (until he
// redesigns it, then native), and a WebView coming back from out of sight takes a moment to draw again. So the page
// slides in under this cover: Me's own purple header with his photo, name and flame at the web's measures
// (src/family/me.tsx MeTab, family.css .f-hero and .f-ava.xl, profile.css), the page's light colour and its three
// white cards below. Once the page says Me is drawn (scripts.ts openMe) it fades away in 160 ms. Never a spinner: only
// past 700 ms does the living owl show that it is opening.

import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Face } from "../chat/parts";
import type { FamilyMe } from "../lib/today";
import { Flame, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";

/** The web header's colour (family.css .f-hero), the same three layers; each glow fades to its own colour at 0 (from
 * "transparent" Android would grey the glow's edge). */
const HERO =
  "radial-gradient(110% 80% at 100% 0%, rgba(178, 160, 255, 0.6), rgba(178, 160, 255, 0) 58%), radial-gradient(80% 70% at 0% 100%, rgba(52, 34, 170, 0.55), rgba(52, 34, 170, 0) 72%), linear-gradient(165deg, #7767f2 0%, #6150e2 52%, #5040cf 100%)";

export function ProfileCover({ me, name, drawn }: { me: FamilyMe | null; name: string; drawn: boolean }) {
  const insets = useSafeAreaInsets();
  const a = useSharedValue(drawn ? 0 : 1);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    a.set(drawn ? withTiming(0, { duration: 160 }) : 1);
    if (drawn) return setSlow(false);
    const t = setTimeout(() => setSlow(true), 700);
    return () => clearTimeout(t);
  }, [drawn, a]);
  const st = useAnimatedStyle(() => ({ opacity: a.get() }));
  const days = me?.streak.days ?? 0;
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, s.page, st]} testID="profile-cover">
      <View style={[s.hero, { paddingTop: insets.top + 16, minHeight: insets.top + 345, backgroundImage: HERO }]}>
        <View style={s.id}>
          <View style={s.ring}>
            <Face name={me?.name ?? name ?? "?"} pic={me?.photo?.key} size={88} />
          </View>
          <View style={s.who}>
            <Txt w="heavy" size={25} color="#ffffff" numberOfLines={2}>
              {me?.name ?? name}
            </Txt>
            <View style={[s.bar, { width: "72%" }]} />
            <View style={[s.bar, { width: "46%" }]} />
          </View>
        </View>
        <Txt w="bold" size={12.5} color="rgba(255, 255, 255, 0.74)" style={s.kicker}>
          STREAK
        </Txt>
        <View style={s.streak}>
          <Flame size={44} lit={!!me?.streak.today} />
          <Txt w="heavy" size={64} color="#ffffff" style={s.num}>
            {days}
          </Txt>
        </View>
        <View style={[s.bar, { width: "58%", marginTop: 6 }]} />
        <View style={s.dots}>
          {Array.from({ length: 7 }, (_, i) => (
            <View key={i} style={s.dot} />
          ))}
        </View>
      </View>
      <View style={s.stats}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={s.stat} />
        ))}
      </View>
      {slow && (
        <View style={s.owl}>
          <Owl size={72} />
        </View>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: C.bg },
  hero: { paddingHorizontal: 16, paddingBottom: 46, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: "hidden" },
  id: { flexDirection: "row", alignItems: "center", gap: 16 },
  ring: { width: 96, height: 96, borderRadius: 48, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  who: { flex: 1, gap: 8 },
  bar: { height: 12, borderRadius: 6, backgroundColor: "rgba(255, 255, 255, 0.22)" },
  kicker: { marginTop: 18, letterSpacing: 1.1 },
  streak: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  num: { lineHeight: 70 },
  dots: { flexDirection: "row", justifyContent: "space-between", marginTop: 18 },
  dot: { width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(255, 255, 255, 0.16)" },
  stats: { flexDirection: "row", gap: 10, marginTop: -30, marginHorizontal: 16 },
  stat: { flex: 1, height: 86, borderRadius: 20, backgroundColor: "#ffffff" },
  owl: { position: "absolute", left: 0, right: 0, bottom: 150, alignItems: "center" },
});
