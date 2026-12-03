// Home's data for the child on screen (the family app's own calls: family:me, family:classes; family:hello once a day):
// drawn at once from what the phone kept, then fresh from the server, again when the app comes back to the screen and
// on a pull. The main screen holds it (the bar needs Us, Thread's count and the trial's lock from it too).

import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { noteAccount, removeAccount, tokenOf, type Account } from "../lib/accounts";
import { isSignedOut, mutation, NetError, problemWords, query } from "../lib/net";
import { markHome } from "../lib/speed";
import { keep } from "../lib/store";
import type { FamilyClasses, FamilyMe } from "../lib/today";

/** The family app says hello once a day (keeps this phone signed in: a phone unused for 120 days signs out). */
const HELLO_MS = 20 * 60 * 60_000;

export type HomeData = {
  me: FamilyMe | null;
  cls: FamilyClasses | null;
  busy: boolean;
  problem: string | null;
  load: () => Promise<void>;
};

export function useHome(kid: Account): HomeData {
  const router = useRouter();
  const [me, setMe] = useState<FamilyMe | null>(() => keep<FamilyMe>(kid.id, "me"));
  const [cls, setCls] = useState<FamilyClasses | null>(() => keep<FamilyClasses>(kid.id, "classes"));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) return;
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
  }, [kid.id, router]);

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
