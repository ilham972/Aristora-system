// The speed test's demo of the reward moment (session 1; long-press the owl on Home): a demo Level played by the same
// reward as every real Level (RewardMoment.tsx). Nothing is saved; it starts from his real XP and flame.

import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { current } from "../lib/accounts";
import { keep } from "../lib/store";
import type { FamilyMe } from "../lib/today";
import { Press } from "../ui/kit";
import { demoPlan } from "./plan";
import { RewardMoment } from "./RewardMoment";

export function Reveal() {
  const router = useRouter();
  const params = useLocalSearchParams<{ perfect?: string }>();
  const kid = current();
  const me = kid ? keep<FamilyMe>(kid.id, "me") : null;
  const [perfect, setPerfect] = useState(params.perfect === "1");
  const [round, setRound] = useState(0);
  const plan = useMemo(
    () => demoPlan(perfect, { xp: me?.xp ?? 0, days: me?.streak.days ?? 0, today: me?.streak.today ?? false }),
    [perfect, round], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <RewardMoment
      plan={plan}
      round={round}
      onClose={() => router.back()}
      buttons={
        <>
          <Press
            label="Again"
            tone="white"
            style={{ flex: 1 }}
            testID="reveal-again"
            onPress={() => {
              setPerfect(false);
              setRound((r) => r + 1);
            }}
          />
          <Press
            label="Perfect run"
            tone="gold"
            style={{ flex: 1 }}
            testID="reveal-perfect"
            onPress={() => {
              setPerfect(true);
              setRound((r) => r + 1);
            }}
          />
        </>
      }
    />
  );
}
