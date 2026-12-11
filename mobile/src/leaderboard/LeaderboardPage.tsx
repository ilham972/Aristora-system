// Race, native (6 Dec 2026, his ask: "make race page as a native page ... so that will become very fast ... remove the
// purple color that above we have as a card in this page ... I want exactly like this page ... keep already existing owl
// ... this page have 3 tabs ... Week, grade and goat"). The family app's race tab (src/family/raceTab.tsx), every part of
// it, drawn by the phone, on the page's own light colour as Us (no violet band since 5 Dec 2026):
// - the top row (Us's and Learn's: his face and the flame, XP | coins, the bell, the smile), "THIS WEEK · GRADE 8", a big
//   "Race", when the week ends; the race's own owl (cool at #1, strong while racing, happy before he starts);
// - This week · All time · GOAT (kept per child, `raceList2` as the web's: This week for a new phone);
// - the podium (or the GOAT's own card), the weekly coins, what passes the one above him, Studying now and Online, every
//   other student with his moves since yesterday, the ones not started (no number), the grade cup, the list's last line.
// A tap on anyone opens his profile: the family app's own screen over this page (Main.tsx), its Back comes back here;
// his own row opens Me. The race is read from family:board, kept per child (leaderboard/data.ts); who is online by the beat.

import { forwardRef, memo, startTransition, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FamilyMe } from "../../../convex/family";
import type { Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { barRoom } from "../ui/barLook";
import { C } from "../ui/theme";
import { TopRow, type TopKey } from "../ui/TopRow";
import { Coin } from "../chat/parts";
import { usePics } from "../chat/pics";
import { useRace } from "./data";
import { Card, GoatCard, GradeCup, NotYetCard, OnlineCard, Pills, Podium, RaceOwl, Row, type Marks } from "./parts";
import { footOf, kickerOf, listOf, noneWords, num, onlineOf, owlOf, passLine, subOf, viewOf, type Placed, type RaceList, type RaceRow } from "./rules";

export type LeaderboardPageHandle = {
  /** A screen he opened from here closed: the race is read again if it is older than 10 s. */
  cameBack(): void;
  /** Race tapped again: the top of the page. */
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
  /** The top row (ui/TopRow.tsx): Me, the Shop, the bell, feedback (the family app's own); the flame's sheet. */
  onTop: (k: TopKey) => void;
};

// Memo (11 Dec 2026, Telegram's smoothness): it draws again only for its own news, never for Main's slide ending.
export const LeaderboardPage = memo(forwardRef<LeaderboardPageHandle, Props>(function LeaderboardPage({ kid, me, visible, bar, onMate, onTop }, ref) {
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<Placed>>(null);
  const race = useRace(kid.id, visible, me?.total ?? null);
  const b = race.board;
  // This week first for a new phone; a list he picked stays as he left it. Two steps when he picks another (his report,
  // 6 Dec 2026: "lagging"): the top (its words, the owl, the podium or the GOAT's card, the line under it) at once, the
  // rows and what follows them (on the GOAT list every student of ARISTORA) in a transition just after, so the new top
  // never waits for them. The thumb itself slides on the UI thread from the touch (Pills).
  const [list, setList] = useState<RaceList>(() => listOf(keep(kid.id, "raceList2")));
  const [bodyList, setBodyList] = useState<RaceList>(list);
  const v = useMemo(() => (b ? viewOf(b, list, me?.photo?.key ?? null) : null), [b, list, me?.photo?.key]);
  const vb = useMemo(() => (b ? (bodyList === list ? v : viewOf(b, bodyList, me?.photo?.key ?? null)) : null), [b, bodyList, list, v, me?.photo?.key]);
  const now = Date.now();
  // The pull's spinner only for a pull (the reads when the page shows are quiet).
  const [pull, setPull] = useState(false);
  useEffect(() => {
    if (!race.busy) setPull(false);
  }, [race.busy]);

  useImperativeHandle(ref, () => ({
    cameBack() {
      race.load(false, 10_000);
    },
    top() {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    },
  }));

  // From the pills once the thumb has landed (their touch already ticked): the top now, the rows just after.
  const pick = (l: RaceList) => {
    if (l === list) return;
    setList(l);
    startTransition(() => setBodyList(l));
    keep(kid.id, "raceList2", l);
  };
  const open = useCallback(
    (r: RaceRow) => {
      feel.tap();
      sound("tap");
      // His own row: his own profile is Me.
      if (b && r.id === b.you) onTop("me");
      else onMate(r.id, b);
    },
    [b, onMate, onTop],
  );

  const live = race.live;
  const grade = b?.grade ?? me?.grade ?? null;
  const online = useMemo(() => (b ? onlineOf(b.rows, live, b.you, grade) : { studying: [], online: [] }), [b, live, grade]);
  const on = useMemo(() => new Set(live?.show ? live.on : []), [live]);
  const marksOf = useCallback(
    (x: typeof v, l: RaceList): Marks => ({
      me: b?.you ?? "",
      goat: x?.goat ?? null,
      crowns: x?.crowns ?? new Set<string>(),
      grades: l === "goat",
      on,
      study: live?.show ? live.study : {},
      onOpen: open,
    }),
    [b?.you, on, live, open],
  );
  // The top's marks (its list), and the rows' (theirs: a step behind for a moment after a switch).
  const m = useMemo(() => marksOf(v, list), [marksOf, v, list]);
  const mb = useMemo(() => (bodyList === list ? m : marksOf(vb, bodyList)), [marksOf, vb, bodyList, list, m]);
  // The faces on the screen first (the server sends only the ones he may see), once the calls are ready.
  usePics(
    race.ready && v
      ? [...v.shown.slice(0, 16).map((x) => x.r.pic), ...v.shown.filter((x) => x.r.id === m.me).map((x) => x.r.pic), ...online.studying.concat(online.online).slice(0, 12).map((r) => r.pic)].slice(0, 40)
      : [],
  );

  const name = me?.name ?? kid.name;
  const wc = b?.wc ?? 0;
  const say = v ? passLine(v) : null;

  const head = (
    <View>
      <View style={{ paddingTop: insets.top + 10 }}>
        <TopRow me={me} name={name} ids="race" onPress={onTop} />
        <View style={s.heroBody}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt w="heavy" size={13} color={C.brand2} style={{ letterSpacing: 1.3 }} numberOfLines={1} testID="race-kicker">
              {kickerOf(list, grade).toUpperCase()}
            </Txt>
            <Txt w="heavy" size={44} style={{ lineHeight: 54 }}>
              Race
            </Txt>
            <Txt w="semi" size={16} color={C.ink2} numberOfLines={1} style={{ lineHeight: 22 }} testID="race-sub">
              {subOf(b, list, now)}
            </Txt>
          </View>
          <RaceOwl mood={owlOf(v)} />
        </View>
      </View>

      <Pills list={list} onPick={pick} />

      {!b ? (
        <Card style={s.wait}>
          {race.err ? (
            <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center" }}>
              {race.err}
            </Txt>
          ) : (
            <Owl size={86} />
          )}
        </Card>
      ) : v && v.head.length === 0 ? (
        <Card>
          <Txt size={15} color={C.ink2} style={s.none}>
            {noneWords(list)}
          </Txt>
        </Card>
      ) : v && list === "goat" ? (
        <View style={{ marginTop: 14 }} key="goat">
          <GoatCard x={v.head[0]} m={m} />
        </View>
      ) : v ? (
        <Card style={s.podCard} key={`pod.${list}`} testID="race-podium">
          <Podium rows={v.head} m={m} />
          {list === "week" && wc > 0 && (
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
      {vb && vb.rest.length > 0 && <View style={{ height: 12 }} />}
    </View>
  );

  const foot = vb ? (
    <View>
      <NotYetCard rows={vb.notYet} m={mb} week={bodyList === "week"} />
      {bodyList === "week" && b && <GradeCup rows={b.rows} grade={b.grade} />}
      <Txt size={13} color={C.ink2} style={s.foot} testID="race-foot">
        {footOf(bodyList, vb.crowns.size, wc)}
      </Txt>
    </View>
  ) : undefined;

  return (
    <View style={s.page} testID="race-page">
      <FlatList
        ref={listRef}
        data={vb?.rest ?? []}
        keyExtractor={(x) => x.r.id}
        extraData={mb}
        renderItem={({ item }) => <Row x={item} m={mb} />}
        ListHeaderComponent={head}
        ListFooterComponent={foot}
        refreshControl={
          <RefreshControl
            refreshing={pull}
            onRefresh={() => {
              setPull(true);
              race.load(true);
            }}
            colors={[C.brand]}
            progressViewOffset={insets.top}
          />
        }
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: (bar ? barRoom(insets.bottom) : insets.bottom) + 24 }}
        removeClippedSubviews={false}
        initialNumToRender={8}
        maxToRenderPerBatch={10}
        windowSize={9}
      />
    </View>
  );
}));

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  heroBody: { flexDirection: "row", alignItems: "center", marginTop: 14, gap: 8 },
  wait: { marginTop: 14, alignItems: "center", justifyContent: "center", paddingVertical: 36 },
  none: { textAlign: "center", paddingVertical: 10 },
  podCard: { marginTop: 14, paddingHorizontal: 12, paddingBottom: 0, paddingTop: 18, overflow: "hidden" },
  podNote: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12, marginBottom: 14 },
  pass: { marginTop: 12, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.gemSoft },
  passTop: { backgroundColor: C.brandSoft },
  foot: { textAlign: "center", lineHeight: 20, paddingTop: 16, paddingHorizontal: 8 },
});
