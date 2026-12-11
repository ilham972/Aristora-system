// The app's main screen: the bar's four pages (his names, 10 Dec 2026: "I will say like homepage each time"), home
// (home/HomePage.tsx: Learn's map of Worlds and Stages, the home page since 5 Dec 2026), chat (chat/ChatPage.tsx: Us
// and Chats as one WhatsApp-style page since 8 Dec 2026), leaderboard (leaderboard/LeaderboardPage.tsx: the race,
// native since 6 Dec 2026) and profile (the family app's own Me inside the app, until he redesigns it; his face left
// the top row for the bar's last icon, 10 Dec 2026: "like a Telegram, YouTube, Instagram"). A tap on the bar slides the
// pages with its pill, same timing, same frame (main/tabMotion.tsx, his ask: "when the pill is moving, same speed the
// screen also moving"); every page stays laid out off the screen (the chat and leaderboard pages are made in the
// background soon after the home page draws), so a tap only moves what is there. A Stage opens natively over the home
// page (stage/StageMap.tsx: no bar). What is still the family app's own (a Level the app can't play yet, its book, a
// video, the certificate, the pay sheet, the Shop, feedback) is the page (one WebView, web/Family.tsx), shown over the
// native page that asked for it while it is open; its Back returns there. The WebView is made quietly two seconds after
// the home page draws and stays for the visit; out of sight it is not drawn at all (the page knows it is hidden).
// Back: the lesson, the reward, the page's own Back, the Stage, the home page, out of the app. A trial student (an
// online family that hasn't paid) has the home page only, as in the family app.

import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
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
import { barRoom, barTabs, TAB_ORDER, tabIndex, type TabId } from "../ui/barLook";
import { TabBar } from "../ui/TabBar";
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
import { ProfileCover } from "./ProfileCover";
import { moveTo, pillAt, TabSlot, useTabMotion } from "./tabMotion";
import { useHome } from "../home/useHome";

/** How long after the home page appears the family app's page is made in the background. */
const WARM_MS = 2000;
/** How long after the home page appears the chat and leaderboard pages are made, out of sight, ready for a tap. */
const READY_MS = 700;
/** A screen a native page asked the page for that never opened: the native page says so after this long. */
const PAGE_MISS_MS = 8000;
const TOOLS = "speed.tools";
/** The page to come back to after ⚡ restarted the app for an update (read once). */
const BACK_TAB = "live.tab";
/** A page kept by an app from before the new names (⚡ restarts into this code with the old app's word). */
const OLD_TAB: Record<string, TabId> = { learn: "home", us: "chat", race: "leaderboard" };

/** What the page shows over the home page: a top-row screen (the Shop, feedback), or a Stage's own (a Level...). */
type Over = "top" | "stage";

export function Main({ kid }: { kid: Account }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const data = useHome(kid);
  const me = data.me;
  const lone = !!me?.online && !!me?.trial;
  const [back] = useState<TabId>(() => {
    const t = prefs.getString(BACK_TAB);
    if (t) prefs.remove(BACK_TAB);
    const id = t ? (OLD_TAB[t] ?? t) : "home";
    return id === "chat" || id === "leaderboard" || id === "profile" ? id : "home";
  });
  const tabs = barTabs(!!me?.us);
  const motion = useTabMotion(back, Math.max(0, tabs.indexOf(back)));
  const [tab, setTab] = useState<TabId>(back);
  // The page whose slide last ended (the chat and leaderboard pages read the server once they are there).
  const [settled, setSettled] = useState<TabId>(back);
  const [kids, setKids] = useState<WebChildren | null>(null);
  const [start, setStart] = useState<WebTab>("learn");
  const [ready, setReady] = useState(false);
  const [reward, setReward] = useState<RewardPlan | null>(null);
  // A skill's lesson open over everything (4 Dec 2026): asked by its stop on the road.
  const [lesson, setLesson] = useState<{ ask: LessonAsk; play: LessonPlay | null; token: string | null } | null>(null);
  // A Level played natively (5 Dec 2026, part 1: docs/android.md "A Level, native"); one the app can't play yet opens on the page.
  const [level, setLevel] = useState<{ w: World; n: number; label: string } | null>(null);
  // How deep the page is (a Stage, a Level, a sheet over its tabs; Me).
  const [depth, setDepth] = useState<WebDepth>({ f: 0, sheet: false });
  // The page couldn't find what was asked: it shows its own screen instead, until another page.
  const [pageHome, setPageHome] = useState(false);
  const [opening, setOpening] = useState(false);
  // A Stage open natively over the home page (its picture flew from `from`); `stamp` = the page's screen over it closed.
  const [stage, setStage] = useState<{ unitId: string; from: Rect | null } | null>(null);
  const [stamp, setStamp] = useState(0);
  // The Stage whose own screen the page shows over the home page (a Level the app can't play yet, a video, its book): studying.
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
  // A classmate's profile, native (8 Dec 2026): over the chat or leaderboard page, Back returns there.
  const [mate, setMate] = useState<{ id: string; board: Board | null } | null>(null);
  // The bell, native (8 Dec 2026): over any page, Back returns there.
  const [bell, setBell] = useState(false);
  // The profile page (10 Dec 2026): each visit asks the page for Me again (`meVisit`); its cover stays until Me is drawn.
  const [meVisit, setMeVisit] = useState(0);
  const [meDrawn, setMeDrawn] = useState(false);
  // 💬 from a profile, a line from the bell, before the chat page was made: it opens once the page is there.
  const chatNext = useRef<((h: ChatPageHandle) => void) | null>(null);
  // The owl that talks (8 Dec 2026, owlTalk/): Aristoo's screen over everything, opened from its row on the chat page
  // (10 Dec 2026; the home page's button only while Us is closed).
  const [owl, setOwl] = useState(false);
  const owlRef = useRef<OwlTalkHandle>(null);
  // Its 🙋 after the hints: the chat page's own Ask sheet for that question over the app; sent, its thread opens there.
  const [ask, setAsk] = useState<{ w: World; n: number; q: number } | null>(null);
  const [tools, setTools] = useState(() => prefs.getString(TOOLS) === "on");
  // What the page shows over the home page (and whether it did open: its close brings the home page back).
  const [homeWeb, setHomeWebNow] = useState<Over | null>(null);
  const homeWebRef = useRef<Over | null>(null);
  const homeShown = useRef(false);
  // The chat and leaderboard pages: made soon after the home page draws (READY_MS), or at their first tap.
  const [chatSeen, setChatSeen] = useState(back === "chat");
  const [chatWriting, setChatWriting] = useState(false);
  // A room, a chat, Members or a status open over the chat page's list (no bar). The page's screens it opens (a Level's
  // book, the Shop) go over it (`sideWeb`).
  const [chatDeep, setChatDeep] = useState(false);
  const [boardSeen, setBoardSeen] = useState(back === "leaderboard");
  const boardRef = useRef<LeaderboardPageHandle>(null);
  const tabRef = useRef<TabId>(back);
  // A screen of the page over the chat or leaderboard page that asked for it; `sideShown` = it did open (its close brings
  // that page back).
  const [sideWeb, setSideWebNow] = useState(false);
  const sideWebRef = useRef(false);
  const sideShown = useRef(false);
  const miss = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatRef = useRef<ChatPageHandle>(null);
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
  // The chat and leaderboard pages, made out of sight while he looks at the home page: a tap only slides them in.
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWarm(true), READY_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!warm || lone) return;
    if (me?.us) setChatSeen(true);
    const t = setTimeout(() => setBoardSeen(true), 500);
    return () => clearTimeout(t);
  }, [warm, lone, me?.us]);

  // The page's layer has two jobs: the profile page (it slides with that page's place) or a screen over another page
  // (it stays put). It changes job only out of sight: to the profile page before that page's slide begins, back once a
  // slide away from it has ended; over another page it shows only while that page asked for a screen (`overOn`).
  const asProfile = useSharedValue(back === "profile" ? 1 : 0);
  const overOn = useSharedValue(0);
  /** A slide ended (or a jump): the page is there. */
  const onSettled = useCallback(
    (i: number) => {
      const t = TAB_ORDER[i] ?? "home";
      if (t !== "profile") asProfile.set(0);
      setSettled(t);
    },
    [asProfile],
  );
  /** Shows a page: sliding with the pill (a tap on the bar, Back), or at once (something opens over it right away). */
  const switchTab = (t: TabId, animate: boolean) => {
    if (t === tabRef.current) return;
    if (t === "profile") asProfile.set(1);
    moveTo(motion, t, tabs.indexOf(t), animate, onSettled);
    if (t === "chat") setChatSeen(true);
    if (t === "leaderboard") setBoardSeen(true);
    if (t === "profile") {
      setMeDrawn(false);
      setMeVisit((n) => n + 1);
    }
    tabRef.current = t;
    setTab(t);
    setPageHome(false);
  };
  useEffect(() => {
    if (lone) switchTab("home", false);
  }, [lone]); // eslint-disable-line react-hooks/exhaustive-deps
  // The bar's pages changed (the owner opened Us: the chat page came): the pill to its page's new place.
  const tabsKey = tabs.join(",");
  useEffect(() => {
    const k = tabs.indexOf(tabRef.current);
    if (k >= 0) pillAt(motion, k);
  }, [tabsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const deep = depth.f > 0 || depth.sheet;
  // A screen of the page over the native page that asked for it (Me is the profile page of its own since 10 Dec 2026).
  const overSide = (tab === "chat" || tab === "leaderboard") && sideWeb && deep;
  const overHome = tab === "home" && homeWeb !== null && (homeWeb === "stage" ? depth.f >= 2 || depth.sheet : deep);
  const pageOver = overSide || overHome || (tab === "home" && pageHome);
  const onProfile = tab === "profile";
  const web = pageOver || onProfile;
  // The page stays laid out while the profile page slides away (it slides with it), then rests out of sight.
  const webOn = web || settled === "profile";
  const setSideWeb = (v: boolean) => {
    sideWebRef.current = v;
    setSideWebNow(v);
  };
  const setHomeWeb = (v: Over | null) => {
    homeWebRef.current = v;
    setHomeWebNow(v);
  };
  const go = (t: TabId) => {
    // A trial student has the home page only (the top row's 💎 would otherwise open the leaderboard).
    if (lone && t !== "home") return;
    if (t === tab) {
      // The home page again: a screen of the page over it closes; the page's own Learn (after a miss) leaves for the app's.
      if (t === "home") {
        if (pageHome) {
          setPageHome(false);
          fam.current?.tab("learn");
        } else if (overHome) fam.current?.back();
        return;
      }
      feel.tap();
      // The chat or leaderboard page again: the page's screen over it closes, else its own top (the chat page: what is
      // open over its list closes first). The profile page again: Me to its top.
      if (t === "profile") return fam.current?.meTop();
      if (overSide) return void fam.current?.back();
      if (t === "chat") chatRef.current?.top();
      else boardRef.current?.top();
      return;
    }
    switchTab(t, true);
  };
  // Away from a native page: the screen it asked for is forgotten.
  useEffect(() => {
    sideWebRef.current = false;
    sideShown.current = false;
    setSideWebNow(false);
    if (tab !== "home") {
      homeWebRef.current = null;
      homeShown.current = false;
      setHomeWebNow(null);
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
  // The profile page: the page's own Me, asked at every visit (the page made first if it wasn't yet).
  useEffect(() => {
    if (!onProfile) return;
    if (!kids) return void makeWeb("learn");
    if (ready) fam.current?.openMe();
  }, [onProfile, meVisit, kids, ready, makeWeb]);
  // Never his profile page hidden for good behind its cover (a page that never says "me"): it goes after 6 s anyway.
  useEffect(() => {
    if (!onProfile || meDrawn || !ready) return;
    const t = setTimeout(() => setMeDrawn(true), 6000);
    return () => clearTimeout(t);
  }, [onProfile, meDrawn, ready, meVisit]);
  // The page's own Us keeps, once per child: the native chat page carries on from them (the guide seen, his 👏).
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

  /** The chat or leaderboard page opens one of the page's own screens over itself: a Level's book, the Shop, feedback. */
  const fromSide = (f: (h: FamilyHandle) => void) => {
    setSideWeb(true);
    sideShown.current = false;
    inPage((h) => {
      f(h);
      watchMiss(
        () => sideShown.current || !sideWebRef.current,
        () => setSideWeb(false),
      );
    });
  };
  /** The home page opens one of the page's own screens over itself (a top-row screen, or a Stage's own: a Level, a book...). */
  const fromHome = (kind: Over, f: (h: FamilyHandle) => void) => {
    setHomeWeb(kind);
    homeShown.current = false;
    inPage((h) => {
      f(h);
      watchMiss(
        () => homeShown.current || homeWebRef.current === null,
        () => setHomeWeb(null),
      );
    });
  };
  /** A Stage's own button on the page (its Level's START, a video, Redo, the certificate, pay). */
  const onStagePage = (w: World, d: StageDo) => {
    setPageNo(w.no);
    fromHome("stage", (h) => h.stage(stageLabel(w), w.ta, d));
  };

  /** ▶ Continue from the chat page: his next Level (the page's Learn Continue), shown over the home page. */
  const playFromChat = () => {
    switchTab("home", false);
    setPageHome(false);
    setPageNo(null);
    fromHome("stage", (h) => h.play());
  };

  /** The chat page, then something on it (a chat from a profile, a line from the bell, a new question's thread). */
  const onChat = (f: (h: ChatPageHandle) => void) => {
    switchTab("chat", false);
    if (chatRef.current) f(chatRef.current);
    else chatNext.current = f;
  };

  const reloadSoon = (gap: number) => {
    if (Date.now() - loadedAt.current > gap) {
      loadedAt.current = Date.now();
      void data.load();
    }
  };
  const onDepth = (d: WebDepth) => {
    const was = depthRef.current;
    depthRef.current = d;
    setDepth(d);
    const atTabs = d.f === 0 && !d.sheet;
    // Me gone from the page (not just a screen of Me over it): its cover comes back at the next visit.
    if (!d.me && atTabs) setMeDrawn(false);
    // The profile page: Me left by the page itself (the only way: his place in the race, the page's own race tab): the
    // app's leaderboard page, as he asked for.
    if (tabRef.current === "profile" && was.me && !d.me && atTabs) {
      switchTab("leaderboard", true);
      return;
    }
    if (sideWebRef.current) {
      if (!atTabs) {
        sideShown.current = true;
      } else if (sideShown.current) {
        // Back on the chat or leaderboard page: what the screen may have changed (his answer, the bell read, a coin spent).
        setSideWeb(false);
        sideShown.current = false;
        if (tabRef.current === "leaderboard") boardRef.current?.cameBack();
        else chatRef.current?.cameBack();
        reloadSoon(10_000);
        return;
      }
    }
    const lw = homeWebRef.current;
    if (lw) {
      const open = lw === "stage" ? d.f >= 2 || d.sheet : !atTabs;
      if (settle.current) clearTimeout(settle.current);
      settle.current = null;
      if (open) {
        homeShown.current = true;
      } else if (homeShown.current) {
        // Back on the home page (or the Stage), once the page has settled (a video's START goes on to its Level): the
        // page's own Stage screen under it is closed too, out of sight; what the screen changed (a Level played, a photo
        // sent) is read again.
        settle.current = setTimeout(() => {
          settle.current = null;
          const x = depthRef.current;
          if (lw === "stage" ? x.f >= 2 || x.sheet : x.f > 0 || x.sheet) return;
          setHomeWeb(null);
          homeShown.current = false;
          if (lw === "stage" && x.f === 1) fam.current?.back();
          setStamp((n) => n + 1);
          reloadSoon(5_000);
        }, 350);
      }
    }
  };

  /** A Level checked in the page: the app's own reward, from the server's answer and what the home page knew just before. */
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

  /** START on a Level (the home page's card, the map's sheet, a lesson's end): the app's own Level, else the page's. */
  const playLevel = (w: World, label: string, n?: number) => {
    const l = (n !== undefined ? w.levels.find((x) => x.n === n) : undefined) ?? w.levels.find((x) => String(x.nm ?? x.d ?? x.n) === label) ?? w.levels.find((x) => x.s === "play");
    if (!l) return onStagePage(w, { k: "level", label });
    setLevel({ w, n: l.n, label: String(l.nm ?? l.d ?? l.n) });
  };

  /** The card's button on the home page, or a Stage's own (its sheet, its notes). */
  const act = (w: World, a: Act | StageAct) => {
    switch (a.k) {
      case "start":
        return playLevel(w, a.label, "n" in a ? a.n : undefined);
      case "book":
        setPageNo(w.no);
        return fromHome("stage", (h) => h.openPage("book", w.unitId, a.n));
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
  const top = (k: TopKey, from: "home" | "chat" | "leaderboard") => {
    if (k === "flame") return setSheet("flame");
    // His face (on the chat page) or his own row (the leaderboard): the profile page.
    if (k === "me") return go("profile");
    // 💎 XP: the leaderboard (on the leaderboard itself: its top).
    if (k === "xp") return from === "leaderboard" ? boardRef.current?.top() : go("leaderboard");
    // 🔔 The bell, native (8 Dec 2026).
    if (k === "bell") {
      feel.tap();
      return setBell(true);
    }
    const press = (h: FamilyHandle) => h.press(k as TopPress);
    if (from === "home") fromHome("top", press);
    else fromSide(press);
  };

  // Android's Back: the lesson, the reward, the page's own screen (over a page or over Me), the Stage, the home page, out.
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
        // The chat page: a status, a unit, a room, a chat or Members open closes first.
        if (tab === "chat" && chatRef.current?.back()) return true;
        if (tab !== "home" && !lone) {
          switchTab("home", true);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [tab, lone, reward, depth, pageHome, lesson, level, sideWeb, homeWeb, stage, mate, bell, owl, ask, tabs]), // eslint-disable-line react-hooks/exhaustive-deps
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
  // Online and studying (his words, 6 Dec 2026: "Online mean they are staying in the app. Studying mean they are inside
  // the [Level] or inside the map. They are learning something"): studying = a Level (the app's or the page's over a
  // Stage), a lesson, a Stage's own screen on the page (a video, its book) or a Stage's map, with that Stage's number;
  // study time = a Level, a lesson or a Stage's screen on the page. Over a Stage the app beats (the page's beat would
  // say "not in a Level" for its video); the page beats itself only for its other screens (Me, the Shop).
  const overStage = overHome && homeWeb === "stage";
  const onMap = !!stageW && tab === "home";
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
  const bar = !lone && !lesson && !level && !owl && !ask && !stageW && !(web && deep) && !(tab === "chat" && chatDeep) && !mate && !bell;
  const offer = live.kind && !reward && !lesson && !level && !owl && !stageW && !(web && deep) ? live : null;
  const above = bar ? barRoom(insets.bottom) : insets.bottom + 16;
  // ⚡ instant updates (ui/UpdateBar.tsx): restart by itself only with nothing open and nothing being written.
  const calm = !!offer && !web && !opening && !sheet && !mate && !bell && !chatDeep && !chatWriting && !sideWeb && !homeWeb;
  useAutoStart(live, calm, () => prefs.set(BACK_TAB, tab));
  // The page's layer follows the profile page's place while that page is on the screen or sliding; over the other pages
  // (a Level's book, the Shop) it sits still.
  const meOff = motion.off[tabIndex("profile")];
  useEffect(() => {
    overOn.set(pageOver ? 1 : 0);
  }, [pageOver, overOn]);
  const webSlide = useAnimatedStyle(() => {
    if (asProfile.get() === 1) {
      const x = meOff.get();
      return { opacity: Math.abs(x) >= 0.999 ? 0 : 1, transform: [{ translateX: x * width }] };
    }
    return { opacity: overOn.get(), transform: [{ translateX: 0 }] };
  });
  return (
    <View style={s.page}>
      <StatusBar style={web ? "light" : "dark"} />
      <TabSlot m={motion} id="home" width={width} active={tab === "home"}>
        <HomePage
          {...data}
          kid={kid}
          bar={!lone}
          tools={tools}
          onTop={(k) => top(k, "home")}
          onClass={() => setSheet("class")}
          onOpen={(w, from) => setStage({ unitId: w.unitId, from })}
          onAct={act}
          onLesson={(a) => void openLesson(a)}
          stamp={stamp}
          owl={me?.owl && !me.us ? { dot: me.owl.dot } : null}
          onOwl={() => setOwl(true)}
        />
        {stageW && me && (
          // Over the home page while it is open (the page's screens go over it in their turn).
          <View style={StyleSheet.absoluteFill}>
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
              onTop={(k) => top(k, "home")}
              onCoins={() => reloadSoon(0)}
              onClose={() => setStage(null)}
            />
          </View>
        )}
      </TabSlot>
      {chatSeen && (
        // Under the page's screen while one is open (so the chat page keeps its place in the list).
        <TabSlot m={motion} id="chat" width={width} active={tab === "chat"}>
          <ChatPage
            ref={(h) => {
              chatRef.current = h;
              if (h && chatNext.current) {
                chatNext.current(h);
                chatNext.current = null;
              }
            }}
            kid={kid}
            me={me}
            visible={tab === "chat" && settled === "chat" && !overSide && !mate}
            bar={!lone}
            onWeb={(k, id, n) => (k === "mate" ? setMate({ id, board: null }) : fromSide((h) => h.openPage(k, id, n)))}
            onStage={(unitId) => {
              // A blurred question: its Stage on the home page, to finish that Level (5 Dec 2026).
              switchTab("home", false);
              setStage({ unitId, from: null });
            }}
            onTop={(k) => top(k, "chat")}
            onPlay={playFromChat}
            onDeep={setChatDeep}
            onWriting={setChatWriting}
            onRead={() => reloadSoon(0)}
            onOwl={() => setOwl(true)}
          />
        </TabSlot>
      )}
      {boardSeen && (
        // The leaderboard (6 Dec 2026), under the page's screen while one is open: it keeps its place in the list.
        <TabSlot m={motion} id="leaderboard" width={width} active={tab === "leaderboard"}>
          <LeaderboardPage
            ref={boardRef}
            kid={kid}
            me={me}
            visible={tab === "leaderboard" && settled === "leaderboard" && !overSide && !mate}
            bar={!lone}
            onMate={(id, board) => setMate({ id, board: keptOk(board) ? board : null })}
            onTop={(k) => top(k, "leaderboard")}
          />
        </TabSlot>
      )}
      {mate && kid && (tab === "chat" || tab === "leaderboard") && (
        <View style={StyleSheet.absoluteFill}>
          <MatePage
            key={mate.id}
            kid={kid}
            id={mate.id}
            board={mate.board}
            onBack={() => setMate(null)}
            onRoom={(rid) => {
              setMate(null);
              onChat((h) => h.chat(rid));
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
              // A teacher's answer: that Level's book (the page's, over the page he is on).
              if (tab === "chat" || tab === "leaderboard") fromSide((h) => h.openPage("book", unitId, n));
              else {
                switchTab("home", false);
                fromHome("stage", (h) => h.openPage("book", unitId, n));
              }
            }}
            onLine={(id) => {
              setBell(false);
              onChat((h) => h.line(id));
            }}
            onRead={() => reloadSoon(0)}
          />
        </View>
      )}
      <Animated.View
        style={[StyleSheet.absoluteFill, webSlide, !webOn && s.hidden]}
        pointerEvents={webOn ? "auto" : "none"}
        importantForAccessibility={webOn ? "auto" : "no-hide-descendants"}
      >
        {kids && (
          <Family
            ref={fam}
            kids={kids}
            edges={{ top: insets.top, bottom: insets.bottom }}
            start={start}
            visible={webOn}
            onChildren={(c) => void onChildren(c)}
            onChecked={onChecked}
            onLoaded={() => setReady(true)}
            onDepth={onDepth}
            onMiss={() => setPageHome(true)}
            onLesson={(a) => void openLesson(a)}
            onLessons={lessonsAhead}
            onUsKeeps={(k) => adoptUsKeeps(kid.id, k)}
            onMe={() => setMeDrawn(true)}
          />
        )}
        {(onProfile || settled === "profile") && <ProfileCover me={me} name={kid.name} drawn={meDrawn && !!kids && ready} />}
      </Animated.View>
      {(pageOver || opening) && !ready && (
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
              switchTab("home", false);
              if (n > 0) playLevel(w, label, n);
              else setStage({ unitId, from: null });
            }}
            onAsk={(unitId, n, q) => {
              // 🙋 his teacher: the chat page's own Ask sheet for that question (his photo, who sees it, the teacher);
              // without his key yet, that Level's book on the page, where the Ask help is too.
              const w = me?.worlds.find((x) => x.unitId === unitId);
              if (!w) return;
              if (beatToken) return setAsk({ w, n, q });
              const l = w.levels.find((x) => x.n === n);
              switchTab("home", false);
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
            onChat((h) => h.thread(id));
          }}
        />
      )}
      {bar && <TabBar tab={tab} tabs={tabs} count={usCount(me?.chat, me?.owl)} pic={me?.photo?.key} name={me?.name ?? kid.name} m={motion} onTab={go} />}
      {offer && <UpdateBar live={offer} bottom={above} />}
      <ToastHost bottom={above + (offer ? UPDATE_BAR_SPACE : 0)} />
      {sheet === "flame" && me && <FlameSheet me={me} cls={data.cls} onClose={() => setSheet(null)} onMe={() => top("me", tab === "chat" ? "chat" : tab === "leaderboard" ? "leaderboard" : "home")} />}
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
