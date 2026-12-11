// What Home showed, now that Learn is Home (5 Dec 2026, his ask: "if you find anything more important in the home page,
// we can put that information in the profile page"; the profile is still the family app's Me, so these two are sheets,
// one tap from Learn and Us):
// - the flame's sheet (the flame in the top row): days in a row, today lit or at risk, the week with its XP, his best
//   run, the cheers of the week, and Me;
// - the class sheet (the class line on Learn): today's class, his usual days, his last classes, and the speed test's
//   tools (a long press of its owl: the founder's own).

import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { DAY_EN, flameAtRisk, todayLine, type FamilyClasses, type FamilyMe } from "../lib/today";
import { Sheet } from "../chat/parts";
import { useLoop } from "../ui/awake";
import { Flame, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";

/** "Nila, Raj and 2 others" (the family app's cheerWords). */
export function cheerWords(from: string[], n: number): string {
  const more = n - from.length;
  if (more <= 0) return from.length > 1 ? `${from.slice(0, -1).join(", ")} and ${from[from.length - 1]}` : (from[0] ?? "");
  return `${from.join(", ")} and ${more} ${more === 1 ? "other" : "others"}`;
}

/** "2026-12-01" → "Tue 1 Dec". */
export function dayWords(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  return `${DAY_EN[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${mon}`;
}

const todayIndex = (now: number) => (new Date(now + 330 * 60_000).getUTCDay() + 6) % 7;

export function FlameSheet({ me, cls, onClose, onMe }: { me: FamilyMe; cls: FamilyClasses | null; onClose: () => void; onMe: () => void }) {
  const now = Date.now();
  const st = me.streak;
  const risk = flameAtRisk(st, now);
  return (
    <Sheet title={`${st.days} நாள் தொடர்`} sub={`Best run: ${me.best} days`} onClose={onClose}>
      <View testID="flame-sheet">
        <View style={[s.flameLine, { backgroundColor: st.today ? C.flameSoft : risk ? C.wrongSoft : C.bg }]}>
          <Flame size={26} lit={st.days > 0} />
          <Txt w="bold" size={14.5} color={st.today ? C.flameInk : risk ? C.wrongInk : C.ink2} style={{ flex: 1, lineHeight: 20 }}>
            {st.today
              ? `Your flame is lit today · ${st.days} day${st.days === 1 ? "" : "s"} in a row`
              : st.days > 0
                ? risk
                  ? "Your flame goes out tonight! Do one Level today"
                  : "Keep your flame: do one Level today"
                : "Do one Level today to light your flame"}
          </Txt>
        </View>
        <Txt w="heavy" size={12} color={C.ink3} style={s.kicker}>
          THIS WEEK
        </Txt>
        <Week days={me.week} xp={me.dayXp} today={todayIndex(now)} usual={cls?.usual ?? []} />
        <Txt w="semi" size={13.5} color={C.ink2} style={{ textAlign: "center" }}>
          {me.levelsWeek} Level{me.levelsWeek === 1 ? "" : "s"} this week · {me.xp} XP
        </Txt>
        {me.cheers.n > 0 && (
          <View style={s.cheer}>
            <Txt size={26}>👏</Txt>
            <Txt w="semi" size={14} color={C.ink2} style={{ flex: 1 }}>
              <Txt w="heavy" size={14}>
                {cheerWords(me.cheers.from, me.cheers.n)}
              </Txt>{" "}
              cheered you this week
            </Txt>
          </View>
        )}
        <Press
          label="Me · trophies · report"
          tone="white"
          onPress={() => {
            onClose();
            onMe();
          }}
          style={{ marginTop: 14 }}
          testID="flame-me"
        />
      </View>
    </Sheet>
  );
}

export function ClassSheet({ cls, onClose, tools, onTools, children }: { cls: FamilyClasses | null; onClose: () => void; tools: boolean; onTools: () => void; children?: React.ReactNode }) {
  const now = Date.now();
  const today = todayLine(cls, now);
  const usual = cls?.usual ?? [];
  return (
    <Sheet title={today?.line ?? "ARISTORA"} sub={today?.note ?? undefined} onClose={onClose}>
      <View testID="class-sheet">
        <View style={s.days}>
          {DAY_EN.map((d, i) => {
            const h = cls?.hours?.[i] ?? null;
            const mine = usual.includes(i);
            return (
              <View key={d} style={[s.dayBox, mine && s.dayMine, i === todayIndex(now) && s.dayToday]}>
                <Txt w={mine ? "heavy" : "semi"} size={12} color={mine ? C.ink : C.ink3}>
                  {d}
                </Txt>
                <View style={[s.dayDot, { backgroundColor: h ? (mine ? C.brand : C.line2) : "transparent" }]} />
              </View>
            );
          })}
        </View>
        {!!cls?.recent.length && (
          <>
            <Txt w="heavy" size={12} color={C.ink3} style={s.kicker}>
              LAST CLASSES
            </Txt>
            {cls.recent.slice(0, 5).map((c) => (
              <View key={c.day} style={s.recent}>
                <Txt w="heavy" size={14} color={C.brand} style={{ minWidth: 92 }}>
                  {dayWords(c.day)}
                </Txt>
                <Txt w="semi" size={14} color={C.ink2} style={{ flex: 1 }} numberOfLines={2}>
                  {c.levels ? `${c.levels} Level${c.levels > 1 ? "s" : ""}` : "No Levels"}
                  {c.teachers.length ? ` · ${c.teachers.join(", ")}` : ""}
                </Txt>
              </View>
            ))}
          </>
        )}
        <View style={s.owlRow}>
          <Owl size={64} mood="idle" onLongPress={onTools} testID="class-owl" />
          <Txt w="semi" size={13} color={C.ink3} style={{ flex: 1 }}>
            {tools ? "Speed tools are on (a long press of the owl turns them off)." : "ARISTORA · ஒவ்வொரு நாளும் ஒரு Level."}
          </Txt>
        </View>
        {children}
      </View>
    </Sheet>
  );
}

/** The week: a flame on every day he learned, today's ring, a small XP bar, his usual days in bold. */
function Week({ days, xp, today, usual }: { days: boolean[]; xp: number[]; today: number; usual: number[] }) {
  const most = Math.max(1, ...xp);
  return (
    <View style={s.week}>
      {DAY_EN.map((d, i) => (
        <View key={d} style={s.day}>
          <View style={[s.dayBar, { height: 4 + 30 * Math.min(1, (xp[i] ?? 0) / most), backgroundColor: days[i] ? C.gem : C.line }]} />
          <View style={[s.wDot, days[i] && { backgroundColor: C.flameSoft, borderColor: C.flame }, i === today && s.wToday]}>
            {days[i] ? (
              <Flame size={16} />
            ) : (
              <Txt w="bold" size={11} color={C.ink3}>
                {d.slice(0, 1)}
              </Txt>
            )}
          </View>
          <Txt w={usual.includes(i) ? "heavy" : "semi"} size={10.5} color={i === today ? C.brand : usual.includes(i) ? C.ink2 : C.ink3}>
            {d}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** In class now: a pulsing dot. */
export function LiveDot({ color = C.wrong }: { color?: string }) {
  const p = useSharedValue(1);
  // A ring every 1.5 s, only while its page is on the screen (ui/awake.ts): out to 1.7, back with a little bounce.
  useLoop(
    p,
    () => {
      "worklet";
      return withRepeat(withSequence(withTiming(1.7, { duration: 700 }), withTiming(1, { duration: 800, easing: Easing.out(Easing.back(2.2)) })), -1);
    },
    true,
    1,
  );
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: p.get() }], opacity: 2 - p.get() }));
  return (
    <View style={{ width: 14, height: 14, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[{ position: "absolute", width: 14, height: 14, borderRadius: 7, backgroundColor: color, opacity: 0.4 }, ring]} />
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} />
    </View>
  );
}

/** A tiny state for the class sheet's tools (the speed test), kept by the caller. */
export function useToggle(initial: boolean): [boolean, () => void] {
  const [on, setOn] = useState(initial);
  return [
    on,
    () => {
      const next = !on;
      setOn(next);
      sound(next ? "unlock" : "pop");
      feel.win();
    },
  ];
}

const s = StyleSheet.create({
  kicker: { letterSpacing: 1.4, marginTop: 14, marginBottom: 2 },
  flameLine: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 },
  week: { flexDirection: "row", justifyContent: "space-between", marginVertical: 4 },
  day: { alignItems: "center", gap: 4, flex: 1, justifyContent: "flex-end", height: 82 },
  dayBar: { width: 8, borderRadius: 4 },
  wDot: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff" },
  wToday: { borderColor: C.brand },
  cheer: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, padding: 12, borderRadius: 16, backgroundColor: C.bg },
  days: { flexDirection: "row", justifyContent: "space-between", gap: 4 },
  dayBox: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 8, borderRadius: 12, backgroundColor: C.bg },
  dayMine: { backgroundColor: C.brandSoft },
  dayToday: { borderWidth: 2, borderColor: C.ink },
  dayDot: { width: 8, height: 8, borderRadius: 4 },
  recent: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line },
  owlRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
});

