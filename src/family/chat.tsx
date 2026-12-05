// Groups and private chats in Us (8 Nov 2026). His voice note: "My students want to forget the WhatsApp when it comes to
// the community ... we need group which was in the community, like a Discord ... the app don't have private messaging
// options ... the girl students and boy students can't message each other ... teacher can message anyone". His answers:
// boys and girls together in groups (like the hall), teachers make groups, each grade its own (convex/chat.ts).
// - ChatTab (12 Nov 2026: its own tab in the bottom bar, out of Us): Thread (his explanations only) | Members (groups as
//   small icons, private messages, everyone).
// - RoomScreen: a group or a private chat: the messages as in a line's talk (talk.tsx: reply with a quote, @tags,
//   reactions), by day, read every few seconds while it is open; the words box at the bottom.
// - PeopleScreen (the Members page, his step 8): everyone in ARISTORA, teachers first, and 💬 where his rule allows.
// - AllChats: the owner reads every private chat. GroupSheet: a teacher with the Community tick makes or changes a group.
// Its own file (chatParts.ts, later.ts useChatParts): never in the first load.

import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { ChatHead, ChatLine, ChatMsg, ChatPeople, ChatPerson, ChatRoom } from "../../convex/chat";
import { keep, last, mutation, query, sameOr } from "./net";
import { picOf, usePics } from "./pics";
import { buzz, sound } from "./sound";
import { AiExplainSheet, AskSheet, HelpList, HelpMenu, HelpTop, PeopleSheet, useVoiceRec, Voice } from "./help";
import { agoShort, Bubble, jumpTo, ReactorsSheet, ReadFull, useParts, WriteBar, type Sent, type Taggable } from "./talk";
import { darkOn, onTheme, setDark } from "./theme";
import { Avatar, Icon, Owl, problemWords, Sheet, showSheet, toast, Waiting } from "./ui";
import { Pics } from "./usPost";
import { lvText } from "../levelNames";

/** An open chat reads again this often (only what is new); the lists less often. */
const ROOM_MS = 4000;
/** No thread yet after this long: a line under the owl says the connection is slow (it keeps trying). */
const SLOW_MS = 5000;
const LIST_MS = 15_000;
/** A message's letters (convex/lib/chat.ts CHAT_MAX). */
const CHAT_MAX = 500;
const GRADES = [6, 7, 8, 9, 10, 11];
/** A copy of convex/lib/chat.ts GROUP_EMOJIS. */
const GROUP_EMOJIS = ["📚", "🧮", "📐", "✏️", "🧠", "🎯", "🏆", "💡", "📣", "🌟", "🦉", "🔥"];
const SL = 330 * 60_000;
const dayNo = (t: number) => Math.floor((t + SL) / 86_400_000);

type Rooms = { groups: ChatLine[]; dms: ChatLine[]; edit?: boolean; owner?: boolean };

/** A chat's picture: a group's emoji (a grade's group: its number), or the other person's face. */
function RoomFace(props: { r: Pick<ChatLine, "emo" | "gg" | "name" | "pic" | "tch"> & { k: "g" | "d" | "h" }; big?: boolean }) {
  const r = props.r;
  // An online explanation's thread (12 Nov 2026; a line icon since 20 Nov 2026, never the 🎧 on every row).
  if (r.k === "h")
    return (
      <span class="c-gface" aria-hidden="true">
        <Icon name="headset" size={22} />
      </span>
    );
  // The Everyone group (12 Nov 2026): ARISTORA's own owl, not the phone's owl emoji (unless a teacher picked another).
  if (r.k === "g" && r.gg === 0 && (!r.emo || r.emo === "🦉"))
    return (
      <span class={`c-gface c-gowl${props.big ? " big" : ""}`} aria-hidden="true">
        <Owl mood="wave" class="tiny" still />
      </span>
    );
  if (r.k === "g")
    return (
      <span class={`c-gface${props.big ? " big" : ""}${r.gg !== undefined && !r.emo ? " grade" : ""}`} aria-hidden="true">
        {r.emo ?? (r.gg !== undefined ? r.gg : "👥")}
      </span>
    );
  return (
    <span class={`c-dface${r.tch ? " tch" : ""}`}>
      <Avatar name={r.name} size={props.big ? "m" : "m"} pic={picOf(r.pic)} />
    </span>
  );
}

function Row(props: { r: ChatLine; onOpen: () => void }) {
  const r = props.r;
  return (
    <li>
      <button type="button" class={`c-row${r.un ? " new" : ""}`} onClick={props.onOpen}>
        <RoomFace r={r} />
        <span class="c-row-w">
          <b>
            {r.name}
            {r.tch && <i class="f-msg-tag">ஆசிரியர்</i>}
            {r.g !== undefined && r.k === "d" && <i class="f-gchip">{r.g}</i>}
            {r.ro && <i class="c-ro">📣</i>}
          </b>
          <small>{r.lt ? `${r.mine ? "நீ" : (r.ln ?? "")}: ${r.lt}` : r.k === "g" ? "இன்னும் யாரும் எழுதவில்லை: முதலில் நீ! 👋" : "வணக்கம் சொல் 👋"}</small>
        </span>
        <span class="c-row-r">
          {r.la ? <small>{agoShort(r.la)}</small> : null}
          {r.un ? <i class="c-un">{r.un > 20 ? "20+" : r.un}</i> : r.blk ? <i class="c-blk">⛔</i> : null}
        </span>
      </button>
    </li>
  );
}

/**
 * The Thread tab (12 Nov 2026; first "Chat" the same morning). His voice notes: "in the bottom bar right side corner ...
 * this chat is like threads ... explain the wrong questions ... very important", then after trying it: "chat page is
 * not for the chat, it's actually for the thread only ... put the group and chat inside the members page ... small
 * group icon ... change the name from Chat to Thread ... give them dedicated page". Two parts:
 * - Thread: his online explanations only (HelpList), a page of their own.
 * - Members: his groups as small icons in a row (his grade's, Everyone, a teacher's others), his private messages, then
 *   everyone in ARISTORA (PeopleScreen bare: 💬 where his rule allows).
 * A teacher's (staff): the same, every group in the row, New group, the owner's Every chat.
 */
export function ChatTab(props: {
  top: ComponentChildren;
  staff: boolean;
  /** New threads (family.me chat.h) and new in his groups and private chats (g + d): the two parts' counts. */
  nh?: number;
  nm?: number;
  onRoom: (id: string) => void;
  onMate: (id: string) => void;
  onAll?: () => void;
}) {
  const [seg, setSeg] = useState<"thread" | "people">(() => (keep<string>("chatSeg") === "people" ? "people" : "thread"));
  const pick = (k: "thread" | "people") => {
    if (k === seg) return;
    buzz();
    sound("tap");
    setSeg(k);
    keep("chatSeg", k);
    window.scrollTo(0, 0);
  };
  // A teacher's Mine | All (20 Nov 2026: beside Thread | Members, not a row of its own above the list).
  const [all, setAll] = useState(() => props.staff && keep<boolean>("helpAll") === true);
  const count = (n?: number) => (n ? <i>{n > 20 ? "20+" : n}</i> : null);
  const open = (id: string) => {
    buzz();
    sound("tap");
    props.onRoom(id);
  };
  return (
    <>
      <header class="f-hero us c-hero">
        {props.top}
        <div class="c-segs">
          <div class="c-seg" role="tablist" aria-label="Thread">
            <button type="button" role="tab" aria-selected={seg === "thread"} class={seg === "thread" ? "on" : ""} onClick={() => pick("thread")}>
              Thread{count(props.nh)}
            </button>
            <button type="button" role="tab" aria-selected={seg === "people"} class={seg === "people" ? "on" : ""} onClick={() => pick("people")}>
              Members{count(props.nm)}
            </button>
          </div>
          {/* In its place on Members too, pale (his rule: a pale button beats one that comes and goes and moves the rest). */}
          {props.staff && (
            <span class="h-scope" role="group" aria-label="Whose">
              {(["Mine", "All"] as const).map((w, i) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={all === !!i}
                  class={all === !!i ? "on" : ""}
                  disabled={seg !== "thread"}
                  onClick={() => {
                    if (all === !!i) return;
                    buzz();
                    sound("tap");
                    setAll(!!i);
                    keep("helpAll", !!i);
                  }}
                >
                  {w}
                </button>
              ))}
            </span>
          )}
        </div>
      </header>
      {seg === "thread" ? (
        <section class="c-list c-home" aria-label="Threads">
          <HelpList
            staff={props.staff}
            all={all}
            onRoom={open}
            empty={
              <div class="c-tempty">
                <Owl mood="wave" class="mid" still />
                <b>{props.staff ? "No online explanations yet." : "இன்னும் thread இல்லை"}</b>
                {!props.staff && <p>Check செய்த பின், தவறிய கேள்வியில் 🙋 உதவி கேள் ஐத் தொடு. ஆசிரியரின் விளக்கம் இங்கே வரும்.</p>}
              </div>
            }
          />
        </section>
      ) : (
        <>
          <ChatsPart staff={props.staff} onRoom={open} onAll={props.onAll} />
          <h2 class="c-sh c-sh-m">
            <span>Members</span>
          </h2>
          <PeopleScreen bare staff={props.staff} onBack={() => pick("thread")} onRoom={props.onRoom} onMate={props.onMate} />
        </>
      )}
    </>
  );
}

/** Members' top: his groups as small icons in one row, then his private messages; the lists read again while on screen. */
function ChatsPart(props: { staff: boolean; onRoom: (id: string) => void; onAll?: () => void }) {
  const [d, setD] = useState<Rooms | null>(() => keep<Rooms>("chatRooms"));
  const load = () =>
    query("chat:rooms").then(
      (x) => {
        keep("chatRooms", x);
        setD((shown) => sameOr(shown, x as Rooms));
      },
      () => {},
    );
  useEffect(() => {
    void load();
    const t = window.setInterval(() => document.visibilityState === "visible" && void load(), LIST_MS);
    return () => window.clearInterval(t);
  }, []);
  const groups = d?.groups ?? [];
  const dms = d?.dms ?? [];
  usePics(dms.map((r) => r.pic));
  return (
    <section class="c-list c-home" aria-label="Groups and messages">
      <h2 class="c-sh">
        <span>Groups</span>
        {props.staff && d?.edit && (
          <button type="button" class="c-shb" onClick={() => showSheet((close) => <GroupSheet onClose={close} onDone={(id) => (void load(), props.onRoom(id))} />)}>
            <Icon name="plus" size={16} /> New group
          </button>
        )}
      </h2>
      {!d ? (
        <Waiting />
      ) : groups.length ? (
        <div class="c-gstrip" role="list">
          {groups.map((r) => (
            <button key={r.id} type="button" role="listitem" class={`c-gpill${r.un ? " new" : ""}`} aria-label={`${r.name}${r.un ? `: ${r.un} new` : ""}`} onClick={() => props.onRoom(r.id)}>
              <RoomFace r={r} />
              <b>{r.name}</b>
              {r.un ? <i class="c-un">{r.un > 20 ? "20+" : r.un}</i> : r.ro ? <i class="c-ro">📣</i> : null}
            </button>
          ))}
        </div>
      ) : (
        <p class="c-hint">{props.staff ? "No groups yet." : "குழுக்கள் இன்னும் இல்லை."}</p>
      )}
      <h2 class="c-sh">
        <span>Messages</span>
        {props.staff && d?.owner && props.onAll && (
          <button type="button" class="c-shb" onClick={props.onAll}>
            <Icon name="eye" size={16} /> Every chat
          </button>
        )}
      </h2>
      {!d ? null : !dms.length ? (
        <p class="c-hint">{props.staff ? "No chats yet: tap 💬 beside a name below." : "இன்னும் chat இல்லை: கீழே ஒரு பெயருக்கு அருகில் 💬 ஐத் தொடு."}</p>
      ) : (
        <ul class="c-rows">
          {dms.map((r) => (
            <Row key={r.id} r={r} onOpen={() => props.onRoom(r.id)} />
          ))}
        </ul>
      )}
      {!props.staff && <p class="c-safe">🛡️ ARISTORA பாதுகாப்புக்காக chats ஐப் பார்க்கலாம். நல்ல வார்த்தைகள் மட்டும்; தொலைபேசி எண்கள், links வேண்டாம்.</p>}
    </section>
  );
}

/** The owner: every private chat (to read; only the two write in it). */
export function AllChats(props: { onBack: () => void; onRoom: (id: string) => void }) {
  const [list, setList] = useState<ChatLine[] | null>(null);
  useEffect(() => {
    query("chat:tall").then(
      (x) => setList(x as ChatLine[]),
      (e) => toast(problemWords(e), true),
    );
  }, []);
  return (
    <div class="c-scr">
      <header class="f-hero us">
        <div class="f-toprow">
          <button type="button" class="f-round on-brand" aria-label="Back" onClick={props.onBack}>
            <Icon name="back" size={20} />
          </button>
          <b class="f-ut-h">👁 Every private chat</b>
        </div>
      </header>
      <p class="c-safe">Only you see this list. The students are told ARISTORA can read chats.</p>
      {!list ? (
        <Waiting />
      ) : (
        <ul class="c-rows">
          {list.map((r) => (
            <Row key={r.id} r={r} onOpen={() => props.onRoom(r.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** "இன்று", "நேற்று", "8 Nov": a day's line between messages. */
function dayWords(t: number): string {
  const d = dayNo(Date.now()) - dayNo(t);
  if (d === 0) return "இன்று";
  if (d === 1) return "நேற்று";
  return new Date(t + SL).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** A group or a private chat, open. */
/**
 * A message on the screen. `wait`: his own words, shown the moment he sent them (14 Nov 2026, his yes: "like
 * WhatsApp"), pale until the server has them (before, they showed two trips to the server later: 0.4 to 1.5 s on
 * mobile data). The server's message takes its place; refused or no signal: it goes and the box has his words again.
 * Only words: a photo and a voice note upload first, as before.
 */
type Msg = ChatMsg & { wait?: true; /** The bubble's key from when it waited: it stays the same bubble once sent. */ k?: string };

/**
 * The AI's messages (her 🤖, the AI's answers, the threads link's replies): a teacher's account under this name
 * (convex/ai.ts AI_NAME; the run-through "Explain online: the pill …" proves the two match). Shown as one card the
 * chat's width with its ⤢ (20 Nov 2026), never on a side: on her phone they were "hers" (right), on his "theirs" (left).
 */
const AI_NAME = "ARISTORA AI";
const isAi = (m: ChatMsg) => !!m.tch && m.n === AI_NAME;

export function RoomScreen(props: { id: string; staff: boolean; me?: string; onBack: () => void; onMate: (id: string) => void }) {
  // A chat opened again shows at once as he left it, at its end (net.ts last); what is new comes with the first read.
  const [was] = useState(() => last<{ head: ChatHead; msgs: Msg[]; more: boolean }>(`room.${props.id}`));
  const [head, setHead] = useState<ChatHead | null>(was?.head ?? null);
  const [msgs, setMsgs] = useState<Msg[]>(was?.msgs ?? []);
  const [more, setMore] = useState(was?.more ?? false);
  useLayoutEffect(() => {
    // An explanation's thread opens at its question (its talk is under the sub-questions, 21 Nov 2026).
    if (was && was.head.k !== "h") window.scrollTo(0, document.body.scrollHeight);
  }, []);
  useEffect(() => {
    if (head) last(`room.${props.id}`, { head, msgs: msgs.filter((m) => !m.wait), more });
  }, [head, msgs, more]);
  const [err, setErr] = useState<string | null>(null);
  const [re, setRe] = useState<{ id: string; n: string; t?: string } | null>(null);
  const [sure, setSure] = useState<string | null>(null);
  const [told, setTold] = useState<string[]>([]);
  const [blk, setBlk] = useState(false);
  const ref = useRef({ head: null as ChatHead | null, msgs: [] as Msg[], read: 0, busy: false });
  ref.current.head = head;
  ref.current.msgs = msgs;
  const nearEnd = () => window.innerHeight + window.scrollY > document.body.scrollHeight - 160;
  const toEnd = (smooth = true) => window.setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: smooth ? "smooth" : "auto" }), 40);
  const markRead = (list: ChatMsg[]) => {
    const last = list[list.length - 1];
    const h = ref.current.head;
    if (!last || last.at <= ref.current.read || h?.look) return;
    ref.current.read = last.at;
    if (!last.mine) void mutation("chat:read", { id: props.id }).catch(() => {});
  };
  const load = async (first = false) => {
    const r = ref.current;
    if (r.busy) return;
    r.busy = true;
    try {
      // The newest the server gave (his waiting words carry the phone's clock, not the server's).
      const last = r.msgs.filter((m) => !m.wait).pop();
      // Nothing shown yet (the first read failed or never answered): this one is the first.
      const fresh = first || !r.head;
      const x = (await query("chat:room", { id: props.id, ...(last && r.head && !first ? { since: last.at, rv: r.head.rv } : {}) })) as ChatRoom;
      const end = nearEnd();
      // A short read (only what is new) doesn't count the group again: the count from before stays.
      // An explanation's question card comes on a full read only: the one from before stays too.
      // The same head as before (every 4 s while the chat is open, nothing new): nothing is drawn again.
      setHead((shown) => sameOr(shown, { ...x.head, ...(x.head.members === undefined && r.head?.members ? { members: r.head.members } : {}), ...(x.head.help === undefined && r.head?.help ? { help: r.head.help } : {}) }));
      setErr(null);
      // His waiting words stay, but one the server gives back in this very read (it came before the send's own answer) goes.
      const waits = (l: Msg[], got: ChatMsg[]) => l.filter((m) => m.wait && !got.some((g) => g.mine && g.t === m.t && !l.some((y) => y.id === g.id)));
      if (x.full) {
        setMsgs((l) => [...x.msgs.map((g) => { const k = l.find((y) => y.id === g.id)?.k; return k ? { ...g, k } : g; }), ...waits(l, x.msgs)]);
        setMore(x.more);
        markRead(x.msgs);
        if (fresh && x.head.k !== "h") toEnd(false);
      } else if (x.msgs.length) {
        const have = new Set(r.msgs.map((m) => m.id));
        const add = x.msgs.filter((m) => !have.has(m.id));
        if (add.length) {
          // His waiting words stay last.
          setMsgs((l) => [...l.filter((m) => !m.wait), ...add.filter((m) => !l.some((y) => y.id === m.id)), ...waits(l, add)]);
          markRead([...r.msgs.filter((m) => !m.wait), ...add]);
          if (add.some((m) => !m.mine)) sound("tweet");
          if (end && x.head.k !== "h") toEnd();
        }
      }
    } catch (e) {
      setErr(problemWords(e));
    } finally {
      r.busy = false;
    }
  };
  useEffect(() => {
    void load(true);
    const t = window.setInterval(() => document.visibilityState === "visible" && void load(), ROOM_MS);
    return () => window.clearInterval(t);
  }, [props.id]);
  // Still nothing after a few seconds (weak mobile data): say so under the owl; the reads above keep trying.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (head) return;
    const t = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(t);
  }, [!head]);
  const earlier = async () => {
    const first = msgs[0];
    if (!first) return;
    try {
      const x = (await query("chat:room", { id: props.id, before: first.at })) as ChatRoom;
      setMsgs([...x.msgs, ...msgs]);
      setMore(x.more);
    } catch (e) {
      toast(problemWords(e), true);
    }
  };
  usePics([head?.pic, ...msgs.map((m) => m.pic)]);
  const byId = new Map(msgs.map((m) => [m.id, m]));
  const react = (m: ChatMsg, e: string | null) => {
    const rx = { ...(m.rx ?? {}) };
    if (m.my) rx[m.my] = Math.max(0, (rx[m.my] ?? 1) - 1);
    if (e) rx[e] = (rx[e] ?? 0) + 1;
    for (const k of Object.keys(rx)) if (!rx[k]) delete rx[k];
    setTapped(null);
    setMsgs(msgs.map((x) => (x.id === m.id ? { ...x, rx, my: e ?? undefined } : x)));
    mutation("chat:react", { cid: m.id, e }).then(
      () => void load(),
      (err) => toast(problemWords(err), true),
    );
  };
  const send = async (text: string, ph: Sent[], mt: string[], au?: { f: string; d: number }) => {
    const to = re;
    // An explanation's thread: under which sub-question, for whom (nobody picked: refused here, the words stay).
    const thread = ref.current.head?.k === "h";
    const aim = thread ? parts.aim() : {};
    const end = () => (thread ? parts.go(aim.pt ?? "") : toEnd());
    // Words alone show at once, like his last message here (same writer: the bubbles sit together).
    const tmp = text && !ph.length && !au ? `~${Date.now()}.${Math.random()}` : "";
    const own = [...ref.current.msgs].reverse().find((m) => m.mine && !m.wait);
    if (tmp) {
      // Whoever he tagged, by name (the bubble colours an @name it knows), as the server will say it.
      const tagged = mt.map((id) => ({ id, n: people.find((p) => p.id === id)?.n ?? "" })).filter((x) => x.n);
      const mine: Msg = { ...(own ? { w: own.w, n: own.n, ...(own.pic ? { pic: own.pic } : {}), ...(own.tch ? { tch: true } : {}), ...(own.g !== undefined ? { g: own.g } : {}) } : { w: "", n: "" }), id: tmp, at: Date.now(), mine: true, t: text, ...(to ? { re: to.id } : {}), ...(tagged.length ? { mt: tagged } : {}), ...(aim.pt ? { pt: aim.pt } : {}), wait: true };
      setMsgs((l) => [...l, mine]);
      setRe(null);
      end();
    }
    let r: { id: string; at: number };
    try {
      r = (await mutation("chat:send", { id: props.id, ...(text ? { text } : {}), ...(ph.length ? { ph } : {}), ...(to ? { re: to.id } : {}), ...(mt.length ? { mt } : aim.mt ? { mt: aim.mt } : {}), ...(au ? { au } : {}), ...(aim.pt ? { pt: aim.pt } : {}) })) as { id: string; at: number };
    } catch (e) {
      if (tmp) {
        setMsgs((l) => l.filter((m) => m.id !== tmp));
        setRe((now) => now ?? to);
      }
      throw e;
    }
    // The server has it: the pale bubble becomes the message (or goes, if a read already brought it).
    if (tmp) setMsgs((l) => (l.some((m) => m.id === r.id) ? l.filter((m) => m.id !== tmp) : l.map((m) => (m.id === tmp ? { ...m, id: r.id, at: r.at, wait: undefined, k: tmp } : m))));
    setRe(null);
    // His first words here: a whole read (who he is to this chat); else only what is new.
    await load(!!tmp && !own);
    end();
    return r;
  };
  // The message whose 😊 ↩ row is open (20 Nov 2026, his yes: shown on a tap; one at a time).
  const [tapped, setTapped] = useState<string | null>(null);
  // An explanation's voice note: 🎤 in the write row, the recorder in its place (help.tsx useVoiceRec).
  const voice = useVoiceRec({ staff: props.staff, max: props.staff ? 120 : 60, onSend: (au) => send("", [], [], au) });
  const drop = (m: ChatMsg) => {
    if (sure !== m.id) return setSure(m.id);
    setSure(null);
    mutation("chat:tdrop", { cid: m.id }).then(
      () => {
        toast("Removed.");
        setMsgs(msgs.filter((x) => x.id !== m.id));
      },
      (e) => toast(problemWords(e), true),
    );
  };
  // People he can tag: whoever wrote here lately first (never himself; students only: a tag tells a student), then the
  // group's other students, fetched the first time he types @ (the Members list: a grade's group = that grade).
  const [members, setMembers] = useState<Taggable[] | null>(null);
  const askMembers = () => {
    const h = ref.current.head;
    if (members || !h || h.k !== "g") return;
    setMembers([]);
    query("chat:people").then(
      (x) => {
        // h.gg 0 = the Everyone group (convex/lib/chat.ts EVERYONE_GG): every student with a grade.
        const inIt = (g?: number) => g !== undefined && (h.gg === 0 || h.gg === g || !!h.gs?.includes(g));
        setMembers((x as ChatPeople).st.filter((p) => !p.me && inIt(p.g)).map((p) => ({ id: p.w.slice(2), n: p.n, ...(p.pic ? { pic: p.pic } : {}), ...(p.g !== undefined ? { g: p.g } : {}) })));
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
  const sub = !head
    ? ""
    : head.look
      ? "👁 Reading as the owner"
      : head.k === "h"
        ? head.help
          ? `Stage ${head.help.no} · Level ${lvText(head.help.unitId, head.help.n)}${props.staff ? ` · ${head.help.open} waiting` : ` · ${head.help.tname}`}`
          : ""
        : head.k === "g"
        ? `${head.members ? `${head.members} மாணவர்கள் + ஆசிரியர்கள்` : "மாணவர்கள் + ஆசிரியர்கள்"}${head.ro ? " · 📣 ஆசிரியர்கள் மட்டும் எழுதுவார்கள்" : ""}`
        : head.tch
          ? "ஆசிரியர்"
          : head.g !== undefined
            ? `Grade ${head.g}`
            : "";
  const sid = head?.w?.startsWith("s:") ? head.w.slice(2) : undefined;
  /** One message (in the chat's list; an explanation's thread: under its sub-question). */
  const bubble = (m: Msg, prev?: Msg) => {
    const h = head!;
    const q = m.re ? byId.get(m.re) : undefined;
    const ai = isAi(m);
    return (
      <Bubble
        key={m.k ?? m.id}
        x={{ id: m.id, at: m.at, n: m.mine && !ai ? "நீ" : m.n, ...(m.w.startsWith("s:") ? { sid: m.w.slice(2) } : {}), ...(m.pic ? { pic: m.pic } : {}), ...(m.tch ? { tch: true } : {}), ...(m.mine ? { mine: true } : {}), ...(m.t ? { t: m.t } : {}), ...(m.mt ? { mt: m.mt } : {}), ...(m.rx ? { rx: m.rx } : {}), ...(m.my ? { my: m.my } : {}) }}
        cls={`${m.wait ? "wait " : ""}${m.re ? "re" : ""}${prev && prev.w === m.w && !ai && !isAi(prev) && m.at - prev.at < 5 * 60_000 && dayNo(prev.at) === dayNo(m.at) ? " cont" : ""}`}
        tags={
          <>
            {m.tch && !ai && <i class="f-msg-tag">ஆசிரியர்</i>}
            {/* A teacher's words for the students she picked under a sub-question (21 Nov 2026): for whom. */}
            {m.tch && !ai && h.k === "h" && !!m.mt?.length && <i class="f-msg-tag">→ {m.mt.slice(0, 3).map((x) => x.n.split(" ")[0]).join(", ") + (m.mt.length > 3 ? ` +${m.mt.length - 3}` : "")}</i>}
            {m.ask && (
              <i class="f-msg-tag h-asktag">
                <Icon name="camera" size={12} /> {props.staff ? "his working" : "வழிமுறை"}
              </i>
            )}
            {!m.tch && h.k === "g" && m.g !== undefined && <i class="f-gchip">{m.g}</i>}
          </>
        }
        quote={m.re ? (q ? { n: q.mine ? "நீ" : q.n, ...(q.t ? { t: q.t } : {}), ph: !!q.ph?.length } : null) : undefined}
        onQuote={() => m.re && jumpTo(m.re)}
        pics={
          <>
            {m.ph && <Pics ph={m.ph} />}
            {m.hid && <p class="h-hid">🙈 படம் மறைக்கப்பட்டுள்ளது</p>}
            {m.au && <Voice au={m.au} />}
            {/* A teacher's link (a video she made or found, his words: "they can record the video and put the YouTube ... link"). */}
            {m.tch && h.k === "h" && (m.t?.match(/https?:\/\/[^\s]+/g) ?? []).slice(0, 3).map((u) => (
              <a key={u} class="h-link" href={u} target="_blank" rel="noopener noreferrer">
                ▶ {u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 38)}
              </a>
            ))}
          </>
        }
        me={props.me}
        onMate={props.onMate}
        onReply={h.can.write && !m.wait ? () => (setTapped(null), setRe({ id: m.id, n: m.mine ? "நீ" : m.n, ...(m.t ? { t: m.t } : {}) }), h.k === "h" && parts.follow(m)) : undefined}
        tap={m.wait ? undefined : { open: tapped === m.id, onTap: () => setTapped(tapped === m.id ? null : m.id) }}
        full={ai && m.t ? () => showSheet((close) => <ReadFull n={m.n} sub={h.k === "h" ? h.name : undefined} t={m.t!} mt={m.mt} onMate={props.onMate} staff={props.staff} onClose={close} />) : undefined}
        onReact={h.look || m.wait ? undefined : (e) => react(m, e)}
        onWho={() => showSheet((close) => <ReactorsSheet load={() => query("chat:reactors", { cid: m.id }) as Promise<never>} onClose={close} />)}
        acts={
          m.wait ? undefined : props.staff ? (
            <>
              <span class="f-sp" />
              {m.rp ? (
                <button type="button" class="f-ur-b flag" onClick={() => void mutation("chat:tkeep", { cid: m.id }).then(() => load(true), (e) => toast(problemWords(e), true))}>
                  ⚑ {m.rp} · Keep
                </button>
              ) : null}
              {(h.k === "g" || m.mine || h.look) && (
                <button type="button" class="f-ur-b" aria-label="Remove" onClick={() => drop(m)}>
                  {sure === m.id ? "Remove?" : <Icon name="bin" size={18} />}
                </button>
              )}
            </>
          ) : !m.mine && !m.tch && !told.includes(m.id) ? (
            <>
              <span class="f-sp" />
              <button
                type="button"
                class="f-msg-rep"
                aria-label="Report"
                onClick={() => {
                  setTold([...told, m.id]);
                  mutation("chat:report", { cid: m.id }).then(
                    () => toast("⚑ நன்றி. ஆசிரியர்கள் பார்ப்பார்கள்."),
                    (e) => toast(problemWords(e), true),
                  );
                }}
              >
                ⚑
              </button>
            </>
          ) : undefined
        }
      />
    );
  };
  // An explanation's thread (21 Nov 2026): its talk under each sub-question (talk.tsx useParts).
  const photo = useRef<() => void>();
  const parts = useParts({ staff: props.staff, asks: head?.help?.asks ?? [], msgs, bubble, voice: () => voice.start(), photo: () => photo.current?.() });
  // Who is in it (its header's faces and +, 21 Nov 2026): PeopleSheet in help.tsx.
  const crowd = (add?: boolean) => head?.help && showSheet((close) => <PeopleSheet id={props.id} help={head.help!} staff={props.staff} add={add} onClose={close} onChange={() => void load(true)} onMate={props.onMate} />);
  // The moon (21 Nov 2026, his ask: dark "inside the thread ... like WhatsApp ... for the teacher also"; his yes: one
  // switch, the same as Me → Dark mode; a teacher's is her Us's own: theme.ts).
  const [dark, setDk] = useState(darkOn);
  useEffect(() => onTheme(setDk), []);
  const faces = head?.help ? [...head.help.asks].sort((a, b) => +(a.st !== "open") - +(b.st !== "open")) : [];
  usePics(faces.map((a) => a.pic));
  return (
    <div class="c-scr c-room">
      <header class="f-hero us c-head">
        <div class="f-toprow">
          <button type="button" class="f-round on-brand" aria-label="Back" onClick={props.onBack}>
            <Icon name="back" size={20} />
          </button>
          {head && (
            <button type="button" class={`c-head-w${head.help ? " two" : ""}`} disabled={!sid && !(head.k === "g" && head.can.edit) && !head.help} onClick={() => (sid ? props.onMate(sid) : head.help ? crowd() : head.can.edit ? showSheet((close) => <GroupSheet id={props.id} onClose={close} onDone={() => void load(true)} />) : undefined)}>
              {head.k !== "h" && <RoomFace r={head} />}
              <span>
                {/* A thread: its question and its unit's Tamil name (21 Nov 2026, his ask: "the name of the unit also"). */}
                <b>{head.help ? `${head.name} · ${head.help.unit}` : head.name}</b>
                <small>{sub}</small>
              </span>
            </button>
          )}
          <span class="f-sp" />
          {head?.k === "h" && head.help && props.staff && (
            // Her 🤖 (15 Nov 2026): the AI explains it again, step by step; a sheet first, so a stray tap costs nothing.
            <button type="button" class="f-round on-brand h-aib" aria-label="AI explain" onClick={() => showSheet((close) => <AiExplainSheet id={props.id} waiting={head.help!.open} onClose={close} />)}>
              <Icon name="robot" size={22} />
            </button>
          )}
          {head?.k === "h" && head.help && props.staff && (
            // His words: "not put as big button, because mistakenly teachers can press that. So just put three dot."
            <button type="button" class="f-round on-brand h-more" aria-label="Explained, Not now, Send to another teacher" onClick={() => showSheet((close) => <HelpMenu id={props.id} help={head.help!} onClose={close} onChange={() => void load(true)} />)}>
              ⋮
            </button>
          )}
          {head?.k === "g" && head.can.edit && (
            <button type="button" class="f-round on-brand" aria-label="Edit the group" onClick={() => showSheet((close) => <GroupSheet id={props.id} onClose={close} onDone={() => void load(true)} />)}>
              <Icon name="pen" size={18} />
            </button>
          )}
          {head?.k === "d" && !props.staff && sid && (
            <button
              type="button"
              class="f-round on-brand"
              aria-label={head.blk ? "Unblock" : "Block"}
              onClick={() => {
                // Blocking asks a second tap (a child's finger slips); unblocking is one.
                if (!head.blk && !blk) {
                  setBlk(true);
                  window.setTimeout(() => setBlk(false), 4000);
                  return toast("⛔ தடுக்க மீண்டும் தொடு: இவர் இனி உனக்கு எழுத முடியாது.");
                }
                setBlk(false);
                mutation("chat:block", { id: props.id, on: !head.blk }).then(
                  () => {
                    toast(head.blk ? "🔓 மீண்டும் திறந்தது." : "⛔ தடுத்தாயிற்று. ஆசிரியர்கள் இதைப் பார்க்க முடியும்.");
                    void load(true);
                  },
                  (e) => toast(problemWords(e), true),
                );
              }}
            >
              {head.blk ? "🔓" : "⛔"}
            </button>
          )}
        </div>
        {/* Who is in the thread (21 Nov 2026, his ask: "the profiles of the students ... the plus button"): their faces
            (a tap: who they are, a teacher removes one) and + to add a classmate who lost marks on it too. */}
        {head?.help && (
          <div class="c-who">
            <button type="button" class="c-faces" aria-label={props.staff ? "Who is in this thread" : "இதில் உள்ளவர்கள்"} onClick={() => crowd()}>
              {faces.slice(0, 5).map((a) => (
                <Avatar key={a.id} name={a.n} size="s" pic={picOf(a.pic)} />
              ))}
              {faces.length > 5 && <i>+{faces.length - 5}</i>}
            </button>
            <button type="button" class="c-add" aria-label={props.staff ? "Add a student" : "நண்பரைச் சேர்"} disabled={!!head.help.one} onClick={() => crowd(true)}>
              <Icon name="plus" size={16} />
            </button>
            <span class="f-sp" />
            <button type="button" class="c-add c-moon" aria-label={dark ? "Light mode" : "Dark mode"} aria-pressed={dark} onClick={() => (buzz(), setDark(!dark))}>
              <Icon name={dark ? "sun" : "moon"} size={17} />
            </button>
          </div>
        )}
      </header>
      {!head && <Waiting />}
      {!head && (err || slow) && (
        <p class="f-lead f-center-t c-slow">
          {err ?? (props.staff ? "Slow connection… still trying." : "இணையம் மெதுவாக உள்ளது… மீண்டும் முயல்கிறது.")}
        </p>
      )}
      {head && (
        <>
          {head.k === "h" && head.help && (
            <HelpTop
              id={props.id}
              help={head.help}
              staff={props.staff}
              onChange={() => void load(true)}
              onMate={props.onMate}
              onPhoto={() => showSheet((close) => <AskSheet unitId={head.help!.unitId} q={head.help!.q} onClose={close} onDone={() => (close(), void load(true))} />)}
              talk={parts.talk}
              onParts={parts.onParts}
              after={parts.after}
            />
          )}
          {(head.k === "d" || head.help?.one) && !head.look && <p class="c-safe">🛡️ {props.staff ? "The owner can read private chats (the students are told)." : "ARISTORA பாதுகாப்புக்காக chats ஐப் பார்க்கலாம். நல்ல வார்த்தைகள் மட்டும்."}</p>}
          {more && (
            <button type="button" class="f-btn white c-more" onClick={() => void earlier()}>
              ↑ Earlier
            </button>
          )}
          {head.k !== "h" &&
            (!msgs.length ? (
              <div class="f-talk-none">
                <Owl mood="wave" class="tiny" still />
                <p>{head.k === "g" ? (props.staff ? "Nobody has written yet: say hello." : "இன்னும் யாரும் எழுதவில்லை. முதலில் நீ: வணக்கம் சொல்! 👋") : props.staff ? "Say hello." : "வணக்கம் சொல் 👋"}</p>
              </div>
            ) : (
              <ol class="f-msgs c-msgs">
                {msgs.flatMap((m, i) => {
                  const prev = msgs[i - 1];
                  const out = [];
                  if (!prev || dayNo(prev.at) !== dayNo(m.at)) out.push(<li key={`d${m.at}`} class="c-day"><span>{dayWords(m.at)}</span></li>);
                  out.push(bubble(m, prev));
                  return out;
                })}
              </ol>
            ))}
          {head.can.write ? (
            <WriteBar
              max={CHAT_MAX}
              hint={(head.k === "h" && parts.hint) || (props.staff ? "Write…" : "எழுது…")}
              top={head.k === "h" ? parts.top : undefined}
              photos={head.can.photos}
              re={re}
              onUnRe={() => setRe(null)}
              people={head.k === "g" ? people : undefined}
              onAt={head.k === "g" ? askMembers : undefined}
              onSend={send}
              fast
              voice={head.k === "h" && !head.hl ? voice : undefined}
              pickRef={photo}
            />
          ) : (
            <p class="c-cant">{head.look ? "👁 Only the two of them write here." : (head.can.why ?? "இங்கே இப்போது எழுத முடியாது.")}</p>
          )}
        </>
      )}
    </div>
  );
}

/** The Members page: teachers, then every student by grade; 💬 where his rule allows; a student's name: his profile. */
export function PeopleScreen(props: { staff: boolean; /** Inside the Chat tab (12 Nov 2026): no header of its own. */ bare?: boolean; onBack: () => void; onRoom: (id: string) => void; onMate: (id: string) => void }) {
  const [d, setD] = useState<ChatPeople | null>(() => keep<ChatPeople>("chatPeople"));
  const [find, setFind] = useState("");
  const [g, setG] = useState<number | "t" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    query("chat:people").then(
      (x) => {
        keep("chatPeople", x);
        setD((shown) => sameOr(shown, x as ChatPeople));
      },
      (e) => toast(problemWords(e), true),
    );
  }, []);
  const f = find.trim().toLowerCase();
  const fits = (p: ChatPerson) => !f || p.n.toLowerCase().includes(f);
  const tch = (d?.tch ?? []).filter((p) => (g === null || g === "t") && fits(p));
  const st = g === "t" ? [] : (d?.st ?? []).filter((p) => (g === null || g === p.g) && fits(p));
  usePics([...tch, ...st].slice(0, 80).map((p) => p.pic));
  const open = async (p: ChatPerson) => {
    if (busy) return;
    setBusy(p.w);
    buzz();
    try {
      const r = (await mutation("chat:dm", { to: p.w })) as { id: string };
      props.onRoom(r.id);
    } catch (e) {
      toast(problemWords(e), true);
    } finally {
      setBusy(null);
    }
  };
  const person = (p: ChatPerson) => (
    <li key={p.w} class={p.me ? "me" : ""}>
      <button type="button" class="c-pp" disabled={!p.w.startsWith("s:")} onClick={() => props.onMate(p.w.slice(2))}>
        <Avatar name={p.n} size="s" pic={picOf(p.pic)} />
        <b>{p.n}</b>
        {p.tch ? <i class="f-msg-tag">ஆசிரியர்</i> : p.g !== undefined ? <i class="f-gchip">{p.g}</i> : null}
        {p.me && <i class="c-you">நீ</i>}
      </button>
      {p.m && !p.me ? (
        <button type="button" class="c-dm" aria-label={`Message ${p.n}`} disabled={busy === p.w} onClick={() => void open(p)}>
          {busy === p.w ? "…" : "💬"}
        </button>
      ) : null}
    </li>
  );
  return (
    <div class={props.bare ? "c-ppl" : "c-scr"}>
      {!props.bare && (
        <header class="f-hero us">
          <div class="f-toprow">
            <button type="button" class="f-round on-brand" aria-label="Back" onClick={props.onBack}>
              <Icon name="back" size={20} />
            </button>
            <b class="f-ut-h">
              👥 Members {d ? <small>{d.tch.length + d.st.length}</small> : null}
            </b>
          </div>
        </header>
      )}
      {!props.staff && d && (
        <p class="c-rule">
          {d.sex === "b"
            ? "💬 நீ ஆசிரியர்களுடனும் மற்ற மாணவர்களுடனும் (ஆண்கள்) message செய்யலாம்: எந்த grade ஆனாலும்."
            : d.sex === "g"
              ? "💬 நீ ஆசிரியர்களுடனும் மற்ற மாணவிகளுடனும் message செய்யலாம்: எந்த grade ஆனாலும்."
              : "💬 இப்போது ஆசிரியர்களுடன் மட்டும் message செய்யலாம். (ARISTORA உன் விவரத்தைச் சேர்த்ததும் நண்பர்களுடனும்.)"}
        </p>
      )}
      <div class="c-find">
        <input type="search" placeholder={props.staff ? "Find a name" : "பெயரைத் தேடு"} aria-label="Find a name" value={find} onInput={(e) => setFind((e.target as HTMLInputElement).value)} />
      </div>
      <div class="c-chips" role="group" aria-label="Who">
        <button type="button" class={g === null ? "on" : ""} onClick={() => setG(null)}>
          All
        </button>
        <button type="button" class={g === "t" ? "on" : ""} onClick={() => setG("t")}>
          ஆசிரியர்
        </button>
        {GRADES.map((x) => (
          <button key={x} type="button" class={g === x ? "on" : ""} onClick={() => setG(x)}>
            {x}
          </button>
        ))}
      </div>
      {!d ? (
        <Waiting />
      ) : (
        <ul class="c-people">
          {tch.length > 0 && <li class="c-ph">ஆசிரியர்கள்</li>}
          {tch.map(person)}
          {st.flatMap((p, i) => [...(i === 0 || st[i - 1].g !== p.g ? [<li key={`g${p.g}`} class="c-ph">Grade {p.g ?? "?"}</li>] : []), person(p)])}
        </ul>
      )}
    </div>
  );
}

/** A teacher (the Community tick) makes or changes a group: name, emoji, grades, students picked, who writes. */
function GroupSheet(props: { id?: string; onClose: () => void; onDone: (id: string) => void }) {
  const [name, setName] = useState("");
  const [emo, setEmo] = useState(GROUP_EMOJIS[0]);
  const [gs, setGs] = useState<number[]>([]);
  const [sids, setSids] = useState<{ id: string; n: string; g?: number }[]>([]);
  const [ro, setRo] = useState(false);
  const [gg, setGg] = useState<number | undefined>(undefined);
  const [find, setFind] = useState("");
  const [all, setAll] = useState<ChatPerson[]>([]);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    query("chat:people").then((x) => setAll((x as ChatPeople).st), () => {});
    if (props.id)
      query("chat:tgroupInfo", { id: props.id }).then(
        (x) => {
          const i = x as { name: string; emo: string; gs: number[]; sids: { id: string; n: string; g?: number }[]; ro: boolean; gg?: number };
          setName(i.name);
          if (i.emo) setEmo(i.emo);
          setGs(i.gs);
          setSids(i.sids);
          setRo(i.ro);
          setGg(i.gg);
        },
        (e) => toast(problemWords(e), true),
      );
  }, []);
  const f = find.trim().toLowerCase();
  const found = f ? all.filter((p) => p.n.toLowerCase().includes(f) && !sids.some((s) => `s:${s.id}` === p.w)).slice(0, 6) : [];
  const save = async () => {
    setBusy(true);
    try {
      const r = (await mutation("chat:tgroup", { ...(props.id ? { id: props.id } : {}), name, emo, gs, sids: sids.map((s) => s.id), ro })) as { id: string };
      sound("send");
      toast(props.id ? "Saved." : "👥 Group made: its students see it now.");
      props.onClose();
      props.onDone(r.id);
    } catch (e) {
      toast(problemWords(e), true);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!sure) return setSure(true);
    try {
      await mutation("chat:tgroupDrop", { id: props.id });
      toast("Removed.");
      props.onClose();
      props.onDone("");
    } catch (e) {
      toast(problemWords(e), true);
    }
  };
  return (
    <Sheet title={props.id ? (gg !== undefined ? `Grade ${gg}'s group` : "Change the group") : "👥 New group"} sub="Every teacher is in every group. Students see the groups of their grade and the ones they are picked for." onClose={props.onClose} class="c-gsheet">
      {gg === undefined && <input class="c-gname" maxLength={40} placeholder="Name: O/L doubts, Grade 11 algebra…" aria-label="Name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />}
      <div class="c-emos" role="group" aria-label="Emoji">
        {GROUP_EMOJIS.map((e) => (
          <button key={e} type="button" class={emo === e ? "on" : ""} onClick={() => setEmo(e)}>
            {e}
          </button>
        ))}
      </div>
      {gg === undefined && (
        <>
          <p class="c-lab">Grades in it</p>
          <div class="c-chips">
            {GRADES.map((x) => (
              <button key={x} type="button" class={gs.includes(x) ? "on" : ""} onClick={() => setGs(gs.includes(x) ? gs.filter((y) => y !== x) : [...gs, x].sort((a, b) => a - b))}>
                {x}
              </button>
            ))}
          </div>
          <p class="c-lab">And these students</p>
          <div class="c-picked">
            {sids.map((s) => (
              <button key={s.id} type="button" onClick={() => setSids(sids.filter((x) => x.id !== s.id))}>
                {s.n} ✕
              </button>
            ))}
          </div>
          <input type="search" class="c-gname" placeholder="Add a student: type a name" aria-label="Add a student" value={find} onInput={(e) => setFind((e.target as HTMLInputElement).value)} />
          {found.length > 0 && (
            <ul class="c-found">
              {found.map((p) => (
                <li key={p.w}>
                  <button
                    type="button"
                    onClick={() => {
                      setSids([...sids, { id: p.w.slice(2), n: p.n, ...(p.g !== undefined ? { g: p.g } : {}) }]);
                      setFind("");
                    }}
                  >
                    + {p.n} {p.g !== undefined && <i class="f-gchip">{p.g}</i>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <label class="c-ro-l">
        <input type="checkbox" checked={ro} onChange={(e) => setRo((e.target as HTMLInputElement).checked)} />
        <span>📣 Only teachers write (students read and react)</span>
      </label>
      <div class="f-ur-two">
        <button type="button" class="f-btn go" disabled={busy || (gg === undefined && (!name.trim() || (!gs.length && !sids.length)))} onClick={() => void save()}>
          {props.id ? "Save" : "Make the group"}
        </button>
        {props.id && gg === undefined && (
          <button type="button" class="f-btn white" onClick={() => void remove()}>
            {sure ? "Remove it and its messages?" : "Remove"}
          </button>
        )}
      </div>
    </Sheet>
  );
}
