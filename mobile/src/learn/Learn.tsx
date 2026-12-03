// Learn, native (Part B, 3 Dec 2026): the whole syllabus of his grade as one map, as the family app shows it
// (src/family/map.tsx), drawn by the phone itself: each World's road drawn once on the GPU (Skia: the road, its purple up
// to where he is, its dashed middle, the rings), the Stages as views that pop in and sink under the thumb, START bobbing
// over his Stage with the owl beside it, the trophy at each World's end. Every rule is the server's (family:me) and the
// family app's: a tap on a Stage opens the family app's own Stage screen (its Levels, videos, photos, gates), a locked
// or "soon" Stage says why here, as there.

import { Canvas, DashPathEffect, Path, Skia } from "@shopify/react-native-skia";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { levelsDone, nextPlay, type FamilyMe, type World } from "../lib/today";
import { Flame, Gem, Pill, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { BAR_SPACE } from "../ui/TabBar";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import { coachWords, focusOf, roadOf, roadPath, tapOf, withBooks, worldGroups, worldWords, type NodeState, type WorldGroup } from "./map";

const ICON = {
  check: require("../../assets/map/check-white.png") as number,
  lock: require("../../assets/map/lock-grey.png") as number,
  star: require("../../assets/map/star-white.png") as number,
  cupWon: require("../../assets/map/trophy-white.png") as number,
  cup: require("../../assets/map/trophy-grey.png") as number,
  play: require("../../assets/map/play-gold.png") as number,
  next: require("../../assets/map/next-violet.png") as number,
};

const SIDE = 10; // the road's room from the screen's edges
const NODE = 66;
const NOW = 76;

type Props = {
  me: FamilyMe | null;
  busy: boolean;
  load: () => void | Promise<void>;
  /** Opens a Stage in the family app's own Stage screen. */
  onStage: (w: World) => void;
  /** His next Level in the family app (Learn's Continue there). */
  onPlay: () => void;
  bar: boolean;
};

export function Learn({ me, busy, load, onStage, onPlay, bar }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const roadW = width - SIDE * 2;
  const scroll = useRef<ScrollViewInstance>(null);
  const placed = useRef<Record<string, number>>({});
  const scrolled = useRef(false);
  const now = Date.now();

  const view = useMemo(() => {
    if (!me) return null;
    const m = withBooks(me);
    const next = nextPlay(m);
    const focus = focusOf(m, next);
    const groups = worldGroups(m);
    return { m, next, focus, groups, g: focus ? groups.find((x) => x.stages.includes(focus)) : undefined };
  }, [me]);

  // Once his World is laid out, the map glides to his Stage if it is below the first screen (once a visit): the top card
  // with its Level button stays in view whenever his Stage fits under it.
  const onPlaced = (key: string, y: number) => {
    placed.current[key] = y;
    const f = view?.focus;
    const g = view?.g;
    if (scrolled.current || !f || !g || placed.current[g.key] === undefined) return;
    const i = g.stages.indexOf(f);
    const stop = roadOf(g, f).stops[i];
    if (!stop) return;
    scrolled.current = true;
    const at = placed.current[g.key] + stop.y;
    if (at + NOW < height - (bar ? BAR_SPACE : 0) - insets.bottom) return;
    setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, at - height * 0.5), animated: true }), 450);
  };

  const tap = (w: World, st: NodeState) => {
    if (!view) return;
    const t = tapOf(view.m, w, st);
    if (t.k === "soon") {
      sound("tap");
      return toast(`Stage ${w.no}: விரைவில் app இல் வரும்.`);
    }
    if (t.k === "lock") {
      sound("wrong");
      feel.wrong();
      return toast("இது பூட்டப்பட்டுள்ளது: முன்னுள்ள Stage ஐ முடி, அல்லது வகுப்பில் கேள்.");
    }
    sound(t.k === "pay" ? "wrong" : "pop");
    onStage(w);
  };

  if (!me || !view) {
    return (
      <View style={[s.page, s.wait]} testID="learn">
        <Owl size={120} />
      </View>
    );
  }
  const { m, next, focus, groups, g } = view;
  const coach = coachWords(me, focus, next?.n ?? null, now);
  const done = focus ? levelsDone(focus) : 0;

  return (
    <View style={s.page} testID="learn">
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + (bar ? BAR_SPACE : 0) + 24 }}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={() => void load()} colors={[C.brand]} progressViewOffset={insets.top} />}
      >
        <View style={[s.hero, { paddingTop: insets.top + 12 }]}>
          <View style={s.heroTop}>
            <View style={{ flex: 1 }}>
              <Txt w="heavy" size={12} color={C.brandMid} style={s.kicker}>
                {focus ? worldWords(g).toUpperCase() : me.ol ? "O/L" : me.grade ? `GRADE ${me.grade}` : "ARISTORA"}
              </Txt>
            </View>
            <Pill onViolet>
              <Flame size={17} lit={me.streak.days > 0} />
              <Txt w="heavy" size={15} color="#ffffff">
                {me.streak.days}
              </Txt>
            </Pill>
            <Pill onViolet>
              <Gem size={17} />
              <Txt w="heavy" size={15} color="#ffffff">
                {me.xp}
              </Txt>
            </Pill>
          </View>
          <View style={s.heroBody}>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt w="heavy" size={focus && focus.ta.length > 18 ? 21 : 25} color="#ffffff" numberOfLines={3} style={{ lineHeight: 32 }}>
                {focus ? focus.ta : "Your syllabus"}
              </Txt>
              <Txt w="semi" size={14} color={C.brandMid} numberOfLines={2}>
                {focus ? focus.en : me.ol ? "ஒவ்வொரு பகுதியும் ஒரு World." : "ஒவ்வொரு தவணையும் ஒரு World."}
              </Txt>
              {focus && (
                <View style={s.glass}>
                  <Txt w="heavy" size={12} color="#ffffff" style={{ letterSpacing: 0.8 }}>
                    STAGE {focus.no}
                  </Txt>
                </View>
              )}
            </View>
            <Owl size={104} tone="white" mood={focus?.allDone ? "cheer" : "idle"} />
          </View>
          {focus && (
            <View style={s.heroFoot}>
              <View style={{ flex: 1, gap: 6 }}>
                <Dashes done={done} of={focus.levels.length} />
                <Txt w="bold" size={13} color={C.brandMid}>
                  {done} / {focus.levels.length} Levels
                </Txt>
              </View>
              {next ? (
                <Shine on={!me.streak.today}>
                  <Press
                    label={`Level ${next.d}`}
                    tone="gold"
                    onPress={onPlay}
                    icon={<Image source={ICON.play} style={s.btnIcon} />}
                    style={{ minWidth: 150 }}
                    testID="learn-continue"
                  />
                </Shine>
              ) : (
                <Press label={`Stage ${focus.no}`} tone="white" onPress={() => tap(focus, "now")} icon={<Image source={ICON.next} style={s.btnIcon} />} testID="learn-stage" />
              )}
            </View>
          )}
        </View>

        <Animated.View entering={FadeInDown.delay(120).springify().damping(15)} style={s.coach}>
          <Owl size={46} mood={coach.cheer ? "cheer" : "idle"} still={!coach.cheer} />
          <Txt w="semi" size={14.5} color={C.ink} style={{ flex: 1, lineHeight: 21 }}>
            {coach.text}
          </Txt>
          {coach.flame && <Flame size={22} lit={false} />}
        </Animated.View>

        {groups.map((x) => (
          <WorldMap key={x.key} g={x} me={m} focus={focus} width={roadW} onTap={tap} onPlaced={(y) => onPlaced(x.key, y)} />
        ))}
        {me.worlds.length === 0 && (
          <Txt w="semi" size={15} color={C.ink2} style={s.none}>
            உன் பாடத்திட்டம் விரைவில் வரும்.
          </Txt>
        )}
      </ScrollView>
    </View>
  );
}

/** A World: its banner, then its road with its Stages and the trophy at the end. */
function WorldMap(props: { g: WorldGroup; me: FamilyMe; focus: World | null; width: number; onTap: (w: World, st: NodeState) => void; onPlaced: (y: number) => void }) {
  const { g, focus, width } = props;
  const r = useMemo(() => roadOf(g, focus), [g, focus]);
  const top = useRef(0);
  const paths = useMemo(() => {
    const bed = Skia.Path.MakeFromSVGString(roadPath(r.stops, width));
    const done = r.reached > 0 ? Skia.Path.MakeFromSVGString(roadPath(r.stops.slice(0, r.reached + 1), width)) : null;
    // Each open Stage's ring: how far he is in it.
    const rings = g.stages.map((w, i) => {
      const st = r.states[i];
      if (st !== "open" && st !== "now") return null;
      const all = w.levels.length;
      const k = all ? levelsDone(w) / all : 0;
      const R = (st === "now" ? NOW : NODE) / 2 + 7;
      const cx = (r.stops[i].x * width) / 100;
      const cy = r.stops[i].y;
      const back = Skia.Path.Circle(cx, cy, R);
      const arc = k > 0 ? Skia.PathBuilder.Make().addArc({ x: cx - R, y: cy - R, width: R * 2, height: R * 2 }, -90, Math.max(8, 360 * k)).detach() : null;
      return { back, arc, st };
    });
    return { bed, done, rings };
  }, [r, width, g.stages]);
  // The purple runs up the road to where he is, the first time the map shows.
  const run = useSharedValue(0);
  useEffect(() => {
    run.set(withDelay(300, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })));
  }, [run]);

  return (
    <View style={s.world} onLayout={(e) => (top.current = e.nativeEvent.layout.y)}>
      <View style={s.banner}>
        <View style={[s.wno, r.won && { backgroundColor: C.gold }]}>
          <Txt w="heavy" size={9.5} color={r.won ? C.goldInk : C.brandMid} style={{ letterSpacing: 1 }}>
            WORLD
          </Txt>
          <Txt w="heavy" size={22} color={r.won ? C.goldInk : "#ffffff"} style={{ lineHeight: 26 }}>
            {g.no}
          </Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt w="heavy" size={17} color={C.ink} numberOfLines={2}>
            {g.name}
          </Txt>
          <Txt w="semi" size={12.5} color={C.ink3}>
            {g.stages.length} Stages{r.books < g.stages.length ? ` · ${r.books} ready` : ""}
          </Txt>
        </View>
        <View style={[s.wdone, r.won && { backgroundColor: C.goldSoft, borderColor: C.gold }]}>
          <Txt w="heavy" size={14} color={r.won ? C.goldInk : C.brand}>
            {r.finished}/{r.books}
          </Txt>
        </View>
      </View>
      <View style={{ height: r.height, marginHorizontal: SIDE }} onLayout={(e) => props.onPlaced(top.current + e.nativeEvent.layout.y)}>
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          {paths.bed && <Path path={paths.bed} style="stroke" strokeWidth={24} color={C.lav} strokeCap="round" strokeJoin="round" />}
          {paths.done && <Path path={paths.done} style="stroke" strokeWidth={24} color={C.brandMid} strokeCap="round" strokeJoin="round" end={run} />}
          {paths.bed && (
            <Path path={paths.bed} style="stroke" strokeWidth={3} color="#ffffff" strokeCap="round">
              <DashPathEffect intervals={[9, 11]} />
            </Path>
          )}
          {paths.rings.map((x, i) =>
            x ? (
              <Path key={i} path={x.back} style="stroke" strokeWidth={6} color={x.st === "now" ? C.goldSoft : C.line2} />
            ) : null,
          )}
          {paths.rings.map((x, i) =>
            x?.arc ? <Path key={`a${i}`} path={x.arc} style="stroke" strokeWidth={6} strokeCap="round" color={x.st === "now" ? C.gold : C.brand} /> : null,
          )}
        </Canvas>
        {g.stages.map((w, i) => (
          <StageNode key={w.unitId} w={w} st={r.states[i]} at={r.stops[i]} i={i} width={width} payNote={!!w.pay} onTap={props.onTap} />
        ))}
        <Cup at={r.stops[r.stops.length - 1]} won={r.won} width={width} />
      </View>
    </View>
  );
}

const LOOK: Record<NodeState, { face: string; edge: string; ring?: string }> = {
  done: { face: C.brand, edge: C.brand3 },
  now: { face: C.gold, edge: C.gold3d },
  open: { face: "#ffffff", edge: C.line2, ring: C.brandMid },
  lock: { face: "#eeecf6", edge: "#d9d5ea" },
  soon: { face: "#f4f3fa", edge: "#e6e3f2" },
};

function StageNode(props: { w: World; st: NodeState; at: { x: number; y: number }; i: number; width: number; payNote: boolean; onTap: (w: World, st: NodeState) => void }) {
  const { w, st, at, width } = props;
  const size = st === "now" ? NOW : NODE;
  const x = (at.x * width) / 100;
  const right = at.x < 50; // the words go to the roomier side
  const look = LOOK[st];
  const down = useSharedValue(0);
  const press = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * 4 }, { scale: 1 - down.get() * 0.06 }] }));
  const all = w.levels.length;
  const d = levelsDone(w);
  const room = ((right ? 100 - at.x : at.x) * width) / 100 - size / 2 - 14;
  return (
    <View style={[s.nodeWrap, { left: x - size / 2, top: at.y - size / 2, width: size, height: size }]} pointerEvents="box-none">
      {st === "now" && <Pulse size={size} />}
      {st === "now" && <StartTag />}
      {st === "now" && (
        <View style={[s.mapOwl, right ? { right: size + 6 } : { left: size + 6 }]} pointerEvents="none" {...DECOR}>
          <Owl size={54} mood="cheer" />
        </View>
      )}
      <Animated.View entering={ZoomIn.delay(140 + props.i * 70).springify().damping(11)}>
        <Pressable
          testID={`stage-${w.unitId}`}
          accessibilityRole="button"
          accessibilityLabel={`Stage ${w.no}: ${w.ta}`}
          hitSlop={8}
          onPressIn={() => {
            down.set(withTiming(1, { duration: 70 }));
            feel.tap();
          }}
          onPressOut={() => down.set(withSpring(0, { damping: 12, stiffness: 380 }))}
          onPress={() => props.onTap(w, st)}
        >
          <View style={[s.nodeEdge, { width: size, height: size, borderRadius: size / 2, backgroundColor: look.edge }]} />
          <Animated.View
            style={[
              s.node,
              { width: size, height: size, borderRadius: size / 2, backgroundColor: look.face },
              look.ring ? { borderWidth: 3, borderColor: look.ring } : null,
              st === "soon" && s.soon,
              press,
            ]}
          >
            {st === "done" ? (
              <Image source={ICON.check} style={{ width: 30, height: 30 }} />
            ) : st === "lock" ? (
              <Image source={ICON.lock} style={{ width: 24, height: 24 }} />
            ) : st === "now" ? (
              <Image source={ICON.star} style={{ width: 34, height: 34 }} />
            ) : (
              <Txt w="heavy" size={22} color={st === "soon" ? C.ink3 : C.brand}>
                {w.no}
              </Txt>
            )}
          </Animated.View>
        </Pressable>
      </Animated.View>
      <View
        style={[s.cap, right ? { left: size + 12, alignItems: "flex-start" } : { right: size + 12, alignItems: "flex-end" }, { width: Math.max(90, room) }, st === "now" && { top: size / 2 + 4 }]}
        pointerEvents="none"
      >
        <Txt w="bold" size={11.5} color={st === "lock" || st === "soon" ? C.ink3 : C.ink2} numberOfLines={1} style={{ textAlign: right ? "left" : "right" }}>
          Stage {w.no}
          {st === "soon" ? " · soon" : props.payNote ? " · 🔒 Rs 500" : st === "open" || st === "now" ? ` · ${d}/${all}` : ""}
        </Txt>
        <Txt w="heavy" size={14} color={st === "soon" ? C.ink3 : C.ink} numberOfLines={2} style={{ textAlign: right ? "left" : "right", lineHeight: 19 }}>
          {w.ta}
        </Txt>
      </View>
    </View>
  );
}

/** START over his Stage: a gold tab that bobs. */
function StartTag() {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withRepeat(withSequence(withTiming(-5, { duration: 520, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 520, easing: Easing.inOut(Easing.quad) })), -1));
  }, [y]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <Animated.View style={[s.start, st]} pointerEvents="none" {...DECOR}>
      <Txt w="heavy" size={13} color={C.goldInk} style={{ letterSpacing: 1.2 }}>
        START
      </Txt>
      <View style={s.startTip} />
    </Animated.View>
  );
}

/** A soft gold ring that breathes out of his Stage. */
function Pulse({ size }: { size: number }) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1));
  }, [k]);
  const st = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - k.get()), transform: [{ scale: 1 + k.get() * 0.55 }] }));
  return <Animated.View style={[s.pulse, { width: size, height: size, borderRadius: size / 2 }, st]} pointerEvents="none" {...DECOR} />;
}

/** The trophy at a World's end: gold once every Stage of it is finished (it bounces in). */
function Cup({ at, won, width }: { at: { x: number; y: number }; won: boolean; width: number }) {
  const S = 58;
  return (
    <Animated.View
      entering={ZoomIn.delay(500).springify().damping(9)}
      style={[s.cup, { left: (at.x * width) / 100 - S / 2, top: at.y - S / 2, width: S, height: S, borderRadius: S / 2 }, won && s.cupWon]}
      pointerEvents="none"
    >
      <Image source={won ? ICON.cupWon : ICON.cup} style={{ width: 28, height: 28 }} />
    </Animated.View>
  );
}

/** How far into his Stage: one dash a Level. */
function Dashes({ done, of }: { done: number; of: number }) {
  return (
    <View style={s.dashes}>
      {Array.from({ length: Math.min(of, 24) }, (_, i) => (
        <View key={i} style={[s.dash, { backgroundColor: i < done ? C.gold : "rgba(255,255,255,0.28)" }]} />
      ))}
    </View>
  );
}

/** A soft gold glow behind the Level button while today's flame isn't lit yet (the button itself stays still). */
function Shine({ on, children }: { on: boolean; children: React.ReactNode }) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.set(on ? withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0, { duration: 900 })), -1) : withTiming(0));
  }, [on, k]);
  const st = useAnimatedStyle(() => ({ opacity: 0.15 + 0.5 * k.get() }));
  return (
    <View>
      <Animated.View style={[s.shine, st]} pointerEvents="none" {...DECOR} />
      {children}
    </View>
  );
}

/** A decoration that moves: never in the accessibility tree (TalkBack skips it, and the screen counts as still). */
const DECOR = { importantForAccessibility: "no-hide-descendants", accessibilityElementsHidden: true } as const;

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  wait: { alignItems: "center", justifyContent: "center" },
  hero: { backgroundColor: C.brand, paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  kicker: { letterSpacing: 1.6 },
  heroBody: { flexDirection: "row", alignItems: "center", marginTop: 10, gap: 8 },
  glass: { alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.18)" },
  heroFoot: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14 },
  btnIcon: { width: 18, height: 18 },
  dashes: { flexDirection: "row", gap: 4 },
  dash: { flex: 1, height: 7, borderRadius: 4, maxWidth: 28 },
  shine: { position: "absolute", left: -6, right: -6, top: -6, bottom: -2, borderRadius: 22, backgroundColor: C.goldHi },
  coach: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 12,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
  },
  world: { marginTop: 20 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    padding: 12,
    backgroundColor: "#ffffff",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.line,
  },
  wno: { width: 54, height: 54, borderRadius: 16, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  wdone: { minWidth: 52, paddingHorizontal: 10, height: 34, borderRadius: 17, borderWidth: 2, borderColor: C.lav, alignItems: "center", justifyContent: "center" },
  nodeWrap: { position: "absolute" },
  nodeEdge: { position: "absolute", top: 5 },
  node: { alignItems: "center", justifyContent: "center" },
  soon: { borderWidth: 2, borderColor: C.line2, borderStyle: "dashed" },
  cap: { position: "absolute", top: 6 },
  start: {
    position: "absolute",
    top: -44,
    alignSelf: "center",
    left: -12,
    right: -12,
    alignItems: "center",
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: C.gold,
    borderBottomWidth: 3,
    borderBottomColor: C.gold3d,
  },
  startTip: {
    position: "absolute",
    bottom: -9,
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 7,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: C.gold3d,
  },
  pulse: { position: "absolute", left: 0, top: 0, borderWidth: 4, borderColor: C.gold },
  mapOwl: { position: "absolute", top: -18 },
  cup: { position: "absolute", alignItems: "center", justifyContent: "center", backgroundColor: "#eceaf5", borderWidth: 3, borderColor: C.line2 },
  cupWon: { backgroundColor: C.gold, borderColor: C.gold3d },
  none: { textAlign: "center", marginTop: 40 },
});
