// The app's main screen (Part A, 3 Dec 2026): the bottom bar over Home, Learn's map and Us (native) and the family app's
// own screens for Race and Thread (one WebView, src/web/Family.tsx), until each is made native. The WebView is made
// quietly two seconds after Home has drawn (so Learn opens at once), and stays for the rest of the visit. A screen a
// native page opens that is still the family app's own (a Stage, a line of Us, a profile, Me, the Shop, the bell) is
// the page, shown over it while it is open.
// Back: inside the page first, then Home, then out of the app. A trial student (an online family that hasn't paid) has
// the map only, as in the family app.

import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { accounts, adoptAccount, current, removeAccount, setCurrent, tokenOf, type Account } from "../lib/accounts";
import { planOf, type Checked, type RewardPlan } from "../reward/plan";
import { RewardMoment } from "../reward/RewardMoment";
import { Learn } from "../learn/Learn";
import { stageLabel } from "../learn/map";
import { Family, type FamilyHandle, type LessonAsk, type TopPress, type WebChildren, type WebDepth, type WebTab } from "../web/Family";
import { forgetLessons, lessonFor } from "../lesson/data";
import type { LessonPlay } from "../../../convex/familyLessons";
import { LessonScreen } from "../lesson/Lesson";
import { problemWords } from "../lib/net";
import { toast } from "../ui/Toast";
import { Owl } from "../ui/Owl";
import { BAR_SPACE, TabBar, type TabId } from "../ui/TabBar";
import { ToastHost } from "../ui/Toast";
import { UPDATE_BAR_SPACE, UpdateBar, useLive } from "../ui/UpdateBar";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { feel } from "../lib/feel";
import { keep } from "../lib/store";
import { adoptUsKeeps, UsPage, type UsPageHandle } from "../us/UsPage";
import { Home } from "./Home";
import { useHome } from "./useHome";

/** How long after Home appears the family app's page is made in the background. */
const WARM_MS = 2000;
/** A screen Us asked the page for that never opened: Us says so after this long (counted once the page is ready). */
const PAGE_MISS_MS = 8000;

export function Main({ kid }: { kid: Account }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const data = useHome(kid);
  const me = data.me;
  const lone = !!me?.online && !!me?.trial;
  const [tab, setTab] = useState<TabId>(lone ? "learn" : "home");
  const [kids, setKids] = useState<WebChildren | null>(null);
  const [start, setStart] = useState<WebTab>("learn");
  const [ready, setReady] = useState(false);
  const [reward, setReward] = useState<RewardPlan | null>(null);
  // A skill's lesson open over everything (4 Dec 2026): asked by its stop on the page's road.
  const [lesson, setLesson] = useState<{ ask: LessonAsk; play: LessonPlay | null; token: string | null } | null>(null);
  // How deep the page is (a Stage, a Level, a sheet over its tabs): over Learn's map, the page shows while it is deeper.
  const [depth, setDepth] = useState<WebDepth>({ f: 0, sheet: false });
  // The page couldn't find what the map asked it to open: it shows its own Learn instead, until another tab.
  const [pageLearn, setPageLearn] = useState(false);
  const [opening, setOpening] = useState(false);
  const [learnSeen, setLearnSeen] = useState(lone);
  // Us (native since 5 Dec 2026): made on its first visit; `usWeb` = a screen of the page it opened is (or is about to
  // be) over it; `usShown` = that screen did open (its close brings Us back).
  const [usSeen, setUsSeen] = useState(false);
  const [usWeb, setUsWebNow] = useState(false);
  const usWebRef = useRef(false);
  const usShown = useRef(false);
  const usMiss = useRef<ReturnType<typeof setTimeout> | null>(null);
  const usRef = useRef<UsPageHandle>(null);
  const depthRef = useRef<WebDepth>({ f: 0, sheet: false });
  const fam = useRef<FamilyHandle>(null);
  const making = useRef(false);
  const pending = useRef<((h: FamilyHandle) => void) | null>(null);
  const loadedAt = useRef(Date.now());
  // A live update ready, or a new APK (ui/UpdateBar.tsx): the bar offers it, never under a finger.
  const live = useLive();

  /** The children and their keys, for the family app's page (read from the secure store once). */
  const makeWeb = useCallback(
    async (first: WebTab) => {
      if (making.current) return;
      making.current = true;
      const list: WebChildren["list"] = [];
      for (const a of accounts()) {
        const token = await tokenOf(a.id);
        if (token) list.push({ id: a.id, token, name: a.name });
      }
      setStart(first);
      setKids({ list, cur: kid.id });
    },
    [kid.id],
  );

  useEffect(() => {
    const t = setTimeout(() => void makeWeb("learn"), WARM_MS);
    return () => clearTimeout(t);
  }, [makeWeb]);
  useEffect(() => {
    if (lone) {
      setTab("learn");
      void makeWeb("learn");
    }
  }, [lone, makeWeb]);

  const deep = depth.f > 0 || depth.sheet;
  const overUs = tab === "us" && usWeb && (deep || !!depth.me);
  const setUsWeb = (v: boolean) => {
    usWebRef.current = v;
    setUsWebNow(v);
  };
  const go = (t: TabId) => {
    // Learn again while a Stage is open over its map: back to the map.
    if (t === tab && t === "learn" && (deep || pageLearn)) {
      setPageLearn(false);
      fam.current?.tab("learn");
      return;
    }
    // Us again: the page's screen over it closes (Me), else the top of Us.
    if (t === tab && t === "us") {
      feel.tap();
      if (overUs) fam.current?.back();
      else usRef.current?.top();
      return;
    }
    if (t === tab) return;
    setTab(t);
    setPageLearn(false);
    if (t === "learn") setLearnSeen(true);
    if (t === "us") {
      setUsSeen(true);
      // Me left open in the page from another tab's top row: Us shows Us.
      if (depth.me) fam.current?.back();
      return;
    }
    if (t === "home") return;
    if (!kids) void makeWeb(t);
    else fam.current?.tab(t);
  };
  // Away from Us: the screen it asked for is forgotten.
  useEffect(() => {
    if (tab === "us") return;
    usWebRef.current = false;
    usShown.current = false;
    setUsWebNow(false);
    if (usMiss.current) clearTimeout(usMiss.current);
    usMiss.current = null;
  }, [tab]);

  /** Something to do in the page (open a Stage, his next Level): now, or as soon as the page is ready. */
  const inPage = (f: (h: FamilyHandle) => void) => {
    if (kids && ready && fam.current) return f(fam.current);
    pending.current = f;
    setOpening(true);
    if (!kids) void makeWeb("learn");
  };
  useEffect(() => {
    if (!ready || !fam.current || !pending.current) return;
    const f = pending.current;
    pending.current = null;
    setOpening(false);
    f(fam.current);
  }, [ready, kids]);
  useEffect(() => {
    if (lone) setLearnSeen(true);
  }, [lone]);
  // The page's own Us keeps, once per child: the native Us carries on from them (the guide seen, his 👏).
  useEffect(() => {
    if (ready && fam.current && !keep<boolean>(kid.id, "usWebKeeps")) fam.current.usKeeps();
  }, [ready, kid.id]);

  /** Us opens one of the page's own screens over itself: a line with its talk, a profile, Me, the Shop, the bell, feedback. */
  const fromUs = (f: (h: FamilyHandle) => void) => {
    setUsWeb(true);
    usShown.current = false;
    inPage((h) => {
      f(h);
      if (usMiss.current) clearTimeout(usMiss.current);
      usMiss.current = setTimeout(() => {
        usMiss.current = null;
        if (usShown.current || !usWebRef.current) return;
        setUsWeb(false);
        toast("இப்போது திறக்க முடியவில்லை. மீண்டும் தொடு.");
      }, PAGE_MISS_MS);
    });
  };
  /** ▶ Continue from Us: his next Level, over Learn's map (as Learn's own Continue). */
  const playFromUs = () => {
    setTab("learn");
    setLearnSeen(true);
    setPageLearn(false);
    inPage((h) => h.play());
  };

  const onDepth = (d: WebDepth) => {
    const was = depth.f > 0 || depth.sheet;
    depthRef.current = d;
    setDepth(d);
    if (usWebRef.current) {
      if (d.f > 0 || d.sheet || d.me) {
        usShown.current = true;
        if (usMiss.current) clearTimeout(usMiss.current);
        usMiss.current = null;
      } else if (usShown.current) {
        // Back on Us: what the screen may have changed (his answer, a comment, the bell read, a coin spent).
        setUsWeb(false);
        usShown.current = false;
        usRef.current?.cameBack();
        if (Date.now() - loadedAt.current > 10_000) {
          loadedAt.current = Date.now();
          void data.load();
        }
        return;
      }
    }
    // Back on the map from a Stage: what the page may have changed (a Level played, a photo sent), at most twice a minute.
    if (was && d.f === 0 && !d.sheet && Date.now() - loadedAt.current > 30_000) {
      loadedAt.current = Date.now();
      void data.load();
    }
  };

  /** A Level checked in the page: the app's own reward, from the server's answer and what Home knew just before. */
  const onChecked = (c: { unitId: string; n: number; value: Checked }) => {
    const w = me?.worlds.find((x) => x.unitId === c.unitId);
    const l = w?.levels.find((x) => x.n === c.n);
    const title = w ? `Stage ${w.no} · Level ${l?.nm ?? l?.d ?? c.n}` : `Level ${c.n}`;
    setReward(planOf(c.value, { xp: me?.xp ?? 0, flame: me?.streak.days ?? 0, today: me?.streak.today ?? false }, title));
  };
  const endReward = () => {
    setReward(null);
    fam.current?.loud();
    loadedAt.current = Date.now();
    void data.load();
  };

  /** A lesson's stop tapped on the road: the lesson (fetched ahead as the Stage drew it), over everything. */
  const openLesson = async (a: LessonAsk) => {
    const token = await tokenOf(kid.id);
    if (!token) return;
    setLesson({ ask: a, play: null, token });
    try {
      const p = await lessonFor(token, a.id);
      if (!p) {
        setLesson(null);
        toast("இந்த lesson இப்போது இல்லை.");
        return;
      }
      setLesson((x) => (x && x.ask.id === a.id ? { ...x, play: p } : x));
    } catch (e) {
      setLesson(null);
      toast(problemWords(e));
    }
  };
  const endLesson = (start: boolean) => {
    const a = lesson?.ask;
    setLesson(null);
    forgetLessons();
    fam.current?.lessonsChanged();
    // START · Level n: that Level on the page, as if he had tapped it.
    if (start && a) setTimeout(() => fam.current?.start(a.label), 60);
  };
  const lessonsAhead = (ids: string[]) => {
    void tokenOf(kid.id).then((token) => {
      if (token) for (const id of ids) void lessonFor(token, id).catch(() => {});
    });
  };

  // Android's Back: the lesson, the reward, then the page (over Us too), then Home, then out.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (lesson) {
          endLesson(false);
          return true;
        }
        if (reward) {
          endReward();
          return true;
        }
        if (web && fam.current?.back()) return true;
        if (tab !== "home" && !lone) {
          setTab("home");
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [tab, lone, reward, depth, pageLearn, lesson, usWeb]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** The page changed the children on the phone (added one in Me, switched, signed one out): the app follows. */
  const onChildren = async (c: WebChildren) => {
    for (const k of c.list) await adoptAccount(k);
    for (const a of accounts()) if (!c.list.some((k) => k.id === a.id)) await removeAccount(a.id);
    if (c.cur) setCurrent(c.cur);
    const now = current();
    if (!now) router.replace("/signin");
    else if (now.id !== kid.id) router.replace("/");
  };

  const nativeLearn = tab === "learn" && !deep && !pageLearn;
  const web = (tab !== "home" && tab !== "us" && !nativeLearn) || overUs;
  const bar = !lone && !(web && deep) && !lesson;
  const offer = live.kind && !reward && !lesson && !(web && deep) ? live : null;
  const above = insets.bottom + (bar ? BAR_SPACE : 16);
  return (
    <View style={s.page}>
      <StatusBar style="light" />
      <View style={[StyleSheet.absoluteFill, tab !== "home" && s.hidden]}>
        <Home {...data} kid={kid} bar={!lone} onLearn={() => go("learn")} />
      </View>
      {learnSeen && (
        <View style={[StyleSheet.absoluteFill, !nativeLearn && s.hidden]}>
          <Learn
            me={me}
            busy={data.busy}
            load={() => {
              loadedAt.current = Date.now();
              return data.load();
            }}
            bar={!lone}
            onStage={(w) => inPage((h) => h.open(stageLabel(w)))}
            onPlay={() => inPage((h) => h.play())}
          />
        </View>
      )}
      {usSeen && (
        // Under the page's screen while one is open (so Us keeps its place in the list).
        <View style={[StyleSheet.absoluteFill, tab !== "us" && s.hidden]}>
          <UsPage
            ref={usRef}
            kid={kid}
            me={me}
            visible={tab === "us" && !overUs}
            bar={!lone}
            onWeb={(k, id) => fromUs((h) => h.openPage(k, id))}
            onTop={(k: TopPress) => fromUs((h) => h.press(k))}
            onRace={() => go("race")}
            onPlay={playFromUs}
          />
        </View>
      )}
      {kids && (
        <View style={[StyleSheet.absoluteFill, !web && s.hidden]}>
          <Family
            ref={fam}
            kids={kids}
            edges={{ top: insets.top, bottom: insets.bottom }}
            start={start}
            visible={web}
            onChildren={(c) => void onChildren(c)}
            onChecked={onChecked}
            onLoaded={() => setReady(true)}
            onDepth={onDepth}
            onMiss={() => setPageLearn(true)}
            onLesson={(a) => void openLesson(a)}
            onLessons={lessonsAhead}
            onUsKeeps={(k) => adoptUsKeeps(kid.id, k)}
          />
        </View>
      )}
      {(web || opening) && !ready && (
        <View style={[StyleSheet.absoluteFill, s.wait]} testID="web-wait">
          <Owl size={120} />
          <Txt w="semi" size={15} color={C.ink2}>
            Opening…
          </Txt>
        </View>
      )}
      {bar && <TabBar tab={tab} us={!!me?.us} n={me?.chat ? me.chat.g + me.chat.d + (me.chat.h ?? 0) : 0} onTab={go} />}
      {offer && <UpdateBar live={offer} bottom={above} />}
      <ToastHost bottom={above + (offer ? UPDATE_BAR_SPACE : 0)} />
      {reward && (
        <View style={StyleSheet.absoluteFill}>
          <RewardMoment plan={reward} onClose={endReward} />
        </View>
      )}
      {lesson && (
        <View style={StyleSheet.absoluteFill}>
          {lesson.play ? (
            <LessonScreen
              play={lesson.play}
              token={lesson.token}
              level={lesson.ask.label}
              onStart={lesson.ask.live ? () => endLesson(true) : undefined}
              onClose={() => endLesson(false)}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, s.wait]} testID="lesson-wait">
              <Owl size={120} />
              <Txt w="semi" size={15} color={C.ink2}>
                Opening…
              </Txt>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  hidden: { display: "none" },
  wait: { alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: C.bg },
});
