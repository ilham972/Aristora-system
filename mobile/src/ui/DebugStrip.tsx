// The speed test's strip of numbers (session 1): small, at the bottom, plain words. It goes away once he has judged
// the speed (session 2 keeps it behind a long press on the version).

import { StyleSheet, View } from "react-native";
import { Txt } from "./kit";
import { C } from "./theme";

/** Which build this is (the GitHub run and commit, set by the build). */
export const BUILD = process.env.EXPO_PUBLIC_BUILD ?? "dev";

export function DebugStrip({ lines, testID }: { lines: string[]; testID?: string }) {
  return (
    <View style={s.strip} testID={testID} accessibilityLabel={lines.join(". ")}>
      {lines.map((l, i) => (
        <Txt key={i} w="semi" size={11.5} color={C.ink2} numberOfLines={1}>
          {l}
        </Txt>
      ))}
      <Txt size={10} color={C.ink3} numberOfLines={1}>
        Build {BUILD}
      </Txt>
    </View>
  );
}

const s = StyleSheet.create({
  strip: { backgroundColor: "#ffffff", borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 10, paddingVertical: 6, gap: 1 },
});
