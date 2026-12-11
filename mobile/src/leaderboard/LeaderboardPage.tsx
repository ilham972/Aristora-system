// Race, native (6 Dec 2026, his ask: "make race page as a native page ... so that will become very fast ... remove the
// purple color that above we have as a card in this page ... I want exactly like this page ... keep already existing owl
// ... this page have 3 tabs ... Week, grade and goat"). The family app's race tab (src/family/raceTab.tsx), every part of
// it, drawn by the phone, on the page's own light colour as Us (no violet band since 5 Dec 2026):
// - the top row (Us's and Learn's: the flame, XP | coins, the bell, the smile), "THIS WEEK · GRADE 8", a big "Race",
//   when the week ends; the race's own owl (cool at #1, strong while racing, happy before he starts);
// - This week · All time · GOAT (kept per child, `raceList2` as the web's: This week for a new phone);
// - the podium (or the GOAT's own card), the weekly coins, what passes the one above him, Studying now and Online, every
//   other student with his moves since yesterday, the ones not started (no number), the grade cup, the list's last line.
// A tap on anyone opens his profile (Main.tsx), its Back comes back here; his own row opens the profile page. The race
// is read from family:board, kept per child (leaderboard/data.ts); who is online by the beat.
//
// The three lists slide like the bar's pages (12 Dec 2026, his ask: "same smoothness, same transitions like navigation
// bar for each tab in the leaderboard page"; ui/slides.tsx): each list is its own scrolling list, laid out side by side
// (his own at once, the other two a moment later, or at the finger's touch on their name); the thumb of This week ·
// All time · GOAT is their pill. A tap slides the chosen list in from its side and the thumb with it (320 ms, the same
// frame), the words over the thumb (THIS WEEK · GRADE 8, when it ends) cross over on the UI thread, React draws only
// when the slide has ended (the owl's mood, the list kept for next time). The top (the top row, the words, the owl, the
// three names) floats over the lists and goes up with the list on the screen as if it were part of it (the lists start
// with its height of space; its gaps let a drag through to the list under them); the list he goes to starts at the
// same place, so the top never jumps. Each list's loops (the crown, the coins' shine, the online dots) move only while
// it is on the screen (ui/awake.ts).

import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from "react";
import { FlatList, RefreshControl, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { scrollTo, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue, type AnimatedRef, type SharedValue } from "react-native-reanimated";
import { scheduleOnUI } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FamilyMe } from "../../../convex/family";
import type { Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { useStable } from "../lib/useStable";
import { Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { useAwake, wholePx } from "../ui/awake";
import { barRoom } from "../ui/barLook";
import { SlidePage, slideNow, useSlides } from "../ui/slides";
import { C } from "../ui/theme";
import { TopRow, type TopKey } from "../ui/TopRow";
import { Coin } from "../chat/parts";
import { usePics } from "../chat/pics";
import { useRace } from "./data";
import { Card, GoatCard, GradeCup, NotYetCard, OnlineCard, Pills, Podium, RaceOwl, Row, type Marks } from "./parts";
import { footOf, kickerOf, listOf, noneWords, num, onlineOf, owlOf, passLine, RACE_LISTS, subOf, viewOf, type Placed, type RaceList, type RaceRow, type RaceView } from "./rules";

export type LeaderboardPageHandle = {
  /** A screen he opened from here closed: the race is read again if it is older than 10 s. */
  cameBack(): void;
  /** Race tapped again: the top of the list on the screen. */
  top(): void;
};

type Props = {
  kid: Account;
  me: FamilyMe | null;
  /** On the screen (reads the race, beats for the online faces). */
  visible: boolean;
  /** The bottom bar is under the page. */
  bar: boolean;
  /** A classmate's profile: the family app's own screen (with the race just read, for his places). */
  onMate: (id: string, board: unknown) => void;
  /** The top row (ui/TopRow.tsx): the Shop, the bell, feedback (the family app's own); the flame's sheet; "me" his own row. */
  onTop: (k: TopKey) => void;
};

/** The lists in their order on the screen (and their thumb's slots): This week, All time, GOAT. */
const LISTS: RaceList[] = RACE_LISTS.map(([k]) => k);
const slotOf = (l: RaceList) => Math.max(0, LISTS.indexOf(l));

// Memo (11 Dec 2026, Telegram's smoothness): it draws again only for its own news, never for Main's slide ending.
export const LeaderboardPage = memo(forwardRef<LeaderboardPageHandle, Props>(function LeaderboardPage({ kid, me, visible, bar, onMate, onTop }, ref) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const race = useRace(kid.id, visible, me?.total ?? null);
  const b = race.board;
  const pic = me?.photo?.key ?? null;

  // The list on the screen (set when its slide has ended); `cur`: where it is going, from the tap. This week first for
  // a new phone; a list he picked stays as he left it.
  const [list, setList] = useState<RaceList>(() => listOf(keep(kid.id, "raceList2")));
  const cur = useRef<RaceList>(list);
  const slides = useSlides(LISTS.length, slotOf(list), slotOf(list));
  // The lists laid out so far: his at once, the other two a moment later (or at the finger's touch on their name), so
  // a tap only ever moves lists that are already there.
  const [made, setMade] = useState<RaceList[]>(() => [list]);
  const make = useCallback((l: RaceList) => setMade((m) => (m.includes(l) ? m : [...m, l])), []);
  useEffect(() => {
    const first = slotOf(cur.current);
    const t1 = setTimeout(() => make(LISTS[(first + 1) % LISTS.length]), 700);
    const t2 = setTimeout(() => make(LISTS[(first + 2) % LISTS.length]), 1100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [make]);

  const views = useMemo(() => (b ? { week: viewOf(b, "week", pic), ever: viewOf(b, "ever", pic), goat: viewOf(b, "goat", pic) } : null), [b, pic]);
  const now = Date.now();
  // The pull's spinner only on the list he pulled (the reads when the page shows are quiet).
  const [pull, setPull] = useState<RaceList | null>(null);
  useEffect(() => {
    if (!race.busy) setPull(null);
  }, [race.busy]);
  const onPull = useStable(() => {
    setPull(cur.current);
    race.load(true);
  });

  // Each list's own scroll on the UI thread; the top follows the list on the screen (or on its way).
  const r0 = useAnimatedRef<FlatList<Placed>>();
  const r1 = useAnimatedRef<FlatList<Placed>>();
  const r2 = useAnimatedRef<FlatList<Placed>>();
  const y0 = useSharedValue(0);
  const y1 = useSharedValue(0);
  const y2 = useSharedValue(0);
  const s0 = useAnimatedScrollHandler((e) => y0.set(e.contentOffset.y));
  const s1 = useAnimatedScrollHandler((e) => y1.set(e.contentOffset.y));
  const s2 = useAnimatedScrollHandler((e) => y2.set(e.contentOffset.y));
  const refs = [r0, r1, r2];
  const handlers = [s0, s1, s2];
  // The top's height (the lists start with that much space under it): measured, a close guess before.
  const [headH, setHeadH] = useState(insets.top + 232);
  const headSv = useSharedValue(insets.top + 232);
  const headSt = useAnimatedStyle(() => {
    const k = slides.pillTo.get();
    const y = k === 0 ? y0.get() : k === 1 ? y1.get() : y2.get();
    return { transform: [{ translateY: -wholePx(Math.min(Math.max(y, 0), headSv.get() + 40)) }] };
  });

  /** The list he goes to starts where the one on the screen is (the top floats over both: it must not jump). */
  const align = (to: number, from: number) => {
    "worklet";
    const ys = [y0, y1, y2];
    const rs = [r0, r1, r2];
    const y = Math.min(Math.max(ys[from].get(), 0), headSv.get());
    if (Math.abs(ys[to].get() - y) < 0.5) return;
    scrollTo(rs[to], 0, y, false);
    ys[to].set(y);
  };
  /** The tap: the list and the thumb slide on the UI thread, from the same frame (React waits for the end). */
  const slide = (to: number, from: number, done: (to: number) => void) => {
    "worklet";
    align(to, from);
    slideNow(slides, to, to, true, done);
  };
  /** Race tapped again: the list on the screen glides to its top (the top row comes back with it). */
  const toTop = (k: number) => {
    "worklet";
    scrollTo([r0, r1, r2][k], 0, 0, true);
  };
  // The slide has ended: React draws once (the owl's mood, the touches), and the list is kept for next time.
  const settle = useStable((i: number) => {
    const l = LISTS[i];
    if (!l || l !== cur.current) return;
    setList(l);
    keep(kid.id, "raceList2", l);
  });
  /** The finger touched a list's name: that list is made (if it wasn't) and put at the same place, before the slide. */
  const prepare = useStable((l: RaceList) => {
    if (l === cur.current) return;
    make(l);
    scheduleOnUI(align, slotOf(l), slotOf(cur.current));
  });
  const go = useStable((l: RaceList) => {
    if (l === cur.current) return;
    const from = slotOf(cur.current);
    cur.current = l;
    make(l);
    scheduleOnUI(slide, slotOf(l), from, settle);
  });

  useImperativeHandle(ref, () => ({
    cameBack() {
      race.load(false, 10_000);
    },
    top() {
      scheduleOnUI(toTop, slotOf(cur.current));
    },
  }));

  const open = useCallback(
    (r: RaceRow) => {
      feel.tap();
      sound("tap");
      // His own row: his own profile is the profile page.
      if (b && r.id === b.you) onTop("me");
      else onMate(r.id, b);
    },
    [b, onMate, onTop],
  );

  const live = race.live;
  const grade = b?.grade ?? me?.grade ?? null;
  const online = useMemo(() => (b ? onlineOf(b.rows, live, b.you, grade) : { studying: [], online: [] }), [b, live, grade]);
  const on = useMemo(() => new Set(live?.show ? live.on : []), [live]);
  // Each list's marks (who is he, the GOAT, the crowns, the dots), the same objects until the race or the dots change.
  const marks = useMemo(() => {
    const one = (l: RaceList): Marks => {
      const x = views?.[l];
      return { me: b?.you ?? "", goat: x?.goat ?? null, crowns: x?.crowns ?? new Set<string>(), grades: l === "goat", on, study: live?.show ? live.study : {}, onOpen: open };
    };
    return { week: one("week"), ever: one("ever"), goat: one("goat") };
  }, [views, b?.you, on, live, open]);
  // The faces on the screen first (the server sends only the ones he may see), once the calls are ready; the lists out
  // of sight after.
  const pics = usePics(
    race.ready && views
      ? [
          ...views[list].shown.slice(0, 16).map((x) => x.r.pic),
          ...views[list].shown.filter((x) => x.r.id === b?.you).map((x) => x.r.pic),
          ...online.studying.concat(online.online).slice(0, 12).map((r) => r.pic),
          ...made.filter((l) => l !== list).flatMap((l) => views[l].shown.slice(0, 8).map((x) => x.r.pic)),
        ].slice(0, 48)
      : [],
  );

  // Each list awake only while the page is and the list is on the screen with its slide ended.
  const page = useAwake();
  const w0 = useDerivedValue(() => (page ? page.get() : 1) * slides.awake[0].get());
  const w1 = useDerivedValue(() => (page ? page.get() : 1) * slides.awake[1].get());
  const w2 = useDerivedValue(() => (page ? page.get() : 1) * slides.awake[2].get());
  const wakes = [w0, w1, w2];

  const name = me?.name ?? kid.name;
  const wc = b?.wc ?? 0;
  const bottom = (bar ? barRoom(insets.bottom) : insets.bottom) + 24;
  const kickers = useMemo(() => LISTS.map((l) => kickerOf(l, grade).toUpperCase()), [grade]);
  const subs = LISTS.map((l) => subOf(b, l, now));

  return (
    <View style={s.page} testID="race-page">
      {LISTS.map((l, i) =>
        made.includes(l) ? (
          <SlidePage key={l} m={slides} i={i} width={width} active={l === list} awake={wakes[i]}>
            <ListOf
              l={l}
              aref={refs[i]}
              onScroll={handlers[i]}
              b={b}
              v={views?.[l] ?? null}
              m={marks[l]}
              online={online}
              err={race.err}
              wc={wc}
              headH={headH}
              minH={height + headH}
              bottom={bottom}
              pulling={pull === l}
              onPull={onPull}
              pics={pics}
            />
          </SlidePage>
        ) : null,
      )}

      {/* The top floats over the lists and goes up with the one on the screen. */}
      <Animated.View
        style={[s.head, headSt]}
        pointerEvents="box-none"
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (Math.abs(h - headSv.get()) < 1) return;
          headSv.set(h);
          setHeadH(h);
        }}
      >
        <View style={{ paddingTop: insets.top + 10 }} pointerEvents="box-none">
          <TopRow me={me} name={name} ids="race" onPress={onTop} />
          <View style={s.heroBody} pointerEvents="box-none">
            <View style={{ flex: 1, minWidth: 0 }} pointerEvents="none">
              <Crossing at={slides.pill}>
                {kickers.map((k) => (
                  <Txt key={k} w="heavy" size={13} color={C.brand2} style={{ letterSpacing: 1.3 }} numberOfLines={1} testID="race-kicker">
                    {k}
                  </Txt>
                ))}
              </Crossing>
              <Txt w="heavy" size={44} style={{ lineHeight: 54 }}>
                Race
              </Txt>
              <Crossing at={slides.pill}>
                {subs.map((x, i) => (
                  <Txt key={i} w="semi" size={16} color={C.ink2} numberOfLines={1} style={{ lineHeight: 22 }} testID="race-sub">
                    {x}
                  </Txt>
                ))}
              </Crossing>
            </View>
            <RaceOwl mood={owlOf(views?.[list] ?? null)} />
          </View>
        </View>
        <Pills list={list} at={slides.pill} cur={cur} onPrep={prepare} onGo={go} />
      </Animated.View>
    </View>
  );
}));

/** One line per list in the same place: the one under the thumb shows, the others fade out (on the UI thread). */
function Crossing({ at, children }: { at: SharedValue<number>; children: ReactNode[] }) {
  return (
    <View>
      {children.map((c, i) => (
        <CrossLine key={i} i={i} at={at}>
          {c}
        </CrossLine>
      ))}
    </View>
  );
}

function CrossLine({ i, at, children }: { i: number; at: SharedValue<number>; children: ReactNode }) {
  const st = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(at.get() - i) * 2) }));
  return <Animated.View style={[i === 0 ? null : StyleSheet.absoluteFill, st]}>{children}</Animated.View>;
}

type ListProps = {
  l: RaceList;
  aref: AnimatedRef<FlatList<Placed>>;
  onScroll: ReturnType<typeof useAnimatedScrollHandler>;
  b: ReturnType<typeof useRace>["board"];
  v: RaceView | null;
  m: Marks;
  online: { studying: RaceRow[]; online: RaceRow[] };
  err: string | null | undefined;
  wc: number;
  headH: number;
  minH: number;
  bottom: number;
  pulling: boolean;
  onPull: () => void;
  /** Faces that arrived: the cards on top draw them (the rows as they come). */
  pics: number;
};

/**
 * One list (This week, All time or GOAT): space for the floating top, its podium (or the GOAT's card, or the words for
 * an empty list), what passes the one above him, who is online, the rows, the ones not started, the grade cup, its last
 * line. Memo: it draws again only for its own news.
 */
const ListOf = memo(function ListOf({ l, aref, onScroll, b, v, m, online, err, wc, headH, minH, bottom, pulling, onPull }: ListProps) {
  const say = v ? passLine(v) : null;
  const top = (
    <View>
      <View style={{ height: headH }} />
      {!b ? (
        <Card style={s.wait}>
          {err ? (
            <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center" }}>
              {err}
            </Txt>
          ) : (
            <Owl size={86} />
          )}
        </Card>
      ) : v && v.head.length === 0 ? (
        <Card>
          <Txt size={15} color={C.ink2} style={s.none}>
            {noneWords(l)}
          </Txt>
        </Card>
      ) : v && l === "goat" ? (
        <View style={{ marginTop: 14 }}>
          <GoatCard x={v.head[0]} m={m} />
        </View>
      ) : v ? (
        <Card style={s.podCard} testID="race-podium">
          <Podium rows={v.head} m={m} />
          {l === "week" && wc > 0 && (
            <View style={s.podNote}>
              <Coin size={15} />
              <Txt w="bold" size={13} color={C.goldInk}>
                முதலிடம் = திங்கள் +{num(wc)} coins
              </Txt>
            </View>
          )}
        </Card>
      ) : null}

      {say && (
        <View style={[s.pass, say.top && s.passTop]} testID="race-pass">
          <Txt w="semi" size={14.5} color={say.top ? C.brand2 : C.gemInk} style={{ lineHeight: 21 }}>
            {say.pre}
            {say.b && <Txt w="heavy" size={14.5} color={say.top ? C.brand2 : C.gemInk}>{say.b}</Txt>}
            {say.post ?? ""}
          </Txt>
        </View>
      )}

      {b && <OnlineCard studying={online.studying} online={online.online} m={m} />}
      {v && v.rest.length > 0 && <View style={{ height: 12 }} />}
    </View>
  );

  const foot = v ? (
    <View>
      <NotYetCard rows={v.notYet} m={m} week={l === "week"} />
      {l === "week" && b && <GradeCup rows={b.rows} grade={b.grade} />}
      <Txt size={13} color={C.ink2} style={s.foot} testID="race-foot">
        {footOf(l, v.crowns.size, wc)}
      </Txt>
    </View>
  ) : undefined;

  return (
    <Animated.FlatList
      ref={aref as never}
      data={v?.rest ?? []}
      keyExtractor={(x) => x.r.id}
      extraData={m}
      renderItem={({ item }) => <Row x={item} m={m} />}
      ListHeaderComponent={top}
      ListFooterComponent={foot}
      onScroll={onScroll}
      scrollEventThrottle={16}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} colors={[C.brand]} progressViewOffset={headH} />}
      // Room to take the top away on any list (a list he goes to starts where the one he leaves was).
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom, minHeight: minH }}
      removeClippedSubviews={false}
      initialNumToRender={8}
      maxToRenderPerBatch={10}
      windowSize={9}
    />
  );
});

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  head: { position: "absolute", left: 16, right: 16, top: 0 },
  heroBody: { flexDirection: "row", alignItems: "center", marginTop: 14, gap: 8 },
  wait: { marginTop: 14, alignItems: "center", justifyContent: "center", paddingVertical: 36 },
  none: { textAlign: "center", paddingVertical: 10 },
  podCard: { marginTop: 14, paddingHorizontal: 12, paddingBottom: 0, paddingTop: 18, overflow: "hidden" },
  podNote: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12, marginBottom: 14 },
  pass: { marginTop: 12, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.gemSoft },
  passTop: { backgroundColor: C.brandSoft },
  foot: { textAlign: "center", lineHeight: 20, paddingTop: 16, paddingHorizontal: 8 },
});

