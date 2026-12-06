// Mine and the states (6 Dec 2026, his ask with the prototype, then "Super let's build"): a question's state as a pill
// in one of six colours (his "show the complete status": nobody yet red, the AI navy, a teacher violet, a student who
// helps pink, his turn gold, solved grey: logic.ts stateOf, toneOf, whoWords), and his questions as a tree (his "put
// like a L-shape corner bend ... like the Discord"): each Stage a small card with the unit's name big (what he
// remembers; the Stage in grey), its Levels on the line, each Level's questions on L-lines, faces only. Drawn with Us's
// own measures (Card.tsx cardLook), nothing of another look.

import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { HelpFace, HelpLine } from "../../../convex/help";
import type { AskState } from "../../../convex/lib/helpUs";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { agoShort, threadWords, type Tone, whoWords } from "./logic";
import { Face, tick } from "./parts";

/** The AI's navy (the chat's own: Bubble.tsx). */
const NAVY = "#16213e";
/** A pill's colours: soft for a student's own line, full on a help post's own pill (`solid`). */
export const TONE_LOOK: Record<Tone, { bg: string; ink: string; solid: string; dot: string }> = {
  you: { bg: C.gold, ink: C.goldInk, solid: C.gold, dot: C.gold },
  red: { bg: C.wrongSoft, ink: C.wrongInk, solid: C.wrong, dot: C.wrong },
  ai: { bg: NAVY, ink: "#ffffff", solid: NAVY, dot: NAVY },
  tch: { bg: C.brandSoft, ink: C.brand3, solid: C.brand, dot: C.brand },
  kid: { bg: C.gemSoft, ink: C.gemInk, solid: C.gem, dot: C.gem },
  done: { bg: "#f0eef9", ink: C.ink3, solid: "#f0eef9", dot: C.line2 },
};

/** A state as a pill. */
export function StatePill({ tone, t, solid = false }: { tone: Tone; t: string; solid?: boolean }) {
  const look = TONE_LOOK[tone];
  const full = solid && tone !== "you" && tone !== "done" && tone !== "ai";
  return (
    <View style={[m.pill, { backgroundColor: full ? look.solid : look.bg }]}>
      <Text style={[m.pillT, { color: full ? "#ffffff" : look.ink }]} numberOfLines={1} allowFontScaling={false}>
        {t}
      </Text>
    </View>
  );
}

/** His turn first, then who is on it (his own question). */
export function MyPills({ hs, at }: { hs: AskState; at: number }) {
  const who = { none: "red", ai: "ai", t: "tch", kid: "kid", done: "done", class: "done" } as const;
  return (
    <View style={m.pills}>
      {hs.turn && <StatePill tone="you" t="➜ உன் முறை" />}
      <StatePill tone={who[hs.s]} t={whoWords(hs, at, Date.now(), false)} />
    </View>
  );
}

/** A face on a question's line: the AI's, a teacher's, a student's, or a hidden one. */
function OneFace({ f, first }: { f: HelpFace; first: boolean }) {
  const ring = { marginLeft: first ? 0 : -8, borderRadius: 15, borderWidth: 2, borderColor: "#ffffff" };
  if (f.ai)
    return (
      <View style={[ring, m.ai]}>
        <Txt size={12}>🤖</Txt>
      </View>
    );
  if (f.hid)
    return (
      <View style={[ring, m.hid]}>
        <Icon name="eye" size={13} color={C.ink3} />
      </View>
    );
  return (
    <View style={ring}>
      <Face name={f.n ?? "?"} pic={f.pic} size={26} tch={!!f.tch} />
    </View>
  );
}

/** "🙋 என் கேள்விகள்" and, under it, how many and how many wait on him (one line was too wide in Tamil). */
export function MineHead({ n, turn, posts }: { n: number; turn?: number; posts?: boolean }) {
  return (
    <View style={m.head}>
      <Txt w="heavy" size={17}>
        {posts ? "என் பதிவுகள்" : "🙋 என் கேள்விகள்"}
      </Txt>
      <Txt w="bold" size={12.5} color={C.ink3}>
        {posts ? `${n} பதிவுகள்` : `${n} கேள்விகள்`}
        {!!turn && <Text style={{ color: C.goldInk }}>{` · ${turn} உன் முறை`}</Text>}
      </Txt>
    </View>
  );
}

/** A Stage of his questions: the unit's name big, the Stage in grey, a dot a question in its colour. */
export function UnitRow({ unit, no, n, tones }: { unit: string; no: number; n: number; tones: Tone[] }) {
  return (
    <View style={m.unit}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="heavy" size={18} numberOfLines={1} style={{ lineHeight: 23 }}>
          {unit || `Stage ${no}`}
        </Txt>
        <Txt w="bold" size={12} color={C.ink3}>
          {`Stage ${no} · ${n} கேள்விகள்`}
        </Txt>
      </View>
      <View style={m.dots} accessibilityLabel={`${n} questions`}>
        {tones.slice(0, 8).map((t, i) => (
          <View key={i} style={[m.dot, { backgroundColor: TONE_LOOK[t].dot }]} />
        ))}
      </View>
    </View>
  );
}

const TRUNK = 14;
const LV = 42;

/** A Level on the Stage's line (an L to it; the line goes on below unless it is the last). */
export function LevelRow({ n, last }: { n: number; last: boolean }) {
  return (
    <View style={m.lvRow}>
      {!last && <View style={[m.vline, { left: TRUNK }]} />}
      <View style={[m.elbow, { left: TRUNK, height: 22 }]} />
      <Txt w="heavy" size={12.5} color={C.ink3} style={{ marginLeft: 34, marginTop: 10 }}>
        {`Level ${n}`}
      </Txt>
    </View>
  );
}

/** One of his questions on its Level's line: Q, where it stands, its last word, the faces in it; a tap opens it. */
export const QuestionRow = memo(function QuestionRow({ l, hs, lastLv, lastQ, onOpen }: { l: HelpLine; hs: AskState; lastLv: boolean; lastQ: boolean; onOpen: () => void }) {
  const done = hs.s === "done" || hs.s === "class";
  const said = l.lt ? `${l.ln ? `${l.ln}: ` : ""}${l.lt}` : threadWords(l);
  return (
    <View style={m.qRow}>
      {!lastLv && <View style={[m.vline, { left: TRUNK }]} />}
      {!lastQ && <View style={[m.vline, { left: LV }]} />}
      <View style={[m.elbow, { left: LV, height: 30 }]} />
      <Pressable
        testID={`mine-q-${l.aid}`}
        accessibilityRole="button"
        accessibilityLabel={`Question ${l.q}`}
        onPress={() => (tick(), onOpen())}
        style={({ pressed }) => [m.leaf, hs.turn && m.leafTurn, done && { opacity: 0.72 }, pressed && { transform: [{ scale: 0.99 }] }]}
      >
        <View style={[m.qn, done && { backgroundColor: "#f0eef9" }]}>
          <Txt w="heavy" size={14} color={done ? C.ink3 : C.brand3}>
            {`Q${l.q}`}
          </Txt>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <MyPills hs={hs} at={l.at} />
          <Text style={m.said} numberOfLines={2} allowFontScaling={false}>
            {`${said} · ${agoShort(l.la)}`}
          </Text>
        </View>
        {!!l.faces?.length && (
          <View style={m.faces}>
            {l.faces.slice(0, 3).map((f, i) => (
              <OneFace key={i} f={f} first={i === 0} />
            ))}
          </View>
        )}
        {l.fresh && <View style={m.fresh} accessibilityLabel="New" />}
      </Pressable>
    </View>
  );
});

/** Help's solved posts, folded at the end (a tap opens them). */
export function FoldRow({ n, open, onPress }: { n: number; open: boolean; onPress: () => void }) {
  return (
    <Pressable testID="help-solved" accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => (tick(), onPress())} style={m.fold}>
      <StatePill tone="done" t={`✓ தீர்ந்தவை · ${n}`} />
      <Txt w="bold" size={14} color={C.ink3} style={{ flex: 1 }}>
        {open ? "மூடு" : "பார்"}
      </Txt>
      <Txt w="heavy" size={18} color={C.ink3}>
        {open ? "⌃" : "›"}
      </Txt>
    </Pressable>
  );
}

const SHADOW = { elevation: 2, shadowColor: "#281e6e" } as const;
const m = StyleSheet.create({
  pill: { height: 24, paddingHorizontal: 9, borderRadius: 12, justifyContent: "center", flexShrink: 1 },
  pillT: { fontFamily: FONT, fontWeight: W.heavy, fontSize: 12, lineHeight: 16 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  head: { paddingHorizontal: 4, paddingTop: 14, paddingBottom: 6 },
  unit: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: "#ffffff", ...SHADOW },
  dots: { flexDirection: "row", gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  lvRow: { minHeight: 32 },
  qRow: { paddingLeft: 62, paddingTop: 8 },
  vline: { position: "absolute", top: 0, bottom: 0, width: 2, backgroundColor: C.brandMid },
  elbow: { position: "absolute", top: 0, width: 16, borderLeftWidth: 2, borderBottomWidth: 2, borderBottomLeftRadius: 10, borderColor: C.brandMid },
  leaf: { flexDirection: "row", alignItems: "flex-start", gap: 9, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 14, backgroundColor: "#ffffff", borderWidth: 2, borderColor: "#ffffff", ...SHADOW },
  leafTurn: { borderColor: C.gold, backgroundColor: "#fffaf0" },
  qn: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  said: { marginTop: 4, fontFamily: FONT, fontWeight: W.semi, fontSize: 13, lineHeight: 17, color: C.ink2 },
  faces: { flexDirection: "row", paddingTop: 2 },
  ai: { width: 30, height: 30, backgroundColor: NAVY, alignItems: "center", justifyContent: "center" },
  hid: { width: 30, height: 30, backgroundColor: C.line, alignItems: "center", justifyContent: "center" },
  fresh: { position: "absolute", top: -4, right: -4, width: 14, height: 14, borderRadius: 7, backgroundColor: C.brand, borderWidth: 3, borderColor: C.brandSoft },
  fold: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: "#ffffff", ...SHADOW },
});
