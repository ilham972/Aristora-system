// The app's main screen (Part A, 3 Dec 2026): the bottom bar over Home (native) and the family app's own screens for
// Learn, Us, Race and Thread (one WebView, src/web/Family.tsx), until each is made native. The WebView is made quietly
// two seconds after Home has drawn (so Learn opens at once), and stays for the rest of the visit.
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
import { Family, type FamilyHandle, type WebChildren, type WebTab } from "../web/Family";
import { Owl } from "../ui/Owl";
import { TabBar, type TabId } from "../ui/TabBar";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { Home } from "./Home";
import { useHome } from "./useHome";

/** How long after Home appears the family app's page is made in the background. */
const WARM_MS = 2000;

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
  const fam = useRef<FamilyHandle>(null);
  const making = useRef(false);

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

  const go = (t: TabId) => {
    setTab(t);
    if (t === "home") return;
    if (!kids) void makeWeb(t);
    else fam.current?.tab(t);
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
    void data.load();
  };

  // Android's Back: the reward first, then the page, then Home, then out.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (reward) {
          endReward();
          return true;
        }
        if (tab !== "home" && fam.current?.back()) return true;
        if (tab !== "home" && !lone) {
          setTab("home");
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [tab, lone, reward]), // eslint-disable-line react-hooks/exhaustive-deps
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

  const web = tab !== "home";
  return (
    <View style={s.page}>
      <StatusBar style="light" />
      <View style={[StyleSheet.absoluteFill, web && s.hidden]}>
        <Home {...data} kid={kid} bar={!lone} onLearn={() => go("learn")} />
      </View>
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
          />
        </View>
      )}
      {web && !ready && (
        <View style={[StyleSheet.absoluteFill, s.wait]} testID="web-wait">
          <Owl size={120} />
          <Txt w="semi" size={15} color={C.ink2}>
            Opening…
          </Txt>
        </View>
      )}
      {!lone && <TabBar tab={tab} us={!!me?.us} n={me?.chat ? me.chat.g + me.chat.d + (me.chat.h ?? 0) : 0} onTab={go} />}
      {reward && (
        <View style={StyleSheet.absoluteFill}>
          <RewardMoment plan={reward} onClose={endReward} />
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
