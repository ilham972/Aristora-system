// A Stage, native (5 Dec 2026, his ask: the picture first, then "go inside the map ... the bottom bar is not showing ...
// when we scroll, I can see smooth feeling, and I can see the 3D map"). Full screen over Learn, no bar. Its picture flies
// up from Learn into the header; under the header, its road on the tilted board (Board.tsx) with what stands on it
// (Marks.tsx). Every part of the family app's Stage screen (src/family/map.tsx StageScreen, road.tsx RoadPlus): the
// notes (coming soon, pay, shut by the 75 % gate or the Stage before, the phone can't check it yet, the gate's ↻ Redo),
// the lessons and videos before their Level, the Levels with their XP and tags, START, the owl walking to his Level,
// classmates' faces, a chest every 3rd Level, FINAL, the trophy, the certificate. A tap on a Level: its sheet. What is
// still the family app's (the Level, its book, a video, the certificate, the pay sheet) opens over this page (Main.tsx).

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import type { Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { levelsDone, type FamilyMe, type World } from "../lib/today";
import { ART_RATIO, artOf } from "../home/art";
import { shutBy, worldGroups, worldWords } from "../home/map";
import type { Rect } from "../home/Units";
import type { LessonAsk } from "../web/Family";
import { tick } from "../chat/parts";
import { topNum } from "../chat/logic";
import { Icon } from "../ui/Icon";
import { Flame, Gem, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import { Board } from "./Board";
import { openChest, useStageData } from "./data";
import { along, boardMatrix, placeStops, project, scrollToCentre, stopsOf, visibleRows, type Cam, type Placed } from "./layout";
import { LevelSheet, type SheetAct } from "./LevelSheet";
import { liveLevel, owlStop, reachedOf } from "./look";
import { ChestMark, CupMark, Float, OwlMark, StopMark } from "./Marks";

export type StageAct = { k: "start"; label: string } | { k: "book"; n: number } | { k: "video"; n: number } | { k: "pay" } | { k: "cert" } | { k: "redo" };

type Props = {
  kid: Account;
  me: FamilyMe;
  w: World;
  /** Where its picture was on Learn (the picture flies from there), or null. */
  from: Rect | null;
  /** Bumped when the family app's screen over this page closes (a Level played, a book read): read the road again. */
  stamp: number;
  /** Something of the family app's own, over this page. */
  onAct: (w: World, a: StageAct) => void;
  onLesson: (a: LessonAsk) => void;
  /** Another Stage's map (the one that keeps this one shut). */
  onStage: (unitId: string) => void;
  /** The flame and XP pills. */
  onTop: (k: "flame" | "xp") => void;
  /** His coins changed (a chest). */
  onCoins: () => void;
  onClose: () => void;
};

const BAR = 56;
const WIN = 300;

export type StageHandle = { close(): void };

export const StageMap = forwardRef<StageHandle, Props>(function StageMap({ kid, me, w, from, stamp, onAct, onLesson, onStage, onTop, onCoins, onClose }, ref) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const picW = Math.min(width * 0.62, 250);
  const picH = Math.round(picW * ART_RATIO);
  const { data, reload } = useStageData(kid.id, w.unitId, w.book);
  useEffect(() => {
    if (stamp) reload();
  }, [stamp]); // eslint-disable-line react-hooks/exhaustive-deps

  const stops = useMemo(() => stopsOf(w, data.videos, data.lessons), [w, data.videos, data.lessons]);
  const lay = useMemo(() => placeStops(stops, width), [stops, width]);
  const reached = useMemo(() => reachedOf(w, lay.placed), [w, lay.placed]);
  const [headH, setHeadH] = useState(insets.top + BAR + picH + 190);
  const cam: Cam = useMemo(() => ({ w: width, h: height, top: headH }), [width, height, headH]);
  const scroll = useSharedValue(0);
  const list = useRef<Animated.ScrollView>(null);
  const [win, setWin] = useState(0);
  const [jump, setJump] = useState(0);
  // The window and the jump button as the UI thread last told them (so the scroll handler never waits on React).
  const winSV = useSharedValue(0);
  const jumpSV = useSharedValue(0);
  const live = lay.placed.find((p) => p.k === "level" && liveLevel(w, p.l));
  const liveAt = live ? { x: live.x, y: live.y } : null;
  const onScroll = useAnimatedScrollHandler((e) => {
    const y = e.contentOffset.y;
    scroll.set(y);
    const k = Math.floor(y / WIN);
    if (k !== winSV.get()) {
      winSV.set(k);
      scheduleOnRN(setWin, k);
    }
    if (liveAt) {
      const q = project(boardMatrix(y, cam), liveAt.x, liveAt.y);
      const j = q.y < insets.top + BAR + 30 ? -1 : q.y > height - 70 ? 1 : 0;
      if (j !== jumpSV.get()) {
        jumpSV.set(j);
        scheduleOnRN(setJump, j);
      }
    }
  }, [liveAt?.x, liveAt?.y, cam]);
  const rows = visibleRows(win * WIN, cam);

  // The owl: where it stood when he last looked at this Stage, and where it stands now (a Level he finished since: it walks).
  const pts = useMemo(() => [...lay.placed.map((p) => ({ x: p.x, y: p.y })), lay.cup], [lay]);
  const owlTo = owlStop(w, lay.placed);
  const [owlFrom] = useState(() => {
    const k = keep<number>(kid.id, `owlAt.${w.unitId}`);
    return k === null ? owlTo : Math.min(k, owlTo);
  });
  useEffect(() => {
    keep(kid.id, `owlAt.${w.unitId}`, owlTo);
  }, [owlTo, kid.id, w.unitId]);

  // The picture flies from Learn into the header; the page comes in under it.
  const hero = useSharedValue(from && from.w > 0 ? 0 : 1);
  const [flying, setFlying] = useState(!!from && from.w > 0);
  const leaving = useSharedValue(0);
  const target = { x: (width - picW) / 2, y: insets.top + BAR + 4, w: picW, h: picH };
  useEffect(() => {
    if (!flying) return;
    hero.set(withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) }, (done) => {
      if (done) scheduleOnRN(setFlying, false);
    }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Then down the road to his Level, when it is below the screen.
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => {
      if (cam.top + live.y > height - 150) list.current?.scrollTo({ y: scrollToCentre(live.y, cam), animated: true });
    }, from ? 520 : 120);
    return () => clearTimeout(t);
  }, [headH]); // eslint-disable-line react-hooks/exhaustive-deps

  const page = useAnimatedStyle(() => ({
    opacity: interpolate(hero.get(), [0, 0.45], [0, 1], "clamp") * (1 - leaving.get()),
    transform: [{ translateY: interpolate(hero.get(), [0, 1], [28, 0]) + leaving.get() * 40 }],
  }));
  const flyer = useAnimatedStyle(() => {
    if (!from) return { opacity: 0 };
    const p = hero.get();
    const sx = from.w / target.w;
    const dx = from.x + from.w / 2 - (target.x + target.w / 2);
    const dy = from.y + from.h / 2 - (target.y + target.h / 2);
    return { opacity: 1, transform: [{ translateX: dx * (1 - p) }, { translateY: dy * (1 - p) }, { scale: sx + (1 - sx) * p }] };
  });
  const bar = useAnimatedStyle(() => ({ opacity: interpolate(scroll.get(), [0, 60], [0, 1], "clamp") }));
  const mini = useAnimatedStyle(() => ({ opacity: interpolate(scroll.get(), [headH - insets.top - BAR - 140, headH - insets.top - BAR - 60], [0, 1], "clamp") }));

  const close = () => {
    feel.tap();
    leaving.set(withTiming(1, { duration: 220 }, (done) => {
      if (done) scheduleOnRN(onClose);
    }));
  };
  // Android's Back is Main's (the family app's screen over this page goes first): it closes this page through here.
  useImperativeHandle(ref, () => ({ close }));

  const [sheet, setSheet] = useState<Extract<Placed, { k: "level" }> | null>(null);
  const [got, setGot] = useState<{ n: number; c: number } | null>(null);
  const opening = useRef(false);

  const lessonOf = (p: Extract<Placed, { k: "lesson" }>): LessonAsk => {
    const lv = w.levels.find((l) => l.n === p.n);
    return { id: p.l.id as string, unitId: w.unitId, n: p.n, label: String(lv?.nm ?? lv?.d ?? p.n), live: !!lv && liveLevel(w, lv) };
  };
  const tap = (p: Placed) => {
    tick();
    if (p.k === "lesson") return onLesson(lessonOf(p));
    if (p.k === "video") return onAct(w, { k: "video", n: p.n });
    if ((p.l.pay || w.pay) && !liveLevel(w, p.l)) return onAct(w, { k: "pay" });
    setSheet(p);
  };
  const sheetAct = (a: SheetAct) => {
    setSheet(null);
    if (a.k === "start") {
      sound("start");
      return onAct(w, { k: "start", label: a.label });
    }
    if (a.k === "book") return onAct(w, { k: "book", n: a.n });
    if (a.k === "video") return onAct(w, { k: "video", n: a.n });
    if (a.k === "lesson") return onLesson(lessonOf(a.p));
    if (a.k === "stage") return onStage(a.unitId);
    if (a.k === "pay") return onAct(w, { k: "pay" });
  };
  const chest = async (c: NonNullable<typeof data.road>["chests"][number]) => {
    tick();
    if (c.s === "wait") {
      sound("wrong");
      return toast(`Level ${c.n} முடித்தால் இந்தப் பெட்டி திறக்கும்!`);
    }
    if (c.s === "old") return toast("இந்த Level ஐ பெட்டிகள் வரும் முன் முடித்தாய்.");
    if (c.s === "open") return toast(`திறந்தாய்: +${c.c ?? 0} coins.`);
    if (opening.current) return;
    opening.current = true;
    try {
      const n = await openChest(kid.id, w.unitId, c.n);
      sound("unlock");
      feel.win();
      setGot({ n: c.n, c: n });
      toast(`🪙 +${n} coins: Level ${c.n} · பெட்டி`);
      reload();
      onCoins();
    } catch (e) {
      toast(problemWords(e));
    } finally {
      opening.current = false;
    }
  };

  const groups = useMemo(() => worldGroups(me), [me]);
  const g = groups.find((x) => x.stages.some((s2) => s2.unitId === w.unitId));
  const shut = !w.open && !w.pay ? shutBy(me, w) : undefined;
  const done = levelsDone(w);
  const xp = w.levels.reduce((a, l) => a + (l.got ?? 0), 0);
  const levelsShown = lay.placed.filter((p) => p.y > rows.from - 260 && p.y < rows.to + 260);
  const lastLevel = [...lay.placed].reverse().find((p) => p.k === "level");
  const mates = new Map((data.road?.mates ?? []).map((m) => [m.n, m]));
  const levelIdx = (n: number) => lay.placed.find((p) => p.k === "level" && p.n === n);
  const chests = (data.road?.chests ?? [])
    .map((c) => {
      const a = levelIdx(c.n);
      if (!a || a.idx >= lay.placed.length - 1) return null;
      const b = pts[a.idx + 1];
      const mid = along(a, b, 0.5);
      return { c, at: { x: mid.x + (mid.x < width / 2 ? 0.19 : -0.19) * width, y: mid.y } };
    })
    .filter((x): x is { c: NonNullable<typeof data.road>["chests"][number]; at: { x: number; y: number } } => !!x && x.at.y > rows.from - 300 && x.at.y < rows.to + 300);
  const beforeOf = (p: Placed) => lay.placed.filter((x) => x.k !== "level" && x.n === p.n);
  const faceTap = (names: string, mine: boolean) => {
    tick();
    toast(mine ? `${names}: உன்னுடன் இதே Level இல்!` : `${names}: இந்த Level இல்`);
  };

  return (
    <View style={StyleSheet.absoluteFill} testID="stage-map">
      <Animated.View style={[StyleSheet.absoluteFill, s.page, page]}>
        {w.book && <Board w={w} placed={lay.placed} cup={lay.cup} reached={reached} cam={cam} scroll={scroll} rows={rows} />}
        <Animated.ScrollView ref={list} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: height * 0.42 }}>
          <View style={[s.head, { paddingTop: insets.top + BAR + 4 }]} onLayout={(e) => setHeadH(Math.round(e.nativeEvent.layout.height))}>
            <View style={{ width: picW, height: picH, alignSelf: "center" }}>
              {!flying && <Image source={artOf(w)} style={{ width: picW, height: picH }} fadeDuration={0} />}
            </View>
            <Txt w="heavy" size={11.5} color={C.ink3} style={s.kicker} numberOfLines={1}>
              {worldWords(g).toUpperCase()} · STAGE {w.no}
            </Txt>
            <Txt w="heavy" size={28} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.75} style={s.title} testID="stage-title">
              {w.ta}
            </Txt>
            <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center" }} numberOfLines={1}>
              {w.en}
            </Txt>
            {w.book && (
              <View style={s.stats}>
                <Stat icon="map" text={`${w.levels.length} Levels`} />
                <Stat icon="check" text={`${done} done`} />
                <Stat gem text={`${xp} XP`} />
              </View>
            )}
            <Notes me={me} w={w} shut={shut} onAct={(a) => onAct(w, a)} onStage={onStage} />
          </View>
          <View style={{ height: w.book ? lay.height : 0 }}>
            {w.book &&
              levelsShown.map((p) => (
                <StopMark
                  key={p.key}
                  w={w}
                  p={p}
                  width={width}
                  scroll={scroll}
                  cam={cam}
                  last={p === lastLevel && lay.placed.filter((x) => x.k === "level").length > 1}
                  faces={p.k === "level" && w.levels.every((l) => l.n > 0) ? mates.get(p.n) : undefined}
                  onTap={tap}
                  onFace={faceTap}
                />
              ))}
            {w.book &&
              chests.map(({ c, at }) => <ChestMark key={`c${c.n}`} c={c} at={at} scroll={scroll} cam={cam} got={got && got.n === c.n ? got.c : null} onTap={() => void chest(c)} />)}
            {w.book && <CupMark at={lay.cup} won={w.allDone} scroll={scroll} cam={cam} />}
            {w.book && w.levels.length > 0 && <OwlMark stops={pts} from={owlFrom} to={owlTo} width={width} scroll={scroll} cam={cam} />}
            {w.allDone && (
              <Float x={width / 2} y={lay.cup.y + 105} w={240} h={64} scroll={scroll} cam={cam}>
                <Press label="🏅 Certificate" tone="gold" big onPress={() => onAct(w, { k: "cert" })} testID="stage-cert" />
              </Float>
            )}
          </View>
        </Animated.ScrollView>

        {/* The top: Back, the Stage's small picture once its header is gone, the flame and XP. */}
        <View style={[s.bar, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, s.barBg, bar]} pointerEvents="none" />
          <Pressable onPress={close} style={s.round} accessibilityRole="button" accessibilityLabel="Back" testID="stage-back" hitSlop={8}>
            <Icon name="back" size={22} color={C.ink} />
          </Pressable>
          <Animated.View style={[s.mini, mini]} pointerEvents="none">
            <Image source={artOf(w)} style={{ width: 40, height: 34 }} fadeDuration={0} />
            <Txt w="heavy" size={15} numberOfLines={1} style={{ flexShrink: 1 }}>
              Stage {w.no}
            </Txt>
          </Animated.View>
          <Pressable onPress={() => (tick(), onTop("flame"))} style={s.pill} accessibilityRole="button" accessibilityLabel={`${me.streak.days} days in a row`}>
            <Flame size={18} lit={me.streak.today} />
            <Txt w="heavy" size={15}>
              {me.streak.days}
            </Txt>
          </Pressable>
          <Pressable onPress={() => (tick(), onTop("xp"))} style={s.pill} accessibilityRole="button" accessibilityLabel={`${me.total} XP`}>
            <Gem size={17} />
            <Txt w="heavy" size={15}>
              {topNum(me.total)}
            </Txt>
          </Pressable>
        </View>

        {jump !== 0 && live && (
          <Pressable
            onPress={() => {
              tick();
              list.current?.scrollTo({ y: scrollToCentre(live.y, cam), animated: true });
            }}
            style={[s.jump, { bottom: insets.bottom + 22 }]}
            accessibilityRole="button"
            accessibilityLabel="Back to my Level"
            testID="stage-jump"
          >
            <View style={{ transform: [{ rotate: jump < 0 ? "90deg" : "-90deg" }] }}>
              <Icon name="back" size={22} color={C.ink} width={2.6} />
            </View>
          </Pressable>
        )}
      </Animated.View>

      {flying && from && (
        <Animated.View style={[{ position: "absolute", left: target.x, top: target.y, width: target.w, height: target.h }, flyer]} pointerEvents="none">
          <Image source={artOf(w)} style={{ width: target.w, height: target.h }} fadeDuration={0} />
        </Animated.View>
      )}

      {sheet && <LevelSheet me={me} w={w} p={sheet} before={beforeOf(sheet)} onAct={sheetAct} onClose={() => setSheet(null)} />}
    </View>
  );
});

function Stat({ icon, gem, text }: { icon?: "map" | "check"; gem?: boolean; text: string }) {
  return (
    <View style={s.stat}>
      {gem ? <Gem size={15} /> : icon ? <Icon name={icon} size={15} color={C.ink2} width={2.4} /> : null}
      <Txt w="bold" size={13} color={C.ink2}>
        {text}
      </Txt>
    </View>
  );
}

/** The notes under the header: what is true about this Stage and the way on (the family app's, where he looks). */
function Notes({ me, w, shut, onAct, onStage }: { me: FamilyMe; w: World; shut: World | undefined; onAct: (a: StageAct) => void; onStage: (unitId: string) => void }) {
  if (!w.book) {
    return (
      <View style={s.soon}>
        <Owl size={88} still />
        <Txt w="semi" size={15.5} color={C.ink2} style={{ textAlign: "center", lineHeight: 23 }}>
          இந்த Stage விரைவில் app இல் வரும். அதுவரை வகுப்பில் செய்.
        </Txt>
      </View>
    );
  }
  return (
    <>
      {w.pay && (
        <Pressable onPress={() => (tick(), onAct({ k: "pay" }))} style={s.note} accessibilityRole="button" testID="stage-pay">
          <Icon name="lock" size={18} color={C.goldInk} />
          <Txt w="bold" size={14} color={C.goldInk} style={{ flex: 1 }}>
            Rs 500 செலுத்தினா இந்த Stage திறக்கும்.
          </Txt>
          <Txt w="heavy" size={14} color={C.goldInk}>
            Pay →
          </Txt>
        </Pressable>
      )}
      {!w.open &&
        !w.pay &&
        (shut ? (
          <Pressable onPress={() => (tick(), onStage(shut.unitId))} style={s.note} accessibilityRole="button" testID="stage-shut">
            <Icon name="lock" size={18} color={C.goldInk} />
            <Txt w="bold" size={14} color={C.goldInk} style={{ flex: 1 }}>
              Stage {shut.no} இல் 75% வேண்டும் (உனக்கு {shut.gate?.pct ?? 0}%).
            </Txt>
            <Txt w="heavy" size={14} color={C.goldInk}>
              Stage {shut.no} →
            </Txt>
          </Pressable>
        ) : (
          <View style={[s.note, s.noteGrey]}>
            <Icon name="lock" size={18} color={C.ink2} />
            <Txt w="semi" size={14} color={C.ink2} style={{ flex: 1 }}>
              இந்த Stage பூட்டப்பட்டுள்ளது: முன்னுள்ள Stage ஐ முடி, அல்லது வகுப்பில் கேள்.
            </Txt>
          </View>
        ))}
      {w.open && !w.phone && (
        <View style={[s.note, s.noteGrey]}>
          <Icon name="clock" size={18} color={C.ink2} />
          <Txt w="semi" size={14} color={C.ink2} style={{ flex: 1 }}>
            இந்த Stage விரைவில் phone இல்: இப்போது தாளை வகுப்பில் கொடு.
          </Txt>
        </View>
      )}
      {w.gate && (
        <View style={s.gate} testID="stage-gate">
          <Txt w="bold" size={14.5} style={{ textAlign: "center" }}>
            அடுத்த Stage திறக்க 75% வேண்டும். உனக்கு {w.gate.pct}%.
          </Txt>
          {w.gate.redo > 0 && <Press label={`↻ Redo · ${w.gate.redo}`} tone="gold" onPress={() => onAct({ k: "redo" })} testID="stage-redo" />}
          <Txt w="semi" size={12.5} color={C.ink2} style={{ textAlign: "center" }}>
            {w.gate.redo > 0 ? "சரி = பாதிப் புள்ளிகள் (ஒரு முறை மட்டும்). " : ""}
            {w.gate.cls > 0 ? `${w.gate.cls} கேள்விகள்: வகுப்பில் விளக்கம்.` : "எல்லாம் சரி என்றால் திறக்கும்."}
          </Txt>
        </View>
      )}
    </>
  );
}

const SHADOW = { elevation: 2, shadowColor: "#281e6e" } as const;
const s = StyleSheet.create({
  page: { backgroundColor: C.bg },
  head: { backgroundColor: C.bg, paddingHorizontal: 20, paddingBottom: 18 },
  kicker: { textAlign: "center", letterSpacing: 1.3, marginTop: 10 },
  title: { textAlign: "center", lineHeight: 36, marginTop: 2 },
  stats: { flexDirection: "row", justifyContent: "center", gap: 8, marginTop: 12 },
  stat: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 11, borderRadius: 16, backgroundColor: "#ffffff", ...SHADOW },
  soon: { alignItems: "center", gap: 10, marginTop: 24, paddingHorizontal: 12 },
  note: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14, padding: 12, borderRadius: 18, backgroundColor: C.goldSoft, borderWidth: 1.5, borderColor: C.gold },
  noteGrey: { backgroundColor: "#ffffff", borderColor: C.line },
  gate: { marginTop: 14, padding: 14, gap: 10, borderRadius: 20, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, ...SHADOW },
  bar: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingBottom: 8 },
  barBg: { backgroundColor: "rgba(246,245,253,0.97)", borderBottomWidth: 1, borderBottomColor: C.line },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", ...SHADOW },
  mini: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, height: 38, paddingHorizontal: 10, borderRadius: 19, backgroundColor: "#ffffff", ...SHADOW },
  jump: { position: "absolute", left: 18, width: 52, height: 52, borderRadius: 26, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", elevation: 5, shadowColor: "#281e6e" },
});
