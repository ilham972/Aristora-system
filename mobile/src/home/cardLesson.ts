// The lesson before his Level now, for Learn's card (5 Dec 2026, his ask: "before each skill we have to show the lessons
// ... the lesson is not mandatory"). The card's START goes straight into his Level, so without this a student who only
// uses the card never meets a lesson. The Stage's lesson stops come from the same call and the same memory as its map
// (familyLessons:stage, kept as `lessons.<unit>`: stage/data.ts): drawn at once from what the phone kept, then fresh,
// asked again at most every two minutes for a Stage (the Convex free plan), and after a lesson ends (`stamp`).

import { useEffect, useState } from "react";
import { tokenOf } from "../lib/accounts";
import { query } from "../lib/net";
import { keep } from "../lib/store";
import type { World } from "../lib/today";
import type { StageLessons } from "../stage/layout";
import { lessonFor } from "../lesson/data";

const AGAIN_MS = 2 * 60_000;
const asked = new Map<string, number>();

/** A Stage's lesson stops for the card (only while the card can offer one: a Stage with START). */
export function useCardLessons(kidId: string, w: World | null, stamp: number): StageLessons | null {
  const unitId = w?.unitId ?? null;
  const on = !!w && w.book && w.open && w.phone && !w.pay && w.levels.some((l) => l.s === "play");
  const [got, setGot] = useState<{ unitId: string; ls: StageLessons | null } | null>(null);
  useEffect(() => {
    if (!unitId || !on) return;
    let alive = true;
    setGot({ unitId, ls: keep<StageLessons>(kidId, `lessons.${unitId}`) });
    const k = `${kidId}:${unitId}:${stamp}`;
    if (Date.now() - (asked.get(k) ?? 0) < AGAIN_MS) return;
    asked.set(k, Date.now());
    void tokenOf(kidId).then((token) => {
      if (!token) return;
      query<StageLessons>("familyLessons:stage", { token, unitId }).then(
        (x) => {
          keep(kidId, `lessons.${unitId}`, x);
          if (alive) setGot({ unitId, ls: x });
        },
        () => asked.delete(k),
      );
    });
    return () => {
      alive = false;
    };
  }, [kidId, unitId, on, stamp]);
  return got && got.unitId === unitId ? got.ls : null;
}

/** Ask for the lesson itself ahead, so a tap opens it at once (lesson/data.ts keeps it ten minutes). */
export function lessonAhead(kidId: string, id: string): void {
  void tokenOf(kidId).then((token) => {
    if (token) void lessonFor(token, id).catch(() => {});
  });
}
