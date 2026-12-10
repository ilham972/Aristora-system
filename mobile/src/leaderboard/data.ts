// The race's reads (6 Dec 2026, Race native): family:board (every student of ARISTORA, from the server's race rows) kept
// per child, so the page draws at once and then the fresh one; and who is online now and who is studying: the app's one
// beat (lib/beat.ts), asked for the faces while the page is on the screen.

import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { tokenOf } from "../lib/accounts";
import { useOnlineNow } from "../lib/beat";
import { problemWords, query } from "../lib/net";
import { keep } from "../lib/store";
import { toast } from "../ui/Toast";
import { picSource } from "../chat/pics";
import { keptOk, type Board, type Live } from "./rules";

/** The race is read again when the page shows and its last read is older than this (a pull reads it at once). */
export const BOARD_MS = 30_000;

export type RaceData = {
  board: Board | null;
  err: string | null;
  busy: boolean;
  live: Live | null;
  /** The calls are ready (his key read): faces can be asked for. */
  ready: boolean;
  /** Read again: `force` at once (a pull), else only when the last read is older than `gap`. */
  load: (force: boolean, gap?: number) => void;
};

/**
 * The race for this child. `visible`: the page is on the screen (reads it, beats for the online faces). `xpEver`: his XP
 * ever as Learn knows it (family:me): when it differs from his row on the kept race (a Level checked, a teacher's marks),
 * the race is read again at once.
 */
/** The app is on the phone's screen (not in the background): only then does it beat (online = the app open in front). */
function useActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActive(s === "active"));
    return () => sub.remove();
  }, []);
  return active;
}

export function useRace(kidId: string, visible0: boolean, xpEver: number | null): RaceData {
  const active = useActive();
  const visible = visible0 && active;
  const [board, setBoard] = useState<Board | null>(() => {
    const k = keep<unknown>(kidId, "board");
    return keptOk(k) ? k : null;
  });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const live = useOnlineNow(visible);
  const [ready, setReady] = useState(false);
  const token = useRef<string | null>(null);
  const reading = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const withToken = useCallback(
    async (): Promise<string | null> => {
      if (token.current) return token.current;
      const t = await tokenOf(kidId);
      if (t) {
        token.current = t;
        // Classmates' faces come through the same call as Us's (his own, and the ones the teachers said OK to).
        picSource((keys) => query<Record<string, string>>("family:photos", { token: t, keys }));
        if (alive.current) setReady(true);
      }
      return t;
    },
    [kidId],
  );
  useEffect(() => {
    void withToken();
  }, [withToken]);

  const load = useCallback(
    (force: boolean, gap = BOARD_MS) => {
      if (reading.current) return;
      if (!force && Date.now() - (keep<number>(kidId, "boardAt") ?? 0) < gap) return;
      reading.current = true;
      setBusy(true);
      void withToken().then((t) => {
        if (!t) {
          reading.current = false;
          setBusy(false);
          return;
        }
        query<Board>("family:board", { token: t }).then(
          (x) => {
            reading.current = false;
            keep(kidId, "board", x);
            keep(kidId, "boardAt", Date.now());
            if (!alive.current) return;
            setBoard(x);
            setErr(null);
            setBusy(false);
          },
          (e) => {
            reading.current = false;
            if (!alive.current) return;
            setBusy(false);
            setErr(problemWords(e));
            if (force) toast(problemWords(e));
          },
        );
      });
    },
    [kidId, withToken],
  );

  // On the screen: read it (at most every 30 s), at once when his XP moved since the kept race.
  const mineEver = board ? (board.rows.find((r) => r.id === board.you)?.t ?? null) : null;
  useEffect(() => {
    if (!visible) return;
    const moved = xpEver !== null && mineEver !== null && xpEver !== mineEver;
    load(false, moved ? 5_000 : BOARD_MS);
  }, [visible, load, xpEver, mineEver]);

  return { board, err, busy, live, ready, load };
}
