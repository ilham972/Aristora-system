// A group or a private chat, open (the family app's chat.tsx RoomScreen, native; 4 Dec 2026, the Us hub). It shows at
// once as he left it (kept for this child), then reads again every 4 s while it is on the screen (only what is new:
// `since`; the page again when an older message changed: `rv`). His words show the moment he sends them. Messages by day,
// his on the right. A tap on a message: 😊 ↩ ⚑; a hold: the reactions. ↑ Earlier for older messages (60 at a time).
// A private chat with a student: ⛔ blocks him (two taps), 🔓 opens again; the chat says ARISTORA can read it.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, FlatList, Image, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ChatHead, ChatPeople, ChatRoom } from "../../../convex/chat";
import { problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { UsApi } from "./api";
import { Bubble, RX, RxBar, Words, type Msg } from "./Bubble";
import { continues, dayNo, dayWords, isAi, reacted } from "./logic";
import { Empty, Face, Head, Round, Sheet, Sign, tick } from "./parts";
import { usePics } from "./pics";
import { sendPicked } from "./photos";
import { WriteBar, type Taggable } from "./WriteBar";
import { HelpTop } from "./HelpTop";
import { mmss, useRecorder } from "./Voice";

/** An open chat reads again this often (only what is new). */
const ROOM_MS = 4000;
/** No chat yet after this long: a line under the owl says the connection is slow (it keeps trying). */
const SLOW_MS = 5000;
/** A message's letters (convex/lib/chat.ts CHAT_MAX). */
const CHAT_MAX = 500;

type Kept = { head: ChatHead; msgs: Msg[]; more: boolean };
/** A card among the messages (8 Dec 2026: his grade's room shows its doubts, 💡 and ❓ there, by their time). */
/** A student's voice note in a question's thread: a minute (convex/lib/help.ts VOICE_STUDENT_S). */
const VOICE_S = 60;
export type RoomCard = { id: string; at: number; node: ReactNode };
type Row = { k: "day"; id: string; at: number } | { k: "m"; id: string; m: Msg; prev?: Msg } | { k: "c"; id: string; c: RoomCard };

/** A chat's picture: a group's emoji (a grade's own group: its number; Everyone: the owl), or the other person's face. */
export function RoomFace({ r, size = 40 }: { r: { k: "g" | "d" | "h"; emo?: string; gg?: number; name: string; pic?: string; tch?: boolean }; size?: number }) {
  if (r.k === "g") {
    const everyone = r.gg === 0 && (!r.emo || r.emo === "🦉");
    return (
      <View style={[s.gface, { width: size, height: size, borderRadius: size * 0.32 }, everyone && { backgroundColor: C.brand }]}>
        {everyone ? (
          <OwlMark size={size * 0.78} />
        ) : r.emo ? (
          <Txt size={size * 0.5}>{r.emo}</Txt>
        ) : (
          <Txt w="heavy" size={size * 0.46} color={C.brand}>
            {r.gg ?? "👥"}
          </Txt>
        )}
      </View>
    );
  }
  return <Face name={r.name} pic={r.pic} size={size} tch={r.tch} />;
}

/** ARISTORA's own owl (the splash's white owl), small: Everyone's face and ARISTORA's place on the rail. */
const OWL = require("../../assets/splash-owl.png") as number;
export function OwlMark({ size }: { size: number }) {
  return <Image source={OWL} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />;
}

export function Room({
  api,
  kidId,
  id,
  onBack,
  onMate,
  cards,
  lead,
  title,
  above,
}: {
  api: UsApi;
  kidId: string;
  id: string;
  onBack: () => void;
  onMate: (sid: string) => void;
  /** Cards among the messages, by time (his grade's room). */
  cards?: RoomCard[];
  /** First in the write bar (his grade's room: its +). */
  lead?: ReactNode;
  /** The room's own name over the chat's (his grade's room: "Grade 8"). */
  title?: string;
  /** A strip over the bar (his grade's room: no Level today, ▶ his Level; the skeleton's own). */
  above?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [was] = useState(() => keep<Kept>(kidId, `room.${id}`));
  const [head, setHead] = useState<ChatHead | null>(was?.head ?? null);
  const [msgs, setMsgs] = useState<Msg[]>(was?.msgs ?? []);
  const [more, setMore] = useState(was?.more ?? false);
  const [err, setErr] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [re, setRe] = useState<{ id: string; n: string; t?: string } | null>(null);
  const [tapped, setTapped] = useState<string | null>(null);
  const [bar, setBar] = useState<Msg | null>(null);
  const [told, setTold] = useState<string[]>([]);
  const [blk, setBlk] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const [full, setFull] = useState<Msg | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [members, setMembers] = useState<Taggable[] | null>(null);
  const list = useRef<FlatList<Row>>(null);
  const ref = useRef({ head: null as ChatHead | null, msgs: [] as Msg[], read: 0, busy: false, alive: true });
  ref.current.head = head;
  ref.current.msgs = msgs;

  useEffect(() => {
    if (head) keep(kidId, `room.${id}`, { head, msgs: msgs.filter((m) => !m.wait).slice(-60), more });
  }, [head, msgs, more, kidId, id]);

  const markRead = (l: Msg[]) => {
    const last = l[l.length - 1];
    const h = ref.current.head;
    if (!last || last.at <= ref.current.read || h?.look) return;
    ref.current.read = last.at;
    if (!last.mine) void api.read(id).catch(() => {});
  };

  const load = useCallback(
    async (first = false) => {
      const r = ref.current;
      if (r.busy) return;
      r.busy = true;
      try {
        const last = r.msgs.filter((m) => !m.wait).pop();
        const x: ChatRoom = await api.room(id, last && r.head && !first ? { since: last.at, rv: r.head.rv } : {});
        if (!r.alive) return;
        setHead({ ...x.head, ...(x.head.members === undefined && r.head?.members ? { members: r.head.members } : {}) });
        setErr(null);
        // His waiting words stay, unless the server gives them back in this very read.
        const waits = (l: Msg[], got: Msg[]) => l.filter((m) => m.wait && !got.some((g) => g.mine && g.t === m.t && !l.some((y) => y.id === g.id)));
        if (x.full) {
          setMsgs((l) => [...x.msgs.map((g) => ({ ...g, ...(l.find((y) => y.id === g.id)?.k ? { k: l.find((y) => y.id === g.id)!.k } : {}) })), ...waits(l, x.msgs)]);
          setMore(x.more);
          markRead(x.msgs);
        } else if (x.msgs.length) {
          const have = new Set(r.msgs.map((m) => m.id));
          const add = x.msgs.filter((m) => !have.has(m.id));
          if (add.length) {
            setMsgs((l) => [...l.filter((m) => !m.wait), ...add.filter((m) => !l.some((y) => y.id === m.id)), ...waits(l, add)]);
            markRead([...r.msgs.filter((m) => !m.wait), ...add]);
            if (add.some((m) => !m.mine)) sound("tweet");
          }
        }
      } catch (e) {
        if (ref.current.alive) setErr(problemWords(e));
      } finally {
        r.busy = false;
      }
    },
    [api, id], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    ref.current.alive = true;
    void load(true);
    const t = setInterval(() => AppState.currentState === "active" && void load(), ROOM_MS);
    const slowT = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      ref.current.alive = false;
      clearInterval(t);
      clearTimeout(slowT);
    };
  }, [load]);

  const earlier = async () => {
    const first = msgs[0];
    if (!first) return;
    try {
      const x = await api.room(id, { before: first.at });
      setMsgs((l) => [...x.msgs.filter((m) => !l.some((y) => y.id === m.id)), ...l]);
      setMore(x.more);
    } catch (e) {
      toast(problemWords(e));
    }
  };

  usePics([head?.pic, ...msgs.map((m) => m.pic)]);
  const byId = new Map(msgs.map((m) => [m.id, m]));

  const react = (m: Msg, e: string | null) => {
    setTapped(null);
    setBar(null);
    const next = reacted(m.rx, m.my, e);
    setMsgs((l) => l.map((x) => (x.id === m.id ? { ...x, rx: next.rx, my: next.my } : x)));
    api.react(m.id, e === m.my ? null : e).then(
      () => void load(),
      (er) => toast(problemWords(er)),
    );
  };

  // People he can tag: whoever wrote here lately (students, never himself), then the group's other students.
  const askMembers = () => {
    const h = ref.current.head;
    if (members || !h || h.k !== "g") return;
    setMembers([]);
    api.people().then(
      (x: ChatPeople) => {
        const inIt = (g?: number) => g !== undefined && (h.gg === 0 || h.gg === g || !!h.gs?.includes(g));
        setMembers(x.st.filter((p) => !p.me && inIt(p.g)).map((p) => ({ id: p.w.slice(2), n: p.n, ...(p.pic ? { pic: p.pic } : {}), ...(p.g !== undefined ? { g: p.g } : {}) })));
      },
      () => setMembers(null),
    );
  };
  const people: Taggable[] = [];
  for (const m of [...msgs].reverse()) {
    if (m.mine || m.tch || !m.w.startsWith("s:") || people.some((p) => p.id === m.w.slice(2))) continue;
    people.push({ id: m.w.slice(2), n: m.n, ...(m.pic ? { pic: m.pic } : {}), ...(m.g !== undefined ? { g: m.g } : {}) });
  }
  for (const p of members ?? []) if (!people.some((x) => x.id === p.id)) people.push(p);

  const send = async (text: string, picked: Parameters<typeof sendPicked>[1], mt: string[]) => {
    const to = re;
    const tmp = text && !picked.length ? `~${Date.now()}.${Math.random()}` : "";
    const own = [...ref.current.msgs].reverse().find((m) => m.mine && !m.wait);
    if (tmp) {
      const tagged = mt.map((x) => ({ id: x, n: people.find((p) => p.id === x)?.n ?? "" })).filter((x) => x.n);
      const mine: Msg = { ...(own ? { w: own.w, n: own.n, ...(own.pic ? { pic: own.pic } : {}), ...(own.g !== undefined ? { g: own.g } : {}) } : { w: "", n: "" }), id: tmp, at: Date.now(), mine: true, t: text, ...(to ? { re: to.id } : {}), ...(tagged.length ? { mt: tagged } : {}), wait: true };
      setMsgs((l) => [...l, mine]);
      setRe(null);
      list.current?.scrollToOffset({ offset: 0, animated: true });
    }
    let r: { id: string; at: number };
    try {
      const ph = picked.length ? await sendPicked(api, picked) : [];
      r = await api.send({ id, ...(text ? { text } : {}), ...(ph.length ? { ph } : {}), ...(to ? { re: to.id } : {}), ...(mt.length ? { mt } : {}) });
    } catch (e) {
      if (tmp) {
        setMsgs((l) => l.filter((m) => m.id !== tmp));
        setRe((now) => now ?? to);
      }
      throw e;
    }
    if (tmp) setMsgs((l) => (l.some((m) => m.id === r.id) ? l.filter((m) => m.id !== tmp) : l.map((m) => (m.id === tmp ? { ...m, id: r.id, at: r.at, wait: undefined, k: tmp } : m))));
    setRe(null);
    await load(!!tmp && !own);
    list.current?.scrollToOffset({ offset: 0, animated: true });
  };

  // A voice note in a question's thread (8 Dec 2026, native): a student's up to a minute (the server: 5 a day there).
  const voice = !!head && head.k === "h" && head.can.write && !head.hl;
  const mic = useRecorder(VOICE_S);
  const startVoice = async () => {
    tick();
    if (!(await mic.start().catch(() => false))) toast("Microphone அனுமதி இல்லை: Settings → Apps → ARISTORA → Permissions.");
  };
  const sendVoice = async () => {
    const r = await mic.stop();
    if (!r) return;
    try {
      const f = await api.voice(r.uri);
      await api.send({ id, au: { f, d: r.d } });
      sound("send");
      await load(true);
      list.current?.scrollToOffset({ offset: 0, animated: true });
    } catch (e) {
      toast(problemWords(e));
    }
  };
  useEffect(() => {
    if (mic.full) void sendVoice();
  }, [mic.full]); // eslint-disable-line react-hooks/exhaustive-deps

  const report = (m: Msg) => {
    setTapped(null);
    setTold((x) => [...x, m.id]);
    api.report(m.id).then(
      () => toast("⚑ நன்றி. ஆசிரியர்கள் பார்ப்பார்கள்."),
      (e) => toast(problemWords(e)),
    );
  };

  const block = () => {
    if (!head) return;
    if (!head.blk && !blk) {
      setBlk(true);
      setTimeout(() => setBlk(false), 4000);
      return toast("⛔ தடுக்க மீண்டும் தொடு: இவர் இனி உனக்கு எழுத முடியாது.");
    }
    setBlk(false);
    api.block(id, !head.blk).then(
      () => {
        toast(head.blk ? "🔓 மீண்டும் திறந்தது." : "⛔ தடுத்தாயிற்று. ஆசிரியர்கள் இதைப் பார்க்க முடியும்.");
        void load(true);
      },
      (e) => toast(problemWords(e)),
    );
  };

  const jump = (to: string) => {
    const i = rows.findIndex((x) => x.k === "m" && x.id === to);
    if (i < 0) return toast("இந்தச் செய்தி இப்போது இல்லை.");
    list.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0.4 });
    setFlash(to);
    setTimeout(() => setFlash(null), 1400);
  };

  // Chronological rows: the messages and the room's cards by time (a day's line before its first), then newest first for
  // the list that grows upward. A card breaks a run of one person's messages (his name shows again after it).
  const chrono: Row[] = [];
  const items = [...msgs.map((m) => ({ at: m.at, m })), ...(cards ?? []).map((c) => ({ at: c.at, c }))].sort((a, b) => a.at - b.at);
  let prev: Msg | undefined;
  items.forEach((x, i) => {
    const before = items[i - 1];
    if (!before || dayNo(before.at) !== dayNo(x.at)) chrono.push({ k: "day", id: `d${dayNo(x.at)}`, at: x.at });
    if ("c" in x) {
      chrono.push({ k: "c", id: `c:${x.c.id}`, c: x.c });
      prev = undefined;
      return;
    }
    chrono.push({ k: "m", id: x.m.k ?? x.m.id, m: x.m, ...(prev ? { prev } : {}) });
    prev = x.m;
  });
  const rows = chrono.reverse();

  const sid = head?.w?.startsWith("s:") ? head.w.slice(2) : undefined;
  const sub = !head
    ? ""
    : head.k === "h" && head.help
      ? `Level ${head.help.n} · 👩‍🏫 ${head.help.tname}`
      : head.k === "g"
      ? `${head.members ? `${head.members} மாணவர்கள் + ஆசிரியர்கள்` : "மாணவர்கள் + ஆசிரியர்கள்"}${head.ro ? " · 📣 ஆசிரியர்கள் மட்டும் எழுதுவார்கள்" : ""}`
      : head.tch
        ? "ஆசிரியர்"
        : head.g !== undefined
          ? `Grade ${head.g}`
          : "";

  const renderRow = ({ item }: { item: Row }) => {
    if (item.k === "c") return <View style={s.card}>{item.c.node}</View>;
    if (item.k === "day")
      return (
        <View style={s.day}>
          <Txt w="bold" size={12} color={C.ink2}>
            {dayWords(item.at)}
          </Txt>
        </View>
      );
    const m = item.m;
    const q = m.re ? byId.get(m.re) : undefined;
    const theirs = !m.mine && !m.tch && !told.includes(m.id);
    return (
      <View style={flash === m.id ? s.flash : undefined}>
        <Bubble
          m={m}
          cont={continues(item.prev, m)}
          quote={m.re ? (q ? { n: q.mine ? "நீ" : q.n, ...(q.t ? { t: q.t } : {}), ph: !!q.ph?.length } : null) : undefined}
          grade={head?.k === "g"}
          tapped={tapped === m.id}
          onTap={() => setTapped(tapped === m.id ? null : m.id)}
          onHold={() => setBar(m)}
          onReply={head?.can.write && !m.wait ? () => (setTapped(null), setRe({ id: m.id, n: m.mine ? "நீ" : m.n, ...(m.t ? { t: m.t } : {}) })) : undefined}
          onReact={head?.look || m.wait ? undefined : (e) => react(m, e)}
          onWho={() => setWho(m.id)}
          onReport={theirs && !m.wait ? () => report(m) : undefined}
          onQuote={m.re ? () => jump(m.re!) : undefined}
          onMate={onMate}
          onFull={isAi(m) && m.t ? () => setFull(m) : undefined}
        />
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={s.page} behavior="padding">
      <Head
        title={title ?? head?.name ?? ""}
        sub={sub}
        onBack={onBack}
        face={
          head?.k === "h" && head.help ? (
            // A question's thread: its number on a tile, as the skeleton drew it.
            <Sign glyph={<Txt w="heavy" size={13}>{`Q${head.help.q}`}</Txt>} />
          ) : head ? (
            <Pressable disabled={!sid} onPress={() => sid && onMate(sid)}>
              <RoomFace r={head} size={38} />
            </Pressable>
          ) : undefined
        }
        right={head?.k === "d" && sid ? <Round glyph={head.blk ? "🔓" : "⛔"} label={head.blk ? "Unblock" : "Block"} onPress={block} /> : undefined}
      />
      {!head ? (
        <View style={s.wait}>
          <Owl size={96} />
          {(err || slow) && (
            <Txt w="semi" size={14} color={C.ink2} style={{ textAlign: "center" }}>
              {err ?? "இணையம் மெதுவாக உள்ளது… மீண்டும் முயல்கிறது."}
            </Txt>
          )}
        </View>
      ) : (
        <>
          {head.k === "d" && (
            <Txt size={12.5} color={C.ink2} style={s.safe}>
              🛡️ ARISTORA பாதுகாப்புக்காக chats ஐப் பார்க்கலாம். நல்ல வார்த்தைகள் மட்டும்.
            </Txt>
          )}
          {head.k === "h" && head.help && <HelpTop api={api} kidId={kidId} id={id} h={head.help} onMate={onMate} onDone={() => void load(true)} />}
          {msgs.length === 0 && !cards?.length ? (
            <View style={{ flex: 1, justifyContent: "center" }}>
              <Empty emoji="👋" text={head.k === "g" ? "இன்னும் யாரும் எழுதவில்லை. முதலில் நீ: வணக்கம் சொல்! 👋" : "வணக்கம் சொல் 👋"} />
            </View>
          ) : (
            <FlatList
              ref={list}
              testID="room-list"
              data={rows}
              inverted
              keyExtractor={(x) => x.id}
              renderItem={renderRow}
              contentContainerStyle={{ paddingVertical: 10 }}
              keyboardShouldPersistTaps="handled"
              onScrollToIndexFailed={(x) => list.current?.scrollToOffset({ offset: x.averageItemLength * x.index, animated: true })}
              ListFooterComponent={
                more ? (
                  <Pressable accessibilityRole="button" onPress={() => (tick(), void earlier())} style={s.more}>
                    <Txt w="bold" size={14} color={C.brand}>
                      ↑ Earlier
                    </Txt>
                  </Pressable>
                ) : undefined
              }
            />
          )}
          {bar && (
            <View style={s.barHost}>
              <RxBar my={bar.my} onPick={(e) => react(bar, e)} onClose={() => setBar(null)} />
            </View>
          )}
          {above}
          {voice && mic.on ? (
            <View style={[s.recBar, { paddingBottom: insets.bottom + 10 }]} testID="room-rec">
              <Pressable accessibilityRole="button" accessibilityLabel="Throw it away" hitSlop={8} onPress={() => void mic.stop()} style={s.recX}>
                <Icon name="bin" size={20} color={C.ink2} />
              </Pressable>
              <View style={s.recDot} />
              <Txt w="heavy" size={15} style={{ flex: 1 }}>
                {mmss(mic.secs)} / {mmss(VOICE_S)}
              </Txt>
              <Pressable testID="room-rec-send" accessibilityRole="button" accessibilityLabel="Send the voice note" onPress={() => void sendVoice()} style={s.recSend}>
                <Icon name="next" size={20} color="#ffffff" width={2.6} />
              </Pressable>
            </View>
          ) : head.can.write ? (
            <WriteBar
              max={CHAT_MAX}
              hint="எழுது…"
              photos={head.can.photos}
              re={re}
              onUnRe={() => setRe(null)}
              people={head.k === "g" ? people : undefined}
              onAt={head.k === "g" ? askMembers : undefined}
              onSend={send}
              fast
              bottom={insets.bottom}
              lead={
                lead ??
                (voice ? (
                  <Pressable testID="room-mic" accessibilityRole="button" accessibilityLabel="Record a voice note" hitSlop={6} onPress={() => void startVoice()} style={s.mic}>
                    <Icon name="mic" size={21} color={C.ink2} />
                  </Pressable>
                ) : undefined)
              }
            />
          ) : (
            <View style={[s.cantRow, { paddingBottom: insets.bottom + 12 }]}>
              {lead}
              <Txt w="semi" size={14} color={C.ink2} style={{ flex: 1, textAlign: lead ? "left" : "center" }}>
                {head.look ? "👁 Only the two of them write here." : (head.can.why ?? "இங்கே இப்போது எழுத முடியாது.")}
              </Txt>
            </View>
          )}
        </>
      )}
      {who && <Reactors api={api} cid={who} onClose={() => setWho(null)} />}
      {full && full.t && (
        <Modal animationType="slide" statusBarTranslucent onRequestClose={() => setFull(null)}>
          <View style={[s.read, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
            <View style={s.readHead}>
              <Icon name="robot" size={22} color="#ffffff" />
              <Txt w="heavy" size={16} color="#ffffff" style={{ flex: 1 }}>
                {full.n}
              </Txt>
              <Round icon="close" label="Close" onPress={() => setFull(null)} />
            </View>
            <ScrollView contentContainerStyle={{ paddingVertical: 12 }}>
              <Words t={full.t} mt={full.mt} size={19} color="#ffffff" onMate={onMate} />
            </ScrollView>
            <Pressable accessibilityRole="button" onPress={() => setFull(null)} style={s.readDone}>
              <Txt w="heavy" size={16} color="#16213e">
                Close / மூடு
              </Txt>
            </Pressable>
          </View>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
}

/** Who reacted to a message: each with his reaction. */
function Reactors({ api, cid, onClose }: { api: UsApi; cid: string; onClose: () => void }) {
  const [list, setList] = useState<Awaited<ReturnType<UsApi["reactors"]>> | null>(null);
  useEffect(() => {
    api.reactors(cid).then(setList, (e) => {
      toast(problemWords(e));
      onClose();
    });
  }, [api, cid]); // eslint-disable-line react-hooks/exhaustive-deps
  usePics((list ?? []).map((r) => r.pic));
  return (
    <Sheet title="யார் react செய்தார்கள்" onClose={onClose}>
      {!list ? (
        <Owl size={64} still />
      ) : (
        list.map((r, i) => (
          <View key={i} style={s.reactor}>
            <Face name={r.n} pic={r.pic} size={34} tch={r.tch} />
            <Txt w="bold" size={15} style={{ flex: 1 }} numberOfLines={1}>
              {r.n}
              {r.tch ? " · ஆசிரியர்" : ""}
            </Txt>
            <Txt size={22}>{RX[r.e] ?? r.e}</Txt>
          </View>
        ))
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  wait: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  safe: { textAlign: "center", marginHorizontal: 16, marginTop: 10 },
  day: { alignSelf: "center", marginTop: 14, paddingHorizontal: 12, paddingVertical: 3, borderRadius: 11, backgroundColor: C.lav },
  more: { alignSelf: "center", marginVertical: 10, paddingHorizontal: 18, height: 38, borderRadius: 19, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line2, justifyContent: "center" },
  barHost: { position: "absolute", left: 0, right: 0, bottom: 96, alignItems: "center" },
  cant: { textAlign: "center", backgroundColor: "#ffffff", paddingTop: 14, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: C.line },
  gface: { backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  flash: { backgroundColor: C.goldSoft },
  card: { paddingHorizontal: 12, paddingVertical: 4 },
  cantRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: 10, backgroundColor: "#ffffff", borderTopWidth: 1, borderTopColor: C.line },
  mic: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  recBar: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingTop: 10, backgroundColor: "#ffffff", borderTopWidth: 1, borderTopColor: C.line },
  recX: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  recDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.wrong },
  recSend: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  reactor: { flexDirection: "row", alignItems: "center", gap: 10, height: 50 },
  read: { flex: 1, backgroundColor: "#16213e", paddingHorizontal: 18 },
  readHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  readDone: { height: 52, borderRadius: 18, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
});
