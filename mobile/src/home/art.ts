// A Stage's picture: its topic (topics.ts) among the pictures the app has (artFiles.ts, written by design/units/).

import type { World } from "../lib/today";
import { ART } from "./artFiles";
import { artKey, topicOf } from "./topics";

const FIRST = Object.values(ART)[0];

/** The picture of a Stage (an image to require), always one. */
export function artOf(w: Pick<World, "en"> & { pp?: true }): number {
  const k = artKey(topicOf(w), (x) => x in ART);
  return ART[k] ?? ART.generic ?? FIRST;
}

/** The pictures' own shape (780 x 660). */
export const ART_RATIO = 660 / 780;
