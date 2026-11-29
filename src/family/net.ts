// The family app's only line to the server: Convex's plain HTTP API (no client library: the app stays tiny).
// Tests swap in the fake backend through window.__ARISTORA_TEST_BACKEND__ (the real app never sets it).
// Also the children on this phone (3 Nov 2026, his voice note: parents with two children switch between them): one
// family token per child, and everything else kept on the phone is kept per child (keep()).

declare const __CONVEX_URL__: string;

type TestBackend = {
  mutation(name: string, args: unknown): Promise<unknown>;
  query?(name: string, args: unknown): Promise<unknown>;
  action?(name: string, args: unknown): Promise<unknown>;
  /** Tests: keep a photo in the fake backend's storage (the real phone posts it to Convex). */
  upload?(blob: Blob): Promise<string>;
};
/** The fake server in tests (never in the real app). */
export const testBackend = (globalThis as { __ARISTORA_TEST_BACKEND__?: TestBackend }).__ARISTORA_TEST_BACKEND__;

/** A failed call: `offline` = no answer from the server (no signal); else the server's words. */
export class NetError extends Error {
  constructor(
    message: string,
    readonly offline = false,
  ) {
    super(message);
  }
}

/** The words a signed-out family phone gets (convex/lib/auth.ts FAMILY_SIGNED_OUT). */
export const isSignedOut = (e: unknown) => e instanceof NetError && /signed out of ARISTORA/.test(e.message);
/** The words an online student's closed app gets (convex/lib/auth.ts ONLINE_CLOSED, 29 Nov 2026). */
export const isClosed = (e: unknown) => e instanceof NetError && /app பூட்டப்பட்டுள்ளது/.test(e.message);

export function words(e: unknown): string {
  const data = (e as { data?: unknown })?.data;
  if (typeof data === "string") return data;
  const m = String((e as Error)?.message ?? e);
  const uncaught = /(?:ConvexError|Error): (.+?)(?:\n|$)/.exec(m);
  return uncaught ? uncaught[1] : m;
}

let sending = 0;
/** A change or a photo on its way to the server: the update check never loads the page again under it. */
export const sendingNow = () => sending > 0;

// The owner's Preview (5 Nov 2026, convex/preview.ts; src/family/preview.tsx): his teachers' sign-in on the class
// system's address, and only these reads go out, with one change of his own: a question's free marks (out of the
// syllabus, `preview:setFree`). Nothing else is ever sent (no Check, no photo, no seen), and what the level screen
// keeps on the phone is kept apart from any child's.
let look: string | null = null;
const LOOK: Record<string, string> = { "family:level": "preview:level", "family:questions": "preview:questions", "preview:unit": "preview:unit" };
const LOOK_CHANGES = new Set(["preview:setFree"]);
/** Preview with this teachers' sign-in (the owner's). */
export function lookWith(t: string): void {
  look = t;
}

// The class app's Us tab (7 Nov 2026, src/family/staff.tsx): the family app's own Us and Race screens with a teacher's
// sign-in (the class system's, kept on its own address). Only these reads and changes go out (a phone's name for it →
// the teachers' one: a post opened, a reply, a photo's address); anything else a screen asks is refused here, before
// the server refuses it too.
let staff: string | null = null;
const STAFF: Record<string, string> = {
  "us:board": "us:board",
  "family:board": "us:race",
  "family:mate": "us:mate",
  "family:photos": "us:pics",
  "us:thread": "us:tthread",
  // 8 Nov 2026: who reacted; the groups and private chats, the Members page, the owner's view of every chat.
  "us:reactors": "us:treactors",
  "chat:rooms": "chat:trooms",
  "chat:room": "chat:troom",
  "chat:reactors": "chat:treactors",
  "chat:people": "chat:tpeople",
  "chat:tall": "chat:tall",
  "chat:tgroupInfo": "chat:tgroupInfo",
  // 12 Nov 2026, online explanations: the teachers' queue, a thread's question with its key.
  "help:tlist": "help:tlist",
  "help:question": "help:tquestion",
  // 21 Nov 2026: the + in a thread's header (who can come in).
  "help:addableFor": "help:taddable",
  "ai:teachState": "ai:teachState",
};
const STAFF_CHANGES: Record<string, string> = {
  "us:tclap": "us:tclap",
  "us:shout": "us:shout",
  "us:post": "us:post",
  "us:pin": "us:pin",
  "us:remove": "us:remove",
  "us:mark": "us:mark",
  "us:drop": "us:drop",
  "us:unflag": "us:unflag",
  "us:reply": "us:treply",
  "family:photoUrl": "us:photoUrl",
  // The talk (8 Nov 2026): her comment, her 👏 on a message, her correction, a 💡 post shown (or not).
  "us:comment": "us:tcomment",
  "us:like": "us:tlike",
  "us:fix": "us:fix",
  "us:approve": "us:approve",
  // 8 Nov 2026: her photo; a wrong answer asked again without the name ("find the mistake").
  "us:setMyPhoto": "us:setMyPhoto",
  "us:dropMyPhoto": "us:dropMyPhoto",
  "us:spot": "us:spot",
  // 8 Nov 2026: reactions; groups and private chats (her own; groups with the Community tick; removing any message).
  "us:react": "us:treact",
  "chat:send": "chat:tsend",
  "chat:read": "chat:tread",
  "chat:react": "chat:treact",
  "chat:dm": "chat:tdm",
  "chat:tdrop": "chat:tdrop",
  "chat:tkeep": "chat:tkeep",
  "chat:tgroup": "chat:tgroup",
  "chat:tgroupDrop": "chat:tgroupDrop",
  // 12 Nov 2026, online explanations: Explained, Not now, sent to another teacher, a name or a photo hidden.
  "help:tdone": "help:tdone",
  "help:tskip": "help:tskip",
  "help:tpass": "help:tpass",
  "help:thide": "help:thide",
  // 13 Nov 2026: her 📷 Ask for his photo (never automatic any more).
  "help:tphoto": "help:tphoto",
  // 15 Nov 2026: her 🤖 AI explain in a thread.
  "ai:explain": "ai:explain",
  // 21 Nov 2026: a student added to a thread from its header's +.
  "help:add": "help:tadd",
};
/** The class app's Us tab with this teacher's sign-in. */
export function staffWith(t: string): void {
  staff = t;
}

export async function call(kind: "query" | "mutation" | "action", path: string, args: Record<string, unknown>): Promise<unknown> {
  if (kind === "action" && (staff !== null || look !== null)) throw new NetError("Preview: only looking, nothing is sent.");
  if (staff !== null) {
    const map = kind === "query" ? STAFF : STAFF_CHANGES;
    const to = Object.prototype.hasOwnProperty.call(map, path) ? map[path] : undefined;
    if (!to) throw new NetError("This is the students' side: teachers can't do it here.");
    if (kind === "query") return ask("query", to, { ...args, token: staff });
    sending++;
    try {
      return await ask("mutation", to, { ...args, token: staff });
    } finally {
      sending--;
    }
  }
  if (look !== null) {
    if (kind === "mutation" && LOOK_CHANGES.has(path)) return await ask("mutation", path, { ...args, token: look });
    const to = kind === "query" ? LOOK[path] : undefined;
    if (!to) throw new NetError("Preview: only looking, nothing is sent.");
    return ask("query", to, { ...args, token: look });
  }
  if (kind === "query") return ask(kind, path, args);
  sending++;
  try {
    return await ask(kind, path, args);
  } finally {
    sending--;
  }
}

/** How long a read waits for the server's answer to start before it is asked again. */
export const QUERY_WAIT_MS = 12_000;

async function ask(kind: "query" | "mutation" | "action", path: string, args: Record<string, unknown>): Promise<unknown> {
  if (testBackend) {
    try {
      if (kind === "action") return await testBackend.action!(path, args);
      return kind === "mutation" || !testBackend.query ? await testBackend.mutation(path, args) : await testBackend.query(path, args);
    } catch (e) {
      throw new NetError(words(e));
    }
  }
  let res: Response;
  // A read that gets no answer at all gives up and is asked again by its screen (15 Nov 2026, his screenshot: a thread
  // left on the thinking owl on weak mobile data; a stuck request is held by the phone for minutes). Only until the
  // answer starts: a slow but moving answer is never cut. A change is never cut (it may have happened).
  const stop = kind === "query" && typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = stop ? window.setTimeout(() => stop.abort(), QUERY_WAIT_MS) : 0;
  try {
    res = await fetch(`${__CONVEX_URL__}/api/${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, args, format: "json" }),
      ...(stop ? { signal: stop.signal } : {}),
    });
  } catch {
    throw new NetError("offline", true);
  } finally {
    if (timer) window.clearTimeout(timer);
  }
  const j = (await res.json().catch(() => null)) as { status?: string; value?: unknown; errorMessage?: string; errorData?: unknown } | null;
  if (!j) throw new NetError("offline", true);
  if (j.status === "success") return j.value;
  throw new NetError(typeof j.errorData === "string" ? j.errorData : words({ message: j.errorMessage }));
}

/** Random bytes from the phone's secure generator, as base64url. */
export function randomKey(bytes = 32): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function phoneLabel(): string {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Macintosh/.test(ua) ? "Mac" : "Computer";
}

// ---- The children on this phone. Each is one family key, made here and kept here (the server keeps its SHA-256). ----

export type Account = {
  /** This phone's own name for the child: the prefix of everything kept for him. */
  id: string;
  token: string;
  name: string;
  grade?: number | null;
  index?: number | null;
  /** His photo's key (pics.ts): the list of children shows his face. */
  pic?: string | null;
};

const ACCOUNTS = "aristora.family.accounts";
const CURRENT = "aristora.family.current";
/** Before 3 Nov 2026 a phone held one child: his key was here (and his things straight under aristora.family.). */
const OLD_TOKEN = "aristora.family.token";
/** Enough for any family; a phone isn't a class register. */
export const MAX_ACCOUNTS = 6;

function ls(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function readList(): Account[] {
  try {
    const x = JSON.parse(ls()?.getItem(ACCOUNTS) ?? "[]") as Account[];
    return Array.isArray(x) ? x.filter((a) => a && typeof a.token === "string" && typeof a.id === "string") : [];
  } catch {
    return [];
  }
}

let list: Account[] = [];
let currentId: string | null = null;

function save() {
  try {
    ls()?.setItem(ACCOUNTS, JSON.stringify(list));
    if (currentId) ls()?.setItem(CURRENT, currentId);
    else ls()?.removeItem(CURRENT);
  } catch {
    /* private mode: kept until the page closes */
  }
}

/** A phone from before: its one child becomes the first account, with everything kept for him. */
function migrate() {
  const store = ls();
  const old = store?.getItem(OLD_TOKEN);
  if (!store || !old) return;
  const id = randomKey(6);
  let name = "";
  const moves: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && /^aristora\.family\.(me|hello|draft\..+|form\..+)$/.test(k)) moves.push(k);
  }
  for (const k of moves) {
    const v = store.getItem(k);
    if (v === null) continue;
    if (k === "aristora.family.me") name = (JSON.parse(v) as { name?: string } | null)?.name ?? "";
    store.setItem(`aristora.family.${id}.${k.slice("aristora.family.".length)}`, v);
    store.removeItem(k);
  }
  store.removeItem(OLD_TOKEN);
  list.push({ id, token: old, name });
  currentId = id;
  save();
}

function load() {
  list = readList();
  currentId = ls()?.getItem(CURRENT) ?? null;
  migrate();
  if (!list.some((a) => a.id === currentId)) currentId = list[0]?.id ?? null;
}
load();

export const accounts = (): Account[] => list.slice();
export const current = (): Account | null => list.find((a) => a.id === currentId) ?? null;
export const token = (): string | null => current()?.token ?? null;

/** A child joins this phone (link, or index and code) and is the one on screen. */
export function addAccount(t: string, name: string): Account {
  const a: Account = { id: randomKey(6), token: t, name };
  list.push(a);
  currentId = a.id;
  save();
  return a;
}

export function switchTo(id: string): void {
  if (!list.some((a) => a.id === id)) return;
  currentId = id;
  save();
}

/** What the server says about him now (his name, grade, index): kept for the list of children. */
export function noteAccount(id: string, p: Partial<Pick<Account, "name" | "grade" | "index" | "pic">>): void {
  const a = list.find((x) => x.id === id);
  if (!a || (a.name === p.name && a.grade === p.grade && a.index === p.index && (a.pic ?? null) === (p.pic ?? null))) return;
  Object.assign(a, p);
  save();
}

/** A child leaves this phone: his key and everything kept for him. The next child (if any) is on screen. */
export function removeAccount(id: string): Account | null {
  list = list.filter((a) => a.id !== id);
  const store = ls();
  if (store) {
    const gone: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k?.startsWith(`aristora.family.${id}.`)) gone.push(k);
    }
    for (const k of gone) store.removeItem(k);
  }
  if (currentId === id) currentId = list[0]?.id ?? null;
  save();
  return current();
}

export const query = (path: string, args: Record<string, unknown> = {}) => call("query", path, { token: token() ?? undefined, ...args });
export const mutation = (path: string, args: Record<string, unknown> = {}) => call("mutation", path, { token: token() ?? undefined, ...args });
/** An action of the server (29 Nov 2026: the prediction paper's PDF, stamped there). */
export const action = (path: string, args: Record<string, unknown> = {}) => call("action", path, { token: token() ?? undefined, ...args });
/** The child on screen: photos waiting on this phone are his (4 Nov 2026). */
/**
 * A mutation that must go out as the page leaves the screen (the app's `bye` beat, 12 Nov 2026): `keepalive`, so the
 * phone sends it even while it hides the page; nothing comes back. Only the phone's own child (never Preview or a teacher).
 */
export function beacon(path: string, args: Record<string, unknown> = {}): void {
  const t = token();
  if (!t || look !== null || staff !== null) return;
  const body = { token: t, ...args };
  if (testBackend) return void Promise.resolve(testBackend.mutation(path, body)).catch(() => {});
  void fetch(`${__CONVEX_URL__}/api/mutation`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, args: body, format: "json" }),
  }).catch(() => {});
}

export const childId = () => (look !== null ? "look" : staff !== null ? "staff" : (currentId ?? "_"));

/** One photo into Convex storage (an address from `family:photoUrl`, then a plain POST): its storage id. */
export async function uploadPhoto(blob: Blob): Promise<string> {
  const url = (await mutation("family:photoUrl")) as string;
  if (testBackend?.upload) {
    try {
      return await testBackend.upload(blob);
    } catch (e) {
      throw new NetError(words(e));
    }
  }
  let res: Response;
  sending++;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": blob.type || "image/jpeg" }, body: blob });
  } catch {
    throw new NetError("offline", true);
  } finally {
    sending--;
  }
  const j = (await res.json().catch(() => null)) as { storageId?: string } | null;
  if (!res.ok || !j?.storageId) throw new NetError("படம் போய்ச் சேரவில்லை. மீண்டும் அனுப்பு.");
  return j.storageId;
}

/** A mutation for one child, whoever is on screen (signing him out). */
export const mutationFor = (t: string, path: string, args: Record<string, unknown> = {}) => call("mutation", path, { ...args, token: t });
/** The two open calls (no token yet). */
export const peek = (code: string) => call("query", "family:peek", { code }) as Promise<{ name: string | null; problem: string | null }>;
export const join = (code: string, t: string) => call("mutation", "family:join", { code, token: t, label: phoneLabel() }) as Promise<{ name: string }>;
/** His index number and code (the other way in). */
export const signInIndex = (index: number, code: string, t: string) =>
  call("mutation", "family:signIn", { index, code, token: t, label: phoneLabel() }) as Promise<
    { ok: true; name: string } | { ok: false; why: "wrong" | "locked"; minutes: number }
  >;

/**
 * What a screen should show when the server answers: the very thing it shows already if the answer says the same, so
 * nothing is drawn again (13 Nov 2026). Every open, every tab and every few seconds of an open chat, the same answer
 * came back and the whole screen was worked out again under his finger, in the middle of its own entrance.
 */
export const sameOr = <T>(shown: T | null, x: T): T => (shown !== null && JSON.stringify(shown) === JSON.stringify(x) ? shown : x);

// What a screen showed the last time it was open, for as long as the app stays open (13 Nov 2026): a chat, a post or a
// Level's answers opened again show at once, as he left them, and what is new comes a moment later (before, each open
// waited for the server behind the owl, even a second after he left it). In memory only: nothing of a chat is kept on
// the phone, and each child on the phone has his own.
const lastShown = new Map<string, unknown>();
export function last<T>(key: string, value?: T): T | null {
  const k = `${childId()}.${key}`;
  if (value !== undefined) {
    lastShown.delete(k);
    lastShown.set(k, value);
    if (lastShown.size > 24) lastShown.delete(lastShown.keys().next().value as string);
  }
  return (lastShown.get(k) as T | undefined) ?? null;
}

/** Small things kept on this phone for the child on screen (his home screen, typed answers): never needed, only faster. */
export function keep<T>(key: string, value?: T | null): T | null {
  const k = `aristora.family.${look !== null ? "look" : staff !== null ? "staff" : (currentId ?? "_")}.${key}`;
  try {
    if (value === undefined) {
      const s = ls()?.getItem(k);
      return s ? (JSON.parse(s) as T) : null;
    }
    if (value === null) ls()?.removeItem(k);
    else ls()?.setItem(k, JSON.stringify(value));
  } catch {
    /* nothing kept (private mode, or the phone is full): still works */
  }
  return value ?? null;
}
