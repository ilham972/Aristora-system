// Us, one page (8 Dec 2026). His voice note: "combine the us page and chat page into one ... students are not get used to
// Discord or school type of UI ... they always using whatsapp ... the main page is chat page ... we don't need this
// sidebar because we are the community ... when student press the doubt channel ... they can see everything that we
// already have in the Us page ... scroll below to see the new content ... the typing space ... before they send the
// message, they can select [doubt, learned] ... status above the search bar ... threads with unit names and students'
// icons"; the skeleton https://claude.ai/artifact/QVziNirP89U4zQ269zwGmd and his answers: 4 rooms, students' own threads
// open to the grade (Part 2), the ring = big wins + one 'today' piece. Top to bottom: the top row; the status rings
// (Status.tsx); the search (his chats, people, questions: the old Chats tab's chips appear while he searches); ARISTORA's
// four rooms (📣 Notices, 🎉 Wins, 💬 his grade, 🙋 Help with its busiest units on L-lines), fixed (his rule: every
// button in a fixed place); then his chats (teachers' groups, private chats) newest first, ＋ = Members; 🛡️; ▶ Continue.
// A room opens over the list (no bar): Notices and Wins (Stream.tsx, Wins with its 💡 box), his grade (Room.tsx: the
// grade's chat with its ❓ and 🔍 cards, and + for a doubt, a 💡 or a wrong question), Help (HelpRoom.tsx, its 🙋 box), a
// chat, Members. Since Part 1b (8 Dec 2026, his "every single component ... native"): a line's talk (LineRoom.tsx) and a
// question's thread (Room.tsx with HelpTop.tsx) open over the room natively (`over`); a profile and the bell are the
// app's own pages over the tab (Main.tsx: mate/MatePage.tsx, bell/BellPage.tsx). Still the family app's: a Level's book
// (நானும்), Me, the Shop, feedback (the top row). The old pages
// (UsPage.tsx, ChatsPage.tsx) are kept, imported by nothing. Keeps: the old Us and Chats names (us, usAt, usHelp, usLines,
// usClapped, chatRooms, chatsAt, chatPeople) and this page's own (usRoomSeen, usRoomFrom, usStSeen, usGuide2).

import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AccessibilityInfo, FlatList, Keyboard, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import Animated, { FadeIn, SlideInRight, SlideOutRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ChatLine, ChatPeople } from "../../../convex/chat";
import type { FamilyMe } from "../../../convex/family";
import type { HelpCard as HelpCardT, HelpLine } from "../../../convex/help";
import type { UsItem } from "../../../convex/lib/us";
import type { UsFeed } from "../../../convex/us";
import { tokenOf, type Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { Icon } from "../ui/Icon";
import { Press, Txt } from "../ui/kit";
import { Owl, type Mood } from "../ui/Owl";
import { barRoom } from "../ui/barLook";
import { C, FONT, W } from "../ui/theme";
import { toast } from "../ui/Toast";
import { TopRow, type TopKey } from "../ui/TopRow";
import type { WebUsKeeps } from "../web/Family";
import { usApi, type Rooms, type UsApi } from "./api";
import { Card } from "./Card";
import { AristooRow, ChatRow, Members, SAFE, ThreadRow } from "./Chats";
import { helpUnits, lineText, playOrder, rings, roomLines, roomNews, type Piece, type RoomId, type RoomSeen, type Ring, type UnitSum } from "./home";
import { HelpRoom, UnitRoom } from "./HelpRoom";
import { agoShort, aristooFits, cardState, CHATS_CHIPS, chatsKey, chatsRows, dayNo, stateOf, threadName, whoWords, type ChatsRow, type ChatsShow } from "./logic";

/** Today, a Sri Lanka day number. */
const todayNo = () => dayNo(Date.now());
import { Face, Head, SearchGlyph, Sheet, tick } from "./parts";
import { picSource, usePics } from "./pics";
import { Room } from "./Room";
import { StatusRow, StatusViewer } from "./Status";
import { Stream } from "./Stream";
import { LineRoom } from "./LineRoom";
import { TypeBar } from "./TypeBar";
import { DoubtSheet, LearnSheet } from "./Write";

/** Us's lines are read again at most once a minute (the free plan's reading; a pull reads at once). */
const FEED_MS = 60_000;
/** His chats are read again at most this often when he comes to the page. */
const LIST_MS = 20_000;
/** Members are read again at most this often. */
const PEOPLE_MS = 5 * 60_000;
/** Status pieces he saw, remembered (the newest). */
const SEEN_MAX = 300;

const GUIDE: { mood: Mood; h: string; p: string }[] = [
  { mood: "idle", h: "இது Us: நம்ம ARISTORA", p: "எல்லா மாணவர்களும் ஆசிரியர்களும் ஒன்றாக. மேலே வட்டங்கள்: இன்று வென்றவர்கள். தொட்டுப் பார், 👏 வாழ்த்து!" },
  { mood: "cheer", h: "நான்கு அறைகள்", p: "📣 அறிவிப்புகள், 🎉 வெற்றிகள், 💬 உன் வகுப்பு, 🙋 உதவி. WhatsApp போலவே: புதியது கீழே." },
  { mood: "talk", h: "நீயும் பேசு", p: "உன் வகுப்பு அறையில் + தொடு: 🙋 சந்தேகம் (உன் பெயர் வகுப்புக்குத் தெரியாது), 💡 கற்றது (ஆசிரியர் பார்த்த பின்). Level செய்தால் உன் வட்டமும் ஒளிரும்!" },
];

/**
 * The family app's own Us keeps for this child (its page's storage, read once when the page is ready): his 👏 and the
 * lines he opened carry on. Merged, never replacing what this page kept; once per child. (UsPage.tsx kept its own copy.)
 */
export function adoptUsKeeps(kidId: string, w: WebUsKeeps): void {
  if (w.id !== kidId || keep<boolean>(kidId, "usWebKeeps")) return;
  if (Array.isArray(w.usClapped)) {
    const mine = keep<string[]>(kidId, "usClapped") ?? [];
    const web = w.usClapped.filter((x): x is string => typeof x === "string");
    keep(kidId, "usClapped", [...new Set([...mine, ...web])].slice(0, 200));
  }
  if (w.usSeen && typeof w.usSeen === "object" && !Array.isArray(w.usSeen)) {
    const all: Record<string, number> = { ...(keep<Record<string, number>>(kidId, "usSeen") ?? {}) };
    for (const [id, at] of Object.entries(w.usSeen as Record<string, unknown>)) if (typeof at === "number" && at > (all[id] ?? 0)) all[id] = at;
    keep(kidId, "usSeen", all);
  }
  keep(kidId, "usWebKeeps", true);
}

export type ChatPageHandle = {
  /** Android's Back: a status, a unit, a room or Members open closes (true), else nothing here. */
  back(): boolean;
  /** Us tapped again: what is open closes, else the top of the list. */
  top(): void;
  /** A screen of the page he opened from here closed: what it may have changed is read again (at most every 10 s). */
  cameBack(): void;
  /** 💬 on a classmate's profile (8 Dec 2026, native): that private chat's room, over whatever was open. */
  chat(id: string): void;
  /** A line of Us from the bell (8 Dec 2026, native): it opens over the page. */
  line(id: string): void;
  /** A question's thread (8 Dec 2026, the owl's 🙋 after the Ask sheet): it opens over the page. */
  thread(id: string): void;
};

type Props = {
  kid: Account;
  me: FamilyMe | null;
  visible: boolean;
  bar: boolean;
  /** A line's talk, a profile, a question's thread, a Level's book: the family app's own screens. */
  onWeb: (k: "us" | "mate" | "chat" | "book", id: string, n?: number) => void;
  /** A blurred question: its Stage on Learn, to finish that Level. */
  onStage: (unitId: string) => void;
  onTop: (k: TopKey) => void;
  /** ▶ Continue: his next Level. */
  onPlay: () => void;
  /** Something is open over the list (the bar hides). */
  onDeep: (deep: boolean) => void;
  /** A sheet where he writes is open (⚡ instant updates never restart over it). */
  onWriting: (writing: boolean) => void;
  /** A chat closed: what he read changes the counts. */
  onRead: () => void;
  /** Aristoo's row (10 Dec 2026, the first chat on the list): its screen opens over everything (Main.tsx). */
  onOwl: () => void;
};

/** A row of the list: a chat, a question's thread, or Aristoo (pinned first). */
type Row = ChatsRow | { k: "a" };

type Open = { k: RoomId } | { k: "room"; id: string } | { k: "people" };

// Memo (11 Dec 2026, Telegram's smoothness): it draws again only for its own news, never for Main's slide ending.
export const ChatPage = memo(forwardRef<ChatPageHandle, Props>(function ChatPage({ kid, me, visible, bar, onWeb, onStage, onTop, onPlay, onDeep, onWriting, onRead, onOwl }, ref) {
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<Row>>(null);
  const [api, setApi] = useState<UsApi | null>(null);
  const [feed, setFeed] = useState<UsFeed | null>(() => keep<UsFeed>(kid.id, "us"));
  const [help, setHelp] = useState<HelpCardT[]>(() => keep<HelpCardT[]>(kid.id, "usHelp") ?? []);
  const [lines, setLines] = useState<HelpLine[]>(() => keep<HelpLine[]>(kid.id, "usLines") ?? []);
  const [rooms, setRooms] = useState<Rooms | null>(() => keep<Rooms>(kid.id, "chatRooms"));
  const [people, setPeople] = useState<ChatPeople | null>(() => keep<ChatPeople>(kid.id, "chatPeople"));
  const [clapped, setClapped] = useState<string[]>(() => keep<string[]>(kid.id, "usClapped") ?? []);
  const [roomSeen, setRoomSeen] = useState<RoomSeen>(() => keep<RoomSeen>(kid.id, "usRoomSeen") ?? {});
  const [roomFrom] = useState<number>(() => {
    const had = keep<number>(kid.id, "usRoomFrom");
    if (had) return had;
    keep(kid.id, "usRoomFrom", Date.now());
    return Date.now();
  });
  const [stSeen, setStSeen] = useState<Record<string, number>>(() => keep<Record<string, number>>(kid.id, "usStSeen") ?? {});
  const [guide, setGuide] = useState(() => !keep<boolean>(kid.id, "usGuide2"));
  const [step, setStep] = useState(0);
  const [find, setFind] = useState("");
  const [focus, setFocus] = useState(false);
  const [show, setShow] = useState<ChatsShow>("all");
  const [open, setOpenNow] = useState<Open | null>(null);
  const [unit, setUnit] = useState<UnitSum | null>(null);
  // Over a room (8 Dec 2026, native): a line opened (its talk) or a question's thread; Back comes back to the room.
  const [over, setOver] = useState<{ k: "line" | "chat"; id: string } | null>(null);
  const [since, setSince] = useState(0);
  const [viewer, setViewer] = useState<Ring[] | null>(null);
  const [tray, setTray] = useState(false);
  const [write, setWrite] = useState<"ask" | "learn" | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // The grade room's no-Level strip hidden for a day (its Sri Lanka day number).
  const [nudgeOff, setNudgeOff] = useState<number | null>(() => keep<number>(kid.id, "usNudgeOff"));
  const hideNudge = () => {
    const d = todayNo();
    setNudgeOff(d);
    keep(kid.id, "usNudgeOff", d);
  };
  const openRef = useRef<Open | null>(null);
  const findBox = useRef<TextInputInstance>(null);
  // The search is his only when he touched it (12 Dec 2026, the run-through: after Aristoo's chat closed, Android gave the
  // focus to this box and the page turned into the search, chips instead of its top). A focus with no touch just before
  // is blurred at once; with TalkBack on, a double tap focuses it without a touch, so then every focus counts.
  const findTouch = useRef(0);
  const reader = useRef(false);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      reader.current = on;
    });
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", (on) => {
      reader.current = on;
    });
    return () => sub.remove();
  }, []);
  const deep = !!open || !!viewer || !!over;
  useEffect(() => {
    onDeep(deep);
  }, [deep]); // eslint-disable-line react-hooks/exhaustive-deps
  const writing = tray || write !== null;
  useEffect(() => {
    onWriting(writing);
  }, [writing]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // His chats and his questions' threads (the old Chats tab's read).
  const loadRooms = useCallback(() => {
    if (!api) return Promise.resolve();
    return Promise.all([
      api.rooms().then(
        (r) => {
          keep(kid.id, "chatRooms", r);
          keep(kid.id, "chatsAt", Date.now());
          setRooms(r);
        },
        () => null,
      ),
      api.threads().then(
        (l) => {
          keep(kid.id, "usLines", l);
          setLines(l);
        },
        () => null,
      ),
    ]);
  }, [api, kid.id]);

  // Everything, each read on its own (one that fails leaves the others): Us's lines and help posts at most once a
  // minute, his chats every 20 s, unless forced (a pull).
  const reading = useRef(false);
  const load = useCallback(
    (force: boolean, gap = FEED_MS) => {
      if (!api || reading.current) return;
      const now = Date.now();
      const feedDue = force || now - (keep<number>(kid.id, "usAt") ?? 0) >= gap;
      const roomsDue = force || now - (keep<number>(kid.id, "chatsAt") ?? 0) >= Math.min(gap, LIST_MS);
      if (!feedDue && !roomsDue) return;
      reading.current = true;
      setBusy(true);
      const jobs: Promise<unknown>[] = [];
      if (feedDue) {
        jobs.push(
          api.feed().then(
            (x) => {
              keep(kid.id, "us", x);
              keep(kid.id, "usAt", Date.now());
              setFeed(x);
              setErr(null);
            },
            (e) => {
              setErr(problemWords(e));
              if (force) toast(problemWords(e));
            },
          ),
          api.help().then(
            (h) => {
              keep(kid.id, "usHelp", h);
              setHelp(h);
            },
            () => null,
          ),
        );
      }
      if (roomsDue) jobs.push(loadRooms());
      void Promise.all(jobs).then(() => {
        reading.current = false;
        setBusy(false);
      });
    },
    [api, kid.id, loadRooms],
  );
  useEffect(() => {
    if (visible) load(false);
  }, [visible, load]);

  const loadPeople = useCallback(() => {
    if (!api || Date.now() - (keep<number>(kid.id, "chatPeopleAt") ?? 0) < PEOPLE_MS) return;
    api.people().then(
      (p) => {
        keep(kid.id, "chatPeople", p);
        keep(kid.id, "chatPeopleAt", Date.now());
        setPeople(p);
      },
      (e) => toast(problemWords(e)),
    );
  }, [api, kid.id]);

  const seeRoom = (k: RoomId) => {
    setRoomSeen((x) => {
      const next = { ...x, [k]: Date.now() };
      keep(kid.id, "usRoomSeen", next);
      return next;
    });
  };
  const setOpen = (o: Open | null) => {
    openRef.current = o;
    setOpenNow(o);
  };
  const openRoom = (k: RoomId) => {
    tick();
    setSince(Math.max(roomSeen[k] ?? 0, roomFrom));
    seeRoom(k);
    setOpen({ k });
  };
  const closeOver = () => {
    const was = over;
    setOver(null);
    if (was) void loadRooms();
    if (was?.k === "line") load(true);
  };
  const close = () => {
    const was = openRef.current;
    setOpen(null);
    setUnit(null);
    setTray(false);
    if (!was) return;
    if (was.k === "notices" || was.k === "wins" || was.k === "grade" || was.k === "help") seeRoom(was.k);
    if (was.k === "room" || was.k === "grade") {
      void loadRooms();
      onRead();
    }
  };

  useImperativeHandle(ref, () => ({
    back() {
      if (viewer) {
        setViewer(null);
        return true;
      }
      if (over) {
        closeOver();
        return true;
      }
      if (unit) {
        setUnit(null);
        return true;
      }
      if (!openRef.current) return false;
      close();
      return true;
    },
    top() {
      if (viewer) setViewer(null);
      else if (over) closeOver();
      else if (openRef.current) close();
      else list.current?.scrollToOffset({ offset: 0, animated: true });
    },
    cameBack() {
      load(false, 10_000);
    },
    chat(id: string) {
      setViewer(null);
      setOver(null);
      setUnit(null);
      setTray(false);
      setOpen({ k: "room", id });
    },
    line(id: string) {
      setViewer(null);
      setOver({ k: "line", id });
    },
    thread(id: string) {
      setViewer(null);
      setOver({ k: "chat", id });
    },
  }));

  const clap = (m: UsItem) => {
    if (!api || clapped.includes(m.id) || m.mine) return;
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
  const seePiece = (p: Piece) => {
    setStSeen((x) => {
      if (x[p.id]) return x;
      const next: Record<string, number> = { ...x, [p.id]: Date.now() };
      const keys = Object.keys(next);
      if (keys.length > SEEN_MAX) for (const k of keys.sort((a, b) => next[a] - next[b]).slice(0, keys.length - SEEN_MAX)) delete next[k];
      keep(kid.id, "usStSeen", next);
      return next;
    });
  };

  const grade = me?.grade ?? null;
  const all = feed?.items ?? [];
  const split = roomLines(all, grade);
  const gradeGroup = rooms?.groups.find((g) => g.gg === grade && grade !== null);
  const news = roomNews(split, gradeGroup?.un ?? 0, help, lines, roomSeen, roomFrom);
  const allRings = feed ? rings(all, feed.you, grade, stSeen, Date.now(), feed.today).map((r) => (r.me && !r.pic && me?.photo?.key ? { ...r, pic: me.photo.key } : r)) : [];
  const units = helpUnits(help, lines);
  const chats: ChatLine[] = [...(rooms?.groups ?? []).filter((g) => g.gg !== 0 && (g.gg === undefined || g.gg !== grade)), ...(rooms?.dms ?? [])].sort((a, b) => b.la - a.la);
  const searching = focus || !!find.trim();
  const found = searching ? chatsRows(rooms, lines, show, find) : [];
  // Aristoo first, pinned (10 Dec 2026), like a friend's chat; then his chats, newest first.
  const data: Row[] = [...(aristooFits(me?.owl, searching, show, find) ? [{ k: "a" as const }] : []), ...(searching ? found : chats.map((c) => ({ k: "c" as const, c })))];
  const name = me?.name ?? kid.name;

  usePics(
    api
      ? [
          me?.photo?.key,
          ...allRings.map((r) => r.pic),
          ...data.slice(0, 30).map((r) => (r.k === "c" ? r.c.pic : undefined)),
          ...units.slice(0, 2).flatMap((u) => u.faces),
          ...(open?.k === "notices" || open?.k === "wins" || open?.k === "grade"
            ? (open.k === "grade" ? split.grade : split[open.k]).flatMap((m) => [m.pic, m.bp, ...(m.ppl ?? []).map((p) => p.pic), ...(m.lp ?? []).map((p) => p.pic)])
            : []),
          ...(open?.k === "help" ? help.flatMap((c) => [...(c.who ?? []).map((w) => w.pic), c.ans?.pic]) : []),
        ].slice(0, 80)
      : [],
  );

  const mate = (id: string) => {
    if (id === feed?.you) onTop("me");
    else onWeb("mate", id);
  };
  const openLine = (id: string) => (tick(), setOver({ k: "line", id }));
  const openThread = (id: string) => (tick(), setOver({ k: "chat", id }));
  const lastGrade = split.grade[0];
  const gradeText =
    gradeGroup?.lt && gradeGroup.la >= (lastGrade?.at ?? 0) ? `${gradeGroup.mine ? "நீ" : (gradeGroup.ln ?? "")}: ${gradeGroup.lt}` : lineText(lastGrade) || "உன் வகுப்பு: கேள், பகிர், பேசு 👋";
  const gradeAt = Math.max(gradeGroup?.la ?? 0, lastGrade?.at ?? 0);
  const myLast = [...lines].sort((a, b) => b.la - a.la)[0];
  const topCard = help.find((c) => c.me !== "blur");
  const helpText = myLast ? `${threadName(myLast)}: ${myLast.lt ?? whoWords(stateOf(myLast), myLast.at)}` : topCard ? `Q${topCard.q} · ${topCard.unit}: ${cardState(topCard).t}` : "உதவி கேள், உதவி செய்";
  const helpAt = Math.max(myLast?.la ?? 0, topCard?.la ?? 0);

  const head = (
    <View style={{ paddingTop: insets.top + 10 }}>
      <TopRow me={me} name={name} ids="us" onPress={onTop} />
      {feed && <StatusRow rings={allRings} onOpen={(who) => setViewer(playOrder(allRings, who))} onMine={onPlay} />}
      <View style={s.find}>
        <SearchGlyph />
        <TextInput
          ref={findBox}
          testID="us-find"
          value={find}
          onChangeText={setFind}
          onTouchStart={() => {
            findTouch.current = Date.now();
          }}
          onFocus={() => {
            if (!reader.current && Date.now() - findTouch.current > 1500) {
              findBox.current?.blur();
              return;
            }
            setFocus(true);
          }}
          onBlur={() => setFocus(false)}
          placeholder="தேடு: பெயர், Q8, அலகு…"
          placeholderTextColor={C.ink3}
          style={s.findIn}
          allowFontScaling={false}
          accessibilityLabel="Search chats, people and questions"
        />
        {(!!find || focus) && (
          <Pressable
            testID="us-find-clear"
            accessibilityRole="button"
            accessibilityLabel="Clear the search"
            hitSlop={8}
            onPress={() => {
              // Back to the list: the words go and so does the keyboard (an Android keyboard closed by Back keeps the box focused).
              setFind("");
              findBox.current?.blur();
              Keyboard.dismiss();
              setFocus(false);
            }}
          >
            <Icon name="close" size={18} color={C.ink3} />
          </Pressable>
        )}
      </View>
      {searching ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
          {CHATS_CHIPS.map(([k, label]) => (
            <Pressable key={k} testID={`us-chip-${k}`} accessibilityRole="tab" accessibilityState={{ selected: show === k }} onPress={() => (tick(), setShow(k))} style={[s.chip, show === k && s.chipOn]}>
              <Txt w="heavy" size={13.5} color={show === k ? "#ffffff" : C.ink2}>
                {label}
              </Txt>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <>
          {guide && (
            <Animated.View entering={FadeIn.duration(220)} style={s.guide} testID="us-guide">
              <Owl size={84} mood={GUIDE[step].mood} />
              <Txt w="heavy" size={19} style={{ textAlign: "center" }}>
                {GUIDE[step].h}
              </Txt>
              <Txt size={15} color={C.ink2} style={{ textAlign: "center", lineHeight: 23 }}>
                {GUIDE[step].p}
              </Txt>
              <Press
                label={step < GUIDE.length - 1 ? "அடுத்து" : "தொடங்கு!"}
                tone={step < GUIDE.length - 1 ? "violet" : "gold"}
                onPress={() => {
                  if (step < GUIDE.length - 1) return setStep(step + 1);
                  keep(kid.id, "usGuide2", true);
                  setGuide(false);
                  setStep(0);
                  sound("level");
                }}
                style={{ alignSelf: "stretch", marginTop: 4 }}
                testID="us-guide-next"
              />
            </Animated.View>
          )}
          <View style={s.lblRow}>
            <Txt w="heavy" size={12} color={C.ink2} style={{ letterSpacing: 1.2, flex: 1 }}>
              ARISTORA
            </Txt>
            <Pressable testID="us-help" accessibilityRole="button" accessibilityLabel="How Us works" hitSlop={8} onPress={() => (tick(), setStep(0), setGuide(true))} style={s.q}>
              <Txt w="heavy" size={13} color={C.ink2}>
                ?
              </Txt>
            </Pressable>
          </View>
          <View style={s.box}>
            <RoomLine id="notices" glyph="📣" name="Notices" text={lineText(split.notices[0]) || "ஆசிரியர்களின் அறிவிப்புகள்"} at={split.notices[0]?.at} n={news.notices} onPress={() => openRoom("notices")} />
            <RoomLine id="wins" glyph="🎉" name="Wins" text={lineText(split.wins[0]) || "வெற்றிகளை Aristoo இங்கே சொல்லும்"} at={split.wins[0]?.at} dot={news.wins} onPress={() => openRoom("wins")} />
            {grade !== null && <RoomLine id="grade" glyph="💬" name={`Grade ${grade}`} text={gradeText} at={gradeAt || undefined} dot={news.grade} onPress={() => openRoom("grade")} />}
            <RoomLine id="help" glyph="🙋" name="Help" text={helpText} at={helpAt || undefined} turn={news.turn} dot={news.help} onPress={() => openRoom("help")} last={!units.length} />
            {units.slice(0, 2).map((u, i) => (
              <UnitBranch key={u.unitId} u={u} last={i === Math.min(units.length, 2) - 1 && units.length <= 2} onPress={() => (openRoom("help"), setUnit(u))} />
            ))}
            {units.length > 2 && (
              <Pressable accessibilityRole="button" onPress={() => openRoom("help")} style={s.allUnits} testID="us-all-units">
                <Txt w="bold" size={13} color={C.brand2}>
                  எல்லா அலகுகளும் ({units.length}) ›
                </Txt>
              </Pressable>
            )}
          </View>
          <View style={s.lblRow}>
            <Txt w="heavy" size={12} color={C.ink2} style={{ letterSpacing: 1.2, flex: 1 }}>
              CHATS
            </Txt>
            <Pressable
              testID="us-new"
              accessibilityRole="button"
              accessibilityLabel="New chat"
              onPress={() => {
                tick();
                loadPeople();
                setOpen({ k: "people" });
              }}
              style={s.plus}
            >
              <Icon name="plus" size={20} color="#ffffff" width={2.6} />
            </Pressable>
          </View>
        </>
      )}
    </View>
  );

  const foot = (
    <View>
      {rooms && !data.length && (
        <Txt size={14.5} color={C.ink2} style={s.none}>
          {searching ? (find.trim() ? "யாரும் இல்லை." : "") : "இன்னும் chat இல்லை. ＋ ஐத் தொட்டு ஒருவருக்கு எழுது 👋"}
        </Txt>
      )}
      {!feed && !rooms && (
        <View style={s.wait}>
          {err ? (
            <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center" }}>
              {err}
            </Txt>
          ) : (
            <Owl size={80} />
          )}
        </View>
      )}
      <Txt size={12.5} color={C.ink2} style={s.safe}>
        {SAFE}
      </Txt>
      <View style={s.end} testID="us-end">
        <Press label="▶ Continue" tone="gold" onPress={onPlay} style={{ minWidth: 210 }} testID="us-continue" />
      </View>
    </View>
  );

  const gradeId = gradeGroup?.id ?? (grade !== null ? `g:${grade}` : null);
  const cardOf = (m: UsItem) => <Card m={m} fresh={false} done={clapped.includes(m.id)} onClap={() => clap(m)} onPlay={onPlay} onMate={mate} onOpen={() => openLine(m.id)} />;
  const slide = { entering: SlideInRight.duration(220), exiting: SlideOutRight.duration(180), style: StyleSheet.absoluteFill };

  return (
    <View style={s.page} testID="us-page">
      <FlatList
        ref={list}
        data={data}
        keyExtractor={(r) => (r.k === "a" ? "aristoo" : chatsKey(r))}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item: r, index: i }) => (
          <View style={[s.cell, i === 0 && s.first, i === data.length - 1 && s.last]}>
            {r.k === "a" ? (
              me?.owl ? <AristooRow owl={me.owl} onOpen={onOwl} /> : null
            ) : r.k === "c" ? (
              <ChatRow r={r.c} onOpen={() => (tick(), setOpen({ k: "room", id: r.c.id }))} />
            ) : (
              <ThreadRow l={r.l} onOpen={() => openThread(r.l.id)} />
            )}
          </View>
        )}
        ListHeaderComponent={head}
        ListFooterComponent={foot}
        refreshControl={<RefreshControl refreshing={busy && !!feed} onRefresh={() => load(true)} colors={[C.brand]} progressViewOffset={insets.top} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: (bar ? barRoom(insets.bottom) : insets.bottom) + 24 }}
        initialNumToRender={8}
        windowSize={9}
      />

      {open?.k === "notices" && (
        <Animated.View {...slide}>
          <Stream
            id="notices"
            title="Notices"
            sub="ஆசிரியர்கள் எழுதுவார்கள் · உன் grade க்கு"
            glyph="📣"
            lines={split.notices}
            clapped={clapped}
            since={since}
            foot={
              <Txt size={13} color={C.ink2} style={[s.ro, { paddingBottom: insets.bottom + 14 }]}>
                📣 ஆசிரியர்கள் மட்டும் இங்கே எழுதுவார்கள் · 👏 அல்லது ஒன்றைத் திறந்து பேசு
              </Txt>
            }
            empty="இப்போது அறிவிப்புகள் இல்லை."
            onClap={clap}
            onOpen={openLine}
            onMate={mate}
            onPlay={onPlay}
            onBack={close}
          />
        </Animated.View>
      )}
      {open?.k === "wins" && (
        <Animated.View {...slide}>
          <Stream
            id="wins"
            title="Wins"
            sub="ARISTORA முழுவதும் · Aristoo அறிவிக்கும்"
            glyph="🎉"
            lines={split.wins}
            clapped={clapped}
            since={since}
            foot={api ? <TypeBar api={api} mode="learn" grade={grade} bottom={insets.bottom} onSent={() => load(true)} /> : null}
            empty="இன்னும் வெற்றிகள் இல்லை. ஒரு Stage முடி: Aristoo உன்னைப் பற்றிச் சொல்லும்!"
            onClap={clap}
            onOpen={openLine}
            onMate={mate}
            onPlay={onPlay}
            onBack={close}
          />
        </Animated.View>
      )}
      {open?.k === "grade" && api && gradeId && (
        <Animated.View {...slide}>
          <Room
            api={api}
            kidId={kid.id}
            id={gradeId}
            title={`Grade ${grade}`}
            onBack={close}
            onMate={mate}
            cards={split.grade.map((m) => ({ id: m.id, at: m.at, node: cardOf(m) }))}
            above={
              // The skeleton's strip (8 Dec 2026): no Level today → ▶ his Level, ✕ hides it until tomorrow.
              me && !me.streak.today && nudgeOff !== todayNo() ? (
                <View style={s.nudge} testID="grade-nudge">
                  <Txt w="bold" size={13} style={{ flex: 1 }} numberOfLines={1}>
                    🦉 இன்று Level இல்லை
                  </Txt>
                  <Pressable testID="grade-nudge-play" accessibilityRole="button" onPress={() => (tick(), onPlay())} style={s.nudgeGo}>
                    <Txt w="heavy" size={13}>
                      ▶ Level
                    </Txt>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Hide until tomorrow" hitSlop={10} onPress={() => (tick(), hideNudge())}>
                    <Icon name="close" size={14} color={C.ink3} />
                  </Pressable>
                </View>
              ) : undefined
            }
            lead={
              <Pressable testID="us-plus" accessibilityRole="button" accessibilityLabel="A doubt, what you learned, a wrong question" onPress={() => (tick(), setTray(true))} style={s.lead}>
                <Icon name="plus" size={22} color="#ffffff" width={2.6} />
              </Pressable>
            }
          />
        </Animated.View>
      )}
      {open?.k === "help" && (
        <Animated.View {...slide}>
          {api && (
            <HelpRoom
              api={api}
              grade={grade}
              cards={help}
              lines={lines}
              doubts={split.help}
              juniors={split.junior}
              onUnit={(u) => (tick(), setUnit(u))}
              onThread={openThread}
              onLevel={onStage}
              onLine={openLine}
              onSent={() => load(true)}
              onBack={close}
              worlds={me?.worlds ?? []}
            />
          )}
          {unit && api && (
            <Animated.View {...slide}>
              <UnitRoom api={api} grade={grade} u={unit} cards={help} lines={lines} onSent={() => load(true)} onBack={() => setUnit(null)} onThread={openThread} onLevel={onStage} worlds={me?.worlds ?? []} />
            </Animated.View>
          )}
        </Animated.View>
      )}
      {open?.k === "room" && api && (
        <Animated.View key={open.id} {...slide}>
          <Room api={api} kidId={kid.id} id={open.id} onBack={close} onMate={mate} />
        </Animated.View>
      )}
      {open?.k === "people" && api && (
        <Animated.View {...slide} style={[StyleSheet.absoluteFill, s.page]}>
          <Head title="புதிய chat" sub={people ? `${people.tch.length + people.st.length} பேர் · யாருக்கு எழுதுவாய்?` : undefined} onBack={close} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 30 }} testID="us-people">
            <Members api={api} people={people} onRoom={(id) => (tick(), setOpen({ k: "room", id }))} onMate={mate} />
            {!people && (
              <View style={s.wait}>
                <Owl size={72} />
              </View>
            )}
          </ScrollView>
        </Animated.View>
      )}

      {over && api && (
        <Animated.View key={`${over.k}${over.id}`} {...slide}>
          {over.k === "line" ? (
            <LineRoom api={api} kidId={kid.id} id={over.id} clapped={clapped.includes(over.id)} onClap={() => { const m = all.find((x) => x.id === over.id); if (m) clap(m); }} onMate={mate} onPlay={onPlay} onBack={closeOver} />
          ) : (
            <Room api={api} kidId={kid.id} id={over.id} onBack={closeOver} onMate={mate} />
          )}
        </Animated.View>
      )}
      {tray && (
        <Sheet title="என்ன அனுப்புவாய்?" onClose={() => setTray(false)}>
          <TrayRow glyph="🙋" t="சந்தேகம் (Doubt)" sub="உன் பெயர் வகுப்புக்குத் தெரியாது · Help இல் வரும் · ஒரு நாளுக்கு 3" testID="tray-ask" onPress={() => (setTray(false), setWrite("ask"))} />
          <TrayRow glyph="💡" t="இன்று கற்றது" sub="ஆசிரியர் ✓ பின் Wins இல் எல்லோருக்கும் · +5 XP" testID="tray-learn" onPress={() => (setTray(false), setWrite("learn"))} />
          <TrayRow
            glyph="🎧"
            t="தவறிய கேள்விக்கு உதவி"
            sub="Help: உன் Level இல் தவறிய கேள்வி, ஆசிரியர் விளக்குவார்"
            testID="tray-help"
            onPress={() => {
              setTray(false);
              setSince(Math.max(roomSeen.help ?? 0, roomFrom));
              seeRoom("help");
              setOpen({ k: "help" });
            }}
          />
        </Sheet>
      )}
      {write === "ask" && api && <DoubtSheet api={api} grade={grade} onClose={() => setWrite(null)} onDone={() => load(true)} />}
      {write === "learn" && api && <LearnSheet api={api} onClose={() => setWrite(null)} onDone={() => load(true)} />}
      {viewer && viewer.length > 0 && (
        <StatusViewer
          list={viewer}
          clapped={clapped}
          onSeen={seePiece}
          onClap={clap}
          onMate={(sid) => {
            setViewer(null);
            mate(sid);
          }}
          onWins={() => {
            setViewer(null);
            openRoom("wins");
          }}
          onPlay={() => {
            setViewer(null);
            onPlay();
          }}
          onClose={() => setViewer(null)}
        />
      )}
    </View>
  );
}));

/** A room on the list: its sign (a rounded square: a place), its name, its newest line, when, what is new. */
function RoomLine(p: { id: RoomId; glyph: string; name: string; text: string; at?: number; n?: number; dot?: boolean; turn?: number; last?: boolean; onPress: () => void }) {
  const fresh = !!p.n || !!p.turn || !!p.dot;
  return (
    <Pressable testID={`us-room-${p.id}`} accessibilityRole="button" accessibilityLabel={p.name} onPress={p.onPress} style={[s.room, !p.last && s.sep]}>
      <View style={s.sign}>
        <Txt size={20}>{p.glyph}</Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="heavy" size={15.5} numberOfLines={1}>
          {p.name}
        </Txt>
        <Txt size={13} color={fresh ? C.ink : C.ink2} w={fresh ? "semi" : "body"} numberOfLines={1}>
          {p.text}
        </Txt>
      </View>
      <View style={{ alignItems: "flex-end", gap: 5, minWidth: 30 }}>
        {p.at ? (
          <Txt size={11.5} color={C.ink3}>
            {agoShort(p.at)}
          </Txt>
        ) : null}
        {p.turn ? (
          <View style={[s.n, { backgroundColor: C.gold }]} testID={`us-room-${p.id}-turn`}>
            <Txt w="heavy" size={11} color={C.goldInk}>
              ➜ {p.turn}
            </Txt>
          </View>
        ) : p.n ? (
          <View style={s.n} testID={`us-room-${p.id}-n`}>
            <Txt w="heavy" size={11} color="#ffffff">
              {p.n > 99 ? "99+" : p.n}
            </Txt>
          </View>
        ) : p.dot ? (
          <View style={s.dot} testID={`us-room-${p.id}-dot`} />
        ) : null}
      </View>
    </Pressable>
  );
}

/** A busy unit of Help under its room, on an L-line (his screenshot of Discord's thread under its channel). */
function UnitBranch({ u, last, onPress }: { u: UnitSum; last: boolean; onPress: () => void }) {
  const tag = u.turn ? "➜ உன் முறை" : u.wait ? `⏳ ${u.wait}` : u.open ? `💬 ${u.open}` : `✓ ${u.solved}`;
  return (
    <Pressable testID={`us-unit-${u.unitId}`} accessibilityRole="button" accessibilityLabel={`Unit ${u.no} ${u.unit}`} onPress={() => (tick(), onPress())} style={[s.branch, !last && s.sep]}>
      <View style={s.el} />
      <Txt w="bold" size={13.5} numberOfLines={1} style={{ flex: 1 }}>
        U{u.no} · {u.unit}
      </Txt>
      <View style={{ flexDirection: "row" }}>
        {u.faces.slice(0, 3).map((k, i) => (
          <View key={k} style={[s.faceRing, i > 0 && { marginLeft: -7 }]}>
            <Face name="" pic={k} size={20} />
          </View>
        ))}
      </View>
      <View style={[s.tag, u.turn ? { backgroundColor: C.gold, borderColor: C.gold } : null]}>
        <Txt w="heavy" size={11} color={u.turn ? C.goldInk : C.ink2}>
          {tag}
        </Txt>
      </View>
    </Pressable>
  );
}

function TrayRow({ glyph, t, sub, testID, onPress }: { glyph: string; t: string; sub: string; testID: string; onPress: () => void }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={t} onPress={() => (tick(), onPress())} style={s.tray}>
      <View style={s.trayIc}>
        <Txt size={24}>{glyph}</Txt>
      </View>
      <View style={{ flex: 1 }}>
        <Txt w="heavy" size={16}>
          {t}
        </Txt>
        <Txt size={13} color={C.ink2}>
          {sub}
        </Txt>
      </View>
    </Pressable>
  );
}

// Us's measures (the family app's), a soft shadow where it has --shadow.
const SHADOW = { elevation: 2, shadowColor: "#281e6e" } as const;
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  find: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, paddingHorizontal: 14, height: 46, borderRadius: 23, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.lav, ...SHADOW },
  findIn: { flex: 1, fontFamily: FONT, fontWeight: W.body, fontSize: 15, color: C.ink, paddingVertical: 0 },
  chips: { gap: 6, paddingTop: 10, paddingBottom: 10 },
  chip: { height: 34, paddingHorizontal: 13, borderRadius: 17, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.line2, justifyContent: "center" },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  guide: { marginTop: 12, alignItems: "center", gap: 8, padding: 18, borderRadius: 22, backgroundColor: "#ffffff", ...SHADOW },
  lblRow: { flexDirection: "row", alignItems: "center", marginTop: 16, marginBottom: 6, paddingHorizontal: 4, minHeight: 30 },
  q: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", ...SHADOW },
  plus: { width: 32, height: 32, borderRadius: 11, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  ro: { textAlign: "center", backgroundColor: "#ffffff", paddingTop: 12, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: C.line, lineHeight: 19 },
  box: { backgroundColor: "#ffffff", borderRadius: 20, overflow: "hidden" },
  room: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, height: 62 },
  sep: { borderBottomWidth: 1, borderBottomColor: C.line },
  sign: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  n: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.brand },
  // The L under Help's sign (its middle, 33 from the edge) bends into the row; the words start after the bend.
  branch: { flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingLeft: 54, paddingRight: 12 },
  el: { position: "absolute", left: 32, top: -10, width: 14, height: 32, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: C.line2, borderBottomLeftRadius: 10 },
  faceRing: { borderRadius: 12, borderWidth: 2, borderColor: "#ffffff" },
  tag: { height: 22, paddingHorizontal: 8, borderRadius: 11, borderWidth: 1.5, borderColor: C.line2, justifyContent: "center" },
  allUnits: { height: 36, justifyContent: "center", paddingLeft: 54 },
  cell: { backgroundColor: "#ffffff", overflow: "hidden" },
  first: { borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  last: { borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  none: { textAlign: "center", paddingVertical: 18, paddingHorizontal: 16 },
  wait: { alignItems: "center", justifyContent: "center", paddingVertical: 36, paddingHorizontal: 24 },
  safe: { marginTop: 14, marginHorizontal: 4, textAlign: "center", lineHeight: 19 },
  end: { alignItems: "center", marginTop: 18 },
  lead: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  nudge: { flexDirection: "row", alignItems: "center", gap: 8, height: 42, marginHorizontal: 10, marginBottom: 6, paddingLeft: 12, paddingRight: 10, borderRadius: 14, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line },
  nudgeGo: { height: 30, paddingHorizontal: 12, borderRadius: 11, borderWidth: 2, borderColor: C.ink, backgroundColor: "#ffffff", justifyContent: "center" },
  tray: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  trayIc: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
});
