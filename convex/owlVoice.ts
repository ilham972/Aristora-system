// Aristoo's voice (10 Dec 2026; Settings → Owl → Aristoo's voice, the owner only). His ask: "I don't like the voice ...
// that's not feel like that is voice of the owl ... very soft ... a small study buddy ... like a pet ... I don't want to
// clone anyone's voice, I want unique voice ... Google have voice design or remixing". Google's Voice design (POST
// /v1beta/voices, `prompted`) makes a new voice from a description, kept in his Google project a year (longer while it
// is used); a remix makes a new voice from one of them with his words (`base_voice`). The rules: lib/owlVoice.ts.
//   voices   -> the page: the voice in use, the takes (each with its sample), a design running, Google's last answer
//   design   -> three takes of Aristoo (ARISTOO_TAKES), each with its sample
//   remix    -> a new take from one, with his words ("softer, a bit higher, slower")
//   use      -> the voice students hear from now (a take, a pasted voice_… id, a Google voice's name); "" = back to
//               OWL_VOICE or the default
//   drop     -> a take off the list (and out of his Google project; never the one in use)
// Hear one in Tamil before using it: owl.voiceTest with `voice`.

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { actor, viewer } from "./lib/auth";
import { internalMutation, mutation } from "./lib/fn";
import { cleanCfg, OWL_CFG } from "./lib/owl";
import { metaRow, owlCfg } from "./lib/owlDb";
import { ARISTOO_TAKES, bytesOfB64, clipOf, designWays, readDesigned, VOICE_MODEL_DEFAULT, VOICE_NAME_DEFAULT, voiceFail, voiceIdOk } from "./lib/owlVoice";

const token = v.optional(v.string());
const env = (name: string): string | undefined => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name];
const KEY = "owl.voices";
/** Takes kept at most (Google keeps 200 a project). */
export const TAKES_MAX = 12;
/** A design that answered nothing for this long is over. */
const BUSY_MS = 3 * 60_000;

export type Take = { id: string; name: string; input: string; base?: string; f?: Id<"_storage">; sec?: number; at: number };
type Kept = { list: Take[]; busy?: number; err?: string; errAt?: number };

async function kept(ctx: QueryCtx): Promise<Kept> {
  const v = (await metaRow(ctx, KEY))?.value as Partial<Kept> | undefined;
  return { list: Array.isArray(v?.list) ? v.list : [], ...(v?.busy ? { busy: v.busy } : {}), ...(v?.err ? { err: v.err, errAt: v.errAt } : {}) };
}
async function put(ctx: MutationCtx, k: Kept) {
  const row = await metaRow(ctx, KEY);
  if (row) await ctx.db.patch(row._id, { value: k });
  else await ctx.db.insert("meta", { key: KEY, value: k });
}

export type VoicesPage = {
  /** The voice students hear: its id, its name, picked here or not. */
  now: { id: string; name: string; picked: boolean };
  takes: (Omit<Take, "f"> & { url: string | null; inUse: boolean })[];
  busy: boolean;
  err: { text: string; at: number } | null;
  key: boolean;
  model: string;
};

export const voices = query({
  args: { token },
  handler: async (ctx, args): Promise<VoicesPage> => {
    await viewer(ctx, args.token, "owner");
    const c = await owlCfg(ctx);
    const k = await kept(ctx);
    const id = c.vid || env("OWL_VOICE") || VOICE_NAME_DEFAULT;
    const takes: VoicesPage["takes"] = [];
    for (const t of k.list) {
      const { f, ...rest } = t;
      takes.push({ ...rest, url: f ? await ctx.storage.getUrl(f) : null, inUse: t.id === id });
    }
    return {
      now: { id, name: c.vid ? c.vname || c.vid : id, picked: !!c.vid },
      takes,
      busy: !!k.busy && Date.now() - k.busy < BUSY_MS,
      err: k.err ? { text: k.err, at: k.errAt ?? 0 } : null,
      key: !!env("GEMINI_API_KEY"),
      model: env("OWL_VOICE_MODEL") || VOICE_MODEL_DEFAULT,
    };
  },
});

/** Three takes of Aristoo, designed by Google (about a rupee each: its sample's sound). */
export const design = mutation({
  args: { token },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    if (!env("GEMINI_API_KEY")) throw new Error("GEMINI_API_KEY is missing in Convex: Google can't design a voice.");
    const k = await kept(ctx);
    if (k.busy && Date.now() - k.busy < BUSY_MS) throw new Error("Google is designing voices: wait for them.");
    await put(ctx, { list: k.list, busy: Date.now() });
    await ctx.scheduler.runAfter(0, internal.owlVoice.make, { takes: ARISTOO_TAKES });
  },
});

/** A new take from one of them (or any voice he may use), changed by his words. */
export const remix = mutation({
  args: { token, from: v.string(), change: v.string() },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const change = args.change.replace(/\s+/g, " ").trim().slice(0, 300);
    if (!change) throw new Error("Say what to change: softer, a bit higher, slower …");
    if (!voiceIdOk(args.from)) throw new Error("That isn't a voice.");
    if (!env("GEMINI_API_KEY")) throw new Error("GEMINI_API_KEY is missing in Convex: Google can't remix a voice.");
    const k = await kept(ctx);
    if (k.busy && Date.now() - k.busy < BUSY_MS) throw new Error("Google is designing voices: wait for them.");
    const from = k.list.find((t) => t.id === args.from);
    const n = k.list.filter((t) => t.base).length + 1;
    await put(ctx, { list: k.list, busy: Date.now() });
    await ctx.scheduler.runAfter(0, internal.owlVoice.make, { takes: [{ name: `${(from?.name ?? args.from).replace(/ · remix \d+$/, "")} · remix ${n}`.slice(0, 60), input: change, base: args.from }] });
  },
});

/** The voice students hear from now ("" = back to OWL_VOICE or the default). */
export const use = mutation({
  args: { token, id: v.string(), name: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const id = args.id.trim();
    if (id && !voiceIdOk(id)) throw new Error("Paste a voice id (voice_…) or a Google voice's name (Achernar, Leda …).");
    const k = await kept(ctx);
    const name = (args.name ?? k.list.find((t) => t.id === id)?.name ?? id).slice(0, 60);
    const next = cleanCfg({ ...(await owlCfg(ctx)), vid: id, vname: id ? name : "" });
    const row = await metaRow(ctx, OWL_CFG);
    if (row) await ctx.db.patch(row._id, { value: next });
    else await ctx.db.insert("meta", { key: OWL_CFG, value: next });
    return next;
  },
});

/** A take off the list, and out of his Google project (never the voice in use). */
export const drop = mutation({
  args: { token, id: v.string() },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const c = await owlCfg(ctx);
    if (c.vid === args.id) throw new Error("Students hear this voice now: use another one first.");
    const k = await kept(ctx);
    const t = k.list.find((x) => x.id === args.id);
    if (!t) return;
    if (t.f) await ctx.storage.delete(t.f);
    await put(ctx, { ...k, list: k.list.filter((x) => x.id !== args.id) });
    if (/^voice_/.test(args.id)) await ctx.scheduler.runAfter(0, internal.owlVoice.forget, { id: args.id });
  },
});

const takeV = v.object({ name: v.string(), input: v.string(), base: v.optional(v.string()) });

/** Google designs each take (only a 400 tries the next way of asking: lib/owlVoice.ts designWays). */
export const make = internalAction({
  args: { takes: v.array(takeV) },
  handler: async (ctx, args): Promise<void> => {
    const key = env("GEMINI_API_KEY");
    const model = env("OWL_VOICE_MODEL") || VOICE_MODEL_DEFAULT;
    if (!key) {
      await ctx.runMutation(internal.owlVoice.made, { done: true, err: "GEMINI_API_KEY is missing in Convex." });
      return;
    }
    let err = "";
    for (const t of args.takes) {
      const ways = designWays(model, t.name, t.input, t.base);
      for (let i = 0; i < ways.length; i++) {
        let res: Response;
        try {
          res = await fetch("https://generativelanguage.googleapis.com/v1beta/voices", {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify(ways[i]),
          });
        } catch {
          err = "Google couldn't be reached.";
          break;
        }
        const body = await res.text();
        if (!res.ok) {
          err = voiceFail(res.status, body);
          if (res.status === 400 && !/API key/i.test(body) && i < ways.length - 1) continue;
          break;
        }
        let got: ReturnType<typeof readDesigned> = null;
        try {
          got = readDesigned(JSON.parse(body));
        } catch {
          got = null;
        }
        if (!got) {
          err = `Google's answer had no voice in it: ${body.slice(0, 160)}`;
          break;
        }
        let f: Id<"_storage"> | undefined;
        let sec: number | undefined;
        if (got.sample) {
          try {
            const c = clipOf(bytesOfB64(got.sample.b64), got.sample.mime);
            f = await ctx.storage.store(new Blob([c.wav], { type: "audio/wav" }));
            sec = c.sec;
          } catch {
            f = undefined;
          }
        }
        await ctx.runMutation(internal.owlVoice.made, { take: { id: got.id, name: t.name, input: t.input, ...(t.base ? { base: t.base } : {}), ...(f ? { f, sec } : {}) } });
        err = "";
        break;
      }
    }
    await ctx.runMutation(internal.owlVoice.made, { done: true, ...(err ? { err } : {}) });
  },
});

/** A take came (newest first; the oldest unused go past TAKES_MAX), or the design ended (with Google's reason). */
export const made = internalMutation({
  args: {
    take: v.optional(v.object({ id: v.string(), name: v.string(), input: v.string(), base: v.optional(v.string()), f: v.optional(v.id("_storage")), sec: v.optional(v.number()) })),
    done: v.optional(v.boolean()),
    err: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const k = await kept(ctx);
    const now = Date.now();
    let list = k.list;
    if (args.take) {
      list = [{ ...args.take, at: now }, ...list.filter((t) => t.id !== args.take!.id)];
      const c = await owlCfg(ctx);
      while (list.length > TAKES_MAX) {
        const i = list.map((t) => t.id !== c.vid).lastIndexOf(true);
        if (i < 0) break;
        const [gone] = list.splice(i, 1);
        if (gone.f) await ctx.storage.delete(gone.f);
      }
    }
    // A take clears the last problem; the end clears "designing" (and says Google's reason when one failed).
    await put(ctx, { list, ...(args.done ? {} : k.busy ? { busy: k.busy } : {}), ...(args.err ? { err: args.err, errAt: now } : {}) });
  },
});

/** Out of his Google project (best effort: a voice left there expires after a year unused). */
export const forget = internalAction({
  args: { id: v.string() },
  handler: async (_ctx, args): Promise<void> => {
    const key = env("GEMINI_API_KEY");
    if (!key) return;
    try {
      await fetch(`https://generativelanguage.googleapis.com/v1beta/voices/${encodeURIComponent(args.id)}`, { method: "DELETE", headers: { "x-goog-api-key": key } });
    } catch {
      // Expires by itself.
    }
  },
});
