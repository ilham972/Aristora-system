// Thread inside the hub (12 Nov 2026 the Thread tab; 16 Nov 2026 the pipeline; 4 Dec 2026 a place on the rail): his
// online explanations, one row a thread. Pending · Follow-up · Understood · Closed with their counts (Follow-up's red
// number: the teacher answered and he hasn't), his Stages as a filter, each row the teacher who explains, the question,
// where it stands. It opens on what waits on him. A thread itself is the family app's own screen until Part 2.

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { HelpLine } from "../../../convex/help";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { agoShort, openStage, STAGES, stageRows, threadWords, waitsOnHim, type Stage } from "./logic";
import { Chip, Empty, Face, tick } from "./parts";

/** A stage's colour (the family app's stage dot): red, gold, blue, grey. */
const DOT: Record<Stage, string> = { pend: C.wrong, fol: C.gold3d, und: C.right, closed: C.ink3 };

export function ThreadList({ lines, level, onOpen }: { lines: HelpLine[] | null; level: (unitId: string, n: number) => { no: number; name: string } | null; onOpen: (id: string) => void }) {
  const [picked, setPicked] = useState<Stage | null>(null);
  const [unit, setUnit] = useState<string | null>(null);
  if (!lines) return <ScrollView style={s.page} />;
  if (!lines.length)
    return (
      <ScrollView style={s.page} testID="place-thread">
        <Empty emoji="🎧" text="இன்னும் thread இல்லை. Check செய்த பின், தவறிய கேள்வியில் 🎧 Explain online ஐத் தொடு. ஆசிரியரின் விளக்கம் இங்கே வரும்." />
      </ScrollView>
    );
  const at = openStage(lines, picked);
  const stages = [...new Map(lines.filter((l) => l.sg === at).map((l) => [l.unitId, l.no])).entries()];
  const rows = stageRows(lines, at, unit);
  return (
    <ScrollView style={s.page} contentContainerStyle={{ paddingBottom: 40 }} testID="place-thread">
      <View style={s.pipe} accessibilityRole="tablist">
        {STAGES.map(([st, w]) => {
          const n = new Set(lines.filter((l) => l.sg === st).map((l) => l.id)).size;
          const hot = st === "fol" ? lines.filter((l) => l.sg === "fol" && waitsOnHim(l)).length : 0;
          return (
            <Pressable
              key={st}
              accessibilityRole="tab"
              accessibilityState={{ selected: at === st }}
              accessibilityLabel={`${w} ${n}`}
              onPress={() => {
                tick();
                setPicked(st);
                setUnit(null);
              }}
              style={[s.stage, at === st && s.stageOn]}
            >
              <View style={s.stageTop}>
                <View style={[s.sdot, { backgroundColor: DOT[st] }]} />
                <Txt w="heavy" size={16} color={at === st ? "#ffffff" : n ? C.ink : C.ink3}>
                  {n}
                </Txt>
              </View>
              <Txt w="bold" size={10.5} color={at === st ? "#ffffff" : C.ink2} numberOfLines={1}>
                {w}
              </Txt>
              {hot > 0 && (
                <View style={s.hot}>
                  <Txt w="heavy" size={10.5} color="#ffffff">
                    {hot}
                  </Txt>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      {stages.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.units}>
          <Chip label="All" on={!unit} onPress={() => setUnit(null)} />
          {stages.map(([u, no]) => (
            <Chip key={u} label={`Stage ${no}`} on={unit === u} onPress={() => setUnit(u)} />
          ))}
        </ScrollView>
      )}
      {rows.length === 0 ? (
        <Empty emoji="✨" text={at === "closed" ? "மூடிய thread இல்லை." : "எதுவும் இல்லை."} />
      ) : (
        <View style={s.card}>
          {rows.map((l, i) => {
            const lv = level(l.unitId, l.n);
            const cut = at === "fol" && i > 0 && waitsOnHim(rows[i - 1]) && !waitsOnHim(l);
            return (
              <View key={l.id}>
                {cut && (
                  <Txt w="bold" size={12} color={C.ink3} style={s.cut}>
                    ஆசிரியருக்காக
                  </Txt>
                )}
                <Pressable testID={`thread-${l.id}`} accessibilityRole="button" accessibilityLabel={`Q${l.q}`} onPress={() => (tick(), onOpen(l.id))} style={[s.row, l.fresh && s.fresh]}>
                  <Face name={l.tname} size={40} tch />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={s.rowTop}>
                      <Txt w="heavy" size={15.5}>
                        Q{l.q}
                      </Txt>
                      {(l.k ?? 1) > 1 && (
                        <Txt w="bold" size={12} color={C.ink2}>
                          👥 {l.k}
                        </Txt>
                      )}
                    </View>
                    <Txt size={12.5} color={C.ink2} numberOfLines={1}>
                      Stage {lv?.no ?? l.no} · Level {lv?.name ?? l.n}
                      {l.sg !== "closed" ? ` · ${l.tname}` : ""}
                    </Txt>
                    <View style={s.said}>
                      <View style={[s.sdot, { backgroundColor: DOT[l.sg] }]} />
                      <Txt w={waitsOnHim(l) ? "bold" : "semi"} size={13} color={waitsOnHim(l) ? C.wrongInk : C.ink2} numberOfLines={1}>
                        {threadWords(l)}
                      </Txt>
                    </View>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <Txt size={11.5} color={C.ink3}>
                      {agoShort(l.la)}
                    </Txt>
                    {l.fresh && <View style={s.new} />}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}


const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  pipe: { flexDirection: "row", gap: 5, marginHorizontal: 10, marginTop: 12, padding: 4, borderRadius: 18, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
  stage: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 14 },
  stageOn: { backgroundColor: C.brand },
  stageTop: { flexDirection: "row", alignItems: "center", gap: 5 },
  sdot: { width: 9, height: 9, borderRadius: 5 },
  hot: { position: "absolute", top: -5, right: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: C.wrong, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#ffffff" },
  units: { gap: 6, paddingHorizontal: 10, paddingVertical: 10 },
  card: { marginHorizontal: 10, marginTop: 8, borderRadius: 18, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, overflow: "hidden" },
  cut: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4, backgroundColor: C.bg },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line },
  fresh: { backgroundColor: C.brandSoft },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  said: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  new: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.brand },
});
