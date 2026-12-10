// His grade's place and ARISTORA's (4 Dec 2026, his answer: "his grade and ARISTORA as two places"): each a list of
// rooms showing their last message: the group chat (his grade's own, Everyone, a teacher's), then the rooms of lines
// (the family app's chips, each a room: 📣 Notices, ❓ Questions, 🎉 Wins, 🙋 Doubts, 💡 Learned). A room of lines open:
// its cards, what he can write there (🙋 a doubt, 💡 what he learned), and at its end ▶ Continue: the community always
// ends in learning.

import { useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import type { ChatLine } from "../../../convex/chat";
import type { UsItem } from "../../../convex/lib/us";
import { Press, Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { byOwl, Card, MARK, OWL_NAME } from "./Card";
import { ChatRow } from "./Chats";
import { agoShort, liveAt, type FeedRoom, type Place, type RoomSum } from "./logic";
import { Empty, Face, Head, tick } from "./parts";
import { usePics } from "./pics";

/** Each room of lines: its emoji, name, and a line under it. */
export const ROOM_LOOK: Record<FeedRoom, { emo: string; name: string; sub: string; none: string }> = {
  notice: { emo: "📣", name: "Notices", sub: "ஆசிரியர்களின் அறிவிப்புகள்", none: "இப்போது அறிவிப்புகள் இல்லை." },
  q: { emo: "❓", name: "Questions", sub: "ஆசிரியரின் கேள்விகள்: உன் விடை", none: "இப்போது கேள்விகள் இல்லை." },
  win: { emo: "🎉", name: "Wins", sub: "வெற்றிகள், பிறந்தநாள்கள், shout-outs", none: "இன்னும் எதுவும் இல்லை. முதல் Level செய்தால், Aristoo உன்னைப் பற்றி இங்கே சொல்லும்!" },
  ask: { emo: "🙋", name: "Doubts", sub: "சந்தேகம் கேள், நண்பருக்கு உதவு", none: "இப்போது சந்தேகங்கள் இல்லை." },
  learn: { emo: "💡", name: "Learned", sub: "இன்று கற்றது", none: "இன்னும் 💡 பதிவுகள் இல்லை. முதலாவது உன்னுடையதா?" },
};

/** A line on a room's row: who, and its words in short. */
function preview(m: UsItem): string {
  const who = byOwl(m) ? OWL_NAME : m.k === "post" || m.k === "shout" ? `${m.by ?? ""} ஆசிரியர்` : m.k === "ask" ? (m.mine ? "நீ" : "ஒருவர்") : (m.n ?? OWL_NAME);
  const words = m.k === "post" || m.k === "ask" || m.k === "learn" ? (m.t ?? "📷") : `${MARK[m.k]} ${m.n ?? ""}`.trim();
  return `${who}: ${words}`.replace(/\s+/g, " ");
}

type PlaceProps = {
  place: Place;
  groups: ChatLine[];
  rooms: RoomSum[];
  welcome?: string | null;
  onGroup: (id: string) => void;
  onRoom: (r: FeedRoom) => void;
  onPlay: () => void;
};

/** A place: its groups and its rooms of lines, each with its newest; ▶ Continue at the end. */
export function PlaceList({ place, groups, rooms, welcome, onGroup, onRoom, onPlay }: PlaceProps) {
  const [whole, setWhole] = useState(false);
  return (
    <ScrollView style={s.page} contentContainerStyle={{ paddingBottom: 40 }} testID={`place-${place}`}>
      {!!welcome && (
        <Pressable accessibilityRole="button" onPress={() => (tick(), setWhole(!whole))} style={s.welcome}>
          <Txt size={14.5} numberOfLines={whole ? undefined : 2}>
            {welcome}
          </Txt>
          {!whole && (
            <Txt w="bold" size={12.5} color={C.brand}>
              மேலும் ›
            </Txt>
          )}
        </Pressable>
      )}
      {groups.length > 0 && (
        <View style={s.card}>
          {groups.map((r) => (
            <ChatRow key={r.id} r={r} quiet onOpen={() => onGroup(r.id)} />
          ))}
        </View>
      )}
      <View style={s.card}>
        {rooms.map((r) => {
          const look = ROOM_LOOK[r.room];
          return (
            <Pressable key={r.room} testID={`room-${place}-${r.room}`} accessibilityRole="button" accessibilityLabel={look.name} onPress={() => (tick(), onRoom(r.room))} style={[s.row, r.fresh > 0 && s.rowNew]}>
              <View style={s.tile}>
                <Txt size={22}>{place === "all" && r.room === "win" ? "🏆" : look.emo}</Txt>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt w="heavy" size={15.5} numberOfLines={1}>
                  {look.name}
                </Txt>
                <Txt size={13} color={r.fresh ? C.ink : C.ink2} w={r.fresh ? "semi" : "body"} numberOfLines={1}>
                  {r.last ? preview(r.last) : look.sub}
                </Txt>
              </View>
              <View style={{ alignItems: "flex-end", gap: 5 }}>
                {r.last && (
                  <Txt size={11.5} color={C.ink3}>
                    {agoShort(liveAt(r.last))}
                  </Txt>
                )}
                {r.fresh > 0 && (
                  <View style={s.un}>
                    <Txt w="heavy" size={11} color="#ffffff">
                      {r.fresh > 20 ? "20+" : r.fresh}
                    </Txt>
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={s.end}>
        <Txt w="semi" size={13.5} color={C.ink2} style={{ textAlign: "center" }}>
          ஒரு Level செய்: நாளை Aristoo உன்னைப் பற்றி இங்கே சொல்லும்!
        </Txt>
        <Press label="▶ Continue" tone="gold" onPress={onPlay} style={{ alignSelf: "stretch" }} />
      </View>
    </ScrollView>
  );
}

type FeedProps = {
  room: FeedRoom;
  place: Place;
  placeName: string;
  items: UsItem[];
  me: { name: string; pic?: string };
  fresh: (m: UsItem) => boolean;
  clapped: string[];
  busy: boolean;
  onReload: () => void;
  onBack: () => void;
  onOpen: (id: string) => void;
  onClap: (m: UsItem) => void;
  onMate: (id: string) => void;
  onPlay: () => void;
  onWrite: (k: "ask" | "learn") => void;
};

/** A room of lines, open. */
export function FeedRoomScreen(p: FeedProps) {
  const look = ROOM_LOOK[p.room];
  usePics([p.me.pic, ...p.items.flatMap((m) => [m.pic, m.bp, ...(m.ppl ?? []).map((x) => x.pic), ...(m.lp ?? []).map((x) => x.pic)])].slice(0, 60));
  const write =
    p.room === "ask" ? (
      <Pressable accessibilityRole="button" accessibilityLabel="Ask a doubt" onPress={() => (tick(), p.onWrite("ask"))} style={s.write}>
        <Txt size={22}>🙋</Txt>
        <Txt w="bold" size={15} color={C.brand}>
          சந்தேகம் கேள்…
        </Txt>
      </Pressable>
    ) : p.room === "learn" ? (
      <Pressable accessibilityRole="button" accessibilityLabel="Share what you learned" onPress={() => (tick(), p.onWrite("learn"))} style={s.write}>
        <Face name={p.me.name} pic={p.me.pic} size={32} />
        <Txt w="bold" size={15} color={C.brand} style={{ flex: 1 }} numberOfLines={1}>
          💡 இன்று என்ன கற்றாய்? பகிர்…
        </Txt>
      </Pressable>
    ) : null;
  return (
    <View style={s.page}>
      <Head title={`${place(p.place, p.room)} ${look.name}`} sub={`${p.placeName} · ${look.sub}`} onBack={p.onBack} />
      <FlatList
        testID="feed-list"
        data={p.items}
        keyExtractor={(m) => m.id}
        refreshControl={<RefreshControl refreshing={p.busy} onRefresh={p.onReload} colors={[C.brand]} />}
        ListHeaderComponent={write ?? undefined}
        renderItem={({ item: m }) => (
          <Card m={m} fresh={p.fresh(m)} done={p.clapped.includes(m.id)} onClap={() => p.onClap(m)} onPlay={p.onPlay} onMate={p.onMate} onOpen={() => p.onOpen(m.id)} />
        )}
        ListEmptyComponent={<Empty emoji={look.emo} text={look.none} />}
        ListFooterComponent={
          <View style={s.end}>
            <Txt w="semi" size={13.5} color={C.ink2} style={{ textAlign: "center" }}>
              {p.items.length ? "இன்றைய செய்திகள் இவ்வளவுதான். ஒரு Level செய்: நாளை நீயும் இங்கே வருவாய்!" : "முதல் Level செய்தால், Aristoo உன்னைப் பற்றி இங்கே சொல்லும்!"}
            </Txt>
            <Press label="▶ Continue" tone="gold" onPress={p.onPlay} style={{ alignSelf: "stretch" }} />
          </View>
        }
        contentContainerStyle={{ paddingBottom: 30 }}
      />
    </View>
  );
}

const place = (pl: Place, r: FeedRoom) => (pl === "all" && r === "win" ? "🏆" : ROOM_LOOK[r].emo);

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  welcome: { marginHorizontal: 10, marginTop: 6, padding: 12, borderRadius: 18, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.brandMid, gap: 4 },
  card: { marginHorizontal: 10, marginTop: 10, borderRadius: 18, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  rowNew: { backgroundColor: C.brandSoft },
  tile: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  un: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  end: { alignItems: "center", gap: 10, marginTop: 18, marginHorizontal: 16 },
  write: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 10, marginTop: 12, paddingHorizontal: 14, height: 54, borderRadius: 20, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: C.brandMid },
});
