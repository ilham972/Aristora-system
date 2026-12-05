// The card under a Stage's picture (5 Dec 2026, his ask after Brilliant's "small card below": "each unit what they did
// last is showing here, so students can press from here also, that directly go to inside"): his Level now with the owl
// on it and the one after it, then START, straight into that Level. A finished, locked, "soon", paid or paper-only
// Stage says what is true and what to do, in the family app's own words (home.ts cardOf).

import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import type { World } from "../lib/today";
import { tick } from "../us/parts";
import { Icon } from "../ui/Icon";
import { Flame, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";
import type { Act, Card, Row } from "./home";

type Props = {
  w: World;
  card: Card;
  /** The owl's line while today's flame isn't lit (on a card with START). */
  flame: string | null;
  onAct: (w: World, a: Act) => void;
};

const BTN: Record<Act["k"], (a: Act) => { label: string; tone: "gold" | "white" | "violet" }> = {
  start: () => ({ label: "START", tone: "gold" }),
  book: () => ({ label: "என் விடைகள்", tone: "white" }),
  map: () => ({ label: "வரைபடம் திற", tone: "white" }),
  stage: (a) => ({ label: `Stage ${(a as Extract<Act, { k: "stage" }>).no} →`, tone: "white" }),
  pay: () => ({ label: "Pay Rs 500", tone: "gold" }),
  cert: () => ({ label: "🏅 Certificate", tone: "gold" }),
  redo: (a) => ({ label: `↻ Redo · ${(a as Extract<Act, { k: "redo" }>).redo}`, tone: "gold" }),
};

export function StageCard({ w, card, flame, onAct }: Props) {
  const b = card.act ? BTN[card.act.k](card.act) : null;
  return (
    <Animated.View key={w.unitId} entering={FadeIn.duration(180)} style={s.card} testID={`card-${w.unitId}`}>
      {card.rows.map((r, k) => (
        <LevelRow key={r.key} r={r} last={k === card.rows.length - 1} flame={r.look === "now" ? flame : null} />
      ))}
      {!!card.note && (
        <View style={[s.note, card.rows.length > 0 && { marginTop: 6 }]}>
          {card.kind === "soon" && <Owl size={54} still />}
          {(card.kind === "lock" || card.kind === "pay") && <Icon name="lock" size={20} color={C.ink2} />}
          <Txt w="semi" size={14.5} color={C.ink2} style={s.noteText}>
            {card.note}
          </Txt>
        </View>
      )}
      {card.flag && (
        <Pressable
          onPress={() => {
            tick();
            onAct(w, { k: "book", n: card.flag!.n, label: "" });
          }}
          style={s.flag}
          accessibilityRole="button"
          testID={`card-flag-${w.unitId}`}
        >
          <Txt w="bold" size={13.5} color={C.goldInk} numberOfLines={1} style={{ flex: 1 }}>
            {card.flag.text}
          </Txt>
          <Icon name="next" size={16} color={C.goldInk} />
        </Pressable>
      )}
      {b && card.act && (
        <Press
          label={b.label}
          tone={b.tone}
          big={card.act.k === "start"}
          onPress={() => onAct(w, card.act!)}
          style={{ marginTop: 10 }}
          testID={card.act.k === "start" ? "learn-start" : `card-act-${card.act.k}`}
        />
      )}
    </Animated.View>
  );
}

/** One Level on the card: its puck (the owl on his Level now), its name and what it is, a ring for its state. */
function LevelRow({ r, last, flame }: { r: Row; last: boolean; flame: string | null }) {
  const now = r.look === "now";
  const done = r.look === "done";
  const grey = r.look === "next" || r.look === "lock";
  return (
    <View style={[s.row, !last && s.rowLine]}>
      <View style={s.puckBox}>
        {now ? (
          <>
            <View style={[s.puck, { backgroundColor: C.gold, borderBottomColor: C.gold3d }]} />
            <View style={s.owlOn} pointerEvents="none">
              <Owl size={40} mood="idle" />
            </View>
          </>
        ) : r.look === "end" ? (
          <View style={[s.puck, { backgroundColor: C.goldSoft, borderBottomColor: C.gold, alignItems: "center", justifyContent: "center" }]}>
            <Icon name="trophy" size={18} color={C.gold3d} />
          </View>
        ) : (
          <View style={[s.puck, grey ? s.puckGrey : r.look === "wait" ? s.puckWait : s.puckDone, { alignItems: "center", justifyContent: "center" }]}>
            {done ? (
              <Icon name="check" size={18} color="#ffffff" />
            ) : r.look === "wait" ? (
              <Icon name="clock" size={17} color={C.brand} />
            ) : (
              <Txt w="heavy" size={14} color={C.ink3}>
                {r.n ?? ""}
              </Txt>
            )}
          </View>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="heavy" size={16.5} color={grey ? C.ink3 : C.ink} numberOfLines={1}>
          {r.name}
        </Txt>
        {!!r.sub && !flame && (
          <Txt w="semi" size={13} color={grey ? C.ink3 : C.ink2} numberOfLines={2}>
            {r.sub}
          </Txt>
        )}
        {!!flame && (
          <View style={s.flameSub}>
            <Flame size={14} lit={false} />
            <Txt w="bold" size={12.5} color={C.flameInk} numberOfLines={2} style={{ flex: 1, lineHeight: 16 }}>
              {flame}
            </Txt>
          </View>
        )}
      </View>
      <View style={[s.ring, now && { borderColor: C.gold }, done && { backgroundColor: C.brand, borderColor: C.brand }]} />
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    borderRadius: 26,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: C.line,
    elevation: 3,
    shadowColor: "#281e6e",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 8 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: C.line },
  puckBox: { width: 50, height: 44, alignItems: "center", justifyContent: "flex-end" },
  puck: { width: 46, height: 30, borderRadius: 23, borderBottomWidth: 6 },
  puckGrey: { backgroundColor: "#f1eff9", borderBottomColor: "#dcd8ec" },
  puckWait: { backgroundColor: "#ffffff", borderBottomColor: C.lav, borderWidth: 1.5, borderColor: C.lav },
  puckDone: { backgroundColor: C.brand, borderBottomColor: C.brand3 },
  owlOn: { position: "absolute", bottom: 10, alignSelf: "center" },
  ring: { width: 26, height: 26, borderRadius: 13, borderWidth: 3, borderColor: C.line2 },
  note: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  noteText: { flex: 1, lineHeight: 21 },
  flag: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, paddingHorizontal: 12, height: 38, borderRadius: 19, backgroundColor: C.goldSoft },
  flameSub: { flexDirection: "row", alignItems: "center", gap: 4 },
});
