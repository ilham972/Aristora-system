// The owl that talks, its screen (8 Dec 2026; the server: convex/owl.ts). Its name is Aristoo (10 Dec 2026, his voice
// note); opened from its row, the first chat on Us's list (Learn's button only while Us is closed), over everything. Top to bottom: Back, the owl (OwlSlot: his own owl goes there later), replies left today,
// Aa (the words under the voice); his week's goal; the chat; the quick replies; his box and ➤.
// - Voice first (his ask: "they students just listen"): an owl line is a voice card (▶, its seconds); the newest plays
//   by itself once its voice comes. Aa shows the words (kept per phone). What must be seen (numbers, an equation, a
//   few steps) and its buttons always show: ▶ Stage · Level opens that Level (or the Stage's map), 🙋 opens Us's own
//   Ask sheet for that question (Main.tsx), then its thread in Us.
// - The server decides everything: who may talk, the day's limits, the buttons (only his open Stages), the hints (3,
//   then his teacher), the voice. The phone asks again every POLL_MS while a reply or a voice is on its way.
// - Closing it: the voice stops, the server marks the chat seen (no dot on Learn for what he read).

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tokenOf, type Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { problemWords } from "../lib/net";
import { keep, prefs } from "../lib/store";
import { Icon } from "../ui/Icon";
import { Press, Txt } from "../ui/kit";
import { C, FONT, W } from "../ui/theme";
import { toast } from "../ui/Toast";
import { owlApi, type OwlApi, type OwlHello, type OwlLine, type OwlTalk, type QRef } from "./api";
import { autoPlay, clock, goalBar, goWords, moodOf, POLL_MS, shouldPoll, showWords, voiceComing } from "./logic";
import { OwlSlot } from "./OwlSlot";
import { clipFor, play, stopVoice } from "./player";

/** Aa on this phone ("on" = the owl's words under its voice). */
const WORDS = "owl.words";
const TEXT_MAX = 300;

export type OwlTalkHandle = { close(): void };

type Props = {
  kid: Account;
  /** ▶ Stage · Level: that Level (n > 0), or the Stage's map (n = 0). */
  onGo: (unitId: string, n: number, label: string) => void;
  /** 🙋 his teacher: Us's Ask sheet for that question (Main). */
  onAsk: (unitId: string, n: number, q: number) => void;
  /** The screen closed (Back, ‹, a button that leaves). */
  onClose: () => void;
  /** The server marked the chat seen: Learn reads `me` again (the dot). */
  onSeen: () => void;
};

export const OwlTalkScreen = forwardRef<OwlTalkHandle, Props>(function OwlTalkScreen({ kid, onGo, onAsk, onClose, onSeen }, ref) {
  const insets = useSafeAreaInsets();
  const [api, setApi] = useState<OwlApi | null>(null);
  const [t, setT] = useState<OwlTalk | null>(null);
  const [h, setH] = useState<OwlHello | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [words, setWords] = useState(() => prefs.getString(WORDS) === "on");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const heard = useRef<number>(keep<number>(kid.id, "owlHeard") ?? 0);
  const stopNow = useRef<(() => void) | null>(null);
  const seq = useRef(0);
  const alive = useRef(true);
  const wasBusy = useRef(false);
  const list = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      seq.current++;
      stopNow.current?.();
      stopVoice();
    };
  }, []);

  // Open: his key, today's greeting (the server makes it once a day), then the chat.
  useEffect(() => {
    void (async () => {
      const token = await tokenOf(kid.id);
      if (!token || !alive.current) return;
      const a = owlApi(token);
      setApi(a);
      try {
        const hh = await a.hello();
        if (!alive.current) return;
        setH(hh);
        const tt = await a.talk();
        if (alive.current) setT(tt);
      } catch (e) {
        if (alive.current) setErr(problemWords(e));
      }
    })();
  }, [kid.id]);

  const load = useCallback(async () => {
    if (!api) return;
    try {
      const tt = await api.talk();
      if (!alive.current) return;
      setT(tt);
      setErr(null);
    } catch {
      /* asked again on the next turn (no signal: the screen keeps what it has) */
    }
  }, [api]);

  // A reply or a voice on its way: ask again soon.
  useEffect(() => {
    if (!shouldPoll(t, Date.now())) return;
    const timer = setTimeout(() => void load(), POLL_MS);
    return () => clearTimeout(timer);
  }, [t, load]);

  // A reply came: his goal again (the owl may have just set it), and the quick replies.
  useEffect(() => {
    if (!t || !api) return;
    if (wasBusy.current && !t.busy) void api.hello().then((x) => alive.current && setH(x), () => undefined);
    wasBusy.current = t.busy;
  }, [t, api]);

  /** Plays a line's voice: ■ shows only once its clip is here and playing (a clip that didn't come: nothing). */
  const start = async (x: OwlLine) => {
    if (!x.vu) return;
    const my = ++seq.current;
    stopNow.current?.();
    stopNow.current = null;
    const buf = await clipFor(x.vu);
    if (my !== seq.current || !alive.current) return;
    if (!buf) {
      setPlaying(null);
      return;
    }
    setPlaying(x.id);
    stopNow.current = play(buf, () => {
      if (alive.current) setPlaying((p) => (p === x.id ? null : p));
    });
  };

  // The newest owl line he hasn't heard plays by itself once its voice is here; the list goes to the end.
  const lines = t?.lines;
  useEffect(() => {
    if (!lines) return;
    const r = autoPlay(lines, heard.current, Date.now());
    if (r.heard !== heard.current) {
      heard.current = r.heard;
      keep(kid.id, "owlHeard", r.heard);
    }
    if (r.play && (t?.voice ?? true)) void start(r.play);
    setTimeout(() => list.current?.scrollToEnd({ animated: true }), 60);
  }, [lines]); // eslint-disable-line react-hooks/exhaustive-deps

  const tapVoice = (x: OwlLine) => {
    feel.tap();
    if (playing === x.id) {
      seq.current++;
      stopNow.current?.();
      stopNow.current = null;
      setPlaying(null);
      return;
    }
    void start(x);
  };

  const send = async (said: string, qref?: QRef) => {
    const w = said.replace(/\s+/g, " ").trim();
    if (!api || !w || sending) return;
    setSending(true);
    feel.tap();
    try {
      const r = await api.say(w, qref);
      if (!r.ok) toast(r.why);
      else if (!qref) setText("");
      await load();
    } catch (e) {
      toast(problemWords(e));
    } finally {
      if (alive.current) setSending(false);
    }
  };

  const close = () => {
    seq.current++;
    stopNow.current?.();
    stopVoice();
    if (api) void api.seen().then(onSeen, () => undefined);
    onClose();
  };
  useImperativeHandle(ref, () => ({ close }));

  const leave = (f: () => void) => {
    feel.tap();
    close();
    f();
  };

  const toggleWords = () => {
    feel.tap();
    const on = !words;
    prefs.set(WORDS, on ? "on" : "off");
    setWords(on);
  };

  const now = Date.now();
  const busy = !!t?.busy;
  const newestOwl = t?.lines.filter((x) => x.by === "owl").pop();
  const speakingLine = playing ? t?.lines.find((x) => x.id === playing) : undefined;
  const owlFeel = busy ? "think" : speakingLine ? speakingLine.m : newestOwl && now - newestOwl.at < 120_000 ? newestOwl.m : undefined;
  const mood = busy ? "think" : moodOf(owlFeel);
  const goal = goalBar(h?.goal ?? null);
  const voiceOn = t?.voice ?? true;
  const off = (t && !t.on) || (h && !h.on);

  return (
    <KeyboardAvoidingView style={s.page} behavior="padding" testID="owl-screen">
      <View style={[s.head, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={close} hitSlop={12} style={s.round} accessibilityRole="button" accessibilityLabel="Back" testID="owl-back">
          <Icon name="back" size={22} color={C.ink} />
        </Pressable>
        <OwlSlot mood={mood} feel={owlFeel} speaking={!!playing} size={64} />
        <View style={{ flex: 1 }}>
          <Txt w="heavy" size={18}>
            Aristoo
          </Txt>
          <Txt w="semi" size={12.5} color={C.ink2} numberOfLines={1} testID="owl-left">
            {busy ? "யோசிக்குது…" : t ? `${t.left} கேள்வி மிச்சம்` : " "}
          </Txt>
        </View>
        <Pressable onPress={toggleWords} style={[s.aa, words && s.aaOn]} accessibilityRole="switch" accessibilityState={{ checked: words }} accessibilityLabel="Words" testID="owl-aa">
          <Txt w="heavy" size={16} color={words ? "#ffffff" : C.brand}>
            Aa
          </Txt>
        </Pressable>
      </View>

      {goal && (
        <View style={s.goal} testID="owl-goal">
          <Txt w="bold" size={13.5} color={C.ink}>
            {goal.words}
          </Txt>
          <View style={s.goalBar}>
            <View style={[s.goalFill, { width: `${Math.round(goal.full * 100)}%` }]} />
          </View>
        </View>
      )}

      {off ? (
        <View style={s.wait}>
          <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center" }} testID="owl-off">
            Aristoo இப்போது இல்லை.
          </Txt>
        </View>
      ) : !t ? (
        <View style={s.wait}>
          <Txt w="semi" size={14} color={C.ink2} style={{ textAlign: "center" }}>
            {err ?? "…"}
          </Txt>
        </View>
      ) : (
        <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={s.list} keyboardShouldPersistTaps="handled" testID="owl-list">
          {t.lines.map((x, i) =>
            x.by === "me" ? (
              <View key={x.id} style={s.mine} testID={`owl-line-${i}`}>
                <Txt w="semi" size={15} color="#ffffff">
                  {x.ta}
                </Txt>
              </View>
            ) : (
              <View key={x.id} style={s.owl} testID={`owl-line-${i}`}>
                {voiceOn && !x.vx && (
                  <Pressable onPress={() => x.vu && tapVoice(x)} disabled={!x.vu} style={[s.voice, playing === x.id && s.voiceOn]} accessibilityRole="button" accessibilityLabel="Play" testID={`owl-voice-${i}`}>
                    {playing === x.id ? (
                      <Txt w="heavy" size={15} color="#ffffff">
                        ■
                      </Txt>
                    ) : (
                      <Icon name="play" size={18} color={x.vu ? C.brand : C.ink3} />
                    )}
                    <Waves on={playing === x.id} />
                    <Txt w="bold" size={12.5} color={playing === x.id ? "#ffffff" : C.ink2}>
                      {x.vu ? clock(x.vs ?? 0) : voiceComing(x, now) ? "…" : ""}
                    </Txt>
                  </Pressable>
                )}
                {showWords(x, words, voiceOn) && (
                  <Txt size={15} color={C.ink} style={s.words}>
                    {x.ta}
                  </Txt>
                )}
                {!!x.sh && (
                  <View style={s.show}>
                    <Txt w="bold" size={16} color={C.ink}>
                      {x.sh}
                    </Txt>
                  </View>
                )}
                {(x.go ?? []).map((g, k) => (
                  <Press key={k} label={`▶ ${goWords(g)}`} tone="gold" onPress={() => leave(() => onGo(g.u, g.n, g.l))} testID={`owl-go-${i}-${k}`} />
                ))}
                {x.ask && <Press label="🙋 Teacher-இட்ட கேள்" tone="white" onPress={() => leave(() => onAsk(x.ask!.u, x.ask!.n, x.ask!.q))} testID={`owl-ask-${i}`} />}
              </View>
            ),
          )}
          {busy && (
            <View style={[s.owl, s.thinking]} testID="owl-thinking">
              <Txt w="heavy" size={18} color={C.ink3}>
                • • •
              </Txt>
            </View>
          )}
        </ScrollView>
      )}

      {!off && t && (
        <View style={[s.foot, { paddingBottom: insets.bottom + 8 }]}>
          {!!h?.chips.length && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
              {h.chips.map((c, k) => (
                <Pressable key={k} onPress={() => void send(c.t, c.ref)} disabled={sending || busy} style={[s.chip, (sending || busy) && s.dim]} testID={`owl-chip-${k}`}>
                  <Txt w="bold" size={13.5} color={C.brand} numberOfLines={1}>
                    {c.t}
                  </Txt>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View style={s.write}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Aristoo-க்கு எழுது…"
              placeholderTextColor={C.ink3}
              maxLength={TEXT_MAX}
              multiline
              style={s.box}
              testID="owl-box"
            />
            <Pressable onPress={() => void send(text)} disabled={!text.trim() || sending || busy} style={[s.send, (!text.trim() || sending || busy) && s.dim]} accessibilityRole="button" accessibilityLabel="Send" testID="owl-send">
              <Txt w="heavy" size={20} color="#ffffff">
                ➤
              </Txt>
            </Pressable>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
});

/** A voice card's bars (still; the playing one in white). */
function Waves({ on }: { on: boolean }) {
  return (
    <View style={s.waves}>
      {[5, 9, 14, 8, 12, 17, 10, 6, 13, 9, 15, 7, 11, 5].map((hgt, k) => (
        <View key={k} style={[s.wave, { height: hgt, backgroundColor: on ? "#ffffff" : C.brandMid }]} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  page: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: C.bg },
  head: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingBottom: 8, backgroundColor: "#ffffff", borderBottomWidth: 1, borderBottomColor: C.line },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  aa: { width: 46, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: C.brandMid, backgroundColor: "#ffffff" },
  aaOn: { backgroundColor: C.brand, borderColor: C.brand },
  goal: { marginHorizontal: 14, marginTop: 10, padding: 10, gap: 6, borderRadius: 16, backgroundColor: C.goldSoft, borderWidth: 1.5, borderColor: C.gold },
  goalBar: { height: 8, borderRadius: 4, backgroundColor: "#ffffff", overflow: "hidden" },
  goalFill: { height: 8, borderRadius: 4, backgroundColor: C.gold3d },
  wait: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  list: { padding: 14, gap: 10 },
  owl: { alignSelf: "flex-start", maxWidth: "88%", gap: 8, padding: 10, borderRadius: 20, borderTopLeftRadius: 6, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
  thinking: { paddingHorizontal: 18 },
  mine: { alignSelf: "flex-end", maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderTopRightRadius: 6, backgroundColor: C.brand },
  voice: { flexDirection: "row", alignItems: "center", gap: 10, height: 44, paddingHorizontal: 12, borderRadius: 22, backgroundColor: C.brandSoft },
  voiceOn: { backgroundColor: C.brand },
  waves: { flexDirection: "row", alignItems: "center", gap: 3 },
  wave: { width: 3, borderRadius: 2 },
  words: { lineHeight: 22 },
  show: { padding: 10, borderRadius: 12, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line2 },
  foot: { paddingTop: 8, gap: 8, backgroundColor: "#ffffff", borderTopWidth: 1, borderTopColor: C.line },
  chips: { gap: 6, paddingHorizontal: 12 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: "center", backgroundColor: C.brandSoft, borderWidth: 1.5, borderColor: C.lav },
  dim: { opacity: 0.45 },
  write: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12 },
  box: { flex: 1, minHeight: 44, maxHeight: 110, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line2, fontFamily: FONT, fontWeight: W.body, fontSize: 15, color: C.ink },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: C.brand },
});
