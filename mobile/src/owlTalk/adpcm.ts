// The owl's voice file, read on the phone (8 Dec 2026). The server keeps each clip as IMA ADPCM WAV (format 0x11, 4 bits
// a sample at 16 kHz: about 8 KB a second on mobile data; convex/lib/owlVoice.ts `adpcmEncode`). This is a copy of its
// `adpcmDecode`, letter for letter (tests/owlTalk.test.ts decodes the server's own files with both and compares). It
// is decoded here in plain code, so the app needs no new library (no new APK).

const STEPS = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449,
  494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493,
  10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
];
const INDEX = [-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8];

const u16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u32 = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const tag = (b: Uint8Array, i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
const clamp16 = (x: number) => (x > 32767 ? 32767 : x < -32768 ? -32768 : x);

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

/** An IMA ADPCM WAV (as the server writes it) → 16-bit sound and its rate. */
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
        const st = { p: ((bytes[at] | (bytes[at + 1] << 8)) << 16) >> 16, i: Math.min(88, bytes[at + 2]) };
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

/** The sound as the audio engine takes it (−1 to 1). */
export function floatOf(pcm: Int16Array): Float32Array<ArrayBuffer> {
  const out = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] / 32768;
  return out;
}
