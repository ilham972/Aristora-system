// 🙋 Help as a forum (8 Dec 2026, his "each stage have so many levels and so many questions ... we have to build proper
// UI ... we can put our unit names ... with students icons"; my rule, his yes: a forum, never a stream, which buries the
// unanswered question). Top to bottom: his questions (Mine's tree: Stage → Level → question, MineTree.tsx), his grade's
// units (home.ts helpUnits: his turn first, then the most waiting, faces, a blurred unit last), juniors to help (a
// senior's), the solved folded. A unit opens its Levels and questions (UnitRoom); a question its thread (the family
// app's, over the room: Main.tsx), a blurred one its Level on Learn, நானும் the Level's book (Ask help is there).

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { HelpCard as HelpCardT, HelpLine } from "../../../convex/help";
import type { UsItem } from "../../../convex/lib/us";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { Card } from "./Card";
import { HelpCard } from "./HelpCard";
import { helpUnits, unitQs, type UnitQ, type UnitSum } from "./home";
import { cardState, mineRows, stateOf, toneOf, whoWords } from "./logic";
import { FoldRow, LevelRow, MineHead, QuestionRow, StatePill, TONE_LOOK, UnitRow } from "./MineTree";
import { Face, Head, tick } from "./parts";

type Acts = {
  onThread: (id: string) => void;
  onJoin: (unitId: string, n: number) => void;
  onLevel: (unitId: string) => void;
};

type Props = Acts & {
  grade: number | null;
  cards: HelpCardT[];
  lines: HelpLine[];
  /** Juniors' doubts he may answer (a senior). */
  juniors: UsItem[];
  clapped: string[];
  onUnit: (u: UnitSum) => void;
  onLine: (id: string) => void;
  onClap: (m: UsItem) => void;
  onMate: (id: string) => void;
  onPlay: () => void;
  onBack: () => void;
};

export function HelpRoom(p: Props) {
  const insets = useSafeAreaInsets();
  const [solvedOpen, setSolvedOpen] = useState(false);
  const mine = mineRows(p.lines, []).filter((r) => r.k === "mh" || r.k === "unit" || r.k === "lv" || r.k === "q");
  const units = helpUnits(
    p.cards.filter((c) => c.me !== "mine" && !c.sr),
    [],
  );
  const juniors = p.cards.filter((c) => c.sr && c.open !== 0);
  const solved = p.cards.filter((c) => c.open === 0 && c.me !== "mine");
  const waiting = units.reduce((n, u) => n + u.wait, 0);
  return (
    <View style={s.page} testID="room-help">
      <Head
        title="Help"
        sub={`${p.grade !== null ? `Grade ${p.grade} · ` : ""}${waiting ? `${waiting} பேர் உதவிக்குக் காத்திருக்கிறார்கள்` : "உதவி கேள், உதவி செய்"}`}
        onBack={p.onBack}
        face={
          <View style={s.face}>
            <Txt size={20}>🙋</Txt>
          </View>
        }
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: insets.bottom + 28 }}>
        {mine.length > 0 &&
          mine.map((r, i) => {
            if (r.k === "mh") return <MineHead key={`mh${i}`} n={r.n} turn={r.turn} />;
            if (r.k === "unit") return <UnitRow key={`u${r.no}${i}`} unit={r.unit} no={r.no} n={r.n} tones={r.tones} />;
            if (r.k === "lv") return <LevelRow key={`l${i}`} n={r.n} last={r.last} />;
            if (r.k === "q") return <QuestionRow key={`q${r.l.id}${i}`} l={r.l} hs={r.hs} lastLv={r.lastLv} lastQ={r.lastQ} onOpen={() => p.onThread(r.l.id)} />;
            return null;
          })}

        <Txt w="heavy" size={12} color={C.ink2} style={s.h}>
          {p.grade !== null ? `GRADE ${p.grade} · அலகுகள்` : "அலகுகள்"}
        </Txt>
        {units.length === 0 ? (
          <Txt size={14.5} color={C.ink2} style={s.none}>
            இப்போது உதவிக் கேள்விகள் இல்லை.
          </Txt>
        ) : (
          <View style={s.box}>
            {units.map((u, i) => (
              <UnitLine key={u.unitId} u={u} last={i === units.length - 1} onPress={() => p.onUnit(u)} />
            ))}
          </View>
        )}

        {(juniors.length > 0 || p.juniors.length > 0) && (
          <>
            <Txt w="heavy" size={12} color={C.ink2} style={s.h}>
              இளையவர்களுக்கு உதவு
            </Txt>
            {juniors.map((c) => (
              <HelpCard key={c.id} c={c} onOpen={() => p.onThread(c.id)} onJoin={() => p.onJoin(c.unitId, c.n)} onLevel={() => p.onLevel(c.unitId)} />
            ))}
            {p.juniors.map((m) => (
              <Card key={m.id} m={m} fresh={false} done={p.clapped.includes(m.id)} onClap={() => p.onClap(m)} onPlay={p.onPlay} onMate={p.onMate} onOpen={() => p.onLine(m.id)} />
            ))}
          </>
        )}

        {solved.length > 0 && (
          <>
            <FoldRow n={solved.length} open={solvedOpen} onPress={() => setSolvedOpen((o) => !o)} />
            {solvedOpen && solved.map((c) => <HelpCard key={c.id} c={c} onOpen={() => p.onThread(c.id)} onJoin={() => p.onJoin(c.unitId, c.n)} onLevel={() => p.onLevel(c.unitId)} />)}
          </>
        )}

        <Txt size={13.5} color={C.ink2} style={s.hint}>
          Level இல் தவறிய கேள்வியில் 🙋 உதவி கேள் ஐத் தொடு. எந்தச் சந்தேகமும்: உன் Grade அறையில் + → 🙋.
        </Txt>
      </ScrollView>
    </View>
  );
}

/** A unit on Help's list: its number, its name, how its questions stand, the faces in it. */
function UnitLine({ u, last, onPress }: { u: UnitSum; last: boolean; onPress: () => void }) {
  const bits = [u.turn ? `➜ ${u.turn} உன் முறை` : "", u.wait ? `⏳ ${u.wait}` : "", u.open - u.wait > 0 ? `💬 ${u.open}` : "", u.solved ? `✓ ${u.solved}` : "", u.blur ? `░ ${u.blur}` : ""].filter(Boolean);
  return (
    <Pressable testID={`help-unit-${u.unitId}`} accessibilityRole="button" accessibilityLabel={`Unit ${u.no} ${u.unit}`} onPress={() => (tick(), onPress())} style={[s.unit, !last && s.sep, u.blur === u.qs && { opacity: 0.55 }]}>
      <View style={s.no}>
        <Txt w="heavy" size={14} color={C.brand2}>
          U{u.no}
        </Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="heavy" size={15.5} numberOfLines={1}>
          {u.unit}
        </Txt>
        <Txt size={12.5} color={u.turn ? C.goldInk : C.ink2} w={u.turn ? "bold" : "body"} numberOfLines={1}>
          {bits.join(" · ") || `${u.qs} கேள்விகள்`}
        </Txt>
      </View>
      <Faces pics={u.faces} />
      <Txt size={18} color={C.ink3}>
        ›
      </Txt>
    </Pressable>
  );
}

function Faces({ pics }: { pics: string[] }) {
  if (!pics.length) return null;
  return (
    <View style={{ flexDirection: "row", paddingLeft: 6 }}>
      {pics.slice(0, 3).map((k, i) => (
        <View key={k} style={[s.faceRing, i > 0 && { marginLeft: -8 }]}>
          <Face name="" pic={k} size={22} />
        </View>
      ))}
    </View>
  );
}

type UnitProps = Acts & { u: UnitSum; cards: HelpCardT[]; lines: HelpLine[]; onBack: () => void };

/** One unit: its Levels in order, each Level's questions on L-lines, how each stands, the faces, his button. */
export function UnitRoom({ u, cards, lines, onBack, onThread, onJoin, onLevel }: UnitProps) {
  const insets = useSafeAreaInsets();
  const levels = unitQs(u.unitId, cards, lines);
  return (
    <View style={s.page} testID="room-unit">
      <Head
        title={u.unit}
        sub={`Stage ${u.no} · ${u.qs} கேள்விகள்${u.wait ? ` · ⏳ ${u.wait}` : ""}`}
        onBack={onBack}
        face={
          <View style={s.face}>
            <Txt w="heavy" size={14} color={C.brand2}>
              U{u.no}
            </Txt>
          </View>
        }
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 4, paddingBottom: insets.bottom + 28 }}>
        {levels.map((lv) => {
          const blurred = lv.qs.filter((x) => x.card?.me === "blur" && !x.line);
          const open = lv.qs.filter((x) => !(x.card?.me === "blur" && !x.line));
          return (
            <View key={lv.n}>
              <View style={s.lv}>
                <Txt w="heavy" size={12} color={C.ink2} style={{ letterSpacing: 0.8 }}>
                  LEVEL {lv.n}
                </Txt>
                <View style={s.lvLine} />
                <Txt size={12} color={C.ink3}>
                  {lv.qs.length}
                </Txt>
              </View>
              {open.map((x, i) => (
                <QLine key={x.key} x={x} first={i === 0} last={i === open.length - 1 && !blurred.length} onThread={onThread} onJoin={() => onJoin(u.unitId, x.n)} />
              ))}
              {blurred.length > 0 && (
                <View style={s.blur}>
                  <View style={[s.bar, { width: "80%" }]} />
                  <View style={[s.bar, { width: "60%" }]} />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 }}>
                    <Txt size={13} color={C.ink2} style={{ flex: 1, lineHeight: 18 }}>
                      {blurred.length} கேள்வி மறைவு: Level {lv.n} ஐ நீ முடித்ததும் திறக்கும்
                    </Txt>
                    <Pressable accessibilityRole="button" onPress={() => (tick(), onLevel(u.unitId))} style={s.act} testID={`help-level-${lv.n}`}>
                      <Txt w="heavy" size={13}>
                        ▶ Level {lv.n}
                      </Txt>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** One question: Q, how it stands, the faces in it, his button (his own: his turn; help; me too). */
function QLine({ x, first, last, onThread, onJoin }: { x: UnitQ; first: boolean; last: boolean; onThread: (id: string) => void; onJoin: () => void }) {
  const c = x.card;
  const l = x.line;
  const hs = l ? stateOf(l) : null;
  const st = hs ? { tone: toneOf(hs), t: whoWords(hs, l!.at, Date.now(), false) } : c ? cardState(c) : { tone: "red" as const, t: "" };
  const id = l?.id ?? c!.id;
  const pics = (c?.who ?? []).map((w) => w.pic).filter((k): k is string => !!k);
  return (
    <Pressable testID={`help-q-${x.q}`} accessibilityRole="button" accessibilityLabel={`Question ${x.q}`} onPress={() => (tick(), onThread(id))} style={s.q}>
      <View style={[s.el, first && s.elFirst, last && s.elLast]} />
      <Txt w="heavy" size={15} style={{ width: 40 }}>
        Q{x.q}
      </Txt>
      <View style={{ flex: 1, minWidth: 0, alignItems: "flex-start" }}>
        <StatePill tone={st.tone} t={st.t} />
      </View>
      <Faces pics={pics} />
      {hs?.turn ? (
        <View style={[s.tag, { backgroundColor: TONE_LOOK.you.solid }]}>
          <Txt w="heavy" size={11.5} color={C.goldInk}>
            ➜ உன் முறை
          </Txt>
        </View>
      ) : c?.me === "metoo" && !l ? (
        <Pressable accessibilityRole="button" onPress={() => (tick(), onJoin())} style={s.act} hitSlop={6}>
          <Txt w="heavy" size={12.5}>
            நானும்
          </Txt>
        </Pressable>
      ) : c?.me === "help" ? (
        <View style={s.act}>
          <Txt w="heavy" size={12.5}>
            உதவு
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  face: { width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" },
  h: { marginTop: 18, marginBottom: 6, marginLeft: 2, letterSpacing: 1 },
  none: { textAlign: "center", paddingVertical: 16 },
  box: { backgroundColor: "#ffffff", borderRadius: 20, overflow: "hidden" },
  unit: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 64 },
  sep: { borderBottomWidth: 1, borderBottomColor: C.line },
  no: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  faceRing: { borderRadius: 13, borderWidth: 2, borderColor: "#ffffff" },
  hint: { marginTop: 18, textAlign: "center", lineHeight: 20, paddingHorizontal: 8 },
  lv: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, marginBottom: 2 },
  lvLine: { flex: 1, height: 1, backgroundColor: C.line2 },
  q: { flexDirection: "row", alignItems: "center", gap: 8, height: 52, paddingLeft: 22 },
  el: { position: "absolute", left: 8, top: -26, bottom: 0, width: 12, borderLeftWidth: 2, borderColor: C.line2 },
  // A Level's first question: the line starts under the Level's label, not through it.
  elFirst: { top: -2 },
  elLast: { bottom: 25, borderBottomWidth: 2, borderBottomLeftRadius: 10 },
  tag: { height: 24, paddingHorizontal: 8, borderRadius: 12, justifyContent: "center" },
  act: { height: 32, paddingHorizontal: 12, borderRadius: 12, borderWidth: 2, borderColor: C.ink, backgroundColor: "#ffffff", justifyContent: "center" },
  blur: { marginTop: 6, marginLeft: 22, padding: 12, borderRadius: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.line2, gap: 8, backgroundColor: "#ffffff" },
  bar: { height: 10, borderRadius: 5, backgroundColor: C.line },
});
