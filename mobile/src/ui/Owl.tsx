// Our owl, alive: the logo's own drawing (src/owl/drawing.ts, read from public/splash.html) drawn with Skia and moved
// on the phone's UI thread by one clock, so it never waits for the app's JavaScript.
// - idle: the web splash's own acting (src/splash.css): the head snaps right and left, the pupils look around, the
//   lids blink (a double blink too), the tassel swings behind every move, the cap hops, the wings shake, it breathes.
// - cheer: the family app's "cheer" (src/family/owl.tsx + family.css): eyes closed in a smile, a squash-and-stretch
//   hop, wings flapping, gold sparks twinkling around it.
// - talk / think / oops (4 Dec 2026, the lessons): the owl speaking his lines (the head nods to the voice, eyes on the
//   student), waiting for his answer (head tilted, eyes up), a wrong answer (a quick head shake, eyes down).
// Session 1 draws it with Skia (the Rive CLI could not be installed on the build machine); the same moods can move
// to a Rive file later without changing where the owl is used.

import { Canvas, Circle, Group, Oval, Path, Skia, rect, vec, type SkPath } from "@shopify/react-native-skia";
import { useEffect } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from "react-native-reanimated";
import { OWL } from "../owl/drawing";
import { C } from "./theme";

export type Mood = "idle" | "cheer" | "talk" | "think" | "oops";
const MOOD_N: Record<Mood, number> = { idle: 0, cheer: 1, talk: 2, think: 3, oops: 4 };
type Tone = "light" | "white";

// ---- Motion helpers (worklets: they run on the UI thread) ----

/** A CSS cubic-bezier timing function, solved with a few Newton steps. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  return (x: number) => {
    "worklet";
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const cx = 3 * x1 * t * (1 - t) * (1 - t) + 3 * x2 * t * t * (1 - t) + t * t * t - x;
      const d = 3 * x1 * (1 - t) * (1 - 3 * t) + 3 * x2 * t * (2 - 3 * t) + 3 * t * t;
      if (Math.abs(d) < 1e-6) break;
      t -= cx / d;
    }
    return 3 * y1 * t * (1 - t) * (1 - t) + 3 * y2 * t * t * (1 - t) + t * t * t;
  };
}
const SNAP = bezier(0.35, 0, 0.2, 1);
const IN_OUT = bezier(0.42, 0, 0.58, 1);

/** CSS-like keyframes: `stops` from 0 to 1, a value at each, the timing function inside each step. */
function kf(p: number, stops: readonly number[], vals: readonly number[], ease: (x: number) => number): number {
  "worklet";
  if (p <= stops[0]) return vals[0];
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i]) {
      const a = stops[i - 1];
      const b = stops[i];
      const t = b === a ? 1 : (p - a) / (b - a);
      return vals[i - 1] + (vals[i] - vals[i - 1]) * ease(t);
    }
  }
  return vals[vals.length - 1];
}
const DEG = Math.PI / 180;

// The splash's keyframes (src/splash.css), one loop of 5.6 s.
const LOOP_MS = 5600;
const HEAD_S = [0, 0.22, 0.26, 0.28, 0.41, 0.45, 0.47, 0.59, 0.64, 1];
const HEAD_V = [0, 0, 13, 11, 11, -12, -10, -10, 0, 0];
const LOOK_S = [0, 0.02, 0.07, 0.22, 0.27, 0.41, 0.46, 0.59, 0.64, 0.8, 0.86, 1];
const LOOK_LX = [0, 0, -15, -15, 1, 1, -31, -31, -15, -15, 0, 0];
const LOOK_RX = [0, 0, 15, 15, 31, 31, 1, 1, 15, 15, 0, 0];
const LOOK_Y = [0, 0, 19, 19, 19, 19, 19, 19, 19, 19, 0, 0];
const BLINK_S = [0, 0.11, 0.122, 0.132, 0.15, 0.51, 0.522, 0.532, 0.55, 0.7, 0.712, 0.726, 0.738, 0.754, 1];
const BLINK_V = [0, 0, 127, 127, 0, 0, 127, 127, 0, 0, 127, 0, 127, 0, 0];
const TASSEL_S = [0, 0.22, 0.26, 0.3, 0.34, 0.38, 0.41, 0.45, 0.49, 0.53, 0.56, 0.59, 0.64, 0.68, 0.72, 0.76, 0.84, 0.88, 0.92, 0.96, 1];
const TASSEL_V = [0, 0, -4, -17, -7, -13, -11, 3, 16, 6, 10, 10, -6, 4, -1.5, 0, 0, 9, -5, 2, 0];
const CAP_S = [0, 0.84, 0.87, 0.9, 0.92, 0.94, 1];
const CAP_V = [0, 0, -14, 0, -4, 0, 0];
const WING_S = [0, 0.76, 0.78, 0.8, 0.82, 0.84, 1];
const WING_V = [0, 0, 9, 0, 6, 0, 0];
// The cheer's hop (the family app's ow-bounce), one loop of 1.2 s, around the owl's feet.
const HOP_MS = 1200;
const HOP_S = [0, 0.18, 0.42, 0.66, 0.82, 1];
const HOP_Y = [0, 0, -88, 0, 0, 0];
const HOP_SX = [1, 1.08, 0.94, 1.05, 1, 1];
const HOP_SY = [1, 0.9, 1.08, 0.95, 1, 1];

// ---- The drawing's paths, made once ----

type Paths = {
  wingL: SkPath;
  wingR: SkPath;
  head: SkPath;
  cap: SkPath;
  tassel: SkPath;
  socks: [SkPath, SkPath];
  darks: [SkPath, SkPath];
  smile: SkPath;
  sparks: SkPath[];
  lenses: SkPath;
  bridge: SkPath;
  shine: SkPath;
};
let made: Paths | null = null;

/** A four-pointed spark with curved sides (the family app's `spark`). */
const sparkD = (x: number, y: number, s: number) =>
  `M${x} ${y - s}Q${x} ${y} ${x + s} ${y} ${x} ${y} ${x} ${y + s} ${x} ${y} ${x - s} ${y} ${x} ${y} ${x} ${y - s}Z`;
const SPARKS: [number, number, number][] = [
  [372, 468, 46],
  [888, 410, 38],
  [452, 292, 28],
  [830, 262, 24],
];

function paths(): Paths {
  if (made) return made;
  const p = (d: string) => {
    const x = Skia.Path.MakeFromSVGString(d);
    if (!x) throw new Error("The owl's drawing has a path Skia can't read.");
    return x;
  };
  made = {
    wingL: p(OWL.wingL.d),
    wingR: p(OWL.wingR.d),
    head: p(OWL.head.d),
    cap: p(OWL.cap.d),
    tassel: p(OWL.tassel.d),
    socks: [p(OWL.eyes[0].sock), p(OWL.eyes[1].sock)],
    darks: [p(OWL.eyes[0].dark), p(OWL.eyes[1].dark)],
    // Eyes closed in a smile (the family app's SMILE).
    smile: p("M523 618Q559 562 595 618M667 618Q703 562 739 618"),
    sparks: SPARKS.map(([x, y, s]) => p(sparkD(x, y, s))),
    // Sunglasses (5 Dec 2026, the Us page's owl in his design): two lenses over the eyes, a bridge, a shine on each.
    lenses: p("M494 566H622Q628 566 626 582Q618 642 561 644Q505 642 495 586Q492 566 494 566ZM768 566H640Q634 566 636 582Q644 642 701 644Q757 642 767 586Q770 566 768 566Z"),
    bridge: p("M620 580Q631 568 642 580"),
    shine: p("M512 590L540 576M656 590L684 576"),
  };
  return made;
}

// ---- The owl ----

type Props = {
  /** Its height in points (its width follows the drawing). */
  size: number;
  mood?: Mood;
  /** "white" = the logo's own white owl, for a violet background. */
  tone?: Tone;
  /** Only its mood moves (several owls at once cost a phone its smoothness). */
  still?: boolean;
  /** In sunglasses (the Us page's owl). */
  shades?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Owl({ size, mood = "idle", tone = "light", still = false, shades = false, onPress, onLongPress, style, testID }: Props) {
  const P = paths();
  const { x: vx, y: vy, w: vw, h: vh } = OWL.view;
  const k = size / vh;
  const width = Math.round(vw * k);
  const reduce = useReducedMotion();
  const moving = !still && !reduce;

  // One clock for every part: milliseconds since the owl appeared.
  const clock = useSharedValue(0);
  const cheer = useSharedValue(mood === "cheer" ? 1 : 0);
  // The lessons' moods (talk 2, think 3, oops 4); 0 and 1 = idle and cheer, as before.
  const moodN = useSharedValue(MOOD_N[mood]);
  useEffect(() => {
    cheer.set(mood === "cheer" ? 1 : 0);
    moodN.set(MOOD_N[mood]);
  }, [mood, cheer, moodN]);
  const ticking = useFrameCallback((f) => {
    "worklet";
    clock.set(f.timeSinceFirstFrame);
  }, moving);
  useEffect(() => {
    ticking.setActive(moving);
  }, [moving, ticking]);

  const body = OWL.body;
  const root = [{ scale: k }, { translateX: -vx }, { translateY: -vy }];
  const feet = vec(body[0], vy + vh);

  const loopP = () => {
    "worklet";
    return (clock.get() % LOOP_MS) / LOOP_MS;
  };
  const hopP = () => {
    "worklet";
    return (clock.get() % HOP_MS) / HOP_MS;
  };

  const hop = useDerivedValue(() => {
    if (cheer.get() < 0.5) return [{ translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }];
    const p = hopP();
    return [{ translateY: kf(p, HOP_S, HOP_Y, IN_OUT) }, { scaleX: kf(p, HOP_S, HOP_SX, IN_OUT) }, { scaleY: kf(p, HOP_S, HOP_SY, IN_OUT) }];
  });
  const breathe = useDerivedValue(() => {
    const b = (1 - Math.cos(2 * Math.PI * loopP())) / 2;
    return [{ scaleX: 1 + 0.012 * b }, { scaleY: 1 + 0.028 * b }];
  });
  const flap = () => {
    "worklet";
    return Math.sin(hopP() * Math.PI * 6) * 18;
  };
  const wingL = useDerivedValue(() => [{ rotate: (cheer.get() > 0.5 ? flap() : kf(loopP(), WING_S, WING_V, SNAP)) * DEG }]);
  const wingR = useDerivedValue(() => [{ rotate: -(cheer.get() > 0.5 ? flap() : kf(loopP(), WING_S, WING_V, SNAP)) * DEG }]);
  const head = useDerivedValue(() => {
    const m = moodN.get();
    const t = clock.get();
    // Talk: a soft nod with the voice; think: tilted, still; oops: a quick shake.
    if (m === 2) return [{ rotate: Math.sin((t / 420) * Math.PI * 2) * 3.5 * DEG }, { translateY: Math.abs(Math.sin((t / 420) * Math.PI)) * -6 }];
    if (m === 3) return [{ rotate: 9 * DEG }, { translateY: 0 }];
    if (m === 4) return [{ rotate: Math.sin((t / 170) * Math.PI * 2) * 8 * DEG }, { translateY: 4 }];
    return [{ rotate: (cheer.get() > 0.5 ? Math.sin(hopP() * Math.PI * 2) * 6 : kf(loopP(), HEAD_S, HEAD_V, SNAP)) * DEG }, { translateY: 0 }];
  });
  /** Where the eyes look in the lessons' moods: at him (talk), up (think), down (oops). */
  const gaze = (side: number) => {
    "worklet";
    const m = moodN.get();
    if (m === 2) return [{ translateX: -4 * side }, { translateY: 10 }];
    if (m === 3) return [{ translateX: 12 }, { translateY: -14 }];
    if (m === 4) return [{ translateX: 0 }, { translateY: 26 }];
    return null;
  };
  const pupilL = useDerivedValue(() => {
    const g = gaze(-1);
    if (g) return g;
    const p = loopP();
    return [{ translateX: kf(p, LOOK_S, LOOK_LX, SNAP) }, { translateY: kf(p, LOOK_S, LOOK_Y, SNAP) }];
  });
  const pupilR = useDerivedValue(() => {
    const g = gaze(1);
    if (g) return g;
    const p = loopP();
    return [{ translateX: kf(p, LOOK_S, LOOK_RX, SNAP) }, { translateY: kf(p, LOOK_S, LOOK_Y, SNAP) }];
  });
  const lid = useDerivedValue(() => [{ translateY: kf(loopP(), BLINK_S, BLINK_V, IN_OUT) }]);
  const cap = useDerivedValue(() => [{ translateY: cheer.get() > 0.5 ? 0 : kf(loopP(), CAP_S, CAP_V, SNAP) }]);
  const tassel = useDerivedValue(() => [
    { rotate: (cheer.get() > 0.5 ? Math.sin(hopP() * Math.PI * 2 + 0.8) * 16 : kf(loopP(), TASSEL_S, TASSEL_V, IN_OUT)) * DEG },
  ]);
  const eyesOpen = useDerivedValue(() => 1 - cheer.get());
  const sparkGlow = useDerivedValue(() => cheer.get());
  const twinkle = (i: number) => {
    "worklet";
    return 0.55 + 0.45 * Math.abs(Math.sin(clock.get() / 520 + i * 1.3));
  };
  const spark0 = useDerivedValue(() => [{ scale: twinkle(0) }]);
  const spark1 = useDerivedValue(() => [{ scale: twinkle(1) }]);
  const spark2 = useDerivedValue(() => [{ scale: twinkle(2) }]);
  const spark3 = useDerivedValue(() => [{ scale: twinkle(3) }]);
  const sparkT = [spark0, spark1, spark2, spark3];

  const bodyFill = tone === "white" ? "#ffffff" : C.owlBody;
  const wingFill = tone === "white" ? "#e4dfff" : C.owlWing;

  const canvas = (
    <Canvas style={[{ width, height: size }, onPress || onLongPress ? null : style]} testID={onPress || onLongPress ? undefined : testID}>
      <Group transform={root}>
        {/* Gold sparks around it (cheer). */}
        <Group opacity={sparkGlow}>
          {P.sparks.map((s, i) => (
            <Group key={i} origin={vec(SPARKS[i][0], SPARKS[i][1])} transform={sparkT[i]}>
              <Path path={s} color={C.gold} />
            </Group>
          ))}
        </Group>
        <Group origin={feet} transform={hop}>
          {/* The body: two wings, breathing. */}
          <Group origin={vec(body[0], body[1])} transform={breathe}>
            <Group origin={vec(OWL.wingL.at[0], OWL.wingL.at[1])} transform={wingL}>
              <Path path={P.wingL} color={wingFill} />
            </Group>
            <Group origin={vec(OWL.wingR.at[0], OWL.wingR.at[1])} transform={wingR}>
              <Path path={P.wingR} color={wingFill} />
            </Group>
          </Group>
          {/* The head: its outline, two eyes, the cap and its tassel. */}
          <Group origin={vec(OWL.head.at[0], OWL.head.at[1])} transform={head}>
            <Path path={P.head} color={bodyFill} />
            {OWL.eyes.map((e, i) => (
              <Group key={i}>
                <Path path={P.darks[i]} color={C.owlFace} />
                <Group opacity={eyesOpen}>
                  <Circle cx={e.white.cx} cy={e.white.cy} r={e.white.r} color="#ffffff" />
                  <Group transform={i === 0 ? pupilL : pupilR}>
                    <Circle cx={e.pupil.cx} cy={e.pupil.cy} r={e.pupil.r} color={C.owlFace} />
                  </Group>
                  <Group clip={P.socks[i]}>
                    <Group transform={lid}>
                      <Oval rect={rect(e.lid.cx - e.lid.rx, e.lid.cy - e.lid.ry, e.lid.rx * 2, e.lid.ry * 2)} color={bodyFill} />
                    </Group>
                  </Group>
                </Group>
              </Group>
            ))}
            <Group opacity={sparkGlow}>
              <Path path={P.smile} style="stroke" strokeWidth={20} strokeCap="round" strokeJoin="round" color="#ffffff" />
            </Group>
            {shades && (
              <Group>
                <Path path={P.lenses} color={C.owlCap} />
                <Path path={P.bridge} style="stroke" strokeWidth={12} strokeCap="round" color={C.owlCap} />
                <Path path={P.shine} style="stroke" strokeWidth={8} strokeCap="round" color="rgba(255,255,255,0.55)" />
              </Group>
            )}
            <Group transform={cap}>
              <Path path={P.cap} color={C.owlCap} />
              <Group origin={vec(OWL.tassel.at[0], OWL.tassel.at[1])} transform={tassel}>
                <Path path={P.tassel} color={C.gold} />
              </Group>
            </Group>
          </Group>
        </Group>
      </Group>
    </Canvas>
  );
  // A tap or a long press (the class sheet's owl: the speed tools) makes it a button.
  if (!onPress && !onLongPress) return canvas;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={600}
      style={style}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel="The owl"
      hitSlop={8}
    >
      {canvas}
    </Pressable>
  );
}
