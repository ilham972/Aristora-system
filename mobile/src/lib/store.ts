// What the phone keeps (MMKV: fast, read in the same instant, no waiting on the first screen).
// - prefs: the phone's own settings and the list of children on it (never their keys: those are in the secure store).
// - each child his own store (aristora-family-app: everything kept on the phone is per child), so a parent's two
//   children never mix, and signing one out wipes only his.

import { createMMKV, type MMKV } from "react-native-mmkv";

let prefsStore: MMKV | null = null;
/** The phone's own settings. */
export const prefs = {
  getString: (k: string) => phone().getString(k),
  set: (k: string, v: string) => phone().set(k, v),
  remove: (k: string) => phone().remove(k),
};
function phone(): MMKV {
  prefsStore ??= createMMKV({ id: "aristora.phone" });
  return prefsStore;
}

const kidStores = new Map<string, MMKV>();
function kidStore(kidId: string): MMKV {
  let s = kidStores.get(kidId);
  if (!s) {
    s = createMMKV({ id: `aristora.kid.${kidId}` });
    kidStores.set(kidId, s);
  }
  return s;
}

/** Something kept for one child (his Home): read with one argument, write with two, `null` forgets it. */
export function keep<T>(kidId: string, key: string, value?: T | null): T | null {
  const s = kidStore(kidId);
  try {
    if (value === undefined) {
      const raw = s.getString(key);
      return raw ? (JSON.parse(raw) as T) : null;
    }
    if (value === null) s.remove(key);
    else s.set(key, JSON.stringify(value));
  } catch {
    /* nothing kept: still works, only slower */
  }
  return value ?? null;
}

/** A child leaves this phone: everything kept for him goes. */
export function forgetKid(kidId: string): void {
  try {
    kidStore(kidId).clearAll();
  } catch {
    /* already gone */
  }
  kidStores.delete(kidId);
}
