// Us, native (5 Dec 2026). The hub (Us, Thread and the bell behind a rail) was "too much tabs ... students will
// overwhelm"; he chose "Go back to the old Us", then sent the "Unified" design: "I want this UI in the community page".
// The family app's Us tab (src/family/us.tsx UsTab), every part of it, drawn natively in that look:
// - the top row: his face and the flame (Me), XP | coins (the race | the Shop), the bell, the smile (feedback);
// - ARISTORA • நாம், a big "Us" with ? (the guide again), today's line, the owl in sunglasses (a tap: it cheers);
// - the guide (three cards, the first visit), his welcome (whole once, then two lines and மேலும் ›);
// - 💡 what he learned and the gold 🙋 கேள் (a doubt); the chips: All, Questions, Doubts, Learned, Wins, Teachers;
// - the cards (Card.tsx), and at the end ▶ Continue: Us always ends in learning.
// A line opened with its talk, a classmate's profile, Me, the Shop, the bell and feedback are still the family app's own
// screens, opened over this page (Main.tsx); their Back comes back here. The keeps are the web page's names (us,
// usAt, usLast, usSeen, usClapped, usWelcome, usGuide), per child, on the phone's own memory.

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FamilyMe } from "../../../convex/family";
import type { UsItem } from "../../../convex/lib/us";
import type { UsFeed } from "../../../convex/us";
import { tokenOf, type Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { Icon } from "../ui/Icon";
import { Flame, Gem, Press, Txt } from "../ui/kit";
import { Owl, type Mood } from "../ui/Owl";
import { BAR_SPACE } from "../ui/TabBar";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { WebUsKeeps } from "../web/Family";
import type { TopPress } from "../web/scripts";
import { usApi, type UsApi } from "./api";
import { Card } from "./Card";
import { isFresh, topNum, US_CHIPS, US_NONE, usShows, type UsShow } from "./logic";
import { Coin, Face, tick } from "./parts";
import { picSource, usePics } from "./pics";
import { DoubtSheet, LearnSheet } from "./Write";

/** Us's lines are read again at most once a minute (the free plan's reading; a pull reads them at once). */
const FEED_MS = 60_000;
/** Back from a line he opened (he may have answered or written): read again, at most this often. */
const BACK_MS = 10_000;

const GUIDE: { mood: Mood; h: string; p: string }[] = [
  {
    mood: "idle",
    h: "இது Us: நம்ம ARISTORA",
    p: "இங்கே எல்லா மாணவர்களும் ஆசிரியர்களும் ஒன்றாக. ஒருவரின் வெற்றி, நம் எல்லோருடைய மகிழ்ச்சி.",
  },
  {
    mood: "cheer",
    h: "தொடு, திற, எழுது",
    p: "🎂 👋 👏 ஒரு தொடுகை போதும். ஒவ்வொரு வரியையும் திறந்து பேசு: உன் சொந்த வார்த்தைகளுக்கு +1 XP. ❓ ஆசிரியரின் கேள்விக்கு உன் விடை: வேறு யாருக்கும் தெரியாது.",
  },
  {
    mood: "talk",
    h: "நீயும் இங்கே வருவாய்",
    p: "💡 இன்று கற்றதைப் பகிர்: ஆசிரியர் ✓ கொடுத்ததும் எல்லோருக்கும், +5 XP. 🙋 புரியவில்லையா? சந்தேகம் கேள். Level செய்யும்போதும் ஆந்தை உன்னைப் பற்றி இங்கே சொல்லும்.",
  },
];

/**
 * The family app's own Us keeps for this child (its page's storage, read once when the page is ready): the native page
 * carries on from them, so a student who used Us before doesn't see the guide again, and his 👏 and opened lines stay.
 * Merged, never replacing what this page kept; once per child.
 */
export function adoptUsKeeps(kidId: string, w: WebUsKeeps): void {
  if (w.id !== kidId || keep<boolean>(kidId, "usWebKeeps")) return;
  if (w.usGuide === true) keep(kidId, "usGuide", true);
  if (Array.isArray(w.usClapped)) {
    const mine = keep<string[]>(kidId, "usClapped") ?? [];
    const web = w.usClapped.filter((x): x is string => typeof x === "string");
    keep(kidId, "usClapped", [...new Set([...mine, ...web])].slice(0, 200));
  }
  if (w.usSeen && typeof w.usSeen === "object" && !Array.isArray(w.usSeen)) {
    const all: Record<string, number> = { ...(keep<Record<string, number>>(kidId, "usSeen") ?? {}) };
    for (const [id, at] of Object.entries(w.usSeen as Record<string, unknown>)) if (typeof at === "number" && at > (all[id] ?? 0)) all[id] = at;
    const keys = Object.keys(all);
    if (keys.length > 200) for (const k of keys.sort((a, b) => all[a] - all[b]).slice(0, keys.length - 200)) delete all[k];
    keep(kidId, "usSeen", all);
  }
  if (typeof w.usWelcome === "string" && !keep<string>(kidId, "usWelcome")) keep(kidId, "usWelcome", w.usWelcome);
  keep(kidId, "usWebKeeps", true);
}

export type UsPageHandle = {
  /** A screen he opened from here closed: what it may have changed is read again (at most every 10 s). */
  cameBack(): void;
  /** Us tapped again: the top of the page. */
  top(): void;
};

type Props = {
  kid: Account;
  me: FamilyMe | null;
  /** On the screen (the first read, and again when he comes back after a minute). */
  visible: boolean;
  /** The bottom bar is under the page. */
  bar: boolean;
  /** A line with its talk, a classmate's profile: the family app's own screens. */
  onWeb: (k: "us" | "mate", id: string) => void;
  /** The top row: Me, the Shop, the bell, feedback (the family app's own). */
  onTop: (k: TopPress) => void;
  /** The gem: the race. */
  onRace: () => void;
  /** ▶ Continue: his next Level. */
  onPlay: () => void;
};

export const UsPage = forwardRef<UsPageHandle, Props>(function UsPage({ kid, me, visible, bar, onWeb, onTop, onRace, onPlay }, ref) {
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<UsItem>>(null);
  const [api, setApi] = useState<UsApi | null>(null);
  const [feed, setFeed] = useState<UsFeed | null>(() => keep<UsFeed>(kid.id, "us"));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState<UsShow>("all");
  const [clapped, setClapped] = useState<string[]>(() => keep<string[]>(kid.id, "usClapped") ?? []);
  const [write, setWrite] = useState<"ask" | "learn" | null>(null);
  const [guide, setGuide] = useState(() => !keep<boolean>(kid.id, "usGuide"));
  const [step, setStep] = useState(0);
  // What came alive since his last visit gets a dot (until he opens it); a first visit marks nothing.
  const [since] = useState(() => keep<number>(kid.id, "usLast") ?? Date.now());
  const seenMap = useRef<Record<string, number>>(keep<Record<string, number>>(kid.id, "usSeen") ?? {});
  const [seenN, setSeenN] = useState(0);
  const seen = useCallback((id: string) => seenMap.current[id] ?? 0, []);
  // His welcome is read once whole (kept: the words he read); after that two lines until a tap.
  const [openW, setOpenW] = useState(false);
  const [readW] = useState(() => keep<string>(kid.id, "usWelcome"));

  useEffect(() => {
    keep(kid.id, "usLast", Date.now());
  }, [kid.id]);
  useEffect(() => {
    let alive = true;
    void tokenOf(kid.id).then((t) => {
      if (!alive || !t) return;
      const a = usApi(t);
      picSource(a.photos);
      setApi(a);
    });
    return () => {
      alive = false;
    };
  }, [kid.id]);
  useEffect(() => {
    if (feed && !guide && feed.welcome) keep(kid.id, "usWelcome", feed.welcome);
  }, [feed?.welcome, guide, kid.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // One read at a time (coming back and showing again can both ask).
  const reading = useRef(false);
  const load = useCallback(
    (force: boolean, gap = FEED_MS) => {
      if (!api || reading.current) return;
      if (!force && Date.now() - (keep<number>(kid.id, "usAt") ?? 0) < gap) return;
      reading.current = true;
      setBusy(true);
      api.feed().then(
        (x) => {
          reading.current = false;
          keep(kid.id, "us", x);
          keep(kid.id, "usAt", Date.now());
          setFeed(x);
          setErr(null);
          setBusy(false);
        },
        (e) => {
          reading.current = false;
          setBusy(false);
          setErr(problemWords(e));
          if (force) toast(problemWords(e));
        },
      );
    },
    [api, kid.id],
  );
  // On the screen: read it (at most once a minute).
  useEffect(() => {
    if (visible) load(false);
  }, [visible, load]);

  useImperativeHandle(ref, () => ({
    cameBack() {
      load(false, BACK_MS);
    },
    top() {
      list.current?.scrollToOffset({ offset: 0, animated: true });
    },
  }));

  const all = feed?.items ?? [];
  const items = guide ? [] : all.filter(usShows[show]);
  // The faces, once the calls are ready (asked before that, they would wait for the next read).
  usePics(api ? [me?.photo?.key, ...items.flatMap((m) => [m.pic, m.bp, ...(m.ppl ?? []).map((p) => p.pic), ...(m.lp ?? []).map((p) => p.pic)])].slice(0, 50) : []);

  const mate = (id: string) => {
    if (id === feed?.you) onTop("me");
    else onWeb("mate", id);
  };
  const open = (id: string) => {
    seenMap.current = { ...seenMap.current, [id]: Date.now() };
    const s = seenMap.current;
    const keys = Object.keys(s);
    if (keys.length > 200) for (const k of keys.sort((a, b) => s[a] - s[b]).slice(0, keys.length - 200)) delete s[k];
    keep(kid.id, "usSeen", s);
    setSeenN((n) => n + 1);
    onWeb("us", id);
  };
  const clap = (m: UsItem) => {
    if (!api || clapped.includes(m.id)) return;
    feel.tap();
    sound("pop");
    const next = [m.id, ...clapped].slice(0, 200);
    setClapped(next);
    keep(kid.id, "usClapped", next);
    setFeed((f) => (f ? { ...f, items: f.items.map((x) => (x.id === m.id ? { ...x, c: x.c + 1 } : x)) } : f));
    api.clap(m.id).then(
      (r) =>
        setFeed((f) => {
          if (!f) return f;
          const out = { ...f, items: f.items.map((x) => (x.id === m.id ? { ...x, c: r.c } : x)) };
          keep(kid.id, "us", out);
          return out;
        }),
      (e) => toast(problemWords(e)),
    );
  };
  const guideDone = () => {
    keep(kid.id, "usGuide", true);
    setGuide(false);
    setStep(0);
    sound("level");
  };
  const press = (k: TopPress) => {
    tick();
    onTop(k);
  };

  const name = me?.name ?? kid.name;
  const days = me?.streak.days ?? 0;
  const coins = me?.coins?.n ?? 0;
  const bellN = (me?.bell ?? []).filter((b) => b.fresh).length + (me?.inboxNew ?? 0);
  const today = feed?.today ?? 0;
  const short = !!feed && !guide && !openW && readW === feed.welcome;

  const head = (
    <View>
      <View style={[s.hero, { paddingTop: insets.top + 10 }]}>
        <View style={s.topRow}>
          <Pressable testID="us-me" accessibilityRole="button" accessibilityLabel={`${name}: your profile`} onPress={() => press("me")} hitSlop={4}>
            <Face name={name} pic={me?.photo?.key} size={40} ring="rgba(255,255,255,0.85)" />
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={`${days} days in a row`} onPress={() => press("me")} style={s.pill}>
            <Flame size={18} lit={!!me?.streak.today} />
            <Txt w="heavy" size={15} color="#ffffff">
              {days}
            </Txt>
          </Pressable>
          <View style={s.wallet}>
            <Pressable testID="us-xp" accessibilityRole="button" accessibilityLabel={`${me?.total ?? 0} XP`} onPress={() => (tick(), onRace())} style={s.walletPart}>
              <Gem size={17} />
              <Txt w="heavy" size={15} color="#ffffff">
                {topNum(me?.total ?? 0)}
              </Txt>
            </Pressable>
            {me?.coins && (
              <>
                <View style={s.walletLine} />
                <Pressable accessibilityRole="button" accessibilityLabel={`${coins} coins: the Shop`} onPress={() => press("shop")} style={s.walletPart}>
                  <Coin size={17} />
                  <Txt w="heavy" size={15} color="#ffffff">
                    {topNum(coins)}
                  </Txt>
                </Pressable>
              </>
            )}
          </View>
          <Pressable testID="us-bell" accessibilityRole="button" accessibilityLabel={`Alerts${bellN ? `: ${bellN} new` : ""}`} onPress={() => press("bell")} style={s.round}>
            <Icon name="bell" size={20} color="#ffffff" />
            {bellN > 0 && (
              <View style={s.bellN}>
                <Txt w="heavy" size={10.5} color="#ffffff">
                  {bellN > 9 ? "9+" : bellN}
                </Txt>
              </View>
            )}
          </Pressable>
          <Pressable testID="us-feedback" accessibilityRole="button" accessibilityLabel="Feedback: tell ARISTORA" onPress={() => press("feedback")} style={s.round}>
            <Icon name="smile" size={20} color="#ffffff" />
          </Pressable>
        </View>
        <View style={s.heroBody}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt w="heavy" size={12.5} color={C.brandMid} style={{ letterSpacing: 1.4 }}>
              ARISTORA • நாம்
            </Txt>
            <View style={s.titleRow}>
              <Txt w="heavy" size={46} color="#ffffff" style={{ lineHeight: 58 }}>
                Us
              </Txt>
              <Pressable
                testID="us-help"
                accessibilityRole="button"
                accessibilityLabel="How Us works"
                hitSlop={8}
                onPress={() => {
                  tick();
                  setStep(0);
                  setGuide(true);
                }}
                style={s.help}
              >
                <Txt w="heavy" size={17} color="#ffffff">
                  ?
                </Txt>
              </Pressable>
            </View>
            <Txt w="semi" size={14.5} color="#ffffff" numberOfLines={2}>
              {today > 0 ? `🔥 இன்று ${today} பேர் கற்றார்கள்` : "இன்று முதலாவதாகக் கற்பவர் நீயா?"}
            </Txt>
          </View>
          <HeroOwl />
        </View>
      </View>

      {guide ? (
        <Animated.View entering={FadeIn.duration(220)} style={s.guide} accessibilityLabel="How Us works" testID="us-guide">
          <Owl size={92} mood={GUIDE[step].mood} />
          <Txt w="heavy" size={19} style={{ textAlign: "center" }}>
            {GUIDE[step].h}
          </Txt>
          <Txt size={14.5} color={C.ink2} style={{ textAlign: "center", lineHeight: 22 }}>
            {GUIDE[step].p}
          </Txt>
          <View style={s.dots}>
            {GUIDE.map((_, i) => (
              <View key={i} style={[s.gdot, i === step && s.gdotOn]} />
            ))}
          </View>
          <Press
            label={step < GUIDE.length - 1 ? "அடுத்து" : "தொடங்கு!"}
            tone={step < GUIDE.length - 1 ? "violet" : "gold"}
            onPress={() => (step < GUIDE.length - 1 ? setStep(step + 1) : guideDone())}
            style={{ alignSelf: "stretch" }}
            testID="us-guide-next"
          />
        </Animated.View>
      ) : (
        <>
          {!!feed?.welcome && (
            <Pressable
              accessibilityRole={short ? "button" : undefined}
              onPress={short ? () => (tick(), setOpenW(true)) : undefined}
              style={s.welcome}
              testID="us-welcome"
            >
              <Txt size={15} numberOfLines={short ? 2 : undefined} style={{ lineHeight: 23 }}>
                {feed.welcome}
              </Txt>
              {short && (
                <Txt w="heavy" size={13.5} color={C.brand} style={{ alignSelf: "flex-end" }}>
                  மேலும் ›
                </Txt>
              )}
            </Pressable>
          )}
          {feed && (
            <>
              <View style={s.writeRow}>
                <Pressable testID="us-learn" accessibilityRole="button" accessibilityLabel="Share what you learned" onPress={() => (tick(), setWrite("learn"))} style={s.say}>
                  <Face name={name} pic={me?.photo?.key} size={34} />
                  <Txt w="bold" size={15} color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
                    💡 இன்று என்ன கற்றாய்? பகிர்…
                  </Txt>
                </Pressable>
                <Pressable testID="us-ask" accessibilityRole="button" accessibilityLabel="Ask a doubt" onPress={() => (tick(), setWrite("ask"))} style={s.askWrap}>
                  <View style={s.askEdge} />
                  <View style={s.ask}>
                    <Txt size={19} style={{ lineHeight: 24 }}>
                      🙋
                    </Txt>
                    <Txt w="heavy" size={11.5} color={C.goldInk} style={{ lineHeight: 14 }}>
                      கேள்
                    </Txt>
                  </View>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} accessibilityRole="tablist">
                {US_CHIPS.map(([k, label]) => (
                  <Pressable
                    key={k}
                    testID={`us-chip-${k}`}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: show === k }}
                    onPress={() => {
                      if (k === show) return;
                      tick();
                      setShow(k);
                    }}
                    style={[s.chip, show === k && s.chipOn]}
                  >
                    <Txt w="heavy" size={14} color={show === k ? "#ffffff" : C.ink}>
                      {label}
                    </Txt>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
          {!feed && (
            <View style={s.wait}>
              {err ? (
                <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center" }}>
                  {err}
                </Txt>
              ) : (
                <Owl size={86} />
              )}
            </View>
          )}
        </>
      )}
    </View>
  );

  const foot =
    guide || !feed ? undefined : (
      <View>
        {show !== "all" && !items.length && (
          <Txt w="semi" size={15} color={C.ink2} style={s.none}>
            {US_NONE[show]}
          </Txt>
        )}
        <View style={s.end} testID="us-end">
          <Owl size={64} mood={items.length ? "cheer" : "think"} still />
          <Txt w="semi" size={14.5} color={C.ink2} style={{ textAlign: "center", lineHeight: 22 }}>
            {items.length
              ? "இன்றைய செய்திகள் இவ்வளவுதான். ஒரு Level செய்: நாளை நீயும் இங்கே வருவாய்!"
              : "இன்னும் எதுவும் இல்லை. முதல் Level செய்தால், ஆந்தை உன்னைப் பற்றி இங்கே சொல்லும்!"}
          </Txt>
          <Press label="▶ Continue" tone="gold" onPress={onPlay} style={{ alignSelf: "stretch" }} testID="us-continue" />
        </View>
      </View>
    );

  return (
    <View style={s.page} testID="us-page">
      <FlatList
        ref={list}
        data={items}
        keyExtractor={(m) => m.id}
        extraData={`${clapped.length}.${seenN}`}
        renderItem={({ item: m }) => (
          <Card m={m} fresh={isFresh(m, seen, since)} done={clapped.includes(m.id)} onClap={() => clap(m)} onPlay={onPlay} onMate={mate} onOpen={() => open(m.id)} />
        )}
        ListHeaderComponent={head}
        ListFooterComponent={foot}
        refreshControl={<RefreshControl refreshing={busy && !!feed} onRefresh={() => load(true)} colors={[C.brand]} progressViewOffset={insets.top} />}
        contentContainerStyle={{ paddingBottom: insets.bottom + (bar ? BAR_SPACE : 0) + 24 }}
        initialNumToRender={5}
        windowSize={7}
      />
      {write === "ask" && api && <DoubtSheet api={api} grade={me?.grade ?? null} onClose={() => setWrite(null)} onDone={() => load(true)} />}
      {write === "learn" && api && <LearnSheet api={api} onClose={() => setWrite(null)} onDone={() => load(true)} />}
    </View>
  );
});

/** The owl in sunglasses: a tap and it cheers (its own state: the list under it doesn't draw again). */
function HeroOwl() {
  const [mood, setMood] = useState<Mood>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const tap = () => {
    setMood("cheer");
    sound("giggle");
    feel.right(3);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMood("idle"), 1800);
  };
  return <Owl size={108} tone="white" shades mood={mood} onPress={tap} testID="us-owl" />;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  hero: { backgroundColor: C.brand, paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, height: 36, paddingHorizontal: 10, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.16)" },
  wallet: { flexDirection: "row", alignItems: "center", height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.16)" },
  walletPart: { flexDirection: "row", alignItems: "center", gap: 4, height: 36, paddingHorizontal: 9 },
  walletLine: { width: 1.5, height: 16, borderRadius: 1, backgroundColor: "rgba(255,255,255,0.3)" },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  bellN: { position: "absolute", top: -4, right: -5, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, backgroundColor: C.wrong, borderWidth: 2, borderColor: C.brand, alignItems: "center", justifyContent: "center" },
  heroBody: { flexDirection: "row", alignItems: "center", marginTop: 10, gap: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  help: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: "rgba(255,255,255,0.55)", alignItems: "center", justifyContent: "center" },
  guide: { marginHorizontal: 14, marginTop: 14, alignItems: "center", gap: 12, padding: 20, borderRadius: 26, backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#ebe9f5" },
  dots: { flexDirection: "row", gap: 6 },
  gdot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.line2 },
  gdotOn: { width: 22, backgroundColor: C.brand },
  welcome: { marginHorizontal: 14, marginTop: 14, paddingVertical: 14, paddingLeft: 16, paddingRight: 14, borderRadius: 22, backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#ebe9f5", borderLeftWidth: 5, borderLeftColor: C.brand, gap: 2 },
  writeRow: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 14, marginTop: 14 },
  say: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 56, paddingLeft: 10, paddingRight: 14, borderRadius: 28, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: "#e7e5f1" },
  askWrap: { width: 60, height: 60 },
  askEdge: { position: "absolute", left: 0, right: 0, top: 4, height: 56, borderRadius: 18, backgroundColor: C.gold3d },
  ask: { height: 56, borderRadius: 18, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  chips: { gap: 8, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 2 },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: "#e7e5f1", justifyContent: "center" },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  wait: { alignItems: "center", justifyContent: "center", paddingVertical: 40, paddingHorizontal: 24 },
  none: { textAlign: "center", marginTop: 26, marginHorizontal: 24 },
  end: { alignItems: "center", gap: 10, marginTop: 22, marginHorizontal: 18 },
});
