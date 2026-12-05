// A lesson's own sign off the road (5 Dec 2026): the play triangle in the owl's speech bubble, the same drawing as its
// stop on the 3D road (stage/look.ts LESSON_GLYPH), for Learn's card, a Level's sheet and the stop's name.

import Svg, { Path } from "react-native-svg";
import { LESSON_GLYPH } from "../stage/look";
import { C } from "./theme";

export function LessonIcon({ size = 20, color = C.gold3d }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" pointerEvents="none">
      <Path d={LESSON_GLYPH.bubble} stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={LESSON_GLYPH.play} fill={color} stroke={color} strokeWidth={1.3} strokeLinejoin="round" />
    </Svg>
  );
}
