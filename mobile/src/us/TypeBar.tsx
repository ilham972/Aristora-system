// The box at the bottom of a room (8 Dec 2026, his "if we put that like a WhatsApp typing space ... student never
// consider that as a post, instead they consider as a message"; his report: "inside each channel I don't have any thing
// to type"). As the skeleton drew it: one line (its kind's sign, the words, 📷, ➤); a tap in it opens what that kind
// promises, said before he sends (the fear goes when he knows who sees it):
// - 🙋 a doubt (Help): "வகுப்புக்கு உன் பெயர் தெரியாது", for Teachers, Seniors or Both, up to 2 photos, 3 a day;
// - 💡 what he learned (Wins): a teacher's ✓ first, then everyone, +5 XP, the three starts, a photo, 2 a day.
// The same calls as the old sheets (us:doubt, us:learn); the server counts the day.

import { useRef, useState } from "react";
import { Image, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import { NetError, problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { Aud, UsApi } from "./api";
import { tick } from "./parts";
import { NoCamera, pickPhoto, sendPicked, type Picked } from "./photos";
import { ChooseSheet } from "./WriteBar";

const POST_MAX = 300;
const LEARN_STARTS = ["இன்று கற்றது: ", "நினைவில் வைக்க ஒரு வழி: ", "நான் செய்த தவறு, இப்போது புரிந்தது: "];

type Props = { api: UsApi; mode: "ask" | "learn"; grade: number | null; bottom: number; onSent: () => void };

export function TypeBar({ api, mode, grade, bottom, onSent }: Props) {
  const box = useRef<TextInputInstance>(null);
  const top = grade === null || grade >= 11;
  const [t, setT] = useState("");
  const [open, setOpen] = useState(false);
  const [aud, setAud] = useState<Aud>(top ? "t" : "ts");
  const [pics, setPics] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [choose, setChoose] = useState(false);
  const ask = mode === "ask";
  const max = ask ? 2 : 1;
  const add = async (camera: boolean) => {
    setChoose(false);
    try {
      const x = await pickPhoto(camera);
      if (x) setPics((l) => [...l, x].slice(0, max));
      setOpen(true);
    } catch (e) {
      toast(e instanceof NoCamera ? "Camera அனுமதி இல்லை: Settings → Apps → ARISTORA → Permissions." : problemWords(e));
    }
  };
  const send = async () => {
    const w = t.trim();
    if (busy || (!w && !pics.length)) return;
    setBusy(true);
    try {
      const ph = await sendPicked(api, pics);
      if (ask) await api.doubt(w, ph, aud);
      else await api.learn(w, ph);
      sound("send");
      toast(ask ? "🙋 அனுப்பியாயிற்று! பதில் வந்ததும் சொல்வோம்." : "💡 அனுப்பியாயிற்று! ஆசிரியர் ✓ கொடுத்ததும் எல்லோருக்கும் தெரியும்.");
      setT("");
      setPics([]);
      setOpen(false);
      Keyboard.dismiss();
      onSent();
    } catch (e) {
      toast(e instanceof NetError && e.offline ? "இணையம் இல்லை. பிறகு அனுப்பு." : problemWords(e));
    } finally {
      setBusy(false);
    }
  };
  const can = !busy && (!!t.trim() || pics.length > 0);
  return (
    <View style={[s.wrap, { paddingBottom: bottom + 8 }]} testID={`typebar-${mode}`}>
      {open && (
        <View style={s.type}>
          <Txt w="heavy" size={12.5}>
            {ask ? "🙋 Doubt" : "💡 கற்றது"}
          </Txt>
          <Txt size={12.5} color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
            {ask ? "· வகுப்புக்கு உன் பெயர் தெரியாது · இன்று 3" : "· ஆசிரியர் ✓ பின் எல்லோருக்கும் · +5 XP"}
          </Txt>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={() => (setOpen(false), Keyboard.dismiss())}>
            <Icon name="close" size={16} color={C.ink3} />
          </Pressable>
        </View>
      )}
      {open && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.chips}>
          {ask ? (
            top ? (
              <Txt size={12.5} color={C.ink2}>
                ஆசிரியர்களுக்கு மட்டும்
              </Txt>
            ) : (
              <>
                <Txt size={12.5} color={C.ink2} style={{ alignSelf: "center" }}>
                  யாருக்கு:
                </Txt>
                {(
                  [
                    ["t", "ஆசிரியர்"],
                    ["s", "மூத்தவர்"],
                    ["ts", "இருவரும்"],
                  ] as [Aud, string][]
                ).map(([k, l]) => (
                  <Pressable key={k} testID={`typebar-aud-${k}`} accessibilityRole="button" accessibilityState={{ selected: aud === k }} onPress={() => (tick(), setAud(k))} style={[s.chip, aud === k && s.chipOn]}>
                    <Txt w="bold" size={12.5} color={aud === k ? "#ffffff" : C.ink2}>
                      {l}
                    </Txt>
                  </Pressable>
                ))}
              </>
            )
          ) : (
            LEARN_STARTS.map((x) => (
              <Pressable key={x} accessibilityRole="button" onPress={() => (tick(), setT(x), box.current?.focus())} style={s.chip}>
                <Txt w="bold" size={12.5} color={C.ink2}>
                  {x.replace(/: $/, "")}
                </Txt>
              </Pressable>
            ))
          )}
        </ScrollView>
      )}
      {pics.length > 0 && (
        <View style={s.pics}>
          {pics.map((x, i) => (
            <View key={x.big}>
              <Image source={{ uri: x.small }} style={s.thumb} />
              <Pressable accessibilityRole="button" accessibilityLabel="Remove the photo" onPress={() => setPics((l) => l.filter((_, j) => j !== i))} style={s.thumbX}>
                <Icon name="close" size={11} color="#ffffff" width={3} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
      <View style={s.row}>
        <View style={s.kind}>
          <Txt size={19}>{ask ? "🙋" : "💡"}</Txt>
        </View>
        <TextInput
          ref={box}
          testID={`typebar-${mode}-in`}
          value={t}
          onChangeText={setT}
          onFocus={() => setOpen(true)}
          placeholder={ask ? "உன் சந்தேகம்… (உன் பெயர் தெரியாது)" : "இன்று என்ன கற்றாய்?…"}
          placeholderTextColor={C.ink3}
          multiline
          maxLength={POST_MAX}
          style={s.in}
          allowFontScaling={false}
          accessibilityLabel={ask ? "Your doubt" : "What you learned"}
        />
        {pics.length < max && (
          <Pressable testID={`typebar-${mode}-photo`} accessibilityRole="button" accessibilityLabel="Add a photo" hitSlop={6} onPress={() => (tick(), setChoose(true))} style={s.icon}>
            <Icon name="camera" size={22} color={C.ink2} />
          </Pressable>
        )}
        <Pressable testID={`typebar-${mode}-send`} accessibilityRole="button" accessibilityLabel="Send" disabled={!can} onPress={() => void send()} style={[s.send, !can && { opacity: 0.35 }]}>
          <Icon name="next" size={20} color="#ffffff" width={2.6} />
        </Pressable>
      </View>
      {choose && <ChooseSheet onPick={(c) => void add(c)} onClose={() => setChoose(false)} />}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { backgroundColor: "#ffffff", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6, paddingHorizontal: 8 },
  type: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, height: 34, borderRadius: 12, backgroundColor: C.lav, marginBottom: 6 },
  chips: { gap: 6, paddingBottom: 6, paddingHorizontal: 2 },
  chip: { height: 30, paddingHorizontal: 11, borderRadius: 15, borderWidth: 1.5, borderColor: C.line2, justifyContent: "center", backgroundColor: "#ffffff" },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  pics: { flexDirection: "row", gap: 8, paddingHorizontal: 6, paddingBottom: 6 },
  thumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: C.lav },
  thumbX: { position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  kind: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  in: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, backgroundColor: C.lav, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontFamily: FONT, fontWeight: W.body, fontSize: 15, color: C.ink },
  icon: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
});
