// A line of Us as a card (the family app's us.tsx Card, native): who it is from (the owl for its own lines, a teacher,
// a student; never who asked a doubt), what it is and when, a gold banner for a Stage or days in a row, its words and
// photos, its state (his answer, a 💡 waiting), and its footer: the one tap the moment asks for (🎂 👋 👏 🙏; "உனக்கு" on
// his own), 💬 the talk's count (🔒 on a question he hasn't answered), the faces of who wrote last, the teachers who
// cheered, and the button it asks for (✍️ Answer, 💬 Help, ▶ இன்று நானும்). A tap anywhere opens the line.

import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { UsItem } from "../../../convex/lib/us";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { ago, gradesWords, MONTH } from "./logic";
import { Face, GChip, tick } from "./parts";
import { Pics } from "./Pics";
import { OwlMark } from "./Room";

/** A shout-out's reason, in his words (convex/lib/us.ts SHOUT_WHY: the phone keeps its own copy). */
const WHY_TA: Record<string, string> = {
  try: "எப்போதும் விடாமுயற்சி!",
  help: "நண்பருக்கு உதவினார்!",
  work: "அழகான, தெளிவான working!",
  up: "பெரிய முன்னேற்றம்!",
  focus: "வகுப்பில் முழுக் கவனம்!",
  ask: "அருமையான கேள்வி கேட்டார்!",
};
/** What a line asks for: its button. */
const ASK: Partial<Record<UsItem["k"], string>> = { bday: "🎂", home1: "👋", back: "👋", post: "🙏" };
/** The small mark on a line's picture. */
export const MARK: Record<UsItem["k"], string> = {
  bday: "🎂",
  home1: "🏠",
  back: "👋",
  stage: "🏁",
  flame: "🔥",
  up: "🚀",
  champs: "👑",
  count: "🔥",
  post: "📣",
  shout: "🌟",
  ask: "🙋",
  learn: "💡",
  rank: "🎖️",
  lgup: "⬆️",
  upm: "📈",
  gift: "🎁",
  goat: "🏅",
};
/** What a line is, in a word or two (under the name). */
const KIND: Record<UsItem["k"], string> = {
  bday: "பிறந்தநாள்",
  home1: "வீட்டிலிருந்து முதல் Level",
  back: "மீண்டும் வகுப்பில்",
  stage: "Stage முடிவு",
  flame: "தொடர்ந்து கற்றல்",
  up: "Most improved",
  champs: "Champions",
  count: "கற்றவர்கள்",
  post: "அறிவிப்பு",
  shout: "Shout-out",
  ask: "சந்தேகம்",
  learn: "நான் கற்றது",
  rank: "புதிய தரம்",
  lgup: "லீக் முன்னேற்றம்",
  upm: "மாத முன்னேற்றம்",
  gift: "ARISTORA பரிசு",
  goat: "GOAT",
};
/** A doubt's people (usPost.tsx AUD). */
export const AUD: Record<string, string> = { t: "ஆசிரியர்கள்", s: "மூத்த மாணவர்கள்", ts: "ஆசிரியர்கள் + மூத்தவர்கள்" };
/** The lines the owl writes by itself: the owl is their author. */
const BY_OWL = new Set<UsItem["k"]>(["bday", "home1", "back", "stage", "flame", "up", "champs", "count", "upm", "gift", "goat"]);
export const OWL_NAME = "ஆந்தை";
export const byOwl = (m: Pick<UsItem, "k">) => BY_OWL.has(m.k);

type Name = (id: string | undefined, n: string) => React.ReactNode;

/** A line's words (Tamil), with each student's name a tap to his profile. */
function say(m: UsItem, name: Name): React.ReactNode {
  const n = m.n ? name(m.sid, m.n) : null;
  const people = (m.ppl ?? []).map((p, i) => (
    <Text key={p.sid}>
      {i > 0 ? ", " : ""}
      {m.k === "champs" && !p.l ? (p.a ? "🏆 " : "👑 ") : ""}
      {name(p.sid, p.n)}
      {p.g !== undefined ? ` (${p.g})` : ""}
    </Text>
  ));
  switch (m.k) {
    case "bday":
      return <>இன்று {n} இன் பிறந்தநாள்! வாழ்த்துவோம்.</>;
    case "home1":
      return <>{n} வீட்டிலிருந்தும் கற்கத் தொடங்கினார்: phone இல் முதல் Level! வரவேற்போம்.</>;
    case "back":
      return <>{n} மீண்டும் வகுப்புக்கு வந்துவிட்டார்! வரவேற்போம்.</>;
    case "stage":
      return <>{n} இந்த Stage ஐ முழுவதும் முடித்தார்! பாராட்டுவோம்.</>;
    case "flame":
      return <>{n} தொடர்ந்து {m.x} நாட்கள் கற்றார்! பாராட்டுவோம்.</>;
    case "up":
      return <>இந்த வாரம் மிக அதிகம் முன்னேறியவர்கள் 🚀 {"\n"}{people}</>;
    case "champs":
      return (
        <>
          {m.x ? `கடந்த வாரம் ஒவ்வொரு grade இலும் முதலிடம் 👑 +${m.x} coins` : m.ppl?.some((p) => p.l) ? "கடந்த வார லீக் வெற்றியாளர்கள் 🏆" : "கடந்த வார champions 👑"}
          {"\n"}
          {people}
        </>
      );
    case "goat":
      return <>புதிய GOAT! 🏅 எல்லா grade இலும் அதிக XP{"\n"}{people} இப்போது ARISTORA வின் Greatest of all time. யார் முந்துவார்?</>;
    case "upm":
      return <>{m.x !== undefined ? `${MONTH[new Date(m.x + 330 * 60_000).getUTCMonth()]} மாதம்` : "கடந்த மாதம்"} மிக அதிகம் முன்னேறியவர்கள் 📈{"\n"}{people}</>;
    case "gift":
      return <>🎁 ARISTORA வின் பரிசு{m.t ? `: ${m.t}` : ""}{"\n"}{people}</>;
    case "count":
      return <>நேற்று {m.x} பேர் கற்றார்கள். இன்று இன்னும் அதிகம் பேர்?</>;
    case "shout":
      return <>{n} {WHY_TA[m.t ?? ""] ?? ""}</>;
    case "post":
    case "ask":
    case "learn":
      return m.t ?? null;
    default:
      return null;
  }
}

/** Who a card is from: the owl, a teacher, a student (a doubt's asker is never named to students). */
function who(m: UsItem): string {
  if (byOwl(m)) return OWL_NAME;
  if (m.k === "post" || m.k === "shout") return `${m.by ?? ""} ஆசிரியர்`;
  if (m.k === "ask") return m.mine ? "உன் சந்தேகம்" : m.n ?? `Grade ${m.g ?? "?"} மாணவர்`;
  return m.n ?? OWL_NAME;
}

/** What it is and when ("🏁 Stage முடிவு · 2h", "❓ கேள்வி · Grade 8 · now"). */
function what(m: UsItem): string {
  const kind = m.spot ? "🔍 தவறைக் கண்டுபிடி" : m.qn ? "❓ கேள்வி" : m.k === "post" ? `📣 ${gradesWords(m.gs)}` : m.k === "ask" ? `🙋 ${AUD[m.aud ?? "t"]}` : `${MARK[m.k]} ${KIND[m.k]}`;
  return `${m.pin ? "📌 " : ""}${kind}${m.qn && m.gs ? ` · ${gradesWords(m.gs)}` : ""} · ${ago(m.at)}`;
}

/** The line's own state on a question, a doubt or a 💡 post. */
function state(m: UsItem): { t: string; tone: "ok" | "wait" | "no" | "plain" } | null {
  if (m.qn) {
    const n = m.an ?? 0;
    if (m.my === "ok") return { t: "✓ உன் விடை சரி!", tone: "ok" };
    if (m.my === "no") return { t: "உன் விடை பார்க்கப்பட்டது", tone: "plain" };
    if (m.my === "w") return { t: "⏳ உன் விடை போனது", tone: "wait" };
    return { t: n ? `${n} பேர் விடை அனுப்பினார்கள்` : "முதல் விடை உன்னுடையதா?", tone: "plain" };
  }
  if (m.k === "learn" && m.mine) {
    if (m.lst === "w") return { t: "⏳ ஆசிரியர் ✓ கொடுத்ததும் எல்லோருக்கும் தெரியும்", tone: "wait" };
    if (m.lst === "no") return { t: `இந்த முறை இல்லை${m.note ? `: ${m.note}` : ""}`, tone: "no" };
  }
  if (m.k === "learn" && m.lst === "ok" && m.by) return { t: `✓ ${m.by} ஆசிரியர் காட்டினார்`, tone: "ok" };
  return null;
}

type Props = {
  m: UsItem;
  fresh: boolean;
  /** He already cheered it on this phone. */
  done: boolean;
  onClap: () => void;
  onPlay: () => void;
  onMate: (id: string) => void;
  onOpen: () => void;
};

export const Card = memo(function Card({ m, fresh, done, onClap, onPlay, onMate, onOpen }: Props) {
  const ask = ASK[m.k] ?? "👏";
  const talkN = m.k === "ask" ? (m.an ?? 0) : (m.cm ?? 0);
  const locked = !!m.qn && !m.my;
  const go = m.qn ? (m.my ? null : m.spot ? "🔍 கண்டுபிடி" : "✍️ Answer") : m.k === "ask" ? (m.mine ? null : "💬 Help") : m.k === "count" ? "▶ இன்று நானும்" : null;
  const st = state(m);
  const owl = byOwl(m);
  const teacher = m.k === "post" || m.k === "shout";
  const name: Name = (id, n) => (
    <Text key={`${id}${n}`} style={{ fontFamily: FONT, fontWeight: W.heavy, color: C.brand }} onPress={id ? () => (tick(), onMate(id)) : undefined}>
      {n}
    </Text>
  );
  const words = m.spot ? null : say(m, name);
  return (
    <Pressable testID={`card-${m.id}`} accessibilityRole="button" accessibilityLabel={`${who(m)}: ${KIND[m.k]}`} onPress={() => (tick(), onOpen())} style={[s.card, m.mine && s.mine, m.pin && s.pin]}>
      <View style={s.head}>
        <View>
          {owl ? (
            <View style={s.owl}>
              <OwlMark size={34} />
            </View>
          ) : teacher ? (
            <Face name={m.by ?? "?"} pic={m.bp} size={42} tch />
          ) : m.n ? (
            <Pressable disabled={!m.sid} onPress={() => m.sid && (tick(), onMate(m.sid))}>
              <Face name={m.n} pic={m.pic} size={42} />
            </Pressable>
          ) : (
            <View style={s.emo}>
              <Txt size={22}>{m.k === "ask" ? "🙋" : "🦉"}</Txt>
            </View>
          )}
          {(teacher || (!owl && !!m.n)) && (
            <View style={s.mark}>
              <Txt size={11}>{m.spot ? "🔍" : m.qn ? "❓" : MARK[m.k]}</Txt>
            </View>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={s.whoRow}>
            <Txt w="heavy" size={15} color={owl ? C.brand : C.ink} numberOfLines={1} style={{ flexShrink: 1 }}>
              {who(m)}
            </Txt>
            {!owl && !teacher && m.g !== undefined && m.n && <GChip g={m.g} />}
          </View>
          <Txt size={12} color={C.ink3} numberOfLines={1}>
            {what(m)}
          </Txt>
        </View>
        {fresh && <View style={s.new} accessibilityLabel="New" />}
      </View>
      {(m.k === "stage" || m.k === "flame") && (
        <View style={s.win}>
          <Txt w="heavy" size={20} color={C.goldInk}>
            {m.k === "stage" ? `🏁 Stage ${m.x ?? ""}` : `🔥 ${m.x}`}
          </Txt>
          <Txt w="semi" size={13} color={C.goldInk} numberOfLines={1} style={{ flexShrink: 1 }}>
            {m.k === "stage" ? m.t : "நாட்கள்"}
          </Txt>
        </View>
      )}
      {m.spot ? (
        <View style={{ gap: 6 }}>
          {!!m.t && <Txt size={15}>{m.t}</Txt>}
          {m.sq && (m.sq.t || m.sq.ph) && (
            <View style={s.spot}>
              <Txt w="bold" size={13} color={C.ink2}>
                ❓ கேள்வி
              </Txt>
              {!!m.sq.t && <Txt size={14.5}>{m.sq.t}</Txt>}
              {m.sq.ph && <Pics ph={m.sq.ph} max={260} />}
            </View>
          )}
          <View style={s.spot}>
            <Txt w="bold" size={13} color={C.ink2}>
              📝 ஒரு மாணவரின் விடை
            </Txt>
            {!!m.sw && <Txt size={14.5}>{m.sw}</Txt>}
            {m.ph && <Pics ph={m.ph} max={260} />}
          </View>
        </View>
      ) : (
        <>
          {words !== null && words !== undefined && (
            <Text allowFontScaling={false} style={s.words}>
              {words}
            </Text>
          )}
          {m.ph && <Pics ph={m.ph} max={280} />}
        </>
      )}
      {st && (
        <Txt w="bold" size={13} color={st.tone === "ok" ? C.rightInk : st.tone === "no" ? C.wrongInk : st.tone === "wait" ? C.goldInk : C.ink2} style={s.state}>
          {st.t}
        </Txt>
      )}
      <View style={s.foot}>
        {m.k === "count" || m.k === "ask" || m.qn ? null : m.mine ? (
          <View style={s.you} accessibilityLabel={`${m.c} cheered`}>
            <Txt w="bold" size={12} color={C.goldInk}>
              உனக்கு
            </Txt>
            <Txt w="heavy" size={14} color={C.goldInk}>
              {m.c > 0 ? `${ask} ${m.c}` : MARK[m.k]}
            </Txt>
          </View>
        ) : (
          <Pressable testID={`clap-${m.id}`} accessibilityRole="button" accessibilityLabel={`${ask} ${m.c}`} accessibilityState={{ selected: done }} onPress={() => onClap()} style={[s.clap, done && s.clapDone]}>
            <Txt size={17}>{ask}</Txt>
            {m.c > 0 && (
              <Txt w="heavy" size={14} color={done ? C.brand : C.ink2}>
                {m.c}
              </Txt>
            )}
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={`Talk: ${talkN}`} onPress={() => (tick(), onOpen())} style={s.talk}>
          <Icon name={locked ? "lock" : "chat"} size={17} color={C.ink2} />
          {talkN > 0 && (
            <Txt w="bold" size={13.5} color={C.ink2}>
              {talkN}
            </Txt>
          )}
        </Pressable>
        {!locked && !!m.lp?.length && (
          <View style={s.faces}>
            {m.lp.slice(0, 3).map((p, i) => (
              <View key={i} style={[s.faceWrap, { marginLeft: i ? -8 : 0 }]}>
                <Face name={p.n} pic={p.pic} size={22} tch={p.tch} />
              </View>
            ))}
          </View>
        )}
        {m.tc?.length ? (
          <Txt size={11.5} color={C.ink2} numberOfLines={1} style={{ flexShrink: 1 }}>
            👏 {m.tc.map((x) => `${x} ஆசிரியர்`).join(", ")}
          </Txt>
        ) : null}
        <View style={{ flex: 1 }} />
        {go && (
          <Pressable accessibilityRole="button" accessibilityLabel={go} onPress={() => (tick(), m.k === "count" ? onPlay() : onOpen())} style={[s.go, m.k === "count" && s.goGold]}>
            <Txt w="heavy" size={13} color={m.k === "count" ? C.goldInk : "#ffffff"}>
              {go}
            </Txt>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  card: { marginHorizontal: 10, marginTop: 10, padding: 12, borderRadius: 20, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, gap: 8 },
  mine: { borderColor: C.gold, backgroundColor: "#fffdf5" },
  pin: { borderColor: C.brandMid },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  owl: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  emo: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  mark: { position: "absolute", right: -4, bottom: -3, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", paddingHorizontal: 2 },
  whoRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  new: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.brand },
  win: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: C.goldSoft },
  words: { fontFamily: FONT, fontWeight: W.body, fontSize: 15, lineHeight: 22, color: C.ink },
  spot: { padding: 10, borderRadius: 14, backgroundColor: C.bg, gap: 4 },
  state: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: C.bg, overflow: "hidden" },
  foot: { flexDirection: "row", alignItems: "center", gap: 8 },
  you: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 11, borderRadius: 17, backgroundColor: C.goldSoft },
  clap: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line },
  clapDone: { backgroundColor: C.brandSoft, borderColor: C.brandMid },
  talk: { flexDirection: "row", alignItems: "center", gap: 4, height: 34, paddingHorizontal: 8 },
  faces: { flexDirection: "row" },
  faceWrap: { borderRadius: 12, borderWidth: 1.5, borderColor: "#ffffff" },
  go: { height: 34, paddingHorizontal: 13, borderRadius: 17, backgroundColor: C.brand, justifyContent: "center" },
  goGold: { backgroundColor: C.gold },
});
