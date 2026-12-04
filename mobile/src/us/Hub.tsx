// The Us hub (4 Dec 2026, his voice note: "combine Aristora thread page and community page into one page ... rebuild
// that in the Discord UI ... in the left side we can see the sticky bar ... when they go inside, they never see the
// bottom bar ... they feel like they are inside the community ... we have to build a proper community that feels like
// community for them, so they want to come again and again"; his answers: the door is the bottom bar's Us, the bell
// moves inside as For you, his grade and ARISTORA are two places; "Today's look").
// - The rail on the left: ‹ out, 🔔 For you, 🎧 Thread, 💬 Chats | his grade, ARISTORA. The red number is honest (only
//   what is for him); a place with only new chatter has a dot.
// - Beside it the place's list; a room opens full screen over it (its own header, Back to the place).
// - No bottom bar inside: ‹ or the phone's Back goes out, to the tab he came from.
// - What isn't native yet (a line of Us opened with its talk, a thread, a classmate's profile, a Level's book) is the
//   family app's own screen, opened over the hub; its Back comes back here (Main.tsx).

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { AppState, Image, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, SlideInRight, SlideOutRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ChatPeople } from "../../../convex/chat";
import type { FamilyMe } from "../../../convex/family";
import type { HelpLine } from "../../../convex/help";
import type { UsItem } from "../../../convex/lib/us";
import type { UsFeed } from "../../../convex/us";
import { tokenOf, type Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { Icon, type IconName } from "../ui/Icon";
import { Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import { usApi, type Rooms, type UsApi } from "./api";
import { Chats } from "./Chats";
import { FeedRoomScreen, PlaceList } from "./Feed";
import { ForYou } from "./ForYou";
import { groupPlace, hubCounts, isFresh, placeRooms, type FeedRoom, type Place } from "./logic";
import { Badge, tick } from "./parts";
import { picSource } from "./pics";
import { Room } from "./Room";
import { ThreadList } from "./ThreadList";
import { DoubtSheet, LearnSheet } from "./Write";

/** The places on the rail. */
export type HubPlace = "you" | "thread" | "chats" | Place;
type Open = { k: "chat"; id: string } | { k: "feed"; place: Place; room: FeedRoom } | null;

/** The lists read again this often while the hub is on the screen (the family app's LIST_MS). */
const LIST_MS = 15_000;
/** Us's lines are read again at most once a minute (the free plan's reading; a pull reads them at once). */
const FEED_MS = 60_000;

export type HubHandle = {
  /** The phone's Back: a room closes first; false = leave the hub. */
  back(): boolean;
};

type Props = {
  kid: Account;
  me: FamilyMe | null;
  /** Out of the hub (‹ or the phone's Back), to the tab he came from. */
  onLeave: () => void;
  /** A screen that is still the family app's own (a line with its talk, a thread, a profile, a Level's book). */
  onWeb: (k: "us" | "chat" | "mate" | "book", id: string, n?: number) => void;
  /** ▶ Continue: his next Level. */
  onPlay: () => void;
  /** His counts changed (a room read, For you opened): read `me` again. */
  reloadMe: () => void;
};

export const Hub = forwardRef<HubHandle, Props>(function Hub({ kid, me, onLeave, onWeb, onPlay, reloadMe }, ref) {
  const insets = useSafeAreaInsets();
  const [api, setApi] = useState<UsApi | null>(null);
  const grade = me?.grade ?? null;
  const counts0 = hubCounts(me);
  const [place, setPlace] = useState<HubPlace>(() => {
    const kept = keep<HubPlace>(kid.id, "hubPlace");
    if (counts0.you) return "you";
    if (counts0.thread) return "thread";
    if (counts0.chats) return "chats";
    return kept ?? "grade";
  });
  const [open, setOpen] = useState<Open>(null);
  const [rooms, setRooms] = useState<Rooms | null>(() => keep<Rooms>(kid.id, "chatRooms"));
  const [feed, setFeed] = useState<UsFeed | null>(() => keep<UsFeed>(kid.id, "us"));
  const [threads, setThreads] = useState<HelpLine[] | null>(() => keep<HelpLine[]>(kid.id, "helpMine"));
  const [people, setPeople] = useState<ChatPeople | null>(() => keep<ChatPeople>(kid.id, "chatPeople"));
  const [clapped, setClapped] = useState<string[]>(() => keep<string[]>(kid.id, "usClapped") ?? []);
  const [busy, setBusy] = useState(false);
  const [write, setWrite] = useState<"ask" | "learn" | null>(null);
  const [guide, setGuide] = useState(() => !keep<boolean>(kid.id, "hubGuide"));
  // What came alive since his last visit gets a dot (until he opens it); a first visit marks nothing.
  const [since] = useState(() => keep<number>(kid.id, "usLast") ?? Date.now());
  const seenMap = useRef<Record<string, number>>(keep<Record<string, number>>(kid.id, "usSeen") ?? {});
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
  useEffect(() => {
    keep(kid.id, "hubPlace", place);
  }, [kid.id, place]);

  const loadRooms = useCallback(() => {
    api?.rooms().then(
      (x) => {
        keep(kid.id, "chatRooms", x);
        setRooms(x);
      },
      () => {},
    );
  }, [api, kid.id]);
  const loadFeed = useCallback(
    (force = false) => {
      if (!api) return;
      if (!force && Date.now() - (keep<number>(kid.id, "usAt") ?? 0) < FEED_MS) return;
      setBusy(true);
      api.feed().then(
        (x) => {
          keep(kid.id, "us", x);
          keep(kid.id, "usAt", Date.now());
          setFeed(x);
          setBusy(false);
        },
        (e) => {
          setBusy(false);
          if (force) toast(problemWords(e));
        },
      );
    },
    [api, kid.id],
  );
  const loadThreads = useCallback(() => {
    api?.threads().then(
      (x) => {
        keep(kid.id, "helpMine", x);
        setThreads(x);
      },
      () => {},
    );
  }, [api, kid.id]);
  const loadPeople = useCallback(() => {
    api?.people().then(
      (x) => {
        keep(kid.id, "chatPeople", x);
        setPeople(x);
      },
      () => {},
    );
  }, [api, kid.id]);

  // The first read, and again every 15 s while the hub is on the screen.
  useEffect(() => {
    if (!api) return;
    loadRooms();
    loadFeed();
    loadThreads();
    const t = setInterval(() => {
      if (AppState.currentState !== "active") return;
      loadRooms();
      if (place === "thread") loadThreads();
    }, LIST_MS);
    return () => clearInterval(t);
  }, [api, place, loadRooms, loadFeed, loadThreads]);
  useEffect(() => {
    if (api && place === "chats") loadPeople();
  }, [api, place, loadPeople]);
  // For you opened: Us's lines in it are read (the server is told; the red number goes).
  useEffect(() => {
    if (api && place === "you" && (me?.inboxNew ?? 0) > 0) void api.seen().then(reloadMe, () => {});
  }, [api, place]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = feed?.items ?? [];
  const sums = useMemo(
    () => ({ grade: placeRooms(items, grade, "grade", seen, since), all: placeRooms(items, grade, "all", seen, since) }),
    [items, grade, seen, since], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const groups = rooms?.groups ?? [];
  const placeGroups = (p: Place) => groups.filter((r) => groupPlace(r, grade) === p);
  const counts = hubCounts(me, rooms ? { groups, grade, fresh: { grade: sums.grade.reduce((n, r) => n + r.fresh, 0), all: sums.all.reduce((n, r) => n + r.fresh, 0) } } : undefined);

  const closeRoom = () => {
    setOpen(null);
    loadRooms();
    reloadMe();
  };
  useImperativeHandle(ref, () => ({
    back() {
      if (open) {
        closeRoom();
        return true;
      }
      return false;
    },
  }));

  const level = (unitId: string, n: number) => {
    const w = me?.worlds.find((x) => x.unitId === unitId);
    if (!w) return null;
    const l = w.levels.find((x) => x.n === n);
    return { no: w.no, name: String(l?.nm ?? l?.d ?? n) };
  };
  const mate = (sid: string) => onWeb("mate", sid);
  const openLine = (id: string) => {
    seenMap.current = { ...seenMap.current, [id]: Date.now() };
    const all = seenMap.current;
    const keys = Object.keys(all);
    if (keys.length > 200) for (const k of keys.sort((a, b) => all[a] - all[b]).slice(0, keys.length - 200)) delete all[k];
    keep(kid.id, "usSeen", all);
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
      (r) => setFeed((f) => (f ? { ...f, items: f.items.map((x) => (x.id === m.id ? { ...x, c: r.c } : x)) } : f)),
      (e) => toast(problemWords(e)),
    );
  };
  const pick = (p: HubPlace) => {
    if (p === place) return;
    tick();
    setPlace(p);
  };

  const gradeName = grade !== null ? `Grade ${grade}` : "My class";
  const today = feed?.today ?? 0;
  const head: Record<HubPlace, { t: string; sub: string }> = {
    you: { t: "For you", sub: counts.you ? `${counts.you} புதியவை` : "எல்லாம் பார்த்தாய் ✓" },
    thread: { t: "Thread", sub: "தவறிய கேள்விகளுக்கு ஆசிரியரின் விளக்கம்" },
    chats: { t: "Chats", sub: "ஆசிரியர்களுடனும் நண்பர்களுடனும்" },
    grade: { t: gradeName, sub: today > 0 ? `🔥 இன்று ${today} பேர் கற்றார்கள்` : "உன் வகுப்பு நண்பர்கள்" },
    all: { t: "ARISTORA", sub: "எல்லா grade உம் ஒன்றாக" },
  };

  let body: React.ReactNode = null;
  if (!api) body = <View style={s.wait}><Owl size={90} /></View>;
  else if (place === "you") body = <ForYou me={me} level={level} onBook={(u, n) => onWeb("book", u, n)} onLine={openLine} />;
  else if (place === "thread") body = <ThreadList lines={threads} level={level} onOpen={(id) => onWeb("chat", id)} />;
  else if (place === "chats") body = <Chats api={api} dms={rooms?.dms ?? null} people={people} onRoom={(id) => setOpen({ k: "chat", id })} onMate={mate} />;
  else
    body = (
      <PlaceList
        key={place}
        place={place}
        groups={placeGroups(place)}
        rooms={sums[place]}
        welcome={place === "all" ? (feed?.welcome ?? null) : null}
        onGroup={(id) => setOpen({ k: "chat", id })}
        onRoom={(room) => setOpen({ k: "feed", place, room })}
        onPlay={onPlay}
      />
    );

  const feedOpen = open?.k === "feed" ? open : null;
  return (
    <View style={s.frame} testID="us-hub">
      <View style={[s.row, { paddingTop: insets.top }]}>
        <Rail grade={grade} place={place} counts={counts} onPick={pick} onLeave={onLeave} />
        <View style={[s.panel, { paddingBottom: insets.bottom }]}>
          <View style={s.panelHead}>
            <Txt w="heavy" size={21} color="#ffffff" numberOfLines={1}>
              {head[place].t}
            </Txt>
            <Txt w="semi" size={12.5} color="rgba(255,255,255,0.84)" numberOfLines={1}>
              {head[place].sub}
            </Txt>
          </View>
          <View style={s.sheet}>
            <Animated.View key={place} entering={FadeIn.duration(180)} style={{ flex: 1 }}>
              {body}
            </Animated.View>
          </View>
        </View>
      </View>
      {open && api && (
        <Animated.View entering={SlideInRight.duration(220)} exiting={SlideOutRight.duration(180)} style={StyleSheet.absoluteFill}>
          {open.k === "chat" ? (
            <Room api={api} kidId={kid.id} id={open.id} onBack={closeRoom} onMate={mate} />
          ) : feedOpen ? (
            <FeedRoomScreen
              room={feedOpen.room}
              place={feedOpen.place}
              placeName={feedOpen.place === "all" ? "ARISTORA" : gradeName}
              items={sums[feedOpen.place].find((r) => r.room === feedOpen.room)?.items ?? []}
              me={{ name: me?.name ?? "?", pic: me?.photo?.key }}
              fresh={(m) => isFresh(m, seen, since)}
              clapped={clapped}
              busy={busy}
              onReload={() => loadFeed(true)}
              onBack={closeRoom}
              onOpen={openLine}
              onClap={clap}
              onMate={mate}
              onPlay={onPlay}
              onWrite={setWrite}
            />
          ) : null}
        </Animated.View>
      )}
      {write === "ask" && api && <DoubtSheet api={api} grade={grade} onClose={() => setWrite(null)} onDone={() => loadFeed(true)} />}
      {write === "learn" && api && <LearnSheet api={api} onClose={() => setWrite(null)} onDone={() => loadFeed(true)} />}
      {guide && (
        <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} style={s.guideVeil}>
          <Guide
            grade={gradeName}
            onDone={() => {
              keep(kid.id, "hubGuide", true);
              setGuide(false);
              sound("level");
            }}
          />
        </Animated.View>
      )}
    </View>
  );
});

// ---------------------------------------------------------------- the rail

const OWL = require("../../assets/splash-owl.png") as number;

function Rail({ grade, place, counts, onPick, onLeave }: { grade: number | null; place: HubPlace; counts: ReturnType<typeof hubCounts>; onPick: (p: HubPlace) => void; onLeave: () => void }) {
  return (
    <View style={s.rail} accessibilityRole="tablist">
      <Pressable accessibilityRole="button" accessibilityLabel="Back" testID="hub-back" onPress={() => (tick(), onLeave())} style={s.out} hitSlop={6}>
        <Icon name="back" size={22} color="#ffffff" />
      </Pressable>
      <RailItem label="For you" icon="bell" on={place === "you"} n={counts.you} onPress={() => onPick("you")} />
      <RailItem label="Thread" icon="headset" on={place === "thread"} n={counts.thread} onPress={() => onPick("thread")} />
      <RailItem label="Chats" icon="chat" on={place === "chats"} n={counts.chats} onPress={() => onPick("chats")} />
      <View style={s.divider} />
      <RailItem label={grade !== null ? `Grade ${grade}` : "Class"} text={grade !== null ? String(grade) : "👥"} on={place === "grade"} dot={counts.gradeDot} onPress={() => onPick("grade")} />
      <RailItem label="ARISTORA" owl on={place === "all"} dot={counts.allDot} onPress={() => onPick("all")} />
    </View>
  );
}

function RailItem(p: { label: string; icon?: IconName; text?: string; owl?: boolean; on: boolean; n?: number; dot?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={p.label} accessibilityState={{ selected: p.on }} testID={`rail-${p.label.toLowerCase().replace(/\s+/g, "-")}`} onPress={p.onPress} style={s.item}>
      {p.on && <View style={s.pill} />}
      <View style={[s.tile, p.on && s.tileOn, p.owl && !p.on && { backgroundColor: "rgba(255,255,255,0.2)" }]}>
        {p.owl ? (
          <Image source={OWL} style={{ width: 34, height: 34, tintColor: p.on ? C.brand : undefined }} resizeMode="contain" fadeDuration={0} />
        ) : p.icon ? (
          <Icon name={p.icon} size={24} color={p.on ? C.brand : "#ffffff"} />
        ) : (
          <Txt w="heavy" size={22} color={p.on ? C.brand : "#ffffff"}>
            {p.text}
          </Txt>
        )}
        <Badge n={p.n ?? 0} dot={p.dot} style={s.badge} />
      </View>
      <Txt w={p.on ? "heavy" : "semi"} size={10.5} color={p.on ? "#ffffff" : "rgba(255,255,255,0.78)"} numberOfLines={1} style={s.label}>
        {p.label}
      </Txt>
    </Pressable>
  );
}

// ---------------------------------------------------------------- the first visit

const GUIDE = (grade: string): { h: string; p: string }[] => [
  { h: "இது Us: நம்ம ARISTORA", p: `இடப்பக்கப் பட்டியில் எல்லாம் ஒரே இடத்தில்: உனக்கானவை, Thread, Chats, ${grade}, ARISTORA.` },
  { h: "சிவப்பு எண் = உனக்கு மட்டும்", p: "ஆசிரியரின் பதில், உனக்கு வந்த reply, tag, message. ஒரு புள்ளி = குழுவில் புதிய பேச்சு." },
  { h: "தொடு, பேசு, கற்றுக்கொள்", p: "🎂 👋 👏 ஒரு தொடுகை போதும். 🙋 சந்தேகம் கேள், 💡 கற்றதைப் பகிர். ஒவ்வொரு அறையின் முடிவிலும் ▶ Continue." },
];

function Guide({ grade, onDone }: { grade: string; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const g = GUIDE(grade);
  return (
    <View style={s.guide} accessibilityLabel="How Us works">
      <Owl size={92} mood={step === 2 ? "cheer" : "idle"} />
      <Txt w="heavy" size={19} style={{ textAlign: "center" }}>
        {g[step].h}
      </Txt>
      <Txt size={14.5} color={C.ink2} style={{ textAlign: "center" }}>
        {g[step].p}
      </Txt>
      <View style={s.dots}>
        {g.map((_, i) => (
          <View key={i} style={[s.gdot, i === step && s.gdotOn]} />
        ))}
      </View>
      <Press
        label={step < g.length - 1 ? "அடுத்து" : "தொடங்கு!"}
        tone={step < g.length - 1 ? "violet" : "gold"}
        onPress={() => (step < g.length - 1 ? setStep(step + 1) : onDone())}
        style={{ alignSelf: "stretch" }}
        testID="guide-next"
      />
    </View>
  );
}

const s = StyleSheet.create({
  frame: { flex: 1, backgroundColor: C.brand2 },
  row: { flex: 1, flexDirection: "row" },
  rail: { width: 76, alignItems: "center", paddingTop: 6, gap: 4 },
  out: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center", marginBottom: 6 },
  item: { width: 76, alignItems: "center", paddingVertical: 4 },
  pill: { position: "absolute", left: 0, top: 14, width: 4, height: 30, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: "#ffffff" },
  tile: { width: 52, height: 52, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  tileOn: { backgroundColor: "#ffffff", borderRadius: 16 },
  badge: { position: "absolute", top: -5, right: -6 },
  label: { marginTop: 3, maxWidth: 72 },
  divider: { width: 34, height: 2, borderRadius: 1, backgroundColor: "rgba(255,255,255,0.3)", marginVertical: 6 },
  panel: { flex: 1 },
  panelHead: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
  sheet: { flex: 1, backgroundColor: C.bg, borderTopLeftRadius: 26, overflow: "hidden" },
  wait: { flex: 1, alignItems: "center", justifyContent: "center" },
  guideVeil: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(28,26,58,0.55)", alignItems: "center", justifyContent: "center", padding: 22 },
  guide: { alignSelf: "stretch", alignItems: "center", gap: 12, padding: 20, borderRadius: 26, backgroundColor: "#ffffff" },
  dots: { flexDirection: "row", gap: 6 },
  gdot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.line2 },
  gdotOn: { width: 22, backgroundColor: C.brand },
});

