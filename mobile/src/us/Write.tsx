// What he writes in his grade's place and ARISTORA's (the family app's usPost.tsx DoubtSheet and LearnSheet, native):
// - 🙋 a doubt: his words and up to 2 photos (the question, his working), for Teachers, Seniors or Both (Grade 11 and
//   no grade: teachers); classmates never see who asked; 3 a day (the server counts).
// - 💡 what he learned: a start for a child who doesn't know what to write, his words, a photo of his working; only he
//   and the teachers see it until a teacher's ✓ shows it to everyone (+5 XP); 2 a day.

import { useState } from "react";
import { Image, Pressable, StyleSheet, TextInput, View } from "react-native";
import { NetError, problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { Icon } from "../ui/Icon";
import { Press, Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { Aud, UsApi } from "./api";
import { Sheet, tick } from "./parts";
import { NoCamera, pickPhoto, sendPicked, type Picked } from "./photos";
import { ChooseSheet } from "./WriteBar";

/** A post's letters (convex/lib/us.ts POST_MAX). */
const POST_MAX = 300;
/** How a 💡 post can start (the family app's LEARN_STARTS). */
const LEARN_STARTS = ["இன்று கற்றது: ", "நினைவில் வைக்க ஒரு வழி: ", "நான் செய்த தவறு, இப்போது புரிந்தது: "];

/** Words, two photos and Send. */
function Composer({ api, init = "", hint, say, onSend }: { api: UsApi; init?: string; hint: string; say: string; onSend: (text: string, ph: Awaited<ReturnType<typeof sendPicked>>) => Promise<unknown> }) {
  const [t, setT] = useState(init);
  const [pics, setPics] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [choose, setChoose] = useState(false);
  const add = async (camera: boolean) => {
    setChoose(false);
    try {
      const x = await pickPhoto(camera);
      if (x) setPics((l) => [...l, x].slice(0, 2));
    } catch (e) {
      toast(e instanceof NoCamera ? "Camera அனுமதி இல்லை: Settings → Apps → ARISTORA → Permissions." : problemWords(e));
    }
  };
  const go = async () => {
    const w = t.trim();
    if (busy || (!w && !pics.length)) return;
    setBusy(true);
    try {
      const ph = await sendPicked(api, pics);
      await onSend(w, ph);
      sound("send");
    } catch (e) {
      toast(e instanceof NetError && e.offline ? "இணையம் இல்லை. பிறகு அனுப்பு." : problemWords(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 10 }}>
      <TextInput value={t} onChangeText={setT} placeholder={hint} placeholderTextColor={C.ink3} multiline maxLength={POST_MAX} style={s.box} allowFontScaling={false} accessibilityLabel="Your words" />
      <View style={s.photos}>
        {pics.map((x, i) => (
          <View key={x.big}>
            <Image source={{ uri: x.small }} style={s.thumb} />
            <Pressable accessibilityRole="button" accessibilityLabel="Remove the photo" onPress={() => setPics((l) => l.filter((_, j) => j !== i))} style={s.thumbX}>
              <Icon name="close" size={12} color="#ffffff" width={3} />
            </Pressable>
          </View>
        ))}
        {pics.length < 2 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Add a photo" onPress={() => (tick(), setChoose(true))} style={s.add}>
            <Icon name="camera" size={24} color={C.brand} />
            <Txt w="bold" size={12} color={C.brand}>
              படம்
            </Txt>
          </Pressable>
        )}
      </View>
      <Txt size={12.5} color={C.ink2}>
        {say}
      </Txt>
      <Press label={busy ? "…" : "Send"} onPress={() => void go()} disabled={busy || (!t.trim() && !pics.length)} />
      {choose && <ChooseSheet onPick={(c) => void add(c)} onClose={() => setChoose(false)} />}
    </View>
  );
}

/** 🙋 A doubt. */
export function DoubtSheet({ api, grade, onClose, onDone }: { api: UsApi; grade: number | null; onClose: () => void; onDone: () => void }) {
  const top = grade === null || grade >= 11;
  const [aud, setAud] = useState<Aud>(top ? "t" : "ts");
  return (
    <Sheet title="🙋 Ask a doubt" sub="கேள்வியின் படம், உன் working, புரியாத இடம்: எழுது, படம் எடு." onClose={onClose}>
      {!top && (
        <View style={{ gap: 6, marginBottom: 10 }}>
          <Txt w="bold" size={13.5} color={C.ink2}>
            யார் பார்க்கலாம்?
          </Txt>
          <View style={s.seg}>
            {(
              [
                ["t", "Teachers"],
                ["s", "Seniors"],
                ["ts", "Both"],
              ] as [Aud, string][]
            ).map(([k, l]) => (
              <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: aud === k }} onPress={() => (tick(), setAud(k))} style={[s.segB, aud === k && s.segOn]}>
                <Txt w="bold" size={14} color={aud === k ? "#ffffff" : C.ink2}>
                  {l}
                </Txt>
              </Pressable>
            ))}
          </View>
          {aud !== "t" && (
            <Txt size={12.5} color={C.ink2}>
              மூத்த மாணவர்கள் = Grade {grade! + 1}–11.
            </Txt>
          )}
        </View>
      )}
      <Composer
        api={api}
        hint="உன் சந்தேகம்…"
        say="🔒 உன் பெயர் ஆசிரியர்களுக்கு மட்டும் தெரியும். ஆசிரியர்கள் எல்லாவற்றையும் பார்ப்பார்கள்."
        onSend={async (text, ph) => {
          await api.doubt(text, ph, aud);
          toast("🙋 அனுப்பியாயிற்று! பதில் வந்ததும் சொல்வோம்.");
          onDone();
          onClose();
        }}
      />
    </Sheet>
  );
}

/** 💡 What he learned today. */
export function LearnSheet({ api, onClose, onDone }: { api: UsApi; onClose: () => void; onDone: () => void }) {
  const [start, setStart] = useState("");
  return (
    <Sheet title="💡 நான் கற்றது" sub="இன்று புரிந்த ஒன்றை உன் வார்த்தைகளில் எழுது: ஒரு விதி, ஒரு வழி, ஒரு தவறு. ஆசிரியர் ✓ கொடுத்ததும் எல்லோருக்கும் தெரியும்: +5 XP." onClose={onClose}>
      <View style={s.starts}>
        {LEARN_STARTS.map((x) => (
          <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: start === x }} onPress={() => (tick(), setStart(x))} style={[s.start, start === x && s.segOn]}>
            <Txt w="bold" size={13} color={start === x ? "#ffffff" : C.brand}>
              {x.replace(/: $/, "")}
            </Txt>
          </Pressable>
        ))}
      </View>
      <Composer
        key={start}
        api={api}
        init={start}
        hint="எழுது… (உன் working இன் படமும் போடலாம்)"
        say="🔒 ஆசிரியர் பார்க்கும் வரை உனக்கும் ஆசிரியர்களுக்கும் மட்டும்."
        onSend={async (text, ph) => {
          await api.learn(text, ph);
          toast("💡 அனுப்பியாயிற்று! ஆசிரியர் ✓ கொடுத்ததும் எல்லோருக்கும் தெரியும்.");
          onDone();
          onClose();
        }}
      />
    </Sheet>
  );
}

const s = StyleSheet.create({
  box: { minHeight: 110, maxHeight: 200, padding: 12, borderRadius: 16, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, fontFamily: FONT, fontWeight: W.body, fontSize: 15.5, color: C.ink, textAlignVertical: "top" },
  photos: { flexDirection: "row", gap: 10 },
  thumb: { width: 76, height: 76, borderRadius: 14, backgroundColor: C.lav },
  thumbX: { position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  add: { width: 76, height: 76, borderRadius: 14, borderWidth: 2, borderStyle: "dashed", borderColor: C.brandMid, alignItems: "center", justifyContent: "center", gap: 2 },
  seg: { flexDirection: "row", gap: 6 },
  segB: { flex: 1, height: 40, borderRadius: 14, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: C.brand, borderColor: C.brand },
  starts: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 },
  start: { paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: C.brandSoft, justifyContent: "center" },
});
