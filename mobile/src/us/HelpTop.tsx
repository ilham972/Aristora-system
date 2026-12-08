// A question's thread, on top of its messages (8 Dec 2026, native; was the family app's help.tsx card over the app,
// with its purple head). The question as printed with his answers in its blanks, each part marked (the native Level's
// Paper.tsx); his photo from home with her marks; the students in it (a hidden name stays hidden); where it stands; his
// ✓ எனக்குப் புரிந்தது (help:understood: both his and the teacher's close it). It folds to one line, so the talk has
// the screen. Read with the room (chat:room's head.help); the printed question once (help:question), kept per thread.

import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { HelpHead } from "../../../convex/lib/helpView";
import { Paper } from "../level/Paper";
import { problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { UsApi } from "./api";
import { paperOf } from "./home";
import { stateOf, toneOf, whoWords } from "./logic";
import { StatePill } from "./MineTree";
import { Face, tick } from "./parts";

type Q = { html: string | null; css: string | null };

export function HelpTop({ api, kidId, id, h, onMate, onDone }: { api: UsApi; kidId: string; id: string; h: HelpHead; onMate: (sid: string) => void; onDone: () => void }) {
  const [q, setQ] = useState<Q | null>(() => keep<Q>(kidId, `helpQ.${id}`));
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!h.qv || q) return;
    api.question(id).then(
      (x) => {
        keep(kidId, `helpQ.${id}`, x);
        setQ(x);
      },
      () => null,
    );
  }, [api, id, kidId, h.qv, q]);
  const mine = h.asks.find((a) => a.mine);
  const hs = mine ? stateOf({ sg: mine.sg, st: mine.st, ...(mine.rp ? { rp: mine.rp } : {}), tname: h.tname } as never) : null;
  const paper = paperOf(mine?.parts ?? []);
  const others = h.asks.filter((a) => !a.mine);
  const understood = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api.understood(id);
      sound(r.closed ? "level" : "pop");
      toast(r.closed ? `✓ மூடியது! ${r.coins ? `+${r.coins} 🪙` : ""}` : "✓ சொல்லியாயிற்று. ஆசிரியரின் ✓ வந்ததும் மூடும்.");
      onDone();
    } catch (e) {
      toast(problemWords(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={s.card} testID="help-top">
      <Pressable accessibilityRole="button" accessibilityLabel={open ? "Fold the question" : "Show the question"} onPress={() => (tick(), setOpen((o) => !o))} style={s.head}>
        <Txt w="heavy" size={12} color={C.ink2} style={{ flex: 1, letterSpacing: 0.6 }} numberOfLines={1}>
          📄 Q{h.q} · LEVEL {h.n} · {h.unit}
        </Txt>
        <Txt w="bold" size={12.5} color={C.brand2}>
          {open ? "▴ சுருக்கு" : "▾ கேள்வி"}
        </Txt>
      </Pressable>
      {open && (
        <ScrollView style={{ maxHeight: 340 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
          {q?.html ? (
            <Paper id={`help:${id}`} html={q.html} css={q.css ?? ""} vals={paper.vals} cur={null} marks={paper.marks} onBox={() => null} testID="help-paper" />
          ) : h.qv ? (
            <View style={[s.bar, { width: "70%", marginTop: 8 }]} />
          ) : null}
          {mine?.parts && mine.parts.length > 0 && (
            <View style={s.parts}>
              {mine.parts.map((p, i) => (
                <View key={`${p.p}${i}`} style={[s.part, p.ok === true ? s.right : p.ok === false ? s.wrong : null]}>
                  <Txt w="heavy" size={12.5} color={p.ok === true ? C.rightInk : p.ok === false ? C.wrongInk : C.ink2}>
                    {p.p ? `(${p.p}) ` : ""}
                    {p.typed.filter(Boolean).join(", ") || (p.got !== undefined ? `${p.got}/${p.m}` : "—")} {p.ok === true ? "✓" : p.ok === false ? "✗" : ""}
                  </Txt>
                </View>
              ))}
            </View>
          )}
          {mine?.photo && mine.photo.urls.length > 0 && (
            <View style={s.photos}>
              {mine.photo.urls.slice(0, 3).map((u) => (
                <Image key={u} source={{ uri: u }} style={s.photo} />
              ))}
              {mine.photo.got !== undefined && (
                <Txt w="heavy" size={13}>
                  {mine.photo.got}/{mine.photo.max}
                </Txt>
              )}
            </View>
          )}
        </ScrollView>
      )}
      <View style={s.who}>
        <View style={{ flexDirection: "row" }}>
          {h.asks.slice(0, 4).map((a, i) => (
            <Pressable key={a.id} disabled={!a.sid || !!a.mine} onPress={() => a.sid && onMate(a.sid)} style={[s.ring, i > 0 && { marginLeft: -8 }]}>
              <Face name={a.mine ? "நீ" : a.n} pic={a.pic} size={24} />
            </Pressable>
          ))}
        </View>
        <Txt size={12.5} color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
          {[mine ? "நீ" : "", ...others.slice(0, 2).map((a) => a.n)].filter(Boolean).join(", ")}
          {others.length > 2 ? ` + ${others.length - 2}` : ""} · 👩‍🏫 {h.tname}
        </Txt>
        {hs && <StatePill tone={toneOf(hs)} t={whoWords(hs, mine!.at, Date.now(), false)} />}
      </View>
      {mine?.pw && !mine.ph && (
        <Txt w="bold" size={13} color={C.goldInk} style={s.ask}>
          📷 ஆசிரியர் உன் working படத்தைக் கேட்டார்: கீழே 📷 தொட்டு அனுப்பு.
        </Txt>
      )}
      {mine && !mine.su && mine.st !== "done" && (
        <>
          <Pressable testID="help-understood" accessibilityRole="button" disabled={busy} onPress={() => void understood()} style={s.ok}>
            <Txt w="heavy" size={14.5}>
              ✓ எனக்குப் புரிந்தது
            </Txt>
          </Pressable>
          <Txt size={11.5} color={C.ink3} style={{ textAlign: "center", marginTop: -4, paddingBottom: 8 }}>
            நீயும் ஆசிரியரும் தொட்டதும் மூடும்
          </Txt>
        </>
      )}
      {mine?.su && !mine.tu && (
        <Txt size={12.5} color={C.ink2} style={{ textAlign: "center", paddingBottom: 8 }}>
          ✓ நீ புரிந்தது என்றாய் · ஆசிரியரின் ✓ வந்ததும் மூடும்
        </Txt>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { marginHorizontal: 10, marginTop: 8, borderRadius: 18, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, height: 40 },
  bar: { height: 10, borderRadius: 5, backgroundColor: C.line, marginHorizontal: 12 },
  parts: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 12, paddingTop: 8 },
  part: { paddingHorizontal: 8, height: 26, borderRadius: 9, justifyContent: "center", backgroundColor: C.lav },
  right: { backgroundColor: C.rightSoft },
  wrong: { backgroundColor: C.wrongSoft },
  photos: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 8 },
  photo: { width: 64, height: 64, borderRadius: 12, backgroundColor: C.lav },
  who: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  ring: { borderRadius: 14, borderWidth: 2, borderColor: "#ffffff" },
  ask: { paddingHorizontal: 12, paddingBottom: 8 },
  ok: { marginHorizontal: 12, marginBottom: 12, height: 44, borderRadius: 14, borderWidth: 2, borderColor: C.ink, alignItems: "center", justifyContent: "center" },
});
