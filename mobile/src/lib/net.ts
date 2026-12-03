// The app's line to the server: the family app's own Convex functions over Convex's HTTP API (the same calls, the same
// per-child key, the same answers as app.aristora.org/f/: src/family/net.ts). The server decides everything; the app
// draws and asks (aristora-android-app §2).
// One read waits at most QUERY_WAIT_MS for the server's answer to start (weak mobile data: a stuck read is asked again
// by its screen); a change is never cut (it may have happened).

import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";

/** The production deployment (the web apps' own); the run-throughs on the emulator point it at a fake server. */
export const CONVEX_URL = process.env.EXPO_PUBLIC_CONVEX_URL ?? "https://qualified-fish-602.convex.cloud";

export const QUERY_WAIT_MS = 12_000;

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

/** The server's own words out of an error ("Uncaught Error: …" → "…"). */
export function words(e: unknown): string {
  const data = (e as { data?: unknown } | null)?.data;
  if (typeof data === "string") return data;
  const m = String((e as Error | null)?.message ?? e);
  const uncaught = /(?:ConvexError|Error): (.+?)(?:\n|$)/.exec(m);
  return uncaught ? uncaught[1] : m;
}

/** What to tell him when a call fails (the family app's problemWords). */
export function problemWords(e: unknown): string {
  if (e instanceof NetError && e.offline) return "இணையம் இல்லை. இணைப்பைப் பார்த்து மீண்டும் முயற்சி செய்.";
  return e instanceof NetError ? e.message : words(e);
}

let reads: ConvexHttpClient | null = null;
let changes: ConvexHttpClient | null = null;

/** A read gives up when its answer hasn't started after QUERY_WAIT_MS. */
const timedFetch: typeof fetch = (input, init) => {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), QUERY_WAIT_MS);
  return fetch(input, { ...init, signal: stop.signal }).finally(() => clearTimeout(timer));
};

function client(kind: "query" | "mutation"): ConvexHttpClient {
  if (kind === "query") return (reads ??= new ConvexHttpClient(CONVEX_URL, { logger: false, fetch: timedFetch, skipConvexDeploymentUrlCheck: true }));
  return (changes ??= new ConvexHttpClient(CONVEX_URL, { logger: false, skipConvexDeploymentUrlCheck: true }));
}

async function call<T>(kind: "query" | "mutation", path: string, args: Record<string, unknown>): Promise<T> {
  try {
    const c = client(kind);
    return (
      kind === "query"
        ? await c.query(makeFunctionReference<"query", Record<string, unknown>, T>(path), args)
        : await c.mutation(makeFunctionReference<"mutation", Record<string, unknown>, T>(path), args)
    ) as T;
  } catch (e) {
    if (e instanceof TypeError || (e as Error | null)?.name === "AbortError") throw new NetError("offline", true);
    throw new NetError(words(e));
  }
}

export const query = <T>(path: string, args: Record<string, unknown> = {}) => call<T>("query", path, args);
export const mutation = <T>(path: string, args: Record<string, unknown> = {}) => call<T>("mutation", path, args);

export type SignInAnswer = { ok: true; name: string } | { ok: false; why: "wrong" | "locked"; minutes: number };

/** His index number and code (open: they are the key). The phone makes its own key and keeps it. */
export const signIn = (index: number, code: string, token: string) =>
  mutation<SignInAnswer>("family:signIn", { index, code, token, label: "Android app" });
