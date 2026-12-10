// The app's main screen. Learn is Home (5 Dec 2026, his ask: "remove the home page ... make the learn page as the home
// page"): the bottom bar is Learn · Us · Race, all native: Learn (home/HomePage.tsx), Us (chat/ChatPage.tsx: since 8 Dec
// 2026 the old Us and Chats as one WhatsApp-style page, his "combine the us page and chat page into one") and Race
// (leaderboard/LeaderboardPage.tsx, 6 Dec 2026: "make race page as a native page"); the family app's own screens (one WebView, web/Family.tsx) only over them. A Stage opens
// natively over Learn (stage/StageMap.tsx: no bar). What is still the family app's own (a Level, its book, a video, the
// certificate, the pay sheet, Me, the Shop, the bell, feedback) is the page, shown over the native page that asked for
// it while it is open; its Back returns there. The WebView is made quietly two seconds after Learn draws (so Learn
// opens at once) and stays for the visit.
// Back: the lesson, the reward, the page's own Back, the Stage, Learn, out of the app. A trial student (an online
// family that hasn't paid) has Learn only, as in the family app.

import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { accounts, adoptAccount, current, removeAccount, setCurrent, tokenOf, type Account } from "../lib/accounts";
import { planOf, type Checked, type RewardPlan } from "../reward/plan";
import { RewardMoment } from "../reward/RewardMoment";
import { lvName, type Act } from "../home/home";
import { HomePage } from "../home/HomePage";
import { stageLabel } from "../home/map";
import type { Rect } from "../home/Units";
import { StageMap, type StageAct, type StageHandle } from "../stage/StageMap";
import { Family, type FamilyHandle, type LessonAsk, type StageDo, type TopPress, type WebChildren, type WebDepth, type WebTab } from "../web/Family";
import { forgetLessons, lessonFor } from "../lesson/data";
import type { LessonPlay } from "../../../convex/familyLessons";
import { LessonScreen } from "../lesson/Lesson";
import { LevelScreen } from "../level/Level";
import { setBeat } from "../lib/beat";
import { problemWords } from "../lib/net";
import type { World } from "../lib/today";
import { toast } from "../ui/Toast";
import { Owl } from "../ui/Owl";
import { BAR_SPACE, TabBar, type TabId } from "../ui/TabBar";
import type { TopKey } from "../ui/TopRow";
import { ToastHost } from "../ui/Toast";
import { UPDATE_BAR_SPACE, UpdateBar, useAutoStart, useLive } from "../ui/UpdateBar";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { feel } from "../lib/feel";
import { keep, prefs } from "../lib/store";
import { usCount } from "../chat/logic";
import { adoptUsKeeps, ChatPage, type ChatPageHandle } from "../chat/ChatPage";
import { LeaderboardPage, type LeaderboardPageHandle } from "../leaderboard/LeaderboardPage";
import { keptOk, type Board } from "../leaderboard/rules";
import { MatePage } from "../mate/MatePage";
import { BellPage } from "../bell/BellPage";
import { OwlTalkScreen, type OwlTalkHandle } from "../owlTalk/OwlTalk";
import { AskSheet } from "../chat/AskHelp";
import { usApi } from "../chat/api";
import { ClassSheet, FlameSheet } from "./sheets";
import { useHome } from "../home/useHome";

/** How long after Learn appears the family app's page is made in the background. */
const WARM_MS = 2000;
/** A screen a native page asked the page for that never opened: the native page says so after this long. */
const PAGE_MISS_MS = 8000;
const TOOLS = "speed.tools";
/** The tab to come back to after ⚡ restarted the app for an update (read once). */
const BACK_TAB = "live.tab";

/** What the page shows over Learn: a top-row screen (Me, the Shop, the bell, feedback), or a Stage's own (a Level...). */
type Over = "top" | "stage";

export function Main({ kid }: { kid: Account }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const data = useHome(kid);
  const me = data.me;
  const lone = !!me?.online && !!me?.trial;
  const [back] = useState<TabId>(() => {
    const t = prefs.getString(BACK_TAB);
    if (t) prefs.remove(BACK_TAB);
    return t === "us" || t === "race" ? t : "learn";
  });
  const [tab, setTab] = useState<TabId>(back);
  const [kids, setKids] = useState<WebChildren | null>(null);
  const [start, setStart] = useState<WebTab>("learn");
  const [ready, setReady] = useState(false);
  const [reward, setReward] = useState<RewardPlan | null>(null);
  // A skill's lesson open over everything (4 Dec 2026): asked by its stop on the road.
  const [lesson, setLesson] = useState<{ ask: LessonAsk; play: LessonPlay | null; token: string | null } | null>(null);
  // A Level played natively (5 Dec 2026, part 1: docs/android.md "A Level, native"); one the app can't play yet opens on the page.
  const [level, setLevel] = useState<{ w: World; n: number; label: string } | null>(null);
  // How deep the page is (a Stage, a Level, a sheet over its tabs).
  const [depth, setDepth] = useState<WebDepth>({ f: 0, sheet: false });
  // The page couldn't find what was asked: it shows its own screen instead, until another tab.
  const [pageLearn, setPageLearn] = useState(false);
  const [opening, setOpening] = useState(false);
  // A Stage open natively over Learn (its picture flew from `from`); `stamp` = the page's screen over it closed.
  const [stage, setStage] = useState<{ unitId: string; from: Rect | null } | null>(null);
  const [stamp, setStamp] = useState(0);
  // The Stage whose own screen the page shows over Learn (a Level the app can't play yet, a video, its book): studying.
  const [pageNo, setPageNo] = useState<number | null>(null);
  // His key, for the app's beat (lib/beat.ts).
  const [beatToken, setBeatToken] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void tokenOf(kid.id).then((t) => alive && setBeatToken(t));
    return () => {
      alive = false;
    };
  }, [kid.id]);
  const stageRef = useRef<StageHandle>(null);
  const [sheet, setSheet] = useState<"flame" | "class" | null>(null);
  // A classmate's profile, native (8 Dec 2026): over Us or Race, Back returns there (it was the page's, purple on top).
  const [mate, setMate] = useState<{ id: string; board: Board | null } | null>(null);
  // The bell, native (8 Dec 2026): over any tab, Back returns there.
  const [bell, setBell] = useState(false);
  // 💬 from a profile, a line from the bell, before Us was ever opened: it opens once Us is there.
  const usNext = useRef<((h: ChatPageHandle) => void) | null>(null);
  const onUs = (f: (h: ChatPageHandle) => void) => {
    setTab("us");
    setUsSeen(true);
    if (usRef.current) f(usRef.current);
    else usNext.current = f;
  };
  // The owl that talks (8 Dec 2026, owlTalk/): Aristoo's screen over everything, opened from its row in Us (10 Dec 2026;
  // Learn's button only while Us is closed).
  const [owl, setOwl] = useState(false);
  const owlRef = useRef<OwlTalkHandle>(null);
  // Its 🙋 after the hints: Us's own Ask sheet for that question over the app; sent, its thread opens in Us.
  const [ask, setAsk] = useState<{ w: World; n: number; q: number } | null>(null);
  const [tools, setTools] = useState(() => prefs.getString(TOOLS) === "on");
  // What the page shows over Learn (and whether it did open: its close brings Learn back).
  const [learnWeb, setLearnWebNow] = useState<Over | null>(null);
  const learnWebRef = useRef<Over | null>(null);
  const learnShown = useRef(false);
  // Us (native since 5 Dec 2026): made on its first visit; `usWeb` = a screen of the page it opened is (or is about to
  // be) over it; `usShown` = that screen did open (its close brings Us back).
  const [usSeen, setUsSeen] = useState(back === "us");
  const [usWriting, setUsWriting] = useState(false);
  // Us is one page since 8 Dec 2026 (chat/ChatPage.tsx: the old Us and Chats together); `usDeep` = a room, a chat, Members or
  // a status open over its list (no bar). The page's screens it opens (a line, a thread, a profile) go over it (`usWeb`).
  const [usDeep, setUsDeep] = useState(false);
  // Race (native since 6 Dec 2026): made on its first visit; a classmate's profile, Me, the Shop... over it as over Us.
  const [raceSeen, setRaceSeen] = useState(back === "race");
  const raceRef = useRef<LeaderboardPageHandle>(null);
  const tabRef = useRef<TabId>(back);
  const [usWeb, setUsWebNow] = useState(false);
  const usWebRef = useRef(false);
  const usShown = useRef(false);
  const miss = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const usRef = useRef<ChatPageHandle>(null);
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
    if (lone) setTab("learn");
  }, [lone]);

  tabRef.current = tab;
  const deep = depth.f > 0 || depth.sheet;
  // A screen of the page over a native page (Us, Chats or Race) that asked for it.
  const overUs = (tab === "us" || tab === "race") && usWeb && (deep || !!depth.me);
  const overLearn = tab === "learn" && learnWeb !== null && (learnWeb === "stage" ? depth.f >= 2 || depth.sheet : deep || !!depth.me);
  const setUsWeb = (v: boolean) => {
    usWebRef.current = v;
    setUsWebNow(v);
  };
  const setLearnWeb = (v: Over | null) => {
    learnWebRef.current = v;
    setLearnWebNow(v);
  };
  const go = (t: TabId) => {
    // A trial student has Learn only (the top row's 💎 would otherwise open Race).
    if (lone && t !== "learn") return;
    // Learn again: Me (or a screen) over it closes; the page's own Learn (after a miss) leaves for the app's.
    if (t === tab && t === "learn") {
      if (pageLearn) {
        setPageLearn(false);
        fam.current?.tab("learn");
      } else if (overLearn) fam.current?.back();
      return;
    }
    // Us or Race again: the page's screen over it closes (Me), else the top of the page (Us: what is open over its list
    // closes first).
    if (t === tab && (t === "us" || t === "race")) {
      feel.tap();
      if (overUs) fam.current?.back();
      else if (t === "us") usRef.current?.top();
      else raceRef.current?.top();
      return;
    }
    if (t === tab) return;
    setTab(t);
    setPageLearn(false);
    if (t === "us" || t === "race") {
      if (t === "us") setUsSeen(true);
      else setRaceSeen(true);
      // Me left open in the page from another tab's top row: the native page shows itself.
      if (depth.me) fam.current?.back();
      return;
    }
    if (t === "learn") {
      if (depth.me || deep) fam.current?.back();
      return;
    }
    if (!kids) void makeWeb(t);
    else fam.current?.tab(t);
  };
  // Away from a native page: the screen it asked for is forgotten (Us's and Chats' are each their own).
  useEffect(() => {
    usWebRef.current = false;
    usShown.current = false;
    setUsWebNow(false);
    if (tab !== "learn") {
      learnWebRef.current = null;
      learnShown.current = false;
      setLearnWebNow(null);
    }
    if (miss.current) clearTimeout(miss.current);
    miss.current = null;
  }, [tab]);

  /** Something to do in the page: now, or as soon as the page is ready. */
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
  // The page's own Us keeps, once per child: the native Us carries on from them (the guide seen, his 👏).
  useEffect(() => {
    if (ready && fam.current && !keep<boolean>(kid.id, "usWebKeeps")) fam.current.usKeeps();
  }, [ready, kid.id]);

  /** A screen asked for never opened: the native page stays, and says so. */
  const watchMiss = (opened: () => boolean, off: () => void) => {
    if (miss.current) clearTimeout(miss.current);
    miss.current = setTimeout(() => {
      miss.current = null;
      if (opened()) return;
      off();
      toast("இப்போது திறக்க முடியவில்லை. மீண்டும் தொடு.");
    }, PAGE_MISS_MS);
  };

  /** Us opens one of the page's own screens over itself: a line with its talk, a profile, Me, the Shop, the bell, feedback. */
  const fromUs = (f: (h: FamilyHandle) => void) => {
    setUsWeb(true);
    usShown.current = false;
    inPage((h) => {
      f(h);
      watchMiss(
        () => usShown.current || !usWebRef.current,
        () => setUsWeb(false),
      );
    });
  };
  /** Learn opens one of the page's own screens over itself (a top-row screen, or a Stage's own: a Level, a book...). */
  const fromLearn = (kind: Over, f: (h: FamilyHandle) => void) => {
    setLearnWeb(kind);
    learnShown.current = false;
    inPage((h) => {
      f(h);
      watchMiss(
        () => learnShown.current || learnWebRef.current === null,
        () => setLearnWeb(null),
      );
    });
  };
  /** A Stage's own button on the page (its Level's START, a video, Redo, the certificate, pay). */
  const onStagePage = (w: World, d: StageDo) => {
    setPageNo(w.no);
    fromLearn("stage", (h) => h.stage(stageLabel(w), w.ta, d));
  };

  /** ▶ Continue from Us: his next Level (the page's Learn Continue), shown over Learn. */
  const playFromUs = () => {
    setTab("learn");
    setPageLearn(false);
    setPageNo(null);
    fromLearn("stage", (h) => h.play());
  };

  const reloadSoon = (gap: number) => {
    if (Date.now() - loadedAt.current > gap) {
      loadedAt.current = Date.now();
      void data.load();
    }
  };
  const onDepth = (d: WebDepth) => {
    depthRef.current = d;
    setDepth(d);
    if (usWebRef.current) {
      if (d.f > 0 || d.sheet || d.me) {
        usShown.current = true;
      } else if (usShown.current) {
        // Back on Us (or Race): what the screen may have changed (his answer, a comment, the bell read, a coin spent).
        setUsWeb(false);
        usShown.current = false;
        if (tabRef.current === "race") raceRef.current?.cameBack();
        else usRef.current?.cameBack();
        reloadSoon(10_000);
        return;
      }
    }
    const lw = learnWebRef.current;
    if (lw) {
      const open = lw === "stage" ? d.f >= 2 || d.sheet : d.f > 0 || d.sheet || !!d.me;
      if (settle.current) clearTimeout(settle.current);
      settle.current = null;
      if (open) {
        learnShown.current = true;
      } else if (learnShown.current) {
        // Back on Learn (or the Stage), once the page has settled (a video's START goes on to its Level): the page's own
        // Stage screen under it is closed too, out of sight; what the screen changed (a Level played, a photo sent) is
        // read again.
        settle.current = setTimeout(() => {
          settle.current = null;
          const x = depthRef.current;
          if (lw === "stage" ? x.f >= 2 || x.sheet : x.f > 0 || x.sheet || !!x.me) return;
          setLearnWeb(null);
          learnShown.current = false;
          if (lw === "stage" && x.f === 1) fam.current?.back();
          setStamp((n) => n + 1);
          reloadSoon(5_000);
        }, 350);
      }
    }
  };

  /** A Level checked in the page: the app's own reward, from the server's answer and what Learn knew just before. */
  const onChecked = (c: { unitId: string; n: number; value: Checked }) => {
    setLevel(null);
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
  const endLesson = (go: boolean) => {
    const a = lesson?.ask;
    setLesson(null);
    forgetLessons();
    fam.current?.lessonsChanged();
    setStamp((n) => n + 1);
    // START · Level n: that Level on the page, as if he had tapped it on its Stage.
    const w = a ? me?.worlds.find((x) => x.unitId === a.unitId) : undefined;
    if (go && a && w) setTimeout(() => playLevel(w, a.label, a.n), 60);
  };
  const lessonsAhead = (ids: string[]) => {
    void tokenOf(kid.id).then((token) => {
      if (token) for (const id of ids) void lessonFor(token, id).catch(() => {});
    });
  };

  /** START on a Level (Learn's card, the map's sheet, a lesson's end): the app's own Level, else the page's. */
  const playLevel = (w: World, label: string, n?: number) => {
    const l = (n !== undefined ? w.levels.find((x) => x.n === n) : undefined) ?? w.levels.find((x) => String(x.nm ?? x.d ?? x.n) === label) ?? w.levels.find((x) => x.s === "play");
    if (!l) return onStagePage(w, { k: "level", label });
    setLevel({ w, n: l.n, label: String(l.nm ?? l.d ?? l.n) });
  };

  /** The card's button on Learn, or a Stage's own (its sheet, its notes). */
  const act = (w: World, a: Act | StageAct) => {
    switch (a.k) {
      case "start":
        return playLevel(w, a.label, "n" in a ? a.n : undefined);
      case "book":
        setPageNo(w.no);
        return fromLearn("stage", (h) => h.openPage("book", w.unitId, a.n));
      case "video": {
        const l = w.levels.find((x) => x.n === a.n);
        return onStagePage(w, { k: "video", label: l ? lvName(l) : String(a.n) });
      }
      case "pay":
        return onStagePage(w, { k: "pay" });
      case "cert":
        return onStagePage(w, { k: "cert" });
      case "redo":
        return onStagePage(w, { k: "redo" });
      case "map":
        return setStage({ unitId: w.unitId, from: null });
      case "stage":
        return;
    }
  };
  const top = (k: TopKey, from: "learn" | "us" | "race") => {
    if (k === "flame") return setSheet("flame");
    // 💎 XP: Race (on Race itself: its top).
    if (k === "xp") return from === "race" ? raceRef.current?.top() : go("race");
    // 🔔 The bell, native (8 Dec 2026).
    if (k === "bell") {
      feel.tap();
      return setBell(true);
    }
    const press = (h: FamilyHandle) => h.press(k as TopPress);
    if (from === "learn") fromLearn("top", press);
    else fromUs(press);
  };

  // Android's Back: the lesson, the reward, the page (over Learn, the Stage or Us), the Stage, Learn, then out.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (ask) {
          setAsk(null);
          return true;
        }
        if (owl) {
          owlRef.current?.close();
          return true;
        }
        if (lesson) {
          endLesson(false);
          return true;
        }
        if (level) {
          setLevel(null);
          void data.load();
          return true;
        }
        if (reward) {
          endReward();
          return true;
        }
        if (bell) {
          setBell(false);
          return true;
        }
        if (mate) {
          setMate(null);
          return true;
        }
        if (web && fam.current?.back()) return true;
        if (stage) {
          stageRef.current?.close();
          return true;
        }
        // Us: a status, a unit, a room, a chat or Members open closes first.
        if (tab === "us" && usRef.current?.back()) return true;
        if (tab !== "learn" && !lone) {
          setTab("learn");
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [tab, lone, reward, depth, pageLearn, lesson, level, usWeb, learnWeb, stage, mate, bell, owl, ask]), // eslint-disable-line react-hooks/exhaustive-deps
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

  const stageW = stage ? (me?.worlds.find((x) => x.unitId === stage.unitId) ?? null) : null;
  const web = overUs || overLearn || (tab === "learn" && pageLearn);
  // Online and studying (his words, 6 Dec 2026: "Online mean they are staying in the app. Studying mean they are inside
  // the [Level] or inside the map. They are learning something"): studying = a Level (the app's or the page's over a
  // Stage), a lesson, a Stage's own screen on the page (a video, its book) or a Stage's map, with that Stage's number;
  // study time = a Level, a lesson or a Stage's screen on the page. Over a Stage the app beats (the page's beat would
  // say "not in a Level" for its video); the page beats itself only for its other screens (a profile, Me, the Shop).
  const overStage = overLearn && learnWeb === "stage";
  const onMap = !!stageW && tab === "learn";
  const lessonNo = lesson ? (me?.worlds.find((x) => x.unitId === lesson.ask.unitId)?.no ?? null) : null;
  const studyNo = level ? level.w.no : lesson ? lessonNo : overStage ? pageNo : onMap && stageW ? stageW.no : null;
  const studying = !!level || !!lesson || overStage || onMap;
  const doing = !!level || !!lesson || overStage;
  const pageBeats = web && !overStage;
  useEffect(() => {
    setBeat({ token: beatToken, page: pageBeats, inLv: studying, st: studyNo, doing });
  }, [beatToken, pageBeats, studying, studyNo, doing]);
  useEffect(() => {
    if (ready) fam.current?.shown(pageBeats);
  }, [ready, pageBeats]);
  const askApi = useMemo(() => (beatToken ? usApi(beatToken) : null), [beatToken]);
  const bar = !lone && !lesson && !level && !owl && !ask && !stageW && !(web && deep) && !(tab === "us" && usDeep) && !mate && !bell;
  const offer = live.kind && !reward && !lesson && !level && !owl && !stageW && !(web && deep) ? live : null;
  const above = insets.bottom + (bar ? BAR_SPACE : 16);
  // ⚡ instant updates (ui/UpdateBar.tsx): restart by itself only with nothing open and nothing being written.
  const calm = !!offer && !web && !opening && !sheet && !mate && !bell && !usDeep && !usWriting && !usWeb && !learnWeb;
  useAutoStart(live, calm, () => prefs.set(BACK_TAB, tab));
  return (
    <View style={s.page}>
      <StatusBar style={web ? "light" : "dark"} />
      <View style={[StyleSheet.absoluteFill, tab !== "learn" && s.hidden]}>
        <HomePage
          {...data}
          kid={kid}
          bar={!lone}
          tools={tools}
          onTop={(k) => top(k, "learn")}
          onClass={() => setSheet("class")}
          onOpen={(w, from) => setStage({ unitId: w.unitId, from })}
          onAct={act}
          onLesson={(a) => void openLesson(a)}
          stamp={stamp}
          owl={me?.owl && !me.us ? { dot: me.owl.dot } : null}
          onOwl={() => setOwl(true)}
        />
      </View>
      {stageW && me && (
        // Over Learn while it is open (the page's screens go over it in their turn).
        <View style={[StyleSheet.absoluteFill, tab !== "learn" && s.hidden]}>
          <StageMap
            ref={stageRef}
            key={stageW.unitId}
            kid={kid}
            me={me}
            w={stageW}
            from={stage?.from ?? null}
            stamp={stamp}
            onAct={act}
            onLesson={(a) => void openLesson(a)}
            onStage={(unitId) => setStage({ unitId, from: null })}
            onTop={(k) => top(k, "learn")}
            onCoins={() => reloadSoon(0)}
            onClose={() => setStage(null)}
          />
        </View>
      )}
      {usSeen && (
        // Under the page's screen while one is open (so Us keeps its place in the list).
        <View style={[StyleSheet.absoluteFill, tab !== "us" && s.hidden]}>
          <ChatPage
            ref={(h) => {
              usRef.current = h;
              if (h && usNext.current) {
                usNext.current(h);
                usNext.current = null;
              }
            }}
            kid={kid}
            me={me}
            visible={tab === "us" && !overUs && !mate}
            bar={!lone}
            onWeb={(k, id, n) => (k === "mate" ? setMate({ id, board: null }) : fromUs((h) => h.openPage(k, id, n)))}
            onStage={(unitId) => {
              // A blurred question: its Stage on Learn, to finish that Level (5 Dec 2026).
              setTab("learn");
              setStage({ unitId, from: null });
            }}
            onTop={(k) => top(k, "us")}
            onPlay={playFromUs}
            onDeep={setUsDeep}
            onWriting={setUsWriting}
            onRead={() => reloadSoon(0)}
            onOwl={() => setOwl(true)}
          />
        </View>
      )}
      {raceSeen && (
        // Race (6 Dec 2026), under the page's screen while one is open (a profile, Me): it keeps its place in the list.
        <View style={[StyleSheet.absoluteFill, tab !== "race" && s.hidden]}>
          <LeaderboardPage
            ref={raceRef}
            kid={kid}
            me={me}
            visible={tab === "race" && !overUs && !mate}
            bar={!lone}
            onMate={(id, board) => setMate({ id, board: keptOk(board) ? board : null })}
            onTop={(k) => top(k, "race")}
          />
        </View>
      )}
      {mate && kid && (tab === "us" || tab === "race") && (
        <View style={StyleSheet.absoluteFill}>
          <MatePage
            key={mate.id}
            kid={kid}
            id={mate.id}
            board={mate.board}
            onBack={() => setMate(null)}
            onRoom={(rid) => {
              setMate(null);
              onUs((h) => h.chat(rid));
            }}
          />
        </View>
      )}
      {bell && kid && (
        <View style={StyleSheet.absoluteFill}>
          <BellPage
            kid={kid}
            me={me}
            onBack={() => setBell(false)}
            onBook={(unitId, n) => {
              setBell(false);
              // A teacher's answer: that Level's book (the page's, over the tab he is on).
              if (tab === "learn") fromLearn("stage", (h) => h.openPage("book", unitId, n));
              else fromUs((h) => h.openPage("book", unitId, n));
            }}
            onLine={(id) => {
              setBell(false);
              onUs((h) => h.line(id));
            }}
            onRead={() => reloadSoon(0)}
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
      {owl && (
        <View style={StyleSheet.absoluteFill}>
          <OwlTalkScreen
            ref={owlRef}
            kid={kid}
            onGo={(unitId, n, label) => {
              // ▶ Stage · Level: that Level (the app's own, else the page's); n = 0: the Stage's map.
              const w = me?.worlds.find((x) => x.unitId === unitId);
              if (!w) return;
              setTab("learn");
              if (n > 0) playLevel(w, label, n);
              else setStage({ unitId, from: null });
            }}
            onAsk={(unitId, n, q) => {
              // 🙋 his teacher: Us's own Ask sheet for that question (his photo, who sees it, the teacher); without
              // his key yet, that Level's book on the page, where the Ask help is too.
              const w = me?.worlds.find((x) => x.unitId === unitId);
              if (!w) return;
              if (beatToken) return setAsk({ w, n, q });
              const l = w.levels.find((x) => x.n === n);
              setTab("learn");
              act(w, { k: "book", n, label: l ? lvName(l) : String(n) });
            }}
            onClose={() => setOwl(false)}
            onSeen={() => reloadSoon(0)}
          />
        </View>
      )}
      {ask && askApi && (
        <AskSheet
          api={askApi}
          l={{ unitId: ask.w.unitId, no: ask.w.no, ta: ask.w.ta, n: ask.n, name: (() => { const l = ask.w.levels.find((x) => x.n === ask.n); return l ? lvName(l) : String(ask.n); })(), got: 0, max: 0 }}
          q={ask.q}
          onClose={() => setAsk(null)}
          onDone={(id) => {
            setAsk(null);
            onUs((h) => h.thread(id));
          }}
        />
      )}
      {bar && <TabBar tab={tab} us={!!me?.us} n={usCount(me?.chat, me?.owl)} onTab={go} />}
      {offer && <UpdateBar live={offer} bottom={above} />}
      <ToastHost bottom={above + (offer ? UPDATE_BAR_SPACE : 0)} />
      {sheet === "flame" && me && <FlameSheet me={me} cls={data.cls} onClose={() => setSheet(null)} onMe={() => top("me", tab === "us" ? "us" : tab === "race" ? "race" : "learn")} />}
      {sheet === "class" && (
        <ClassSheet
          cls={data.cls}
          tools={tools}
          onTools={() => {
            const on = !tools;
            prefs.set(TOOLS, on ? "on" : "off");
            setTools(on);
            feel.win();
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {level && kid && (
        <LevelScreen
          key={`${level.w.unitId}.${level.n}`}
          kid={kid}
          w={level.w}
          n={level.n}
          label={level.label}
          onChecked={onChecked}
          onWeb={() => {
            const l = level;
            setLevel(null);
            onStagePage(l.w, { k: "level", label: l.label });
          }}
          onClose={() => {
            setLevel(null);
            void data.load();
          }}
        />
      )}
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
