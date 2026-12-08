// The owl's calls (8 Dec 2026; the server: convex/owl.ts). The phone asks, the server decides: who may talk, the day's
// limits, the buttons (checked against his map), the voice.

import type { OwlHello, OwlLine, OwlTalk } from "../../../convex/owl";
import { mutation, query } from "../lib/net";

export type { OwlHello, OwlLine, OwlTalk };
export type SayAnswer = { ok: true } | { ok: false; why: string };
export type QRef = { u: string; q: number };

export function owlApi(token: string) {
  return {
    /** He opened it: today's greeting (once a day), his goal, the quick replies. */
    hello: () => mutation<OwlHello>("owl:hello", { token }),
    /** The chat (newest 40 lines), a reply on its way, replies left today. */
    talk: () => query<OwlTalk>("owl:talk", { token }),
    /** His words, or a question he tapped (`ref`). */
    say: (text: string, ref?: QRef) => mutation<SayAnswer>("owl:say", { token, text, ...(ref ? { ref } : {}) }),
    /** He closed it: no dot on Learn for what he already read. */
    seen: () => mutation<boolean>("owl:seen", { token }),
  };
}
export type OwlApi = ReturnType<typeof owlApi>;
