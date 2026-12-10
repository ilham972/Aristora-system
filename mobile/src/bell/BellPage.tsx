// The bell, native (8 Dec 2026; it was the family app's page over the app, with its purple card on top: his "please
// remove that purple color card above in all pages ... every single component ... native"). Everything for him, newest
// first, by day (For you, chat/ForYou.tsx: the parked hub's list, the web bell's own words): his teachers' answers,
// retakes and messages on his photos (a tap opens that Level's book) and Us's lines for him (a comment, a reply, @ his
// name, reactions, a teacher's ✓, her correction, a new question, a shout-out: a tap opens that line, native, on Us).
// Opening it reads Us's lines (us:seen): the red number goes; a Level's lines are read when its book opens, as before.
// Phone alerts don't reach the Android app yet (the foundation APK: expo-notifications), so no alerts card here.

import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import type { FamilyMe } from "../../../convex/family";
import { tokenOf, type Account } from "../lib/accounts";
import { mutation } from "../lib/net";
import { C } from "../ui/theme";
import { bellCount } from "../ui/TopRow";
import { ForYou } from "../chat/ForYou";
import { Head, Sign } from "../chat/parts";

type Props = {
  kid: Account;
  me: FamilyMe | null;
  onBack: () => void;
  /** A teacher's answer: that Level's book. */
  onBook: (unitId: string, n: number) => void;
  /** Us's line: opened on Us. */
  onLine: (id: string) => void;
  /** Us's lines were read: the red number is read again. */
  onRead: () => void;
};

export function BellPage({ kid, me, onBack, onBook, onLine, onRead }: Props) {
  // The count he saw when he opened it (the server's read comes back with 0).
  const fresh = useRef(bellCount(me)).current;
  useEffect(() => {
    if (!me?.inboxNew) return;
    void tokenOf(kid.id).then((t) => {
      if (t) mutation<null>("us:seen", { token: t }).then(onRead, () => {});
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const level = (unitId: string, n: number) => {
    const w = me?.worlds.find((x) => x.unitId === unitId);
    if (!w) return null;
    const l = w.levels.find((x) => x.n === n);
    return { no: w.no, name: String(l?.nm ?? l?.d ?? n) };
  };
  return (
    <View style={s.page} testID="bell-page">
      <Head title="அறிவிப்புகள்" sub={fresh ? `${fresh} புதியவை` : "எல்லாம் பார்த்தாய் ✓"} onBack={onBack} face={<Sign glyph="🔔" />} />
      <ForYou me={me} level={level} onBook={onBook} onLine={onLine} />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
});
