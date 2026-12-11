// The owl's clips on the owner's pages (Settings → Owl: Hear the owl, Aristoo's voice). A clip is IMA ADPCM (small on
// mobile data): decoded here, then played (a browser doesn't play it itself). Its own small file: the pages share it.

import { adpcmDecode } from "../convex/lib/owlVoice";

let ctx: AudioContext | null = null;
export async function playClip(url: string) {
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
