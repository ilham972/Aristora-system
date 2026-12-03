// The reward moment (session 1's speed test): one demo Level's answers revealed one at a time, then the celebration.
// The habit psychology the founder asked for (3 Dec 2026), in ARISTORA's own look:
// - one answer at a time: a small win (or a soft miss) every half second, never a wall of results;
// - a bell that climbs one note with every right answer in a row, and a firmer buzz: the run itself feels good;
// - "3 in a row!": the run gets a name the moment it starts, and grows hotter (gold → flame) as it goes;
// - a miss is soft (a low note, a light buzz) and the run starts again: never a punishment;
// - the end is a crescendo: fanfare, confetti, the owl cheering, the XP flying into his counter gem by gem (each one
//   lands with a tick), his flame rolling to the next day, PERSONAL BEST slamming in.
// Nothing here is saved: it is a demo of how the real Level will feel (sessions 5–7). The frame meter watches the
// whole moment on both threads: the number of dropped frames is the speed test's verdict.

import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Pressable, StyleSheet, View, type HostInstance } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { current } from "../lib/accounts";
import { feel } from "../lib/feel";
import { useFrameMeter, type FrameStats } from "../lib/frames";
import { armSound, sound } from "../lib/sound";
import { noteReveal } from "../lib/speed";
import { keep } from "../lib/store";
import type { FamilyMe } from "../lib/today";
import { Burst, type BurstHandle } from "../ui/Burst";
import { DebugStrip } from "../ui/DebugStrip";
import { Flame, Gem, Pill, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { Roll } from "../ui/Roll";
import { C } from "../ui/theme";
import { Banner, Best, Chip, Combo, ScoreRing } from "./parts";

const QUESTIONS = 10;
const MARKS = 2;
const MAX = QUESTIONS * MARKS;
/** A good run with one miss in the middle (the run breaks, then builds again), or a perfect one. */
const GOOD = [1, 1, 1, 1, 0, 1, 1, 1, 1, 1];
const PERFECT = GOOD.map(() => 1);
const FIRST_MS = 650;
const GAP_MS = 430;

export function Reveal() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ perfect?: string }>();
  const kid = current();
  const me = kid ? keep<FamilyMe>(kid.id, "me") : null;
  const baseXp = me?.xp ?? 0;
  const days = me?.streak.days ?? 0;
  const litToday = me?.streak.today ?? false;

  const [perfect, setPerfect] = useState(params.perfect === "1");
  const [round, setRound] = useState(0);
  const [states, setStates] = useState<(0 | 1 | 2)[]>(() => Array(QUESTIONS).fill(0));
  const [run, setRun] = useState(0);
  const [mood, setMood] = useState<"idle" | "cheer">("idle");
  const [stats, setStats] = useState<{ ui: FrameStats; js: FrameStats } | null>(null);
  const [gained, setGained] = useState(0);

  const score = useSharedValue(0);
  const fill = useSharedValue(0);
  const banner = useSharedValue(0);
  const best = useSharedValue(0);
  const xp = useSharedValue(baseXp);
  const flame = useSharedValue(days);
  const xpBump = useSharedValue(1);
  const flameBump = useSharedValue(1);

  const burst = useRef<BurstHandle>(null);
  const ringRef = useRef<HostInstance>(null);
  const xpRef = useRef<HostInstance>(null);
  const flameRef = useRef<HostInstance>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const meter = useFrameMeter();

  const later = (ms: number, f: () => void) => {
    timers.current.push(setTimeout(f, ms));
  };
  const clear = () => {
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
  };

  /** Where a view is on the screen (the confetti and the gems are drawn in screen points). */
  const centreOf = (r: RefObject<HostInstance | null>) =>
    new Promise<{ x: number; y: number }>((done) => {
      if (!r.current) return done({ x: 180, y: 300 });
      r.current.measureInWindow((x, y, w, h) => done({ x: x + w / 2, y: y + h / 2 }));
    });

  const play = useCallback(() => {
    clear();
    const pattern = perfect ? PERFECT : GOOD;
    const got = pattern.reduce((a, b) => a + b, 0) * MARKS;
    // Back to the start.
    setStates(Array(QUESTIONS).fill(0));
    setRun(0);
    setMood("idle");
    setStats(null);
    setGained(got);
    score.set(0);
    fill.set(0);
    banner.set(0);
    best.set(0);
    xp.set(baseXp);
    flame.set(days);
    armSound();
    later(120, () => {
      meter.start();
      sound("start");
    });

    let streak = 0;
    let marks = 0;
    pattern.forEach((right, i) => {
      later(FIRST_MS + i * GAP_MS, () => {
        setStates((s) => {
          const n = s.slice();
          n[i] = right ? 1 : 2;
          return n;
        });
        if (right) {
          streak++;
          marks += MARKS;
          score.set(withTiming(marks, { duration: 260 }));
          sound("right", streak - 1);
          feel.right(streak);
        } else {
          streak = 0;
          sound("wrong");
          feel.wrong();
        }
        setRun(streak);
        fill.set(withTiming((i + 1) / QUESTIONS, { duration: 300 }));
      });
    });

    const end = FIRST_MS + QUESTIONS * GAP_MS + 250;
    later(end, () => {
      sound(perfect ? "perfect" : "level");
      feel.win();
      setMood("cheer");
      setRun(0);
      banner.set(withSpring(1, { damping: 12, stiffness: 180 }));
      void centreOf(ringRef).then((c) => burst.current?.burst(c.x, c.y, perfect ? 150 : 95, perfect ? 1.35 : 1));
    });

    // The XP flies into his counter, gem by gem.
    later(end + 750, () => {
      void Promise.all([centreOf(ringRef), centreOf(xpRef)]).then(([from, to]) => {
        const gems = 8;
        const last =
          burst.current?.fly(from, to, gems, (i) => {
            xp.set(withTiming(baseXp + (got * (i + 1)) / gems, { duration: 150 }));
            xpBump.set(withSequence(withTiming(1.22, { duration: 70 }), withSpring(1, { damping: 8, stiffness: 400 })));
            sound("coin", i);
            feel.tick();
          }) ?? 0;
        // Then the flame: the next day of his run.
        later(last + 320, () => {
          flameBump.set(withSequence(withTiming(1.45, { duration: 140 }), withSpring(1, { damping: 6, stiffness: 260 })));
          if (!litToday) flame.set(withTiming(days + 1, { duration: 700 }));
          sound("streak");
          feel.win();
          void centreOf(flameRef).then((c) => burst.current?.burst(c.x, c.y, 26, 0.45));
        });
        // And the record.
        later(last + 1250, () => {
          best.set(withSpring(1, { damping: 9, stiffness: 220 }));
          sound("trophy");
          feel.win();
        });
        later(last + 2300, () => {
          const r = meter.stop();
          setStats(r);
          noteReveal(r.ui, r.js);
        });
        later(last + 3600, () => setMood("idle"));
      });
    });
  }, [perfect, baseXp, days, litToday]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    play();
    return clear;
  }, [round, play]);

  const xpStyle = useAnimatedStyle(() => ({ transform: [{ scale: xpBump.get() }] }));
  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scale: flameBump.get() }] }));
  const digits = Math.max(2, String(Math.round(baseXp + MAX)).length);

  return (
    <View style={[s.page, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 6 }]} testID="reveal">
      <View style={s.top}>
        <Pressable
          onPress={() => router.back()}
          style={s.close}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10}
          testID="reveal-close"
        >
          <Txt w="heavy" size={22} color={C.ink3}>
            ✕
          </Txt>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Txt w="heavy" size={15} color={C.ink}>
            Speed test
          </Txt>
          <Txt size={12} color={C.ink3}>
            Demo Level · nothing is saved
          </Txt>
        </View>
        <Animated.View ref={flameRef} style={flameStyle} collapsable={false}>
          <Pill>
            <Flame size={18} lit={days > 0 || !litToday} />
            <Roll value={flame} digits={Math.max(1, String(days + 1).length)} size={16} color={C.flameInk} />
          </Pill>
        </Animated.View>
        <Animated.View ref={xpRef} style={xpStyle} collapsable={false}>
          <Pill>
            <Gem size={18} />
            <Roll value={xp} digits={digits} size={16} color={C.gemInk} />
          </Pill>
        </Animated.View>
      </View>

      <View style={s.stage}>
        <Owl size={112} mood={mood} />
        <View ref={ringRef} collapsable={false} style={s.ringBox}>
          <ScoreRing size={176} fill={fill} score={score} max={MAX} />
          <View style={s.comboAt}>
            <Combo run={run} />
          </View>
        </View>
        <View style={s.chips}>
          {states.map((st, i) => (
            <Chip key={`${round}-${i}`} n={i + 1} state={st} />
          ))}
        </View>
        <View style={s.after}>
          <Banner shown={banner} perfect={perfect} xp={gained} />
          <View style={{ height: 12 }} />
          <Best shown={best} />
        </View>
      </View>

      <View style={s.buttons}>
        <Press
          label="Again"
          tone="white"
          style={{ flex: 1 }}
          testID="reveal-again"
          onPress={() => {
            setPerfect(false);
            setRound((r) => r + 1);
          }}
        />
        <Press
          label="Perfect run"
          tone="gold"
          style={{ flex: 1 }}
          testID="reveal-perfect"
          onPress={() => {
            setPerfect(true);
            setRound((r) => r + 1);
          }}
        />
      </View>
      <DebugStrip
        testID="reveal-strip"
        lines={
          stats
            ? [
                `Smoothness: ${stats.ui.dropped === 0 ? "perfect" : `${stats.ui.dropped} frames dropped`} · ${stats.ui.fps} fps of ${stats.ui.hz} Hz`,
                `App code: ${stats.js.dropped} dropped · worst gap ${stats.ui.worst} ms · ${(stats.ui.ms / 1000).toFixed(1)} s`,
              ]
            : ["Measuring every frame of the moment…"]
        }
      />
      <Burst ref={burst} />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 14 },
  top: { flexDirection: "row", alignItems: "center", gap: 8, height: 52 },
  close: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  ringBox: { alignItems: "center", justifyContent: "center" },
  comboAt: { position: "absolute", top: -8, right: -40, alignItems: "flex-end" },
  chips: { flexDirection: "row", gap: 5, marginTop: 4 },
  after: { alignItems: "center", minHeight: 124, marginTop: 6 },
  buttons: { flexDirection: "row", gap: 12, marginBottom: 8 },
});
