// The ticket the PDF server reads one sheet with (1 Jan 2027; why and how: convex/sheetMade.ts). A file of its own, so that the
// Node action that makes tickets (convex/sheetPdf.ts) takes nothing else of the server along.

import { sha256Hex } from "./sha256";

/** So long a ticket opens its sheet, at most. */
export const TICKET_MS = 10 * 60_000;
/** A ticket: 32 random bytes, in hex. */
export const isTicket = (x: string) => /^[0-9a-f]{64}$/.test(x);
/** As the app keeps it: only its hash, so the database opens nothing. */
export const ticketHash = (ticket: string) => sha256Hex(`aristora:sheet-ticket:${ticket}`);
