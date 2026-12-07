// A room of Us's cards (8 Dec 2026): 📣 Notices (teachers' notices) and 🎉 Wins (the owl's wins, teachers' shout-outs),
// each as a chat: newest at the bottom (his "here they have to scroll below to see the new content ... exactly like a
// Discord or WhatsApp"), by day, every card as before (Card.tsx: 👏, the 🎂 / 👋 buttons, the talk's count and faces). A
// card opens its talk (the family app's line, over the room: Main.tsx), a name his profile. Nobody types here: teachers
// and the owl post, students cheer and talk inside a line.

import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { UsItem } from "../../../convex/lib/us";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { Card } from "./Card";
import { lineText } from "./home";
import { dayNo, dayWords } from "./logic";
import { Empty, Head, tick } from "./parts";

type Row = { k: "day"; id: string; at: number } | { k: "m"; id: string; m: UsItem };

type Props = {
  id: "notices" | "wins";
  title: string;
  sub: string;
  glyph: string;
  /** Newest first, as the server sends them. */
  lines: UsItem[];
  clapped: string[];
  /** A line is fresh (a dot) when it came after he last opened the room. */
  since: number;
  foot: string;
  empty: string;
  onClap: (m: UsItem) => void;
  onOpen: (id: string) => void;
  onMate: (id: string) => void;
  onPlay: () => void;
  onBack: () => void;
};

export function Stream({ id, title, sub, glyph, lines, clapped, since, foot, empty, onClap, onOpen, onMate, onPlay, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const pinned = lines.filter((m) => m.pin);
  const chrono = [...lines].sort((a, b) => a.at - b.at);
  const rows: Row[] = [];
  chrono.forEach((m, i) => {
    if (i === 0 || dayNo(chrono[i - 1].at) !== dayNo(m.at)) rows.push({ k: "day", id: `d${dayNo(m.at)}`, at: m.at });
    rows.push({ k: "m", id: m.id, m });
  });
  rows.reverse();
  return (
    <View style={s.page} testID={`room-${id}`}>
      <Head
        title={title}
        sub={sub}
        onBack={onBack}
        face={
          <View style={s.face}>
            <Txt size={20}>{glyph}</Txt>
          </View>
        }
      />
      {pinned.length > 0 && (
        <Pressable accessibilityRole="button" onPress={() => (tick(), onOpen(pinned[0].id))} style={s.pin} testID={`room-${id}-pin`}>
          <Txt size={14}>📌</Txt>
          <Txt w="semi" size={13.5} numberOfLines={1} style={{ flex: 1 }}>
            {lineText(pinned[0])}
          </Txt>
          {pinned.length > 1 && (
            <Txt size={12} color={C.ink2}>
              {pinned.length}
            </Txt>
          )}
        </Pressable>
      )}
      {lines.length === 0 ? (
        <View style={{ flex: 1, justifyContent: "center" }}>
          <Empty text={empty} emoji={glyph} />
        </View>
      ) : (
        <FlatList
          data={rows}
          inverted
          keyExtractor={(x) => x.id}
          contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10 }}
          initialNumToRender={6}
          windowSize={7}
          renderItem={({ item }) =>
            item.k === "day" ? (
              <View style={s.day}>
                <Txt w="bold" size={12} color={C.ink2}>
                  {dayWords(item.at)}
                </Txt>
              </View>
            ) : (
              <Card
                m={item.m}
                fresh={!item.m.mine && Math.max(item.m.at, item.m.la ?? 0) > since}
                done={clapped.includes(item.m.id)}
                onClap={() => onClap(item.m)}
                onPlay={onPlay}
                onMate={onMate}
                onOpen={() => onOpen(item.m.id)}
              />
            )
          }
        />
      )}
      <Txt size={13} color={C.ink2} style={[s.foot, { paddingBottom: insets.bottom + 14 }]}>
        {foot}
      </Txt>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  face: { width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" },
  pin: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, height: 44, backgroundColor: "#ffffff", borderBottomWidth: 1, borderBottomColor: C.line },
  day: { alignSelf: "center", marginTop: 12, marginBottom: 4, paddingHorizontal: 12, paddingVertical: 3, borderRadius: 11, backgroundColor: C.lav },
  foot: { textAlign: "center", backgroundColor: "#ffffff", paddingTop: 12, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: C.line, lineHeight: 19 },
});
