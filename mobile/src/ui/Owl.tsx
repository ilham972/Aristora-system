// Our owl, alive: the logo's own drawing (src/owl/drawing.ts, read from public/splash.html) drawn with Skia and moved
// on the phone's UI thread by one clock, so it never waits for the app's JavaScript.
// - idle: the web splash's own acting (src/splash.css): the head snaps right and left, the pupils look around, the
//   lids blink (a double blink too), the tassel swings behind every move, the cap hops, the wings shake, it breathes.
// - cheer: the family app's "cheer" (src/family/owl.tsx + family.css): eyes closed in a smile, a squash-and-stretch
//   hop, wings flapping, gold sparks twinkling around it.
// - talk / think / oops (4 Dec 2026, the lessons): the owl speaking his lines (the head nods to the voice, eyes on the
//   student), waiting for his answer (head tilted, eyes up), a wrong answer (a quick head shake, eyes down).
// - happy / cool / strong (6 Dec 2026, the race's owl, the family app's own marks and motion: src/family/owl.tsx HEAD and
//   ROUND, owl.css): eyes closed in a smile; sunglasses that slide down, a smirk, leaning back; a headband, brows down,
//   heavy lids, a drop of sweat, a wing pumping and a stomp.
// Session 1 draws it with Skia (the Rive CLI could not be installed on the build machine); the same moods can move
// to a Rive file later without changing where the owl is used.

import { Canvas, Circle, Group, Oval, Path, RoundedRect, Skia, rect, vec, type SkPath } from "@shopify/react-native-skia";
import { useEffect } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { Easing, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { OWL } from "../owl/drawing";
import { useAwake } from "./awake";
import { C } from "./theme";

export type Mood = "idle" | "cheer" | "talk" | "think" | "oops" | "happy" | "cool" | "strong";
const MOOD_N: Record<Mood, number> = { idle: 0, cheer: 1, talk: 2, think: 3, oops: 4, happy: 5, cool: 6, strong: 7 };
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
// The race's moods (src/family/owl.css): cool leans back (ow-cool, 2 s), strong stomps (ow-stomp, 0.5 s) with a wing
// pumping (ow-pump, 0.42 s each way) and a drop of sweat falling (ow-sweat, 1.4 s); the sunglasses slide down (ow-shades).
const COOL_MS = 2000;
const STOMP_MS = 500;
const PUMP_MS = 420;
const SWEAT_MS = 1400;
const EASE_IN = bezier(0.42, 0, 1, 1);
const ACT_S = [0, 0.5, 1];
const COOL_R = [-3, -6, -3];
const COOL_Y = [0, -0.02 * OWL.view.h, 0];
const STOMP_X = [1, 1.03, 1];
const STOMP_Y = [1, 0.96, 1];
const SWEAT_S = [0, 0.25, 1];
const SWEAT_O = [0, 1, 0];
const SHADES_IN = Easing.bezier(0.3, 1.4, 0.5, 1);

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
  band: SkPath;
  brows: SkPath;
  sweat: SkPath;
  glint: SkPath;
  smirk: SkPath;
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
    // The race's marks (6 Dec 2026), the family app's own (src/family/owl.tsx BAND, BROWS, SWEAT, SHADES' glints, cool's
    // smirk); the headband's tails stay out, as the family app shows none (its `.om` rule leaves them unfilled).
    band: p("M456 494Q631 452 808 488L810 522Q631 486 456 530Z"),
    brows: p("M500 528L604 562M762 528L658 562"),
    sweat: p("M0 -16C7 -5 12 2 12 9A12 12 0 0 1-12 9C-12 2-7 -5 0 -16Z"),
    glint: p("M512 600L556 576M668 600L712 576"),
    smirk: p("M606 716Q634 732 660 712"),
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
  // The lessons' moods (talk 2, think 3, oops 4), the race's (happy 5, cool 6, strong 7); 0 and 1 = idle and cheer.
  const moodN = useSharedValue(MOOD_N[mood]);
  // Cool's sunglasses slide down when the mood comes (in place at once when the owl is still).
  const shadesIn = useSharedValue(1);
  useEffect(() => {
    cheer.set(mood === "cheer" ? 1 : 0);
    moodN.set(MOOD_N[mood]);
    if (mood === "cool" && moving) {
      shadesIn.set(0);
      shadesIn.set(withTiming(1, { duration: 500, easing: SHADES_IN }));
    } else shadesIn.set(1);
  }, [mood, moving, cheer, moodN, shadesIn]);
  // On a page of the bar, the owl rests while its page is off the screen or sliding (ui/awake.ts):
  // its clock stops, so Skia draws nothing, and it carries on from the same pose when the page is back.
  const awake = useAwake();
  const ticking = useFrameCallback((f) => {
    "worklet";
    if (awake !== null && awake.get() < 0.5) return;
    clock.set(clock.get() + (f.timeSincePreviousFrame ?? 0));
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
  const wingR = useDerivedValue(() => {
    // Strong: the right wing pumps out and back (ow-pump: -8° to -50° around its shoulder).
    if (moodN.get() === 7 && cheer.get() < 0.5) {
      const p = (clock.get() % (PUMP_MS * 2)) / (PUMP_MS * 2);
      return [{ rotate: (-8 - 42 * IN_OUT(p < 0.5 ? p * 2 : (1 - p) * 2)) * DEG }];
    }
    return [{ rotate: -(cheer.get() > 0.5 ? flap() : kf(loopP(), WING_S, WING_V, SNAP)) * DEG }];
  });
  // The whole owl, around its feet: cool leans back, strong stomps.
  const act = useDerivedValue(() => {
    const m = moodN.get();
    const t = clock.get();
    if (m === 6) {
      const p = (t % COOL_MS) / COOL_MS;
      return [{ rotate: kf(p, ACT_S, COOL_R, IN_OUT) * DEG }, { translateY: kf(p, ACT_S, COOL_Y, IN_OUT) }, { scaleX: 1 }, { scaleY: 1 }];
    }
    if (m === 7) {
      const p = (t % STOMP_MS) / STOMP_MS;
      return [{ rotate: 0 }, { translateY: 0 }, { scaleX: kf(p, ACT_S, STOMP_X, IN_OUT) }, { scaleY: kf(p, ACT_S, STOMP_Y, IN_OUT) }];
    }
    return [{ rotate: 0 }, { translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }];
  });
  // Strong's drop of sweat falls and fades (still: it sits there).
  const sweatT = useDerivedValue(() => {
    if (!moving) return [{ translateY: 8 }];
    const p = (clock.get() % SWEAT_MS) / SWEAT_MS;
    return [{ translateY: -10 + 56 * EASE_IN(p) }];
  }, [moving]);
  const sweatO = useDerivedValue(() => {
    if (!moving) return 1;
    return kf((clock.get() % SWEAT_MS) / SWEAT_MS, SWEAT_S, SWEAT_O, EASE_IN);
  }, [moving]);
  const shadesY = useDerivedValue(() => [{ translateY: (1 - shadesIn.get()) * -150 }]);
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
  // The lids blink; strong's sit heavy over the eyes (owl.css: translateY 46), cool's stay up behind the sunglasses.
  const lid = useDerivedValue(() => {
    const m = moodN.get();
    if (m === 7) return [{ translateY: 46 }];
    if (m === 6) return [{ translateY: 0 }];
    return [{ translateY: kf(loopP(), BLINK_S, BLINK_V, IN_OUT) }];
  });
  const cap = useDerivedValue(() => [{ translateY: cheer.get() > 0.5 ? 0 : kf(loopP(), CAP_S, CAP_V, SNAP) }]);
  const tassel = useDerivedValue(() => [
    { rotate: (cheer.get() > 0.5 ? Math.sin(hopP() * Math.PI * 2 + 0.8) * 16 : kf(loopP(), TASSEL_S, TASSEL_V, IN_OUT)) * DEG },
  ]);
  // Eyes closed in a smile: cheer, and happy (the race before he starts).
  const eyesOpen = useDerivedValue(() => (cheer.get() > 0.5 || moodN.get() === 5 ? 0 : 1));
  const smileOn = useDerivedValue(() => 1 - eyesOpen.get());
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
        <Group origin={feet} transform={act}>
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
            <Group opacity={smileOn}>
              <Path path={P.smile} style="stroke" strokeWidth={20} strokeCap="round" strokeJoin="round" color="#ffffff" />
            </Group>
            {mood === "strong" && (
              // A headband under the cap and brows down (keep going!).
              <Group>
                <Path path={P.band} color={C.brandDeep} />
                <Path path={P.brows} style="stroke" strokeWidth={18} strokeCap="round" strokeJoin="round" color={C.owlFace} />
              </Group>
            )}
            {mood === "cool" && (
              // A smirk, and sunglasses that slide down (the family app's own: two round lenses, a bridge, two glints).
              <Group>
                <Path path={P.smirk} style="stroke" strokeWidth={10} strokeCap="round" color={C.owlFace} />
                <Group transform={shadesY}>
                  <RoundedRect x={480} y={558} width={146} height={98} r={36} color="#15122e" />
                  <RoundedRect x={636} y={558} width={146} height={98} r={36} color="#15122e" />
                  <RoundedRect x={612} y={578} width={38} height={14} r={7} color="#15122e" />
                  <Path path={P.glint} style="stroke" strokeWidth={9} strokeCap="round" color="rgba(255,255,255,0.5)" />
                </Group>
              </Group>
            )}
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
        {mood === "strong" && (
          // Beside the head, not turning with it (the family app's ROUND marks).
          <Group transform={[{ translateX: 818 }, { translateY: 520 }]}>
            <Group opacity={sweatO} transform={sweatT}>
              <Group transform={[{ scale: 1.1 }]}>
                <Path path={P.sweat} color="#5ab8ff" />
              </Group>
            </Group>
          </Group>
        )}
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
