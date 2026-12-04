// A skill's lesson, native (4 Dec 2026; his plan: "the owl talks, the student does the maths on the screen, then he
// goes to the skill's Level"; his rule the same day: "we are building this for the Aristora android app, not for the
// web app"). Opened from the lesson's stop on a Stage's road (the family app's page tells the app: Main.tsx), or by the
// owner's Preview link from the T page (app/lesson.tsx). A lesson is a script (lib/lessonCore.ts): this screen plays it.
// - The top: ✕, and the bar of how far he is.
// - The owl and its bubble: each line's words light as the voice says them (his clone; a line not voiced yet plays
//   silent at reading speed); ↻ says the line again. The owl talks, thinks while he works, cheers when he is right,
//   shakes its head when he is wrong.
// - The tool (Pattern.tsx): it moves on the owl's words; he fills its boxes on the pad, picks a chip, or taps a cell.
// - Check / Next: our 3D buttons, blue when he is right, rose when he is wrong; the owl answers his usual mistakes by
//   name, and shows the answer after his second wrong try.
// - The end: the owl cheers; START · Level n (the skill's Level, in the page), or Back.
// What he did goes to the server (familyLessons.seen): opened, each check's first time, finished. The Preview records
// nothing. No XP for a lesson (his rule: ask him first).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { LessonPlay } from "../../../convex/familyLessons";
import { feel } from "../lib/feel";
import { mutation } from "../lib/net";
import { sound } from "../lib/sound";
import { Press, Txt } from "../ui/kit";
import { Owl, type Mood } from "../ui/Owl";
import { C } from "../ui/theme";
import { applyPatch, padKeys, parseLine, type PatternState } from "./core";
import { answering, begin, boxesOf, canCheck, check, choose, lineEnded, next, press, progress, select, tapCell, TRIES, type Flow } from "./flow";
import { Pattern } from "./Pattern";
import { Chips, Pad, Words } from "./Talk";
import { play as playClip, prefetch, ready, stopVoice, timesOf } from "./voice";

type Props = {
  play: LessonPlay;
  onClose: () => void;
  /** START · Level n at the end (from the road): the page opens that Level. */
  onStart?: () => void;
  /** The Level's name on the road ("3", "3·1"). */
  level?: string;
  /** The child's key, to record what he did (none in the owner's Preview). */
  token?: string | null;
};

type Talk = { id: string; seq: number; moves: boolean };

export function LessonScreen({ play, onClose, onStart, level, token }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const script = play.script;
  const look = !!play.look;
  const parsed = useMemo(() => new Map(script.lines.map((l) => [l.id, parseLine(l.ta)])), [script]);
  const [f, setF] = useState<Flow>(() => begin(script, 0));
  const fRef = useRef(f);
  fRef.current = f;
  const [talk, setTalk] = useState<Talk>({ id: script.steps[0].say, seq: 1, moves: true });
  const [live, setLive] = useState<PatternState | null>(null);
  const [lit, setLit] = useState<{ id: string; at: number[]; end: number[] } | null>(null);
  const [talking, setTalking] = useState(true);
  const [oops, setOops] = useState(false);
  const [shake, setShake] = useState(0);
  const [run, setRun] = useState(0);
  const clock = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopLine = useRef<(() => void) | null>(null);

  const seen = useCallback(
    (a: { step: number; start?: boolean; end?: boolean; check?: Flow["log"][number] }) => {
      if (!token || look) return;
      void mutation("familyLessons:seen", { token, lessonId: play.id, v: play.v, ...a }).catch(() => {});
    },
    [token, look, play.id, play.v],
  );

  // The voice's clips come while he starts (the first lines first); he is counted as he opens it.
  useEffect(() => {
    const order: string[] = [];
    for (const st of script.steps) for (const id of [st.say, st.right, ...(st.miss ?? []).map((m) => m.say), st.wrong, st.show]) if (id && !order.includes(id)) order.push(id);
    prefetch(play.clips, order);
    seen({ step: 0, start: true });
    return () => {
      stopVoice();
      timers.current.forEach(clearTimeout);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const speak = (id: string, moves = false) => setTalk((t) => ({ id, seq: t.seq + 1, moves }));

  /** The line in the bubble ended: the flow moves on, and says the next line if it has one. */
  const ended = () => {
    const cur = fRef.current;
    const nf = lineEnded(script, cur);
    setF(nf);
    if (cur.queue.length) speak(nf.line);
  };

  // Say the bubble's line: its clip (or silent), the words lit on its times, the tool moving on its words.
  useEffect(() => {
    const p = parsed.get(talk.id);
    if (!p) return;
    let gone = false;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopLine.current?.();
    stopLine.current = null;
    stopVoice();
    cancelAnimation(clock);
    clock.set(0);
    setTalking(true);
    const clip = play.clips[talk.id];
    void ready(clip).then((buf) => {
      if (gone) return;
      const t = timesOf(p, clip, buf);
      setLit({ id: talk.id, at: t.at, end: t.end });
      clock.set(withTiming(t.dur + 0.3, { duration: (t.dur + 0.3) * 1000, easing: Easing.linear }));
      if (talk.moves) {
        const st = script.steps[fRef.current.k];
        setLive(fRef.current.tool);
        for (const a of st.at ?? []) {
          timers.current.push(setTimeout(() => setLive((x) => applyPatch(x ?? fRef.current.tool, a.tool)), Math.max(0, (t.word[a.w] ?? 0) * 1000)));
        }
      }
      const done = () => {
        if (gone) return;
        setTalking(false);
        cancelAnimation(clock);
        clock.set(999);
        setLive(null);
        ended();
      };
      if (buf) stopLine.current = playClip(buf, done);
      else timers.current.push(setTimeout(done, t.dur * 1000));
      // The next line he may hear, decoded while this one plays.
      const st = script.steps[fRef.current.k];
      const nextId = fRef.current.queue[0] ?? script.steps[fRef.current.k + 1]?.say ?? st.right;
      if (nextId) void ready(play.clips[nextId]);
    });
    return () => {
      gone = true;
    };
  }, [talk.seq]); // eslint-disable-line react-hooks/exhaustive-deps

  // A check he finished (right, or shown), and the end: to the server.
  const logged = useRef(0);
  useEffect(() => {
    if (f.log.length > logged.current) {
      logged.current = f.log.length;
      seen({ step: f.k, check: f.log[f.log.length - 1] });
    }
  }, [f.log.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (f.phase !== "end") return;
    seen({ step: script.steps.length - 1, end: true });
    sound("level");
    feel.win();
  }, [f.phase === "end"]); // eslint-disable-line react-hooks/exhaustive-deps

  const doCheck = () => {
    const cur = fRef.current;
    const nf = check(script, cur);
    if (nf === cur) return;
    setF(nf);
    if (nf.phase === "right") {
      const r = cur.tries === 0 ? run + 1 : 0;
      setRun(r);
      sound("right", Math.max(0, r - 1));
      feel.right(r);
    } else {
      setRun(0);
      sound("wrong");
      feel.wrong();
      setShake((x) => x + 1);
      setOops(true);
      timers.current.push(setTimeout(() => setOops(false), 800));
    }
    speak(nf.line);
  };
  const doNext = () => {
    const cur = fRef.current;
    if (look && (cur.phase === "say" || cur.phase === "ask" || cur.phase === "wrong")) {
      // The owner's Preview moves on at once (he checks a script, not his maths).
      stopVoice();
      stopLine.current?.();
      const nf = cur.k + 1 < script.steps.length ? begin(script, cur.k + 1, cur.log) : { ...cur, phase: "end" as const };
      setF(nf);
      if (nf.phase !== "end") speak(nf.line, true);
      return;
    }
    const nf = next(script, cur);
    if (nf === cur) return;
    stopVoice();
    stopLine.current?.();
    setF(nf);
    if (nf.phase !== "end") {
      sound("pop");
      speak(nf.line, true);
    }
  };

  // ---- What shows ----
  const step = script.steps[f.k];
  const ask = step.ask;
  const answer = answering(f);
  const tool = live ?? f.tool;
  const mood: Mood = f.phase === "end" || (f.phase === "right" && talking) ? "cheer" : oops ? "oops" : talking ? "talk" : answer ? "think" : "idle";
  const words = lit && lit.id === talk.id ? lit : null;
  const bubble = parsed.get(talk.id);
  const tw = Math.min(width - 28, 520);
  const done = progress(script, f);
  const bar = useSharedValue(0);
  useEffect(() => {
    bar.set(withTiming(done, { duration: 420 }));
  }, [done, bar]);
  const [barW, setBarW] = useState(0);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: -(1 - bar.get()) * barW }] }));

  if (f.phase === "end") {
    return (
      <View style={[s.page, s.endPage, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]} testID="lesson-end">
        <Owl size={150} mood="cheer" />
        <Animated.View entering={ZoomIn.duration(320)} style={s.endText}>
          <Txt w="heavy" size={24} color={C.ink} style={s.center}>
            {play.title}
          </Txt>
          <View style={s.donePill}>
            <Txt w="heavy" size={16} color={C.rightInk}>
              ✓ Lesson
            </Txt>
          </View>
        </Animated.View>
        <View style={s.endButtons}>
          {onStart && !look && <Press tone="gold" big label={`START · Level ${level ?? play.n ?? ""}`.trim()} onPress={onStart} testID="lesson-start" />}
          <Press tone="white" label={look ? "Close" : "Back"} onPress={onClose} testID="lesson-close" />
        </View>
      </View>
    );
  }

  const panel = f.phase === "right" ? s.panelOk : f.phase === "wrong" || f.phase === "shown" ? s.panelNo : null;
  const nextLabel = f.phase === "right" || f.phase === "shown" || f.phase === "ready" ? "Next" : null;
  const checkable = canCheck(script, f);
  const mark = f.marks.it;
  return (
    <View style={[s.page, { paddingTop: insets.top + 8 }]} testID="lesson">
      <View style={s.top}>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close the lesson" style={s.x} testID="lesson-x">
          <Txt w="heavy" size={20} color={C.ink2}>
            ✕
          </Txt>
        </Pressable>
        <View style={s.track} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
          <Animated.View style={[s.fill, fill]} />
        </View>
        {look && (
          <View style={s.lookPill}>
            <Txt w="heavy" size={12} color={C.goldInk}>
              Preview
            </Txt>
          </View>
        )}
      </View>
      <View style={s.talk}>
        <Owl size={78} mood={mood} still={false} />
        <View style={s.bubble}>
          <View style={s.tail} />
          {/* Before its voice starts, the line waits dim. */}
          <Words pieces={bubble?.pieces ?? []} at={words?.at ?? (bubble?.pieces ?? []).map(() => 999)} end={words?.end ?? []} clock={clock} />
          <Pressable
            onPress={() => {
              feel.tap();
              speak(talk.id);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Say it again"
            style={s.again}
            testID="lesson-again"
          >
            <Txt w="heavy" size={15} color={C.brand}>
              ↻
            </Txt>
          </Pressable>
        </View>
      </View>
      <ScrollView style={s.toolBox} contentContainerStyle={s.toolIn} showsVerticalScrollIndicator={false}>
        <Pattern
          s={tool}
          width={tw}
          given={f.given}
          sel={answer ? f.sel : null}
          marks={f.marks}
          shake={shake}
          tap={f.tap}
          tapMark={mark}
          tapping={answer && ask?.k === "tap"}
          onBox={(id) => setF((x) => select(x, id))}
          onCell={(at) => setF((x) => tapCell(script, x, at))}
        />
      </ScrollView>
      <View style={[s.bottom, panel, { paddingBottom: insets.bottom + 12 }]}>
        {(f.phase === "right" || f.phase === "wrong" || f.phase === "shown") && (
          <Animated.View entering={ZoomIn.duration(220)} style={[s.badge, f.phase === "right" ? s.badgeOk : s.badgeNo]}>
            <Txt w="heavy" size={20} color="#ffffff">
              {f.phase === "right" ? "✓" : "✗"}
            </Txt>
          </Animated.View>
        )}
        {ask?.k === "fill" && f.phase !== "right" && f.phase !== "shown" && (
          <Pad extra={padKeys(ask)} off={!answer || !f.sel || !boxesOf(f).length} onKey={(k) => setF((x) => press(x, k))} />
        )}
        {ask?.k === "pick" && <Chips opts={ask.opts} pick={f.pick} mark={mark} off={!answer} onPick={(i) => setF((x) => choose(x, i))} />}
        {nextLabel ? (
          <Press tone={f.phase === "right" ? "blue" : f.phase === "shown" ? "rose" : "violet"} label={nextLabel} big onPress={doNext} testID="lesson-next" />
        ) : ask ? (
          <Press tone="violet" label="Check" big disabled={!checkable} onPress={doCheck} testID="lesson-check" />
        ) : (
          <Press tone="violet" label="Next" big disabled={!look} onPress={doNext} testID="lesson-next" />
        )}
        {look && ask && (f.phase === "say" || f.phase === "ask" || f.phase === "wrong") && (
          <Pressable onPress={doNext} hitSlop={8} accessibilityRole="button" style={s.skip} testID="lesson-skip">
            <Txt w="bold" size={13} color={C.ink3}>
              Skip ›
            </Txt>
          </Pressable>
        )}
        {f.phase === "wrong" && f.tries < TRIES && (
          <Txt w="semi" size={13} color={C.wrongInk} style={s.center}>
            {TRIES - f.tries} more try
          </Txt>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  center: { textAlign: "center" },
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, height: 44 },
  x: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
  track: { flex: 1, height: 14, borderRadius: 7, backgroundColor: C.lav, overflow: "hidden" },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, right: 0, borderRadius: 7, backgroundColor: C.brand },
  lookPill: { paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: C.goldSoft, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.goldHi },
  talk: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingHorizontal: 14, paddingTop: 10 },
  bubble: { flex: 1, minHeight: 74, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 22, borderRadius: 20, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
  tail: { position: "absolute", left: -7, top: 24, width: 14, height: 14, backgroundColor: "#ffffff", borderLeftWidth: 1, borderBottomWidth: 1, borderColor: C.line, transform: [{ rotate: "45deg" }] },
  again: { position: "absolute", right: 8, bottom: 6, width: 30, height: 24, borderRadius: 12, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  toolBox: { flex: 1 },
  toolIn: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 14, paddingHorizontal: 14 },
  bottom: { gap: 10, paddingHorizontal: 14, paddingTop: 12, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  panelOk: { backgroundColor: C.rightSoft },
  panelNo: { backgroundColor: C.wrongSoft },
  badge: { position: "absolute", top: -18, left: 18, width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#ffffff" },
  badgeOk: { backgroundColor: C.right },
  badgeNo: { backgroundColor: C.wrong },
  skip: { alignSelf: "center", paddingVertical: 2 },
  endPage: { alignItems: "center", justifyContent: "center", gap: 18, paddingHorizontal: 24 },
  endText: { alignItems: "center", gap: 10 },
  donePill: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: C.rightSoft },
  endButtons: { alignSelf: "stretch", gap: 12, marginTop: 10 },
});
