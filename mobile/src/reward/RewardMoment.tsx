// The reward moment (his words, 3 Dec 2026: "the most important thing ... is the animation"): a Level's answers
// revealed one at a time, then the celebration, in ARISTORA's own look. It plays a plan (plan.ts): the speed test's
// demo, or a real Level's answer from the server (Main.tsx shows it over the family app's page).
// - one answer at a time, about four seconds in all: a small win (or a soft miss) at a steady beat;
// - a bell one note higher for every right answer in a row, a firmer buzz: the run itself feels good;
// - "3 in a row!" from the third, gold, then flame-hot from the sixth; a miss is soft and the run starts again;
// - part marks ½ and the teacher's questions ✎ pass quietly; a free question rings a coin;
// - the end: the fanfare (perfect: a brighter one), confetti as big as his score, the owl cheering, the XP flying
//   into his counter gem by gem (only XP he really won), the flame rolling to the next day (only when this Level lit
//   it), NEW TROPHY when he won one.
// Every animation runs on the UI thread; the frame meter watches the whole moment (the speed test's strip).

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Pressable, StyleSheet, View, type HostInstance } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { feel } from "../lib/feel";
import { useFrameMeter, type FrameStats } from "../lib/frames";
import { armSound, sound } from "../lib/sound";
import { noteReveal } from "../lib/speed";
import { prefs } from "../lib/store";
import { Burst, type BurstHandle } from "../ui/Burst";
import { DebugStrip } from "../ui/DebugStrip";
import { Flame, Gem, Pill, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { Roll } from "../ui/Roll";
import { C } from "../ui/theme";
import { Banner, Best, Chip, Combo, ScoreRing, type ChipState } from "./parts";
import { gapOf, type RewardPlan } from "./plan";

const FIRST_MS = 650;

type Props = {
  plan: RewardPlan;
  /** A new number plays it again (the demo's Again). */
  round?: number;
  onClose: () => void;
  /** Under the moment: Continue, or the demo's two buttons. */
  buttons?: ReactNode;
};

export function RewardMoment({ plan, round = 0, onClose, buttons }: Props) {
  const insets = useSafeAreaInsets();
  const n = plan.qs.length;
  const [states, setStates] = useState<ChipState[]>(() => Array(n).fill(0));
  const [run, setRun] = useState(0);
  const [mood, setMood] = useState<"idle" | "cheer">("idle");
  const [stats, setStats] = useState<{ ui: FrameStats; js: FrameStats } | null>(null);
  const tools = plan.demo || prefs.getString("speed.tools") === "on";

  const score = useSharedValue(0);
  const fill = useSharedValue(0);
  const banner = useSharedValue(0);
  const tag = useSharedValue(0);
  const xp = useSharedValue(plan.xpFrom);
  const flame = useSharedValue(plan.flameFrom);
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
    setStates(Array(n).fill(0));
    setRun(0);
    setMood("idle");
    setStats(null);
    score.set(0);
    fill.set(0);
    banner.set(0);
    tag.set(0);
    xp.set(plan.xpFrom);
    flame.set(plan.flameFrom);
    armSound();
    later(120, () => {
      meter.start();
      sound("start");
    });

    // The answers, one by one (or all at once when he saw each as he went).
    const gap = plan.seen ? 0 : gapOf(n);
    let streak = 0;
    let marks = 0;
    plan.qs.forEach((q, i) => {
      later(FIRST_MS + i * gap, () => {
        setStates((s) => {
          const x = s.slice();
          x[i] = q.state;
          return x;
        });
        marks += q.state === 4 ? 0 : q.got;
        if (q.state === 1) {
          streak++;
          if (!plan.seen) {
            sound("right", streak - 1);
            feel.right(streak);
          }
        } else if (q.state === 2) {
          streak = 0;
          if (!plan.seen) {
            sound("wrong");
            feel.wrong();
          }
        } else if (!plan.seen) sound(q.state === 5 ? "coin" : "pop");
        setRun(streak);
        score.set(withTiming(marks, { duration: 260 }));
        fill.set(withTiming(n ? (i + 1) / n : 1, { duration: 300 }));
      });
    });

    const end = FIRST_MS + (n - 1) * gap + (plan.seen ? 300 : 450);
    const share = plan.max > 0 ? plan.got / plan.max : 1;
    later(end, () => {
      sound(plan.perfect ? "perfect" : "level");
      feel.win();
      setMood("cheer");
      setRun(0);
      banner.set(withSpring(1, { damping: 12, stiffness: 180 }));
      void centreOf(ringRef).then((c) => burst.current?.burst(c.x, c.y, Math.round(40 + 110 * share), plan.perfect ? 1.35 : 0.8 + 0.3 * share));
    });

    // The XP flies into his counter, gem by gem (only XP he really won).
    const gained = plan.xpTo - plan.xpFrom;
    later(end + 750, () => {
      void Promise.all([centreOf(ringRef), centreOf(xpRef)]).then(([from, to]) => {
        const gems = gained > 0 ? Math.min(8, Math.max(3, gained)) : 0;
        const last = gems
          ? (burst.current?.fly(from, to, gems, (i) => {
              xp.set(withTiming(plan.xpFrom + (gained * (i + 1)) / gems, { duration: 150 }));
              xpBump.set(withSequence(withTiming(1.22, { duration: 70 }), withSpring(1, { damping: 8, stiffness: 400 })));
              sound("coin", i);
              feel.tick();
            }) ?? 0)
          : 0;
        // The flame: the next day of his run, when this Level lit it.
        let at = last + 320;
        if (plan.lit) {
          later(at, () => {
            flameBump.set(withSequence(withTiming(1.45, { duration: 140 }), withSpring(1, { damping: 6, stiffness: 260 })));
            flame.set(withTiming(plan.flameTo, { duration: 700 }));
            sound("streak");
            feel.win();
            void centreOf(flameRef).then((c) => burst.current?.burst(c.x, c.y, 26, 0.45));
          });
          at += 930;
        }
        // A trophy, a perfect run, or (the demo) a personal best.
        if (plan.trophies > 0 || plan.perfect || plan.demo) {
          later(at, () => {
            tag.set(withSpring(1, { damping: 9, stiffness: 220 }));
            sound("trophy");
            feel.win();
          });
          at += 1050;
        }
        later(at + 300, () => {
          const r = meter.stop();
          setStats(r);
          noteReveal(r.ui, r.js);
        });
        later(at + 1600, () => setMood("idle"));
      });
    });
  }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    play();
    return clear;
  }, [round, play]);

  const xpStyle = useAnimatedStyle(() => ({ transform: [{ scale: xpBump.get() }] }));
  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scale: flameBump.get() }] }));
  const xpDigits = Math.max(2, String(Math.round(Math.max(plan.xpTo, plan.xpFrom))).length);
  const chip = n > 10 ? 24 : 28;
  const words = plan.trophies > 0 ? "NEW TROPHY!" : plan.demo ? "PERSONAL BEST" : "PERFECT RUN";

  return (
    <View style={[s.page, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 6 }]} testID="reveal">
      <View style={s.top}>
        <Pressable onPress={onClose} style={s.close} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} testID="reveal-close">
          <Txt w="heavy" size={22} color={C.ink3}>
            ✕
          </Txt>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Txt w="heavy" size={15} color={C.ink} numberOfLines={1}>
            {plan.demo ? "Speed test" : "Level done"}
          </Txt>
          <Txt size={12} color={C.ink3} numberOfLines={1}>
            {plan.title}
          </Txt>
        </View>
        <Animated.View ref={flameRef} style={flameStyle} collapsable={false}>
          <Pill>
            <Flame size={18} lit={plan.flameTo > 0} />
            <Roll value={flame} digits={Math.max(1, String(Math.max(plan.flameTo, plan.flameFrom)).length)} size={16} color={C.flameInk} />
          </Pill>
        </Animated.View>
        <Animated.View ref={xpRef} style={xpStyle} collapsable={false}>
          <Pill>
            <Gem size={18} />
            <Roll value={xp} digits={xpDigits} size={16} color={C.gemInk} />
          </Pill>
        </Animated.View>
      </View>

      <View style={s.stage}>
        <Owl size={104} mood={mood} />
        <View ref={ringRef} collapsable={false} style={s.ringBox}>
          <ScoreRing size={168} fill={fill} score={score} max={plan.max} />
          <View style={s.comboAt}>
            <Combo run={run} />
          </View>
        </View>
        <View style={s.chips}>
          {plan.qs.map((q, i) => (
            <Chip key={`${round}-${i}`} n={q.n} state={states[i] ?? 0} size={chip} />
          ))}
        </View>
        <View style={s.after}>
          <Banner
            shown={banner}
            perfect={plan.perfect}
            xp={Math.max(0, plan.xpTo - plan.xpFrom)}
            note={plan.teacher ? `+ ${plan.teacher} for your teacher to mark` : null}
          />
          <View style={{ height: 12 }} />
          <Best shown={tag} words={words} />
        </View>
      </View>

      <View style={s.buttons}>{buttons ?? <Press label="CONTINUE" tone="gold" big style={{ flex: 1 }} onPress={onClose} testID="reveal-continue" />}</View>
      {tools && (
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
      )}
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
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 5, marginTop: 4, maxWidth: 340 },
  after: { alignItems: "center", minHeight: 132, marginTop: 6 },
  buttons: { flexDirection: "row", gap: 12, marginBottom: 8 },
});
