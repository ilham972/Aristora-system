// A line icon (the family app's own: ui/iconPaths.ts), drawn by react-native-svg (in the APK since the Us hub, 4 Dec
// 2026).

import Svg, { Path } from "react-native-svg";
import { ALL_PATHS, type IconName } from "./iconPaths";
import { C } from "./theme";

export type { IconName };

/** A line icon in its colour (the ink by default). */
export function Icon({ name, size = 22, color = C.ink, width = 2.2 }: { name: IconName; size?: number; color?: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
      <Path d={ALL_PATHS[name]} />
    </Svg>
  );
}
