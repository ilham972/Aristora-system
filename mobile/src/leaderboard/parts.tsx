// The race page's pieces (6 Dec 2026, Race native), the family app's race tab drawn by the phone (src/family/raceTab.tsx,
// goat.tsx, usage.tsx's dot; their measures in family.css and profile.css), on the page's light colour as Us:
// - the three lists as one white track with a thumb that slides to the one he picks (see-through violet since 12 Dec
//   2026, the bottom bar's pill; before it black, as Us's chosen chip);
// - the podium as 3D boxes (a lighter top face, a front face fading down: his look of 4 Dec 2026), gold, silver, bronze,
//   the crown over #1; the GOAT's own card with ARISTORA's medal (a light sweeps across it, it floats);
// - every other student a thick white tile with a 3D edge that sinks under the thumb (his own violet), the online and
//   studying faces, the ones not started (names only, no number), the grade cup.
// Everything that moves runs on the UI thread (transform and opacity only); "reduce motion" stills it.

import { memo, useEffect, useState, type ReactNode, type RefObject } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { useLoop, wholePx } from "../ui/awake";
import { PILL_TINT } from "../ui/barLook";
import { Gem, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";
import { Face, tick } from "../chat/parts";
import { cupOf, cupPct, firstName, moveOf, num, ONLINE_MAX, RACE_LISTS, type Placed, type RaceList, type RaceRow } from "./rules";

const HALL = require("../../assets/race/hall.webp") as number;
const TROPHY = require("../../assets/race/trophy.webp") as number;
/** The family app's online green (usage.tsx OnDot: the one green, his ask "green dot"). */
const ONLINE = "#22c55e";
const SHADOW = { elevation: 2, shadowColor: "#281e6e" } as const;

/** What every face in a list needs: who he is, the GOAT, last week's champions, who is online or studying. */
export type Marks = {
  me: string;
  goat: string | null;
  crowns: Set<string>;
  grades: boolean;
  on: Set<string>;
  study: Record<string, number>;
  onOpen: (r: RaceRow) => void;
};

// ---- small pieces ----

/** A class student's badge (the family app's HallBadge: ARISTORA's own icon beside his name; never an online student's). */
export function Hall({ on, size = 15 }: { on: boolean; size?: number }) {
  if (!on) return null;
  return <Image source={HALL} style={{ width: size, height: size, marginLeft: 4, borderRadius: size * 0.22 }} fadeDuration={0} accessibilityLabel="ARISTORA" />;
}

/** A grade as a number only (the GOAT list: every grade). */
export function GradeChip({ g, small = false }: { g: number; small?: boolean }) {
  return (
    <View style={[s.gchip, small && s.gchipS]}>
      <Txt w="heavy" size={small ? 11 : 12.5} color={C.brand2}>
        {g}
      </Txt>
    </View>
  );
}

/** A name with its marks: the class badge, 🎂 today, 👑 last week's #1 of this list. */
function Name({ r, text, size, color = C.ink, w = "bold", crown, center = false }: { r: RaceRow; text: string; size: number; color?: string; w?: "bold" | "heavy"; crown: boolean; center?: boolean }) {
  return (
    <View style={[s.nameRow, center && { justifyContent: "center" }]}>
      <Txt w={w} size={size} color={color} numberOfLines={1} style={{ flexShrink: 1 }}>
        {text}
      </Txt>
      <Hall on={!r.o} size={Math.round(size * 1.05)} />
      {(r.bd || crown) && (
        <Txt size={size - 1} style={{ marginLeft: 3 }}>
          {`${r.bd ? "🎂" : ""}${crown ? "👑" : ""}`}
        </Txt>
      )}
    </View>
  );
}

/**
 * A face in the race: his photo (or letter), the GOAT's gold ring and its chip, the green dot when he is online, a white
 * disc with ✏️ ringed green when he is studying (inside a Level), and a violet ring for himself on the podium.
 */
export function RFace({ r, size, m, ring = false, chip = true }: { r: RaceRow; size: number; m: Marks; ring?: boolean; chip?: boolean }) {
  // The GOAT's ring and chip on the podium and the rows; not on the online faces or the names not started (as the web).
  const goat = chip && r.id === m.goat;
  const lv = r.id in m.study;
  const on = !lv && m.on.has(r.id);
  const dot = Math.max(10, Math.min(22, size * 0.26));
  const disc = Math.max(15, Math.min(28, size * 0.34));
  return (
    <View style={{ width: size, height: size }}>
      {goat && <View style={[s.goatRing, { borderRadius: size }]} />}
      {ring && !goat && (
        <>
          <View style={[s.meRing2, { borderRadius: size }]} />
          <View style={[s.meRing, { borderRadius: size }]} />
        </>
      )}
      <Face name={r.n} pic={r.pic} size={size} ring={goat || size >= 50 ? "#ffffff" : undefined} />
      {goat && (
        <View style={[s.goatChip, size >= 50 && s.goatChipL]} pointerEvents="none">
          <Txt w="heavy" size={size >= 50 ? 10 : 8} color={C.goldInk} style={{ letterSpacing: 0.6 }}>
            GOAT
          </Txt>
        </View>
      )}
      {lv ? (
        <View style={[s.study, { width: disc, height: disc, borderRadius: disc / 2 }]} accessibilityLabel="Studying">
          <Txt size={Math.max(8, disc * 0.48)} style={{ lineHeight: disc * 0.7 }}>
            ✏️
          </Txt>
        </View>
      ) : on ? (
        <View style={[s.online, { width: dot, height: dot, borderRadius: dot / 2 }]} accessibilityLabel="Online" />
      ) : null}
    </View>
  );
}

/** A white card (the family app's .f-card: 24 round, a soft shadow). */
export function Card({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View style={[s.card, style]} testID={testID}>
      {children}
    </View>
  );
}

/** A card's heading: words on the left, a count or a note on the right. */
function H2({ children, right }: { children: ReactNode; right?: string | number }) {
  return (
    <View style={s.h2}>
      {children}
      {right !== undefined && (
        <Txt w="bold" size={12.5} color={C.ink3} style={{ marginLeft: "auto" }} numberOfLines={1}>
          {right}
        </Txt>
      )}
    </View>
  );
}

// ---- the three lists ----

/** A list's name twice, grey and violet: the violet one shows as the thumb comes under it, the grey one goes (on the UI thread). */
function PillLabel({ i, label, at }: { i: number; label: string; at: SharedValue<number> }) {
  const k = useDerivedValue(() => Math.max(0, 1 - Math.abs(at.get() - i)));
  const grey = useAnimatedStyle(() => ({ opacity: 1 - k.get() }));
  const violet = useAnimatedStyle(() => ({ opacity: k.get() }));
  return (
    <View style={s.pillIn}>
      <Animated.View style={grey}>
        <Txt w="heavy" size={14.5} color={C.ink2} style={{ letterSpacing: 0.2 }}>
          {label}
        </Txt>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, s.pillIn, violet]} pointerEvents="none">
        <Txt w="heavy" size={14.5} color={C.brand} style={{ letterSpacing: 0.2 }}>
          {label}
        </Txt>
      </Animated.View>
    </View>
  );
}

/**
 * This week · All time · GOAT: one white track, the thumb slides to the one he picks (see-through violet since 12 Dec
 * 2026, the bottom bar's own pill: "same style for the ranking board page also ... to maintain the same consistence
 * design system"; the chosen name violet). His reports (6 Dec 2026,
 * "lagging", "in between that is stucking"): the slide is only a transform on the UI thread (its width a plain style),
 * each name turns white as the thumb comes under it, the touch's buzz comes at once (a vibration only since 12 Dec 2026,
 * his ask: "I don't want small sound. Instead, I want vibration only"). Since 12 Dec 2026 (his
 * ask: "same smoothness, same transitions like navigation bar for each tab in the leaderboard page") the thumb is the
 * pill of the lists' slides (`at`: LeaderboardPage, ui/slides.tsx): the list under it slides with it, the same 320 ms,
 * from the same frame; the finger's touch gets that list ready (`onPrep`), the tap only starts the slide (`onGo`).
 */
export function Pills({ list, at, cur, onPrep, onGo }: { list: RaceList; at: SharedValue<number>; cur: RefObject<RaceList>; onPrep: (l: RaceList) => void; onGo: (l: RaceList) => void }) {
  const seg = useSharedValue(0);
  const [w, setW] = useState(0);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: wholePx(at.get() * seg.get()) }] }));
  return (
    <View
      style={s.pills}
      accessibilityRole="tablist"
      onLayout={(e) => {
        const width = (e.nativeEvent.layout.width - 8) / RACE_LISTS.length;
        seg.set(width);
        setW(width);
      }}
    >
      {w > 0 && <Animated.View style={[s.thumb, { width: w }, thumb]} />}
      {RACE_LISTS.map(([k, label], n) => (
        <Pressable
          key={k}
          testID={`race-list-${k}`}
          accessibilityRole="tab"
          accessibilityState={{ selected: k === list }}
          accessibilityLabel={label}
          onPressIn={() => onPrep(k)}
          onPress={() => {
            if (cur.current !== k) feel.nav();
            onGo(k);
          }}
          style={s.pill}
        >
          <PillLabel i={n} label={label} at={at} />
        </Pressable>
      ))}
    </View>
  );
}

// ---- the podium ----

const DEPTH = 12;
const BOX_H = [0, 96, 74, 58];
/** Gold, silver, bronze (the colours every child already knows): the top face, then the front from top to bottom. */
const BOX_C: Record<number, [string, string, string]> = {
  1: ["#ffe9a8", "#ffd04e", "#f2a20f"],
  2: ["#f3f2f9", "#e3e1ef", "#bdb9d4"],
  3: ["#fbdcc7", "#f6c7a4", "#dc9467"],
};

/** A podium's box: a lighter top face seen from above, a front face that fades down into the card, his place on it. */
function Box({ rank }: { rank: number }) {
  const r = Math.min(Math.max(rank, 1), 3);
  const h = BOX_H[r];
  const [top, a, b] = BOX_C[r];
  return (
    <View style={{ width: "100%", height: h + DEPTH }}>
      <Svg width="100%" height={h + DEPTH} viewBox={`0 0 100 ${h + DEPTH}`} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`front${r}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={a} />
            <Stop offset="0.6" stopColor={b} />
            <Stop offset="1" stopColor={b} stopOpacity={0.2} />
          </LinearGradient>
        </Defs>
        <Path d={`M7 0H93L100 ${DEPTH}H0Z`} fill={top} />
        <Rect x={0} y={DEPTH} width={100} height={h} fill={`url(#front${r})`} />
        <Rect x={0} y={DEPTH} width={100} height={2.5} fill="#ffffff" opacity={0.45} />
      </Svg>
      <View style={[s.boxNum, { top: DEPTH }]} pointerEvents="none">
        <Txt w="heavy" size={r === 1 ? 32 : 26} color="#ffffff" style={s.boxNumT}>
          {rank}
        </Txt>
      </View>
    </View>
  );
}

/** The gold crown over #1 (the family app's own path), bobbing. */
function Crown() {
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  // It bobs only while the leaderboard is on the screen (ui/awake.ts).
  useLoop(
    y,
    () => {
      "worklet";
      return withRepeat(withTiming(-4, { duration: 1000, easing: Easing.inOut(Easing.quad) }), -1, true);
    },
    !reduce,
  );
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <Animated.View style={[s.crown, bob]} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Svg width={30} height={30} viewBox="0 0 24 24">
        <Path d="M3 8.5l4.5 4 4.5-7 4.5 7 4.5-4-2 10.5H5z" fill={C.gold} stroke={C.gold3d} strokeWidth={1.2} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

/** One place on the podium: the face, the name, the XP, the box; the whole column rises when the list shows (quickly:
 * a long stagger read as lag when he switched lists). */
function Pod({ x, slot, m }: { x: Placed; slot: number; m: Marks }) {
  const rank = x.rank ?? 3;
  const mine = x.r.id === m.me;
  return (
    <Animated.View entering={FadeInDown.delay([50, 0, 100][slot]).springify().damping(15).stiffness(220)} style={{ flex: slot === 1 ? 1.14 : 1, minWidth: 0 }}>
      <Pressable
        testID={`race-pod-${rank}`}
        accessibilityRole="button"
        accessibilityLabel={`${rank}: ${mine ? "You" : x.r.n}, ${x.r.xp} XP`}
        onPress={() => m.onOpen(x.r)}
        style={({ pressed }) => [s.pod, rank === 1 && { paddingTop: 28 }, pressed && { transform: [{ scale: 0.97 }] }]}
      >
        {rank === 1 && <Crown />}
        <View style={x.r.id === m.goat ? { marginBottom: 10 } : null}>
          <RFace r={x.r} size={58} m={m} ring={mine} />
        </View>
        <View style={{ alignSelf: "stretch", marginTop: 4 }}>
          <Name r={x.r} text={mine ? "You" : firstName(x.r.n)} size={14} crown={m.crowns.has(x.r.id)} center />
        </View>
        <View style={s.podXp}>
          <Gem size={13} />
          <Txt w="heavy" size={13.5} color={C.gemInk}>
            {num(x.r.xp)}
          </Txt>
        </View>
        <View style={{ alignSelf: "stretch", marginTop: 6 }}>
          <Box rank={rank} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** The top three: 2nd, 1st, 3rd (the winner in the middle, highest). */
export function Podium({ rows, m }: { rows: Placed[]; m: Marks }) {
  const order = [rows[1], rows[0], rows[2]];
  return (
    <View style={s.podium} accessibilityLabel="The top three">
      {order.map((x, i) => (x ? <Pod key={x.r.id} x={x} slot={i} m={m} /> : <View key={`e${i}`} style={{ flex: i === 1 ? 1.14 : 1 }} />))}
    </View>
  );
}

// ---- the GOAT ----

const MEDAL = require("../../assets/race/goat-medal.webp") as number;

/**
 * The GOAT medal (goat.tsx's own, his ask "a very stylish badge"): a gold coin with depth in a gold laurel, a violet star,
 * a violet ribbon with GOAT; a light sweeps across it every 4 s, and the big one floats. Never a goat animal. The drawing
 * is a picture (mobile/scripts/goatMedal.py: it mounts at once; the live drawing made the GOAT card come late), the word
 * and the light are drawn over it.
 */
export const GoatMedal = memo(function GoatMedal({ size = 104, hero = false }: { size?: number; hero?: boolean }) {
  const reduce = useReducedMotion();
  const k = size / 120;
  const sweep = useSharedValue(0);
  const float = useSharedValue(0);
  // The shine waits (0–60 % of 4 s), crosses the coin (60–90 %), waits again; the big one floats. Only while its page is
  // on the screen (ui/awake.ts).
  useLoop(
    sweep,
    () => {
      "worklet";
      return withRepeat(withSequence(withDelay(2400, withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) })), withDelay(400, withTiming(0, { duration: 0 }))), -1);
    },
    !reduce,
  );
  useLoop(
    float,
    () => {
      "worklet";
      return withRepeat(withTiming(-4, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true);
    },
    !reduce && hero,
  );
  const shine = useAnimatedStyle(() => ({ transform: [{ translateX: sweep.get() * 160 * k }, { rotate: "20deg" }] }));
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: float.get() }] }));
  return (
    <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants">
      {hero && <View style={[s.medalShade, { left: 30 * k, width: 60 * k, height: 8 * k, borderRadius: 4 * k, top: 108 * k }]} />}
      <Animated.View style={[StyleSheet.absoluteFill, up]}>
        <Image source={MEDAL} style={{ width: size, height: size }} fadeDuration={0} />
        {/* The light across the coin: a bar inside the coin's circle. */}
        <View style={[s.coinClip, { left: 27 * k, top: 21 * k, width: 66 * k, height: 66 * k, borderRadius: 33 * k }]} pointerEvents="none">
          <Animated.View style={[s.shine, { left: -57 * k, top: -30 * k, width: 16 * k, height: 126 * k }, shine]} />
        </View>
        <View style={[s.goatWord, { top: 80 * k, height: 18 * k }]} pointerEvents="none">
          <Txt w="heavy" size={14 * k} color="#ffffff" style={{ letterSpacing: 1.6 * k, lineHeight: 18 * k }}>
            GOAT
          </Txt>
        </View>
      </Animated.View>
    </View>
  );
});

/** The GOAT list's top: the GOAT on his own card (the medal, his face and name, XP ever, his grade). */
export function GoatCard({ x, m }: { x: Placed; m: Marks }) {
  const { r } = x;
  const mine = r.id === m.me;
  return (
    <Animated.View entering={FadeIn.duration(160)}>
      <Pressable
        testID="race-goat"
        accessibilityRole="button"
        accessibilityLabel={`The GOAT: ${mine ? "You" : r.n}, ${r.xp} XP`}
        onPress={() => m.onOpen(r)}
        style={({ pressed }) => [s.goatCard, mine && s.goatCardMe, pressed && { transform: [{ scale: 0.98 }] }]}
      >
        <GoatMedal size={104} hero />
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <Txt w="heavy" size={11.5} color={C.goldInk} style={{ letterSpacing: 1 }}>
            GREATEST OF ALL TIME
          </Txt>
          <View style={s.goatWho}>
            <Face name={r.n} pic={r.pic} size={40} />
            <Name r={r} text={mine ? "You!" : r.n} size={20} w="heavy" crown={false} />
          </View>
          <View style={s.goatXp}>
            <Gem size={15} />
            <Txt w="heavy" size={15} color={C.gem2}>
              {num(r.xp)} XP
            </Txt>
            {r.g !== null && <GradeChip g={r.g} />}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ---- the rows ----

const TILE_EDGE = 4;

/**
 * Everyone after the top three: a thick white tile with a 3D edge that sinks under his thumb; his own violet. No entering
 * animation: in a FlatList whose header grows after it (the online faces come a moment later) Reanimated left the rows
 * where they had started, over the header (6 Dec 2026, the emulator's pictures).
 */
export const Row = memo(function Row({ x, m }: { x: Placed; m: Marks }) {
  const { r } = x;
  const mine = r.id === m.me;
  const mv = moveOf(x.move);
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * (TILE_EDGE - 1) }] }));
  return (
    <View style={s.rowWrap}>
      <Pressable
        testID={`race-row-${r.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${x.rank}: ${mine ? "You" : r.n}, ${r.xp} XP`}
        onPressIn={() => {
          down.set(withTiming(1, { duration: 60 }));
          tick();
        }}
        onPressOut={() => down.set(withSpring(0, { damping: 14, stiffness: 420 }))}
        onPress={() => m.onOpen(r)}
        style={s.tileBox}
      >
        <View style={[s.tileEdge, mine && s.tileEdgeMe]} />
        <Animated.View style={[s.tile, mine && s.tileMe, face]}>
          <Txt w="heavy" size={17} color={mine ? C.brand2 : C.ink3} style={s.rank}>
            {x.rank}
          </Txt>
          <RFace r={r} size={34} m={m} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Name r={r} text={mine ? `${r.n} · You` : r.n} size={14.5} color={mine ? C.brand2 : C.ink} crown={m.crowns.has(r.id)} />
          </View>
          {m.grades && r.g !== null && <GradeChip g={r.g} />}
          {mv && (
            <Txt w="heavy" size={12.5} color={mv.up ? C.right : C.ink3} accessibilityLabel={mv.label}>
              {mv.t}
            </Txt>
          )}
          <View style={s.xp}>
            <Gem size={14} />
            <Txt w="heavy" size={15.5} color={C.gemInk}>
              {num(r.xp)}
            </Txt>
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
});

// ---- online now ----

/** The green dot before "Online", pulsing (a disc that scales and fades: the graphics chip's work). */
function LiveDot() {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useLoop(
    p,
    () => {
      "worklet";
      return withRepeat(withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.quad) }), -1, true);
    },
    !reduce,
  );
  const pulse = useAnimatedStyle(() => ({ opacity: 0.22 - 0.14 * p.get(), transform: [{ scale: 1 + 0.27 * p.get() }] }));
  return (
    <View style={s.liveDot} importantForAccessibility="no-hide-descendants">
      <Animated.View style={[s.livePulse, pulse]} />
      <View style={s.liveCore} />
    </View>
  );
}

/** Studying now (inside a Level, with the Stage) and Online (the rest), himself first, then his grade; a tap: a profile. */
export function OnlineCard({ studying, online, m }: { studying: RaceRow[]; online: RaceRow[]; m: Marks }) {
  if (!studying.length && !online.length) return null;
  const faces = (rows: RaceRow[], lv: boolean) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.onlRow}>
      {rows.slice(0, ONLINE_MAX).map((r) => (
        <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={r.id === m.me ? "You" : r.n} onPress={() => m.onOpen(r)} style={({ pressed }) => [s.onlC, pressed && { transform: [{ scale: 0.94 }] }]}>
          <RFace r={r} size={34} m={m} chip={false} />
          <Txt w="bold" size={12} color={r.id === m.me ? C.brand : C.ink} numberOfLines={1} style={{ maxWidth: 56 }}>
            {r.id === m.me ? "You" : firstName(r.n)}
          </Txt>
          {lv && (m.study[r.id] ?? 0) > 0 && (
            <Txt w="bold" size={10.5} color="#15803d" style={{ marginTop: -2 }}>
              Stage {m.study[r.id]}
            </Txt>
          )}
        </Pressable>
      ))}
      {rows.length > ONLINE_MAX && (
        <View style={s.onlMore}>
          <Txt w="heavy" size={13} color={C.ink2}>
            +{rows.length - ONLINE_MAX}
          </Txt>
        </View>
      )}
    </ScrollView>
  );
  return (
    <Card testID="race-online">
      {studying.length > 0 && (
        <>
          <H2 right={studying.length}>
            <Txt size={15}>✏️</Txt>
            <Txt w="heavy" size={18.5}>
              Studying now
            </Txt>
          </H2>
          {faces(studying, true)}
        </>
      )}
      {online.length > 0 && (
        <View style={studying.length ? { marginTop: 10 } : null}>
          <H2 right={online.length}>
            <LiveDot />
            <Txt w="heavy" size={18.5}>
              Online
            </Txt>
          </H2>
          {faces(online, false)}
        </View>
      )}
    </Card>
  );
}

// ---- not started yet, the grade cup ----

/** The ones with no XP yet (this week, or ever): names only, no number; still tappable. */
export function NotYetCard({ rows, m, week }: { rows: Placed[]; m: Marks; week: boolean }) {
  if (!rows.length) return null;
  return (
    <Card testID="race-notyet">
      <View accessibilityLabel={week ? "Not started this week" : "Not started yet"}>
        <H2 right={rows.length}>
          <Txt w="heavy" size={18.5}>
            இன்னும் தொடங்கவில்லை
          </Txt>
        </H2>
        <View style={s.ny}>
          {rows.map(({ r }) => {
            const mine = r.id === m.me;
            return (
              <Pressable
                key={r.id}
                testID={`race-ny-${r.id}`}
                accessibilityRole="button"
                accessibilityLabel={mine ? "You" : r.n}
                onPress={() => m.onOpen(r)}
                style={({ pressed }) => [s.nyc, mine && s.nycMe, pressed && { transform: [{ scale: 0.97 }] }]}
              >
                <RFace r={r} size={26} m={m} chip={false} />
                <View style={{ flexShrink: 1, minWidth: 0 }}>
                  <Name r={r} text={mine ? "You" : firstName(r.n)} size={13.5} color={mine ? C.brand2 : C.ink2} crown={m.crowns.has(r.id)} />
                </View>
                {m.grades && r.g !== null && <GradeChip g={r.g} small />}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Card>
  );
}

/** A grade's bar in the cup, growing from the left when it shows. */
function CupBar({ pct, tone, i }: { pct: number; tone: "me" | "lead" | "plain"; i: number }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) p.set(withDelay(120 + i * 70, withSpring(1, { damping: 16, stiffness: 120 })));
  }, [reduce, p, i]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0, p.get()) }] }));
  return (
    <View style={s.cupBar}>
      <Animated.View style={[s.cupFill, { width: `${pct}%`, backgroundColor: tone === "me" ? C.brand : tone === "lead" ? C.gold : C.brandMid }, grow]} />
    </View>
  );
}

/** The grade cup: each grade's share of students who learned this week, best first; his grade violet, the leader gold. */
export function GradeCup({ rows, grade }: { rows: RaceRow[]; grade: number | null }) {
  const cup = cupOf(rows);
  if (cup.length < 2) return null;
  return (
    <Card testID="race-cup">
      <H2 right="இந்த வாரம் கற்றவர்கள்">
        <Image source={TROPHY} style={{ width: 28, height: 28, marginLeft: -4, marginRight: -4 }} fadeDuration={0} />
        <Txt w="heavy" size={18.5}>
          Grade cup
        </Txt>
      </H2>
      <View style={{ gap: 7 }}>
        {cup.map((c, i) => {
          const me = c.g === grade;
          return (
            <View key={c.g} style={s.cupRow}>
              <View style={[s.cupG, me && { backgroundColor: C.brand }]}>
                <Txt w="heavy" size={14} color={me ? "#ffffff" : C.brand2}>
                  {c.g}
                </Txt>
              </View>
              <CupBar pct={cupPct(c)} tone={me ? "me" : i === 0 && c.n > 0 ? "lead" : "plain"} i={i} />
              <Txt w="heavy" size={13} color={C.ink2} style={{ minWidth: 38, textAlign: "right" }}>
                {c.n}/{c.of}
              </Txt>
            </View>
          );
        })}
      </View>
      <Txt size={13} color={C.ink2} style={{ marginTop: 10, lineHeight: 19 }}>
        உன் வகுப்பில் எல்லோரும் ஒரு Level செய்தால் Grade cup உங்களுடையது!
      </Txt>
    </Card>
  );
}

// ---- the owl ----

/** The race's owl (the family app's OwlBadge on Race): cool at #1, strong while racing, happy before he starts; a tap and it cheers. */
export function RaceOwl({ mood }: { mood: "cool" | "strong" | "happy" }) {
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (!cheer) return;
    const t = setTimeout(() => setCheer(false), 1800);
    return () => clearTimeout(t);
  }, [cheer]);
  return (
    <View style={s.owlSpot}>
      {/* A soft lavender glow behind it and its shadow on the ground, as Us's top. */}
      <Svg style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
        <Defs>
          <RadialGradient id="raceGlow" cx="50%" cy="46%" r="50%">
            <Stop offset="0" stopColor={C.lav} stopOpacity={1} />
            <Stop offset="0.62" stopColor={C.lav} stopOpacity={0.7} />
            <Stop offset="1" stopColor={C.lav} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="raceShade" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#281e6e" stopOpacity={0.16} />
            <Stop offset="1" stopColor="#281e6e" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={52} cy={50} r={52} fill="url(#raceGlow)" />
        <Ellipse cx={52} cy={108} rx={34} ry={6} fill="url(#raceShade)" />
      </Svg>
      <Owl
        size={100}
        tone="white"
        mood={cheer ? "cheer" : mood}
        onPress={() => {
          setCheer(true);
          sound("giggle");
          feel.right(3);
        }}
        testID="race-owl"
      />
    </View>
  );
}

const s = StyleSheet.create({
  card: { marginTop: 12, padding: 16, borderRadius: 24, backgroundColor: "#ffffff", ...SHADOW },
  h2: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", minWidth: 0 },
  gchip: { minWidth: 24, height: 22, paddingHorizontal: 5, borderRadius: 8, backgroundColor: C.lav, alignItems: "center", justifyContent: "center" },
  gchipS: { minWidth: 20, height: 18, borderRadius: 7 },
  goatRing: { position: "absolute", left: -4.5, top: -4.5, right: -4.5, bottom: -4.5, borderWidth: 2.5, borderColor: C.gold },
  meRing: { position: "absolute", left: -3, top: -3, right: -3, bottom: -3, borderWidth: 3, borderColor: C.brand },
  meRing2: { position: "absolute", left: -6, top: -6, right: -6, bottom: -6, borderWidth: 3, borderColor: "rgba(108,92,231,0.25)" },
  goatChip: { position: "absolute", alignSelf: "center", bottom: -8, paddingHorizontal: 5, paddingTop: 2, paddingBottom: 1, borderRadius: 999, backgroundColor: C.gold, borderBottomWidth: 1.5, borderBottomColor: C.gold3d },
  goatChipL: { bottom: -9, paddingHorizontal: 7 },
  online: { position: "absolute", right: 1, bottom: 1, backgroundColor: ONLINE, borderWidth: 2.5, borderColor: "#ffffff" },
  study: { position: "absolute", right: -2, bottom: -2, backgroundColor: "#ffffff", borderWidth: 2, borderColor: ONLINE, alignItems: "center", justifyContent: "center" },
  // The three lists: a white track 48 high, the see-through violet thumb inside it.
  pills: { flexDirection: "row", height: 48, padding: 4, borderRadius: 24, backgroundColor: "#ffffff", marginTop: 16, ...SHADOW },
  thumb: { position: "absolute", left: 4, top: 4, height: 40, borderRadius: 20, backgroundColor: PILL_TINT },
  pill: { flex: 1, alignItems: "stretch", justifyContent: "center" },
  pillIn: { alignItems: "center", justifyContent: "center" },
  // The podium (raceTab.tsx .f-podium: 1fr 1.14fr 1fr, 8 apart).
  podium: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  pod: { alignItems: "center", gap: 2 },
  podXp: { flexDirection: "row", alignItems: "center", gap: 3 },
  crown: { position: "absolute", top: -6, alignSelf: "center" },
  boxNum: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  boxNumT: { textShadowColor: "rgba(0,0,0,0.16)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  // The GOAT's card (profile.css .f-goatc): a gold edge, gold-soft fading to white.
  goatCard: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingLeft: 8, paddingRight: 14, borderRadius: 22, borderWidth: 2, borderColor: C.gold, backgroundColor: "#fff9ea" },
  goatCardMe: { borderColor: C.brand },
  goatWho: { flexDirection: "row", alignItems: "center", gap: 8 },
  goatXp: { flexDirection: "row", alignItems: "center", gap: 4 },
  coinClip: { position: "absolute", overflow: "hidden" },
  medalShade: { position: "absolute", backgroundColor: "rgba(224,148,0,0.18)" },
  shine: { position: "absolute", backgroundColor: "rgba(255,255,255,0.6)" },
  goatWord: { position: "absolute", left: 0, right: 0, alignItems: "center", justifyContent: "center" },
  // A row: a tile 58 high on a 4 deep edge, 8 apart.
  rowWrap: { marginBottom: 8 },
  tileBox: { height: 58 + TILE_EDGE },
  tileEdge: { position: "absolute", left: 0, right: 0, top: TILE_EDGE, height: 58, borderRadius: 18, backgroundColor: C.line2 },
  tileEdgeMe: { backgroundColor: C.brandMid },
  tile: { height: 58, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: "#ffffff", borderWidth: 2, borderColor: "#ffffff" },
  tileMe: { backgroundColor: C.brandSoft, borderColor: C.brand },
  rank: { width: 24, textAlign: "center" },
  xp: { flexDirection: "row", alignItems: "center", gap: 4 },
  // Online now (profile.css .f-onl-row, .f-onl-c).
  liveDot: { width: 12, height: 12, alignItems: "center", justifyContent: "center" },
  livePulse: { position: "absolute", width: 15, height: 15, borderRadius: 8, backgroundColor: ONLINE },
  liveCore: { width: 9, height: 9, borderRadius: 5, backgroundColor: ONLINE },
  onlRow: { gap: 10, paddingHorizontal: 2, paddingBottom: 4 },
  onlC: { width: 56, alignItems: "center", gap: 4 },
  onlMore: { alignSelf: "center", paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: C.bg },
  // Not started (family.css .f-ny, .f-nyc).
  ny: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  nyc: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%", paddingVertical: 4, paddingLeft: 4, paddingRight: 10, borderRadius: 999, backgroundColor: C.bg, borderWidth: 2, borderColor: C.bg },
  nycMe: { backgroundColor: C.brandSoft, borderColor: C.brand },
  // The grade cup (family.css .f-gcupl).
  cupRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  cupG: { width: 30, height: 26, borderRadius: 9, backgroundColor: C.lav, alignItems: "center", justifyContent: "center" },
  cupBar: { flex: 1, height: 10, borderRadius: 5, backgroundColor: C.line, overflow: "hidden" },
  cupFill: { height: 10, borderRadius: 5, transformOrigin: "left" },
  owlSpot: { width: 104, height: 114, alignItems: "center", justifyContent: "flex-start", paddingTop: 2 },
});
