// Aristoo's voice (convex/owlVoice.ts, lib/owlVoice.ts): Google's Voice design stubbed (made-up voices and samples):
// three soft takes, a refused way of asking, a remix, using one (its clips then in it, the style without its traits),
// pasting a Google voice, removing a take, the owner only.

import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { ARISTOO_TAKES, designWays, isDesigned, MOOD_FEEL, readDesigned, styleOf, VOICE_NAME_DEFAULT, VOICE_TRAITS, voiceIdOk } from "../convex/lib/owlVoice";
import schema from "../convex/schema";
import { addPerson, asOwner, asPhone } from "./helpers";

const NOW = new Date("2026-12-10T21:00:00+05:30").getTime();
const RAJ = "raj-teacher-token-0123456789abcdefghijklmnopqrstuv";
const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));

/** A WAV of plain 16-bit sound (a made-up tone), as Google sends a sample. */
function wav16(rate: number, sec: number): Uint8Array {
  const n = Math.round(rate * sec);
  const out = new Uint8Array(44 + n * 2);
  const dv = new DataView(out.buffer);
  const str = (i: number, s: string) => {
    for (let k = 0; k < 4; k++) out[i + k] = s.charCodeAt(k);
  };
  str(0, "RIFF");
  dv.setUint32(4, out.length - 8, true);
  str(8, "WAVE");
  str(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  str(36, "data");
  dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.round(8000 * Math.sin((2 * Math.PI * 300 * i) / rate)), true);
  return out;
}
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");

describe("Aristoo's voice: the rules", () => {
  test("soft in every mood; a designed voice gets only the moment's feeling, Google's own voices the traits too; Achernar by default", () => {
    expect(VOICE_NAME_DEFAULT).toBe("Achernar");
    for (const m of Object.keys(MOOD_FEEL)) {
      expect(MOOD_FEEL[m]).toMatch(/soft/);
      expect(styleOf(m, true)).toBe(MOOD_FEEL[m]);
      expect(styleOf(m)).toBe(`${VOICE_TRAITS}; ${MOOD_FEEL[m]}`);
    }
    expect(styleOf("angry", true)).toBe(MOOD_FEEL.talk);
    expect(VOICE_TRAITS).toMatch(/tiny, soft cartoon owl[\s\S]*Sri Lankan Tamil/);
    expect(isDesigned("voice_abc123")).toBe(true);
    expect(isDesigned("Achernar")).toBe(false);
  });

  test("three takes: soft, small, high, Sri Lankan Tamil, never a child or a real person; the ways of asking; a remix keeps its base", () => {
    expect(ARISTOO_TAKES).toHaveLength(3);
    for (const t of ARISTOO_TAKES) {
      expect(t.input).toMatch(/owl/);
      expect(t.input).toMatch(/soft/);
      expect(t.input).toMatch(/Sri Lankan/);
      expect(t.input).not.toMatch(/child|kid|boy|girl/i);
      expect(t.input.split(/[.!?]\s/).length).toBeLessThanOrEqual(2);
    }
    const w = designWays("gemini-3.8-flash-lite-tts", "Aristoo · sweet", "soft owl");
    expect(w).toHaveLength(3);
    expect(w[0]).toEqual({ store: true, voice: { model: "gemini-3.8-flash-lite-tts", type: "prompted", display_name: "Aristoo · sweet", prompted: { input: "soft owl" }, gender: "neutral", language_code: "ta-LK" } });
    expect((w[1].voice as Record<string, unknown>).language_code).toBe("ta");
    expect(w[2].voice).not.toHaveProperty("language_code");
    expect((designWays("m", "r", "softer", "voice_base1")[0].voice as { prompted: unknown }).prompted).toEqual({ input: "softer", base_voice: "voice_base1" });
  });

  test("Google's answer read: its id and sample (either shape), nothing without an id; the ids he may use", () => {
    const sample = { mime_type: "audio/wav", data: "A".repeat(400) };
    expect(readDesigned({ id: "voice_abc", sample_audio: sample })).toEqual({ id: "voice_abc", sample: { b64: "A".repeat(400), mime: "audio/wav" } });
    expect(readDesigned({ voice: { name: "voices/voice_xyz", sample_audio: sample } })!.id).toBe("voice_xyz");
    expect(readDesigned({ id: "voice_nosample" })).toEqual({ id: "voice_nosample", sample: null });
    expect(readDesigned({ error: "x" })).toBeNull();
    expect(voiceIdOk("voice_AbC-12_x")).toBe(true);
    expect(voiceIdOk("Achernar")).toBe(true);
    expect(voiceIdOk("achernar")).toBe(false);
    expect(voiceIdOk("voice_")).toBe(false);
    expect(voiceIdOk("https://evil")).toBe(false);
  });
});

type Sent = { url: string; method: string; body: Record<string, any> | null };

describe("Aristoo's voice on the server", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  const sent: Sent[] = [];
  /** Google's answer to a design (by its body), and to a clip. */
  let designs: (body: Record<string, any>, n: number) => { status: number; text: string };
  const env = () => {
    const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
    g.process ??= {};
    g.process.env ??= {};
    return g.process.env;
  };
  const run = async () => await raw.finishAllScheduledFunctions(vi.runAllTimers);
  const page = async () => await t.query(api.owlVoice.voices, {});
  const toVoices = () => sent.filter((x) => x.url.endsWith("/v1beta/voices") && x.method === "POST");

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
    vi.setSystemTime(new Date(NOW));
    sent.length = 0;
    let n = 0;
    designs = (body) => ({ status: 200, text: JSON.stringify({ id: `voice_take${++n}`, display_name: body.voice.display_name, sample_audio: { mime_type: "audio/wav", data: b64(wav16(24_000, 1)) } }) });
    vi.stubGlobal("fetch", async (url: string, init: { method?: string; body?: string }) => {
      const body = init.body ? (JSON.parse(init.body) as Record<string, any>) : null;
      sent.push({ url, method: init.method ?? "GET", body });
      if (url.endsWith("/v1beta/voices") && init.method === "POST") {
        const r = designs(body!, toVoices().length);
        return new Response(r.text, { status: r.status });
      }
      if (init.method === "DELETE") return new Response("{}", { status: 200 });
      // A clip (the Interactions API).
      return new Response(JSON.stringify({ steps: [{ content: [{ type: "audio", mime_type: "audio/wav", data: b64(wav16(24_000, 1)) }] }] }), { status: 200 });
    });
    env().GEMINI_API_KEY = "test-google-key-not-real";
    raw = fresh();
    t = await asOwner(raw);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete env().GEMINI_API_KEY;
    delete env().OWL_VOICE;
  });

  test("the owner only: a teacher can't see, design, remix, use or remove", async () => {
    await addPerson(raw, { name: "Raj", token: RAJ, tabs: ["correction"] });
    const raj = asPhone(raw, RAJ);
    await expect(raj.query(api.owlVoice.voices, {})).rejects.toThrow();
    await expect(raj.mutation(api.owlVoice.design, {})).rejects.toThrow();
    await expect(raj.mutation(api.owlVoice.remix, { from: "voice_a1", change: "softer" })).rejects.toThrow();
    await expect(raj.mutation(api.owlVoice.use, { id: "Achernar" })).rejects.toThrow();
    await expect(raj.mutation(api.owlVoice.drop, { id: "voice_a1" })).rejects.toThrow();
  });

  test("three takes designed, each with its sample; one used: students' clips in it, the style the moment's feeling only", async () => {
    let p = await page();
    expect(p.now).toEqual({ id: "Achernar", name: "Achernar", picked: false });
    expect(p.takes).toEqual([]);
    await t.mutation(api.owlVoice.design, {});
    expect((await page()).busy).toBe(true);
    await expect(t.mutation(api.owlVoice.design, {})).rejects.toThrow(/designing/);
    await run();
    expect(toVoices().map((x) => x.body!.voice.prompted.input)).toEqual(ARISTOO_TAKES.map((x) => x.input));
    expect(toVoices()[0].body).toMatchObject({ store: true, voice: { model: "gemini-3.8-flash-lite-tts", type: "prompted", gender: "neutral", language_code: "ta-LK" } });
    p = await page();
    expect(p.busy).toBe(false);
    expect(p.err).toBeNull();
    expect(p.takes.map((x) => [x.id, x.name, x.inUse])).toEqual([
      ["voice_take3", "Aristoo · cosy", false],
      ["voice_take2", "Aristoo · bubbly", false],
      ["voice_take1", "Aristoo · sweet", false],
    ]);
    expect(p.takes.every((x) => typeof x.url === "string" && x.sec! > 0)).toBe(true);
    // Used: the owner's line in it, the style without the traits (the voice has them).
    await t.mutation(api.owlVoice.use, { id: "voice_take1" });
    p = await page();
    expect(p.now).toEqual({ id: "voice_take1", name: "Aristoo · sweet", picked: true });
    expect(p.takes.find((x) => x.id === "voice_take1")!.inUse).toBe(true);
    expect((await t.query(api.owl.cfg, {})).voiceName).toBe("Aristoo · sweet");
    await t.mutation(api.owl.voiceTest, { words: "வணக்கம்!", mood: "huff" });
    await run();
    const clip = sent.filter((x) => x.url.endsWith("/v1beta/interactions")).pop()!;
    expect(clip.body!.generation_config).toEqual({ speech_config: [{ voice: "voice_take1" }] });
    expect(clip.body!.input[0].content[0].annotations[0].style).toBe(MOOD_FEEL.huff);
    // Another take said once before using it (Say my line), the voice in use unchanged.
    await t.mutation(api.owl.voiceTest, { words: "வணக்கம்!", mood: "happy", voice: "voice_take2" });
    await run();
    expect(sent.filter((x) => x.url.endsWith("/v1beta/interactions")).pop()!.body!.generation_config).toEqual({ speech_config: [{ voice: "voice_take2" }] });
    expect((await t.query(api.owl.cfg, {})).test).toMatchObject({ voice: "voice_take2", url: expect.any(String) });
    expect((await page()).now.id).toBe("voice_take1");
  });

  test("a refused way (400) tries the next; a remix asks from its base; Google's reason when it fails; remove; paste; back to the default", async () => {
    designs = (body, n) =>
      body.voice.language_code === "ta-LK"
        ? { status: 400, text: '{"error":{"message":"Unsupported language_code"}}' }
        : { status: 200, text: JSON.stringify({ id: `voice_way${n}`, sample_audio: { mime_type: "audio/wav", data: b64(wav16(24_000, 1)) } }) };
    await t.mutation(api.owlVoice.design, {});
    await run();
    expect(toVoices()).toHaveLength(6);
    expect(toVoices()[1].body!.voice.language_code).toBe("ta");
    let p = await page();
    expect(p.takes).toHaveLength(3);
    expect(p.err).toBeNull();
    // A remix: his words, from the take.
    const base = p.takes[0].id;
    await t.mutation(api.owlVoice.remix, { from: base, change: "softer and a bit higher" });
    await run();
    const r = toVoices().pop()!;
    expect(r.body!.voice.prompted).toEqual({ input: "softer and a bit higher", base_voice: base });
    p = await page();
    expect(p.takes[0]).toMatchObject({ name: "Aristoo · cosy · remix 1", base, input: "softer and a bit higher" });
    await expect(t.mutation(api.owlVoice.remix, { from: base, change: "  " })).rejects.toThrow(/Say what to change/);
    // Google refuses everything: its reason on the page, nothing added.
    designs = () => ({ status: 403, text: '{"error":{"message":"billing"}}' });
    await t.mutation(api.owlVoice.design, {});
    await run();
    p = await page();
    expect(p.busy).toBe(false);
    expect(p.err!.text).toMatch(/403|billing/i);
    expect(p.takes).toHaveLength(4);
    // Remove: off the list and out of his Google project; never the voice in use.
    await t.mutation(api.owlVoice.use, { id: base });
    await expect(t.mutation(api.owlVoice.drop, { id: base })).rejects.toThrow(/hear this voice now/);
    const other = p.takes.find((x) => x.id !== base)!.id;
    await t.mutation(api.owlVoice.drop, { id: other });
    await run();
    expect(sent.some((x) => x.method === "DELETE" && x.url.endsWith(`/v1beta/voices/${other}`))).toBe(true);
    expect((await page()).takes.map((x) => x.id)).not.toContain(other);
    // Paste a Google voice's name; a bad id refused; back to the default.
    await t.mutation(api.owlVoice.use, { id: "Leda" });
    expect((await page()).now).toEqual({ id: "Leda", name: "Leda", picked: true });
    await expect(t.mutation(api.owlVoice.use, { id: "https://x" })).rejects.toThrow(/Paste a voice id/);
    await t.mutation(api.owlVoice.use, { id: "" });
    expect((await page()).now).toEqual({ id: "Achernar", name: "Achernar", picked: false });
    env().OWL_VOICE = "Puck";
    expect((await page()).now.id).toBe("Puck");
  });

  test("no Google key: it can't design", async () => {
    delete env().GEMINI_API_KEY;
    expect((await page()).key).toBe(false);
    await expect(t.mutation(api.owlVoice.design, {})).rejects.toThrow(/GEMINI_API_KEY/);
  });
});
