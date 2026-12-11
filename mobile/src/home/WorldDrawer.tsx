// The Worlds panel (12 Dec 2026, his ask: "left side we can put like a hamburger or world icon ... That will open the
// sidebar ... we can put the world 1, world 2, world 3 ... each one we can explain what is that, term 1 or term 2, term
// 3 like that or revision ... clearly as a big card so they can select that ... the home screen is pushed to right side
// ... need same smoothness that we used for the navigation in between each page"): his Worlds as big cards (the one on
// the home page violet, a ✓ on a finished one, its Stages done), opened by the globe beside START (home/StageCard.tsx).
// It slides in from the left and pushes the home page and the bar (Main moves them by the same value); a dim over them
// closes it, as Back does, and so does a drag to the left, which follows the finger.
//
// Smooth as the bar's pages: one value on the UI thread (0 shut, 1 open), the bar's own 320 ms ease-out quint
// (ui/slides.tsx SLIDE), whole pixels. The finger on a card shows that World on the home page under the panel (made
// ready, as the bar's pages are); the tap only closes the panel; a touch that never became a tap puts it back.

import { memo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { feel } from "../lib/feel";
import { wholePx } from "../ui/awake";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { SLIDE } from "../ui/slides";
import { C } from "../ui/theme";
import type { WorldCard, WorldsAsk } from "./worlds";

/** How dark the pushed page gets under the open panel. */
const DIM = 0.42;
/** Where the layer waits while shut: far off the screen, so it never takes a touch. */
const AWAY = -100000;

type Props = {
  ask: WorldsAsk;
  /** Where the panel is: 0 shut, 1 open (Main's: the home page and the bar move with it). */
  v: SharedValue<number>;
  /** The panel's width (worlds.ts drawerW). */
  w: number;
  /** Open and still (Main's, at a slide's end): TalkBack and the run-throughs read it then. */
  up: boolean;
  /** A tap on the dim or on a card: Main closes it (its slide). */
  onClose: () => void;
  /** A drag let go: the panel already slides there (shut, or open again); Main learns where. */
  onDragged: (open: boolean) => void;
  /** A slide of the panel ended (open or shut). */
  onEnded: (open: boolean) => void;
};

export const WorldDrawer = memo(function WorldDrawer({ ask, v, w, up, onClose, onDragged, onEnded }: Props) {
  const insets = useSafeAreaInsets();
  // The card under the finger (for this ask): it looks chosen while the home page shows its World.
  const [touch, setTouch] = useState<{ ask: WorldsAsk; key: string } | null>(null);
  const chosen = touch && touch.ask === ask ? touch.key : ask.at;
  const tapped = useRef(false);
  const from = useSharedValue(1);
  const layer = useAnimatedStyle(() => {
    const on = v.get() > 0;
    return { opacity: on ? 1 : 0, transform: [{ translateX: on ? 0 : AWAY }] };
  });
  const dim = useAnimatedStyle(() => ({ opacity: v.get() * DIM }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: wholePx((v.get() - 1) * w) }] }));
  // A drag to the side: the panel follows the finger; let go, it goes where it was heading (shut or open), with the
  // bar's own timing. Up and down stays the list's (its scroll).
  const drag = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    onActivate: () => {
      "worklet";
      from.set(v.get());
    },
    onUpdate: (e) => {
      "worklet";
      v.set(Math.min(1, Math.max(0, from.get() + e.translationX / w)));
    },
    onDeactivate: (e) => {
      "worklet";
      const open = e.velocityX > 500 || (e.velocityX > -500 && v.get() >= 0.5);
      scheduleOnRN(onDragged, open);
      v.set(
        withTiming(open ? 1 : 0, SLIDE, (done) => {
          "worklet";
          if (done) scheduleOnRN(onEnded, open);
        }),
      );
    },
  });

  const touchIn = (key: string) => {
    tapped.current = false;
    setTouch({ ask, key });
    ask.prep(key);
  };
  // A touch that ended without a tap (a scroll, a drag, the finger slid away): the home page's World again. The tap,
  // when there is one, comes right after this in the same event.
  const touchOut = () =>
    setTimeout(() => {
      if (tapped.current) return;
      setTouch(null);
      ask.prep(null);
    }, 0);
  const tap = (key: string) => {
    tapped.current = true;
    feel.nav();
    ask.pick(key);
    onClose();
  };

  return (
    <GestureDetector gesture={drag}>
      <Animated.View style={[StyleSheet.absoluteFill, layer]} importantForAccessibility={up ? "auto" : "no-hide-descendants"} collapsable={false}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" testID="worlds-close">
          <Animated.View style={[StyleSheet.absoluteFill, s.dim, dim]} />
        </Pressable>
        <Animated.View style={[s.panel, { width: w }, panel]} testID="worlds">
          <View style={[s.head, { paddingTop: insets.top + 18 }]}>
            <View style={s.globe}>
              <Icon name="globe" size={26} color={C.brand} width={2.1} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt w="heavy" size={25} color={C.ink}>
                Worlds
              </Txt>
              <Txt w="semi" size={13.5} color={C.ink2} numberOfLines={2}>
                ஒரு World ஐத் தேர்ந்தெடு
              </Txt>
            </View>
          </View>
          <ScrollView contentContainerStyle={[s.list, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false} overScrollMode="never">
            {ask.cards.map((c) => (
              <Card key={c.key} c={c} on={c.key === chosen} onIn={() => touchIn(c.key)} onOut={touchOut} onTap={() => tap(c.key)} />
            ))}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
});

/** A World as a big card: its mark, its name, what it is, its Stages done; the chosen one violet. */
function Card({ c, on, onIn, onOut, onTap }: { c: WorldCard; on: boolean; onIn: () => void; onOut: () => void; onTap: () => void }) {
  const down = useSharedValue(0);
  const sink = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.get() * 0.025 }] }));
  const part = c.total > 0 ? c.done / c.total : 0;
  const said = c.soon ? "soon" : `${c.done} of ${c.total} Stages done${c.finished ? ", finished" : ""}`;
  return (
    <Pressable
      onPressIn={() => {
        down.set(withTiming(1, { duration: 70 }));
        onIn();
      }}
      onPressOut={() => {
        down.set(withSpring(0, { damping: 15, stiffness: 420 }));
        onOut();
      }}
      onPress={onTap}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${c.title}${c.what ? `: ${c.what}` : ""}. ${said}`}
      testID={`world-${c.key}`}
    >
      <Animated.View style={[s.card, on && s.cardOn, sink]}>
        <View style={[s.mark, on ? s.markOn : null]}>
          <Txt w="heavy" size={c.mark.length > 2 ? 16 : c.mark.length > 1 ? 20 : 24} color={on ? "#ffffff" : C.brand}>
            {c.mark}
          </Txt>
          {c.finished && (
            <View style={s.won}>
              <Icon name="check" size={11} color="#ffffff" width={3.4} />
            </View>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt w="heavy" size={18} color={C.ink} numberOfLines={1}>
            {c.title}
          </Txt>
          {!!c.what && (
            <Txt w="semi" size={13} color={C.ink2} numberOfLines={2} style={{ lineHeight: 17 }}>
              {c.what}
            </Txt>
          )}
          {c.soon ? (
            <Txt w="semi" size={12.5} color={C.ink3} style={{ marginTop: 5 }}>
              விரைவில் வரும்
            </Txt>
          ) : (
            <View style={s.done}>
              <View style={s.track}>
                <View style={[s.fill, { width: `${Math.round(part * 100)}%` }, c.finished && { backgroundColor: C.gold }]} />
              </View>
              <Txt w="heavy" size={12.5} color={C.ink2}>
                {c.done}/{c.total}
              </Txt>
            </View>
          )}
        </View>
        <View style={[s.ring, on && s.ringOn]}>{on && <Icon name="check" size={14} color="#ffffff" width={3.2} />}</View>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  dim: { backgroundColor: "#16132f" },
  panel: { position: "absolute", top: 0, bottom: 0, left: 0, backgroundColor: C.bg },
  head: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingBottom: 6 },
  globe: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  list: { gap: 12, paddingHorizontal: 14, paddingTop: 12 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 13,
    paddingHorizontal: 13,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: C.line2,
    borderBottomWidth: 4,
    borderBottomColor: "#d3cdea",
  },
  cardOn: { backgroundColor: C.brandSoft, borderColor: C.brand, borderBottomColor: C.brand3 },
  mark: { width: 52, height: 52, borderRadius: 16, borderBottomWidth: 4, backgroundColor: C.lav, borderBottomColor: C.brandMid, alignItems: "center", justifyContent: "center" },
  markOn: { backgroundColor: C.brand, borderBottomColor: C.brand3 },
  won: { position: "absolute", right: -5, bottom: -7, width: 21, height: 21, borderRadius: 11, backgroundColor: C.gold, borderWidth: 2, borderColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  done: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.lav, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.brand },
  ring: { width: 24, height: 24, borderRadius: 12, borderWidth: 2.5, borderColor: C.line2, alignItems: "center", justifyContent: "center" },
  ringOn: { backgroundColor: C.brand, borderColor: C.brand },
});
