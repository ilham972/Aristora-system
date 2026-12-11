// The owl's voice (7 Dec 2026, his ask: "I want to give the voice with emotions ... they students just listen ...
// eleven labs is expensive"). Pure rules, no database: the style a mood speaks in, the words a voice reads, Gemini's
// request and its audio, and the small file a phone downloads.
// - Gemini's speech (GEMINI_API_KEY; OWL_VOICE_MODEL, default gemini-3.8-flash-lite-tts: about $12 per million audio
//   tokens from 1 Jan 2027, 25 a second = about 1.5 rupees for 15 seconds). The voice: the one he picked on Settings →
//   Owl → Aristoo's voice (10 Dec 2026: a voice Google designed from words, `voice_…`, or a Google voice's name), else
//   OWL_VOICE, else Achernar (Google's "Soft" voice; Puck before 10 Dec).
// - Aristoo's voice (10 Dec 2026, his ask: "very soft ... feel like a small study buddy ... like a pet ... I don't want
//   to clone anyone's voice, I want unique voice"): Google's Voice design makes a new voice from a description
//   (`designBody`, `ARISTOO_TAKES`: soft, small, high, Sri Lankan Tamil; never a copy of a person, never "a child"), and
//   a remix makes a new one from it with words (`remixBody`: `base_voice`). A designed voice keeps its traits itself, so
//   its style says only the moment's feeling (`styleOf(mood, true)`); Google's own voices get the traits in the style.
// - Gemini sends a WAV of plain 16-bit sound (32 KB a second at 16 kHz: too heavy on mobile data). It is kept as IMA
//   ADPCM (4 bits a sample, 8 KB a second, about a lesson clip's size): the phone decodes it itself
//   (mobile/src/owlTalk/adpcm.ts, a copy of `adpcmDecode`) and plays it with the lessons' engine (no new APK).
// - Every clip is kept by a hash of the voice, its style and its words: the same line for two students (the plan, a
//   cheer) is made once.

/** Gemini's speech model and voice (the Convex variables win). */
export const VOICE_MODEL_DEFAULT = "gemini-3.8-flash-lite-tts";
export const VOICE_NAME_DEFAULT = "Achernar";
/** The sound kept: 16 kHz is all a voice needs. */
export const VOICE_RATE = 16_000;
/** A clip at most (seconds): a reply is 15–20. */
export const VOICE_MAX_SEC = 40;

/**
 * How Aristoo sounds in each mood (Gemini reads the style). 10 Dec 2026, his ask: "very soft ... a small study buddy ...
 * like a pet": every mood soft (the dramatic owl's moods, 9 Dec, kept, said softly). A voice Google designed for him
 * keeps its own traits (Google's advice: permanent traits in the design, the moment's feeling in the style); Google's
 * own voices get the traits first (`VOICE_TRAITS`).
 */
export const VOICE_TRAITS =
  "a tiny, soft cartoon owl, a small study buddy with a sweet, light, high voice, speaking natural spoken Sri Lankan Tamil (Jaffna accent, never Indian Tamil)";
export const MOOD_FEEL: Record<string, string> = {
  happy: "softly happy and warm, smiling",
  cheer: "softly excited and proud, a little giggly, celebrating",
  talk: "soft, calm and clear, gently explaining",
  oops: "softly sorry, then hopeful",
  strong: "soft but bright and encouraging",
  cool: "soft, playful and cheeky, joking",
  wow: "softly amazed and delighted, a small gasp",
  soft: "very soft, slow and tender, caring, no jokes",
  huff: "softly pretending to be offended, cute and dramatic, then a cheeky smile",
};
export const MOOD_STYLE: Record<string, string> = Object.fromEntries(Object.entries(MOOD_FEEL).map(([m, f]) => [m, `${VOICE_TRAITS}; ${f}`]));
/** A voice Google designed or copied (`voice_…`), not one of its named voices. */
export const isDesigned = (voice: string) => voice.startsWith("voice_");
export const styleOf = (mood: string, designed = false) => (designed ? (MOOD_FEEL[mood] ?? MOOD_FEEL.talk) : (MOOD_STYLE[mood] ?? MOOD_STYLE.talk));

// ---- Aristoo's voice, designed (Google's Voice design, 10 Dec 2026) ----

/**
 * Three takes for Aristoo (Google: "a clear 1–2 sentence description" of the permanent traits: age, timbre, texture,
 * accent). Never "a child" and never a real person: a small cartoon creature.
 */
export const ARISTOO_TAKES: { name: string; input: string }[] = [
  {
    name: "Aristoo · sweet",
    input:
      "A tiny, soft cartoon owl called Aristoo with a small, sweet, high and slightly breathy voice, gentle and warm like a little pet study buddy, speaking natural Sri Lankan Jaffna Tamil.",
  },
  {
    name: "Aristoo · bubbly",
    input:
      "A very soft, cute little cartoon owl with a light, bubbly, high voice and a tiny gentle squeak, small like a pocket-sized creature, playful and kind, with a Sri Lankan Tamil accent.",
  },
  {
    name: "Aristoo · cosy",
    input:
      "A calm, cosy and whisper-soft voice of a small cartoon owl, high and tender, unhurried and comforting like a sleepy little friend, speaking gentle Sri Lankan Tamil.",
  },
];

/**
 * The ways to ask Google to design one voice, in order: with Sri Lankan Tamil and a neutral voice; with Tamil only;
 * with the description alone (only a 400 moves to the next).
 */
export function designWays(model: string, name: string, input: string, base?: string): Record<string, unknown>[] {
  const prompted = { input, ...(base ? { base_voice: base } : {}) };
  const core = { model, type: "prompted", display_name: name.slice(0, 60), prompted };
  return [
    { store: true, voice: { ...core, gender: "neutral", language_code: "ta-LK" } },
    { store: true, voice: { ...core, language_code: "ta" } },
    { store: true, voice: core },
  ];
}

/** A designed voice's answer: its id and its sample (base64 and type); null = no id in it. */
export function readDesigned(body: unknown): { id: string; sample: { b64: string; mime: string } | null } | null {
  const o = (body && typeof body === "object" ? body : {}) as { id?: unknown; name?: unknown; voice?: unknown; sample_audio?: { data?: unknown; mime_type?: unknown } };
  const inner = (o.voice && typeof o.voice === "object" ? o.voice : o) as typeof o;
  const raw = typeof inner.id === "string" ? inner.id : typeof inner.name === "string" ? inner.name.replace(/^voices\//, "") : "";
  if (!/^voice_[\w-]+$/.test(raw)) return null;
  const sa = inner.sample_audio ?? o.sample_audio;
  const sample = sa && typeof sa.data === "string" && sa.data.length > 200 ? { b64: sa.data, mime: typeof sa.mime_type === "string" ? sa.mime_type : "audio/wav" } : null;
  return { id: raw, sample };
}

/** A voice he may use: a designed or copied one (voice_…) or a Google voice's name (Achernar, Leda …). */
export const voiceIdOk = (id: string) => /^voice_[\w-]{3,120}$/.test(id) || /^[A-Z][a-z]{2,20}$/.test(id);

/**
 * The words the voice reads: no emojis or pictures, "Stage 4 · Level 2" read as words, the screen's maths left out
 * (it is shown, not said).
 */
export function spoken(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, "")
    .replace(/\s*·\s*/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([.,!?])/g, "$1")
    .trim();
}

/** What a clip's hash is made of: the voice, the model, the style and the words (the same four = the same clip). */
export const voiceKey = (model: string, voice: string, style: string, words: string) => `${model}\n${voice}\n${style}\n${words}`;

// ---- Gemini's speech ----

/**
 * The request for one clip (the Interactions API: Gemini 3.8 speech), as Google's own example asks: the words with
 * their style (`speech_metadata`), audio out (a WAV, `wav`; Google's own rate: the server makes it 16 kHz), the voice.
 * An empty style or voice is left out (Google's default). 9 Dec 2026: asking for 16 kHz here was refused (400).
 */
export function geminiBody(model: string, voice: string, style: string, words: string, wav = true): Record<string, unknown> {
  return {
    model,
    input: [{ type: "user_input", content: [{ type: "text", text: words, ...(style ? { annotations: [{ type: "speech_metadata", style }] } : {}) }] }],
    response_format: wav ? { type: "audio", mime_type: "audio/wav" } : { type: "audio" },
    ...(voice ? { generation_config: { speech_config: [{ voice }] } } : {}),
  };
}

/** One way of asking Google for a clip; `note` = what the owner is told when this way had to be used. */
export type VoiceWay = { model: string; voice: string; style: string; wav: boolean; note?: string };
/** The model to fall back to when the lite one refuses every way (dearer, said on Settings → Owl). */
export const VOICE_MODEL_FALLBACK = "gemini-3.8-flash-tts";

/**
 * The ways to ask, in order (9 Dec 2026: Google answered "400: Request contains an invalid argument" and the owl stayed
 * silent): as configured; without asking for WAV; without the feeling; in Google's default voice; then the dearer model.
 * Only a 400 moves to the next way; the first one that speaks wins, and its note is shown to the owner.
 */
export function voiceWays(model: string, voice: string, style: string): VoiceWay[] {
  const ways: VoiceWay[] = [
    { model, voice, style, wav: true },
    { model, voice, style, wav: false },
    { model, voice, style: "", wav: false, note: "without its feeling" },
    { model, voice: "", style: "", wav: false, note: "in Google's default voice, without its feeling" },
  ];
  if (model !== VOICE_MODEL_FALLBACK) ways.push({ model: VOICE_MODEL_FALLBACK, voice, style, wav: true, note: `with ${VOICE_MODEL_FALLBACK} (dearer)` });
  return ways;
}

/** The older speech models (2.5, 3.1): generateContent, the style said before the words; 16-bit sound at 24 kHz. */
export function legacyBody(voice: string, style: string, words: string): Record<string, unknown> {
  return {
    contents: [{ parts: [{ text: `Say this as ${style}:\n${words}` }] }],
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
  };
}

/** Gemini 3.8's models answer the Interactions API; the others generateContent. */
export const usesInteractions = (model: string) => !/^gemini-(2\.|3\.[01]\b|3\.1-)/.test(model);

/**
 * The audio in Gemini's answer, wherever it sits (`steps[].content[].data`, `inlineData.data`, …): base64 and its
 * type. Null = no audio in it.
 */
export function audioIn(body: unknown): { b64: string; mime: string } | null {
  let best: { b64: string; mime: string } | null = null;
  const walk = (x: unknown, depth: number) => {
    if (best || depth > 12 || !x || typeof x !== "object") return;
    if (Array.isArray(x)) {
      for (const y of x) walk(y, depth + 1);
      return;
    }
    const o = x as Record<string, unknown>;
    const data = o.data;
    const mime = (o.mime_type ?? o.mimeType ?? o.media_type ?? "") as string;
    if (typeof data === "string" && data.length > 200 && (!mime || /audio|wav|l16|pcm/i.test(mime))) {
      const rate = Number(o.sample_rate ?? o.sampleRate ?? 0);
      best = { b64: data, mime: (mime || "audio/wav") + (rate > 0 && !/rate=/i.test(mime) ? `;rate=${rate}` : "") };
      return;
    }
    for (const k of Object.keys(o)) walk(o[k], depth + 1);
  };
  walk(body, 0);
  return best;
}

export function bytesOfB64(b64: string): Uint8Array {
  const s = atob(b64.replace(/\s+/g, ""));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// ---- WAV and sound ----

const u16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u32 = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const tag = (b: Uint8Array, i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);

/** Plain 16-bit sound out of Gemini's audio: a WAV (its header read), else headerless L16 at the `mime`'s rate. */
export function pcmOf(bytes: Uint8Array, mime = ""): { rate: number; pcm: Int16Array } {
  if (bytes.length >= 12 && tag(bytes, 0) === "RIFF" && tag(bytes, 8) === "WAVE") {
    let i = 12;
    let rate = 24_000;
    let bits = 16;
    let channels = 1;
    let fmt = 1;
    while (i + 8 <= bytes.length) {
      const id = tag(bytes, i);
      const size = u32(bytes, i + 4);
      const body = i + 8;
      if (id === "fmt ") {
        fmt = u16(bytes, body);
        channels = u16(bytes, body + 2);
        rate = u32(bytes, body + 4);
        bits = u16(bytes, body + 14);
      } else if (id === "data") {
        if (fmt !== 1 || bits !== 16) throw new Error(`The voice came as WAV format ${fmt}, ${bits} bits: only plain 16-bit is read.`);
        const end = Math.min(bytes.length, body + size);
        const n = Math.floor((end - body) / 2 / channels);
        const pcm = new Int16Array(n);
        const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        for (let k = 0; k < n; k++) pcm[k] = dv.getInt16(body + k * 2 * channels, true);
        return { rate, pcm };
      }
      i = body + size + (size & 1);
    }
    throw new Error("The voice's WAV had no sound in it.");
  }
  if (/mp3|mpeg|ogg|opus|alaw|mulaw/i.test(mime)) throw new Error(`The voice came as ${mime}: only WAV or plain 16-bit sound is read.`);
  const m = /rate=(\d+)/i.exec(mime);
  const rate = m ? Number(m[1]) : 24_000;
  const n = Math.floor(bytes.length / 2);
  const pcm = new Int16Array(n);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let k = 0; k < n; k++) pcm[k] = dv.getInt16(k * 2, true);
  return { rate, pcm };
}

/** Another sample rate (a 3-tap smoothing first when going down, then straight lines between samples). */
export function resample(pcm: Int16Array, from: number, to: number): Int16Array {
  if (from === to || pcm.length === 0) return pcm;
  let src = pcm;
  if (to < from) {
    src = new Int16Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) src[i] = Math.round(((pcm[i - 1] ?? pcm[i]) + 2 * pcm[i] + (pcm[i + 1] ?? pcm[i])) / 4);
  }
  const n = Math.max(1, Math.floor((pcm.length * to) / from));
  const out = new Int16Array(n);
  const step = from / to;
  for (let i = 0; i < n; i++) {
    const x = i * step;
    const a = Math.floor(x);
    const f = x - a;
    const s0 = src[Math.min(a, src.length - 1)];
    const s1 = src[Math.min(a + 1, src.length - 1)];
    out[i] = Math.round(s0 + (s1 - s0) * f);
  }
  return out;
}

// ---- IMA ADPCM (the standard WAV kind 0x11: blocks of BLOCK bytes, each starting with its sample and step) ----

const STEPS = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449,
  494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493,
  10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
];
const INDEX = [-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8];
/** Bytes a block (mono): 4 of header, then two samples a byte; samples a block = (BLOCK − 4) × 2 + 1. */
export const BLOCK = 512;
export const PER_BLOCK = (BLOCK - 4) * 2 + 1;

const clamp16 = (x: number) => (x > 32767 ? 32767 : x < -32768 ? -32768 : x);

/** One 4-bit code back to a sample (the decoder's own step, which the encoder copies to stay in step). */
function decodeNibble(code: number, st: { p: number; i: number }): number {
  const step = STEPS[st.i];
  let d = step >> 3;
  if (code & 4) d += step;
  if (code & 2) d += step >> 1;
  if (code & 1) d += step >> 2;
  st.p = clamp16(code & 8 ? st.p - d : st.p + d);
  st.i = Math.max(0, Math.min(88, st.i + INDEX[code]));
  return st.p;
}

/** 16-bit mono sound → a WAV file of IMA ADPCM (format 0x11) with its `fact` chunk (the number of samples). */
export function adpcmEncode(pcm: Int16Array, rate: number): Uint8Array<ArrayBuffer> {
  const blocks = Math.max(1, Math.ceil(pcm.length / PER_BLOCK));
  const dataLen = blocks * BLOCK;
  const head = 12 + (8 + 20) + (8 + 4) + 8;
  const out = new Uint8Array(head + dataLen);
  const dv = new DataView(out.buffer);
  const str = (i: number, s: string) => {
    for (let k = 0; k < 4; k++) out[i + k] = s.charCodeAt(k);
  };
  str(0, "RIFF");
  dv.setUint32(4, out.length - 8, true);
  str(8, "WAVE");
  str(12, "fmt ");
  dv.setUint32(16, 20, true);
  dv.setUint16(20, 0x11, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, Math.round((rate * BLOCK) / PER_BLOCK), true);
  dv.setUint16(32, BLOCK, true);
  dv.setUint16(34, 4, true);
  dv.setUint16(36, 2, true);
  dv.setUint16(38, PER_BLOCK, true);
  str(40, "fact");
  dv.setUint32(44, 4, true);
  dv.setUint32(48, pcm.length, true);
  str(52, "data");
  dv.setUint32(56, dataLen, true);
  const st = { p: 0, i: 0 };
  for (let b = 0; b < blocks; b++) {
    const at = head + b * BLOCK;
    const from = b * PER_BLOCK;
    const first = pcm[from] ?? 0;
    st.p = first;
    dv.setInt16(at, first, true);
    out[at + 2] = st.i;
    out[at + 3] = 0;
    for (let k = 0; k < PER_BLOCK - 1; k++) {
      const s = pcm[from + 1 + k] ?? st.p;
      let diff = s - st.p;
      let code = 0;
      if (diff < 0) {
        code = 8;
        diff = -diff;
      }
      let step = STEPS[st.i];
      if (diff >= step) {
        code |= 4;
        diff -= step;
      }
      step >>= 1;
      if (diff >= step) {
        code |= 2;
        diff -= step;
      }
      step >>= 1;
      if (diff >= step) code |= 1;
      decodeNibble(code, st);
      const byte = at + 4 + (k >> 1);
      out[byte] |= k & 1 ? code << 4 : code;
    }
  }
  return out;
}

/** An IMA ADPCM WAV (as `adpcmEncode` writes it) → 16-bit sound. The phone's copy: mobile/src/owlTalk/adpcm.ts. */
export function adpcmDecode(bytes: Uint8Array): { rate: number; pcm: Int16Array } {
  if (bytes.length < 12 || tag(bytes, 0) !== "RIFF" || tag(bytes, 8) !== "WAVE") throw new Error("Not a WAV file.");
  let i = 12;
  let rate = 0;
  let align = 0;
  let per = 0;
  let total = -1;
  while (i + 8 <= bytes.length) {
    const id = tag(bytes, i);
    const size = u32(bytes, i + 4);
    const body = i + 8;
    if (id === "fmt ") {
      if (u16(bytes, body) !== 0x11) throw new Error("Not IMA ADPCM.");
      rate = u32(bytes, body + 4);
      align = u16(bytes, body + 12);
      per = size >= 20 ? u16(bytes, body + 18) : (align - 4) * 2 + 1;
    } else if (id === "fact") total = u32(bytes, body);
    else if (id === "data") {
      const end = Math.min(bytes.length, body + size);
      const blocks = Math.floor((end - body) / align);
      const n = total >= 0 ? Math.min(total, blocks * per) : blocks * per;
      const pcm = new Int16Array(n);
      let o = 0;
      for (let b = 0; b < blocks && o < n; b++) {
        const at = body + b * align;
        const st = { p: (bytes[at] | (bytes[at + 1] << 8)) << 16 >> 16, i: Math.min(88, bytes[at + 2]) };
        pcm[o++] = st.p;
        for (let k = 0; k < per - 1 && o < n; k++) {
          const byte = bytes[at + 4 + (k >> 1)];
          pcm[o++] = decodeNibble(k & 1 ? byte >> 4 : byte & 15, st);
        }
      }
      return { rate, pcm };
    }
    i = body + size + (size & 1);
  }
  throw new Error("The WAV had no sound in it.");
}

/** Gemini's audio → the small file a phone downloads (16 kHz IMA ADPCM) and its seconds. */
export function clipOf(bytes: Uint8Array, mime: string): { wav: Uint8Array<ArrayBuffer>; sec: number } {
  const { rate, pcm } = pcmOf(bytes, mime);
  const max = rate * VOICE_MAX_SEC;
  const at16 = resample(pcm.length > max ? pcm.subarray(0, max) : pcm, rate, VOICE_RATE);
  return { wav: adpcmEncode(at16, VOICE_RATE), sec: Math.round((at16.length / VOICE_RATE) * 10) / 10 };
}

/** Gemini's error in plain words for the owner (Settings → Owl). */
export function voiceFail(status: number, body: string): string {
  let m = "";
  try {
    const e = (JSON.parse(body) as { error?: { message?: string; details?: { fieldViolations?: { field?: string; description?: string }[]; reason?: string }[] } }).error;
    if (typeof e?.message === "string") m = e.message.slice(0, 200);
    // Google's own pointer to what it refused (a field and why), when it gives one.
    const why = (e?.details ?? [])
      .flatMap((d) => [...(d.fieldViolations ?? []).map((f) => [f.field, f.description].filter(Boolean).join(": ")), ...(d.reason ? [d.reason] : [])])
      .filter(Boolean)
      .join("; ")
      .slice(0, 200);
    if (why) m = m ? `${m} ${why}` : why;
  } catch {
    /* not JSON */
  }
  if (status === 400 && /API key/i.test(m)) return "The Google key is wrong. Check GEMINI_API_KEY in Convex.";
  // A key whose project has no billing: Google answers 429 (no quota: "limit: 0") or 400 / 403 about billing.
  if (/limit: 0\b|free[ _]tier|requires billing|enable billing|billing (?:is |to be )?(?:not )?(?:enabled|required|disabled)|BILLING_DISABLED/i.test(m) && status !== 404)
    return `Google says this key can't use the voice yet (${status}: ${m}). Turn on billing for the key's project: aistudio.google.com → API keys → Set up billing.`;
  if (status === 401 || status === 403) return `Google refused the key (${status}${m ? `: ${m}` : ""}). Check GEMINI_API_KEY and that billing is on.`;
  if (status === 404) return `Google doesn't know that voice model or voice (${m || status}). Check OWL_VOICE_MODEL and OWL_VOICE.`;
  if (status === 429) return `Google's voice is busy or over its limit right now (429${m ? `: ${m}` : ""}).`;
  return `Google's voice didn't answer (${status}${m ? `: ${m}` : ""}).`;
}
