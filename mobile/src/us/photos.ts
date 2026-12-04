// A photo for a message, a doubt or a 💡 (the family app's talk.tsx usePicker, native; in the APK since the Us hub):
// - Camera or Gallery (his choice, 21 Nov 2026); his crop first, in Android's own crop screen (ARISTORA's violet);
// - made again on the phone, so what the camera wrote inside the file (the place it was taken) never leaves it;
// - two copies, as the server keeps them: 1280 px for a tap (full screen), 560 px for the lists (about 40 KB);
// - its blurred squares (6 × 6 colours: convex/lib/us.ts seedOk), what a classmate sees before he answers.
// Uploaded only when he sends.

import { AlphaType, ColorType, Skia } from "@shopify/react-native-skia";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import type { Sent, UsApi } from "./api";

/** The big copy's long side (src/family/photos.ts PHOTO_SIDE) and the lists' (talk.tsx SMALL). */
const BIG = 1280;
const SMALL = 560;

/** A photo picked: its two copies on the phone, the big one's size, its blurred squares. */
export type Picked = { big: string; small: string; w: number; h: number; z?: string };

export class NoCamera extends Error {}

/** He picks a photo (camera or gallery) and crops it; null when he changed his mind. */
export async function pickPhoto(camera: boolean): Promise<Picked | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, quality: 1, exif: false };
  if (camera) {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new NoCamera("camera");
  }
  const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  const a = r.canceled ? null : r.assets?.[0];
  if (!a) return null;
  return await copiesOf(a.uri, a.width, a.height);
}

/** A copy whose long side is at most `side`: a JPEG made again on the phone. */
async function copy(uri: string, w: number, h: number, side: number, q: number): Promise<{ uri: string; width: number; height: number }> {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(w, h) > side) ctx.resize(w >= h ? { width: side } : { height: side });
  const img = await ctx.renderAsync();
  return await img.saveAsync({ compress: q, format: SaveFormat.JPEG });
}

async function copiesOf(uri: string, w: number, h: number): Promise<Picked> {
  const big = await copy(uri, w, h, BIG, 0.72);
  const small = await copy(big.uri, big.width, big.height, SMALL, 0.7);
  const z = await seedOf(small.uri, small.width, small.height).catch(() => undefined);
  return { big: big.uri, small: small.uri, w: big.width, h: big.height, ...(z ? { z } : {}) };
}

/** The blurred squares: the photo at most 6 squares on its long side, each colour in 3 hex digits ("6x4:abc…"). */
async function seedOf(uri: string, w: number, h: number): Promise<string | undefined> {
  const k = 6 / Math.max(w, h, 1);
  const sw = Math.max(1, Math.min(6, Math.round(w * k)));
  const sh = Math.max(1, Math.min(6, Math.round(h * k)));
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: sw, height: sh });
  const tiny = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.PNG, base64: true });
  if (!tiny.base64) return undefined;
  const img = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(tiny.base64));
  const px = img?.readPixels(0, 0, { width: sw, height: sh, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  if (!px) return undefined;
  let hex = "";
  for (let i = 0; i < sw * sh; i++) for (let j = 0; j < 3; j++) hex += (Math.round(px[i * 4 + j]) >> 4).toString(16);
  return `${sw}x${sh}:${hex}`;
}

/** His photos go up, each as its two copies (the family app's sendPicked). */
export async function sendPicked(api: UsApi, list: Picked[]): Promise<Sent[]> {
  const out: Sent[] = [];
  for (const p of list) out.push({ s: await api.upload(p.small), b: await api.upload(p.big), w: p.w, h: p.h, ...(p.z ? { z: p.z } : {}) });
  return out;
}
