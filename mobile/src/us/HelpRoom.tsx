// 🙋 Help (8 Dec 2026, his "each stage have so many levels and so many questions ... proper UI ... with minimal space";
// then, on Preview: "the prototype is more beautiful ... efficient ... if I go inside the help, I can't ask help"). As
// the skeleton drew it, small rows on a white page: his questions by unit (L-lines: Level · Q, how it stands, ➜ his
// turn), his grade's doubts (the asker is never named), his grade's units (home.ts helpUnits: his turn first, then the
// most waiting, faces; a blurred unit last), juniors to help (a senior's), the solved folded; at the bottom the box: a
// doubt (TypeBar.tsx, us:doubt). A unit opens its Levels and questions (UnitRoom); a question its thread (natively,
// Room.tsx), a doubt its replies (LineRoom.tsx); a blurred one his Level on Learn; நானும் the Ask sheet (AskHelp.tsx).

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { HelpCard as HelpCardT, HelpLine } from "../../../convex/help";
import type { UsItem } from "../../../convex/lib/us";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import type { UsApi } from "./api";
import { helpUnits, mineByUnit, unitQs, type UnitQ, type UnitSum } from "./home";
import { agoShort, cardState, stateOf, toneOf, whoWords } from "./logic";
import { StatePill, TONE_LOOK } from "./MineTree";
import { Face, Head, Sign, tick } from "./parts";
import { TypeBar } from "./TypeBar";
import { AskButton, AskHelp, AskSheet } from "./AskHelp";

type Acts = {
  onThread: (id: string) => void;
  onLevel: (unitId: string) => void;
  /** His Stages and Levels (family:me): Ask help lists the Levels he lost marks in. */
  worlds: Parameters<typeof AskHelp>[0]["worlds"];
};

type Props = Acts & {
  api: UsApi;
  grade: number | null;
  cards: HelpCardT[];
  lines: HelpLine[];
  /** His grade's doubts (and his own), newest first. */
  doubts: UsItem[];
  /** Juniors' doubts he may answer (a senior). */
  juniors: UsItem[];
  onUnit: (u: UnitSum) => void;
  onLine: (id: string) => void;
  onSent: () => void;
  onBack: () => void;
};

export function HelpRoom(p: Props) {
  const insets = useSafeAreaInsets();
  const [solvedOpen, setSolvedOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const mine = mineByUnit(p.lines);
  const turn = mine.reduce((n, u) => n + u.turn, 0);
  const asked = mine.reduce((n, u) => n + u.qs.length, 0);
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
        face={<Sign glyph="🙋" />}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 18 }} keyboardShouldPersistTaps="handled">
        {mine.length > 0 && (
          <>
            <Label>
              என் கேள்விகள் · {asked}
              {turn ? <Txt w="heavy" size={11.5} color={C.goldInk}>{` · ➜ ${turn} உன் முறை`}</Txt> : null}
            </Label>
            {mine.map((u) => (
              <View key={u.unitId}>
                <View style={s.uHead}>
                  <Txt w="heavy" size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
                    U{u.no} · {u.unit}
                  </Txt>
                  <Txt size={12} color={C.ink3}>
                    Stage {u.no}
                  </Txt>
                </View>
                {u.qs.map((l, i) => (
                  <MineLine key={l.id} l={l} last={i === u.qs.length - 1} onPress={() => p.onThread(l.id)} />
                ))}
              </View>
            ))}
          </>
        )}

        {p.doubts.length > 0 && (
          <>
            <Label>{p.grade !== null ? `GRADE ${p.grade} · சந்தேகங்கள்` : "சந்தேகங்கள்"}</Label>
            <View style={s.box}>
              {p.doubts.slice(0, 6).map((m, i) => (
                <DoubtLine key={m.id} m={m} last={i === Math.min(p.doubts.length, 6) - 1} onPress={() => p.onLine(m.id)} />
              ))}
            </View>
          </>
        )}

        <Label>{p.grade !== null ? `GRADE ${p.grade} · அலகுகள் (அவசரம் முதலில்)` : "அலகுகள்"}</Label>
        {units.length === 0 ? (
          <Txt size={14} color={C.ink2} style={s.none}>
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
            <Label>இளையவர்களுக்கு உதவு</Label>
            {juniors.map((c) => (
              <Pressable key={c.id} testID={`help-junior-${c.id}`} accessibilityRole="button" onPress={() => (tick(), p.onThread(c.id))} style={s.junior}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt w="heavy" size={13.5} numberOfLines={1}>
                    U{c.no} · Q{c.q} · {c.unit}
                  </Txt>
                  <Txt size={12} color={C.ink2} numberOfLines={1}>
                    {cardState(c).t} · {agoShort(c.la)}
                  </Txt>
                </View>
                <View style={s.act}>
                  <Txt w="heavy" size={12.5}>
                    உதவு
                  </Txt>
                </View>
              </Pressable>
            ))}
            {p.juniors.slice(0, 4).map((m) => (
              <DoubtLine key={m.id} m={m} last junior onPress={() => p.onLine(m.id)} />
            ))}
          </>
        )}

        {solved.length > 0 && (
          <>
            <Pressable testID="help-solved" accessibilityRole="button" onPress={() => (tick(), setSolvedOpen((o) => !o))} style={s.fold}>
              <Txt w="bold" size={13} color={C.ink2}>
                ✓ தீர்ந்தவை ({solved.length}) {solvedOpen ? "▴" : "›"}
              </Txt>
            </Pressable>
            {solvedOpen && (
              <View style={s.box}>
                {solved.map((c, i) => (
                  <Pressable key={c.id} testID={`help-${c.id}`} accessibilityRole="button" onPress={() => (tick(), p.onThread(c.id))} style={[s.row, i < solved.length - 1 && s.sep]}>
                    <Txt w="heavy" size={13.5} style={{ width: 92 }} numberOfLines={1}>
                      U{c.no} · Q{c.q}
                    </Txt>
                    <Txt size={12.5} color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
                      ✓ {c.unit}
                    </Txt>
                    <Faces pics={(c.who ?? []).map((w) => w.pic).filter((k): k is string => !!k)} />
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}

        <Txt size={12.5} color={C.ink2} style={s.hint}>
          தவறிய கேள்விக்கு 🙋 உதவி கேள்: ஆசிரியர் உன் வழிமுறையைப் பார்த்து விளக்குவார். வேறு எந்தச் சந்தேகமும் கீழே எழுது.
        </Txt>
      </ScrollView>
      <View style={s.askWrap}>
        <AskButton label="🙋 தவறிய கேள்விக்கு உதவி கேள்" testID="help-ask" onPress={() => setAsking(true)} />
      </View>
      <TypeBar api={p.api} mode="ask" grade={p.grade} bottom={insets.bottom} onSent={p.onSent} />
      {asking && <AskHelp api={p.api} worlds={p.worlds} onThread={p.onThread} onClose={() => setAsking(false)} />}
    </View>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <Txt w="heavy" size={11.5} color={C.ink2} style={s.label}>
      {children}
    </Txt>
  );
}

/** One of his questions: an L-line, Level · Q, how it stands (its colour's dot), ➜ his turn. */
function MineLine({ l, last, onPress }: { l: HelpLine; last: boolean; onPress: () => void }) {
  const hs = stateOf(l);
  return (
    <Pressable testID={`mine-q-${l.aid}`} accessibilityRole="button" accessibilityLabel={`Level ${l.n} question ${l.q}`} onPress={() => (tick(), onPress())} style={s.mine}>
      <View style={[s.el, last && s.elLast]} />
      <Txt w="heavy" size={13.5} style={{ width: 66 }}>
        L{l.n} · Q{l.q}
      </Txt>
      <View style={[s.dot, { backgroundColor: TONE_LOOK[toneOf(hs)].dot }]} />
      <Txt size={13} numberOfLines={1} style={{ flex: 1 }}>
        {whoWords(hs, l.at, Date.now(), false)}
      </Txt>
      {hs.turn ? (
        <View style={s.turn}>
          <Txt w="heavy" size={11.5} color={C.goldInk}>
            ➜ உன் முறை
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A doubt: the asker never named (his own: "நீ"), its words, its replies' count. */
function DoubtLine({ m, last, junior, onPress }: { m: UsItem; last: boolean; junior?: boolean; onPress: () => void }) {
  return (
    <Pressable testID={`help-doubt-${m.id}`} accessibilityRole="button" onPress={() => (tick(), onPress())} style={[s.row, s.doubt, !last && s.sep, junior && s.junior]}>
      <Txt size={18}>🙋</Txt>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="bold" size={13} numberOfLines={1}>
          {m.mine ? "உன் சந்தேகம்" : `Grade ${m.g ?? "?"} மாணவர்`} <Txt size={12} color={C.ink3}>{`· ${agoShort(m.at)}`}</Txt>
        </Txt>
        <Txt size={13} color={C.ink2} numberOfLines={1}>
          {m.t ?? "📷"}
        </Txt>
      </View>
      <Txt w="bold" size={12} color={C.ink2}>
        💬 {m.an ?? 0}
      </Txt>
    </Pressable>
  );
}

/** A unit on Help's list: its number, its name, how its questions stand, the faces in it. */
function UnitLine({ u, last, onPress }: { u: UnitSum; last: boolean; onPress: () => void }) {
  const bits = [u.turn ? `➜ ${u.turn} உன் முறை` : "", u.wait ? `⏳ ${u.wait}` : "", u.open - u.wait > 0 ? `💬 ${u.open}` : "", u.solved ? `✓ ${u.solved}` : "", u.blur ? `░ ${u.blur}` : ""].filter(Boolean);
  return (
    <Pressable testID={`help-unit-${u.unitId}`} accessibilityRole="button" accessibilityLabel={`Unit ${u.no} ${u.unit}`} onPress={() => (tick(), onPress())} style={[s.unit, !last && s.sep, u.blur === u.qs && { opacity: 0.55 }]}>
      <View style={s.no}>
        <Txt w="heavy" size={13.5} color={C.ink}>
          U{u.no}
        </Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="heavy" size={15} numberOfLines={1}>
          {u.unit}
        </Txt>
        <Txt size={12.5} color={u.turn ? C.goldInk : C.ink2} w={u.turn ? "bold" : "body"} numberOfLines={1}>
          {bits.join(" · ") || `${u.qs} கேள்விகள்`}
        </Txt>
      </View>
      <Faces pics={u.faces} />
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

type UnitProps = Acts & { api: UsApi; grade: number | null; u: UnitSum; cards: HelpCardT[]; lines: HelpLine[]; onSent: () => void; onBack: () => void };

/** One unit: its Levels in order, each Level's questions on L-lines, how each stands, the faces, his button. */
export function UnitRoom({ api, grade, u, cards, lines, onSent, onBack, onThread, onLevel, worlds }: UnitProps) {
  const insets = useSafeAreaInsets();
  const [asking, setAsking] = useState(false);
  // நானும் (8 Dec 2026, native; it opened the Level's book on the page): the Ask sheet for that question at once.
  const [join, setJoin] = useState<{ n: number; q: number } | null>(null);
  const lvName = (n: number) => {
    const l = worlds.find((w) => w.unitId === u.unitId)?.levels.find((x) => x.n === n);
    return String(l?.nm ?? l?.d ?? n);
  };
  const levels = unitQs(u.unitId, cards, lines);
  return (
    <View style={s.page} testID="room-unit">
      <Head title={u.unit} sub={`Stage ${u.no} · ${u.qs} கேள்விகள்${u.wait ? ` · ⏳ ${u.wait}` : ""}`} onBack={onBack} face={<Sign glyph={<Txt w="heavy" size={13.5}>{`U${u.no}`}</Txt>} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 4, paddingBottom: 18 }}>
        {levels.map((lv) => {
          const blurred = lv.qs.filter((x) => x.card?.me === "blur" && !x.line);
          const open = lv.qs.filter((x) => !(x.card?.me === "blur" && !x.line));
          return (
            <View key={lv.n}>
              <View style={s.lv}>
                <Txt w="heavy" size={11.5} color={C.ink2} style={{ letterSpacing: 0.8 }}>
                  LEVEL {lv.n}
                </Txt>
                <View style={s.lvLine} />
                <Txt size={12} color={C.ink3}>
                  {lv.qs.length}
                </Txt>
              </View>
              {open.map((x, i) => (
                <QLine key={x.key} x={x} first={i === 0} last={i === open.length - 1 && !blurred.length} onThread={onThread} onJoin={() => setJoin({ n: x.n, q: x.q })} />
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
      <View style={s.askWrap}>
        <AskButton label="🙋 இந்த அலகில் உதவி கேள்" testID="unit-ask" onPress={() => setAsking(true)} />
      </View>
      <TypeBar api={api} mode="ask" grade={grade} bottom={insets.bottom} onSent={onSent} />
      {asking && <AskHelp api={api} worlds={worlds} unitId={u.unitId} onThread={onThread} onClose={() => setAsking(false)} />}
      {join && (
        <AskSheet
          api={api}
          l={{ unitId: u.unitId, no: u.no, ta: u.unit, n: join.n, name: lvName(join.n), got: 0, max: 0 }}
          q={join.q}
          onClose={() => setJoin(null)}
          onDone={(id) => {
            setJoin(null);
            onThread(id);
          }}
        />
      )}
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
      <View style={[s.qel, first && s.qelFirst, last && s.qelLast]} />
      <Txt w="heavy" size={14.5} style={{ width: 40 }}>
        Q{x.q}
      </Txt>
      <View style={{ flex: 1, minWidth: 0, alignItems: "flex-start" }}>
        <StatePill tone={st.tone} t={st.t} />
      </View>
      <Faces pics={pics} />
      {hs?.turn ? (
        <View style={s.turn}>
          <Txt w="heavy" size={11.5} color={C.goldInk}>
            ➜ உன் முறை
          </Txt>
        </View>
      ) : c?.me === "metoo" && !l ? (
        <Pressable testID={`help-metoo-${x.q}`} accessibilityRole="button" onPress={() => (tick(), onJoin())} style={s.act} hitSlop={6}>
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
  label: { marginTop: 16, marginBottom: 6, marginHorizontal: 16, letterSpacing: 0.9 },
  uHead: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 2 },
  mine: { flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingLeft: 40, paddingRight: 14 },
  el: { position: "absolute", left: 22, top: -6, bottom: 0, width: 12, borderLeftWidth: 2, borderColor: C.line2 },
  elLast: { bottom: 21, borderBottomWidth: 2, borderBottomLeftRadius: 9 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  turn: { height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: C.gold, justifyContent: "center" },
  none: { textAlign: "center", paddingVertical: 14 },
  box: { marginHorizontal: 12, backgroundColor: "#ffffff", borderRadius: 18, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, minHeight: 48 },
  doubt: { paddingVertical: 8 },
  sep: { borderBottomWidth: 1, borderBottomColor: C.line },
  unit: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 60 },
  no: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.lav, alignItems: "center", justifyContent: "center" },
  faceRing: { borderRadius: 13, borderWidth: 2, borderColor: "#ffffff" },
  junior: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 12, marginBottom: 8, paddingHorizontal: 12, minHeight: 52, borderRadius: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.line2, backgroundColor: "#ffffff" },
  fold: { marginTop: 14, marginHorizontal: 16, height: 36, justifyContent: "center" },
  hint: { marginTop: 16, marginHorizontal: 20, textAlign: "center", lineHeight: 19 },
  // The skeleton's button at the bottom of Help and of a unit (Ask help on a wrong question), over the doubt box.
  askWrap: { backgroundColor: "#ffffff", borderTopWidth: 1, borderTopColor: C.line, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 2 },
  lv: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, marginBottom: 2 },
  lvLine: { flex: 1, height: 1, backgroundColor: C.line2 },
  q: { flexDirection: "row", alignItems: "center", gap: 8, height: 50, paddingLeft: 22 },
  qel: { position: "absolute", left: 8, top: -25, bottom: 0, width: 12, borderLeftWidth: 2, borderColor: C.line2 },
  qelFirst: { top: -2 },
  qelLast: { bottom: 24, borderBottomWidth: 2, borderBottomLeftRadius: 10 },
  act: { height: 32, paddingHorizontal: 12, borderRadius: 12, borderWidth: 2, borderColor: C.ink, backgroundColor: "#ffffff", justifyContent: "center" },
  blur: { marginTop: 6, marginLeft: 22, padding: 12, borderRadius: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.line2, gap: 8, backgroundColor: "#ffffff" },
  bar: { height: 10, borderRadius: 5, backgroundColor: C.line },
});
