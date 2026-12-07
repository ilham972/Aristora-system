// The words at the bottom of a chat (the family app's talk.tsx WriteBar, native): 😊 the emoji (and @ to tag someone
// in the talk: a list as he types), ↩ what it answers, 📷 photos where allowed (camera or gallery, his crop, 2 at most),
// ➤ send. Words alone show in the chat the moment he sends them (14 Nov 2026, his "like WhatsApp"): the box empties at
// once; refused or no signal, his words come back into the box. Photos upload first.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import { feel } from "../lib/feel";
import { NetError, problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { Sent } from "./api";
import { tagsIn, typingTag } from "./logic";
import { Face, GChip, Sheet, tick } from "./parts";
import { NoCamera, pickPhoto, type Picked } from "./photos";

/** The emoji panel (the family app's own list). */
const EMOJI =
  "😀 😂 🤣 😍 🥳 😎 🤩 😅 😇 🙂 😢 😮 🤔 😴 🙏 👏 👍 💪 🙌 🤝 👋 ❤️ 💜 🔥 💯 ⭐ 🌟 ✨ 🎉 🎂 🏆 👑 🎯 💡 📚 ✍️ 🧠 ✅ ❌ ❓ ➕ ➖ ✖️ ➗ 📐 📏 🦉 🌈".split(" ");

/** Someone he can tag: a student of this talk. */
export type Taggable = { id: string; n: string; pic?: string; g?: number };

type Props = {
  max: number;
  hint: string;
  /** Photos allowed here (a group, a chat with a teacher; never between two students). */
  photos: boolean;
  re: { id: string; n: string; t?: string } | null;
  onUnRe: () => void;
  people?: Taggable[];
  /** He started a tag: the chat fetches its group's members then (once). */
  onAt?: () => void;
  /** Sends; photos already uploaded. Words alone come back to the box when it fails. */
  onSend: (text: string, ph: Picked[], mt: string[]) => Promise<unknown>;
  /** Words alone show at once in the chat (the chat draws them itself). */
  fast?: boolean;
  bottom: number;
  /** First in the row (8 Dec 2026: his grade's room puts its + there: a doubt, a 💡, a wrong question). */
  lead?: ReactNode;
};

export function WriteBar(p: Props) {
  const [t, setT] = useState("");
  const [busy, setBusy] = useState(false);
  const [emo, setEmo] = useState(false);
  const [at, setAt] = useState<{ q: string; from: number; to: number } | null>(null);
  const [tags, setTags] = useState<Taggable[]>([]);
  const [pics, setPics] = useState<Picked[]>([]);
  const [choose, setChoose] = useState(false);
  const box = useRef<TextInputInstance>(null);
  const caret = useRef(0);
  const words = useRef("");
  words.current = t;

  useEffect(() => {
    if (p.re) box.current?.focus();
  }, [p.re?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const look = (v: string, c: number) => {
    const m = typingTag(v, c);
    const can = !!p.people?.length || !!p.onAt;
    if (m && can) p.onAt?.();
    setAt(m && can ? m : null);
  };
  const put = (v: string, c: number) => {
    setT(v);
    caret.current = c;
    requestAnimationFrame(() => box.current?.setSelection(c, c));
  };
  const insert = (x: string) => {
    const a = Math.min(caret.current, t.length);
    const v = (t.slice(0, a) + x + t.slice(a)).slice(0, p.max);
    put(v, Math.min(v.length, a + x.length));
    look(v, a + x.length);
  };
  const tag = (who: Taggable) => {
    if (!at) return;
    const w = `@${who.n} `;
    const v = (t.slice(0, at.from) + w + t.slice(at.to)).slice(0, p.max);
    put(v, at.from + w.length);
    setTags((x) => (x.some((y) => y.id === who.id) ? x : [...x, who]));
    setAt(null);
    feel.tap();
  };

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
    const mt = tagsIn(w, tags);
    if (p.fast && !pics.length) {
      const kept = tags;
      sound("send");
      feel.tick();
      setT("");
      setTags([]);
      setEmo(false);
      setAt(null);
      p.onSend(w, [], mt).catch((e) => {
        toast(e instanceof NetError && e.offline ? "இணையம் இல்லை. பிறகு அனுப்பு." : problemWords(e));
        setT((now) => (now ? `${w} ${now}` : w).slice(0, p.max));
        setTags((x) => [...kept.filter((k) => !x.some((y) => y.id === k.id)), ...x]);
      });
      return;
    }
    setBusy(true);
    try {
      await p.onSend(w, pics, mt);
      sound("send");
      feel.tick();
      setPics([]);
      setT("");
      setTags([]);
      setEmo(false);
      setAt(null);
    } catch (e) {
      toast(e instanceof NetError && e.offline ? "இணையம் இல்லை. பிறகு அனுப்பு." : problemWords(e));
    } finally {
      setBusy(false);
    }
  };

  const found = at ? (p.people ?? []).filter((x) => x.n.toLowerCase().includes(at.q.toLowerCase())).slice(0, 6) : [];
  const can = !busy && (!!t.trim() || pics.length > 0);
  return (
    <View style={[s.bar, { paddingBottom: Math.max(8, p.bottom) }]} accessibilityLabel="Write">
      {found.length > 0 && (
        <View style={s.atList} accessibilityLabel="Tag someone">
          {found.map((x) => (
            <Pressable key={x.id} onPress={() => tag(x)} style={s.atRow} accessibilityRole="button" accessibilityLabel={`Tag ${x.n}`}>
              <Face name={x.n} pic={x.pic} size={28} />
              <Txt w="bold" size={14.5} numberOfLines={1} style={{ flexShrink: 1 }}>
                {x.n}
              </Txt>
              {x.g !== undefined && <GChip g={x.g} />}
            </Pressable>
          ))}
        </View>
      )}
      {p.re && (
        <View style={s.re}>
          <View style={{ flex: 1 }}>
            <Txt w="bold" size={13} color={C.brand} numberOfLines={1}>
              ↩ {p.re.n}
            </Txt>
            {!!p.re.t && (
              <Txt size={12.5} color={C.ink2} numberOfLines={1}>
                {p.re.t}
              </Txt>
            )}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Not a reply" onPress={p.onUnRe} hitSlop={10}>
            <Icon name="close" size={16} color={C.ink2} />
          </Pressable>
        </View>
      )}
      {pics.length > 0 && (
        <View style={s.thumbs}>
          {pics.map((x, i) => (
            <View key={x.big}>
              <Image source={{ uri: x.small }} style={s.thumb} />
              <Pressable accessibilityRole="button" accessibilityLabel="Remove the photo" onPress={() => setPics((l) => l.filter((_, j) => j !== i))} style={s.thumbX} hitSlop={6}>
                <Icon name="close" size={12} color="#ffffff" width={3} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
      <View style={s.row}>
        {p.lead}
        <Pressable accessibilityRole="button" accessibilityLabel="Emoji" accessibilityState={{ selected: emo }} onPress={() => (tick(), setEmo(!emo))} style={[s.tool, emo && s.toolOn]}>
          <Icon name="smile" size={22} color={emo ? "#ffffff" : C.ink2} />
        </Pressable>
        {p.photos && pics.length < 2 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Add a photo" onPress={() => (tick(), setChoose(true))} style={s.tool}>
            <Icon name="camera" size={21} color={C.ink2} />
          </Pressable>
        )}
        <TextInput
          ref={box}
          testID="write-box"
          value={t}
          onChangeText={(v) => {
            setT(v);
            words.current = v;
            look(v, Math.max(0, Math.min(v.length, caret.current + (v.length - t.length))));
          }}
          onSelectionChange={(e) => {
            caret.current = e.nativeEvent.selection.end;
            look(words.current, caret.current);
          }}
          placeholder={p.hint}
          placeholderTextColor={C.ink3}
          maxLength={p.max}
          multiline
          allowFontScaling={false}
          style={s.input}
          accessibilityLabel="Your words"
        />
        <Pressable testID="send" accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !can }} disabled={!can} onPress={() => void send()} style={[s.go, !can && { opacity: 0.4 }]}>
          {busy ? (
            <Txt w="heavy" size={16} color="#ffffff">
              …
            </Txt>
          ) : (
            <Icon name="next" size={22} color="#ffffff" width={2.8} />
          )}
        </Pressable>
      </View>
      {emo && (
        <ScrollView style={s.panel} contentContainerStyle={s.panelIn} keyboardShouldPersistTaps="handled">
          {(!!p.people?.length || !!p.onAt) && (
            <Pressable accessibilityRole="button" accessibilityLabel="Tag someone" onPress={() => insert(t && !/\s$/.test(t) ? " @" : "@")} style={s.emo}>
              <Txt w="heavy" size={22} color={C.brand}>
                @
              </Txt>
            </Pressable>
          )}
          {EMOJI.map((e) => (
            <Pressable key={e} accessibilityRole="button" accessibilityLabel={e} onPress={() => insert(e)} style={s.emo}>
              <Txt size={24}>{e}</Txt>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {choose && <ChooseSheet onPick={(c) => void add(c)} onClose={() => setChoose(false)} />}
    </View>
  );
}

/** Camera or Gallery (21 Nov 2026, his report: a new Android phone's photo button opened only its gallery). */
export function ChooseSheet({ onPick, onClose }: { onPick: (camera: boolean) => void; onClose: () => void }) {
  return (
    <Sheet title="படம் சேர்" onClose={onClose} scroll={false}>
      <View style={s.choose}>
        {([
          [true, "camera", "Camera"],
          [false, "image", "Gallery"],
        ] as const).map(([cam, icon, label]) => (
          <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => (tick(), onPick(cam))} style={s.chooseB}>
            <Icon name={icon} size={30} color={C.brand} />
            <Txt w="bold" size={15} color={C.brand}>
              {label}
            </Txt>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: "#ffffff", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, paddingHorizontal: 8 },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  tool: { width: 40, height: 44, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  toolOn: { backgroundColor: C.brand },
  input: { flex: 1, minHeight: 44, maxHeight: 110, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, backgroundColor: C.bg, fontFamily: FONT, fontWeight: W.body, fontSize: 15.5, color: C.ink },
  go: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  re: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: C.brandSoft, borderLeftWidth: 3, borderLeftColor: C.brand },
  thumbs: { flexDirection: "row", gap: 8, marginBottom: 6, paddingLeft: 4 },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: C.lav },
  thumbX: { position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  atList: { marginBottom: 6, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: "#ffffff", overflow: "hidden" },
  atRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, height: 44, borderBottomWidth: 1, borderBottomColor: C.line },
  panel: { maxHeight: 190, marginTop: 8 },
  panelIn: { flexDirection: "row", flexWrap: "wrap" },
  emo: { width: "12.5%", height: 46, alignItems: "center", justifyContent: "center" },
  choose: { flexDirection: "row", gap: 12, paddingBottom: 8 },
  chooseB: { flex: 1, height: 104, borderRadius: 20, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center", gap: 8 },
});
