// A line of Us as a card (the family app's us.tsx Card, native): who it is from (the owl for its own lines, a teacher,
// a student; never who asked a doubt), what it is and when, a gold banner for a Stage or days in a row, its words and
// photos, its state (his answer, a 💡 waiting), and its footer: the one tap the moment asks for (🎂 👋 👏 🙏; "உனக்கு" on
// his own), 💬 the talk's count (🔒 on a question he hasn't answered), the faces of who wrote last, the teachers who
// cheered, and the button it asks for (✍️ Answer, 💬 Help, ▶ இன்று நானும்). A tap anywhere opens the line.

import { memo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { UsItem } from "../../../convex/lib/us";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { ago, gradesWords, MONTH } from "./logic";
import { Face, GChip, tick } from "./parts";
import { Pics } from "./Pics";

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
  return `${m.pin ? "📌 " : ""}${kind}${m.qn && m.gs ? ` • ${gradesWords(m.gs)}` : ""} • ${ago(m.at)}`;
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

/** The owl in the app's light purple, for light backgrounds (design/look-v2/png/owl-purple.png). */
const OWL_PURPLE = require("../../assets/owl-purple.png") as number;

/**
 * The card in his "Unified" look (5 Dec 2026, his screenshot: "I want this UI in the community page"): white with a
 * soft edge, the owl in a lavender circle with ✓, a big line of words, a gold box for a Stage or days in a row, an
 * outlined 💬 count and the gold button the line asks for.
 */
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
  const win = m.k === "stage" || m.k === "flame";
  const body =
    words !== null && words !== undefined ? (
      <Text allowFontScaling={false} style={[s.words, win && s.winWords]}>
        {words}
      </Text>
    ) : null;
  return (
    <Pressable testID={`card-${m.id}`} accessibilityRole="button" accessibilityLabel={`${who(m)}: ${KIND[m.k]}`} onPress={() => (tick(), onOpen())} style={[s.card, m.mine && s.mine, m.pin && s.pin]}>
      <View style={s.head}>
        <View>
          {owl ? (
            <View style={s.owl}>
              <Image source={OWL_PURPLE} style={{ width: 40, height: 40 }} resizeMode="contain" fadeDuration={0} />
            </View>
          ) : teacher ? (
            <Face name={m.by ?? "?"} pic={m.bp} size={54} tch />
          ) : m.n ? (
            <Pressable disabled={!m.sid} onPress={() => m.sid && (tick(), onMate(m.sid))}>
              <Face name={m.n} pic={m.pic} size={54} />
            </Pressable>
          ) : (
            <View style={s.owl}>
              <Txt size={24}>{m.k === "ask" ? "🙋" : "🦉"}</Txt>
            </View>
          )}
          {(teacher || (!owl && !!m.n)) && (
            <View style={s.mark}>
              <Txt size={12}>{m.spot ? "🔍" : m.qn ? "❓" : MARK[m.k]}</Txt>
            </View>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={s.whoRow}>
            <Txt w="heavy" size={18} color={owl ? C.brand : C.ink} numberOfLines={1} style={{ flexShrink: 1 }}>
              {who(m)}
            </Txt>
            {owl && (
              <View style={s.tick} accessibilityLabel="ARISTORA's owl">
                <Txt w="heavy" size={12} color={C.brand}>
                  ✓
                </Txt>
              </View>
            )}
            {!owl && !teacher && m.g !== undefined && m.n && <GChip g={m.g} />}
          </View>
          <Txt w="semi" size={13.5} color={C.ink2} numberOfLines={1}>
            {what(m)}
          </Txt>
        </View>
        {fresh && <View style={s.new} accessibilityLabel="New" />}
      </View>
      {win ? (
        <View style={s.win}>
          <View style={s.winTop}>
            <Txt w="heavy" size={18} color={C.goldInk} numberOfLines={1} style={{ flexShrink: 1 }}>
              {m.k === "stage" ? `🏁 Stage ${m.x ?? ""}` : `🔥 ${m.x} நாட்கள்`}
            </Txt>
            <View style={s.winTag}>
              <Txt w="heavy" size={11} color={C.goldInk} style={{ letterSpacing: 1 }}>
                {m.k === "stage" ? "COMPLETED" : "IN A ROW"}
              </Txt>
            </View>
          </View>
          {m.k === "stage" && !!m.t && (
            <Txt w="bold" size={14.5} color={C.goldInk} numberOfLines={2}>
              {m.t}
            </Txt>
          )}
          {body}
        </View>
      ) : m.spot ? (
        <View style={{ gap: 6 }}>
          {!!m.t && <Txt size={16.5}>{m.t}</Txt>}
          {m.sq && (m.sq.t || m.sq.ph) && (
            <View style={s.spot}>
              <Txt w="bold" size={13} color={C.ink2}>
                ❓ கேள்வி
              </Txt>
              {!!m.sq.t && <Txt size={15}>{m.sq.t}</Txt>}
              {m.sq.ph && <Pics ph={m.sq.ph} max={260} />}
            </View>
          )}
          <View style={s.spot}>
            <Txt w="bold" size={13} color={C.ink2}>
              📝 ஒரு மாணவரின் விடை
            </Txt>
            {!!m.sw && <Txt size={15}>{m.sw}</Txt>}
            {m.ph && <Pics ph={m.ph} max={260} />}
          </View>
        </View>
      ) : (
        body
      )}
      {m.ph && !m.spot && <Pics ph={m.ph} max={290} />}
      {st && (
        <Txt w="bold" size={13.5} color={st.tone === "ok" ? C.rightInk : st.tone === "no" ? C.wrongInk : st.tone === "wait" ? C.goldInk : C.ink2} style={s.state}>
          {st.t}
        </Txt>
      )}
      <View style={s.foot}>
        {m.k === "count" || m.k === "ask" || m.qn ? null : m.mine ? (
          <View style={s.you} accessibilityLabel={`${m.c} cheered`}>
            <Txt w="bold" size={12.5} color={C.goldInk}>
              உனக்கு
            </Txt>
            <Txt w="heavy" size={15} color={C.goldInk}>
              {m.c > 0 ? `${ask} ${m.c}` : MARK[m.k]}
            </Txt>
          </View>
        ) : (
          <Pressable testID={`clap-${m.id}`} accessibilityRole="button" accessibilityLabel={`${ask} ${m.c}`} accessibilityState={{ selected: done }} onPress={() => onClap()} style={[s.pill, done && s.pillDone]}>
            <Txt size={18}>{ask}</Txt>
            {m.c > 0 && (
              <Txt w="heavy" size={15.5} color={done ? C.brand : C.ink2}>
                {m.c}
              </Txt>
            )}
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={`Talk: ${talkN}`} onPress={() => (tick(), onOpen())} style={s.pill}>
          <Icon name={locked ? "lock" : "chat"} size={19} color={C.ink2} />
          {talkN > 0 && (
            <Txt w="heavy" size={15.5} color={C.ink2}>
              {talkN}
            </Txt>
          )}
        </Pressable>
        {!locked && !!m.lp?.length && (
          <View style={s.faces}>
            {m.lp.slice(0, 3).map((p, i) => (
              <View key={i} style={[s.faceWrap, { marginLeft: i ? -9 : 0 }]}>
                <Face name={p.n} pic={p.pic} size={26} tch={p.tch} />
              </View>
            ))}
          </View>
        )}
        <View style={{ flex: 1 }} />
        {go && (
          <Pressable accessibilityRole="button" accessibilityLabel={go} onPress={() => (tick(), m.k === "count" ? onPlay() : onOpen())} style={s.goWrap}>
            <View style={[s.goEdge, m.k !== "count" && { backgroundColor: C.brand3 }]} />
            <View style={[s.go, m.k !== "count" && { backgroundColor: C.brand }]}>
              <Txt w="heavy" size={15.5} color={m.k === "count" ? C.goldInk : "#ffffff"} numberOfLines={1}>
                {go}
              </Txt>
            </View>
          </Pressable>
        )}
      </View>
      {!!m.tc?.length && (
        <Txt size={12.5} color={C.ink2} numberOfLines={1}>
          👏 {m.tc.map((x) => `${x} ஆசிரியர்`).join(", ")}
        </Txt>
      )}
    </Pressable>
  );
});

const s = StyleSheet.create({
  card: { marginHorizontal: 14, marginTop: 14, padding: 16, borderRadius: 26, backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#ebe9f5", gap: 10 },
  mine: { borderColor: C.gold, backgroundColor: "#fffdf5" },
  pin: { borderColor: C.brandMid },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  owl: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  mark: { position: "absolute", right: -4, bottom: -3, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", paddingHorizontal: 2 },
  whoRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  new: { width: 11, height: 11, borderRadius: 6, backgroundColor: C.brand },
  words: { fontFamily: FONT, fontWeight: W.body, fontSize: 17, lineHeight: 26, color: C.ink },
  winWords: { fontSize: 16, lineHeight: 24 },
  win: { padding: 14, borderRadius: 20, backgroundColor: "#fffaeb", borderWidth: 1.5, borderColor: "#f5dc95", gap: 6 },
  winTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  winTag: { marginLeft: "auto", paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: C.goldSoft, borderWidth: 1, borderColor: "#f5dc95", justifyContent: "center" },
  spot: { padding: 10, borderRadius: 14, backgroundColor: C.bg, gap: 4 },
  state: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: C.bg, overflow: "hidden" },
  foot: { flexDirection: "row", alignItems: "center", gap: 8 },
  you: { flexDirection: "row", alignItems: "center", gap: 5, height: 42, paddingHorizontal: 14, borderRadius: 21, backgroundColor: C.goldSoft },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, height: 42, paddingHorizontal: 14, borderRadius: 21, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: "#e7e5f1" },
  pillDone: { backgroundColor: C.brandSoft, borderColor: C.brandMid },
  faces: { flexDirection: "row" },
  faceWrap: { borderRadius: 14, borderWidth: 1.5, borderColor: "#ffffff" },
  goWrap: { height: 48, flexShrink: 1 },
  goEdge: { position: "absolute", left: 0, right: 0, top: 4, height: 44, borderRadius: 22, backgroundColor: C.gold3d },
  go: { height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
});
