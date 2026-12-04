// A lesson from the server (4 Dec 2026, convex/familyLessons.ts): for a child (his key), or the owner's Preview (its
// key from the T page's link). Asked as the Stage shows its stop (the page tells the app), so the lesson opens at once.

import type { LessonPlay } from "../../../convex/familyLessons";
import { query } from "../lib/net";

const KEEP_MS = 10 * 60_000;
const got = new Map<string, { at: number; p: Promise<LessonPlay | null> }>();

/** One lesson for this child (asked once in ten minutes; a failure is asked again next time). */
export function lessonFor(token: string, lessonId: string): Promise<LessonPlay | null> {
  const key = `${lessonId}`;
  const had = got.get(key);
  if (had && Date.now() - had.at < KEEP_MS) return had.p;
  const p = query<LessonPlay | null>("familyLessons:lesson", { token, lessonId });
  got.set(key, { at: Date.now(), p });
  p.catch(() => got.delete(key));
  return p;
}

/** The owner's Preview (never kept: he previews after every change). */
export const lessonLook = (p: string) => query<LessonPlay | null>("familyLessons:look", { p });

/** Forget what was kept (after a lesson, its stop's ✓ comes from the server again). */
export function forgetLessons(): void {
  got.clear();
}
