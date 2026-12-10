// A line of Us as a card: the family app's us.tsx Card, natively and to its measure (5 Dec 2026, his two screenshots:
// "previous one is perfect ... build exactly like previous"; the sizes are usStyle.ts's, in the same units): who it is
// from (the owl in the line's mood, a teacher, a student; never who asked a doubt), what it is and when, a gold banner
// for a Stage or days in a row, its words (the owl's about a student with his face first), its photos, its state (his
// answer, a 💡 waiting), and its foot: the one tap the moment asks for (🎂 👋 👏 🙏; "உனக்கு" on his own), 💬 the talk's
// count (🔒 on a question he hasn't answered), the faces of who wrote last, the teachers who cheered, and the button it
// asks for (✍️ Answer, 💬 Help, ▶ இன்று நானும்). A tap anywhere opens the line.

import { memo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { UsItem } from "../../../convex/lib/us";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { ago, gradesWords, MONTH } from "./logic";
import { Face, tick } from "./parts";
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
export const KIND: Record<UsItem["k"], string> = {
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
export const OWL_NAME = "Aristoo";
export const byOwl = (m: Pick<UsItem, "k">) => BY_OWL.has(m.k);

type Mate = (id: string) => void;

/** The owl's face in each of its lines' moods: the family app's OwlFace (its owl, its circle), drawn once as pictures. */
const OWL_FACES = {
  cheer: require("../../assets/us/owl-cheer.png") as number,
  party: require("../../assets/us/owl-party.png") as number,
  star: require("../../assets/us/owl-star.png") as number,
  wave: require("../../assets/us/owl-wave.png") as number,
  cool: require("../../assets/us/owl-cool.png") as number,
  strong: require("../../assets/us/owl-strong.png") as number,
};
/** us.tsx OWL_MOOD (champ and happy draw as cheer: the same eyes at this size). */
const OWL_MOOD: Partial<Record<UsItem["k"], keyof typeof OWL_FACES>> = {
  bday: "party",
  home1: "star",
  back: "wave",
  stage: "cheer",
  flame: "cool",
  up: "strong",
  champs: "cheer",
  count: "cheer",
  upm: "strong",
  gift: "party",
  goat: "cheer",
};
/** The owl's face for a line of this kind (the status viewer's big picture, 8 Dec 2026). */
export const owlFaceOf = (k: UsItem["k"]): number => OWL_FACES[OWL_MOOD[k] ?? "cheer"];

/** A student's name: a tap opens his profile; his grade beside it. */
function Name({ id, n, g, onMate }: { id?: string; n: string; g?: number; onMate: Mate }) {
  return (
    <>
      <Text style={[s.name, !!id && { color: C.brand2 }]} onPress={id ? () => (tick(), onMate(id)) : undefined} suppressHighlighting>
        {n}
      </Text>
      {g !== undefined && (
        <Text style={s.gchip}>
          {" "}
          {g}
          {" "}
        </Text>
      )}
    </>
  );
}

/** Several students in one line (the champions, the most improved), each a tap to his profile. */
function People({ m, onMate }: { m: UsItem; onMate: Mate }) {
  return (
    <>
      {(m.ppl ?? []).map((p, i) => (
        <Text key={p.sid}>
          {i > 0 ? ", " : ""}
          {m.k === "champs" && !p.l ? (p.a ? "🏆 " : "👑 ") : ""}
          <Name id={p.sid} n={p.n} g={p.g} onMate={onMate} />
        </Text>
      ))}
    </>
  );
}

/** A title line above the people (us.tsx f-us-by). */
const By = ({ t }: { t: string }) => <Text style={s.by}>{`${t}\n`}</Text>;

/** A line's words (Tamil), as the family app's say(). */
function say(m: UsItem, onMate: Mate): React.ReactNode {
  const n = m.n ? <Name id={m.sid} n={m.n} onMate={onMate} /> : null;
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
      return (
        <>
          <By t="இந்த வாரம் மிக அதிகம் முன்னேறியவர்கள் 🚀" />
          <People m={m} onMate={onMate} />
        </>
      );
    case "champs":
      return (
        <>
          <By t={m.x ? `கடந்த வாரம் ஒவ்வொரு grade இலும் முதலிடம் 👑 +${m.x} coins` : m.ppl?.some((p) => p.l) ? "கடந்த வார லீக் வெற்றியாளர்கள் 🏆" : "கடந்த வார champions 👑"} />
          <People m={m} onMate={onMate} />
        </>
      );
    case "goat":
      return (
        <>
          <By t="புதிய GOAT! 🏅 எல்லா grade இலும் அதிக XP" />
          <People m={m} onMate={onMate} /> இப்போது ARISTORA வின் Greatest of all time. யார் முந்துவார்?
        </>
      );
    case "upm":
      return (
        <>
          <By t={`${m.x !== undefined ? `${MONTH[new Date(m.x + 330 * 60_000).getUTCMonth()]} மாதம்` : "கடந்த மாதம்"} மிக அதிகம் முன்னேறியவர்கள் 📈`} />
          <People m={m} onMate={onMate} />
        </>
      );
    case "gift":
      return (
        <>
          <By t={`🎁 ARISTORA வின் பரிசு${m.t ? `: ${m.t}` : ""}`} />
          <People m={m} onMate={onMate} />
        </>
      );
    case "count":
      return (
        <>
          நேற்று <Text style={{ fontWeight: W.heavy }}>{m.x}</Text> பேர் கற்றார்கள். இன்று இன்னும் அதிகம் பேர்?
        </>
      );
    case "shout":
      return (
        <>
          {n} {WHY_TA[m.t ?? ""] ?? ""}
        </>
      );
    case "post":
    case "ask":
    case "learn":
      return m.t ?? null;
    default:
      return null;
  }
}

/** Who a card is from (us.tsx Who): the owl, a teacher, a student (a doubt's asker is never named to students). */
function Who({ m, onMate }: { m: UsItem; onMate: Mate }) {
  if (byOwl(m)) return <Text style={[s.name, { color: C.brand2 }]}>{OWL_NAME}</Text>;
  if (m.k === "post" || m.k === "shout") return <Text style={s.name}>{m.by} ஆசிரியர்</Text>;
  if (m.k === "ask") {
    if (m.mine) return <Text style={s.name}>உன் சந்தேகம்</Text>;
    return m.n ? <Name id={m.sid} n={m.n} g={m.g} onMate={onMate} /> : <Text style={s.name}>Grade {m.g ?? "?"} மாணவர்</Text>;
  }
  if (m.n) return <Name id={m.sid} n={m.n} g={m.g} onMate={onMate} />;
  return <Text style={[s.name, { color: C.brand2 }]}>{OWL_NAME}</Text>;
}

/** What it is and when, under the name ("🏁 Stage முடிவு · 2h", "❓ கேள்வி · Grade 8 · now"). */
function what(m: UsItem): string {
  const kind = m.spot ? "🔍 தவறைக் கண்டுபிடி" : m.qn ? "❓ கேள்வி" : m.k === "post" ? `📣 ${gradesWords(m.gs)}` : m.k === "ask" ? `🙋 ${AUD[m.aud ?? "t"]}` : `${MARK[m.k]} ${KIND[m.k]}`;
  return `${m.pin ? "📌 " : ""}${kind}${m.qn && m.gs ? ` · ${gradesWords(m.gs)}` : ""} · ${ago(m.at)}`;
}

/** The line's own state on a question, a doubt or a 💡 post (his answer, a teacher's ✓). */
function state(m: UsItem): { t: string; c: string } | null {
  if (m.qn) {
    const n = m.an ?? 0;
    if (m.my === "ok") return { t: "✓ உன் விடை சரி!", c: C.rightInk };
    if (m.my === "no") return { t: "உன் விடை பார்க்கப்பட்டது", c: C.ink2 };
    if (m.my === "w") return { t: "⏳ உன் விடை போனது", c: C.ink2 };
    return { t: n ? `${n} பேர் விடை அனுப்பினார்கள்` : "முதல் விடை உன்னுடையதா?", c: C.ink2 };
  }
  if (m.k === "learn" && m.mine) {
    if (m.lst === "w") return { t: "⏳ ஆசிரியர் ✓ கொடுத்ததும் எல்லோருக்கும் தெரியும்", c: C.goldInk };
    if (m.lst === "no") return { t: `இந்த முறை இல்லை${m.note ? `: ${m.note}` : ""}`, c: C.wrongInk };
  }
  if (m.k === "learn" && m.lst === "ok" && m.by) return { t: `✓ ${m.by} ஆசிரியர் காட்டினார்`, c: C.rightInk };
  return null;
}

/** The card's face (us.tsx Face): the owl's in its mood, a teacher's, a student's (a tap: his profile) with the line's mark. */
function CardFace({ m, onMate }: { m: UsItem; onMate: Mate }) {
  const mood = OWL_MOOD[m.k];
  if (mood) return <Image source={OWL_FACES[mood]} style={s.face} fadeDuration={0} accessibilityLabel={OWL_NAME} />;
  const teacher = m.k === "post" || m.k === "shout";
  const person = !teacher && !!m.n;
  return (
    <View style={s.face}>
      {teacher ? (
        <Face name={m.by ?? "?"} pic={m.bp} size={FACE} />
      ) : person ? (
        <Pressable testID={`face-${m.id}`} disabled={!m.sid} onPress={() => m.sid && (tick(), onMate(m.sid))} accessibilityLabel="Profile">
          <Face name={m.n!} pic={m.pic} size={FACE} />
        </Pressable>
      ) : (
        <View style={[s.emo, m.k === "count" || m.k === "flame" ? { backgroundColor: C.flameSoft } : m.k === "champs" ? { backgroundColor: C.goldSoft } : null]}>
          <Txt size={21}>{m.k === "ask" ? "🙋" : "🦉"}</Txt>
        </View>
      )}
      {(person || teacher) && (
        <Text style={s.mark} allowFontScaling={false}>
          {m.spot ? "🔍" : m.qn ? "❓" : MARK[m.k]}
        </Text>
      )}
    </View>
  );
}

/** The gold (or flame) banner of a Stage or days in a row, its colour fading to white like the family app's. */
function Win({ m }: { m: UsItem }) {
  const flame = m.k === "flame";
  return (
    <View style={s.win}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="w" x1="0" y1="0" x2="1" y2="0.45">
            <Stop offset="0" stopColor={flame ? C.flameSoft : C.goldSoft} />
            <Stop offset="0.9" stopColor="#ffffff" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#w)" />
      </Svg>
      <Text style={[s.winT, flame && { color: C.flameInk }]} allowFontScaling={false}>
        {flame ? `🔥 ${m.x}` : `🏁 Stage ${m.x ?? ""}`}
        {"  "}
        <Text style={s.winS}>{flame ? "நாட்கள்" : m.t}</Text>
      </Text>
    </View>
  );
}

/** A line's words (us.tsx LineWords): the owl's and shout-outs' with his face first; a find-the-mistake's parts. */
export function Words({ m, onMate }: { m: UsItem; onMate: Mate }) {
  if (m.spot) {
    return (
      <View style={{ gap: 8, marginTop: 8 }}>
        {!!m.t && <Text style={s.words} allowFontScaling={false}>{m.t}</Text>}
        {m.sq && (m.sq.t || m.sq.ph) && (
          <View style={s.spot}>
            <Txt w="heavy" size={12.5} color={C.ink2}>
              ❓ கேள்வி
            </Txt>
            {!!m.sq.t && <Text style={s.spotT} allowFontScaling={false}>{m.sq.t}</Text>}
            {m.sq.ph && <Pics ph={m.sq.ph} max={260} />}
          </View>
        )}
        <View style={s.spot}>
          <Txt w="heavy" size={12.5} color={C.ink2}>
            📝 ஒரு மாணவரின் விடை
          </Txt>
          {!!m.sw && <Text style={s.spotT} allowFontScaling={false}>{m.sw}</Text>}
          {m.ph && <Pics ph={m.ph} max={260} />}
        </View>
      </View>
    );
  }
  if (m.k === "post" || m.k === "ask" || m.k === "learn") return m.t ? <Text style={s.words} allowFontScaling={false}>{m.t}</Text> : null;
  if (m.n && !m.ppl && (byOwl(m) || m.k === "shout")) {
    return (
      <View style={s.about}>
        <Pressable testID={`face-${m.id}`} disabled={!m.sid} onPress={() => m.sid && (tick(), onMate(m.sid))} accessibilityLabel="Profile">
          <Face name={m.n} pic={m.pic} size={30} />
        </Pressable>
        <Text style={[s.words, { flex: 1, marginTop: 0, paddingTop: 3 }]} allowFontScaling={false}>{say(m, onMate)}</Text>
      </View>
    );
  }
  const w = say(m, onMate);
  return w === null ? null : <Text style={s.words} allowFontScaling={false}>{w}</Text>;
}

type Props = {
  m: UsItem;
  fresh: boolean;
  /** He already cheered it on this phone. */
  done: boolean;
  onClap: () => void;
  onPlay: () => void;
  onMate: Mate;
  onOpen: () => void;
};

const FACE = 42;

export const Card = memo(function Card({ m, fresh, done, onClap, onPlay, onMate, onOpen }: Props) {
  const ask = ASK[m.k] ?? "👏";
  const talkN = m.k === "ask" ? (m.an ?? 0) : (m.cm ?? 0);
  // A question's talk opens with his answer (the server sends no faces before it).
  const locked = !!m.qn && !m.my;
  const go = m.qn ? (m.my ? null : m.spot ? "🔍 கண்டுபிடி" : "✍️ Answer") : m.k === "ask" ? (m.mine ? null : "💬 Help") : m.k === "count" ? "▶ இன்று நானும்" : null;
  const st = state(m);
  return (
    <Pressable
      testID={`card-${m.id}`}
      accessibilityRole="button"
      onPress={() => (tick(), onOpen())}
      style={({ pressed }) => [s.card, m.mine ? s.mine : m.pin ? s.pin : fresh ? s.fresh : null, pressed && { transform: [{ scale: 0.995 }] }]}
    >
      {m.mine && (
        <Svg style={[StyleSheet.absoluteFill, { borderRadius: 20 }]} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="m" x1="0" y1="0" x2="0.55" y2="1">
              <Stop offset="0.35" stopColor="#ffffff" />
              <Stop offset="1" stopColor={C.goldSoft} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" rx="18" fill="url(#m)" />
        </Svg>
      )}
      <View style={s.head}>
        <CardFace m={m} onMate={onMate} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.who} numberOfLines={2} allowFontScaling={false}>
            <Who m={m} onMate={onMate} />
          </Text>
          <Text style={s.what} numberOfLines={1} allowFontScaling={false}>
            {what(m)}
          </Text>
        </View>
        {fresh && <View style={s.newDot} accessibilityLabel="New" />}
      </View>
      {(m.k === "stage" || m.k === "flame") && <Win m={m} />}
      <Words m={m} onMate={onMate} />
      {m.ph && !m.spot && (
        <View style={{ marginTop: 8 }}>
          <Pics ph={m.ph} max={290} />
        </View>
      )}
      {st && (
        <Text style={[s.state, { color: st.c }]} allowFontScaling={false}>
          {st.t}
        </Text>
      )}
      <View style={s.foot}>
        {m.k === "count" || m.k === "ask" || m.qn ? null : m.mine ? (
          <View style={s.you} accessibilityLabel={`${m.c} cheered`}>
            <Txt w="heavy" size={11} color={C.goldInk} style={{ letterSpacing: 0.5 }}>
              உனக்கு
            </Txt>
            <Txt w="heavy" size={15} color={C.goldInk}>
              {m.c > 0 ? `${ask} ${m.c}` : MARK[m.k]}
            </Txt>
          </View>
        ) : (
          <Pressable
            testID={`clap-${m.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${ask} ${m.c}`}
            accessibilityState={{ selected: done }}
            onPress={onClap}
            style={({ pressed }) => [s.clap, done && s.clapDone, pressed && { transform: [{ scale: 0.9 }] }]}
          >
            <Txt size={18}>{ask}</Txt>
            {m.c > 0 && (
              <Txt w="heavy" size={14} color={done ? "#ffffff" : C.brand2}>
                {m.c}
              </Txt>
            )}
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={`Talk: ${talkN}`} onPress={() => (tick(), onOpen())} style={s.talk}>
          <Icon name={locked ? "lock" : "chat"} size={locked ? 16 : 18} color={C.ink2} />
          {talkN > 0 && (
            <Txt w="heavy" size={14} color={C.ink2}>
              {talkN}
            </Txt>
          )}
        </Pressable>
        {!locked && !!m.lp?.length && (
          <View style={s.faces}>
            {m.lp.slice(0, 3).map((p, i) => (
              <View key={i} style={[s.faceRing, p.tch && { borderColor: C.brandMid }, { marginLeft: i ? -8 : 0 }]}>
                <Face name={p.n} pic={p.pic} size={24} />
              </View>
            ))}
          </View>
        )}
        {m.tc?.length ? (
          <Txt w="bold" size={12} color={C.goldInk} numberOfLines={1} style={{ flexShrink: 1 }}>
            👏 {m.tc.map((x) => `${x} ஆசிரியர்`).join(", ")}
          </Txt>
        ) : null}
        <View style={{ flex: 1 }} />
        {go && (
          <Pressable accessibilityRole="button" accessibilityLabel={go} onPress={() => (tick(), m.k === "count" ? onPlay() : onOpen())} style={s.goWrap}>
            <View style={s.goEdge} />
            <View style={s.go}>
              <Txt w="heavy" size={14} color={C.goldInk} numberOfLines={1}>
                {go}
              </Txt>
            </View>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  // us.tsx .f-uk: 10 apart, 12 12 8 inside (2 of it the ring every card keeps, so a coloured one moves nothing), 20 round.
  card: {
    marginTop: 10,
    paddingTop: 10,
    paddingHorizontal: 10,
    paddingBottom: 6,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#ffffff",
    backgroundColor: "#ffffff",
    elevation: 2,
    shadowColor: "#281e6e",
  },
  mine: { borderColor: C.goldHi },
  pin: { borderColor: C.brandMid },
  fresh: { borderColor: C.lav },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  face: { width: FACE, height: FACE },
  emo: { width: FACE, height: FACE, borderRadius: FACE / 2, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  mark: { position: "absolute", right: -5, bottom: -4, fontSize: 15, lineHeight: 18, textShadowColor: "rgba(40,30,110,0.25)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1 },
  who: { fontFamily: FONT, fontWeight: W.body, fontSize: 15, lineHeight: 19.5, color: C.ink },
  name: { fontFamily: FONT, fontWeight: W.heavy, fontSize: 15, color: C.ink },
  gchip: { fontFamily: FONT, fontWeight: W.heavy, fontSize: 11, color: C.brand2, backgroundColor: C.lav },
  what: { marginTop: 1, fontFamily: FONT, fontWeight: W.semi, fontSize: 12.5, lineHeight: 16, color: C.ink3 },
  // A 10 dot in a 3 ring of soft violet.
  newDot: { alignSelf: "flex-start", width: 16, height: 16, marginTop: 1, borderRadius: 8, backgroundColor: C.brand, borderWidth: 3, borderColor: C.brandSoft },
  win: { marginTop: 10, paddingTop: 9, paddingHorizontal: 12, paddingBottom: 7, borderRadius: 14, overflow: "hidden" },
  winT: { fontFamily: FONT, fontWeight: W.heavy, fontSize: 18, lineHeight: 21, color: C.goldInk },
  winS: { fontFamily: FONT, fontWeight: W.bold, fontSize: 14, lineHeight: 17, color: C.ink2 },
  words: { marginTop: 8, fontFamily: FONT, fontWeight: W.body, fontSize: 15, lineHeight: 23, color: C.ink },
  by: { fontFamily: FONT, fontWeight: W.heavy, fontSize: 13, lineHeight: 17, color: C.brand2 },
  about: { flexDirection: "row", alignItems: "flex-start", gap: 9, marginTop: 8 },
  spot: { padding: 10, borderRadius: 12, backgroundColor: C.bg, gap: 4 },
  spotT: { fontFamily: FONT, fontWeight: W.body, fontSize: 14.5, lineHeight: 21, color: C.ink },
  state: { marginTop: 8, fontFamily: FONT, fontWeight: W.bold, fontSize: 13.5, lineHeight: 18 },
  // us.tsx .f-uk-f: a line above, 44 high.
  foot: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, marginTop: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: C.line },
  you: { minWidth: 52, alignItems: "center", gap: 1 },
  clap: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, minWidth: 52, height: 38, paddingHorizontal: 11, borderRadius: 19, backgroundColor: C.brandSoft, borderWidth: 1.5, borderColor: C.lav },
  clapDone: { backgroundColor: C.brand, borderColor: C.brand },
  talk: { flexDirection: "row", alignItems: "center", gap: 5, height: 38, paddingHorizontal: 12, borderRadius: 19, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.line2 },
  faces: { flexDirection: "row", alignItems: "center", paddingLeft: 0 },
  faceRing: { borderRadius: 14, borderWidth: 2, borderColor: "#ffffff" },
  goWrap: { height: 39, flexShrink: 0 },
  goEdge: { position: "absolute", left: 0, right: 0, top: 3, height: 36, borderRadius: 18, backgroundColor: C.gold3d },
  go: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
});

/** The card's own measures (us.tsx .f-uk): new cards on this page (5 Dec 2026, Ask help) draw with these, never their own look. */
export const cardLook = s;
