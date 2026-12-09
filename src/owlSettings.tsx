// Settings → Owl (8 Dec 2026), the owner's: the owl that talks in the Android app (convex/owl.ts). Who sees it (nobody,
// the lesson testers, everyone), its voice, the day's limits (the money's brake), how his students talk (lines sent with
// every reply), a voice to hear before students do, today's numbers and the last problems, and the worrying messages
// it flagged. The student's side is native in the Android app (mobile/src/owlTalk/). Its second view (9 Dec 2026):
// the understanding test (src/owlTest.tsx).

import { useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { OwlOwner } from "../convex/owl";
import { adpcmDecode } from "../convex/lib/owlVoice";
import { mutate } from "./backend";
import { useQuery } from "./live";
import { OwlTest } from "./owlTest";
import { act, toast } from "./store";

const MODES: [OwlOwner["mode"], string, string][] = [
  ["off", "Off", "Nobody sees the owl."],
  ["test", "Testers", "Only students ticked Lesson tester (Settings → Students → his Family sheet) see it."],
  ["all", "Everyone", "Every student with the Android app sees the owl on Learn."],
];
const MOODS: [string, string][] = [
  ["happy", "Happy"],
  ["cheer", "Proud"],
  ["wow", "Amazed"],
  ["talk", "Calm"],
  ["soft", "Gentle"],
  ["oops", "A little sorry"],
  ["strong", "Coach"],
  ["cool", "Joking"],
  ["huff", "Offended"],
];
/** About what one costs at full prices (Haiku 5.5: LKR 0.22–0.33 a reply; Gemini's voice: about LKR 1.5 for 15 s). */
const LKR_REPLY = 0.33;
const LKR_VOICE = 1.5;

const when = (at: number) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

let ctx: AudioContext | null = null;
/** The owl's clip is IMA ADPCM (small on mobile data): decoded here, then played (a browser doesn't play it itself). */
async function playClip(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("The voice file didn't come.");
  const { rate, pcm } = adpcmDecode(new Uint8Array(await r.arrayBuffer()));
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") await ctx.resume();
  const buf = ctx.createBuffer(1, Math.max(1, pcm.length), rate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.start();
}

/** Settings → Owl: its settings, or the understanding test (two buttons at the top). */
export function OwlSettings() {
  const [view, setView] = useState<"set" | "test">("set");
  return (
    <div class="settings-body us">
      <div class="row-actions wrap">
        <button type="button" class={`btn small ${view === "set" ? "primary" : "ghost"}`} aria-pressed={view === "set"} onClick={() => setView("set")}>
          Settings
        </button>
        <button type="button" class={`btn small ${view === "test" ? "primary" : "ghost"}`} aria-pressed={view === "test"} onClick={() => setView("test")}>
          Understanding test
        </button>
      </div>
      {view === "set" ? <OwlSet /> : <OwlTest />}
    </div>
  );
}

function OwlSet() {
  const o = useQuery<OwlOwner>(api.owl.cfg, {});
  const [busy, setBusy] = useState(false);
  const [style, setStyle] = useState<string | null>(null);
  const [line, setLine] = useState("என்னது?! நான் loosu ஆ?! ஆந்தைக்கு இந்த நாட்டில மரியாதையே இல்லை… சரி சரி, மன்னிச்சிட்டன் 😏");
  const [mood, setMood] = useState("huff");
  const run = (args: Partial<Pick<OwlOwner, "mode" | "voice" | "day" | "vday" | "all" | "style">>, said: string) => {
    setBusy(true);
    void act(async () => {
      await mutate(api.owl.setCfg, args);
      toast(said);
    }).finally(() => setBusy(false));
  };
  if (!o) return <p class="muted">Loading…</p>;
  const cost = Math.round(o.today.replies * LKR_REPLY + o.today.voices * LKR_VOICE);
  const num = (k: "day" | "vday" | "all", label: string, note: string) => (
    <div class="us-open">
      <span>
        <b>{label}</b>
        <small class="muted">{note}</small>
      </span>
      <input
        class="us-num"
        type="number"
        inputMode="numeric"
        aria-label={label}
        value={o[k]}
        disabled={busy}
        onChange={(e) => {
          const n = Number((e.target as HTMLInputElement).value);
          if (Number.isFinite(n) && n !== o[k]) run({ [k]: n }, "Saved.");
        }}
      />
    </div>
  );
  return (
    <>
      <section class="us-card">
        <b>Who sees the owl</b>
        <div class="row-actions wrap">
          {MODES.map(([m, label]) => (
            <button key={m} type="button" class={`btn small ${o.mode === m ? "primary" : "ghost"}`} aria-pressed={o.mode === m} disabled={busy} onClick={() => o.mode !== m && run({ mode: m }, `Owl: ${label}.`)}>
              {label}
            </button>
          ))}
        </div>
        <small class="muted">{MODES.find(([m]) => m === o.mode)?.[2]}</small>
        <div class="us-open">
          <span>
            <b>Its voice</b>
            <small class="muted">{o.voice ? "On: the owl speaks its replies (Google's voice). Its words are under Aa on the phone." : "Off: words only."}</small>
          </span>
          <button type="button" class={`btn ${o.voice ? "ghost" : "primary"}`} disabled={busy} onClick={() => run({ voice: !o.voice }, o.voice ? "The owl writes only." : "The owl speaks again.")}>
            {o.voice ? "Turn off" : "Turn on"}
          </button>
        </div>
      </section>

      <section class="us-card">
        <b>Limits (the money's brake)</b>
        {num("day", "Replies a student a day", "Then the owl says “tomorrow” by itself (no AI).")}
        {num("vday", "Spoken replies a student a day", "After these, its replies are words only.")}
        {num("all", "Replies a day, the whole centre", "Every student stops for the day after this many.")}
      </section>

      <section class="us-card">
        <b>Today</b>
        <p class="us-who">
          {o.today.replies} replies · {o.today.voices} voices · {o.today.students} students · about LKR {cost} at full prices
        </p>
        <small class="muted">
          Brain: {o.model} {o.keys.ai ? "✓" : "✗ ANTHROPIC_API_KEY is missing in Convex"} · Voice: {o.voiceModel}, {o.voiceName} {o.keys.voice ? "✓" : "✗ GEMINI_API_KEY is missing in Convex"}
        </small>
        {o.vok && (!o.verr || o.vok >= o.verr.at) && (
          <p class="us-who">
            <b>Last voice made: {when(o.vok)} ✓</b>
          </p>
        )}
        {o.err && (
          <p class="us-who red">
            <b>Last AI problem ({when(o.err.at)})</b>
            {o.err.text}
          </p>
        )}
        {o.verr && (!o.vok || o.verr.at >= o.vok) && (
          <p class="us-who amber">
            <b>Last voice problem ({when(o.verr.at)})</b>
            {o.verr.text}
          </p>
        )}
      </section>

      <section class="us-card">
        <b>Hear the owl</b>
        <small class="muted">Type a line, pick its feeling, and hear it before students do (the same voice, the same file a phone gets).</small>
        <div class="us-field">
          <textarea rows={2} maxLength={300} value={line} aria-label="Words to say" onInput={(e) => setLine((e.target as HTMLTextAreaElement).value)} />
        </div>
        <div class="row-actions wrap">
          {MOODS.map(([m, label]) => (
            <button key={m} type="button" class={`btn small ${mood === m ? "primary" : "ghost"}`} aria-pressed={mood === m} onClick={() => setMood(m)}>
              {label}
            </button>
          ))}
        </div>
        <div class="row-actions wrap">
          <button
            type="button"
            class="btn primary"
            disabled={busy || !line.trim()}
            onClick={() =>
              void act(async () => {
                await mutate(api.owl.voiceTest, { words: line, mood });
                toast("Making the voice… it plays here in a few seconds.");
              })
            }
          >
            Make the voice
          </button>
          {o.test?.url && (
            <button type="button" class="btn ghost" onClick={() => void act(() => playClip(o.test!.url!))}>
              ▶ Play “{o.test.words.slice(0, 24)}{o.test.words.length > 24 ? "…" : ""}”
            </button>
          )}
        </div>
        {o.test && !o.test.url && !o.test.err && <p class="us-who">Making the voice… ({when(o.test.at)})</p>}
        {o.test?.url && o.test.note && <p class="us-who amber">{o.test.note}</p>}
        {o.test?.err && (
          <p class="us-who amber">
            <b>No voice ({when(o.test.at)})</b>
            {o.test.err}
          </p>
        )}
      </section>

      <section class="us-card">
        <b>How your students talk</b>
        <small class="muted">
          A few lines the way your students really talk and how the owl should answer (Him: … / Owl: …). They go with every reply and win over the owl's own examples.
        </small>
        <div class="us-field">
          <textarea rows={6} maxLength={4000} aria-label="How your students talk" value={style ?? o.style} placeholder={"Him: enakku vilangala\nOwl: பரவாயில்லை, எந்தக் கேள்வி? சேர்ந்து பாப்பம்."} onInput={(e) => setStyle((e.target as HTMLTextAreaElement).value)} />
        </div>
        <div class="row-actions">
          <button
            type="button"
            class="btn primary"
            disabled={busy || style === null || style === o.style}
            onClick={() => {
              run({ style: style ?? "" }, "Saved: the owl talks like this from the next reply.");
              setStyle(null);
            }}
          >
            Save
          </button>
        </div>
      </section>

      <section class="us-card">
        <b>Worrying messages (14 days)</b>
        {o.flags.length === 0 ? (
          <small class="muted">None. When a student says something worrying, the owl answers kindly, tells him to talk to his teacher or parents today, and it shows here.</small>
        ) : (
          o.flags.map((f) => (
            <p key={f.at} class="us-who red">
              <b>
                {f.grade ?? ""} {f.name} · {when(f.at)}
              </b>
              “{f.his}” → {f.owl}
            </p>
          ))
        )}
      </section>
    </>
  );
}
