// Voice notes in a question's thread (8 Dec 2026, native; the family app's help.tsx useVoiceRec and its player). A
// teacher explains in up to 2 minutes, a student asks in up to 1 (5 a day in a thread: the server counts, convex/chat.ts
// takeVoice). Played with expo-audio (in the APK since the hub's build: no new download); recorded as AAC in .m4a
// ("audio/mp4", which every phone plays) and uploaded to the same storage as photos.

import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder } from "expo-audio";
import { mutation, NetError } from "../lib/net";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { tick } from "./parts";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A voice note: ▶ / ❚❚, how far, its length. `light` = on a dark bubble (the AI's). */
export function Voice({ u, d, light }: { u: string; d: number; light?: boolean }) {
  const player = useAudioPlayer({ uri: u });
  const st = useAudioPlayerStatus(player);
  const done = st.duration > 0 && st.currentTime >= st.duration - 0.05;
  const at = st.duration > 0 ? Math.min(1, st.currentTime / st.duration) : 0;
  const ink = light ? "#ffffff" : C.ink;
  const toggle = () => {
    tick();
    if (st.playing) return player.pause();
    if (done) player.seekTo(0);
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => null);
    player.play();
  };
  return (
    <View style={s.row} testID="voice">
      <Pressable accessibilityRole="button" accessibilityLabel={st.playing ? "Pause" : "Play the voice note"} hitSlop={6} onPress={toggle} style={[s.play, light && { backgroundColor: "rgba(255,255,255,0.18)" }]}>
        {st.playing ? <Txt w="heavy" size={13} color={ink}>❚❚</Txt> : <Icon name="play" size={18} color={ink} />}
      </Pressable>
      <View style={[s.track, light && { backgroundColor: "rgba(255,255,255,0.3)" }]}>
        <View style={[s.fill, { width: `${at * 100}%` }, light && { backgroundColor: "#ffffff" }]} />
      </View>
      <Txt size={12} color={light ? "rgba(255,255,255,0.8)" : C.ink2}>
        {mmss(st.playing || at > 0 ? st.currentTime : d)}
      </Txt>
    </View>
  );
}

/** The microphone: a tap starts, a tap on ➤ sends, ✕ throws it away; it stops by itself at `max` seconds. */
export function useRecorder(max: number) {
  const rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [on, setOn] = useState(false);
  const [secs, setSecs] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const started = useRef(0);
  const clear = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => clear, []);
  const start = async (): Promise<boolean> => {
    const p = await requestRecordingPermissionsAsync().catch(() => ({ granted: false }));
    if (!p.granted) return false;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await rec.prepareToRecordAsync();
    rec.record();
    started.current = Date.now();
    setSecs(0);
    setOn(true);
    timer.current = setInterval(() => {
      const s = (Date.now() - started.current) / 1000;
      setSecs(s);
      if (s >= max) clear();
    }, 250);
    return true;
  };
  const stop = async (): Promise<{ uri: string; d: number } | null> => {
    clear();
    if (!on) return null;
    const d = Math.min(max, Math.max(1, Math.round((Date.now() - started.current) / 1000)));
    await rec.stop().catch(() => null);
    setOn(false);
    await setAudioModeAsync({ allowsRecording: false }).catch(() => null);
    return rec.uri ? { uri: rec.uri, d } : null;
  };
  return { on, secs: Math.min(secs, max), start, stop, full: secs >= max };
}

/** A recorded file goes to the server's storage (the photo upload's address): its id there. */
export async function uploadVoice(token: string, uri: string): Promise<string> {
  const url = await mutation<string>("family:photoUrl", { token });
  let res: Response;
  try {
    const blob = await (await fetch(uri)).blob();
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "audio/mp4" }, body: blob });
  } catch {
    throw new NetError("offline", true);
  }
  const j = (await res.json().catch(() => null)) as { storageId?: string } | null;
  if (!res.ok || !j?.storageId) throw new NetError("குரல் பதிவு போய்ச் சேரவில்லை. மீண்டும் அனுப்பு.");
  return j.storageId;
}

export { mmss };

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, minWidth: 190, paddingVertical: 4 },
  play: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.lav, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.line2, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: C.ink },
});
