// Home (native): his real data, drawn at once from what the phone kept, then fresh (useHome). The violet header holds
// him (name, flame, XP), today's class and the living owl (tap: it laughs; long-press: the speed test's tools); below,
// what the family app's Home shows (src/family/home.tsx, board.tsx): a gift card he won or bought, today's goal with
// Continue, the cheers of the week, his week, his last classes. Its words are the family app's own.

import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { removeAccount, type Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { sound } from "../lib/sound";
import { history, onSpeed, reveal, secs, speed } from "../lib/speed";
import { prefs } from "../lib/store";
import { DAY_EN, firstName, flameAtRisk, levelsDone, nextPlay, stageNow, todayLine } from "../lib/today";
import { DebugStrip } from "../ui/DebugStrip";
import { Flame, Gem, Pill, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { BAR_SPACE } from "../ui/TabBar";
import { C } from "../ui/theme";
import { demoBar, versionLine } from "../ui/UpdateBar";
import type { HomeData } from "./useHome";

const TOOLS = "speed.tools";

type Props = HomeData & { kid: Account; onLearn: () => void; bar: boolean };

export function Home({ kid, me, cls, busy, problem, load, onLearn, bar }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [owl, setOwl] = useState<"idle" | "cheer">("idle");
  const [tools, setTools] = useState(() => prefs.getString(TOOLS) === "on");
  const owlTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, redraw] = useState(0);
  useEffect(() => onSpeed(() => redraw((n) => n + 1)), []);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const name = me?.name ?? kid.name;
  const today = todayLine(cls, now);
  const stage = stageNow(me);
  const next = nextPlay(me);
  const streak = me?.streak ?? { days: 0, today: false };
  const atRisk = flameAtRisk(me?.streak, now);
  const sp = speed();
  const rv = reveal();
  const opens = history();

  const tapOwl = () => {
    setOwl("cheer");
    sound("giggle");
    feel.right(3);
    if (owlTimer.current) clearTimeout(owlTimer.current);
    owlTimer.current = setTimeout(() => setOwl("idle"), 1800);
  };
  // The speed test's tools stay one long press away (session 1's card and strip).
  const toggleTools = () => {
    const on = !tools;
    prefs.set(TOOLS, on ? "on" : "off");
    setTools(on);
    sound(on ? "unlock" : "pop");
    feel.win();
  };

  return (
    <View style={s.page} testID="home">
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + (bar ? BAR_SPACE : 0) + 16 }}
        refreshControl={<RefreshControl refreshing={busy && !!me} onRefresh={() => void load()} colors={[C.brand]} progressViewOffset={insets.top} />}
      >
        <View style={[s.hero, { paddingTop: insets.top + 10 }]}>
          <View style={s.heroTop}>
            <View style={s.avatar}>
              <Txt w="heavy" size={18} color={C.brand}>
                {firstName(name).slice(0, 1).toUpperCase()}
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt w="bold" size={13} color={C.brandMid} numberOfLines={1}>
                {greeting(now)}
              </Txt>
              <Txt w="heavy" size={20} color="#ffffff" numberOfLines={1} testID="home-name">
                {firstName(name)}
              </Txt>
            </View>
            <Pill onViolet>
              <Flame size={18} lit={streak.days > 0} />
              <Txt w="heavy" size={16} color="#ffffff" testID="home-flame">
                {streak.days}
              </Txt>
            </Pill>
            <Pill onViolet>
              <Gem size={18} />
              <Txt w="heavy" size={16} color="#ffffff" testID="home-xp">
                {me?.xp ?? 0}
              </Txt>
            </Pill>
          </View>
          <View style={s.heroBody}>
            <View style={{ flex: 1, gap: 2 }}>
              {today ? (
                <>
                  <View style={s.todayRow}>
                    {today.live && <LiveDot />}
                    <Txt w="heavy" size={18} color="#ffffff" testID="home-today">
                      {today.line}
                    </Txt>
                  </View>
                  {today.note && (
                    <Txt w="semi" size={14} color={C.brandMid}>
                      {today.note}
                    </Txt>
                  )}
                </>
              ) : (
                <Txt w="heavy" size={18} color="#ffffff">
                  ARISTORA
                </Txt>
              )}
              {stage && (
                <Txt w="bold" size={15} color="#ffffff" style={{ marginTop: 6 }} numberOfLines={2}>
                  Stage {stage.no} · {stage.ta}
                </Txt>
              )}
            </View>
            <Owl size={118} tone="white" mood={owl} onPress={tapOwl} onLongPress={toggleTools} testID="home-owl" />
          </View>
        </View>

        <View style={s.body}>
          {problem && (
            <View style={s.problem}>
              <Txt w="semi" size={14} color={C.wrongInk}>
                {problem}
              </Txt>
            </View>
          )}
          {!me && !problem && (
            <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center", marginVertical: 18 }}>
              Loading your ARISTORA…
            </Txt>
          )}

          {(me?.gifts ?? []).map((g, i) => (
            <Animated.View key={g.id} entering={FadeInDown.delay(40 * i).duration(380)} style={[s.card, s.gift]}>
              <Txt w="heavy" size={13} color={C.goldInk}>
                {g.kind === "shop" ? "நீ வாங்கியது" : g.kind === "own" ? "உனக்கு ஒரு பரிசு!" : "நீ வென்றாய்!"}
              </Txt>
              <Txt w="heavy" size={20} color={C.ink}>
                🎁 {g.what}
              </Txt>
              <Txt w="semi" size={14} color={C.ink2}>
                {me?.online ? "ARISTORA இதை உனக்கு WhatsApp இல் அனுப்பும்." : "இதை உன் ஆசிரியரிடம் காட்டு: உனக்குத் தருவார்."}
              </Txt>
            </Animated.View>
          ))}

          {me && (
            <Animated.View entering={FadeInDown.duration(380)} style={s.card}>
              <Txt w="heavy" size={12} color={C.ink3} style={s.kicker}>
                TODAY'S GOAL
              </Txt>
              {next ? (
                <>
                  <Txt w="heavy" size={19} color={C.ink} numberOfLines={2}>
                    {next.world.ta}
                  </Txt>
                  <Dashes done={levelsDone(next.world)} of={next.world.levels.length} />
                  <Txt w="semi" size={14} color={C.ink2}>
                    Stage {next.world.no} · Level {next.d} is next · {levelsDone(next.world)}/{next.world.levels.length} done
                  </Txt>
                </>
              ) : (
                <Txt w="semi" size={15} color={C.ink2}>
                  {stage ? `Stage ${stage.no}: your teacher gives the next Level in class.` : "Your teacher puts you on a Stage in class."}
                </Txt>
              )}
              <View style={[s.flameLine, { backgroundColor: streak.today ? C.flameSoft : atRisk ? C.wrongSoft : C.bg }]}>
                <Flame size={20} lit={streak.days > 0} />
                <Txt w="bold" size={14} color={streak.today ? C.flameInk : atRisk ? C.wrongInk : C.ink2} style={{ flex: 1 }}>
                  {streak.today
                    ? `Your flame is lit today · ${streak.days} day${streak.days === 1 ? "" : "s"} in a row`
                    : streak.days > 0
                      ? atRisk
                        ? "Your flame goes out tonight! Do one Level today"
                        : "Keep your flame: do one Level today"
                      : "Do one Level today to light your flame"}
                </Txt>
              </View>
              <Press label={next ? "CONTINUE" : "Open the map"} tone={next ? "gold" : "white"} big onPress={onLearn} testID="home-continue" style={{ marginTop: 8 }} />
            </Animated.View>
          )}

          {me && me.cheers.n > 0 && (
            <Animated.View entering={FadeInDown.delay(60).duration(380)} style={[s.card, s.row]}>
              <Txt size={28}>👏</Txt>
              <Txt w="semi" size={14} color={C.ink2} style={{ flex: 1 }}>
                <Txt w="heavy" size={14} color={C.ink}>
                  {cheerWords(me.cheers.from, me.cheers.n)}
                </Txt>{" "}
                cheered you this week
              </Txt>
            </Animated.View>
          )}

          {me && (
            <Animated.View entering={FadeInDown.delay(100).duration(380)} style={s.card}>
              <Txt w="heavy" size={12} color={C.ink3} style={s.kicker}>
                THIS WEEK
              </Txt>
              <Week days={me.week} xp={me.dayXp} today={(new Date(now + 330 * 60_000).getUTCDay() + 6) % 7} usual={cls?.usual ?? []} />
              <Txt w="semi" size={13} color={C.ink2}>
                {me.levelsWeek} Level{me.levelsWeek === 1 ? "" : "s"} this week · {me.xp} XP · best run {me.best} days
              </Txt>
            </Animated.View>
          )}

          {!!cls?.recent.length && (
            <Animated.View entering={FadeInDown.delay(140).duration(380)} style={s.card}>
              <Txt w="heavy" size={12} color={C.ink3} style={s.kicker}>
                LAST CLASSES
              </Txt>
              {cls.recent.slice(0, 5).map((c) => (
                <View key={c.day} style={s.recent}>
                  <View style={s.recentDay}>
                    <Txt w="heavy" size={14} color={C.brand}>
                      {dayWords(c.day)}
                    </Txt>
                  </View>
                  <Txt w="semi" size={14} color={C.ink2} style={{ flex: 1 }} numberOfLines={2}>
                    {c.levels ? `${c.levels} Level${c.levels > 1 ? "s" : ""}` : "No Levels"}
                    {c.teachers.length ? ` · ${c.teachers.join(", ")}` : ""}
                  </Txt>
                </View>
              ))}
            </Animated.View>
          )}

          {tools && (
            <>
              <Animated.View entering={FadeInDown.duration(380)} style={[s.card, s.testCard]}>
                <Txt w="heavy" size={12} color={C.brand} style={s.kicker}>
                  SPEED TEST
                </Txt>
                <Txt w="heavy" size={18} color={C.ink}>
                  Feel the reward moment
                </Txt>
                <Txt w="semi" size={14} color={C.ink2}>
                  A demo Level: the answers one by one, the bell, the combo, confetti, XP flying in. Nothing is saved.
                </Txt>
                <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
                  <Press label="START" tone="gold" big style={{ flex: 1 }} onPress={() => router.push("/reveal")} testID="home-reveal" />
                  <Press
                    label="Perfect"
                    tone="violet"
                    big
                    style={{ flex: 1 }}
                    onPress={() => router.push({ pathname: "/reveal", params: { perfect: "1" } })}
                    testID="home-perfect"
                  />
                </View>
              </Animated.View>
              <DebugStrip
                testID="home-strip"
                lines={[
                  `Open → Home: ${secs(sp.kept)} kept · ${secs(sp.fresh)} fresh${sp.bundle !== null ? ` · app start ${secs(sp.bundle)}` : ""}`,
                  sp.signIn !== null
                    ? `Sign in → Home: ${secs(sp.signIn)}`
                    : `Last opens (fresh): ${opens.length ? opens.map((x) => secs(x)).join(" · ") : "close the app and open it again"}`,
                  rv ? `Reward moment: ${rv.ui.dropped} frames dropped · ${rv.ui.fps} fps of ${rv.ui.hz} Hz` : "Reward moment: not played yet",
                ]}
              />
            </>
          )}

          <Pressable
            onPress={() => {
              void removeAccount(kid.id).then(() => router.replace("/signin"));
            }}
            style={s.signOut}
            accessibilityRole="button"
            testID="home-signout"
          >
            <Txt w="bold" size={14} color={C.wrongInk}>
              Sign out of this phone
            </Txt>
          </Pressable>
          {/* Which version runs, and how it came: the founder's proof that a live update arrived (docs/android.md). */}
          <Txt w="semi" size={11.5} color={C.ink3} style={s.version} testID="home-version" onLongPress={demoBar}>
            {versionLine()}
          </Txt>
        </View>
      </ScrollView>
    </View>
  );
}

function greeting(now: number): string {
  const h = new Date(now + 330 * 60_000).getUTCHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** "Nila, Raj and 2 others" (the family app's cheerWords). */
function cheerWords(from: string[], n: number): string {
  const more = n - from.length;
  if (more <= 0) return from.length > 1 ? `${from.slice(0, -1).join(", ")} and ${from[from.length - 1]}` : (from[0] ?? "");
  return `${from.join(", ")} and ${more} ${more === 1 ? "other" : "others"}`;
}

/** "2026-12-01" → "Tue 1 Dec". */
function dayWords(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  return `${DAY_EN[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${mon}`;
}

/** The road's dashes: one per Level, violet when done. */
function Dashes({ done, of }: { done: number; of: number }) {
  return (
    <View style={s.dashes}>
      {Array.from({ length: Math.min(of, 24) }, (_, i) => (
        <View key={i} style={[s.dash, { backgroundColor: i < done ? C.brand : C.line2 }]} />
      ))}
    </View>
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
          <View style={[s.dayDot, days[i] && { backgroundColor: C.flameSoft, borderColor: C.flame }, i === today && s.dayToday]}>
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
function LiveDot() {
  const p = useSharedValue(1);
  useEffect(() => {
    const loop = () => p.set(withSequence(withTiming(1.6, { duration: 700 }), withSpring(1)));
    loop();
    const t = setInterval(loop, 1500);
    return () => clearInterval(t);
  }, [p]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: p.get() }], opacity: 2 - p.get() }));
  return (
    <View style={{ width: 14, height: 14, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[s.liveRing, ring]} />
      <View style={s.liveDot} />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  hero: { backgroundColor: C.brand, paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  heroBody: { flexDirection: "row", alignItems: "center", marginTop: 12, gap: 10 },
  todayRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  body: { paddingHorizontal: 14, paddingTop: 14, gap: 12 },
  card: { backgroundColor: C.card, borderRadius: 22, padding: 16, gap: 6, borderWidth: 1, borderColor: C.line },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  gift: { backgroundColor: C.goldSoft, borderColor: C.gold, borderWidth: 2 },
  testCard: { borderColor: C.brandMid, borderWidth: 2 },
  kicker: { letterSpacing: 1.4 },
  problem: { backgroundColor: C.wrongSoft, borderRadius: 14, padding: 12 },
  flameLine: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 8, marginTop: 6 },
  dashes: { flexDirection: "row", gap: 4, marginVertical: 4 },
  dash: { flex: 1, height: 6, borderRadius: 3, maxWidth: 34 },
  week: { flexDirection: "row", justifyContent: "space-between", marginVertical: 4 },
  day: { alignItems: "center", gap: 4, flex: 1, justifyContent: "flex-end", height: 82 },
  dayBar: { width: 8, borderRadius: 4 },
  dayDot: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff" },
  dayToday: { borderColor: C.brand },
  recent: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.line },
  recentDay: { minWidth: 92 },
  liveRing: { position: "absolute", width: 14, height: 14, borderRadius: 7, backgroundColor: "rgba(255,255,255,0.5)" },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#ffffff" },
  signOut: { alignSelf: "center", paddingVertical: 10, paddingHorizontal: 16 },
  version: { textAlign: "center", marginTop: -6 },
});
