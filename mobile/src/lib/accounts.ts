// The children on this phone (3 Nov 2026, his voice note: parents with two children switch between them), as on the
// family app (src/family/net.ts): each child one family key, made here and kept here (the server keeps its SHA-256).
// The keys live in the phone's secure store (encrypted by Android); the list without them in prefs, so the first screen
// can be drawn before any key is read.

import { getRandomBytes } from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { forgetKid, prefs } from "./store";

export type Account = {
  /** This phone's own name for the child: the prefix of everything kept for him. */
  id: string;
  name: string;
  grade?: number | null;
  index?: number | null;
};

const LIST = "accounts";
const CURRENT = "current";
/** Enough for any family; a phone isn't a class register. */
export const MAX_ACCOUNTS = 6;
const keyName = (id: string) => `aristora.token.${id}`;

/** Random bytes from the phone's secure generator, as base64url (the family app's randomKey). */
export function randomKey(bytes = 32): string {
  const b = getRandomBytes(bytes);
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let s = "";
  // base64url by hand: 3 bytes → 4 letters (no btoa needed, no padding).
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    const left = Math.min(3, b.length - i);
    s += abc[(n >> 18) & 63] + abc[(n >> 12) & 63] + (left > 1 ? abc[(n >> 6) & 63] : "") + (left > 2 ? abc[n & 63] : "");
  }
  return s;
}

function readList(): Account[] {
  try {
    const x = JSON.parse(prefs.getString(LIST) ?? "[]") as Account[];
    return Array.isArray(x) ? x.filter((a) => a && typeof a.id === "string") : [];
  } catch {
    return [];
  }
}

export const accounts = (): Account[] => readList();

export function current(): Account | null {
  const list = readList();
  const id = prefs.getString(CURRENT);
  return list.find((a) => a.id === id) ?? list[0] ?? null;
}

/** His key, from the secure store (null: none kept). */
export async function tokenOf(id: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(keyName(id));
  } catch {
    return null;
  }
}

/** A child joins this phone and is the one on screen. */
export async function addAccount(token: string, name: string): Promise<Account> {
  const a: Account = { id: randomKey(6), name };
  await SecureStore.setItemAsync(keyName(a.id), token);
  const list = readList();
  list.push(a);
  prefs.set(LIST, JSON.stringify(list));
  prefs.set(CURRENT, a.id);
  return a;
}

/** A child the family app's own screens added on this phone (Me → add): the app keeps him under the same id. */
export async function adoptAccount(a: { id: string; token: string; name: string }): Promise<void> {
  const list = readList();
  if (list.some((x) => x.id === a.id)) return;
  await SecureStore.setItemAsync(keyName(a.id), a.token);
  list.push({ id: a.id, name: a.name });
  prefs.set(LIST, JSON.stringify(list));
}

/** The child on screen. */
export function setCurrent(id: string): void {
  if (readList().some((a) => a.id === id)) prefs.set(CURRENT, id);
}

/** What the server says about him now (his name, grade, index): kept for the list of children. */
export function noteAccount(id: string, p: Partial<Pick<Account, "name" | "grade" | "index">>): void {
  const list = readList();
  const a = list.find((x) => x.id === id);
  if (!a || (a.name === p.name && a.grade === p.grade && a.index === p.index)) return;
  Object.assign(a, p);
  prefs.set(LIST, JSON.stringify(list));
}

/** A child leaves this phone: his key and everything kept for him. The next child (if any) is on screen. */
export async function removeAccount(id: string): Promise<Account | null> {
  const list = readList().filter((a) => a.id !== id);
  prefs.set(LIST, JSON.stringify(list));
  if (prefs.getString(CURRENT) === id) {
    if (list[0]) prefs.set(CURRENT, list[0].id);
    else prefs.remove(CURRENT);
  }
  forgetKid(id);
  try {
    await SecureStore.deleteItemAsync(keyName(id));
  } catch {
    /* already gone */
  }
  return current();
}
