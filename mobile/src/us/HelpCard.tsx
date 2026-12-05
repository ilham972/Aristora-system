// A help post in Us (5 Dec 2026, his plan "the one Us"; the server: convex/help.ts feed). One card per question, drawn
// with the card's own measures (Card.tsx cardLook: his rule "don't change anything in page design and theme"): 🙋 in
// the soft violet circle, "Help · Q8", its Stage, Level, unit and when; how many asked; its students as branches on a
// line (a hidden name: "Grade 8 மாணவர் ஒருவர்", no face); the teacher's last word; and one button by his place at it:
// his own திற, he helps உதவு, wrong too நானும் (Ask help, in the Level), his Level now: the card blurred, ▶ Level N.

import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { HelpCard as Help } from "../../../convex/help";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { cardLook as s } from "./Card";
import { ago, agoShort, STAGE_TA } from "./logic";
import { Face, tick } from "./parts";

type Props = { c: Help; onOpen: () => void; onJoin: () => void; onLevel: () => void };

const GO: Record<Help["me"], string> = { mine: "திற", help: "💬 உதவு", metoo: "🙋 நானும்", blur: "" };
const TONE = { wrong: C.wrongInk, gold: C.goldInk, right: C.rightInk, ink3: C.ink3 } as const;

/** "0:48" */
const secs = (d: number) => `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, "0")}`;

/** How many asked, in his words. */
function asked(c: Help): string | null {
  if (c.me === "mine") return c.k > 1 ? `நீயும் இன்னும் ${c.k - 1} பேரும் கேட்டீர்கள் · நீ தனியாக இல்லை` : null;
  return `${c.k} பேர் உதவி கேட்டார்கள்`;
}

export const HelpCard = memo(function HelpCard({ c, onOpen, onJoin, onLevel }: Props) {
  const blur = c.me === "blur";
  const go = blur ? `▶ Level ${c.n} முடித்தால் திறக்கும்` : GO[c.me];
  const st = c.me === "mine" && c.sg ? STAGE_TA[c.sg] : null;
  const words = asked(c);
  const open = () => (tick(), blur ? onLevel() : onOpen());
  return (
    <Pressable
      testID={`help-${c.id}`}
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [s.card, c.me === "mine" && s.mine, pressed && { transform: [{ scale: 0.995 }] }]}
    >
      <View style={s.head}>
        <View style={s.emo}>
          <Txt size={21}>🙋</Txt>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.who} numberOfLines={1} allowFontScaling={false}>
            <Text style={s.name}>{`Help · Q${c.q}`}</Text>
            {` · Stage ${c.no} · Level ${c.n}`}
          </Text>
          <Text style={s.what} numberOfLines={1} allowFontScaling={false}>
            {`${c.unit ? `${c.unit} · ` : ""}${ago(c.la)}`}
          </Text>
        </View>
        {c.fresh && <View style={s.newDot} accessibilityLabel="New" />}
      </View>
      {words && (
        <Text style={h.asked} allowFontScaling={false}>
          {words}
        </Text>
      )}
      {blur ? (
        // Blurred (his rule: "everything else is blurred instead of hiding ... give urge to finish their level"): its
        // shape only, never a name, a word or a face (the server sends none).
        <View style={h.veil} importantForAccessibility="no-hide-descendants">
          {[0.72, 0.5].map((w, i) => (
            <View key={i} style={h.veilRow}>
              <View style={[h.veilFace, i === 1 && { backgroundColor: C.gemSoft }]} />
              <View style={[h.veilBar, { width: `${w * 100}%` }]} />
            </View>
          ))}
          <View style={h.veilAns} />
        </View>
      ) : (
        <>
          <View style={h.tree}>
            {(c.who ?? []).map((w, i) => (
              <View key={i} style={h.branch}>
                <View style={h.tick} />
                {w.hid ? (
                  <View style={h.hid}>
                    <Icon name="eye" size={14} color={C.ink3} />
                  </View>
                ) : (
                  <Face name={w.n ?? ""} pic={w.pic} size={26} />
                )}
                <Text style={h.bt} numberOfLines={1} allowFontScaling={false}>
                  <Text style={s.name}>{w.mine ? "நீ" : w.hid ? `Grade ${w.g ?? ""} மாணவர் ஒருவர்` : w.n}</Text>
                  {w.t ? ` · ${w.t}` : ""}
                </Text>
                <Text style={h.when} allowFontScaling={false}>
                  {agoShort(w.at)}
                </Text>
              </View>
            ))}
          </View>
          {!!c.more && (
            <Text style={h.more} allowFontScaling={false}>
              {`+${c.more} மேலும்`}
            </Text>
          )}
          {c.ans && (
            <View style={[s.spot, h.ans]}>
              <Icon name={c.ans.au ? "mic" : "check"} size={16} color={C.brand2} />
              <Text style={h.ansT} numberOfLines={2} allowFontScaling={false}>
                <Text style={s.by}>{`${c.ans.n} ஆசிரியர்`}</Text>
                {c.ans.pt ? ` (${c.ans.pt})` : ""}
                {c.ans.au ? ` · ${secs(c.ans.au)}` : c.ans.t ? `: ${c.ans.t}` : ""}
              </Text>
            </View>
          )}
        </>
      )}
      {st && (
        <Text style={[s.state, { color: TONE[st.c] }]} allowFontScaling={false}>
          {st.t}
        </Text>
      )}
      <View style={s.foot}>
        {!blur && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Talk: ${c.msgs ?? 0}`} onPress={open} style={s.talk}>
            <Icon name="chat" size={18} color={C.ink2} />
            {!!c.msgs && (
              <Txt w="heavy" size={14} color={C.ink2}>
                {c.msgs}
              </Txt>
            )}
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        <Pressable
          testID={`help-go-${c.id}`}
          accessibilityRole="button"
          accessibilityLabel={go}
          onPress={() => (tick(), blur ? onLevel() : c.me === "metoo" ? onJoin() : onOpen())}
          style={s.goWrap}
        >
          <View style={[s.goEdge, blur && { backgroundColor: C.brand3 }]} />
          <View style={[s.go, blur && { backgroundColor: C.brand }]}>
            <Txt w="heavy" size={14} color={blur ? "#ffffff" : C.goldInk} numberOfLines={1}>
              {go}
            </Txt>
          </View>
        </Pressable>
      </View>
    </Pressable>
  );
});

const h = StyleSheet.create({
  asked: { marginTop: 8, fontFamily: FONT, fontWeight: W.semi, fontSize: 13.5, lineHeight: 18, color: C.ink2 },
  // Its students on a line: the line the card's soft violet, a short tick to each face.
  tree: { marginTop: 6, marginLeft: 12, borderLeftWidth: 2, borderLeftColor: C.brandMid },
  branch: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  tick: { width: 12, height: 2, backgroundColor: C.brandMid },
  hid: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.line, alignItems: "center", justifyContent: "center" },
  bt: { flex: 1, minWidth: 0, fontFamily: FONT, fontWeight: W.body, fontSize: 14, lineHeight: 19, color: C.ink },
  when: { fontFamily: FONT, fontWeight: W.semi, fontSize: 12, color: C.ink3 },
  more: { marginTop: 2, marginLeft: 40, fontFamily: FONT, fontWeight: W.semi, fontSize: 12.5, color: C.ink3 },
  ans: { marginTop: 8, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.brandSoft },
  ansT: { flex: 1, minWidth: 0, fontFamily: FONT, fontWeight: W.body, fontSize: 14, lineHeight: 20, color: C.ink },
  veil: { marginTop: 8, gap: 8, opacity: 0.75 },
  veilRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  veilFace: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.lav },
  veilBar: { height: 10, borderRadius: 5, backgroundColor: C.line2 },
  veilAns: { height: 34, borderRadius: 12, backgroundColor: C.brandSoft },
});
