// Settings → Owl → Aristoo's voice (10 Dec 2026; the server: convex/owlVoice.ts). His ask: a very soft, unique voice,
// "like a small study buddy ... like a pet", never a copy of a person. Google designs three takes from words; each has
// its sample, says his line from Hear Aristoo in Tamil, can be remixed with his words, and one tap makes it the voice
// students hear. A voice made in Google AI Studio (Voice design or Remix) or a Google voice's name can be pasted.

import { useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { OwlOwner } from "../convex/owl";
import type { VoicesPage } from "../convex/owlVoice";
import { mutate } from "./backend";
import { useQuery } from "./live";
import { playClip } from "./owlPlay";
import { act, toast } from "./store";

const when = (at: number) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function AristooVoice({ line, mood, test }: { line: string; mood: string; test: OwlOwner["test"] }) {
  const d = useQuery<VoicesPage>(api.owlVoice.voices, {});
  const [remixing, setRemixing] = useState<string | null>(null);
  const [change, setChange] = useState("");
  const [paste, setPaste] = useState("");
  if (!d)
    return (
      <section class="us-card">
        <b>Aristoo's voice</b>
        <p class="muted">Loading…</p>
      </section>
    );
  const hear = (id: string, name: string) =>
    void act(async () => {
      if (!line.trim()) throw new Error("Type a line in Hear Aristoo first.");
      await mutate(api.owl.voiceTest, { words: line, mood, voice: id });
      toast(`${name} is saying your line… ▶ Play comes in a few seconds.`);
    });
  return (
    <section class="us-card">
      <b>Aristoo's voice</b>
      <small class="muted">
        Google designs a brand-new voice from words: never a copy of a person. Listen to each take, hear it say your line from Hear Aristoo, remix it with your
        own words, then use the one you like. Google keeps it in your project for a year after its last use.
      </small>
      <p class="us-who">
        <b>Students hear now: {d.now.name}</b>
        {d.now.picked ? "" : " (Google's own voice)"}
      </p>
      {!d.key && <p class="us-who red">GEMINI_API_KEY is missing in Convex: Google can't design a voice.</p>}
      <div class="row-actions wrap">
        <button
          type="button"
          class="btn primary"
          disabled={d.busy || !d.key}
          onClick={() =>
            void act(async () => {
              await mutate(api.owlVoice.design, {});
              toast("Google is designing 3 soft voices for Aristoo… about a minute.");
            })
          }
        >
          {d.busy ? "Designing…" : "Design 3 soft voices"}
        </button>
      </div>
      {d.busy && <p class="us-who">Google is designing… the takes appear here one by one.</p>}
      {d.err && (
        <p class="us-who amber">
          <b>Google said ({when(d.err.at)})</b>
          {d.err.text}
        </p>
      )}
      {d.takes.map((t) => (
        <div key={t.id} class={`ov-take${t.inUse ? " on" : ""}`}>
          <div class="ov-h">
            <b>{t.name}</b>
            {t.inUse && <span class="ov-on">In use ✓</span>}
          </div>
          <small class="muted">{t.base ? `Remix: ${t.input}` : t.input}</small>
          <div class="row-actions wrap">
            {t.url && (
              <button type="button" class="btn small ghost" onClick={() => void act(() => playClip(t.url!))}>
                ▶ Sample
              </button>
            )}
            <button type="button" class="btn small ghost" onClick={() => hear(t.id, t.name)}>
              Say my line
            </button>
            {test?.voice === t.id && test.url && (
              <button type="button" class="btn small ghost" onClick={() => void act(() => playClip(test.url!))}>
                ▶ My line
              </button>
            )}
            {!t.inUse && (
              <button
                type="button"
                class="btn small primary"
                onClick={() =>
                  void act(async () => {
                    await mutate(api.owlVoice.use, { id: t.id });
                    toast(`Aristoo speaks as ${t.name} from the next reply.`);
                  })
                }
              >
                Use this voice
              </button>
            )}
            <button type="button" class="btn small ghost" aria-pressed={remixing === t.id} onClick={() => (setRemixing(remixing === t.id ? null : t.id), setChange(""))}>
              Remix
            </button>
            {!t.inUse && (
              <button
                type="button"
                class="btn small ghost"
                aria-label={`Remove ${t.name}`}
                onClick={() =>
                  void act(async () => {
                    await mutate(api.owlVoice.drop, { id: t.id });
                    toast("Removed.");
                  })
                }
              >
                ✕
              </button>
            )}
          </div>
          {remixing === t.id && (
            <div class="ot-add">
              <input class="ot-in" aria-label="What to change" placeholder="softer, a bit higher, slower" value={change} onInput={(e) => setChange((e.target as HTMLInputElement).value)} />
              <button
                type="button"
                class="btn small primary"
                disabled={!change.trim() || d.busy}
                onClick={() =>
                  void act(async () => {
                    await mutate(api.owlVoice.remix, { from: t.id, change });
                    toast("Google is remixing it… the new take appears above.");
                    setRemixing(null);
                  })
                }
              >
                Make it
              </button>
            </div>
          )}
        </div>
      ))}
      <b>Or paste a voice</b>
      <small class="muted">A voice_… id from Google AI Studio (Voice design or Remix), or a Google voice's name (Achernar, Leda, Vindemiatrix).</small>
      <div class="ot-add">
        <input class="ot-in" aria-label="Voice id" placeholder="voice_… or Achernar" value={paste} onInput={(e) => setPaste((e.target as HTMLInputElement).value)} />
        <button
          type="button"
          class="btn small primary"
          disabled={!paste.trim()}
          onClick={() =>
            void act(async () => {
              await mutate(api.owlVoice.use, { id: paste.trim() });
              toast("Aristoo speaks in that voice from the next reply.");
              setPaste("");
            })
          }
        >
          Use
        </button>
      </div>
      {d.now.picked && (
        <div class="row-actions">
          <button
            type="button"
            class="btn small ghost"
            onClick={() =>
              void act(async () => {
                await mutate(api.owlVoice.use, { id: "" });
                toast("Back to the default voice.");
              })
            }
          >
            Back to the default voice
          </button>
        </div>
      )}
    </section>
  );
}
