// The Us hub's calls: the family app's own Convex functions with the child's key (the same answers as
// app.aristora.org/f/: src/family/chat.tsx, us.tsx, help.tsx, bellSheet.tsx). Nothing here decides anything.

import type { ChatLine, ChatPeople, ChatRoom } from "../../../convex/chat";
import type { HelpCard, HelpLine, HelpStart } from "../../../convex/help";
import type { LevelBook } from "../../../convex/lib/homeWork";
import type { UsFeed } from "../../../convex/us";
import type { UsThread } from "../../../convex/lib/us";
import { uploadVoice } from "./Voice";
import { mutation, NetError, query } from "../lib/net";

export type Rooms = { groups: ChatLine[]; dms: ChatLine[] };
/** A photo as it goes to the server: its two copies (uploaded files), the big one's size, its blurred squares. */
export type Sent = { s: string; b: string; w: number; h: number; z?: string };
export type Reactor = { n: string; pic?: string; tch?: boolean; e: string };
export type Aud = "t" | "s" | "ts";

/** Every call of the hub, with this child's key. */
export function usApi(token: string) {
  return {
    // The chats (groups, private chats, threads: convex/chat.ts).
    rooms: () => query<Rooms>("chat:rooms", { token }),
    room: (id: string, x: { since?: number; rv?: number; before?: number } = {}) => query<ChatRoom>("chat:room", { token, id, ...x }),
    send: (a: { id: string; text?: string; ph?: Sent[]; re?: string; mt?: string[]; au?: { f: string; d: number } }) => mutation<{ id: string; rid: string; at: number }>("chat:send", { token, ...a }),
    read: (id: string) => mutation<null>("chat:read", { token, id }),
    react: (cid: string, e: string | null) => mutation<{ rx: Record<string, number>; my: string | null }>("chat:react", { token, cid, e }),
    reactors: (cid: string) => query<Reactor[]>("chat:reactors", { token, cid }),
    report: (cid: string) => mutation<null>("chat:report", { token, cid }),
    block: (id: string, on: boolean) => mutation<null>("chat:block", { token, id, on }),
    dm: (to: string) => mutation<{ id: string }>("chat:dm", { token, to }),
    people: () => query<ChatPeople>("chat:people", { token }),
    // Us's lines (convex/us.ts).
    feed: () => query<UsFeed>("us:feed", { token }),
    clap: (id: string) => mutation<{ c: number }>("us:clap", { token, id }),
    seen: () => mutation<null>("us:seen", { token }),
    doubt: (text: string, ph: Sent[], aud: Aud) => mutation<unknown>("us:doubt", { token, ...(text ? { text } : {}), ...(ph.length ? { ph } : {}), aud }),
    learn: (text: string, ph: Sent[]) => mutation<unknown>("us:learn", { token, ...(text ? { text } : {}), ...(ph.length ? { ph } : {}) }),
    // His threads (convex/help.ts).
    threads: () => query<HelpLine[]>("help:mine", { token }),
    // Us's help posts (5 Dec 2026, Ask help: convex/help.ts feed).
    help: () => query<HelpCard[]>("help:feed", { token }),
    // A question's thread (8 Dec 2026, native): its question as printed, and his "I understood".
    question: (id: string) => query<{ html: string | null; css: string | null }>("help:question", { token, id }),
    understood: (id: string) => mutation<{ closed: boolean; coins?: number }>("help:understood", { token, id }),
    // Ask help on a wrong question (8 Dec 2026, native): a Level's book (its lost questions), the sheet's start, the ask.
    book: (unitId: string, n: number) => query<LevelBook>("family:book", { token, unitId, n }),
    start: (unitId: string, q: number) => query<HelpStart>("help:start", { token, unitId, q }),
    ask: (a: { unitId: string; q: number; tid?: string; ph: Sent[]; pub?: boolean; hide?: boolean; one?: boolean }) => mutation<{ id: string }>("help:ask", { token, ...a }),
    // A line of Us opened (8 Dec 2026, native): its answers and talk, and what he writes there.
    line: (id: string) => query<UsThread>("us:thread", { token, id }),
    answer: (id: string, text: string, ph: Sent[]) => mutation<unknown>("us:answer", { token, id, ...(text ? { text } : {}), ...(ph.length ? { ph } : {}) }),
    reply: (id: string, text: string, ph: Sent[], re?: string) => mutation<unknown>("us:reply", { token, id, ...(text ? { text } : {}), ...(ph.length ? { ph } : {}), ...(re ? { re } : {}) }),
    comment: (id: string, text: string, re?: string) => mutation<unknown>("us:comment", { token, id, text, ...(re ? { re } : {}) }),
    like: (aid: string) => mutation<unknown>("us:like", { token, aid }),
    flag: (id: string, rid?: string) => mutation<unknown>("us:report", { token, id, ...(rid ? { rid } : {}) }),
    voice: (uri: string) => uploadVoice(token, uri),
    // Faces (his classmates' and teachers' photos: data addresses) and a photo's upload.
    photos: (keys: string[]) => query<Record<string, string>>("family:photos", { token, keys }),
    upload: (uri: string) => upload(token, uri),
  };
}
export type UsApi = ReturnType<typeof usApi>;

/** A photo file on the phone goes to the server's storage (the family app's uploadPhoto): its id there. */
async function upload(token: string, uri: string): Promise<string> {
  const url = await mutation<string>("family:photoUrl", { token });
  let res: Response;
  try {
    const blob = await (await fetch(uri)).blob();
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
  } catch {
    throw new NetError("offline", true);
  }
  const j = (await res.json().catch(() => null)) as { storageId?: string } | null;
  if (!res.ok || !j?.storageId) throw new NetError("படம் போய்ச் சேரவில்லை. மீண்டும் அனுப்பு.");
  return j.storageId;
}
