// This phone's post in the halls, and the desk's voice (1 Jan 2027, src/halls.tsx). A phone keeps its post: the teacher who
// moves taps the other one. The desk's phone says who goes into Room 1 ("Kumar, Room 1.") the moment a chair is free, on
// whatever page the manager is (she takes the fees meanwhile), so sending a student needs no tap and no look. Which phone is
// the desk's: the one that works there. One that only looks (the owner's, at home) says nothing, and a teacher who goes back to
// her own post after helping at the desk takes no voice with her (Hall 2 is an exam).

import { useEffect, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { HallSeat } from "../convex/halls";
import { POSTS, type Post } from "../convex/lib/halls";
import { joinNames } from "./announce";
import { withoutWork } from "./hallsData";
import { useQuery } from "./live";
import { ring } from "./sound";
import { now, previewing } from "./store";

const KEY = "aristora.hallPost";
/** A phone speaks for the desk so long after its last tap there (a sheet given, somebody signed in). */
const DESK_MS = 60 * 60_000;
/** Whoever tapped at a post this short a time ago works there: the next one on her pad is hers (src/halls.tsx, `hold`). */
const WORK_MS = 10 * 60_000;

/** This phone's post, and where its last tap was made. */
type Kept = { post: Post; did?: { post: Post; at: number } };
function load(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Kept | null;
    if (k && (POSTS as readonly string[]).includes(k.post)) return k;
  } catch {
    /* private mode */
  }
  return { post: "desk" };
}
let kept: Kept = load();
const listeners = new Set<() => void>();
/** This phone's post from now on. */
export const setHallPost = (post: Post): void => keep({ ...kept, post });
/** The Halls page opens at this post with him picked (Correction's way back to Room 2). */
let picked: string | null = null;
export function openHallsAt(post: Post, sid: string): void {
  picked = sid;
  workedAt(post);
}
/** Whom that page opens on, once. */
export const takePicked = (): string | null => {
  const sid = picked;
  picked = null;
  return sid;
};
/** Something was done at this post on this phone: at the desk, it speaks for the desk from now on; elsewhere, no longer. */
export const workedAt = (post: Post): void => keep({ post, did: { post, at: now() } });
const did = (post: Post, within: number): boolean => kept.did?.post === post && now() - kept.did.at < within;
/** Does she who holds this phone work at this post now? */
export const worksAt = (post: Post): boolean => did(post, WORK_MS);
function keep(k: Kept): void {
  kept = k;
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* private mode: for this visit */
  }
  for (const f of listeners) f();
}
export function useHallPost(): Kept {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  return kept;
}

/** The chime and a name or two take this long to be heard. */
const CALL_MS = 4_000;
/** "Kumar and Mala, Room 1.": loud, with the chime of a call. */
export const room1Phrase = (names: string[]): string => `${joinNames(names)}, Room 1.`;
export const callToRoom1 = (names: string[]): void => ring("call", room1Phrase(names));

/** Called so short a time ago that nobody may have said it: at the first look this is still news. */
const FRESH_MS = 45_000;
/** Who has just come in (by the stay: his place and since when), over many looks. At the first look only who came this minute. */
export function newcomers(seen: Set<string> | null, inside: readonly { sid: string; since: number; name: string }[], at: number): { seen: Set<string>; names: string[] } {
  const next = new Set(seen ?? []);
  const names: string[] = [];
  for (const r of inside) {
    const key = `${r.sid}:${r.since}`;
    if (seen ? !seen.has(key) : at - r.since < FRESH_MS) names.push(r.name);
    next.add(key);
  }
  return { seen: next, names };
}

/**
 * The desk's phone, on every page: says each name the app sends into Room 1. Returns how many sit without work (the number on
 * the Halls tab while she is elsewhere); 0 on any other phone, which reads nothing.
 */
export function useHallDesk(may: boolean): number {
  useHallPost();
  const on = may && did("desk", DESK_MS) && !previewing();
  const rows = useQuery<HallSeat[]>(api.halls.board, {}, !on);
  const seen = useRef<Set<string> | null>(null);
  const said = useRef<{ names: string[]; at: number }>({ names: [], at: 0 });
  useEffect(() => {
    if (!on || !rows) {
      seen.current = null;
      return;
    }
    const inside = rows.filter((x) => x.p === "room1");
    const r = newcomers(seen.current, inside, now());
    seen.current = r.seen;
    if (!r.names.length) return;
    // The second chair a moment after the first: its call would cut the first name off, so it says both.
    const cut = Date.now() - said.current.at < CALL_MS ? said.current.names.filter((n) => inside.some((x) => x.name === n) && !r.names.includes(n)) : [];
    said.current = { names: [...cut, ...r.names], at: Date.now() };
    callToRoom1(said.current.names);
  }, [rows, on]);
  return on && rows ? withoutWork(rows).length : 0;
}
