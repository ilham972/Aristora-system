// A line of Us opened (8 Dec 2026, native; was the family app's line over the app, with its purple head). Top to
// bottom: the line as its card (Card.tsx), who cheered, then by kind (us:thread): a teacher's ❓ question: his answer
// once (nobody else sees it; then the right ones, blurred before: the veil), its talk after he answered; a doubt: its
// replies (the asker is never named to students); anything else: its talk (comments, 👏 on one, ↩ an answer to one, a
// teacher's ✏️ correction, ⚑). The box at the bottom says what it sends: an answer, a reply (with photos), a comment.
// Every rule is the server's (who is named, who sees what, +1 XP for his own words).

import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Pressable, StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { UsReply, UsThread } from "../../../convex/lib/us";
import { NetError, problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C, FONT, W } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { UsApi } from "./api";
import { Card } from "./Card";
import { agoShort } from "./logic";
import { Face, GChip, Head, Sign, TchTag, tick } from "./parts";
import { NoCamera, pickPhoto, sendPicked, type Picked } from "./photos";
import { Pics } from "./Pics";
import { usePics } from "./pics";
import { ChooseSheet } from "./WriteBar";

const TITLE: Record<string, [string, string]> = {
  qn: ["❓", "ஆசிரியரின் கேள்வி"],
  spot: ["🔍", "தவறைக் கண்டுபிடி"],
  post: ["📣", "அறிவிப்பு"],
  ask: ["🙋", "சந்தேகம்"],
  learn: ["💡", "கற்றது"],
  shout: ["🌟", "Shout-out"],
};

type Props = { api: UsApi; kidId: string; id: string; clapped: boolean; onClap: () => void; onMate: (sid: string) => void; onPlay: () => void; onBack: () => void };

export function LineRoom({ api, kidId, id, clapped, onClap, onMate, onPlay, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const [th, setTh] = useState<UsThread | null>(() => keep<UsThread>(kidId, `usLine.${id}`));
  const [err, setErr] = useState<string | null>(null);
  const [re, setRe] = useState<UsReply | null>(null);
  const load = useCallback(() => {
    api.line(id).then(
      (x) => {
        keep(kidId, `usLine.${id}`, x);
        setTh(x);
        setErr(null);
      },
      (e) => setErr(problemWords(e)),
    );
  }, [api, id, kidId]);
  useEffect(load, [load]);
  usePics(th ? [...(th.cheers ?? []).map((c) => c.pic), ...th.list.map((r) => r.pic), ...(th.talk ?? []).map((r) => r.pic), th.m.pic, th.m.bp] : []);

  const m = th?.m;
  const kind = m ? (m.k === "post" ? (m.qn ? "qn" : m.spot ? "spot" : "post") : m.k) : "post";
  const [glyph, name] = TITLE[kind] ?? ["🎉", "வெற்றி"];
  const answering = !!th?.can.answer;
  const replying = !!th?.can.reply;
  const talking = !!th?.can.talk;
  const rows: { k: string; r?: UsReply; text?: string }[] = [];
  if (th) {
    if (th.cheers?.length) rows.push({ k: "cheers" });
    if (m?.qn || m?.spot) {
      th.list.forEach((r) => rows.push({ k: `a${r.id}`, r }));
      if (th.veil?.length) rows.push({ k: "veil", text: `🔒 ${th.hidden} பேரின் விடைகள்: ${th.can.answer ? "நீ எழுதியதும் சரியானவை தெரியும்" : "ஆசிரியர் சரி பார்த்ததும் தெரியும்"}` });
    } else if (m?.k === "ask") th.list.forEach((r) => rows.push({ k: `r${r.id}`, r }));
    (th.talk ?? []).forEach((r) => rows.push({ k: `t${r.id}`, r }));
    if (th.talkHidden) rows.push({ k: "th", text: `💬 ${th.talkHidden} கருத்துகள்: உன் விடைக்குப் பின் தெரியும்` });
  }

  const like = (r: UsReply) => {
    if (r.mine || r.liked) return;
    tick();
    sound("pop");
    setTh((x) => (x ? { ...x, talk: x.talk?.map((y) => (y.id === r.id ? { ...y, liked: true, lk: (y.lk ?? 0) + 1 } : y)) } : x));
    api.like(r.id).then(load, (e) => toast(problemWords(e)));
  };
  const flag = (r: UsReply) => {
    tick();
    api.flag(id, r.id).then(
      () => toast("⚑ சொல்லியாயிற்று. ஆசிரியர் பார்ப்பார்."),
      (e) => toast(problemWords(e)),
    );
  };

  return (
    <KeyboardAvoidingView style={s.page} behavior="padding" testID="line-room">
      <Head title={name} sub={m ? `${m.by ? `${m.by} ஆசிரியர் · ` : m.n && m.k !== "ask" ? `${m.n} · ` : ""}${agoShort(m.at)}` : undefined} onBack={onBack} face={<Sign glyph={glyph} />} />
      {!th ? (
        <View style={s.wait}>
          {err ? (
            <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center" }}>
              {err}
            </Txt>
          ) : (
            <Owl size={88} />
          )}
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(x) => x.k}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 12, paddingBottom: 20 }}
          ListHeaderComponent={<Card m={th.m} fresh={false} done={clapped || !!th.clapped} onClap={onClap} onPlay={onPlay} onMate={onMate} onOpen={() => null} />}
          ListEmptyComponent={
            <Txt size={14} color={C.ink2} style={{ textAlign: "center", paddingVertical: 18 }}>
              {answering ? "உன் விடையை எழுது: யாருக்கும் தெரியாது." : replying ? "முதல் பதில் நீயா?" : "முதல் கருத்து நீயா? 💬"}
            </Txt>
          }
          renderItem={({ item }) => {
            if (item.k === "cheers")
              return (
                <View style={s.cheers} testID="line-cheers">
                  <View style={{ flexDirection: "row" }}>
                    {th.cheers!.slice(0, 5).map((c, i) => (
                      <Pressable key={c.sid} onPress={() => onMate(c.sid)} style={[s.ring, i > 0 && { marginLeft: -8 }]}>
                        <Face name={c.n} pic={c.pic} size={26} />
                      </Pressable>
                    ))}
                  </View>
                  <Txt size={13} color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
                    👏 {th.cheers!.slice(0, 2).map((c) => c.n).join(", ")}
                    {th.cheers!.length > 2 ? ` + ${th.cheers!.length - 2}` : ""}
                  </Txt>
                </View>
              );
            if (!item.r)
              return (
                <Txt w="semi" size={13.5} color={C.ink2} style={s.note}>
                  {item.text}
                </Txt>
              );
            return <Reply r={item.r} quote={th.talk?.find((x) => x.id === (item.r!.rt ?? item.r!.re)) ?? th.list.find((x) => x.id === (item.r!.rt ?? item.r!.re))} onMate={onMate} onLike={talking ? () => like(item.r!) : undefined} onRe={talking || replying ? () => (tick(), setRe(item.r!)) : undefined} onFlag={!item.r.mine && !item.r.tch ? () => flag(item.r!) : undefined} />;
          }}
        />
      )}
      {th && (answering || replying || talking) ? (
        <Box key={answering ? "a" : replying ? "r" : "t"} api={api} mode={answering ? "answer" : replying ? "reply" : "talk"} re={re} onUnRe={() => setRe(null)} bottom={insets.bottom} id={id} onSent={() => (setRe(null), load())} />
      ) : th ? (
        <Txt size={13} color={C.ink2} style={[s.closed, { paddingBottom: insets.bottom + 14 }]}>
          👏 தொட்டு வாழ்த்து
        </Txt>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** One answer, reply or comment: the face, the name (never the asker's), the words and photos, ✓ or her note, her ✏️, 👏, ↩, ⚑. */
function Reply({ r, quote, onMate, onLike, onRe, onFlag }: { r: UsReply; quote?: UsReply; onMate: (sid: string) => void; onLike?: () => void; onRe?: () => void; onFlag?: () => void }) {
  const name = r.mine ? "நீ" : r.ask ? "கேட்டவர்" : (r.n ?? "ஒரு மாணவர்");
  return (
    <View style={s.reply} testID={`line-reply-${r.id}`}>
      <Pressable disabled={!r.sid || r.mine} onPress={() => r.sid && onMate(r.sid)}>
        <Face name={name} pic={r.pic} size={32} tch={r.tch} />
      </Pressable>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Txt w="bold" size={13} color={r.tch ? C.brand2 : C.ink} numberOfLines={1} style={{ flexShrink: 1 }}>
            {name}
          </Txt>
          {r.tch && <TchTag />}
          {!r.tch && r.g !== undefined && !r.ask && <GChip g={r.g} />}
          <Txt size={11.5} color={C.ink3}>
            {agoShort(r.at)}
          </Txt>
        </View>
        {quote && (
          <Txt size={12.5} color={C.ink2} numberOfLines={1} style={s.quote}>
            ↩ {quote.mine ? "நீ" : (quote.n ?? "")}: {quote.t ?? "📷"}
          </Txt>
        )}
        <View style={[s.bub, r.mine && s.bubMine, r.ok === true && s.okBub]}>
          {!!r.t && (
            <Txt size={15} style={{ lineHeight: 22 }}>
              {r.t}
            </Txt>
          )}
          {r.ph && <Pics ph={r.ph} max={220} />}
          {r.ok === true && (
            <Txt w="heavy" size={12.5} color={C.rightInk}>
              ✓ சரி{r.okBy ? ` · ${r.okBy}` : ""}
            </Txt>
          )}
          {r.ok === false && (
            <Txt w="heavy" size={12.5} color={C.wrongInk}>
              ✗ இன்னும் இல்லை{r.note ? `: ${r.note}` : ""}
            </Txt>
          )}
          {r.mine && r.ok === undefined && !r.c && (
            <Txt size={12.5} color={C.ink2}>
              ⏳ ஆசிரியர் பார்க்கிறார்
            </Txt>
          )}
        </View>
        {!!r.fix && (
          <Txt size={13} color={C.brand2}>
            ✏️ {r.fixBy ?? "ஆசிரியர்"}: {r.fix}
          </Txt>
        )}
        <View style={s.acts}>
          {onLike && (
            <Pressable accessibilityRole="button" accessibilityLabel="Cheer" onPress={onLike} hitSlop={6} style={[s.act, r.liked && s.actOn]}>
              <Txt w="bold" size={12}>
                👏 {r.lk ? r.lk : ""}
              </Txt>
            </Pressable>
          )}
          {onRe && (
            <Pressable accessibilityRole="button" accessibilityLabel="Reply" onPress={onRe} hitSlop={6} style={s.act}>
              <Txt w="bold" size={12} color={C.ink2}>
                ↩ பதில்
              </Txt>
            </Pressable>
          )}
          {onFlag && (
            <Pressable accessibilityRole="button" accessibilityLabel="Report" onPress={onFlag} hitSlop={6} style={s.act}>
              <Txt size={12} color={C.ink3}>
                ⚑
              </Txt>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

/** The box: an answer to her question (words and / or a photo, once), a reply to a doubt (with photos) or a comment. */
function Box({ api, id, mode, re, onUnRe, bottom, onSent }: { api: UsApi; id: string; mode: "answer" | "reply" | "talk"; re: UsReply | null; onUnRe: () => void; bottom: number; onSent: () => void }) {
  const box = useRef<TextInputInstance>(null);
  const [t, setT] = useState("");
  const [pics, setPics] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [choose, setChoose] = useState(false);
  const photos = mode !== "talk";
  useEffect(() => {
    if (re) box.current?.focus();
  }, [re]);
  const add = async (camera: boolean) => {
    setChoose(false);
    try {
      const x = await pickPhoto(camera);
      if (x) setPics((l) => [...l, x].slice(0, 2));
    } catch (e) {
      toast(e instanceof NoCamera ? "Camera அனுமதி இல்லை: Settings → Apps → ARISTORA → Permissions." : problemWords(e));
    }
  };
  const send = async () => {
    const w = t.trim();
    if (busy || (!w && !pics.length)) return;
    setBusy(true);
    try {
      const ph = pics.length ? await sendPicked(api, pics) : [];
      if (mode === "answer") await api.answer(id, w, ph);
      else if (mode === "reply") await api.reply(id, w, ph, re?.id);
      else await api.comment(id, w, re?.id);
      sound("send");
      setT("");
      setPics([]);
      onSent();
    } catch (e) {
      toast(e instanceof NetError && e.offline ? "இணையம் இல்லை. பிறகு அனுப்பு." : problemWords(e));
    } finally {
      setBusy(false);
    }
  };
  const can = !busy && (!!t.trim() || pics.length > 0);
  return (
    <View style={[s.boxWrap, { paddingBottom: bottom + 8 }]} testID={`line-box-${mode}`}>
      {mode === "answer" && (
        <Txt size={12.5} color={C.ink2} style={s.promise}>
          🔒 உன் விடை உனக்கும் ஆசிரியருக்கும் மட்டும் · ஒரு முறை
        </Txt>
      )}
      {re && (
        <View style={s.re}>
          <Txt size={12.5} color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
            ↩ {re.mine ? "நீ" : (re.n ?? "")}: {re.t ?? "📷"}
          </Txt>
          <Pressable accessibilityRole="button" accessibilityLabel="Not a reply" hitSlop={8} onPress={onUnRe}>
            <Icon name="close" size={15} color={C.ink3} />
          </Pressable>
        </View>
      )}
      <View style={s.boxRow}>
        <TextInput
          ref={box}
          testID={`line-box-${mode}-in`}
          value={t}
          onChangeText={setT}
          placeholder={mode === "answer" ? "உன் விடை…" : mode === "reply" ? "பதில் எழுது…" : "கருத்து எழுது… (+1 XP)"}
          placeholderTextColor={C.ink3}
          multiline
          maxLength={mode === "talk" ? 200 : 300}
          style={s.in}
          allowFontScaling={false}
        />
        {photos && pics.length < 2 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Add a photo" hitSlop={6} onPress={() => (tick(), setChoose(true))} style={s.icon}>
            <Icon name="camera" size={22} color={C.ink2} />
          </Pressable>
        )}
        <Pressable testID={`line-box-${mode}-send`} accessibilityRole="button" accessibilityLabel="Send" disabled={!can} onPress={() => void send()} style={[s.send, !can && { opacity: 0.35 }]}>
          <Icon name="next" size={20} color="#ffffff" width={2.6} />
        </Pressable>
      </View>
      {pics.length > 0 && (
        <Txt size={12} color={C.ink2} style={{ paddingHorizontal: 12, paddingTop: 4 }}>
          📷 {pics.length} படம்
        </Txt>
      )}
      {choose && <ChooseSheet onPick={(c) => void add(c)} onClose={() => setChoose(false)} />}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  wait: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  cheers: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 4 },
  ring: { borderRadius: 15, borderWidth: 2, borderColor: C.bg },
  note: { textAlign: "center", paddingVertical: 12, paddingHorizontal: 10 },
  reply: { flexDirection: "row", gap: 9, paddingVertical: 7 },
  quote: { paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: C.line2 },
  bub: { alignSelf: "flex-start", maxWidth: "100%", paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, borderTopLeftRadius: 6, backgroundColor: "#ffffff", gap: 4 },
  bubMine: { backgroundColor: C.brandSoft },
  okBub: { borderWidth: 1.5, borderColor: C.right },
  acts: { flexDirection: "row", gap: 6 },
  act: { height: 26, paddingHorizontal: 9, borderRadius: 13, borderWidth: 1, borderColor: C.line2, justifyContent: "center", backgroundColor: "#ffffff" },
  actOn: { borderColor: C.ink, backgroundColor: C.lav },
  closed: { textAlign: "center", paddingTop: 12, backgroundColor: "#ffffff", borderTopWidth: 1, borderTopColor: C.line },
  boxWrap: { backgroundColor: "#ffffff", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6, paddingHorizontal: 8 },
  promise: { paddingHorizontal: 10, paddingBottom: 6 },
  re: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 6, marginBottom: 6, paddingHorizontal: 10, height: 32, borderRadius: 10, backgroundColor: C.lav },
  boxRow: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  in: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, backgroundColor: C.lav, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontFamily: FONT, fontWeight: W.body, fontSize: 15, color: C.ink },
  icon: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
});
