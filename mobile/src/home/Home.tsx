// Home (session 1): his real data, drawn at once from what the phone kept, then fresh from the server (the same calls
// as the family app's Home: family:me, family:classes). The violet header holds him (name, flame, XP), today's class
// and the living owl (tap it); below it today's goal, his week, and the speed test's card. The strip at the bottom says
// how fast it all appeared.

import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { current, noteAccount, removeAccount, tokenOf, type Account } from "../lib/accounts";
import { feel } from "../lib/feel";
import { isSignedOut, mutation, NetError, problemWords, query } from "../lib/net";
import { sound } from "../lib/sound";
import { history, markHome, onSpeed, reveal, secs, speed } from "../lib/speed";
import { keep } from "../lib/store";
import { DAY_EN, firstName, flameAtRisk, levelsDone, nextPlay, stageNow, todayLine, type FamilyClasses, type FamilyMe } from "../lib/today";
import { DebugStrip } from "../ui/DebugStrip";
import { Flame, Gem, Pill, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";

/** The family app says hello once a day (keeps this phone signed in: a phone unused for 120 days signs out). */
const HELLO_MS = 20 * 60 * 60_000;

function useHome(kid: Account | null) {
  const router = useRouter();
  const [me, setMe] = useState<FamilyMe | null>(() => (kid ? keep<FamilyMe>(kid.id, "me") : null));
  const [cls, setCls] = useState<FamilyClasses | null>(() => (kid ? keep<FamilyClasses>(kid.id, "classes") : null));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (!kid || loading.current) return;
    loading.current = true;
    setBusy(true);
    try {
      const token = await tokenOf(kid.id);
      if (!token) throw new NetError("You are signed out of ARISTORA on this phone.");
      const [m, c] = await Promise.all([query<FamilyMe>("family:me", { token }), query<FamilyClasses>("family:classes", { token })]);
      keep(kid.id, "me", m);
      keep(kid.id, "classes", c);
      setMe(m);
      setCls(c);
      setProblem(null);
      noteAccount(kid.id, { name: m.name, grade: m.grade, index: m.index });
      // Two frames: the one that draws it, then we know it was drawn.
      requestAnimationFrame(() => requestAnimationFrame(() => markHome("fresh")));
      const last = keep<number>(kid.id, "hello") ?? 0;
      if (Date.now() - last > HELLO_MS) void mutation("family:hello", { token }).then(() => keep(kid.id, "hello", Date.now())).catch(() => {});
    } catch (e) {
      if (isSignedOut(e) || (e instanceof NetError && /signed out/.test(e.message))) {
        await removeAccount(kid.id);
        router.replace({ pathname: "/signin", params: { why: "This phone was signed out. Sign in again." } });
        return;
      }
      setProblem(problemWords(e));
    } finally {
      loading.current = false;
      setBusy(false);
    }
  }, [kid, router]);

  useEffect(() => {
    if (me) requestAnimationFrame(() => requestAnimationFrame(() => markHome("kept")));
    void load();
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") void load();
    });
    return () => sub.remove();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { me, cls, busy, problem, load };
}

export function Home() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const kid = current();
  const { me, cls, busy, problem, load } = useHome(kid);
  const [now, setNow] = useState(() => Date.now());
  const [owl, setOwl] = useState<"idle" | "cheer">("idle");
  const owlTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, redraw] = useState(0);
  useEffect(() => onSpeed(() => redraw((n) => n + 1)), []);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  if (!kid) return null;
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

  return (
    <View style={s.page} testID="home">
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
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
                  ARISTORA class
                </Txt>
              )}
              {stage && (
                <Txt w="bold" size={15} color="#ffffff" style={{ marginTop: 6 }} numberOfLines={2}>
                  Stage {stage.no} · {stage.ta}
                </Txt>
              )}
            </View>
            <Owl size={118} tone="white" mood={owl} onPress={tapOwl} testID="home-owl" />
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
            </Animated.View>
          )}

          {me && (
            <Animated.View entering={FadeInDown.delay(80).duration(380)} style={s.card}>
              <Txt w="heavy" size={12} color={C.ink3} style={s.kicker}>
                THIS WEEK
              </Txt>
              <Week days={me.week} xp={me.dayXp} today={(new Date(now + 330 * 60_000).getUTCDay() + 6) % 7} />
              <Txt w="semi" size={13} color={C.ink2}>
                {me.levelsWeek} Level{me.levelsWeek === 1 ? "" : "s"} this week · {me.xp} XP · best run {me.best} days
              </Txt>
            </Animated.View>
          )}

          <Animated.View entering={FadeInDown.delay(160).duration(380)} style={[s.card, s.testCard]}>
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
              <Press label="Perfect" tone="violet" big style={{ flex: 1 }} onPress={() => router.push({ pathname: "/reveal", params: { perfect: "1" } })} testID="home-perfect" />
            </View>
          </Animated.View>

          <DebugStrip
            testID="home-strip"
            lines={[
              `Open → Home: ${secs(sp.kept)} kept · ${secs(sp.fresh)} fresh${sp.bundle !== null ? ` · app start ${secs(sp.bundle)}` : ""}`,
              sp.signIn !== null ? `Sign in → Home: ${secs(sp.signIn)}` : `Last opens (fresh): ${opens.length ? opens.map((x) => secs(x)).join(" · ") : "close the app and open it again"}`,
              rv ? `Reward moment: ${rv.ui.dropped} frames dropped · ${rv.ui.fps} fps of ${rv.ui.hz} Hz` : "Reward moment: not played yet",
            ]}
          />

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
        </View>
      </ScrollView>
    </View>
  );
}

function greeting(now: number): string {
  const h = new Date(now + 330 * 60_000).getUTCHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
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

/** The week: a flame on every day he learned, today's ring, a small XP bar. */
function Week({ days, xp, today }: { days: boolean[]; xp: number[]; today: number }) {
  const most = Math.max(1, ...xp);
  return (
    <View style={s.week}>
      {DAY_EN.map((d, i) => (
        <View key={d} style={s.day}>
          <View style={[s.dayBar, { height: 4 + 30 * Math.min(1, (xp[i] ?? 0) / most), backgroundColor: days[i] ? C.gem : C.line }]} />
          <View style={[s.dayDot, days[i] && { backgroundColor: C.flameSoft, borderColor: C.flame }, i === today && s.dayToday]}>
            {days[i] ? <Flame size={16} /> : <Txt w="bold" size={11} color={C.ink3}>{d.slice(0, 1)}</Txt>}
          </View>
          <Txt w="semi" size={10.5} color={i === today ? C.brand : C.ink3}>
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
  liveRing: { position: "absolute", width: 14, height: 14, borderRadius: 7, backgroundColor: "rgba(255,255,255,0.5)" },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#ffffff" },
  signOut: { alignSelf: "center", paddingVertical: 10, paddingHorizontal: 16 },
});
