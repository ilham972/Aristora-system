// A classmate's profile, native (8 Dec 2026; it was the family app's profile over the app, with its purple card on top:
// his "please remove that purple color card above in all pages ... every single component and UI and UX native"). Tap
// anyone on Us or in the race: everything the web profile shows (his 7 Nov "Everything"), on white, top to bottom: his
// face (online, studying), name, class badge, 🎂, grade, last seen, his place all time (or the GOAT), the weeks he won;
// his flame and his week; Total XP, best streak, Levels; 👏 one cheer a day (family:cheer); 💬 a private chat where his
// rule allows (chat:dm, the room opens on Us); his places in the race; trophies; his 12 weeks; study time (minutes in
// Levels: week, month); his class; his questions and Stages (marks only while the owner's switch is on). Never his
// account, his day hour by hour, WhatsApp or a certificate (the server sends none of them). His own face opens Me.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import type { FamilyMate } from "../../../convex/family";
import type { Usage } from "../../../convex/online";
import type { StageLine } from "../../../convex/lib/profile";
import { tokenOf, type Account } from "../lib/accounts";
import { useOnlineNow } from "../lib/beat";
import { feel } from "../lib/feel";
import { mutation, problemWords, query } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import { GoatMedal, Hall } from "../leaderboard/parts";
import { keptOk, type Board } from "../leaderboard/rules";
import { Icon } from "../ui/Icon";
import { Flame, Gem, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import { Face, Head, tick } from "../chat/parts";
import { picSource, usePics } from "../chat/pics";
import {
  barsOf,
  DAY_S,
  dayWords,
  firstOf,
  heatDayWords,
  heatOf,
  isoWords,
  monthName,
  placesOf,
  ringOf,
  seenNow,
  seenText,
  span,
  spanWords,
  stageDates,
  sumQ,
  todayWd,
  TROPHY,
  TROPHY_ORDER,
  winsWords,
  type Cell,
} from "./rules";

/** The family app's online green (usage.tsx OnDot: the one green, his ask "green dot"). */
const ONLINE = "#22c55e";
/** The map's shades: one Level a day (the goal) is already a clear violet; more, deeper. Before his first day: a dot. */
const SHADE = [C.line, "#b4a9ff", "#8f81f8", C.brand, C.brand3];

type Props = {
  kid: Account;
  id: string;
  /** The race the app just read (Race's tap); else the race kept on this phone. */
  board?: Board | null;
  onBack: () => void;
  /** 💬 His private chat: its room opens on Us. */
  onRoom: (roomId: string) => void;
};

export function MatePage({ kid, id, board, onBack, onRoom }: Props) {
  const [token, setToken] = useState<string | null>(null);
  const [m, setM] = useState<FamilyMate | null>(() => keep<FamilyMate>(kid.id, `mate.${id}`));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<"cheer" | "dm" | null>(null);
  const live = useOnlineNow(true);
  useEffect(() => {
    let on = true;
    void tokenOf(kid.id).then((t) => {
      if (!on || !t) return;
      setToken(t);
      // Faces come through the same call as Us's and the race's (his own, and the ones the teachers said OK to).
      picSource((keys) => query<Record<string, string>>("family:photos", { token: t, keys }));
    });
    return () => {
      on = false;
    };
  }, [kid.id]);
  const load = useCallback(() => {
    if (!token) return;
    query<FamilyMate>("family:mate", { token, id }).then(
      (x) => {
        keep(kid.id, `mate.${id}`, x);
        setM(x);
        setErr(null);
      },
      (e) => setErr(problemWords(e)),
    );
  }, [token, id, kid.id]);
  useEffect(load, [load]);
  usePics([m?.pic]);

  // 👏 One cheer a day: the button pops, the count goes up (the server's answer).
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const cheer = async () => {
    if (!m || m.cheers.mine || busy || !token) return;
    setBusy("cheer");
    feel.tap();
    try {
      const r = await mutation<{ n: number; mine: boolean }>("family:cheer", { token, id });
      const next = { ...m, cheers: r };
      keep(kid.id, `mate.${id}`, next);
      setM(next);
      sound("level");
      feel.win();
      pop.set(withSequence(withTiming(1.08, { duration: 120 }), withSpring(1, { damping: 9, stiffness: 260 })));
    } catch (e) {
      toast(problemWords(e));
    } finally {
      setBusy(null);
    }
  };
  const message = async () => {
    if (busy || !token) return;
    setBusy("dm");
    tick();
    try {
      const r = await mutation<{ id: string }>("chat:dm", { token, to: `s:${id}` });
      onRoom(r.id);
    } catch (e) {
      toast(problemWords(e));
    } finally {
      setBusy(null);
    }
  };

  const rows = (board ?? (() => {
    const k = keep<unknown>(kid.id, "board");
    return keptOk(k) ? k : null;
  })())?.rows;
  const grade = m?.grade ?? null;
  const at = placesOf(rows, id, grade);
  const seen = seenNow(m?.seen, live, id);
  const first = m ? firstOf(m.name) : "";
  const today = todayWd(Date.now());

  return (
    <View style={s.page} testID="mate-page">
      <Head title={m?.name ?? ""} sub={m ? (grade ? `Grade ${grade}` : "ARISTORA") : undefined} onBack={onBack} />
      {!m ? (
        <View style={s.wait}>
          {err ? (
            <Txt w="semi" size={15} color={C.ink2} style={{ textAlign: "center" }}>
              {err}
            </Txt>
          ) : (
            <Owl size={88} />
          )}
        </View>
      ) : (
        <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeIn.duration(180)}>
            {/* Who he is */}
            <View style={[s.card, s.id]}>
              <View>
                <Face name={m.name} pic={m.pic} size={88} />
                {seen?.lv ? (
                  <View style={s.study} accessibilityLabel="Studying">
                    <Txt size={14} style={{ lineHeight: 20 }}>
                      ✏️
                    </Txt>
                  </View>
                ) : seen?.on ? (
                  <View style={s.on} accessibilityLabel="Online" />
                ) : null}
              </View>
              <View style={s.nameRow}>
                <Txt w="heavy" size={m.name.length > 16 ? 20 : 23} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {m.name}
                </Txt>
                <Hall on={!m.online} size={18} />
                {m.bday && <Txt size={18}> 🎂</Txt>}
              </View>
              <Txt w="semi" size={13.5} color={C.ink2}>
                {grade ? `Grade ${grade}` : "ARISTORA"}
              </Txt>
              {!!seenText(seen) && (
                <View style={[s.seen, seen?.on || seen?.lv ? s.seenOn : null]}>
                  {seen?.on && !seen.lv && <View style={s.seenDot} />}
                  <Txt w="bold" size={12.5} color={seen?.on || seen?.lv ? "#15803d" : C.ink2}>
                    {seen?.lv ? "✏️ " : ""}
                    {seenText(seen)}
                  </Txt>
                </View>
              )}
              {m.ever?.goat ? (
                <View style={s.ever}>
                  <GoatMedal size={44} />
                  <View>
                    <Txt w="heavy" size={15} color={C.goldInk}>
                      GOAT
                    </Txt>
                    <Txt size={12} color={C.ink2}>
                      Greatest of all time · every grade
                    </Txt>
                  </View>
                </View>
              ) : m.ever?.place ? (
                <Txt w="bold" size={13} color={C.ink2} style={{ marginTop: 6 }}>
                  All time #{m.ever.place} of {m.ever.of}
                  {grade ? ` · Grade ${grade}` : ""}
                </Txt>
              ) : null}
              {!!winsWords(m.wins) && (
                <View style={s.wins}>
                  <Txt w="bold" size={12.5} color={C.goldInk}>
                    {winsWords(m.wins)}
                  </Txt>
                </View>
              )}
            </View>

            {/* His flame and his week */}
            <View style={[s.card, s.streak]}>
              <View style={s.streakTop}>
                <Flame size={40} lit={m.streak.today} />
                <View style={{ flex: 1 }}>
                  <Txt w="heavy" size={30} color={m.streak.today ? C.flameInk : C.ink} style={{ lineHeight: 34 }}>
                    {m.streak.days}
                  </Txt>
                  <Txt w="semi" size={12.5} color={C.ink2}>
                    {`${m.streak.days === 1 ? "day" : "days"} in a row${m.streak.today ? " · today ✓" : ""}`}
                  </Txt>
                </View>
              </View>
              <View style={s.week} accessibilityLabel="This week">
                {DAY_S.map((d, i) => {
                  const wd = today;
                  return (
                    <View key={i} style={s.wday}>
                      <View style={[s.wdot, m.week[i] && s.wdotLit, i === wd && s.wdotToday]}>
                        {m.week[i] ? <Flame size={16} /> : i < wd ? <Txt color={C.ink3}>·</Txt> : null}
                      </View>
                      <Txt w="bold" size={11} color={i === wd ? C.ink : C.ink3}>
                        {d}
                      </Txt>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Three numbers */}
            <View style={s.stats}>
              <Stat icon={<Gem size={22} />} n={m.total.toLocaleString("en")} label="Total XP" />
              <Stat icon={<Flame size={22} />} n={String(m.best)} label="Best streak" />
              <Stat icon={<Icon name="check" size={22} color={C.right} width={2.8} />} n={String(m.levelsDone)} label="Levels" />
            </View>

            {/* 👏 One cheer a day, and 💬 his private chat */}
            <Animated.View style={[s.card, popStyle]}>
              <Pressable
                testID="mate-cheer"
                accessibilityRole="button"
                accessibilityLabel={m.cheers.mine ? "Cheered today" : `Cheer ${first}`}
                disabled={m.cheers.mine || busy === "cheer"}
                onPress={() => void cheer()}
                style={({ pressed }) => [s.cheer, m.cheers.mine && s.cheerDone, pressed && { transform: [{ translateY: 2 }] }]}
              >
                <Txt size={22}>👏</Txt>
                <Txt w="heavy" size={17} color={m.cheers.mine ? C.ink2 : C.goldInk}>
                  {m.cheers.mine ? "Cheered today" : `Cheer ${first}`}
                </Txt>
              </Pressable>
              <Txt size={12.5} color={C.ink2} style={{ textAlign: "center", marginTop: 8 }}>
                {m.cheers.n > 0 ? `இந்த வாரம் ${m.cheers.n} 👏` : "இந்த வாரம் முதல் 👏 உன்னுடையதாக இருக்கட்டும்!"}
              </Txt>
              {m.dm && (
                <Pressable testID="mate-dm" accessibilityRole="button" accessibilityLabel={`Message ${first}`} disabled={busy === "dm"} onPress={() => void message()} style={({ pressed }) => [s.dm, pressed && { opacity: 0.7 }]}>
                  <Icon name="chat" size={19} color={C.ink} />
                  <Txt w="heavy" size={15}>
                    {busy === "dm" ? "…" : `Message ${first}`}
                  </Txt>
                </Pressable>
              )}
            </Animated.View>

            {/* The race */}
            <View style={s.card}>
              <H2 right={`${m.xp} XP this week`}>{`Race${grade ? ` · Grade ${grade}` : ""}`}</H2>
              <View style={s.places}>
                <Place n={at.week} label="This week" />
                <Place n={at.ever ?? m.ever?.place ?? null} label="All time" />
              </View>
            </View>

            {/* Trophies */}
            <View style={s.card}>
              <H2 right={`${m.trophies.length}/${TROPHY_ORDER.length}`}>Trophies</H2>
              <View style={s.medals}>
                {TROPHY_ORDER.map((t) => (
                  <Medal key={t} t={t} won={m.trophies.includes(t)} />
                ))}
              </View>
            </View>

            <HeatCard p={m.p} />
            {m.seen && token && <StudyCard token={token} id={id} />}
            <ClassCard p={m.p} />

            {m.marks && (
              <View style={s.card}>
                <H2 right="All">Questions</H2>
                <QChips q={sumQ(m.p.stages)} />
              </View>
            )}

            <Txt w="heavy" size={17} style={s.out}>
              Stages
            </Txt>
            {m.p.stages.length === 0 ? (
              <Txt size={14} color={C.ink2} style={{ textAlign: "center", paddingVertical: 14 }}>
                இன்னும் எந்த Stage உம் இல்லை.
              </Txt>
            ) : (
              m.p.stages.map((x) => <StageCard key={x.unitId} s={x} marks={m.marks} />)
            )}
          </Animated.View>
        </ScrollView>
      )}
    </View>
  );
}

// ---- the parts ----

function H2({ children, right }: { children: string; right?: string }) {
  return (
    <View style={s.h2}>
      <Txt w="heavy" size={16}>
        {children}
      </Txt>
      {!!right && (
        <Txt w="bold" size={12.5} color={C.ink3} style={{ marginLeft: "auto" }} numberOfLines={1}>
          {right}
        </Txt>
      )}
    </View>
  );
}

function Stat({ icon, n, label }: { icon: ReactNode; n: string; label: string }) {
  return (
    <View style={s.stat}>
      {icon}
      <Txt w="heavy" size={19} style={{ marginTop: 2 }}>
        {n}
      </Txt>
      <Txt w="semi" size={11.5} color={C.ink2}>
        {label}
      </Txt>
    </View>
  );
}

function Place({ n, label }: { n: number | null; label: string }) {
  return (
    <View style={s.place}>
      <Txt w="heavy" size={24} color={n === 1 ? C.goldInk : C.ink}>
        {n !== null ? `#${n}` : "—"}
      </Txt>
      <Txt w="semi" size={12} color={C.ink2}>
        {label}
      </Txt>
    </View>
  );
}

/** One trophy as a medal: gold when won, pale with a lock when not yet. */
function Medal({ t, won }: { t: keyof typeof TROPHY; won: boolean }) {
  const x = TROPHY[t];
  return (
    <View style={s.medal} accessibilityLabel={`${x.name}${won ? "" : ", not yet"}`}>
      <View style={[s.coin, won && s.coinWon]}>
        <Txt w="heavy" size={x.glyph.length > 2 ? 14 : 18} color={won ? "#ffffff" : C.ink3}>
          {x.glyph}
        </Txt>
        {!won && (
          <View style={s.lock}>
            <Icon name="lock" size={10} color={C.ink3} width={2.6} />
          </View>
        )}
      </View>
      <Txt w="bold" size={11.5} numberOfLines={1} style={{ marginTop: 5 }} color={won ? C.ink : C.ink2}>
        {x.name}
      </Txt>
      <Txt size={10} color={C.ink3} numberOfLines={2} style={{ textAlign: "center", lineHeight: 13 }}>
        {x.how}
      </Txt>
    </View>
  );
}

/** His 12 weeks: a day darkens with each Level, a blue dot = he came to class; a tap says that day. */
function HeatCard({ p }: { p: FamilyMate["p"] }) {
  const { width } = useWindowDimensions();
  const [sel, setSel] = useState(p.today);
  const heat = heatOf(p);
  // The card's inside: the page's 12 and the card's 16 on each side, the day letters' column, the gaps.
  const cell = Math.max(14, Math.min(26, Math.floor((width - 24 - 32 - 16 - 11 * 3) / 12)));
  const x = p.days.find((d) => d.d === sel);
  return (
    <View style={s.card} testID="mate-heat">
      <H2 right={`${heat.active} ${heat.active === 1 ? "day" : "days"} · ${heat.cls} in class`}>12 weeks</H2>
      <View style={{ flexDirection: "row", marginLeft: 16, height: 14 }}>
        {heat.months.map((mo) => (
          <Txt key={mo.m} w="heavy" size={10} color={C.ink3} style={{ position: "absolute", left: mo.w * (cell + 3), letterSpacing: 0.6 }}>
            {monthName(mo.m).toUpperCase()}
          </Txt>
        ))}
      </View>
      <View style={{ flexDirection: "row", marginTop: 4 }}>
        <View style={{ width: 16, gap: 3 }}>
          {DAY_S.map((d, i) => (
            <Txt key={i} w="heavy" size={9.5} color={C.ink3} style={{ height: cell, lineHeight: cell }}>
              {i % 2 === 0 ? d : ""}
            </Txt>
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: 3 }}>
          {heat.weeks.map((w, wi) => (
            <View key={wi} style={{ gap: 3 }}>
              {w.map((c) => (
                <HeatCell key={c.d} c={c} size={cell} today={c.d === p.today} on={c.d === sel} onPress={() => (tick(), sound("tap"), setSel(c.d))} />
              ))}
            </View>
          ))}
        </View>
      </View>
      <View style={s.hday}>
        <View style={{ flex: 1 }}>
          <Txt w="heavy" size={14}>
            {sel === p.today ? "Today" : dayWords(sel)}
          </Txt>
          <Txt size={12.5} color={C.ink2}>
            {heatDayWords(x)}
          </Txt>
        </View>
        {!!x?.xp && (
          <View style={s.xp}>
            <Gem size={14} />
            <Txt w="heavy" size={13} color={C.gemInk}>
              {x.xp}
            </Txt>
          </View>
        )}
      </View>
    </View>
  );
}

function HeatCell({ c, size, today, on, onPress }: { c: Cell; size: number; today: boolean; on: boolean; onPress: () => void }) {
  if (c.k === "later") return <View style={{ width: size, height: size }} />;
  if (c.k === "pre")
    return (
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: C.line2 }} />
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dayWords(c.d)}: ${c.n} Levels${c.in ? ", in class" : ""}`}
      accessibilityState={{ selected: on }}
      hitSlop={1}
      onPress={onPress}
      style={[{ width: size, height: size, borderRadius: 6, backgroundColor: SHADE[c.lv] }, today && s.cellToday, on && s.cellOn]}
    >
      {c.in && <View style={[s.cellIn, { width: Math.min(8, size * 0.36), height: Math.min(8, size * 0.36), borderRadius: 4 }]} />}
    </Pressable>
  );
}

/** Study time: minutes inside Levels this week or the last 30 days (online:usage); a bar pressed says its day. */
function StudyCard({ token, id }: { token: string; id: string }) {
  const [u, setU] = useState<Usage | null>(null);
  const [gone, setGone] = useState(false);
  const [view, setView] = useState<"week" | "month">("week");
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => {
    query<Usage>("online:usage", { token, id }).then(setU, () => setGone(true));
  }, [token, id]);
  if (gone) return null;
  const b = u ? barsOf(u, view) : null;
  const max = b ? Math.max(30, ...b.bars.map((x) => x.min)) : 30;
  const picked = b?.bars.find((x) => x.d === sel) ?? null;
  const pickedDay = picked && u ? u.bars.find((x) => x.d === picked.d) : null;
  return (
    <View style={s.card} testID="mate-usage">
      <H2 right={b ? `${spanWords(b.lv)}${b.ms > 0 ? ` · App ${spanWords(b.ms)}` : ""}` : undefined}>Study time</H2>
      <View style={s.tabs}>
        {(["week", "month"] as const).map((v) => (
          <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: view === v }} onPress={() => (tick(), setView(v), setSel(null))} style={[s.tab, view === v && s.tabOn]}>
            <Txt w="heavy" size={13} color={view === v ? "#ffffff" : C.ink2}>
              {v === "week" ? "Week" : "Month"}
            </Txt>
          </Pressable>
        ))}
      </View>
      {!b ? (
        <View style={{ height: 120, alignItems: "center", justifyContent: "center" }}>
          <Owl size={48} still />
        </View>
      ) : (
        <View style={s.bars}>
          {b.bars.map((x) => (
            <Pressable key={x.d} disabled={x.later} onPress={() => (tick(), setSel(x.d))} style={s.barCol} accessibilityLabel={`${dayWords(x.d)}: ${spanWords(x.min * 60_000)}`}>
              <View style={s.barBox}>
                {view === "week" && x.min > 0 && (
                  <Txt w="bold" size={9.5} color={C.ink2} numberOfLines={1}>
                    {spanWords(x.min * 60_000)}
                  </Txt>
                )}
                <View style={[s.bar, { height: x.min > 0 ? Math.max(4, (x.min / max) * 96) : 0, backgroundColor: x.today ? C.brand : "#b4a9ff" }, x.d === sel && s.barOn]} />
              </View>
              <Txt w="bold" size={10} color={x.today ? C.ink : C.ink3}>
                {x.label}
              </Txt>
            </Pressable>
          ))}
        </View>
      )}
      <Txt size={12} color={C.ink2} style={{ marginTop: 8 }}>
        {picked && pickedDay ? `${dayWords(picked.d)}: படித்தது ${spanWords(pickedDay.lv)} · App ${spanWords(pickedDay.ms)}` : "👆 ஒரு bar ஐ அழுத்து: அந்த நாள் படித்த நேரம்"}
      </Txt>
    </View>
  );
}

/** His class: days and hours this month and last, the days he usually comes, his last class. */
function ClassCard({ p }: { p: FamilyMate["p"] }) {
  return (
    <View style={s.card}>
      <H2>Class</H2>
      <View style={s.months}>
        {p.months.slice(0, 2).map((mo, i) => (
          <View key={mo.m} style={[s.month, i === 0 && s.monthNow]}>
            <Txt w="semi" size={12} color={C.ink2}>
              {i === 0 ? "This month" : monthName(mo.m, true)}
            </Txt>
            <Txt w="heavy" size={22}>
              {mo.days}
              <Txt w="semi" size={13} color={C.ink2}>
                {` ${mo.days === 1 ? "day" : "days"}`}
              </Txt>
            </Txt>
            <Txt size={12.5} color={C.ink2}>
              {mo.min ? span(mo.min) : "—"}
            </Txt>
          </View>
        ))}
      </View>
      <View style={s.clsRow}>
        <Txt w="semi" size={13} color={C.ink2}>
          Days
        </Txt>
        <View style={{ flexDirection: "row", gap: 5, marginLeft: "auto" }}>
          {DAY_S.map((d, i) => (
            <View key={i} style={[s.usual, p.usual.includes(i) && s.usualOn]}>
              <Txt w="heavy" size={11.5} color={p.usual.includes(i) ? "#ffffff" : C.ink3}>
                {d}
              </Txt>
            </View>
          ))}
        </View>
      </View>
      {p.last && (
        <View style={s.clsRow}>
          <Txt w="semi" size={13} color={C.ink2}>
            Last class
          </Txt>
          <Txt w="heavy" size={13.5} style={{ marginLeft: "auto" }}>
            {isoWords(p.last)}
          </Txt>
        </View>
      )}
    </View>
  );
}

/** Right, Learned, To learn: three counts, and what the last two mean. */
function QChips({ q }: { q: { right: number; learned: number; toLearn: number } }) {
  return (
    <>
      <View style={s.qc}>
        <View style={[s.qcBox, { backgroundColor: C.rightSoft }]}>
          <Txt w="heavy" size={20} color={C.rightInk}>
            {q.right}
          </Txt>
          <Txt w="bold" size={11.5} color={C.rightInk}>
            ✓ Right
          </Txt>
        </View>
        <View style={[s.qcBox, { backgroundColor: C.brandSoft }]}>
          <Txt w="heavy" size={20} color={C.brand2}>
            {q.learned}
          </Txt>
          <Txt w="bold" size={11.5} color={C.brand2}>
            Learned
          </Txt>
        </View>
        <View style={[s.qcBox, { backgroundColor: C.wrongSoft }]}>
          <Txt w="heavy" size={20} color={C.wrongInk}>
            {q.toLearn}
          </Txt>
          <Txt w="bold" size={11.5} color={C.wrongInk}>
            To learn
          </Txt>
        </View>
      </View>
      <Txt size={11.5} color={C.ink2} style={{ marginTop: 8 }}>
        Learned: ஆசிரியர் விளக்கிய கேள்விகள். To learn: ஆசிரியர் இனி விளக்குவார்.
      </Txt>
    </>
  );
}

/** His marks in a Stage as a ring: violet, gold when every mark is his. */
function Ring({ pct, size = 56 }: { pct: number | null; size?: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox="0 0 52 52" style={StyleSheet.absoluteFill}>
        <Circle cx={26} cy={26} r={r} stroke={C.line} strokeWidth={5} fill="none" />
        {v > 0 && <Circle cx={26} cy={26} r={r} stroke={v >= 100 ? C.gold : C.brand} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 26 26)" />}
      </Svg>
      <Txt w="heavy" size={12.5}>
        {pct === null ? "—" : `${pct}%`}
      </Txt>
    </View>
  );
}

/** A Stage: its ring, number and names, its Levels as dashes, his questions (marks on), its dates. */
function StageCard({ s: x, marks }: { s: StageLine; marks: boolean }) {
  const dates = stageDates(x);
  const n = Math.max(1, Math.min(x.levels, 24));
  return (
    <View style={[s.card, x.allDone && s.stageDone]} testID={`mate-stage-${x.unitId}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Ring pct={ringOf(x, marks)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt w="bold" size={12} color={x.now ? C.brand : C.ink3}>
            {`Stage ${x.no}${x.now ? " · now" : x.allDone ? " · done ✓" : ""}`}
          </Txt>
          <Txt w="heavy" size={15.5} numberOfLines={2}>
            {x.ta}
          </Txt>
          <Txt size={12} color={C.ink2} numberOfLines={1}>
            {x.en}
          </Txt>
        </View>
      </View>
      <View style={s.dashes}>
        {Array.from({ length: n }, (_, i) => (
          <View key={i} style={[s.dash, i < x.done && s.dashOn]} />
        ))}
      </View>
      <Txt w="semi" size={12} color={C.ink2}>
        {`${x.done} / ${x.levels} Levels${x.home ? ` · ⌂ ${x.home} at home` : ""}`}
      </Txt>
      {marks && (
        <View style={s.scq}>
          <Txt w="bold" size={12} color={C.rightInk} style={[s.scqPill, { backgroundColor: C.rightSoft }]}>
            ✓ {x.right}
          </Txt>
          <Txt w="bold" size={12} color={C.brand2} style={[s.scqPill, { backgroundColor: C.brandSoft }]}>
            Learned {x.learned}
          </Txt>
          <Txt w="bold" size={12} color={C.wrongInk} style={[s.scqPill, { backgroundColor: C.wrongSoft }]}>
            To learn {x.toLearn}
          </Txt>
        </View>
      )}
      {!!dates && (
        <Txt size={11.5} color={C.ink3} style={{ marginTop: 6 }}>
          {dates}
        </Txt>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  wait: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  body: { padding: 12, paddingBottom: 40 },
  // No elevation: an Android shadow under a view that fades in shows as a grey frame (seen on the first run).
  card: { marginBottom: 12, padding: 16, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  out: { marginTop: 6, marginBottom: 10, marginLeft: 4 },
  h2: { flexDirection: "row", alignItems: "center", marginBottom: 10, gap: 8 },
  id: { alignItems: "center", paddingTop: 22 },
  on: { position: "absolute", right: 3, bottom: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: ONLINE, borderWidth: 3, borderColor: "#ffffff" },
  study: { position: "absolute", right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, backgroundColor: "#ffffff", borderWidth: 2, borderColor: ONLINE, alignItems: "center", justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", marginTop: 10, maxWidth: "100%", paddingHorizontal: 8 },
  seen: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: C.bg },
  seenOn: { backgroundColor: "#e9f9ef" },
  seenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: ONLINE },
  ever: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: C.goldSoft },
  wins: { marginTop: 8, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: C.goldSoft },
  streak: { paddingBottom: 12 },
  streakTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  week: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  wday: { alignItems: "center", gap: 4 },
  wdot: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  wdotLit: { backgroundColor: C.flameSoft },
  wdotToday: { borderWidth: 2, borderColor: C.ink },
  stats: { flexDirection: "row", gap: 10, marginBottom: 12 },
  stat: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  cheer: { height: 52, borderRadius: 16, backgroundColor: C.gold, borderBottomWidth: 4, borderBottomColor: C.gold3d, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  cheerDone: { backgroundColor: C.bg, borderBottomColor: C.line2 },
  dm: { marginTop: 12, height: 46, borderRadius: 14, borderWidth: 1.5, borderColor: C.line2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  places: { flexDirection: "row", gap: 10 },
  place: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 14, backgroundColor: C.bg },
  medals: { flexDirection: "row", flexWrap: "wrap", rowGap: 12 },
  medal: { width: "33.33%", alignItems: "center", paddingHorizontal: 4 },
  coin: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.bg, borderWidth: 1.5, borderColor: C.line2, alignItems: "center", justifyContent: "center" },
  coinWon: { backgroundColor: C.gold, borderColor: C.gold3d, borderBottomWidth: 4 },
  lock: { position: "absolute", right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line2, alignItems: "center", justifyContent: "center" },
  cellToday: { borderWidth: 2, borderColor: C.brand },
  cellOn: { borderWidth: 2.5, borderColor: C.ink },
  cellIn: { position: "absolute", right: "12%", bottom: "12%", backgroundColor: C.right, borderWidth: 1.5, borderColor: "#ffffff" },
  hday: { flexDirection: "row", alignItems: "center", marginTop: 12, padding: 10, borderRadius: 14, backgroundColor: C.bg },
  xp: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: C.gemSoft },
  tabs: { flexDirection: "row", alignSelf: "flex-start", padding: 3, borderRadius: 999, backgroundColor: C.bg, marginBottom: 10 },
  tab: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  tabOn: { backgroundColor: C.ink },
  bars: { flexDirection: "row", alignItems: "flex-end", height: 132, gap: 3 },
  barCol: { flex: 1, alignItems: "center", gap: 4 },
  barBox: { height: 112, width: "100%", alignItems: "center", justifyContent: "flex-end" },
  bar: { width: "70%", maxWidth: 26, borderRadius: 6 },
  barOn: { borderWidth: 2, borderColor: C.ink },
  months: { flexDirection: "row", gap: 10 },
  month: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: C.bg },
  monthNow: { backgroundColor: C.brandSoft },
  clsRow: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  usual: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  usualOn: { backgroundColor: C.ink },
  qc: { flexDirection: "row", gap: 8 },
  qcBox: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 14 },
  stageDone: { borderColor: C.goldHi },
  dashes: { flexDirection: "row", gap: 3, marginTop: 12, marginBottom: 6 },
  dash: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.line },
  dashOn: { backgroundColor: C.brand },
  scq: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  scqPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
});
