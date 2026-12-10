// The top row of the native pages (Learn and Us, 5 Dec 2026; his "Unified" design's top, on the page's own light colour):
// his face (Me), the flame (the week: its sheet), 💎 XP | 🪙 coins (the race | the Shop), the bell with its red count,
// the smile (feedback). White pills and circles with a soft shadow, dark words. What each opens is the page's to say.

import { Pressable, StyleSheet, View } from "react-native";
import type { FamilyMe } from "../lib/today";
import { Coin, Face, tick } from "../chat/parts";
import { topNum } from "../chat/logic";
import { Icon } from "./Icon";
import { Flame, Gem, Txt } from "./kit";
import { C } from "./theme";

export type TopKey = "me" | "flame" | "xp" | "shop" | "bell" | "feedback";

type Props = {
  me: FamilyMe | null;
  name: string;
  /** testIDs: `${ids}-me`, `${ids}-flame`, `${ids}-xp`, `${ids}-bell`, `${ids}-feedback` (Us keeps "us"). */
  ids: string;
  onPress: (k: TopKey) => void;
};

/** The bell's red number: answers not opened yet and Us's lines for him (the web's own count). */
export const bellCount = (me: FamilyMe | null) => (me?.bell ?? []).filter((b) => b.fresh).length + (me?.inboxNew ?? 0);

export function TopRow({ me, name, ids, onPress }: Props) {
  const days = me?.streak.days ?? 0;
  const coins = me?.coins?.n ?? 0;
  const bellN = bellCount(me);
  const press = (k: TopKey) => {
    tick();
    onPress(k);
  };
  return (
    <View style={s.row}>
      <Pressable testID={`${ids}-me`} accessibilityRole="button" accessibilityLabel={`${name}: your profile`} onPress={() => press("me")} hitSlop={4} style={s.me}>
        <Face name={name} pic={me?.photo?.key} size={40} />
      </Pressable>
      <View style={{ flex: 1 }} />
      <Pressable testID={`${ids}-flame`} accessibilityRole="button" accessibilityLabel={`${days} days in a row`} onPress={() => press("flame")} style={s.pill}>
        <Flame size={18} lit={!!me?.streak.today} />
        <Txt w="heavy" size={15}>
          {days}
        </Txt>
      </Pressable>
      <View style={s.pill}>
        <Pressable testID={`${ids}-xp`} accessibilityRole="button" accessibilityLabel={`${me?.total ?? 0} XP`} onPress={() => press("xp")} style={s.walletPart}>
          <Gem size={17} />
          <Txt w="heavy" size={15}>
            {topNum(me?.total ?? 0)}
          </Txt>
        </Pressable>
        {me?.coins && (
          <>
            <View style={s.walletLine} />
            <Pressable accessibilityRole="button" accessibilityLabel={`${coins} coins: the Shop`} onPress={() => press("shop")} style={s.walletPart}>
              <Coin size={17} />
              <Txt w="heavy" size={15}>
                {topNum(coins)}
              </Txt>
            </Pressable>
          </>
        )}
      </View>
      <Pressable testID={`${ids}-bell`} accessibilityRole="button" accessibilityLabel={`Alerts${bellN ? `: ${bellN} new` : ""}`} onPress={() => press("bell")} style={s.round}>
        <Icon name="bell" size={20} color={C.ink} />
        {bellN > 0 && (
          <View style={s.bellN}>
            <Txt w="heavy" size={10.5} color="#ffffff">
              {bellN > 9 ? "9+" : bellN}
            </Txt>
          </View>
        )}
      </Pressable>
      <Pressable testID={`${ids}-feedback`} accessibilityRole="button" accessibilityLabel="Feedback: tell ARISTORA" onPress={() => press("feedback")} style={s.round}>
        <Icon name="smile" size={20} color={C.ink} />
      </Pressable>
    </View>
  );
}

// A soft shadow where the family app has --shadow.
const SHADOW = { elevation: 2, shadowColor: "#281e6e" } as const;
const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  me: { borderRadius: 22, borderWidth: 2, borderColor: "#ffffff", ...SHADOW },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, height: 38, paddingHorizontal: 10, borderRadius: 19, backgroundColor: "#ffffff", ...SHADOW },
  walletPart: { flexDirection: "row", alignItems: "center", gap: 4, height: 38 },
  walletLine: { width: 1.5, height: 16, marginHorizontal: 8, borderRadius: 1, backgroundColor: C.line2 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", ...SHADOW },
  bellN: { position: "absolute", top: -4, right: -5, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, backgroundColor: C.wrong, borderWidth: 2, borderColor: C.bg, alignItems: "center", justifyContent: "center" },
});
