// A Stage's own reads (the family app's: family:road for the chests and classmates, familyVideos:stage, familyLessons:stage),
// drawn at once from what the phone kept for this child, then fresh; a chest opened (coins:roadChest). The server decides
// every state; the phone draws.

import { useCallback, useEffect, useRef, useState } from "react";
import type { FamilyRoad } from "../../../convex/family";
import { tokenOf } from "../lib/accounts";
import { mutation, query } from "../lib/net";
import { keep } from "../lib/store";
import { picSource } from "../chat/pics";
import type { StageLessons, StageVideos } from "./layout";

export type { FamilyRoad };
export type StageData = { road: FamilyRoad | null; videos: StageVideos | null; lessons: StageLessons | null };

export function useStageData(kidId: string, unitId: string, book: boolean): { data: StageData; reload: () => void } {
  const [data, setData] = useState<StageData>(() => ({
    road: keep<FamilyRoad>(kidId, `road.${unitId}`),
    videos: keep<StageVideos>(kidId, `vids.${unitId}`),
    lessons: keep<StageLessons>(kidId, `lessons.${unitId}`),
  }));
  const alive = useRef(true);
  const reload = useCallback(() => {
    if (!book) return;
    void tokenOf(kidId).then((token) => {
      if (!token) return;
      // Classmates' faces on the road come through the same call as Us's.
      picSource((keys) => query<Record<string, string>>("family:photos", { token, keys }));
      const one = <T,>(path: string, key: string, field: keyof StageData) =>
        query<T>(path, { token, unitId }).then(
          (x) => {
            keep(kidId, key, x);
            if (alive.current) setData((d) => ({ ...d, [field]: x }));
          },
          () => {},
        );
      void one<FamilyRoad>("family:road", `road.${unitId}`, "road");
      void one<StageVideos>("familyVideos:stage", `vids.${unitId}`, "videos");
      void one<StageLessons>("familyLessons:stage", `lessons.${unitId}`, "lessons");
    });
  }, [kidId, unitId, book]);
  useEffect(() => {
    alive.current = true;
    reload();
    return () => {
      alive.current = false;
    };
  }, [reload]);
  return { data, reload };
}

/** A road chest: its coins (the server checks it may open, and opens it once). */
export async function openChest(kidId: string, unitId: string, n: number): Promise<number> {
  const token = await tokenOf(kidId);
  if (!token) throw new Error("signed out");
  const r = await mutation<{ c: number }>("coins:roadChest", { token, unitId, n });
  return r.c;
}
