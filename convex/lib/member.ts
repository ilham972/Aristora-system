// Who is one of ARISTORA's students in the family app (30 Nov 2026). Its own file with no imports but types, so the
// race rows (lib/raceRows.ts) and every family-side list can ask it without an import cycle (lib/auth.ts re-exports it).

import type { Doc } from "../_generated/dataModel";

/** His family paid: the app is a class student's. A trial online student is the one still being sold to. */
export const onlinePaid = (s: Pick<Doc<"students">, "online" | "trial">): boolean => !!s.online && !s.trial;

/**
 * One of ARISTORA's students in the family app (30 Nov 2026, his answer: "consider that students as regular students,
 * give all the features of regular students ... shopping feature also ... so give all features"): a class student, or
 * an online family's student once they paid. He is on the race, Us, the chats, the cheers, the Shop and a classmate's
 * profile like any class student. A trial family is still being sold to (its own map only); a class student who left
 * is archived and not online. Every family-side list that leaves out "archived" students asks this instead; the
 * class's own lists (Correction, attendance, the roster, the fees, the hall's numbers) keep `archived`, so an online
 * student never lands in the hall.
 */
export const inApp = (s: Pick<Doc<"students">, "archived" | "online" | "trial">): boolean => !s.archived || onlinePaid(s);
