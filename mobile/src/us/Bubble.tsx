// One message in a chat (the family app's talk.tsx Bubble, native). His own on the right in violet; the others' on the
// left with their face, name and grade (a teacher's on the soft violet, "ஆசிரியர்"); the AI's one navy card the chat's
// width. A reply carries the message it answers on top (a tap: back to it). @names are violet (a tap: his profile).
// Reactions under it: a tap on one is his own; a hold, who reacted. A tap on the message shows its row (😊 ↩ ⚑: one
// message at a time, 20 Nov 2026, his yes); a hold opens the reactions at once.

import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ChatMsg } from "../../../convex/chat";
import { feel } from "../lib/feel";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { isAi, RX, timeOf } from "./logic";
import { Face, GChip, TchTag, tick } from "./parts";
import { Pics } from "./Pics";
import { Voice } from "./Voice";

export { RX };
const RX_KEYS = Object.keys(RX);

/** A message on the screen: `wait` = his own words shown at once, pale until the server has them (14 Nov 2026). */
export type Msg = ChatMsg & { wait?: true; k?: string };

/** His words with each @name in violet (a tap: that student's profile). */
export function Words({ t, mt, size = 15.5, color = C.ink, onMate }: { t: string; mt?: { id: string; n: string }[]; size?: number; color?: string; onMate: (id: string) => void }) {
  const tags = (mt ?? []).filter((x) => x.n && t.includes(`@${x.n}`));
  if (!tags.length)
    return (
      <Txt size={size} color={color} style={s.words}>
        {t}
      </Txt>
    );
  // Split on the tags, longest names first (a name inside another never wins).
  const names = [...tags].sort((a, b) => b.n.length - a.n.length);
  const parts: { text: string; id?: string }[] = [];
  let rest = t;
  while (rest) {
    let at = -1;
    let hit: { id: string; n: string } | null = null;
    for (const x of names) {
      const i = rest.indexOf(`@${x.n}`);
      if (i >= 0 && (at < 0 || i < at)) {
        at = i;
        hit = x;
      }
    }
    if (!hit) {
      parts.push({ text: rest });
      break;
    }
    if (at > 0) parts.push({ text: rest.slice(0, at) });
    parts.push({ text: `@${hit.n}`, id: hit.id });
    rest = rest.slice(at + hit.n.length + 1);
  }
  return (
    <Text allowFontScaling={false} style={[s.words, { fontFamily: FONT, fontWeight: W.body, fontSize: size, color }]}>
      {parts.map((p, i) =>
        p.id ? (
          <Text key={i} style={{ color: color === "#ffffff" ? "#ffffff" : C.brand, fontWeight: W.heavy, textDecorationLine: color === "#ffffff" ? "underline" : "none" }} onPress={() => onMate(p.id!)}>
            {p.text}
          </Text>
        ) : (
          <Text key={i}>{p.text}</Text>
        ),
      )}
    </Text>
  );
}

type Props = {
  m: Msg;
  /** The message before it is the same writer's, a moment ago: no face or name again. */
  cont: boolean;
  /** The message it answers (null: that one went). */
  quote?: { n: string; t?: string; ph: boolean } | null;
  /** Show the writer's grade (a group). */
  grade: boolean;
  tapped: boolean;
  onTap: () => void;
  onHold: () => void;
  onReply?: () => void;
  onReact?: (e: string | null) => void;
  onWho: () => void;
  onReport?: () => void;
  onQuote?: () => void;
  onMate: (sid: string) => void;
  onFull?: () => void;
};

export const Bubble = memo(function Bubble(p: Props) {
  const m = p.m;
  const ai = isAi(m);
  const mine = !!m.mine && !ai;
  const sid = m.w.startsWith("s:") ? m.w.slice(2) : undefined;
  const reactions = Object.entries(m.rx ?? {}).filter(([, n]) => n > 0);
  const tag = (
    <View style={s.nameRow}>
      <Txt w="bold" size={13} color={m.tch ? C.brand : C.ink2} numberOfLines={1} onPress={sid ? () => p.onMate(sid) : undefined}>
        {m.n}
      </Txt>
      {m.tch && !ai && <TchTag />}
      {!m.tch && p.grade && m.g !== undefined && <GChip g={m.g} />}
    </View>
  );
  const quote = m.re ? (
    <Pressable onPress={p.onQuote} style={[s.quote, mine && s.quoteMine]}>
      <Txt w="bold" size={12} color={C.brand2} numberOfLines={1}>
        ↩ {p.quote ? p.quote.n : "…"}
      </Txt>
      <Txt size={12.5} color={C.ink2} numberOfLines={2}>
        {p.quote ? p.quote.t || (p.quote.ph ? "📷" : "") : "இந்தச் செய்தி இப்போது இல்லை."}
      </Txt>
    </Pressable>
  ) : null;
  const body = (
    <>
      {quote}
      {!!m.pt && (
        <Txt w="heavy" size={11.5} color={C.ink2} style={{ letterSpacing: 0.4 }}>
          ({m.pt})
        </Txt>
      )}
      {!!m.t && <Words t={m.t} mt={m.mt} color={ai ? "#ffffff" : C.ink} size={ai ? 16 : 15.5} onMate={p.onMate} />}
      {m.au && <Voice u={m.au.u} d={m.au.d} light={ai} />}
      {m.ph && <Pics ph={m.ph} max={ai ? 280 : 220} />}
      {m.hid && (
        <Txt size={13} color={C.ink3}>
          🙈 படம் மறைக்கப்பட்டுள்ளது
        </Txt>
      )}
      <Txt size={11} color={ai ? "rgba(255,255,255,0.7)" : C.ink3} style={s.time}>
        {m.wait ? "…" : timeOf(m.at)}
      </Txt>
    </>
  );
  const press = {
    onPress: () => {
      if (m.wait) return;
      tick();
      p.onTap();
    },
    onLongPress: () => {
      if (m.wait || !p.onReact) return;
      feel.tick();
      p.onHold();
    },
    delayLongPress: 320,
  };
  return (
    <View style={[s.wrap, p.cont && s.cont]}>
      {ai ? (
        <Pressable {...press} style={[s.ai, p.tapped && s.ring]}>
          <View style={s.aiHead}>
            <Icon name="robot" size={18} color="#ffffff" />
            <Txt w="heavy" size={13} color="#ffffff" style={{ flex: 1 }}>
              {m.n} · {timeOf(m.at)}
            </Txt>
            {p.onFull && (
              <Pressable accessibilityRole="button" accessibilityLabel="Full screen" onPress={p.onFull} hitSlop={10}>
                <Icon name="expand" size={18} color="#ffffff" />
              </Pressable>
            )}
          </View>
          {body}
        </Pressable>
      ) : mine ? (
        <View style={s.mineRow}>
          <Pressable {...press} style={[s.bubble, s.mine, m.wait && { opacity: 0.55 }, p.tapped && s.ring]}>
            {body}
          </Pressable>
        </View>
      ) : (
        <View style={s.theirsRow}>
          <View style={s.faceCol}>{!p.cont && <Pressable onPress={sid ? () => p.onMate(sid) : undefined}><Face name={m.n} pic={m.pic} size={32} tch={m.tch} /></Pressable>}</View>
          <View style={{ flexShrink: 1, maxWidth: "84%" }}>
            {!p.cont && tag}
            <Pressable {...press} style={[s.bubble, m.tch ? s.tch : s.theirs, p.tapped && s.ring]}>
              {body}
            </Pressable>
          </View>
        </View>
      )}
      {reactions.length > 0 && (
        <View style={[s.rxRow, mine ? { justifyContent: "flex-end" } : { paddingLeft: ai ? 0 : 40 }]}>
          {reactions.map(([e, n]) => (
            <Pressable
              key={e}
              accessibilityRole="button"
              accessibilityLabel={`${RX[e] ?? e} ${n}`}
              onPress={p.onReact && !m.mine ? () => (tick(), p.onReact!(e)) : p.onWho}
              onLongPress={p.onWho}
              style={[s.rx, m.my === e && s.rxMine]}
            >
              <Txt size={13}>{RX[e] ?? e}</Txt>
              <Txt w="bold" size={12} color={m.my === e ? C.brand : C.ink2}>
                {n}
              </Txt>
            </Pressable>
          ))}
        </View>
      )}
      {p.tapped && (
        <View style={[s.acts, mine ? { justifyContent: "flex-end" } : { paddingLeft: ai ? 0 : 40 }]}>
          {p.onReact && !m.mine && (
            <Pressable accessibilityRole="button" accessibilityLabel="React" onPress={() => (tick(), p.onHold())} style={s.act}>
              <Icon name="smile" size={18} color={C.brand} />
            </Pressable>
          )}
          {p.onReply && (
            <Pressable accessibilityRole="button" accessibilityLabel="Reply" onPress={() => (tick(), p.onReply!())} style={s.act}>
              <Txt w="bold" size={13.5} color={C.brand}>
                ↩ Reply
              </Txt>
            </Pressable>
          )}
          {p.onReport && (
            <Pressable accessibilityRole="button" accessibilityLabel="Report" onPress={() => (tick(), p.onReport!())} style={s.act}>
              <Txt w="bold" size={13.5} color={C.wrongInk}>
                ⚑
              </Txt>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
});

/** The reactions bar: one tap reacts (the same again takes it back). */
export function RxBar({ my, onPick, onClose }: { my?: string; onPick: (e: string) => void; onClose: () => void }) {
  return (
    <View style={s.rxBar}>
      {RX_KEYS.map((k) => (
        <Pressable key={k} accessibilityRole="button" accessibilityLabel={`React ${RX[k]}`} onPress={() => (tick(), onPick(k))} style={[s.rxPick, my === k && s.rxPickOn]}>
          <Txt size={24}>{RX[k]}</Txt>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.rxPick}>
        <Icon name="close" size={16} color={C.ink2} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 10, marginTop: 10 },
  cont: { marginTop: 3 },
  words: { lineHeight: 22 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 3, marginLeft: 4 },
  mineRow: { flexDirection: "row", justifyContent: "flex-end" },
  theirsRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  faceCol: { width: 32 },
  bubble: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 5, borderRadius: 18, maxWidth: "100%" },
  // His own: a soft tint and dark words, WhatsApp's way (8 Dec 2026: no big purple; it was violet with white words).
  mine: { backgroundColor: C.brandSoft, borderBottomRightRadius: 6, maxWidth: "84%" },
  theirs: { backgroundColor: "#ffffff", borderBottomLeftRadius: 6, borderWidth: 1, borderColor: C.line },
  tch: { backgroundColor: C.brandSoft, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: C.brandMid },
  ring: { borderWidth: 2, borderColor: C.gold },
  ai: { backgroundColor: "#16213e", borderRadius: 18, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 },
  aiHead: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 4 },
  quote: { borderLeftWidth: 3, borderLeftColor: C.brand, backgroundColor: C.bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 5 },
  quoteMine: { borderLeftColor: C.brand2, backgroundColor: "rgba(255,255,255,0.6)" },
  time: { alignSelf: "flex-end", marginTop: 2 },
  rxRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 4 },
  rx: { flexDirection: "row", alignItems: "center", gap: 3, height: 26, paddingHorizontal: 8, borderRadius: 13, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
  rxMine: { borderColor: C.brand, backgroundColor: C.brandSoft },
  acts: { flexDirection: "row", gap: 6, marginTop: 5 },
  act: { height: 32, minWidth: 40, paddingHorizontal: 12, borderRadius: 16, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line2, alignItems: "center", justifyContent: "center" },
  rxBar: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 2, padding: 5, borderRadius: 26, backgroundColor: "#ffffff", elevation: 10, shadowColor: "#281e6e", shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  rxPick: { width: 38, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  rxPickOn: { backgroundColor: C.brandSoft },
});
