// For you: the bell's page inside the hub (8 Nov 2026 the bell's page; 4 Dec 2026, his answer: "the bell's page moves
// inside as For you"). Everything for him, newest first, by day: his teachers' answers, retakes and messages on his
// photos (a tap opens that Level's book) and Us's lines for him (a comment, a reply, @ his name, reactions, a teacher's
// ✓ or her look, her correction, a new question, a shout-out: a tap opens that line). Its red number on the rail is the
// honest one. Opening it reads Us's lines (us:seen); a Level's lines are read when its book opens, as before.

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { BellItem, FamilyMe } from "../../../convex/family";
import type { UsInboxItem } from "../../../convex/lib/usTalk";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { stamp, youRows, type YouRow, type YouShow } from "./logic";
import { Chip, Empty, Face, tick } from "./parts";
import { usePics } from "./pics";

/** A teacher's answer on his photo, in his words. */
const LOOK: Record<BellItem["what"], (b: BellItem) => string> = {
  done: (b) => `திருத்தியவர்: ${b.by}`,
  retake: (b) => `${b.by}: மீண்டும் படம் எடு`,
  ask: (b) => `${b.by} கேட்கிறார்: ${b.ask ?? ""}`,
};

/** Us's lines for him, in his words (the family app's bellSheet.tsx US_LOOK). */
const US_LOOK: Record<UsInboxItem["k"], (b: UsInboxItem) => string> = {
  c: (b) => `${b.n}${b.tch ? " ஆசிரியர்" : ""}: “${b.t ?? "📷"}”`,
  r: (b) => `${b.n}${b.tch ? " ஆசிரியர்" : ""} உனக்குப் பதில்: “${b.t ?? "📷"}”`,
  l: (b) =>
    `${b.t ?? "👏"} ${b.n}${(b.x ?? 1) > 1 ? ` + ${(b.x ?? 1) - 1}` : ""} ${!b.t || b.t === "👏" ? "உன் வார்த்தைகளைப் பாராட்டினார்" : "உன் வார்த்தைகளுக்கு react செய்தார்"}${(b.x ?? 1) > 1 ? "கள்" : ""}`,
  m: (b) => `@ ${b.n}${b.tch ? " ஆசிரியர்" : ""} உன்னை tag செய்தார்: “${b.t ?? "📷"}”`,
  clap: (b) => `👏 ${b.n}${(b.x ?? 1) > 1 ? ` + ${(b.x ?? 1) - 1}` : ""} உன்னைப் பாராட்டினார்${(b.x ?? 1) > 1 ? "கள்" : ""}`,
  tclap: (b) => `👏 ${b.n} ஆசிரியர் உன்னைப் பாராட்டினார்`,
  ok: (b) => `✓ ${b.n} ஆசிரியர்: சரி!${b.x ? ` +${b.x} XP` : ""}${b.t ? ` “${b.t}”` : ""}`,
  no: (b) => `${b.n} ஆசிரியர் பார்த்தார்${b.t ? `: “${b.t}”` : ""}`,
  fix: (b) => `✎ ${b.n} ஆசிரியர்: “${b.t ?? ""}”`,
  q: (b) => `❓ ${b.n} ஆசிரியர் ஒரு கேள்வி கேட்கிறார்`,
  shout: (b) => `🌟 ${b.n} ஆசிரியர் உனக்கு shout-out கொடுத்தார்!`,
};

/** The mark on a face: what it is at a glance. */
const MARKS: Record<string, string> = { done: "✓", retake: "📷", ask: "💬", c: "💬", r: "↩", m: "@", l: "👏", clap: "👏", tclap: "👏", ok: "✓", no: "👀", fix: "✎", q: "❓", shout: "🌟" };

export function ForYou({ me, level, onBook, onLine }: { me: FamilyMe | null; level: (unitId: string, n: number) => { no: number; name: string } | null; onBook: (unitId: string, n: number) => void; onLine: (id: string) => void }) {
  const [show, setShow] = useState<YouShow>("all");
  const bell = me?.bell ?? [];
  const us = me?.inbox;
  usePics((us ?? []).map((u) => u.pic));
  const groups = youRows(bell, us, show);
  const row = (x: YouRow) => {
    if (x.b) {
      const b = x.b;
      const l = level(b.unitId, b.n);
      return (
        <Pressable key={`${b.unitId}.${b.n}.${b.q}.${b.what}.${b.at}`} testID={`you-${b.what}-${b.n}-${b.q}`} accessibilityRole="button" onPress={() => (tick(), onBook(b.unitId, b.n))} style={[s.item, b.fresh && s.fresh]}>
          <View>
            <Face name={b.by || "?"} size={38} />
            <Mark t={MARKS[b.what]} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt w={b.fresh ? "bold" : "semi"} size={14.5} numberOfLines={3}>
              {LOOK[b.what](b)}
            </Txt>
            <Txt size={12} color={C.ink3}>
              Stage {l?.no ?? b.no} · Level {l?.name ?? b.n} · Q{b.q} · {stamp(b.at)}
            </Txt>
          </View>
          {b.fresh && <View style={s.dot} />}
        </Pressable>
      );
    }
    const u = x.u!;
    return (
      <Pressable key={u.id} testID={`you-${u.id}`} accessibilityRole="button" onPress={() => (tick(), onLine(u.mid))} style={[s.item, u.fresh && s.fresh]}>
        <View>
          <Face name={u.n || "?"} pic={u.pic} size={38} tch={u.tch} />
          <Mark t={u.k === "l" && u.t ? u.t : MARKS[u.k]} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt w={u.fresh ? "bold" : "semi"} size={14.5} numberOfLines={3}>
            {US_LOOK[u.k](u)}
          </Txt>
          <Txt size={12} color={C.ink3}>
            Us · {stamp(u.at)}
          </Txt>
        </View>
        {u.fresh && <View style={s.dot} />}
      </Pressable>
    );
  };
  return (
    <ScrollView style={s.page} contentContainerStyle={{ paddingBottom: 40 }} testID="place-you">
      <View style={s.chips}>
        <Chip label="எல்லாம்" on={show === "all"} onPress={() => setShow("all")} />
        <Chip label="✓ திருத்தம்" on={show === "class"} onPress={() => setShow("class")} />
        <Chip label="Us" on={show === "us"} onPress={() => setShow("us")} />
      </View>
      {groups.length === 0 ? (
        <Empty emoji="😴" text="இன்னும் எதுவும் இல்லை. உன் ஆசிரியர் திருத்தியதும், யாராவது உனக்கு எழுதியதும் இங்கே வரும்." />
      ) : (
        groups.map((g) => (
          <View key={g.h}>
            <Txt w="heavy" size={12.5} color={C.ink2} style={s.day}>
              {g.h}
            </Txt>
            <View style={s.card}>{g.list.map(row)}</View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function Mark({ t }: { t: string }) {
  return (
    <View style={s.mark}>
      <Txt size={11}>{t}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  chips: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4, flexWrap: "wrap" },
  day: { marginTop: 12, marginBottom: 6, marginHorizontal: 16 },
  card: { marginHorizontal: 10, borderRadius: 18, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line },
  fresh: { backgroundColor: C.brandSoft },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.wrong },
  mark: { position: "absolute", right: -4, bottom: -3, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", paddingHorizontal: 2 },
});
