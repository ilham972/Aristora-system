// An action that stores a file while other functions run (the sheets' files: convex/sheetPdf.ts makes three at a time and the
// phones go on asking meanwhile). convex-test writes such a file into whatever transaction is open at that moment: lost when that
// is a phone's query, refused when it has just ended ("Write outside of transaction"). On the real server a file is stored by
// itself; here it waits for a turn of its own.
import type { TestConvex } from "convex-test";
import type { ActionCtx } from "../convex/_generated/server";
import type schema from "../convex/schema";

type Modules = Record<string, () => Promise<unknown>>;
type Handler = (ctx: ActionCtx, args: unknown) => unknown;

/** The modules for `convexTest`, with the stores of convex/sheetPdf.ts in turns; `t` = the backend made from them. */
export function inTurnStores(modules: Modules, t: () => TestConvex<typeof schema>): Modules {
  const key = Object.keys(modules).find((k) => k.endsWith("/sheetPdf.ts"))!;
  return {
    ...modules,
    [key]: async () => {
      const mod = (await modules[key]()) as Record<string, ((...a: unknown[]) => unknown) & { _handler: Handler }>;
      const store = (blob: Blob) => t().run((ctx) => ctx.storage.store(blob));
      return Object.fromEntries(
        Object.entries(mod).map(([name, f]) => [name, Object.assign((...a: unknown[]) => f(...a), f, { _handler: (ctx: ActionCtx, args: unknown) => f._handler({ ...ctx, storage: { ...ctx.storage, store } }, args) })]),
      );
    },
  };
}
