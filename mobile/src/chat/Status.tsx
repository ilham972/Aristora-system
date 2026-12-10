// The status row and its viewer (8 Dec 2026, his voice note: "that goes to status ... that will delete within 24 hours
// ... same status have both, same like WhatsApp ... the ring is splitted ... in our own design system ... students can
// react for that ... that will also react it inside the winning channel"; his answer: big wins + one 'today' piece).
// Nobody posts a status: the owl's wins of the last day are each a piece of that student's ring (home.ts rings), gold
// while one is unseen, grey once seen. His own ring first (empty: a Level lights it), then ARISTORA's (today's count).
// The viewer plays the pieces (5 s each; a tap on the left goes back, on the right goes on), and 👏 is the Wins line's
// own clap (us:clap), so a cheer here counts there. No reply box (it would open private chats), no "seen by".

import { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { UsItem } from "../../../convex/lib/us";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { KIND, MARK, owlFaceOf, Words } from "./Card";
import type { Piece, Ring } from "./home";
import { agoShort } from "./logic";
import { Face, GChip, tick } from "./parts";
import { OwlMark } from "./Room";

/** One piece shows this long. */
const PIECE_MS = 5000;
const RING = 64;

/** A ring: one arc per piece (a gap between them), gold while one is unseen. */
function Arcs({ n, seen, size = RING }: { n: number; seen: boolean; size?: number }) {
  const r = size / 2 - 2.5;
  const c = 2 * Math.PI * r;
  const gap = n > 1 ? 5 : 0;
  const dash = n > 1 ? `${c / n - gap} ${gap}` : undefined;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={seen ? C.line2 : C.gold} strokeWidth={seen ? 2 : 3.2} fill="none" strokeDasharray={dash} rotation={-90} origin={`${size / 2}, ${size / 2}`} />
    </Svg>
  );
}

/** The row above the search: his ring, ARISTORA's, then everyone with a win today. */
export function StatusRow({ rings, onOpen, onMine }: { rings: Ring[]; onOpen: (who: string) => void; onMine: () => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row} testID="us-status">
      {rings.map((r) => {
        const empty = !r.pieces.length;
        return (
          <Pressable
            key={r.who}
            testID={`status-${r.me ? "me" : r.who}`}
            accessibilityRole="button"
            accessibilityLabel={empty ? "Your status: do a Level to light it" : `${r.n}: ${r.pieces.length} wins`}
            onPress={() => {
              tick();
              if (empty) onMine();
              else onOpen(r.who);
            }}
            style={s.item}
          >
            <View style={s.ring}>
              {empty ? (
                <Svg width={RING} height={RING} style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Circle cx={RING / 2} cy={RING / 2} r={RING / 2 - 2} stroke={C.line2} strokeWidth={2} fill="none" strokeDasharray="3 4" />
                </Svg>
              ) : (
                <Arcs n={r.pieces.length} seen={r.seen} />
              )}
              {r.owl ? (
                <View style={s.owl}>
                  <OwlMark size={42} />
                </View>
              ) : (
                <Face name={r.n} pic={r.pic} size={RING - 12} />
              )}
              {empty && (
                <View style={s.plus}>
                  <Txt w="heavy" size={14} color={C.goldInk} style={{ lineHeight: 17 }}>
                    +
                  </Txt>
                </View>
              )}
            </View>
            <Txt w={r.seen ? "body" : "bold"} size={11.5} color={r.seen ? C.ink2 : C.ink} numberOfLines={1} style={{ maxWidth: RING + 6 }}>
              {r.me ? (empty ? "Level செய்" : "நீ") : r.n}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type ViewerProps = {
  list: Ring[];
  clapped: string[];
  onSeen: (p: Piece) => void;
  onClap: (m: UsItem) => void;
  onMate: (sid: string) => void;
  onWins: () => void;
  onPlay: () => void;
  onClose: () => void;
};

/** A status, full screen: the pieces of one ring after another, then the next ring. */
export function StatusViewer({ list, clapped, onSeen, onClap, onMate, onWins, onPlay, onClose }: ViewerProps) {
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState({ r: 0, p: 0 });
  const ring = list[at.r];
  const piece = ring?.pieces[at.p];
  const prog = useSharedValue(0);
  const fill = useAnimatedStyle(() => ({ width: `${prog.get() * 100}%` }));
  const seenFn = useRef(onSeen);
  seenFn.current = onSeen;

  const next = () =>
    setAt((x) => {
      const r = list[x.r];
      if (r && x.p < r.pieces.length - 1) return { r: x.r, p: x.p + 1 };
      if (x.r < list.length - 1) return { r: x.r + 1, p: 0 };
      onClose();
      return x;
    });
  const back = () => setAt((x) => (x.p > 0 ? { r: x.r, p: x.p - 1 } : x.r > 0 ? { r: x.r - 1, p: Math.max(0, list[x.r - 1].pieces.length - 1) } : x));

  useEffect(() => {
    if (!piece) return;
    seenFn.current(piece);
    prog.set(0);
    prog.set(withTiming(1, { duration: PIECE_MS, easing: Easing.linear }));
    const t = setTimeout(next, PIECE_MS);
    return () => {
      clearTimeout(t);
      cancelAnimation(prog);
    };
  }, [at.r, at.p]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ring || !piece) return null;
  const m = piece.m;
  const done = !!m && clapped.includes(m.id);
  return (
    <View style={[StyleSheet.absoluteFill, s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID="status-viewer">
      <View style={s.segs} importantForAccessibility="no-hide-descendants">
        {ring.pieces.map((p, i) => (
          <View key={p.id} style={s.seg}>
            {i < at.p ? <View style={[s.segIn, { width: "100%" }]} /> : i === at.p ? <Animated.View style={[s.segIn, fill]} /> : null}
          </View>
        ))}
      </View>
      <View style={s.head}>
        <Pressable disabled={ring.owl || ring.me} onPress={() => onMate(ring.who)} style={s.who} accessibilityRole="button" accessibilityLabel={ring.n}>
          {ring.owl ? (
            <View style={[s.owl, { width: 40, height: 40 }]}>
              <OwlMark size={30} />
            </View>
          ) : (
            <Face name={ring.n} pic={ring.pic} size={40} />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Txt w="heavy" size={16} numberOfLines={1} style={{ flexShrink: 1 }}>
                {ring.me ? "நீ" : ring.n}
              </Txt>
              {ring.g !== undefined && <GChip g={ring.g} />}
            </View>
            <Txt size={12} color={C.ink2}>
              {piece.today !== undefined ? "இன்று" : agoShort(piece.at)} · {at.p + 1}/{ring.pieces.length}
            </Txt>
          </View>
        </Pressable>
        <Pressable testID="status-close" accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={onClose} style={s.x}>
          <Icon name="close" size={20} color={C.ink2} />
        </Pressable>
      </View>

      <View style={s.body}>
        {/* The taps: the left third goes back, the rest goes on. Under the card, which lets every tap through but its
            names and its button (box-none). */}
        <Pressable accessibilityLabel="Back" style={[s.zone, { left: 0, width: "30%" }]} onPress={back} />
        <Pressable accessibilityLabel="Next" style={[s.zone, { right: 0, width: "70%" }]} onPress={next} />
        <View style={s.card} pointerEvents="box-none">
          {m ? (
            <>
              <Image source={owlFaceOf(m.k)} style={s.face} fadeDuration={0} />
              <Txt w="heavy" size={12} color={C.ink2} style={{ letterSpacing: 1.2 }}>
                {MARK[m.k]} {KIND[m.k]}
              </Txt>
              <View style={{ alignSelf: "stretch" }}>
                <Words m={m} onMate={onMate} />
              </View>
            </>
          ) : (
            <>
              <View style={[s.owl, { width: 96, height: 96, borderRadius: 48 }]}>
                <OwlMark size={70} />
              </View>
              <Txt w="heavy" size={24} style={{ textAlign: "center", lineHeight: 31 }}>
                {piece.today ? `🔥 இன்று ${piece.today} பேர் கற்றார்கள்` : "இன்று முதலாவதாகக் கற்பவர் நீயா?"}
              </Txt>
              <Pressable accessibilityRole="button" testID="status-play" onPress={() => (tick(), onPlay())} style={s.play}>
                <Txt w="heavy" size={15} color={C.goldInk}>
                  ▶ நீயும் ஒரு Level
                </Txt>
              </Pressable>
            </>
          )}
        </View>
      </View>

      {m && (
        <View style={s.foot}>
          <Pressable
            testID="status-clap"
            accessibilityRole="button"
            accessibilityLabel="Cheer"
            accessibilityState={{ selected: done }}
            disabled={done || m.mine}
            onPress={() => {
              feel.tap();
              sound("pop");
              onClap(m);
            }}
            style={[s.clap, done && s.clapOn]}
          >
            <Txt size={26}>👏</Txt>
          </Pressable>
          <Txt w="bold" size={13.5} color={C.ink2}>
            {m.c > 0 ? `${m.c} பேர் வாழ்த்தினர்` : m.mine ? "உன் வெற்றி!" : "முதலில் நீ வாழ்த்து!"}
          </Txt>
          <Pressable accessibilityRole="button" onPress={() => (tick(), onWins())} hitSlop={8}>
            <Txt w="heavy" size={13.5} color={C.brand2}>
              🎉 Wins இல் பார் ›
            </Txt>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { gap: 10, paddingVertical: 8, paddingRight: 8 },
  item: { alignItems: "center", gap: 3, width: RING + 6 },
  ring: { width: RING, height: RING, alignItems: "center", justifyContent: "center" },
  owl: { width: RING - 12, height: RING - 12, borderRadius: (RING - 12) / 2, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  plus: { position: "absolute", right: -1, bottom: -1, width: 22, height: 22, borderRadius: 11, backgroundColor: C.gold, borderWidth: 2, borderColor: C.bg, alignItems: "center", justifyContent: "center" },
  page: { backgroundColor: C.bg, paddingHorizontal: 14 },
  segs: { flexDirection: "row", gap: 4 },
  seg: { flex: 1, height: 3.5, borderRadius: 2, backgroundColor: C.line2, overflow: "hidden" },
  segIn: { height: "100%", backgroundColor: C.ink },
  head: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  body: { flex: 1, justifyContent: "center" },
  card: { alignItems: "center", gap: 10, padding: 22, borderRadius: 26, backgroundColor: "#ffffff", elevation: 2, shadowColor: "#281e6e" },
  face: { width: 96, height: 96 },
  play: { marginTop: 4, height: 46, paddingHorizontal: 22, borderRadius: 16, backgroundColor: C.gold, alignItems: "center", justifyContent: "center", zIndex: 2 },
  zone: { position: "absolute", top: 0, bottom: 0 },
  x: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  foot: { alignItems: "center", gap: 8 },
  clap: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#ffffff", borderWidth: 2, borderColor: C.line2, alignItems: "center", justifyContent: "center" },
  clapOn: { backgroundColor: C.brandSoft, borderColor: C.brand },
});
