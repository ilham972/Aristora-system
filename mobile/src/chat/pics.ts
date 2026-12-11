// Faces in the Us hub (the family app's pics.ts, native): a photo's key → its picture (a small data address the server
// makes, family:photos), kept on this phone so each comes from the server once. Shared by the children on the phone
// (the server sends only the faces a child may see: his own, and the ones the teachers said OK to); the newest 80 kept.

import { useEffect, useState } from "react";
import { createMMKV, type MMKV } from "react-native-mmkv";

const MAX = 80;
const KEY = "pics";
type Kept = Record<string, { u: string; t: number }>;

let store: MMKV | null = null;
let kept: Kept | null = null;
const listeners = new Set<() => void>();
const asking = new Set<string>();
let source: ((keys: string[]) => Promise<Record<string, string>>) | null = null;

function disk(): MMKV {
  store ??= createMMKV({ id: "aristora.pics" });
  return store;
}

function all(): Kept {
  if (kept) return kept;
  try {
    const x = JSON.parse(disk().getString(KEY) ?? "{}") as unknown;
    kept = x && typeof x === "object" ? (x as Kept) : {};
  } catch {
    kept = {};
  }
  return kept;
}

/** Where the faces come from: the child on screen's own call (the hub sets it). */
export function picSource(f: ((keys: string[]) => Promise<Record<string, string>>) | null): void {
  source = f;
}

/** The picture for a key, or null (his letter shows instead). */
export function picOf(key: string | null | undefined): string | null {
  return key ? (all()[key]?.u ?? null) : null;
}

function keepPics(got: [string, string][]) {
  if (!got.length) return;
  const k = all();
  for (const [key, url] of got) k[key] = { u: url, t: Date.now() };
  const keys = Object.keys(k);
  if (keys.length > MAX) for (const x of keys.sort((a, b) => k[a].t - k[b].t).slice(0, keys.length - MAX)) delete k[x];
  try {
    disk().set(KEY, JSON.stringify(k));
  } catch {
    /* kept in memory until the app closes */
  }
  for (const f of listeners) f();
}

/** Asks the server once for the faces this phone doesn't have yet (40 at a time). */
async function want(keys: (string | null | undefined)[]) {
  if (!source) return;
  const k = all();
  const need = [...new Set(keys.filter((x): x is string => !!x && !k[x] && !asking.has(x)))].slice(0, 40);
  if (!need.length) return;
  for (const x of need) asking.add(x);
  try {
    const got = await source(need);
    keepPics(Object.entries(got).filter(([, url]) => typeof url === "string" && url.startsWith("data:image/")));
  } catch {
    /* no signal: the letters stay until next time */
  } finally {
    for (const x of need) asking.delete(x);
  }
}

/** A screen that shows these faces: fetches the missing ones, and draws again when one arrives (the number: how many came). */
export function usePics(keys: (string | null | undefined)[]): number {
  const [n, bump] = useState(0);
  const sig = keys.filter(Boolean).join(",");
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    void want(keys);
    return () => {
      listeners.delete(f);
    };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return n;
}
