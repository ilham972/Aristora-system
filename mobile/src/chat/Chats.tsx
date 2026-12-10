// Chats inside the hub (8 Nov 2026 private chats; 12 Nov 2026 Members; 4 Dec 2026 a place on the rail): his private
// chats, newest first, with the last message; then Members: everyone in ARISTORA, teachers first, then each grade, a
// search and grade chips, 💬 only where his rule allows (decided on the server: a boy with boys, a girl with girls, any
// grade; anyone with a teacher), a name = his profile. His groups live in his grade's place and in ARISTORA's.
// Since 6 Dec 2026 the Chats tab (ChatsPage.tsx) uses ChatRow, and Members on its + page.

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import type { ChatLine, ChatPeople, ChatPerson } from "../../../convex/chat";
import type { HelpLine } from "../../../convex/help";
import { problemWords } from "../lib/net";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C, FONT, W } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { UsApi } from "./api";
import { agoShort, aristooText, stateOf, threadName, toneOf, whoWords, type AristooBadge } from "./logic";
import { TONE_LOOK } from "./MineTree";
import { Chip, Empty, Face, GChip, TchTag, tick } from "./parts";
import { usePics } from "./pics";
import { RoomFace } from "./Room";

const GRADES = [6, 7, 8, 9, 10, 11];

/** A chat on a list: its picture, name, the last message, when, how many new. */
export function ChatRow({ r, onOpen, quiet = false }: { r: ChatLine; onOpen: () => void; quiet?: boolean }) {
  return (
    <Pressable testID={`chat-${r.id}`} accessibilityRole="button" accessibilityLabel={r.name} onPress={() => (tick(), onOpen())} style={[s.row, r.un > 0 && !quiet && s.rowNew]}>
      <RoomFace r={r} size={44} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={s.nameRow}>
          <Txt w="heavy" size={15.5} numberOfLines={1} style={{ flexShrink: 1 }}>
            {r.name}
          </Txt>
          {r.tch && <TchTag />}
          {r.g !== undefined && r.k === "d" && <GChip g={r.g} />}
          {r.ro && <Txt size={12}>📣</Txt>}
        </View>
        <Txt size={13} color={r.un ? C.ink : C.ink2} w={r.un ? "semi" : "body"} numberOfLines={1}>
          {r.lt ? `${r.mine ? "நீ" : (r.ln ?? "")}: ${r.lt}` : r.k === "g" ? "இன்னும் யாரும் எழுதவில்லை: முதலில் நீ! 👋" : "வணக்கம் சொல் 👋"}
        </Txt>
      </View>
      <View style={{ alignItems: "flex-end", gap: 5 }}>
        {r.la ? (
          <Txt size={11.5} color={C.ink3}>
            {agoShort(r.la)}
          </Txt>
        ) : null}
        {r.un ? (
          <View style={[s.un, quiet && { backgroundColor: C.brand }]}>
            <Txt w="heavy" size={11} color="#ffffff">
              {r.un > 20 ? "20+" : r.un}
            </Txt>
          </View>
        ) : r.blk ? (
          <Txt size={13}>⛔</Txt>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * Aristoo, the first chat on Us's list (10 Dec 2026): its face, its name with AI (it is never a person), its newest
 * line, when, and 1 when it has something new. Opens its own screen (owlTalk/, Main.tsx).
 */
export function AristooRow({ owl, onOpen }: { owl: AristooBadge; onOpen: () => void }) {
  return (
    <Pressable testID="us-aristoo" accessibilityRole="button" accessibilityLabel="Aristoo" onPress={() => (tick(), onOpen())} style={[s.row, owl.dot && s.rowNew]}>
      <View style={s.aFace} importantForAccessibility="no-hide-descendants">
        <Owl size={38} still />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={s.nameRow}>
          <Txt w="heavy" size={15.5} numberOfLines={1} style={{ flexShrink: 1 }}>
            Aristoo
          </Txt>
          <View style={s.aiTag}>
            <Txt w="heavy" size={10.5} color={C.brand2}>
              AI
            </Txt>
          </View>
        </View>
        <Txt size={13} color={owl.dot ? C.ink : C.ink2} w={owl.dot ? "semi" : "body"} numberOfLines={1}>
          {aristooText(owl)}
        </Txt>
      </View>
      <View style={{ alignItems: "flex-end", gap: 5 }}>
        {owl.last && !owl.wait ? (
          <Txt size={11.5} color={C.ink3}>
            {agoShort(owl.last.at)}
          </Txt>
        ) : null}
        {owl.dot ? (
          <View style={s.un} testID="us-aristoo-dot">
            <Txt w="heavy" size={11} color="#ffffff">
              1
            </Txt>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** One of his questions' threads on a list: 🙋 in its state's colour (Us's six), Q · the unit, its last word or where it stands. */
export function ThreadRow({ l, onOpen }: { l: HelpLine; onOpen: () => void }) {
  const hs = stateOf(l);
  const tone = TONE_LOOK[toneOf(hs)].dot;
  const fresh = !!l.fresh || !!hs.turn;
  return (
    <Pressable testID={`chats-thread-${l.id}`} accessibilityRole="button" accessibilityLabel={`Question ${l.q}`} onPress={() => (tick(), onOpen())} style={[s.row, fresh && s.rowNew]}>
      <View style={[s.qFace, { borderColor: tone }]}>
        <Txt size={21} style={{ lineHeight: 26 }}>
          🙋
        </Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="heavy" size={15.5} numberOfLines={1}>
          {threadName(l)}
        </Txt>
        <Txt size={13} color={fresh ? C.ink : C.ink2} w={fresh ? "semi" : "body"} numberOfLines={1}>
          {l.lt ? `${l.ln ?? ""}: ${l.lt}` : `${whoWords(hs, l.at)} · Stage ${l.no}`}
        </Txt>
      </View>
      <View style={{ alignItems: "flex-end", gap: 5 }}>
        <Txt size={11.5} color={C.ink3}>
          {agoShort(l.la)}
        </Txt>
        {fresh ? <View style={[s.dot, { backgroundColor: hs.turn ? C.gold : C.brand }]} accessibilityLabel="New" /> : <View style={[s.stage, { backgroundColor: tone }]} />}
      </View>
    </Pressable>
  );
}

/** Members: the rule, a search, the chips, teachers then each grade; 💬 where his rule allows, a name = his profile. */
export function Members({ api, people, onRoom, onMate }: { api: UsApi; people: ChatPeople | null; onRoom: (id: string) => void; onMate: (sid: string) => void }) {
  const [find, setFind] = useState("");
  const [g, setG] = useState<number | "t" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const f = find.trim().toLowerCase();
  const fits = (p: ChatPerson) => !f || p.n.toLowerCase().includes(f);
  const tch = (people?.tch ?? []).filter((p) => (g === null || g === "t") && fits(p));
  const st = g === "t" ? [] : (people?.st ?? []).filter((p) => (g === null || g === p.g) && fits(p));
  usePics([...tch, ...st].slice(0, 60).map((p) => p.pic));
  const open = async (p: ChatPerson) => {
    if (busy) return;
    setBusy(p.w);
    tick();
    try {
      const r = await api.dm(p.w);
      onRoom(r.id);
    } catch (e) {
      toast(problemWords(e));
    } finally {
      setBusy(null);
    }
  };
  const person = (p: ChatPerson) => (
    <View key={p.w} style={[s.person, p.me && { backgroundColor: C.brandSoft }]}>
      <Pressable style={s.personL} disabled={!p.w.startsWith("s:")} onPress={() => (tick(), onMate(p.w.slice(2)))} accessibilityRole="button" accessibilityLabel={p.n}>
        <Face name={p.n} pic={p.pic} size={34} tch={p.tch} />
        <Txt w="bold" size={14.5} numberOfLines={1} style={{ flexShrink: 1 }}>
          {p.n}
        </Txt>
        {p.tch ? <TchTag /> : p.g !== undefined ? <GChip g={p.g} /> : null}
        {p.me && (
          <Txt w="bold" size={12} color={C.brand}>
            நீ
          </Txt>
        )}
      </Pressable>
      {p.m && !p.me ? (
        <Pressable testID={`dm-${p.w}`} accessibilityRole="button" accessibilityLabel={`Message ${p.n}`} disabled={busy === p.w} onPress={() => void open(p)} style={s.dm}>
          {busy === p.w ? (
            <Txt w="heavy" size={14} color={C.brand}>
              …
            </Txt>
          ) : (
            <Icon name="chat" size={19} color={C.brand} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
  return (
    <>
      {people && (
        <Txt size={13} color={C.ink} style={s.rule}>
          {people.sex === "b"
            ? "💬 நீ ஆசிரியர்களுடனும் மற்ற மாணவர்களுடனும் (ஆண்கள்) message செய்யலாம்: எந்த grade ஆனாலும்."
            : people.sex === "g"
              ? "💬 நீ ஆசிரியர்களுடனும் மற்ற மாணவிகளுடனும் message செய்யலாம்: எந்த grade ஆனாலும்."
              : "💬 இப்போது ஆசிரியர்களுடன் மட்டும் message செய்யலாம். (ARISTORA உன் விவரத்தைச் சேர்த்ததும் நண்பர்களுடனும்.)"}
        </Txt>
      )}
      <View style={s.find}>
        <Icon name="zoom" size={18} color={C.ink3} />
        <TextInput value={find} onChangeText={setFind} placeholder="பெயரைத் தேடு" placeholderTextColor={C.ink3} style={s.findIn} allowFontScaling={false} accessibilityLabel="Find a name" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        <Chip label="All" on={g === null} onPress={() => setG(null)} />
        <Chip label="ஆசிரியர்" on={g === "t"} onPress={() => setG("t")} />
        {GRADES.map((x) => (
          <Chip key={x} label={String(x)} on={g === x} onPress={() => setG(x)} />
        ))}
      </ScrollView>
      {!people ? null : tch.length + st.length === 0 ? (
        <Empty emoji="🔎" text="யாரும் இல்லை." />
      ) : (
        <View style={s.card}>
          {tch.length > 0 && (
            <Txt w="heavy" size={12} color={C.ink2} style={s.ph}>
              ஆசிரியர்கள்
            </Txt>
          )}
          {tch.map(person)}
          {st.map((p, i) => (
            <View key={p.w}>
              {(i === 0 || st[i - 1].g !== p.g) && (
                <Txt w="heavy" size={12} color={C.ink2} style={s.ph}>
                  Grade {p.g ?? "?"}
                </Txt>
              )}
              {person(p)}
            </View>
          ))}
        </View>
      )}
    </>
  );
}

export function Chats({ api, dms, people, onRoom, onMate }: { api: UsApi; dms: ChatLine[] | null; people: ChatPeople | null; onRoom: (id: string) => void; onMate: (sid: string) => void }) {
  usePics((dms ?? []).map((r) => r.pic));
  return (
    <ScrollView style={s.page} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled" testID="place-chats">
      <Txt w="heavy" size={12.5} color={C.ink2} style={s.h}>
        MESSAGES
      </Txt>
      {!dms ? null : dms.length === 0 ? (
        <Txt size={13.5} color={C.ink2} style={s.hint}>
          இன்னும் chat இல்லை: கீழே ஒரு பெயருக்கு அருகில் 💬 ஐத் தொடு.
        </Txt>
      ) : (
        <View style={s.card}>
          {dms.map((r) => (
            <ChatRow key={r.id} r={r} onOpen={() => onRoom(r.id)} />
          ))}
        </View>
      )}
      <Txt size={12.5} color={C.ink2} style={s.safe}>
        {SAFE}
      </Txt>
      <Txt w="heavy" size={12.5} color={C.ink2} style={s.h}>
        MEMBERS {people ? `· ${people.tch.length + people.st.length}` : ""}
      </Txt>
      <Members api={api} people={people} onRoom={onRoom} onMate={onMate} />
    </ScrollView>
  );
}

/** The line under the chats (the family app's own words). */
export const SAFE = "🛡️ ARISTORA பாதுகாப்புக்காக chats ஐப் பார்க்கலாம். நல்ல வார்த்தைகள் மட்டும்; தொலைபேசி எண்கள், links வேண்டாம்.";

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  h: { marginHorizontal: 16, marginTop: 14, marginBottom: 6, letterSpacing: 0.6 },
  hint: { marginHorizontal: 16 },
  card: { marginHorizontal: 10, borderRadius: 18, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  rowNew: { backgroundColor: C.brandSoft },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  un: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: C.wrong, alignItems: "center", justifyContent: "center" },
  safe: { marginHorizontal: 16, marginTop: 10 },
  rule: { marginHorizontal: 10, padding: 10, borderRadius: 14, backgroundColor: C.brandSoft },
  find: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 10, marginTop: 10, paddingHorizontal: 12, height: 42, borderRadius: 21, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
  findIn: { flex: 1, fontFamily: FONT, fontWeight: W.body, fontSize: 15, color: C.ink, paddingVertical: 0 },
  chips: { gap: 6, paddingHorizontal: 10, paddingVertical: 10 },
  ph: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4, backgroundColor: C.bg },
  person: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, height: 52, borderBottomWidth: 1, borderBottomColor: C.line },
  personL: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
  dm: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  qFace: { width: 44, height: 44, borderRadius: 14, borderWidth: 2.5, backgroundColor: C.lav, alignItems: "center", justifyContent: "center" },
  aFace: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.brandSoft, borderWidth: 1.5, borderColor: C.brandMid, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  aiTag: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6, backgroundColor: C.brandSoft },
  dot: { width: 12, height: 12, borderRadius: 6 },
  stage: { width: 8, height: 8, borderRadius: 4 },
});
