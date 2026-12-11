// A function that stays the same object for a component's life and always calls the latest version (11 Dec 2026:
// Telegram's smoothness). Main hands such functions to its pages, so a page (memo) draws again only when what it shows
// changed, never for a new arrow function: Main's drawing at the end of a slide stays small.

import { useCallback, useRef } from "react";

export function useStable<A extends unknown[], R>(f: (...a: A) => R): (...a: A) => R {
  const latest = useRef(f);
  latest.current = f;
  return useCallback((...a: A) => latest.current(...a), []);
}
