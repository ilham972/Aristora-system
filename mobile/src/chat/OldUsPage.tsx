// Us, native (5 Dec 2026). The hub (Us, Thread and the bell behind a rail) was "too much tabs ... students will
// overwhelm"; he chose "Go back to the old Us", then sent the "Unified" design: "I want this UI in the community page".
// The family app's Us tab (src/family/us.tsx UsTab), every part of it, drawn natively. His second look (5 Dec 2026,
// 10:40, his screenshots of the two: "previous one is perfect ... build exactly like previous", the All chip black;
// 10:43: "remove the footnote for everyone", "I don't like the purple color ... I want exactly like this top"):
// - the top, on the page's own light colour (no violet band), as his "Unified" design: his face and the flame (Me),
//   XP | coins (the race | the Shop), the bell, the smile (feedback); ARISTORA • நாம், a big "Us" with ? (the guide
//   again), today's line, the owl in sunglasses (a tap: it cheers);
// - no welcome note (gone for everyone: convex/us.ts feed sends none);
// - from there the family app's measures (usStyle.ts): the guide (three cards, the first visit), 💡 what he learned and
//   the gold 🙋 கேள் (a doubt), the chips (All, Questions, Doubts, Learned, Wins, Teachers; the chosen one black), the
//   cards (Card.tsx), and at the end ▶ Continue: Us always ends in learning.
// A line opened with its talk, a classmate's profile, Me, the Shop, the bell and feedback are still the family app's own
// screens, opened over this page (Main.tsx); their Back comes back here. The keeps are the web page's names (us,
// usAt, usLast, usSeen, usClapped, usGuide), per child, on the phone's own memory.
// Ask help in Us (5 Dec 2026, his plan "the one Us"; his rule: "don't change anything in page design and theme ... you
// are going to adding the extra features"): help posts as cards among the lines (HelpCard.tsx; in All only the ones
// for him: logic.ts helpInAll). His groups, private chats and people are the Chats tab's (6 Dec 2026, his "4 tabs ...
// 4th one going to be like whatsapp": ChatsPage.tsx), so Us stays light. Then, the same day, with his prototype (his
// yes: "Super let's build"): 👤 Mine, a chip of everything of his (his questions as a tree by Stage and Level:
// MineTree.tsx; his own lines); a number on each chip (grey: new there since he last opened it; Mine's yellow: what
// waits on him); Help without filters inside, the most urgent first, the solved folded; each question's state in one of
// six colours; the For-you card gone (Mine's number says it). The keeps: usHelp, usLines, usChips, usChipsFrom.

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FamilyMe } from "../../../convex/family";
import type { HelpCard as HelpCardT, HelpLine } from "../../../convex/help";
import type { UsItem } from "../../../convex/lib/us";
import type { UsFeed } from "../../../convex/us";
import { tokenOf, type Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { Press, Txt } from "../ui/kit";
import { TopRow, type TopKey } from "../ui/TopRow";
import { Owl, type Mood } from "../ui/Owl";
import { barRoom } from "../ui/barLook";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { WebUsKeeps } from "../web/Family";
import { usApi, type UsApi } from "./api";
import { Card } from "./Card";
import { HelpCard } from "./HelpCard";
import { chipCounts, type ChipSeen, helpRows, isFresh, mineCount, mineKey, mineRows, type MineRow as MineItem, rowKey, US_CHIPS, US_NONE, usRows, type UsRow, type UsShow } from "./logic";
import { FoldRow, LevelRow, MineHead, QuestionRow, UnitRow } from "./MineTree";
import { Face, tick } from "./parts";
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
  /** A line with its talk, a classmate's profile, a help post (its thread), a Level's book: the family app's own screens. */
  onWeb: (k: "us" | "mate" | "chat" | "book", id: string, n?: number) => void;
  /** A blurred help post: its Stage, to finish that Level. */
  onStage: (unitId: string) => void;
  /** The top row (ui/TopRow.tsx): Me, the Shop, the bell, feedback (the family app's own); the flame's sheet; the race. */
  onTop: (k: TopKey) => void;
  /** ▶ Continue: his next Level. */
  onPlay: () => void;
};

export const UsPage = forwardRef<UsPageHandle, Props>(function UsPage({ kid, me, visible, bar, onWeb, onStage, onTop, onPlay }, ref) {
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<ListRow>>(null);
  const [api, setApi] = useState<UsApi | null>(null);
  const [feed, setFeed] = useState<UsFeed | null>(() => keep<UsFeed>(kid.id, "us"));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState<UsShow>("all");
  // Ask help in Us: the help posts, his own questions (the Help chip's and the For-you line's).
  const [help, setHelp] = useState<HelpCardT[]>(() => keep<HelpCardT[]>(kid.id, "usHelp") ?? []);
  const [lines, setLines] = useState<HelpLine[]>(() => keep<HelpLine[]>(kid.id, "usLines") ?? []);
  // The chips' numbers (6 Dec 2026): when he last opened each chip, and when the numbers began on this phone.
  const [chipSeen, setChipSeen] = useState<ChipSeen>(() => keep<ChipSeen>(kid.id, "usChips") ?? {});
  const [chipFrom] = useState<number>(() => {
    const had = keep<number>(kid.id, "usChipsFrom");
    if (had) return had;
    const now = Date.now();
    keep(kid.id, "usChipsFrom", now);
    return now;
  });
  // Help's solved posts, folded at the end.
  const [solvedOpen, setSolvedOpen] = useState(false);
  const [clapped, setClapped] = useState<string[]>(() => keep<string[]>(kid.id, "usClapped") ?? []);
  const [write, setWrite] = useState<"ask" | "learn" | null>(null);
  const [guide, setGuide] = useState(() => !keep<boolean>(kid.id, "usGuide"));
  const [step, setStep] = useState(0);
  // What came alive since his last visit gets a dot (until he opens it); a first visit marks nothing.
  const [since] = useState(() => keep<number>(kid.id, "usLast") ?? Date.now());
  const seenMap = useRef<Record<string, number>>(keep<Record<string, number>>(kid.id, "usSeen") ?? {});
  const [seenN, setSeenN] = useState(0);
  const seen = useCallback((id: string) => seenMap.current[id] ?? 0, []);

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

  // One read at a time (coming back and showing again can both ask).
  const reading = useRef(false);
  const load = useCallback(
    (force: boolean, gap = FEED_MS) => {
      if (!api || reading.current) return;
      if (!force && Date.now() - (keep<number>(kid.id, "usAt") ?? 0) < gap) return;
      reading.current = true;
      setBusy(true);
      // The help posts and his questions beside it (each its own: one that fails leaves the other).
      void Promise.all([api.help().catch(() => null), api.threads().catch(() => null)]).then(([hp, ln]) => {
        if (hp) {
          keep(kid.id, "usHelp", hp);
          setHelp(hp);
        }
        if (ln) {
          keep(kid.id, "usLines", ln);
          setLines(ln);
        }
      });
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
  // The page's rows for the chip: Mine (his questions as a tree, his own lines), Help (the most urgent first, the
  // solved folded), the others as before.
  let rows: ListRow[] = [];
  if (!guide && show === "mine") rows = mineRows(lines, all).map((r) => ({ t: "mine" as const, r }));
  else if (!guide && show === "ask") {
    const h = helpRows(all, help);
    rows = h.rows.map((r) => ({ t: "us" as const, r }));
    if (h.solved.length) {
      rows.push({ t: "fold", n: h.solved.length });
      if (solvedOpen) rows.push(...h.solved.map((c) => ({ t: "us" as const, r: { k: "help" as const, c } })));
    }
  } else if (!guide) rows = usRows(all, help, show).map((r) => ({ t: "us" as const, r }));
  const counts = chipCounts(all, help, chipSeen, chipFrom);
  const mineN = mineCount(lines);
  const pick = (k: UsShow) => {
    if (k === show) return;
    tick();
    // Leaving a chip and opening one: both seen up to now (their grey numbers go).
    const now = Date.now();
    const next = { ...chipSeen, [show]: now, [k]: now };
    setChipSeen(next);
    keep(kid.id, "usChips", next);
    setShow(k);
  };
  // The faces, once the calls are ready (asked before that, they would wait for the next read).
  usePics(
    api
      ? [
          me?.photo?.key,
          ...rows.flatMap((x) => {
            const r = x.t === "us" ? x.r : x.t === "mine" && x.r.k === "post" ? ({ k: "us", m: x.r.m } as const) : null;
            if (x.t === "mine" && x.r.k === "q") return (x.r.l.faces ?? []).map((f) => f.pic);
            if (!r) return [];
            return r.k === "us" ? [r.m.pic, r.m.bp, ...(r.m.ppl ?? []).map((p) => p.pic), ...(r.m.lp ?? []).map((p) => p.pic)] : r.k === "help" ? [...(r.c.who ?? []).map((w) => w.pic), r.c.ans?.pic] : [];
          }),
        ].slice(0, 50)
      : [],
  );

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
  const name = me?.name ?? kid.name;
  const today = feed?.today ?? 0;

  const head = (
    <View>
      <View style={[s.top, { paddingTop: insets.top + 10 }]}>
        <TopRow me={me} name={name} ids="us" onPress={onTop} />
        <View style={s.heroBody}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt w="heavy" size={13} color={C.brand2} style={{ letterSpacing: 1.3 }}>
              ARISTORA • நாம்
            </Txt>
            <View style={s.titleRow}>
              <Txt w="heavy" size={44} style={{ lineHeight: 54 }}>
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
                <Txt w="heavy" size={15} color={C.ink2}>
                  ?
                </Txt>
              </Pressable>
            </View>
            <Txt size={16} color={C.ink2} numberOfLines={2} style={{ lineHeight: 22 }}>
              {today > 0 ? `🔥 இன்று ${today} பேர் கற்றார்கள்` : "இன்று முதலாவதாகக் கற்பவர் நீயா?"}
            </Txt>
          </View>
          <View style={s.owlSpot}>
            {/* A soft lavender glow behind it and its shadow on the ground, as his design's top. */}
            <Svg style={StyleSheet.absoluteFill}>
              <Defs>
                <RadialGradient id="glow" cx="50%" cy="46%" r="50%">
                  <Stop offset="0" stopColor={C.lav} stopOpacity={1} />
                  <Stop offset="0.62" stopColor={C.lav} stopOpacity={0.7} />
                  <Stop offset="1" stopColor={C.lav} stopOpacity={0} />
                </RadialGradient>
                <RadialGradient id="shade" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor="#281e6e" stopOpacity={0.16} />
                  <Stop offset="1" stopColor="#281e6e" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={52} cy={50} r={52} fill="url(#glow)" />
              <Ellipse cx={52} cy={108} rx={34} ry={6} fill="url(#shade)" />
            </Svg>
            <HeroOwl />
          </View>
        </View>
      </View>

      {guide ? (
        <Animated.View entering={FadeIn.duration(220)} style={s.guide} accessibilityLabel="How Us works" testID="us-guide">
          <Owl size={92} mood={GUIDE[step].mood} />
          <Txt w="heavy" size={20} style={{ textAlign: "center", lineHeight: 25 }}>
            {GUIDE[step].h}
          </Txt>
          <Txt size={15.5} color={C.ink2} style={{ textAlign: "center", lineHeight: 24 }}>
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
            style={{ alignSelf: "stretch", marginTop: 4 }}
            testID="us-guide-next"
          />
        </Animated.View>
      ) : feed ? (
        <View style={s.bar}>
          <View style={s.writeRow}>
            <Pressable testID="us-learn" accessibilityRole="button" accessibilityLabel="Share what you learned" onPress={() => (tick(), setWrite("learn"))} style={s.say}>
              <Face name={name} pic={me?.photo?.key} size={30} />
              <Txt w="bold" size={14.5} color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
                💡 இன்று என்ன கற்றாய்? பகிர்…
              </Txt>
            </Pressable>
            <Pressable testID="us-ask" accessibilityRole="button" accessibilityLabel="Ask a doubt" onPress={() => (tick(), setWrite("ask"))} style={s.askWrap}>
              <View style={s.askEdge} />
              <View style={s.ask}>
                <Txt size={19} style={{ lineHeight: 23 }}>
                  🙋
                </Txt>
                <Txt w="heavy" size={11} color={C.goldInk} style={{ lineHeight: 13 }}>
                  கேள்
                </Txt>
              </View>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} accessibilityRole="tablist">
            {US_CHIPS.map(([k, label]) => {
              // Mine's number is yellow and stays until he deals with each; the others' are grey and go when he opens the chip.
              const n = k === "mine" ? mineN : show === k ? 0 : (counts[k] ?? 0);
              return (
                <Pressable
                  key={k}
                  testID={`us-chip-${k}`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: show === k }}
                  accessibilityLabel={n ? `${label}, ${n}` : label}
                  onPress={() => pick(k)}
                  style={[s.chip, show === k && s.chipOn]}
                >
                  <Txt w="heavy" size={13.5} color={show === k ? "#ffffff" : C.ink2}>
                    {label}
                  </Txt>
                  {n > 0 && (
                    <View style={[s.chipN, k === "mine" && s.chipMine]} testID={`us-chip-n-${k}`}>
                      <Txt w="heavy" size={11.5} color={k === "mine" ? C.goldInk : C.ink2}>
                        {n > 99 ? "99+" : n}
                      </Txt>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : (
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
    </View>
  );

  const foot =
    guide || !feed ? undefined : (
      <View>
        {show !== "all" && !rows.length && (
          <Txt size={15} color={C.ink2} style={s.none}>
            {US_NONE[show]}
          </Txt>
        )}
        <View style={s.end} testID="us-end">
          <Owl size={64} mood={rows.length ? "cheer" : "think"} still />
          <Txt size={14.5} color={C.ink2} style={{ textAlign: "center", lineHeight: 22, maxWidth: 300 }}>
            {rows.length
              ? "இன்றைய செய்திகள் இவ்வளவுதான். ஒரு Level செய்: நாளை நீயும் இங்கே வருவாய்!"
              : "இன்னும் எதுவும் இல்லை. முதல் Level செய்தால், ஆந்தை உன்னைப் பற்றி இங்கே சொல்லும்!"}
          </Txt>
          <Press label="▶ Continue" tone="gold" onPress={onPlay} style={{ minWidth: 200 }} testID="us-continue" />
        </View>
      </View>
    );

  return (
    <View style={s.page} testID="us-page">
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={listKey}
        extraData={`${clapped.length}.${seenN}`}
        renderItem={({ item: x }) => {
          if (x.t === "fold") return <FoldRow n={x.n} open={solvedOpen} onPress={() => setSolvedOpen((o) => !o)} />;
          if (x.t === "mine") {
            const r = x.r;
            if (r.k === "mh") return <MineHead n={r.n} turn={r.turn} />;
            if (r.k === "ph") return <MineHead n={r.n} posts />;
            if (r.k === "unit") return <UnitRow unit={r.unit} no={r.no} n={r.n} tones={r.tones} />;
            if (r.k === "lv") return <LevelRow n={r.n} last={r.last} />;
            if (r.k === "q") return <QuestionRow l={r.l} hs={r.hs} lastLv={r.lastLv} lastQ={r.lastQ} onOpen={() => onWeb("chat", r.l.id)} />;
            return <Card m={r.m} fresh={false} done={clapped.includes(r.m.id)} onClap={() => clap(r.m)} onPlay={onPlay} onMate={mate} onOpen={() => open(r.m.id)} />;
          }
          const r = x.r;
          return r.k === "us" ? (
            <Card m={r.m} fresh={!r.m.mine && isFresh(r.m, seen, since)} done={clapped.includes(r.m.id)} onClap={() => clap(r.m)} onPlay={onPlay} onMate={mate} onOpen={() => open(r.m.id)} />
          ) : (
            <HelpCard c={r.c} onOpen={() => onWeb("chat", r.c.id)} onJoin={() => onWeb("book", r.c.unitId, r.c.n)} onLevel={() => onStage(r.c.unitId)} />
          );
        }}
        ListHeaderComponent={head}
        ListFooterComponent={foot}
        refreshControl={<RefreshControl refreshing={busy && !!feed} onRefresh={() => load(true)} colors={[C.brand]} progressViewOffset={insets.top} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: (bar ? barRoom(insets.bottom) : insets.bottom) + 24 }}
        initialNumToRender={5}
        windowSize={7}
      />
      {write === "ask" && api && <DoubtSheet api={api} grade={me?.grade ?? null} onClose={() => setWrite(null)} onDone={() => load(true)} />}
      {write === "learn" && api && <LearnSheet api={api} onClose={() => setWrite(null)} onDone={() => load(true)} />}
    </View>
  );
});

/** A row of the list: a line of Us or a help post, one of Mine's (the tree, his lines), Help's fold of the solved. */
type ListRow = { t: "us"; r: UsRow } | { t: "mine"; r: MineItem } | { t: "fold"; n: number };
const listKey = (x: ListRow): string => (x.t === "us" ? rowKey(x.r) : x.t === "mine" ? `m:${mineKey(x.r)}` : "fold");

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
  // White on a soft lavender glow, as his design's top.
  return <Owl size={100} tone="white" shades mood={mood} onPress={tap} testID="us-owl" />;
}

// The family app's measures (usStyle.ts, family.css), in the same units; a soft shadow where it has --shadow.
const SHADOW = { elevation: 2, shadowColor: "#281e6e" } as const;
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  // The top: the page's own colour (his "Unified" design), no band.
  top: { paddingBottom: 6 },
  heroBody: { flexDirection: "row", alignItems: "center", marginTop: 14, gap: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  help: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", ...SHADOW },
  owlSpot: { width: 104, height: 114, alignItems: "center", justifyContent: "flex-start", paddingTop: 2 },
  guide: { marginTop: 14, alignItems: "center", gap: 8, paddingTop: 20, paddingHorizontal: 18, paddingBottom: 16, borderRadius: 22, backgroundColor: "#ffffff", ...SHADOW },
  dots: { flexDirection: "row", gap: 6, marginTop: 2, marginBottom: 4 },
  gdot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.line2 },
  gdotOn: { width: 22, backgroundColor: C.brand },
  // us.tsx .f-us-bar: 12 below the top; the write row, then the chips 10 below.
  bar: { marginTop: 12 },
  writeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  say: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 10, height: 50, paddingLeft: 8, paddingRight: 14, borderRadius: 25, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.lav, ...SHADOW },
  askWrap: { width: 56, height: 53 },
  askEdge: { position: "absolute", left: 0, right: 0, top: 3, height: 50, borderRadius: 18, backgroundColor: C.gold3d },
  ask: { height: 50, borderRadius: 18, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  chips: { gap: 6, paddingTop: 10, paddingBottom: 2 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 13, borderRadius: 17, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.line2 },
  // His choice (5 Dec 2026): the chosen chip black.
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  // A chip's number (6 Dec 2026): grey, Mine's yellow.
  chipN: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: C.line, alignItems: "center", justifyContent: "center" },
  chipMine: { backgroundColor: C.gold },
  wait: { alignItems: "center", justifyContent: "center", paddingVertical: 40, paddingHorizontal: 24 },
  none: { textAlign: "center", paddingVertical: 22, paddingHorizontal: 16 },
  end: { alignItems: "center", gap: 8, marginTop: 22 },
});
