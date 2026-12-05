// Chats, the 4th tab, native (6 Dec 2026). His words, with a WhatsApp screenshot and the old Thread page's people: "the
// last thread page become the chat page that's looks like a whatsapp, in this page you can see the plus icon, when we
// press this we can search any members ... so 4 tabs ... please make everything native in the us page and chat page".
// In ARISTORA's own look (the Us page's top row and chips, white rows on the page's lavender), the WhatsApp way: a
// search, the chips All · Unread · 🙋 Help · Groups, every chat of his on one list, newest first (his groups but the
// Everyone group, his private chats, his questions' threads), each with its last message, when and how much is new; the
// + opens Members (the old Thread page's people) to start a chat.
// A group or a private chat opens here, natively (Room.tsx: photos, reactions, @tags, report, block, Earlier); a
// question's thread is still the family app's page (its printed question, voice notes, the teacher's tools), opened over
// this page as Us opens it, and a classmate's profile too. Back: the chat, Members, then Learn (Main.tsx).

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { SlideInRight, SlideOutRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ChatPeople } from "../../../convex/chat";
import type { FamilyMe } from "../../../convex/family";
import type { HelpLine } from "../../../convex/help";
import { tokenOf, type Account } from "../lib/accounts";
import { problemWords } from "../lib/net";
import { keep } from "../lib/store";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { BAR_SPACE } from "../ui/TabBar";
import { C, FONT, W } from "../ui/theme";
import { toast } from "../ui/Toast";
import { TopRow, type TopKey } from "../ui/TopRow";
import { Owl } from "../ui/Owl";
import { usApi, type Rooms, type UsApi } from "./api";
import { ChatRow, Members, SAFE } from "./Chats";
import { agoShort, CHATS_CHIPS, CHATS_NONE, chatsKey, chatsNew, chatsRows, STAGE_TA, threadName, threadWords, waitsOnHim, type ChatsRow, type ChatsShow } from "./logic";
import { Head, tick } from "./parts";
import { picSource, usePics } from "./pics";
import { Room } from "./Room";

/** The list is read again at most this often when he comes to it (a pull reads it at once). */
const LIST_MS = 20_000;
/** Members are read again at most this often. */
const PEOPLE_MS = 5 * 60_000;

export type ChatsHandle = {
  /** Android's Back: a chat or Members open closes (true), else nothing here. */
  back(): boolean;
  /** Chats tapped again: a chat or Members closes, else the top of the list. */
  top(): void;
  /** A screen of the page he opened from here closed (a thread, a profile): the list again. */
  cameBack(): void;
};

type Props = {
  kid: Account;
  me: FamilyMe | null;
  /** On the screen (the first read, and again when he comes back). */
  visible: boolean;
  /** The bottom bar is under the page. */
  bar: boolean;
  /** A question's thread, a classmate's profile: the family app's own screens. */
  onWeb: (k: "chat" | "mate", id: string) => void;
  /** The top row (ui/TopRow.tsx): Me, the Shop, the bell, feedback; the flame's sheet; the race. */
  onTop: (k: TopKey) => void;
  /** A chat or Members is open over the list (the bar hides). */
  onDeep: (deep: boolean) => void;
  /** A chat closed: what he read changes the counts. */
  onRead: () => void;
};

type Open = { k: "room"; id: string } | { k: "people" } | null;

export const ChatsPage = forwardRef<ChatsHandle, Props>(function ChatsPage({ kid, me, visible, bar, onWeb, onTop, onDeep, onRead }, ref) {
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<ChatsRow>>(null);
  const [api, setApi] = useState<UsApi | null>(null);
  const [rooms, setRooms] = useState<Rooms | null>(() => keep<Rooms>(kid.id, "chatRooms"));
  // His questions' threads: the same keep as Us's Help → my questions.
  const [lines, setLines] = useState<HelpLine[]>(() => keep<HelpLine[]>(kid.id, "usLines") ?? []);
  const [people, setPeople] = useState<ChatPeople | null>(() => keep<ChatPeople>(kid.id, "chatPeople"));
  const [show, setShow] = useState<ChatsShow>("all");
  const [find, setFind] = useState("");
  const [open, setOpenNow] = useState<Open>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const openRef = useRef<Open>(null);
  const setOpen = (o: Open) => {
    openRef.current = o;
    setOpenNow(o);
    onDeep(!!o);
  };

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

  const reading = useRef(false);
  const load = useCallback(
    (force: boolean, gap = LIST_MS) => {
      if (!api || reading.current) return;
      if (!force && Date.now() - (keep<number>(kid.id, "chatsAt") ?? 0) < gap) return;
      reading.current = true;
      setBusy(true);
      // Each its own: one that fails leaves the other.
      void Promise.all([
        api.rooms().catch((e: unknown) => {
          setErr(problemWords(e));
          if (force) toast(problemWords(e));
          return null;
        }),
        api.threads().catch(() => null),
      ]).then(([rm, ln]) => {
        reading.current = false;
        setBusy(false);
        if (rm) {
          keep(kid.id, "chatRooms", rm);
          keep(kid.id, "chatsAt", Date.now());
          setRooms(rm);
          setErr(null);
        }
        if (ln) {
          keep(kid.id, "usLines", ln);
          setLines(ln);
        }
      });
    },
    [api, kid.id],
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

  const close = () => {
    const was = openRef.current;
    setOpen(null);
    if (was?.k === "room") {
      load(true);
      onRead();
    }
  };
  useImperativeHandle(ref, () => ({
    back() {
      if (!openRef.current) return false;
      close();
      return true;
    },
    top() {
      if (openRef.current) close();
      else list.current?.scrollToOffset({ offset: 0, animated: true });
    },
    cameBack() {
      load(false, 5_000);
    },
  }));

  const rows = chatsRows(rooms, lines, show, find);
  usePics(api ? [me?.photo?.key, ...rows.slice(0, 40).map((r) => (r.k === "c" ? r.c.pic : undefined))] : []);
  const name = me?.name ?? kid.name;
  const plus = insets.bottom + (bar ? BAR_SPACE : 16) + 6;

  const head = (
    <View>
      <View style={{ paddingTop: insets.top + 10 }}>
        <TopRow me={me} name={name} ids="chats" onPress={onTop} />
        <Txt w="heavy" size={13} color={C.brand2} style={{ letterSpacing: 1.3, marginTop: 14 }}>
          ARISTORA • உரையாடல்
        </Txt>
        <Txt w="heavy" size={38} style={{ lineHeight: 48 }}>
          Chats
        </Txt>
      </View>
      <View style={s.find}>
        <Icon name="zoom" size={19} color={C.ink3} />
        <TextInput
          testID="chats-find"
          value={find}
          onChangeText={setFind}
          placeholder="பெயர், கேள்வியைத் தேடு"
          placeholderTextColor={C.ink3}
          style={s.findIn}
          allowFontScaling={false}
          accessibilityLabel="Search chats"
        />
        {!!find && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear the search" hitSlop={8} onPress={() => setFind("")}>
            <Icon name="close" size={18} color={C.ink3} />
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} accessibilityRole="tablist" keyboardShouldPersistTaps="handled">
        {CHATS_CHIPS.map(([k, label]) => (
          <Pressable
            key={k}
            testID={`chats-chip-${k}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: show === k }}
            onPress={() => {
              if (k === show) return;
              tick();
              setShow(k);
            }}
            style={[s.chip, show === k && s.chipOn]}
          >
            <Txt w="heavy" size={13.5} color={show === k ? "#ffffff" : C.ink2}>
              {label}
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  const foot = (
    <View>
      {rooms && !rows.length && (
        <Txt size={15} color={C.ink2} style={s.none}>
          {find.trim() ? "யாரும் இல்லை." : CHATS_NONE[show]}
        </Txt>
      )}
      {!rooms && (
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
      <Txt size={12.5} color={C.ink2} style={s.safe}>
        {SAFE}
      </Txt>
    </View>
  );

  const openRoom = (id: string) => {
    tick();
    setOpen({ k: "room", id });
  };
  return (
    <View style={s.page} testID="chats-page">
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={chatsKey}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item: r, index: i }) => (
          <View style={[s.cell, i === 0 && s.first, i === rows.length - 1 && s.last]}>
            {r.k === "c" ? <ChatRow r={r.c} onOpen={() => setOpen({ k: "room", id: r.c.id })} /> : <ThreadRow l={r.l} onOpen={() => onWeb("chat", r.l.id)} />}
          </View>
        )}
        ListHeaderComponent={head}
        ListFooterComponent={foot}
        refreshControl={<RefreshControl refreshing={busy && !!rooms} onRefresh={() => load(true)} colors={[C.brand]} progressViewOffset={insets.top} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: plus + 80 }}
        initialNumToRender={10}
        windowSize={9}
      />
      <Pressable
        testID="chats-new"
        accessibilityRole="button"
        accessibilityLabel="New chat"
        onPress={() => {
          tick();
          loadPeople();
          setOpen({ k: "people" });
        }}
        style={({ pressed }) => [s.plus, { bottom: plus }, pressed && { transform: [{ scale: 0.94 }] }]}
      >
        <Icon name="plus" size={28} color="#ffffff" width={2.6} />
      </Pressable>
      {open?.k === "people" && api && (
        <Animated.View entering={SlideInRight.duration(220)} exiting={SlideOutRight.duration(180)} style={[StyleSheet.absoluteFill, s.page]}>
          <Head title="புதிய chat" sub={people ? `${people.tch.length + people.st.length} பேர் · யாருக்கு எழுதுவாய்?` : undefined} onBack={close} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 30 }} testID="chats-people">
            <Members api={api} people={people} onRoom={openRoom} onMate={(sid) => onWeb("mate", sid)} />
            {!people && (
              <View style={s.wait}>
                <Owl size={72} />
              </View>
            )}
          </ScrollView>
        </Animated.View>
      )}
      {open?.k === "room" && api && (
        <Animated.View key={open.id} entering={SlideInRight.duration(220)} exiting={SlideOutRight.duration(180)} style={StyleSheet.absoluteFill}>
          <Room api={api} kidId={kid.id} id={open.id} onBack={close} onMate={(sid) => onWeb("mate", sid)} />
        </Animated.View>
      )}
    </View>
  );
});

/** One of his questions' threads on the list: 🙋 in its stage's colour, Q · the unit, its last word or where it stands. */
function ThreadRow({ l, onOpen }: { l: HelpLine; onOpen: () => void }) {
  const st = STAGE_TA[l.sg];
  const tone = { wrong: C.wrong, gold: C.gold, right: C.right, ink3: C.line2 }[st.c];
  const fresh = !!l.fresh || waitsOnHim(l);
  return (
    <Pressable testID={`chats-thread-${l.id}`} accessibilityRole="button" accessibilityLabel={`Question ${l.q}`} onPress={() => (tick(), onOpen())} style={[s.row, fresh && s.rowNew]}>
      <View style={[s.qFace, { borderColor: tone }]}>
        <Txt size={21} style={{ lineHeight: 26 }}>
          🙋
        </Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="heavy" size={15.5} numberOfLines={1}>
          {threadName(l)}
        </Txt>
        <Txt size={13} color={fresh ? C.ink : C.ink2} w={fresh ? "semi" : "body"} numberOfLines={1}>
          {l.lt ? `${l.ln ?? ""}: ${l.lt}` : `Stage ${l.no} · Level ${l.n} · ${threadWords(l)}`}
        </Txt>
      </View>
      <View style={{ alignItems: "flex-end", gap: 5 }}>
        <Txt size={11.5} color={C.ink3}>
          {agoShort(l.la)}
        </Txt>
        {fresh ? <View style={[s.dot, { backgroundColor: waitsOnHim(l) ? C.gold : C.wrong }]} accessibilityLabel="New" /> : <View style={[s.stage, { backgroundColor: tone }]} />}
      </View>
    </Pressable>
  );
}

// Us's measures (UsPage.tsx), a soft shadow where the family app has --shadow.
const SHADOW = { elevation: 2, shadowColor: "#281e6e" } as const;
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  find: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingHorizontal: 14, height: 48, borderRadius: 24, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.lav, ...SHADOW },
  findIn: { flex: 1, fontFamily: FONT, fontWeight: W.body, fontSize: 15.5, color: C.ink, paddingVertical: 0 },
  chips: { gap: 6, paddingTop: 10, paddingBottom: 12 },
  chip: { height: 34, paddingHorizontal: 13, borderRadius: 17, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.line2, justifyContent: "center" },
  // His choice (5 Dec 2026): the chosen chip black.
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  // The rows: one white card down the page (each row its own cell, the first and last rounded).
  cell: { backgroundColor: "#ffffff", overflow: "hidden" },
  first: { borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  last: { borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  rowNew: { backgroundColor: C.brandSoft },
  qFace: { width: 44, height: 44, borderRadius: 14, borderWidth: 2.5, backgroundColor: C.lav, alignItems: "center", justifyContent: "center" },
  dot: { width: 12, height: 12, borderRadius: 6 },
  stage: { width: 8, height: 8, borderRadius: 4 },
  none: { textAlign: "center", paddingVertical: 22, paddingHorizontal: 16 },
  wait: { alignItems: "center", justifyContent: "center", paddingVertical: 40, paddingHorizontal: 24 },
  safe: { marginTop: 14, marginHorizontal: 4, textAlign: "center", lineHeight: 19 },
  plus: { position: "absolute", right: 18, width: 60, height: 60, borderRadius: 22, backgroundColor: C.brand, alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: "#281e6e", shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
});
