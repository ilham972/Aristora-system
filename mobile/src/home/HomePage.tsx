// Learn is Home (5 Dec 2026, his voice note with Brilliant's screenshots: "I would like to remove the home page and make
// the learn page as a home page ... show the units with illustration ... put the terms, so they can filter ... as a
// default, the term that what is lastly they did ... the small card below ... so they don't have to press again inside
// the map"). Top to bottom: the top row (as Us), his World's Stages one picture a page, the dots, the card (his Level
// now and the next, START straight into it: above the bar on a 360 x 800 phone; the globe beside it opens the Worlds),
// today's class (a tap: the class sheet), a gift he won, the version line. No violet band and nothing that bounces: it
// draws at once from what the phone kept, then the server's answer replaces it.
//
// The Worlds (12 Dec 2026, his ask: the chips "feel like a filter ... Instead, if the student press this world icon,
// that sidebar open"): the chips row went; the globe beside the card's button opens the Worlds panel (home/WorldDrawer.tsx,
// drawn by Main over the bar, the home page pushed to the right). A finger on a World's card shows that World here
// under the panel (`peek`); the tap makes it his (`pickWorld`).

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import type { Account } from "../lib/accounts";
import { maxRefreshRate, refreshRate } from "../../modules/aristora-speed";
import { history, onSpeed, pageSwitches, reveal, secs, speed } from "../lib/speed";
import { feel } from "../lib/feel";
import { keep } from "../lib/store";
import { todayLine, type World } from "../lib/today";
import type { HomeData } from "./useHome";
import { LiveDot } from "../main/sheets";
import { tick } from "../chat/parts";
import { DebugStrip } from "../ui/DebugStrip";
import { Icon } from "../ui/Icon";
import { Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { barRoom } from "../ui/barLook";
import { C } from "../ui/theme";
import { TopRow, type TopKey } from "../ui/TopRow";
import { versionHeld, versionLine } from "../ui/UpdateBar";
import type { LessonAsk } from "../web/Family";
import type { StageLesson } from "../stage/layout";
import { useStable } from "../lib/useStable";
import { lessonAhead, useCardLessons } from "./cardLesson";
import { cardLesson, cardOf, learnView, openIn, startOf, type Act } from "./home";
import { StageCard } from "./StageCard";
import { Dots, Units, type Rect, type UnitsHandle } from "./Units";
import { worldCard, type WorldsAsk } from "./worlds";

type Props = HomeData & {
  kid: Account;
  bar: boolean;
  tools: boolean;
  onTop: (k: TopKey) => void;
  onClass: () => void;
  /** A Stage's map (from where its picture is). */
  onOpen: (w: World, from: Rect) => void;
  /** The card's button: START, the Level's book, pay, the certificate, Redo, the map (Main does each). */
  onAct: (w: World, a: Act) => void;
  /** The lesson row on the card (before his Level now): Main opens the lesson over everything. */
  onLesson: (a: LessonAsk) => void;
  /** Goes up when a lesson or the page's screen over Learn closes: the card's lesson is asked again. */
  stamp: number;
  /**
   * The owl that talks (8 Dec 2026, owlTalk/): its button at the top on the right (beside the World chips until 12 Dec
   * 2026), a dot when it has something new. Since 10 Dec 2026 Aristoo lives in Us (its row on the list): Main passes it
   * here only while Us is closed.
   */
  owl: { dot: boolean } | null;
  onOwl: () => void;
  /** The globe: touched (`go` false: Main makes the panel ready), then tapped (`go`: the panel opens). */
  onWorlds: (a: WorldsAsk, go: boolean) => void;
};

// Memo (11 Dec 2026, Telegram's smoothness): Main draws again at every slide's end; the home page only for its own news.
export const HomePage = memo(function HomePage({ kid, me: raw, cls, busy, problem, load, bar, tools, onTop, onClass, onOpen, onAct, onLesson, stamp, owl, onOwl, onWorlds }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const units = useRef<UnitsHandle>(null);
  const view = useMemo(() => (raw ? learnView(raw, Date.now()) : null), [raw]);
  const me = view?.me ?? null;
  // Where Learn opens: the Stage he last played or opened (his rule: "the term that what is lastly they did").
  const first = useMemo(() => (me && view ? startOf(me, view.groups, keep<string>(kid.id, "lastStage")) : { g: 0, i: 0 }), [kid.id, !!view]); // eslint-disable-line react-hooks/exhaustive-deps
  // Null until he picks: Learn opens where `first` says (also when his data arrives after the first draw).
  const [giPicked, setGi] = useState<number | null>(null);
  const [idxPicked, setIdx] = useState<number | null>(null);
  const gi = giPicked ?? first.g;
  const idx = idxPicked ?? first.i;
  const at = useRef<Record<string, number>>({});
  // The World a finger is on in the Worlds panel: shown here under the panel until the tap makes it his (or it goes).
  const [peek, setPeek] = useState<string | null>(null);
  const now = Date.now();
  // The speed tools' numbers arrive after the first draws (useHome marks them): the strip shows them as they come.
  const [, redraw] = useState(0);
  useEffect(() => (tools ? onSpeed(() => redraw((n) => n + 1)) : undefined), [tools]);
  /** Where a World opens: where he left it, else its Stage he is on (home.ts openIn). */
  const startIn = (k: number) => {
    const ng = view!.groups[k];
    return at.current[ng.key] ?? openIn(view!.me, ng);
  };
  // The World and the Stage on the screen: his, or the one a finger is on in the panel.
  const peekAt = view && peek ? view.groups.findIndex((x) => x.key === peek) : -1;
  const gShown = peekAt >= 0 ? peekAt : gi;
  const iShown = peekAt >= 0 ? startIn(peekAt) : idx;
  // The Stage on screen (as below), for its card's lesson: the stops of its map, kept and asked again now and then.
  const shown = (() => {
    const gg = view?.groups[Math.min(gShown, view.groups.length - 1)];
    const st = gg?.stages ?? [];
    return st[Math.min(iShown, Math.max(0, st.length - 1))] ?? null;
  })();
  // The Worlds panel (Main's): a finger on a card shows its World here; a tap makes it his. Always the latest of these.
  const peekWorld = useStable((key: string | null) => setPeek(key && view && key !== view.groups[Math.min(gi, view.groups.length - 1)]?.key ? key : null));
  const pickWorld = useStable((key: string) => {
    setPeek(null);
    if (!view) return;
    const groups = view.groups;
    const k = groups.findIndex((x) => x.key === key);
    const cur = Math.min(gi, groups.length - 1);
    if (k < 0 || k === cur) return;
    at.current[groups[cur].key] = Math.min(idx, Math.max(0, groups[cur].stages.length - 1));
    setGi(k);
    setIdx(startIn(k));
  });
  const stops = useCardLessons(kid.id, shown, stamp);
  const lessonNow = shown ? cardLesson(shown, stops) : null;
  useEffect(() => {
    if (lessonNow) lessonAhead(kid.id, lessonNow.id as string);
  }, [kid.id, lessonNow?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!me || !view) {
    return (
      <View style={[s.page, s.wait]} testID="learn">
        <Owl size={120} />
        {!!problem && (
          <Txt w="semi" size={14.5} color={C.ink2} style={{ textAlign: "center", marginTop: 12, paddingHorizontal: 24 }}>
            {problem}
          </Txt>
        )}
      </View>
    );
  }
  const { groups, focus } = view;
  const g = groups[Math.min(gShown, groups.length - 1)];
  const stages = g?.stages ?? [];
  const i = Math.min(iShown, Math.max(0, stages.length - 1));
  const w = stages[i];
  const today = todayLine(cls, now);
  const name = me.name ?? kid.name;
  const chosen = groups[Math.min(gi, groups.length - 1)];
  // The globe (only with more than one World): the panel's cards, made at the touch.
  const worlds =
    groups.length > 1 ? (go: boolean) => onWorlds({ cards: groups.map((x) => worldCard(me, x)), at: chosen.key, prep: peekWorld, pick: pickWorld }, go) : undefined;

  const act = (st: World, a: Act) => {
    if (a.k === "stage") {
      // The Stage that keeps this one shut, or the one to finish first: its page, in its World.
      for (let k = 0; k < groups.length; k++) {
        const j = groups[k].stages.findIndex((x) => x.unitId === a.unitId);
        if (j < 0) continue;
        tick();
        if (k !== gi) {
          at.current[groups[gi].key] = i;
          setGi(k);
          setIdx(j);
        } else units.current?.to(j);
        return;
      }
      return;
    }
    if (a.k === "start" || a.k === "map") keep(kid.id, "lastStage", st.unitId);
    onAct(st, a);
  };
  const playLesson = (st: World, l: StageLesson) => {
    const lv = st.levels.find((x) => x.n === l.n);
    keep(kid.id, "lastStage", st.unitId);
    onLesson({ id: l.id as string, unitId: st.unitId, n: l.n, label: String(lv?.nm ?? lv?.d ?? l.n), live: true });
  };
  const open = (st: World, from: Rect) => {
    if (!st.book) {
      tick();
      return onAct(st, { k: "map" });
    }
    keep(kid.id, "lastStage", st.unitId);
    onOpen(st, from);
  };

  const sp = speed();
  const rv = reveal();
  const opens = history();
  const sw = pageSwitches();

  return (
    <View style={s.page} testID="learn">
      <ScrollView
        contentContainerStyle={{ paddingBottom: (bar ? barRoom(insets.bottom) : insets.bottom) + 18 }}
        refreshControl={<RefreshControl refreshing={busy && !!me} onRefresh={() => void load()} colors={[C.brand]} progressViewOffset={insets.top} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={[s.top, { paddingTop: insets.top + 10 }]}>
          <TopRow me={me} name={name} ids="learn" onPress={onTop} />
        </View>

        {owl && (
          <View style={s.owlRow}>
            <Pressable
              onPress={() => {
                tick();
                onOwl();
              }}
              style={s.owl}
              accessibilityRole="button"
              accessibilityLabel="Aristoo"
              testID="owl-open"
            >
              <Owl size={30} still />
              {owl.dot && <View style={s.owlDot} testID="owl-dot" />}
            </Pressable>
          </View>
        )}

        {stages.length > 0 && w ? (
          <>
            <View style={{ height: owl ? 4 : 22 }} />
            <Units key={g.key} ref={units} me={me} stages={stages} focus={focus} width={width} start={i} onIndex={(k) => (feel.tap(), setIdx(k))} onOpen={open} />
            <Dots n={stages.length} at={i} />
            <View style={{ height: 10 }} />
            <StageCard w={w} card={cardOf(me, w)} flame={view.flame} onAct={act} lesson={lessonNow} onLesson={(l) => playLesson(w, l)} onWorlds={worlds} />
          </>
        ) : (
          <>
            <Txt w="semi" size={15} color={C.ink2} style={s.none}>
              உன் பாடத்திட்டம் விரைவில் வரும்.
            </Txt>
            {worlds && (
              <Press label="Worlds" a11y="Worlds" icon={<Icon name="globe" size={24} color={C.brand} />} tone="white" quiet onPressIn={() => worlds(false)} onPress={() => worlds(true)} style={s.worldsAlone} testID="learn-worlds" />
            )}
          </>
        )}

        {today && (
          <Pressable
            onPress={() => {
              tick();
              onClass();
            }}
            style={s.classLine}
            accessibilityRole="button"
            testID="learn-class"
          >
            {today.live ? <LiveDot /> : <Icon name="clock" size={18} color={C.ink2} />}
            <Txt w="bold" size={14} color={C.ink} numberOfLines={1} style={{ flexShrink: 1 }}>
              {today.line}
            </Txt>
            {!!today.note && (
              <Txt w="semi" size={13.5} color={C.ink3} numberOfLines={1} style={{ flexShrink: 1 }}>
                · {today.note}
              </Txt>
            )}
            <View style={{ flex: 1 }} />
            <Icon name="next" size={16} color={C.ink3} />
          </Pressable>
        )}

        {(me.gifts ?? []).map((gf) => (
          <Animated.View key={gf.id} entering={FadeIn.duration(200)} style={s.gift} testID="learn-gift">
            <Txt size={26}>🎁</Txt>
            <View style={{ flex: 1 }}>
              <Txt w="heavy" size={15} numberOfLines={1}>
                {gf.kind === "shop" ? "நீ வாங்கியது" : gf.kind === "own" ? "உனக்கு ஒரு பரிசு!" : "நீ வென்றாய்!"} {gf.what}
              </Txt>
              <Txt w="semi" size={13} color={C.ink2} numberOfLines={2}>
                {me.online ? "ARISTORA இதை உனக்கு WhatsApp இல் அனுப்பும்." : "இதை உன் ஆசிரியரிடம் காட்டு: உனக்குத் தருவார்."}
              </Txt>
            </View>
          </Animated.View>
        ))}

        {tools && (
          <View style={s.tools}>
            <Txt w="heavy" size={12} color={C.brand} style={{ letterSpacing: 1.4 }}>
              SPEED TEST
            </Txt>
            <Txt w="semi" size={14} color={C.ink2}>
              A demo Level: the answers one by one, the bell, the combo, confetti, XP flying in. Nothing is saved.
            </Txt>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
              <Press label="START" tone="gold" big style={{ flex: 1 }} onPress={() => router.push("/reveal")} testID="home-reveal" />
              <Press label="Perfect" tone="violet" big style={{ flex: 1 }} onPress={() => router.push({ pathname: "/reveal", params: { perfect: "1" } })} testID="home-perfect" />
            </View>
            <DebugStrip
              testID="home-strip"
              lines={[
                `Open → Learn: ${secs(sp.kept)} kept · ${secs(sp.fresh)} fresh${sp.bundle !== null ? ` · app start ${secs(sp.bundle)}` : ""}`,
                sp.signIn !== null ? `Sign in → Learn: ${secs(sp.signIn)}` : `Last opens (fresh): ${opens.length ? opens.map((x) => secs(x)).join(" · ") : "close the app and open it again"}`,
                rv ? `Reward moment: ${rv.ui.dropped} frames dropped · ${rv.ui.fps} fps of ${rv.ui.hz} Hz` : "Reward moment: not played yet",
                // The bar's slides (11 Dec 2026, Telegram's smoothness): the last one, and the frames each of the last 5 dropped.
                sw.length ? `Page switch: ${sw[0].dropped} frames dropped · ${sw[0].fps} fps of ${sw[0].hz} Hz` : "Page switch: tap the bar's icons, then come back",
                `Screen ${screenLine()}${sw.length > 1 ? ` · last ${sw.length} dropped: ${sw.map((x) => x.dropped).join(" ")}` : ""}`,
              ]}
            />
          </View>
        )}

        {/* Which version runs, and how it came: the founder's proof that a live update arrived (docs/android.md). */}
        <Txt w="semi" size={11.5} color={C.ink3} style={s.version} testID="learn-version" onLongPress={versionHeld}>
          {versionLine()}
        </Txt>
      </ScrollView>
    </View>
  );
});

/** The screen's rate now, and the best it has (the best: from the download with 120 Hz, 11 Dec 2026). */
function screenLine(): string {
  const now = refreshRate();
  const best = maxRefreshRate();
  return `${now === null ? "?" : Math.round(now)} Hz now${best === null ? "" : ` · best ${Math.round(best)} Hz`}`;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  wait: { alignItems: "center", justifyContent: "center" },
  top: { paddingHorizontal: 16 },
  gift: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginTop: 14, padding: 12, borderRadius: 20, backgroundColor: C.goldSoft, borderWidth: 2, borderColor: C.gold },
  owlRow: { flexDirection: "row", justifyContent: "flex-end" },
  owl: { width: 40, height: 40, marginTop: 9, marginRight: 16, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.line2 },
  owlDot: { position: "absolute", top: -1, right: -1, width: 12, height: 12, borderRadius: 6, backgroundColor: C.wrong, borderWidth: 2, borderColor: "#ffffff" },
  none: { textAlign: "center", marginTop: 60, paddingHorizontal: 24 },
  worldsAlone: { marginHorizontal: 16, marginTop: 18 },
  classLine: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginTop: 14, paddingHorizontal: 14, height: 48, borderRadius: 24, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
  tools: { marginHorizontal: 16, marginTop: 14, padding: 14, gap: 6, borderRadius: 22, backgroundColor: "#ffffff", borderWidth: 2, borderColor: C.brandMid },
  version: { textAlign: "center", marginTop: 16 },
});
