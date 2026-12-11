// What stands up on the board (5 Dec 2026): every stop's name, its START, its tags and its tap; the owl beside his Level
// (walking there along the road when he finished one since he last looked); classmates' faces; a chest after every 3rd
// Level; FINAL; the trophy. Each is a plain view in the scroll (so the page scrolls like any page and Back, taps and
// TalkBack work as usual), moved from where a flat page would put it to where the tilted board's camera puts it, and
// made as big as the board is there (layout.ts project). It moves with the scroll on the UI thread.

import { memo, useEffect, type ReactNode } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import type { FamilyRoad } from "../../../convex/family";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import type { World } from "../lib/today";
import { Face } from "../chat/parts";
import { usePics } from "../chat/pics";
import { useLoop } from "../ui/awake";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { LessonIcon } from "../ui/LessonIcon";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";
import { along, boardMatrix, project, type Cam, type Placed } from "./layout";
import { liveLevel, PUCK } from "./look";

const CHEST = require("../../assets/stage/chest.webp") as number;
const CHEST_OPEN = require("../../assets/stage/chest-open.webp") as number;
const CUP = require("../../assets/stage/trophy.webp") as number;
const CUP_GREY = require("../../assets/stage/trophy-grey.webp") as number;

/** A decoration that moves: never in the accessibility tree (TalkBack skips it; the screen counts as still). */
const DECOR = { importantForAccessibility: "no-hide-descendants", accessibilityElementsHidden: true } as const;

/** How big an upright thing may get or shrink (the far ones stay readable). */
const clampS = (s: number) => {
  "worklet";
  return Math.max(0.7, Math.min(1.28, s));
};

/** A box `size` wide centred on a board point, moved and sized by the camera. */
function Mark(props: { x: number; y: number; size: number; h?: number; scroll: SharedValue<number>; cam: Cam; children: ReactNode; testID?: string; pass?: boolean }) {
  const { x, y, size, scroll, cam } = props;
  const h = props.h ?? size;
  const st = useAnimatedStyle(() => {
    const sc = scroll.get();
    const q = project(boardMatrix(sc, cam), x, y);
    const flat = cam.top + y - sc;
    return { transform: [{ translateX: q.x - x }, { translateY: q.y - flat }, { scale: clampS(q.s) }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: x - size / 2, top: y - h / 2, width: size, height: h }, st]} pointerEvents={props.pass ? "box-none" : "auto"} testID={props.testID}>
      {props.children}
    </Animated.View>
  );
}

/** Anything standing on the board at a point of the road (a button under the trophy): it moves with the 3D road. */
export function Float(props: { x: number; y: number; w: number; h: number; scroll: SharedValue<number>; cam: Cam; children: ReactNode }) {
  return (
    <Mark x={props.x} y={props.y} size={props.w} h={props.h} scroll={props.scroll} cam={props.cam} pass>
      {props.children}
    </Mark>
  );
}

type Tap = (p: Placed) => void;

/** A stop's name, its tap, START over his Level, its tags (photos owed, checked at home, with the teacher, an answer). */
export const StopMark = memo(function StopMark(props: { w: World; p: Placed; width: number; scroll: SharedValue<number>; cam: Cam; last: boolean; faces?: FamilyRoad["mates"][number]; onTap: Tap; onFace: (names: string, mine: boolean) => void }) {
  const { w, p, width, scroll, cam } = props;
  const small = p.k !== "level";
  const R = PUCK.r * (small ? PUCK.small : 1);
  const box = R * 2 + 20;
  const right = p.x < width / 2;
  const live = p.k === "level" && liveLevel(w, p.l);
  const room = Math.max(90, (right ? width - p.x : p.x) - R - 26);
  const words = stopWords(w, p);
  return (
    <Mark x={p.x} y={p.y} size={box} scroll={scroll} cam={cam} pass>
      <Pressable
        onPress={() => props.onTap(p)}
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={words.a11y}
        testID={p.k === "level" ? `lv-${p.n}` : p.k === "lesson" ? `lesson-stop-${p.l.id}` : `video-stop-${p.n}`}
        hitSlop={6}
      />
      <View style={[s.words, right ? { left: box / 2 + R + 12, alignItems: "flex-start" } : { right: box / 2 + R + 12, alignItems: "flex-end" }, { width: room, top: box / 2 - 21 }]} pointerEvents="box-none">
        {p.k === "lesson" ? (
          <View style={[s.lessonName, { flexDirection: right ? "row" : "row-reverse" }]}>
            <LessonIcon size={17} color={p.l.done ? C.ink3 : C.gold3d} />
            <Txt w="heavy" size={14} color={C.ink} numberOfLines={1}>
              {words.name}
            </Txt>
          </View>
        ) : (
          <Txt w="heavy" size={small ? 14 : 15.5} color={words.grey ? C.ink3 : C.ink} numberOfLines={1} style={{ textAlign: right ? "left" : "right" }}>
            {words.name}
          </Txt>
        )}
        {!!words.sub && (
          <Txt w="semi" size={12.5} color={words.grey ? C.ink3 : C.ink2} numberOfLines={2} style={{ textAlign: right ? "left" : "right", lineHeight: 16 }}>
            {words.sub}
          </Txt>
        )}
        {p.k === "lesson" && p.l.pre && (
          // A lesson tester's stop that students don't get yet (Settings → Students → Family → Lesson tester).
          <View style={s.testTag} testID={`lesson-test-${p.l.id}`}>
            <Txt w="heavy" size={11} color={C.wrongInk} style={{ letterSpacing: 0.6 }}>
              {p.l.pre === "hidden" ? "TEST · hidden" : "TEST · no voice yet"}
            </Txt>
          </View>
        )}
        {props.faces && <Faces g={props.faces} mine={live} right={right} onFace={props.onFace} />}
      </View>
      {live && <StartTag box={box} />}
      {props.last && p.k === "level" && !live && (
        <View style={[s.final, { top: box / 2 - R - 34 }]} pointerEvents="none" {...DECOR}>
          <Txt w="heavy" size={11} color="#ffffff" style={{ letterSpacing: 1.2 }}>
            FINAL
          </Txt>
        </View>
      )}
      {p.k === "level" && <Tags l={p.l} box={box} R={R} />}
    </Mark>
  );
});

function stopWords(w: World, p: Placed): { name: string; sub: string; grey: boolean; a11y: string } {
  if (p.k === "lesson") return { name: p.l.done ? "Lesson ✓" : "Lesson", sub: p.l.t, grey: false, a11y: `Lesson before Level ${p.n}: ${p.l.t}${p.l.done ? ", done" : ""}${p.l.pre ? `, test: ${p.l.pre}` : ""}` };
  if (p.k === "video") {
    const sec = p.v.reduce((a, v) => a + v.sec, 0);
    const mmss = `${Math.floor(Math.round(sec) / 60)}:${String(Math.round(sec) % 60).padStart(2, "0")}`;
    return { name: p.v.length > 1 ? `▶ ${p.v.length} videos` : `▶ Video · ${mmss}`, sub: p.v.map((v) => v.t).join(", "), grey: false, a11y: `Video before Level ${p.n}: ${p.v.map((v) => v.t).join(", ")}` };
  }
  const l = p.l;
  const name = `Level ${l.nm ?? l.d ?? l.n}`;
  const live = liveLevel(w, l);
  const sub = live ? `${l.max} XP` : l.got !== undefined ? `${l.got}/${l.max} XP` : l.s === "class" ? "ஆசிரியரிடம்" : l.s === "check" ? "phone சரிபார்த்தது" : l.s === "pre" ? "முன்பே முடித்தது" : "";
  return { name, sub, grey: !live && (l.s === "later" || !w.open), a11y: `${name}: ${live ? "START" : l.s}` };
}

/** START over his Level: a gold tab that bobs. */
function StartTag({ box }: { box: number }) {
  const y = useSharedValue(0);
  // It bobs only while its page is on the screen (ui/awake.ts).
  useLoop(y, () => {
    "worklet";
    return withRepeat(withSequence(withTiming(-6, { duration: 540, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 540, easing: Easing.inOut(Easing.quad) })), -1);
  });
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <Animated.View style={[s.start, { top: -34 }, st]} pointerEvents="none" {...DECOR}>
      <Txt w="heavy" size={14} color={C.goldInk} style={{ letterSpacing: 1.3 }}>
        START
      </Txt>
      <View style={s.startTip} />
    </Animated.View>
  );
}

/** A Level's tags at its top corner: photos to send, checked at home, with the teacher, a teacher's answer. */
function Tags({ l, box, R }: { l: World["levels"][number]; box: number; R: number }) {
  const ph = l.ph ?? 0;
  const tag = ph > 0 ? { bg: C.gold, ink: C.goldInk, icon: "camera" as const, n: String(ph) } : l.s === "check" ? { bg: C.right, ink: "#ffffff", icon: "home" as const, n: "" } : l.s === "class" ? { bg: C.brandSoft, ink: C.brand, icon: "clock" as const, n: "" } : null;
  return (
    <>
      {tag && (
        <View style={[s.tag, { backgroundColor: tag.bg, left: box / 2 + R * 0.45, top: box / 2 - R - 4 }]} pointerEvents="none">
          <Icon name={tag.icon} size={12} color={tag.ink} width={2.6} />
          {!!tag.n && (
            <Txt w="heavy" size={11} color={tag.ink}>
              {tag.n}
            </Txt>
          )}
        </View>
      )}
      {!!l.nw && <View style={[s.dot, { left: box / 2 - R * 0.75, top: box / 2 - R + 2 }]} pointerEvents="none" />}
    </>
  );
}

/** Classmates on a Level: up to 3 faces and how many more (family:road never sends who is behind him). */
function Faces({ g, mine, right, onFace }: { g: FamilyRoad["mates"][number]; mine: boolean; right: boolean; onFace: (names: string, mine: boolean) => void }) {
  usePics(g.f.map((f) => f.pic));
  const names = g.f.map((f) => f.n).join(", ") + (g.c > g.f.length ? ` +${g.c - g.f.length}` : "");
  return (
    <Pressable onPress={() => onFace(names, mine)} style={[s.faces, { alignSelf: right ? "flex-start" : "flex-end" }]} accessibilityRole="button" accessibilityLabel={names}>
      {g.f.map((f, k) => (
        <View key={f.id} style={{ marginLeft: k ? -8 : 0 }}>
          <Face name={f.n} pic={f.pic} size={24} ring="#ffffff" />
        </View>
      ))}
      {g.c > g.f.length && (
        <Txt w="heavy" size={11.5} color={C.ink2} style={{ marginLeft: 4 }}>
          +{g.c - g.f.length}
        </Txt>
      )}
    </Pressable>
  );
}

/** A chest beside the road after every 3rd Level: shakes once it can open; open ones show their coins. */
export function ChestMark(props: { c: FamilyRoad["chests"][number]; at: { x: number; y: number }; scroll: SharedValue<number>; cam: Cam; got: number | null; onTap: () => void }) {
  const { c, at } = props;
  const shake = useSharedValue(0);
  const pop = useSharedValue(0);
  useLoop(
    shake,
    () => {
      "worklet";
      return withRepeat(withSequence(withDelay(1400, withTiming(1, { duration: 90 })), withTiming(-1, { duration: 120 }), withTiming(1, { duration: 120 }), withTiming(0, { duration: 90 })), -1);
    },
    c.s === "ready",
  );
  useEffect(() => {
    if (props.got === null) return;
    pop.set(0);
    pop.set(withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }));
  }, [props.got, pop]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${shake.get() * 9}deg` }, { scale: 1 + (pop.get() > 0 && pop.get() < 0.3 ? pop.get() : 0) }] }));
  const plus = useAnimatedStyle(() => ({ opacity: pop.get() > 0 && pop.get() < 1 ? 1 - pop.get() * 0.8 : 0, transform: [{ translateY: -pop.get() * 46 }] }));
  const open = c.s === "open" || c.s === "old";
  return (
    <Mark x={at.x} y={at.y} size={64} scroll={props.scroll} cam={props.cam} testID={`chest-${c.n}`}>
      <Pressable onPress={props.onTap} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={c.s === "ready" ? `Open the chest after Level ${c.n}` : `The chest after Level ${c.n}`}>
        <Animated.View style={[StyleSheet.absoluteFill, st]}>
          <Image source={open ? CHEST_OPEN : CHEST} style={{ width: 64, height: 64 }} fadeDuration={0} />
        </Animated.View>
      </Pressable>
      {c.s === "open" && (
        <Txt w="heavy" size={12} color={C.goldInk} style={s.coins} pointerEvents="none">
          +{c.c ?? 0}
        </Txt>
      )}
      <Animated.View style={[s.plus, plus]} pointerEvents="none">
        <Txt w="heavy" size={18} color={C.gold3d}>
          +{props.got ?? 0} 🪙
        </Txt>
      </Animated.View>
    </Mark>
  );
}

/** The trophy at the road's end: gold once every Level is done. */
export function CupMark({ at, won, scroll, cam }: { at: { x: number; y: number }; won: boolean; scroll: SharedValue<number>; cam: Cam }) {
  return (
    <Mark x={at.x} y={at.y - 34} size={78} scroll={scroll} cam={cam} pass>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" {...DECOR}>
        <Image source={won ? CUP : CUP_GREY} style={{ width: 78, height: 78 }} fadeDuration={0} />
      </View>
    </Mark>
  );
}

/**
 * The owl beside his Level (on the road's other side from its name), walking along the road from the stop where it
 * stood when he last looked: `from` and `to` are stops' indexes (the trophy is the last).
 */
export function OwlMark(props: { stops: { x: number; y: number }[]; from: number; to: number; width: number; scroll: SharedValue<number>; cam: Cam }) {
  const { stops, from, to, width, scroll, cam } = props;
  const walk = useSharedValue(from);
  useEffect(() => {
    if (from < to) {
      walk.set(from);
      sound("whoosh");
      walk.set(withDelay(500, withTiming(to, { duration: 900 + 500 * (to - from), easing: Easing.inOut(Easing.quad) })));
    } else walk.set(to);
  }, [from, to, walk]);
  const side = (p: { x: number }) => {
    "worklet";
    return p.x < width / 2 ? -1 : 1;
  };
  const st = useAnimatedStyle(() => {
    const t = walk.get();
    const i = Math.max(0, Math.min(stops.length - 1, Math.floor(t)));
    const j = Math.min(stops.length - 1, i + 1);
    const f = t - i;
    const a = stops[i];
    const b = stops[j];
    const at = j > i ? along(a, b, f) : a;
    const sd = side(a) * (1 - f) + side(b) * f;
    const bx = at.x + sd * 70;
    const sc = scroll.get();
    const q = project(boardMatrix(sc, cam), bx, at.y);
    return { transform: [{ translateX: q.x - 32 }, { translateY: q.y - (cam.top - sc) - 70 * clampS(q.s) }, { scale: clampS(q.s) }] };
  });
  return (
    <Animated.View style={[s.owl, st]} pointerEvents="none" {...DECOR}>
      <Owl size={64} mood="idle" />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  words: { position: "absolute" },
  lessonName: { alignItems: "center", gap: 5 },
  testTag: { marginTop: 3, paddingHorizontal: 7, height: 20, borderRadius: 10, backgroundColor: C.wrongSoft, justifyContent: "center" },
  start: {
    position: "absolute",
    alignSelf: "center",
    left: 0,
    right: 0,
    marginHorizontal: 4,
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
  final: { position: "absolute", alignSelf: "center", paddingHorizontal: 10, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  tag: { position: "absolute", flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 6, height: 20, borderRadius: 10, borderWidth: 2, borderColor: "#ffffff" },
  dot: { position: "absolute", width: 14, height: 14, borderRadius: 7, backgroundColor: C.wrong, borderWidth: 2, borderColor: "#ffffff" },
  faces: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  coins: { position: "absolute", bottom: -4, alignSelf: "center" },
  plus: { position: "absolute", top: -10, alignSelf: "center" },
  owl: { position: "absolute", left: 0, top: 0, width: 64, height: 64 },
});
