// Settings → Bookings (26 Nov 2026, the founder: "instead of Google Form ... in our Aristora system app ... create
// another page for bookings"): what students book on aristora.org/ol-prediction-2026 (the O/L Prediction Paper 2026,
// until 30 November). Since 28 Nov 2026 (his "build the complete system", the plan after booking) every step after it:
// the next message for each family filled in for one tap on WhatsApp (M1 to M9, his own words in the settings), the
// family's link and the details they give there (or he types them), Paid, Posted with the registered number or
// collected at the class, arrived, refunded; the address labels to print; who brought them (Paid ones count). The owner,
// and the people he gives the Bookings extra (30 Nov 2026, his pick: that one tick gives the whole page, Settings and
// Remove included, so a helper runs it without him; both are kept in the history with her name). Since 29 Nov 2026 (his
// "two systems"): cash on delivery beside bank + post (Sent with the courier's number, Delivered with the cash, or
// Returned), the cousins' and friends' children they give the app to, and the 3-minute video first in M1.

import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import type { BookingRow, BookStats, CfgView } from "../convex/bookings";
import {
  BOOK_STEPS,
  DISTRICTS,
  fillMsg,
  GIFTS_MAX,
  HI_WORDS,
  lastOf,
  msgLabel,
  MSGS,
  msgsFor,
  msgsOn,
  msgText,
  nextStep,
  NOBODY,
  onWhatsApp,
  orderLink,
  personRef,
  prettyPhone,
  referrals,
  RELS,
  SIBS_MAX,
  STEP_WORDS,
  stepOf,
  taDate,
  totalOf,
  FREE_UNTIL,
  WAY_WORDS,
  waysFor,
  waysOn,
  type BookCfg,
  type BookGift,
  type BookStep,
  type BookWay,
  type MsgId,
} from "../convex/lib/bookings";
import { slClock, slDate, slDayNo } from "../convex/lib/day";
import { secretHash } from "../convex/lib/auth";
import { mutate, randomKey, subscribe, upload } from "./backend";
import { familyUrl, newFamilyCode } from "./familySheet";
import { useQuery } from "./live";
import { ring } from "./sound";
import { toast } from "./store";
import { Sheet } from "./ui";

type NewInfo = { n: number; last: { name: string; ref: string; at: number } | null };

/**
 * New bookings since this person last opened Settings → Bookings (the gear's count; 0 without the Bookings extra). One
 * that arrives while the app is open chimes and says who, and from whom.
 */
export function useBookingsNew(allowed: boolean): number {
  const [n, setN] = useState(0);
  const lastAt = useRef(0);
  useEffect(() => {
    if (!allowed) return;
    return subscribe(
      api.bookings.newCount,
      {},
      (v: NewInfo) => {
        setN(v.n);
        const l = v.last;
        if (!l) return;
        if (lastAt.current && l.at > lastAt.current) {
          ring("coming");
          toast(`📚 New booking: ${l.name}${l.ref && l.ref !== NOBODY ? ` · from ${l.ref}` : ""}`);
        }
        lastAt.current = Math.max(lastAt.current, l.at);
      },
      () => setN(0),
    );
  }, [allowed]);
  return allowed ? n : 0;
}

type Filter = "all" | "send" | "slips" | BookStep;

function whenWords(at: number, now: number): string {
  const days = slDayNo(now) - slDayNo(at);
  const day = days === 0 ? "Today" : days === 1 ? "Yesterday" : slDate(at);
  return `${day}, ${slClock(at)}`;
}

const wa = (phone: string, text?: string) => `https://wa.me/94${phone.slice(1)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
/** The phone's own SMS with the words in (30 Nov 2026; an iPhone takes them after "&"). */
const sms = (phone: string, text: string) => `sms:+94${phone.slice(1)}${/iPhone|iPad|iPod/.test(navigator.userAgent) ? "&" : "?"}body=${encodeURIComponent(text)}`;
const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;
const districtTa = (en: string) => DISTRICTS.find(([e]) => e === en)?.[1] ?? en;

/** The join links made on this phone (a family app link is kept only as its SHA-256 on the server): booking → link. */
const JOINS = new Map<string, string>();

/** The family app for a paid family: the online student, his code, and a one-time join link kept here for M3. */
async function makeAppFor(x: BookingRow): Promise<void> {
  const link = randomKey(24);
  await mutate(api.bookings.makeApp, { id: x.id, code: newFamilyCode(), linkHash: secretHash("family-link", link) });
  JOINS.set(x.id, familyUrl(link));
}

/** The braces of a message for one family (empty = that line is left out). */
export function varsOf(b: BookingRow, cfg: BookCfg, now = Date.now()): Record<string, string> {
  const way = b.det?.way ?? null;
  return {
    name: b.name,
    me: cfg.me,
    ref: personRef(b.ref),
    video: cfg.video,
    video2: cfg.video2,
    link: b.key ? orderLink(b.key) : "",
    code: b.code,
    // Their way's last day (nothing chosen yet: the app's), left out once it has passed.
    deadline: now <= lastOf(cfg, way ?? "app") && Number.isFinite(lastOf(cfg, way ?? "app")) ? taDate(lastOf(cfg, way ?? "app"), true) : "",
    applast: now <= cfg.appLastAt ? taDate(cfg.appLastAt, true) : "",
    price: String(cfg.price),
    codline: cfg.cod && now <= cfg.codLastAt ? taDate(cfg.codLastAt, true) : "",
    courier: cfg.courier || "Courier",
    amount: b.paid ? String(b.paid) : "",
    total: String(totalOf(cfg, way)),
    codtotal: cfg.codFee ? String(totalOf(cfg, "cod")) : "",
    date: b.paidAt ? taDate(b.paidAt) : "",
    place: cfg.place,
    post: b.post ?? "",
    back: cfg.backAt ? taDate(cfg.backAt) : "",
    join: JOINS.get(b.id) ?? "",
    index: b.app ? String(b.app.index) : "",
    pin: b.app?.code ?? "",
    n: "",
    // (the free time's last day, M8: "பெப்ரவரி 28")
    until: taDate(FREE_UNTIL).split(",")[0],
    passes: "",
  };
}

/** One message for one family, filled in. */
export function msgFor(b: BookingRow, cfg: BookCfg, id: MsgId): string {
  const way = b.det?.way;
  const vars = varsOf(b, cfg);
  return fillMsg(msgText(cfg, id), vars, {
    post: way === "post",
    collect: way === "collect",
    app: !!(vars.join || vars.index),
    paid: !!b.paidAt,
    digital: !way || way === "app",
    printed: way === "post" || way === "cod" || way === "collect",
  });
}

const shortLabel = (id: MsgId) => MSGS.find((m) => m.id === id)!.label.split(" · ")[0];

export function BookingsList() {
  const data = useQuery<{ seenAt: number; items: BookingRow[]; stats: BookStats }>(api.bookings.list, {});
  const cfg = useQuery<CfgView>(api.bookings.cfg, {});
  // What was new when the page opened stays marked while it is open (the server's mark moves at once).
  const [before, setBefore] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<{ kind: Sheetkind; id: Id<"bookings"> } | null>(null);
  const [adding, setAdding] = useState(false);
  const [setting, setSetting] = useState(false);
  const [labels, setLabels] = useState(false);
  const keying = useRef(false);
  useEffect(() => {
    if (!data) return;
    if (before === null) setBefore(data.seenAt);
    const newest = data.items[0]?.at ?? 0;
    if (newest > data.seenAt) void mutate(api.bookings.seen, { at: newest }).catch(() => {});
    // Every family's link: a secret made here, once (the server keeps the first and never changes it).
    const need = data.items.filter((x) => !x.key).slice(0, 200);
    if (need.length && !keying.current) {
      keying.current = true;
      void mutate(api.bookings.setKeys, { items: need.map((x) => ({ id: x.id, key: randomKey(18) })) })
        .catch(() => {})
        .finally(() => (keying.current = false));
    }
  }, [data]);
  if (!data || !cfg) return <p class="muted settings-body">Loading…</p>;

  const now = Date.now();
  const all = data.items;
  const seen = before ?? data.seenAt;
  const steps = new Map(all.map((x) => [x.id, stepOf(x)]));
  // After the exam M8 (Founding Family): every paid family's passes live on its own link. A family not on WhatsApp with
  // him gets the SMS first, never a new WhatsApp chat (30 Nov 2026: `nextStep`).
  const nexts = new Map(all.map((x) => [x.id, nextStep(x, now, cfg, !!x.paidAt && !x.refAt)]));
  const n = (s: BookStep) => all.filter((x) => steps.get(x.id) === s).length;
  const paidRows = all.filter((x) => x.paidAt && !x.refAt);
  const money = paidRows.reduce((a, x) => a + (x.paid ?? 0), 0);
  const toSend = all.filter((x) => nexts.get(x.id)).length;
  const slips = all.filter((x) => x.slipAt && !x.paidAt && !x.refAt).length;
  const toLabel = all.filter((x) => !x.postAt && !x.refAt && !x.retAt && ((x.paidAt && x.det?.way === "post") || x.det?.way === "cod"));
  const q = find.trim().toLowerCase();
  const shown = all.filter(
    (x) =>
      (filter === "all" || (filter === "send" ? !!nexts.get(x.id) : filter === "slips" ? !!x.slipAt && !x.paidAt && !x.refAt : steps.get(x.id) === filter)) &&
      (!q || `${x.name} ${x.phone} ${x.code} ${x.ref} ${x.det?.kid ?? ""} ${x.det?.district ?? ""}`.toLowerCase().includes(q)),
  );
  const refs = referrals(all.map((x) => ({ ref: x.ref, ok: x.paidAt && !x.refAt ? x.paidAt : undefined })));
  const sel = open ? all.find((x) => x.id === open.id) ?? null : null;
  // The printed book (post, cash on delivery, the class) shows only while one of its ways is on or a family chose one
  // (29 Nov 2026 evening, his: "I switched off ... why am I seeing this? ... only the digital selling").
  const printed = cfg.postOn || cfg.cod || !!cfg.place || all.some((x) => x.det && x.det.way !== "app");

  return (
    <div class="settings-body fbk bkg">
      <section class="fbk-sum">
        <b>
          O/L Prediction Paper 2026: {all.length} {all.length === 1 ? "booking" : "bookings"}
          <span class="fbk-avg">
            {" "}
            · {paidRows.length} paid{money ? ` (${rs(money)})` : ""}
          </span>
        </b>
        <small class="muted">
          Tap the green button: that family's next message opens, filled in; press Send there. WhatsApp only for families who wrote to you (✓ WhatsApp); the
          others get their link by SMS, and their page asks them to write to you first. Last day for the app: {taDate(cfg.appLastAt, true)}
          {cfg.postOn ? `; for bank + post: ${taDate(cfg.lastAt, true)}` : ""}
          {cfg.cod ? `; for cash on delivery: ${taDate(cfg.codLastAt, true)}` : ""}.
        </small>
        <small class="bkg-nums">
          {printed ? `${n("posted") + n("done")} posted or collected · ` : ""}
          {data.stats.apps} apps made, {data.stats.inApp} opened on a phone
          {slips > 0 ? ` · ${slips} ${slips === 1 ? "slip" : "slips"} to check` : ""}
          {data.stats.passes > 0 ? ` · ${data.stats.passes} gift passes, ${data.stats.used} used, ${data.stats.done} started` : ""}
          {data.stats.kids > 0 ? ` · ${data.stats.kids} children's apps from their lists` : ""}
        </small>
        {!cfg.video && <small class="bkg-warn">M1 has no video link yet: Settings below, the first box.</small>}
        {!cfg.paper && <small class="bkg-warn">No prediction paper PDF yet: paid families can't download it (Settings below).</small>}
        {!cfg.bank && <small class="bkg-warn">The bank details aren't set: Settings below.</small>}
        {cfg.postOn && cfg.post === 0 && <small class="bkg-warn">The post isn't set: families see "Rs {cfg.price} + post".</small>}
        {cfg.cod && cfg.codFee === 0 && <small class="bkg-warn">The cash on delivery charge isn't set: families see "Rs {cfg.price} + delivery".</small>}
      </section>

      <div class="bkg-tools">
        <button type="button" class="btn small" onClick={() => setAdding(true)}>
          + Add a booking
        </button>
        {(toLabel.length > 0 || cfg.postOn || cfg.cod) && (
          <button type="button" class="btn small" disabled={toLabel.length === 0} onClick={() => setLabels(true)}>
            Labels{toLabel.length ? ` (${toLabel.length})` : ""}
          </button>
        )}
        <button type="button" class="btn small ghost" onClick={() => setSetting(true)}>
          Settings
        </button>
      </div>

      <input class="bkg-find" type="search" value={find} placeholder="Find a name, number or code" aria-label="Find a booking" onInput={(e) => setFind((e.target as HTMLInputElement).value)} />

      <div class="segc plain fbk-filter bkg-steps" role="group" aria-label="Show">
        {(
          [
            ["all", `All ${all.length}`],
            ["send", `To send ${toSend}`],
            ...(slips ? ([["slips", `🧾 Slips to check ${slips}`]] as [Filter, string][]) : []),
            ...BOOK_STEPS.map((s) => [s, `${STEP_WORDS[s]} ${n(s)}`] as [Filter, string]).filter(([s]) => s === "new" || n(s as BookStep) > 0),
          ] as [Filter, string][]
        ).map(([id, label]) => (
          <button key={id} type="button" class={`segc-b${filter === id ? " on" : ""}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p class="muted">{all.length === 0 ? "No bookings yet. They show here the moment a student books on the website." : "None here."}</p>
      ) : (
        <ul class="plain-list fbk-list">
          {shown.map((x) => (
            <BookItem
              key={x.id}
              x={x}
              step={steps.get(x.id)!}
              next={nexts.get(x.id) ?? null}
              cfg={cfg}
              now={now}
              isNew={x.at > seen}
              onOpen={(kind) => setOpen({ kind, id: x.id })}
            />
          ))}
        </ul>
      )}

      {all.length > 0 && (
        <section class="bkg-refs" aria-label="Who brought them">
          <b>Who brought them</b>
          <div class="bkg-chips">
            {refs.byRef.map((r) => (
              <span key={r.ref} class="bkg-chip">
                {r.ref} <em>{r.n}</em>
                {r.ok > 0 && <small> · {r.ok} ✓</small>}
              </span>
            ))}
            {refs.nobody > 0 && (
              <span class="bkg-chip none">
                Nobody <em>{refs.nobody}</em>
              </span>
            )}
          </div>
          <small class="muted">The commission counts the ✓ (paid) ones. Names spelled the same way count together.</small>
        </section>
      )}

      {sel && open?.kind === "more" && <MoreSheet x={sel} cfg={cfg} now={now} onClose={() => setOpen(null)} onOpen={(kind) => setOpen({ kind, id: sel.id })} />}
      {sel && open?.kind === "pay" && <PaySheet x={sel} cfg={cfg} onClose={() => setOpen(null)} />}
      {sel && open?.kind === "post" && <PostSheet x={sel} onClose={() => setOpen(null)} />}
      {sel && open?.kind === "deliver" && <DeliverSheet x={sel} cfg={cfg} onClose={() => setOpen(null)} />}
      {sel && open?.kind === "slip" && <SlipSheet x={sel} cfg={cfg} onClose={() => setOpen(null)} onPay={() => setOpen({ kind: "pay", id: sel.id })} />}
      {sel && open?.kind === "collect" && <CollectSheet x={sel} cfg={cfg} onClose={() => setOpen(null)} />}
      {adding && <AddSheet onClose={() => setAdding(false)} />}
      {setting && <CfgSheet cfg={cfg} onClose={() => setSetting(false)} />}
      {labels && <LabelsSheet rows={toLabel} cfg={cfg} onClose={() => setLabels(false)} />}
    </div>
  );
}

type Sheetkind = "more" | "pay" | "post" | "collect" | "deliver" | "slip";
/** The family's app on his list: trial (not paid: its first parts) until when, open, or closed; never opened yet. */
function appWords(a: NonNullable<BookingRow["app"]>, now: number): string {
  const tried = a.on === false ? " · not opened yet" : "";
  if (typeof a.until === "number" && a.until <= now) return `App closed · Index ${a.index}${tried}`;
  if (a.trial) return `App: free part, until ${a.until ? whenWords(a.until, now) : "?"} · Index ${a.index}${tried}`;
  return `App open · Index ${a.index} · Code ${a.code}${tried}`;
}
const isCod = (x: BookingRow) => x.det?.way === "cod";
/** The app (and the children's apps on their page) come when it is paid, or when the cash on delivery parcel leaves. */
const appReady = (x: BookingRow) => !x.refAt && !x.retAt && (!!x.paidAt || (isCod(x) && !!x.postAt));

const act = async (fn: () => Promise<unknown>, done?: string): Promise<boolean> => {
  try {
    await fn();
    if (done) toast(done);
    return true;
  } catch (e) {
    toast(e instanceof Error ? e.message : "Couldn't save. Try again.", "error");
    return false;
  }
};

/**
 * A message's button: WhatsApp (the SMS: the phone's own messages) opens with it filled in, and it is noted as sent.
 * Never a WhatsApp message to a family not on WhatsApp with him (30 Nov 2026: starting chats with families who had never
 * written got his number restricted): that button stays pale until they write; the SMS goes first.
 */
function MsgLink(props: { x: BookingRow; cfg: BookCfg; id: MsgId; cls?: string; children: ComponentChildren }) {
  const { x, id } = props;
  const needsLink = /\{link\}/.test(msgText(props.cfg, id));
  const cold = id !== "sms" && !onWhatsApp(x);
  if ((needsLink && !x.key) || cold) {
    return (
      <button type="button" class={props.cls ?? "btn small"} disabled title={cold ? "Not on WhatsApp with you yet: the SMS first" : "Making the family's link…"}>
        {props.children}
      </button>
    );
  }
  const text = msgFor(x, props.cfg, id);
  return (
    <a
      class={props.cls ?? "btn small"}
      href={id === "sms" ? sms(x.phone, text) : wa(x.phone, text)}
      target={id === "sms" ? undefined : "_blank"}
      rel="noopener"
      onClick={() => void mutate(api.bookings.mark, { id: x.id, m: id, on: true }).catch(() => {})}
    >
      {props.children}
    </a>
  );
}

/** "They wrote" (30 Nov 2026): the family wrote to him on WhatsApp itself; their WhatsApp messages open. */
const wrote = (x: BookingRow, on = true) => void act(() => mutate(api.bookings.setHi, { id: x.id, on }), on ? `${x.name}: their WhatsApp messages are open.` : undefined);

function BookItem(props: { x: BookingRow; step: BookStep; next: MsgId | null; cfg: BookCfg; now: number; isNew: boolean; onOpen: (k: Sheetkind) => void }) {
  const { x, step, next, cfg } = props;
  const d = x.det;
  const warm = onWhatsApp(x);
  return (
    <li class={`fbk-item bkg-item s-${step}${props.isNew ? " new" : ""}`}>
      <div class="fbk-w">
        <div class="fbk-top">
          <b>{x.name}</b>
          <span class="fbk-topic">{x.code}</span>
          <span class={`bkg-step s-${step}`}>{STEP_WORDS[step]}</span>
          {x.hiAt && (
            <span class="bkg-hi" title="They wrote to you first on WhatsApp">
              ✓ WhatsApp
            </span>
          )}
          {props.isNew && <span class="fbk-new">New</span>}
        </div>
        <p class="bkg-line">
          <a href={`tel:${x.phone}`}>{prettyPhone(x.phone)}</a>
          <span class="muted"> · {x.ref === NOBODY ? "nobody told them" : `from ${x.ref}`}</span>
          {x.hand && <span class="muted"> · typed in</span>}
          {x.ok && <span class="muted"> · called</span>}
        </p>
        {d && (
          <p class="bkg-det">
            {d.kid} · {d.school} · {districtTa(d.district)}
            {/* the book in the app is the way when it is the only one: its name says nothing then */}
            {(d.way !== "app" || waysOn(cfg).length > 1) && (
              <>
                {" · "}
                <b>{WAY_WORDS[d.way]}</b>
              </>
            )}
            {d.sibs.length > 0 && <span> · {d.sibs.length} younger</span>}
            {d.gifts.length > 0 && <span> · 🎁 {d.gifts.length}</span>}
          </p>
        )}
        {(x.app || x.slipAt) && (
          <p class="bkg-det">
            {x.app && <span>📱 {appWords(x.app, props.now)}</span>}
            {x.slipAt && !x.paidAt && (
              <button type="button" class="linklike bkg-slipb" onClick={() => props.onOpen("slip")}>
                {x.app ? " · " : ""}🧾 Slip sent {whenWords(x.slipAt, props.now)}: check it
              </button>
            )}
          </p>
        )}
                {(x.paidAt || x.postAt || x.collAt || x.refAt || x.missAt || x.retAt) && (
          <p class="bkg-det">
            {x.paidAt && (
              <span>
                ✓ {isCod(x) ? "Cash collected" : "Paid"} {x.paid ? rs(x.paid) : ""} · {slDate(x.paidAt)}
              </span>
            )}
            {x.postAt && (
              <span>
                {" "}
                · {isCod(x) ? "🚚" : "📮"} {x.post}
              </span>
            )}
            {x.retAt && <span class="bkg-warnw"> · came back (refused)</span>}
            {x.collAt && <span> · collected</span>}
            {x.arrAt && <span> · arrived</span>}
            {x.missAt && !x.arrAt && <span class="bkg-warnw"> · not arrived yet</span>}
            {x.refAt && <span class="bkg-warnw"> · refunded</span>}
          </p>
        )}
        {!warm && !x.refAt && !x.retAt && (
          <p class="bkg-det bkg-cold">
            {x.tapAt
              ? `Pressed WhatsApp when they booked, ${whenWords(x.tapAt, props.now)}: look in your WhatsApp for their message`
              : x.sent.sms
                ? `SMS sent ${whenWords(x.sent.sms, props.now)}: waiting for them to write on WhatsApp`
                : "Not on WhatsApp with you yet: their link goes by SMS"}
            {" · "}
            <button type="button" class="linklike" onClick={() => wrote(x)}>
              They wrote ✓
            </button>
          </p>
        )}
        <small class="muted">{whenWords(x.at, props.now)}</small>
        <div class="bkg-acts">
          {next && (
            <MsgLink x={x} cfg={cfg} id={next} cls="btn small primary bkg-next">
              {next === "sms" ? "SMS ▸ their link" : `${shortLabel(next)} ▸ WhatsApp`}
            </MsgLink>
          )}
          {!x.paidAt && d?.way !== "collect" && d?.way !== "cod" && (
            <button type="button" class="btn small" onClick={() => props.onOpen("pay")}>
              Paid
            </button>
          )}
          {d?.way === "cod" && !x.postAt && !x.retAt && !x.refAt && (
            <button type="button" class="btn small" onClick={() => props.onOpen("post")}>
              Sent
            </button>
          )}
          {d?.way === "cod" && x.postAt && !x.paidAt && !x.retAt && (
            <button type="button" class="btn small" onClick={() => props.onOpen("deliver")}>
              Delivered
            </button>
          )}
          {x.paidAt && !x.refAt && d?.way === "post" && !x.postAt && (
            <button type="button" class="btn small" onClick={() => props.onOpen("post")}>
              Posted
            </button>
          )}
          {d?.way === "collect" && !x.collAt && !x.refAt && (
            <button type="button" class="btn small" onClick={() => props.onOpen("collect")}>
              Collected
            </button>
          )}
          <button type="button" class="btn small ghost" aria-label={`More for ${x.name}`} onClick={() => props.onOpen("more")}>
            ⋯
          </button>
        </div>
      </div>
    </li>
  );
}

/**
 * ⋯ on a family: his CRM for one family (29 Nov 2026 evening, his screenshot: "I switched off cash on delivery and
 * postal ... why am I seeing this? ... only the digital selling"). Everything follows the family's own way, or, before
 * it chooses, the ways offered now: the book in the app shows its messages, its payment (the slip, Paid, Refunded) and
 * its app; the post's, cash on delivery's and the class's buttons only for such a family.
 */
function MoreSheet(props: { x: BookingRow; cfg: BookCfg; now: number; onClose: () => void; onOpen: (k: Sheetkind) => void }) {
  const { x, cfg } = props;
  const [editing, setEditing] = useState(false);
  const link = x.key ? orderLink(x.key) : null;
  const way = x.det?.way ?? null;
  const ways = waysFor(cfg, way);
  const digital = ways.length === 1 && ways[0] === "app";
  return (
    <Sheet title={x.name} sub={`${x.code} · ${prettyPhone(x.phone)} · ${STEP_WORDS[stepOf(x)]}`} onClose={props.onClose} cls="bkg-sheet">
      <section class="mn-sec" aria-label="Messages">
        <h3 class="mn-h">Messages</h3>
        {onWhatsApp(x) ? (
          x.hiAt && (
            <p class="bkg-det bkg-hiline">
              ✓ They wrote to you first on WhatsApp · {slDate(x.hiAt)}{" "}
              <button type="button" class="linklike" onClick={() => wrote(x, false)}>
                undo
              </button>
            </p>
          )
        ) : (
          <div class="bkg-cold bkg-coldbox">
            <p>
              {x.tapAt
                ? "They pressed WhatsApp at the end of the booking page: their message should be in your WhatsApp. Opening it is not sending it, so tick this once you really have it — then the WhatsApp messages open here."
                : "Not on WhatsApp with you yet: a WhatsApp message would start a new chat (WhatsApp restricts a number that starts many). Send their link by SMS; their page asks them to write to you, and then the WhatsApp messages open here."}
            </p>
            <button type="button" class="btn small ghost" onClick={() => wrote(x)}>
              They wrote to me on WhatsApp ✓
            </button>
          </div>
        )}
        <ul class="bkg-msgs">
          {msgsFor(cfg, way, x.sent).map((id) => {
            const at = x.sent[id];
            return (
              <li key={id}>
                <MsgLink x={x} cfg={cfg} id={id} cls={`btn small${at ? "" : " primary"}`}>
                  {msgLabel(id, way)}
                </MsgLink>
                {at ? (
                  <small class="muted">
                    sent {slDate(at)}{" "}
                    <button type="button" class="linklike" onClick={() => void act(() => mutate(api.bookings.mark, { id: x.id, m: id, on: false }))}>
                      undo
                    </button>
                  </small>
                ) : null}
              </li>
            );
          })}
        </ul>
        {link && (
          <button type="button" class="btn small ghost" onClick={() => void navigator.clipboard?.writeText(link).then(() => toast("Their link is copied."), () => toast(link))}>
            Copy their link
          </button>
        )}
      </section>

      <section class="mn-sec" aria-label="Details">
        <h3 class="mn-h">
          Details <small>{x.det ? (x.det.by === "family" ? `from their link · ${slDate(x.det.at)}` : `typed in · ${slDate(x.det.at)}`) : "not given yet"}</small>
        </h3>
        {x.det && !editing && (
          <div class="bkg-detbox">
            <p>
              <b>{x.det.kid}</b> · {x.det.school} · {districtTa(x.det.district)} ({x.det.district})
            </p>
            <p>
              {WAY_WORDS[x.det.way]}
              {x.det.way !== "collect" && ` · ${rs(totalOf(cfg, x.det.way))}`}
              {x.det.way === "app" && ` · last day ${slDate(cfg.appLastAt)}`}
            </p>
            {x.det.addr && <p class="bkg-addr">{x.det.addr}</p>}
            {x.det.tel && <p>For the delivery: {prettyPhone(x.det.tel)}</p>}
            {x.det.sibs.length > 0 && <p>Younger: {x.det.sibs.map((s) => `${s.name} (grade ${s.grade})`).join(", ")}</p>}
            {x.det.gifts.length > 0 && (
              <p>
                🎁 Gifts: {x.det.gifts.map((g) => `${g.name} (grade ${g.grade}, ${relWord(g.rel)}${g.tel ? `, ${prettyPhone(g.tel)}` : ""})`).join(", ")}
              </p>
            )}
            {x.kidsMade > 0 && <p class="muted">{x.kidsMade} children's apps made from their page.</p>}
          </div>
        )}
        {editing ? (
          <DetailsForm x={x} cfg={cfg} onDone={() => setEditing(false)} />
        ) : (
          !x.postAt &&
          !x.collAt && (
            <button type="button" class="btn small ghost" onClick={() => setEditing(true)}>
              {x.det ? "Change the details" : "Type their details (they sent them on WhatsApp)"}
            </button>
          )
        )}
      </section>

      <section class="mn-sec" aria-label={digital ? "Payment" : "Money and the book"}>
        <h3 class="mn-h">{digital ? "Payment" : "Money and the book"}</h3>
        {x.slipAt && !x.paidAt && !x.refAt && (
          <div class="bkg-acts">
            <button type="button" class="btn small primary" onClick={() => props.onOpen("slip")}>
              🧾 Slip sent {whenWords(x.slipAt, props.now)}: check it
            </button>
          </div>
        )}
        {isCod(x) ? (
          <div class="bkg-acts">
            {x.postAt ? (
              <button type="button" class="btn small ghost" onClick={() => confirm("Take back the sending?") && void act(() => mutate(api.bookings.setPost, { id: x.id, no: null }))}>
                Not sent
              </button>
            ) : (
              !x.retAt && (
                <button type="button" class="btn small" onClick={() => props.onOpen("post")}>
                  Sent…
                </button>
              )
            )}
            {x.paidAt ? (
              <button type="button" class="btn small ghost" onClick={() => confirm(`Take back "delivered" for ${x.name}?`) && void act(() => mutate(api.bookings.setDelivered, { id: x.id, cash: null }))}>
                Not delivered (take back {x.paid ? rs(x.paid) : ""})
              </button>
            ) : (
              x.postAt &&
              !x.retAt && (
                <button type="button" class="btn small" onClick={() => props.onOpen("deliver")}>
                  Delivered…
                </button>
              )
            )}
            {!x.paidAt && (
              <button
                type="button"
                class={`btn small${x.retAt ? " primary" : " ghost"}`}
                aria-pressed={!!x.retAt}
                onClick={() => (x.retAt || confirm(`${x.name} refused the parcel and it came back?`)) && void act(() => mutate(api.bookings.setReturned, { id: x.id, on: !x.retAt }))}
              >
                {x.retAt ? "✓ Came back" : "Came back (refused)…"}
              </button>
            )}
          </div>
        ) : (
          <div class="bkg-acts">
            {x.paidAt ? (
              <button
                type="button"
                class="btn small ghost"
                onClick={() => confirm(`Take back "paid" for ${x.name}?`) && void act(() => mutate(api.bookings.pay, { id: x.id, amount: null }))}
              >
                Not paid (take back {x.paid ? rs(x.paid) : ""})
              </button>
            ) : (
              <button type="button" class="btn small" onClick={() => props.onOpen("pay")}>
                Paid…
              </button>
            )}
            {/* the post: only for a family of the post (or, before it chooses, while the post is offered) */}
            {x.postAt ? (
              <button type="button" class="btn small ghost" onClick={() => confirm("Take back the post?") && void act(() => mutate(api.bookings.setPost, { id: x.id, no: null }))}>
                Not posted
              </button>
            ) : (
              x.paidAt &&
              ways.includes("post") && (
                <button type="button" class="btn small" onClick={() => props.onOpen("post")}>
                  Posted…
                </button>
              )
            )}
            {/* the class: only for a family that collects there (or, before it chooses, while the class is offered) */}
            {x.collAt ? (
              <button type="button" class="btn small ghost" onClick={() => void act(() => mutate(api.bookings.setCollected, { id: x.id, on: false }))}>
                Not collected
              </button>
            ) : (
              !x.postAt &&
              ways.includes("collect") && (
                <button type="button" class="btn small" onClick={() => props.onOpen("collect")}>
                  Collected…
                </button>
              )
            )}
          </div>
        )}
        {x.postAt && !isCod(x) && (
          <div class="bkg-acts">
            <button type="button" class={`btn small${x.arrAt ? " primary" : ""}`} aria-pressed={!!x.arrAt} onClick={() => void act(() => mutate(api.bookings.setArrived, { id: x.id, v: x.arrAt ? "clear" : "yes" }))}>
              {x.arrAt ? "✓ Arrived" : "Arrived"}
            </button>
            <button type="button" class={`btn small${x.missAt && !x.arrAt ? " primary" : ""}`} aria-pressed={!!x.missAt && !x.arrAt} onClick={() => void act(() => mutate(api.bookings.setArrived, { id: x.id, v: x.missAt ? "clear" : "no" }))}>
              Not yet
            </button>
          </div>
        )}
        {x.paidAt && (
          <div class="bkg-acts">
            <button
              type="button"
              class={`btn small${x.refAt ? " primary" : " ghost"}`}
              aria-pressed={!!x.refAt}
              onClick={() => (x.refAt || confirm(`Money given back to ${x.name}?${digital ? " Their app closes." : ""}`)) && void act(() => mutate(api.bookings.setRefund, { id: x.id, on: !x.refAt }))}
            >
              {x.refAt ? "✓ Refunded" : "Refunded…"}
            </button>
          </div>
        )}
        {digital && !x.paidAt && !x.slipAt && <small class="muted">Mark Paid only when you see {rs(totalOf(cfg, "app"))} in your bank app or SMS with {x.code}: everything opens then.</small>}
      </section>

      {(appReady(x) || x.app || (digital && !x.refAt)) && (
        <section class="mn-sec" aria-label="The app">
          <h3 class="mn-h">
            The ARISTORA app <small>{x.app ? appWords(x.app, props.now) : "not made yet"}</small>
          </h3>
          <div class="bkg-acts">
            {appReady(x) && (
              <button
                type="button"
                class="btn small"
                onClick={() => void act(() => makeAppFor(x), `${x.app ? "A new join link" : "The app is made"}: send ${isCod(x) ? "MD" : "M3"}${x.app ? " again" : ""}.`)}
              >
                {x.app ? "New join link" : "Make the app"}
              </button>
            )}
            {x.app &&
              (typeof x.app.until === "number" && x.app.until <= props.now ? (
                <button type="button" class="btn small" onClick={() => void act(() => mutate(api.bookings.closeApp, { id: x.id, on: false }), "Open again.")}>
                  Open again
                </button>
              ) : (
                <button
                  type="button"
                  class="btn small ghost bkg-x"
                  onClick={() => confirm(`Close ${x.name}'s app now? They can't open it until you open it again${x.paidAt ? "" : " or they pay"}.`) && void act(() => mutate(api.bookings.closeApp, { id: x.id, on: true }), "Closed.")}
                >
                  Close the app
                </button>
              ))}
          </div>
          {x.app ? (
            <small class="muted">
              {x.app.on === false && <b>They haven't opened it yet: call them, or send their link again. </b>}
              {x.paidAt ? `Paid: everything is open till ${slDate(typeof x.app.until === "number" ? x.app.until : FREE_UNTIL)}.` : "Not paid: only the first parts open, until the free hours end (Settings). Paid opens everything at once."} The join
              link works once, for 7 days (the index and code always work).
            </small>
          ) : (
            !appReady(x) && <small class="muted">It opens when they finish the 4 steps on their link (the free part), and everything at Paid.</small>
          )}
        </section>
      )}

      <section class="mn-sec" aria-label="Other">
        <div class="bkg-acts">
          <a class="btn small" href={`tel:${x.phone}`}>
            Call {prettyPhone(x.phone)}
          </a>
          <button type="button" class={`btn small${x.ok ? " primary" : " ghost"}`} aria-pressed={!!x.ok} onClick={() => void act(() => mutate(api.bookings.confirm, { id: x.id, ok: !x.ok }))}>
            {x.ok ? "✓ Called" : "Called"}
          </button>
          <button
            type="button"
            class="btn small ghost bkg-x"
            onClick={async () => {
              if (!confirm(`Remove ${x.name}'s booking (${x.code})? This can't be undone.`)) return;
              if (await act(() => mutate(api.bookings.remove, { id: x.id }))) props.onClose();
            }}
          >
            Remove
          </button>
        </div>
      </section>
    </Sheet>
  );
}

const relWord = (k: string) => RELS.find(([r]) => r === k)?.[2] ?? k;
/** The ways in his details form. */
const FORM_WAY: Record<BookWay, string> = { app: "In the app", post: "By post", cod: "Cash on delivery", collect: "Collects at class" };

function DetailsForm(props: { x: BookingRow; cfg: BookCfg; onDone: () => void }) {
  const d = props.x.det;
  const [kid, setKid] = useState(d?.kid ?? props.x.name);
  const [school, setSchool] = useState(d?.school ?? "");
  const [district, setDistrict] = useState(d?.district ?? "");
  const [way, setWay] = useState<BookWay>(d?.way ?? "app");
  const [addr, setAddr] = useState(d?.addr ?? "");
  const [tel, setTel] = useState(d?.tel ?? "");
  const [sibs, setSibs] = useState<{ name: string; grade: number }[]>(d?.sibs ?? []);
  const [gifts, setGifts] = useState<BookGift[]>(d?.gifts ?? []);
  const [busy, setBusy] = useState(false);
  const offered = (["app", "post", "cod", "collect"] as BookWay[]).filter((w) => waysOn(props.cfg).includes(w) || d?.way === w);
  const save = async () => {
    setBusy(true);
    const ok = await act(
      () =>
        mutate(api.bookings.saveDetails, {
          id: props.x.id,
          kid,
          school,
          district,
          way,
          addr,
          tel,
          sibs: sibs.filter((s) => s.name.trim()),
          gifts: gifts.filter((g) => g.name.trim()),
        }),
      "Saved.",
    );
    setBusy(false);
    if (ok) props.onDone();
  };
  return (
    <div class="bkg-form">
      <label class="rc-prize">
        <span>Student's name</span>
        <input value={kid} maxLength={60} onInput={(e) => setKid((e.target as HTMLInputElement).value)} />
      </label>
      <label class="rc-prize">
        <span>School</span>
        <input value={school} maxLength={60} onInput={(e) => setSchool((e.target as HTMLInputElement).value)} />
      </label>
      <label class="rc-prize">
        <span>District</span>
        <select value={district} onChange={(e) => setDistrict((e.target as HTMLSelectElement).value)}>
          <option value="">Pick…</option>
          {DISTRICTS.map(([en, ta]) => (
            <option key={en} value={en}>
              {ta} ({en})
            </option>
          ))}
        </select>
      </label>
      {/* the ways offered now and the family's own (29 Nov 2026: no post or cash on delivery while they are off) */}
      {offered.length > 1 && (
        <div class="segc plain" role="group" aria-label="How">
          {offered.map((w) => (
            <button key={w} type="button" class={`segc-b${way === w ? " on" : ""}`} aria-pressed={way === w} onClick={() => setWay(w)}>
              {FORM_WAY[w]}
            </button>
          ))}
        </div>
      )}
      {(way === "post" || way === "cod") && (
        <label class="rc-prize">
          <span>Full address</span>
          <textarea rows={4} maxLength={300} value={addr} onInput={(e) => setAddr((e.target as HTMLTextAreaElement).value)} />
        </label>
      )}
      {(way === "post" || way === "cod") && (
        <label class="rc-prize">
        <span>Phone for the postman or courier (empty = their WhatsApp)</span>
        <input value={tel} inputMode="tel" maxLength={16} onInput={(e) => setTel((e.target as HTMLInputElement).value)} />
      </label>
      )}
      <div class="bkg-sibs">
        <span>Younger brothers and sisters (grade 6 to 11)</span>
        {sibs.map((s, i) => (
          <div key={i} class="bkg-sib">
            <input value={s.name} maxLength={60} placeholder="Name" aria-label="Name" onInput={(e) => setSibs(sibs.map((y, j) => (j === i ? { ...y, name: (e.target as HTMLInputElement).value } : y)))} />
            <select value={s.grade} aria-label="Grade" onChange={(e) => setSibs(sibs.map((y, j) => (j === i ? { ...y, grade: Number((e.target as HTMLSelectElement).value) } : y)))}>
              {[6, 7, 8, 9, 10, 11].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <button type="button" class="btn small ghost" aria-label="Remove" onClick={() => setSibs(sibs.filter((_, j) => j !== i))}>
              ✕
            </button>
          </div>
        ))}
        {sibs.length < SIBS_MAX && (
          <button type="button" class="btn small ghost" onClick={() => setSibs([...sibs, { name: "", grade: 8 }])}>
            + One more
          </button>
        )}
      </div>
      <div class="bkg-sibs">
        <span>🎁 Cousins', relatives', friends' children they give the app to (grade 6 to 11)</span>
        {gifts.map((g, i) => {
          const set = (p: Partial<BookGift>) => setGifts(gifts.map((y, j) => (j === i ? { ...y, ...p } : y)));
          return (
            <div key={i} class="bkg-sib bkg-gift">
              <input value={g.name} maxLength={60} placeholder="Name" aria-label="Name" onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} />
              <select value={g.grade} aria-label="Grade" onChange={(e) => set({ grade: Number((e.target as HTMLSelectElement).value) })}>
                {[6, 7, 8, 9, 10, 11].map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
              <select value={g.rel} aria-label="Who" onChange={(e) => set({ rel: (e.target as HTMLSelectElement).value })}>
                {RELS.map(([k, , w]) => (
                  <option key={k} value={k}>
                    {w}
                  </option>
                ))}
              </select>
              <input value={g.tel} inputMode="tel" maxLength={16} placeholder="Parent's WhatsApp" aria-label="Parent's WhatsApp" onInput={(e) => set({ tel: (e.target as HTMLInputElement).value })} />
              <button type="button" class="btn small ghost" aria-label="Remove" onClick={() => setGifts(gifts.filter((_, j) => j !== i))}>
                ✕
              </button>
            </div>
          );
        })}
        {gifts.length < GIFTS_MAX && (
          <button type="button" class="btn small ghost" onClick={() => setGifts([...gifts, { name: "", grade: 8, rel: "cousin", tel: "" }])}>
            + A gift
          </button>
        )}
      </div>
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={busy} onClick={() => void save()}>
          Save the details
        </button>
        <button type="button" class="btn ghost" onClick={props.onDone}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function PaySheet(props: { x: BookingRow; cfg: BookCfg; onClose: () => void }) {
  const { x, cfg } = props;
  const want = totalOf(cfg, x.det?.way ?? "app");
  const [a, setA] = useState(String(x.paid ?? want));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    if (await act(() => mutate(api.bookings.pay, { id: x.id, amount: Number(a) }))) {
      // His answer: the app "minutes after paying": made now, so M3 carries the join link, the index and the code.
      const made = await act(() => makeAppFor(x));
      toast(made ? `Paid: ${x.name}. The app is made: now send M3.` : `Paid: ${x.name}. The app wasn't made: ⋯ → Make the app.`);
      props.onClose();
    }
    setBusy(false);
  };
  return (
    <Sheet title={`Paid: ${x.name}`} sub={`${x.code} · their total ${rs(want)}`} onClose={props.onClose}>
      <p class="boss-say">Mark it only when you see the money in your bank app or SMS, with {x.code} as the reference. A slip photo can be edited.</p>
      <label class="rc-prize">
        <span>Amount paid (rupees)</span>
        <input value={a} inputMode="numeric" onInput={(e) => setA((e.target as HTMLInputElement).value.replace(/\D/g, ""))} />
      </label>
      {Number(a) > 0 && Number(a) < want && <p class="bkg-warn">That is {rs(want - Number(a))} short of their total. Ask for the rest before posting.</p>}
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={busy || !(Number(a) > 0)} onClick={() => void save()}>
          Paid {Number(a) > 0 ? rs(Number(a)) : ""}
        </button>
      </div>
    </Sheet>
  );
}

function PostSheet(props: { x: BookingRow; onClose: () => void }) {
  const { x } = props;
  const cod = isCod(x);
  const [no, setNo] = useState(x.post ?? "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    if (await act(() => mutate(api.bookings.setPost, { id: x.id, no }))) {
      if (cod) {
        // Cash on delivery: the app comes with the parcel (MD carries its join link, the index and the code).
        const made = await act(() => makeAppFor(x));
        toast(made ? `Sent: ${x.name}. Now send MD.` : `Sent: ${x.name}. The app wasn't made: ⋯ → Make the app.`);
      } else toast(`Posted: ${x.name}. Now send M4.`);
      props.onClose();
    }
    setBusy(false);
  };
  return (
    <Sheet title={`${cod ? "Sent" : "Posted"}: ${x.name}`} sub={x.code} onClose={props.onClose}>
      <label class="rc-prize">
        <span>{cod ? "The courier's tracking number (from its receipt)" : "Registered post number (from the post office receipt)"}</span>
        <input value={no} maxLength={40} autoCapitalize="characters" onInput={(e) => setNo((e.target as HTMLInputElement).value)} />
      </label>
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={busy || no.trim().length < 3} onClick={() => void save()}>
          {cod ? "Sent" : "Posted"}
        </button>
      </div>
    </Sheet>
  );
}

/** The bank slip the family sent from its link: look, check your bank, then Paid (a slip alone can be edited). */
function SlipSheet(props: { x: BookingRow; cfg: BookCfg; onClose: () => void; onPay: () => void }) {
  const { x } = props;
  const url = useQuery<string | null>(api.bookings.slipUrl, { id: x.id });
  return (
    <Sheet title={`Slip: ${x.name}`} sub={`${x.code} · their total ${rs(totalOf(props.cfg, x.det?.way ?? "app"))}`} onClose={props.onClose}>
      {url === undefined ? <p class="muted">Loading…</p> : url ? <img class="bkg-slip" src={url} alt="The bank slip" /> : <p class="muted">No slip.</p>}
      <p class="boss-say">Check your bank app or SMS for this amount with {x.code}. A slip photo can be edited: the bank is the proof.</p>
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={!!x.paidAt} onClick={props.onPay}>
          Paid…
        </button>
      </div>
    </Sheet>
  );
}

/** Cash on delivery: the courier delivered it and collected the cash (it reaches his account later). */
function DeliverSheet(props: { x: BookingRow; cfg: BookCfg; onClose: () => void }) {
  const { x, cfg } = props;
  const [a, setA] = useState(String(totalOf(cfg, "cod")));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    if (await act(() => mutate(api.bookings.setDelivered, { id: x.id, cash: Number(a) }), `Delivered: ${x.name}.`)) props.onClose();
    setBusy(false);
  };
  return (
    <Sheet title={`Delivered: ${x.name}`} sub={`${x.code} · 🚚 ${x.post ?? ""}`} onClose={props.onClose}>
      <p class="boss-say">Mark it when the courier's page or SMS says delivered and paid.</p>
      <label class="rc-prize">
        <span>Cash the courier collected (rupees)</span>
        <input value={a} inputMode="numeric" onInput={(e) => setA((e.target as HTMLInputElement).value.replace(/\D/g, ""))} />
      </label>
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={busy || !(Number(a) > 0)} onClick={() => void save()}>
          Delivered {Number(a) > 0 ? rs(Number(a)) : ""}
        </button>
      </div>
    </Sheet>
  );
}

function CollectSheet(props: { x: BookingRow; cfg: BookCfg; onClose: () => void }) {
  const { x, cfg } = props;
  const [a, setA] = useState(String(cfg.price));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    if (await act(() => mutate(api.bookings.setCollected, { id: x.id, on: true, cash: x.paidAt ? undefined : Number(a) }), `Collected: ${x.name}.`)) props.onClose();
    setBusy(false);
  };
  return (
    <Sheet title={`Collected: ${x.name}`} sub={x.code} onClose={props.onClose}>
      {x.paidAt ? (
        <p class="boss-say">Paid already ({x.paid ? rs(x.paid) : ""}).</p>
      ) : (
        <label class="rc-prize">
          <span>Cash taken (rupees)</span>
          <input value={a} inputMode="numeric" onInput={(e) => setA((e.target as HTMLInputElement).value.replace(/\D/g, ""))} />
        </label>
      )}
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={busy || (!x.paidAt && !(Number(a) > 0))} onClick={() => void save()}>
          Collected
        </button>
      </div>
    </Sheet>
  );
}

/** A code like the website's (made here: the server's random numbers are seeded). */
function newCode(): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = new Uint8Array(4);
  crypto.getRandomValues(b);
  return `OL26-${[...b].map((x) => abc[x % abc.length]).join("")}`;
}

function AddSheet(props: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const r = await mutate(api.bookings.addHand, { name, phone, ref: ref.trim() || NOBODY, code: newCode() });
      toast(r.again ? "Already booked: it is on the list." : `Added: ${name.trim()}.`);
      props.onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't save. Try again.", "error");
    }
    setBusy(false);
  };
  return (
    <Sheet title="Add a booking" sub="One that came on WhatsApp" onClose={props.onClose}>
      <label class="rc-prize">
        <span>Student's name</span>
        <input value={name} maxLength={60} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </label>
      <label class="rc-prize">
        <span>WhatsApp number</span>
        <input value={phone} inputMode="tel" maxLength={16} placeholder="077 123 4567" onInput={(e) => setPhone((e.target as HTMLInputElement).value)} />
      </label>
      <label class="rc-prize">
        <span>Who told them (empty = nobody)</span>
        <input value={ref} maxLength={60} onInput={(e) => setRef((e.target as HTMLInputElement).value)} />
      </label>
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={busy || name.trim().length < 2 || phone.replace(/\D/g, "").length < 9} onClick={() => void save()}>
          Add
        </button>
      </div>
    </Sheet>
  );
}

/** "2026-12-03T21:00" in Sri Lanka ⇄ ms. */
const toLocal = (at: number) => new Date(at + 330 * 60_000).toISOString().slice(0, 16);
const fromLocal = (s: string) => Date.parse(`${s}:00+05:30`);

function CfgSheet(props: { cfg: CfgView; onClose: () => void }) {
  const c = props.cfg;
  const [f, setF] = useState({
    price: String(c.price),
    post: String(c.post || ""),
    bank: c.bank,
    wa: c.wa,
    me: c.me,
    place: c.place,
    video: c.video,
    video2: c.video2,
    last: toLocal(c.lastAt),
    back: c.backAt ? toLocal(c.backAt).slice(0, 10) : "",
    codFee: String(c.codFee || ""),
    courier: c.courier,
    codLast: toLocal(c.codLastAt),
    appLast: toLocal(c.appLastAt),
    trialHours: String(c.trialHours),
    predKey: c.predKey,
    predMins: String(c.predMins),
    hiText: c.hiText,
  });
  const [cod, setCod] = useState(c.cod);
  const [postOn, setPostOn] = useState(c.postOn);
  const [msg, setMsg] = useState<MsgId | null>(null);
  const [busy, setBusy] = useState(false);
  const field = (k: keyof typeof f, label: string, opts: { area?: boolean; num?: boolean; ph?: string; type?: string } = {}) => (
    <label class="rc-prize">
      <span>{label}</span>
      {opts.area ? (
        <textarea rows={4} value={f[k]} placeholder={opts.ph} onInput={(e) => setF({ ...f, [k]: (e.target as HTMLTextAreaElement).value })} />
      ) : (
        <input
          type={opts.type ?? "text"}
          value={f[k]}
          placeholder={opts.ph}
          inputMode={opts.num ? "numeric" : undefined}
          onInput={(e) => setF({ ...f, [k]: opts.num ? (e.target as HTMLInputElement).value.replace(/\D/g, "") : (e.target as HTMLInputElement).value })}
        />
      )}
    </label>
  );
  const save = async () => {
    setBusy(true);
    const ok = await act(
      () =>
        mutate(api.bookings.setCfg, {
          price: Number(f.price),
          post: Number(f.post || 0),
          bank: f.bank,
          wa: f.wa,
          me: f.me,
          place: f.place,
          video: f.video,
          video2: f.video2,
          lastAt: fromLocal(f.last),
          backAt: f.back ? Date.parse(`${f.back}T23:59:00+05:30`) : 0,
          cod,
          codFee: Number(f.codFee || 0),
          courier: f.courier,
          codLastAt: fromLocal(f.codLast),
          appLastAt: fromLocal(f.appLast),
          trialHours: Number(f.trialHours || 0),
          postOn,
          predKey: f.predKey,
          predMins: Number(f.predMins || 0),
        }),
      "Saved.",
    );
    setBusy(false);
    if (ok) props.onClose();
  };
  const pickPaper = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "application/pdf") return toast("That isn't a PDF.", "error");
    await act(async () => {
      const id = await upload(api.bookings.tasteUrl, file);
      await mutate(api.bookings.setPaper, { file: id as Id<"_storage"> });
    }, "The prediction paper's PDF is in: paid families download it from the app.");
  };
  const pickTaste = async (file: File | undefined) => {
    if (!file) return;
    await act(async () => {
      const id = await upload(api.bookings.tasteUrl, file);
      await mutate(api.bookings.setTaste, { file: id as Id<"_storage"> });
    }, "The picture is on the families' page.");
  };
  return (
    <Sheet title="Bookings: settings" sub="What families see and what the messages say" onClose={props.onClose} cls="bkg-sheet">
      <div class="bkg-video">{field("video", "▶ The 3-minute video's link: the first thing in M1 (YouTube, unlisted)", { ph: "https://youtu.be/…" })}</div>
      {field("price", "The book (rupees)", { num: true })}
      {field("bank", "Your bank account, as families should see it (bank, branch, name, number)", { area: true, ph: "Bank\nBranch\nAccount name\nAccount number" })}
      {field("wa", "Your WhatsApp number: families message it first, and send their slips there", { ph: "077 123 4567" })}
      {!c.wa && <p class="bkg-warn">Without it the booking page can't show its WhatsApp button, and every family's link goes by SMS.</p>}
      {field("me", "Your name in the messages", { ph: "your name" })}
      {field("hiText", "What a family sends YOU on WhatsApp after booking ({name} and {code} are filled in)", { area: true, ph: HI_WORDS })}
      <section class="mn-sec" aria-label="The app">
        <h3 class="mn-h">
          The book in the app <small>the way for families outside your area</small>
        </h3>
        {field("appLast", "Last moment to pay for the app", { type: "datetime-local" })}
        {field("trialHours", "Free hours before an unpaid app closes (0 = until that last moment)", { num: true })}
        {field("predKey", "The prediction paper's book in the app (its key; empty = OLS-U99-SK)", { ph: "OLS-U99-SK" })}
        {field("predMins", "The whole prediction paper's minutes: the exam clock on each Level (0 = no clock)", { num: true, ph: "300" })}
        <div class="bkg-acts">
          <label class="btn small">
            {c.paper ? `Change the print PDF (${c.paperKb} KB)` : "Add the print PDF (paid families download it)"}
            <input type="file" accept="application/pdf" class="bkg-file" aria-label="Prediction paper PDF" onChange={(e) => void pickPaper((e.target as HTMLInputElement).files?.[0])} />
          </label>
        </div>
      </section>
      {field("video2", "The after-exam video's link: our prediction vs the real paper (M8)", { ph: "https://…" })}

      {/* The printed book (29 Nov 2026 evening, his: "only the digital selling"): each way's settings only while it is on. */}
      <section class="mn-sec" aria-label="The printed book">
        <h3 class="mn-h">
          The printed book <small>other ways: each off until you turn it on</small>
        </h3>
        {field("place", "Village families collect it at your class (Tamil; empty = not offered)", { ph: "எங்கட வகுப்பில், மாலை 4 முதல் 6 மணி வரை" })}
        <div class="bkg-way">
          <b>Bank + post</b>
          <div class="segc plain" role="group" aria-label="Post">
            <button type="button" class={`segc-b${postOn ? " on" : ""}`} aria-pressed={postOn} onClick={() => setPostOn(true)}>
              Offer it
            </button>
            <button type="button" class={`segc-b${!postOn ? " on" : ""}`} aria-pressed={!postOn} onClick={() => setPostOn(false)}>
              Off
            </button>
          </div>
        </div>
        {postOn && (
          <>
            {field("post", "Post for one packed book (rupees; weigh it at the post office)", { num: true, ph: "not weighed yet" })}
            {field("last", "Last moment to pay for bank + post", { type: "datetime-local" })}
            {field("back", "Money back if not arrived by (empty = no promise)", { type: "date" })}
          </>
        )}
        <div class="bkg-way">
          <b>Cash on delivery</b>
          <div class="segc plain" role="group" aria-label="Cash on delivery">
            <button type="button" class={`segc-b${cod ? " on" : ""}`} aria-pressed={cod} onClick={() => setCod(true)}>
              Offer it
            </button>
            <button type="button" class={`segc-b${!cod ? " on" : ""}`} aria-pressed={!cod} onClick={() => setCod(false)}>
              Off
            </button>
          </div>
        </div>
        {cod && (
          <>
            {field("codFee", "Its extra charge for one book (rupees: the courier's delivery + cash fee)", { num: true, ph: "not set yet" })}
            {field("courier", "The courier's name (in the messages)", { ph: "Courier" })}
            {field("codLast", "Last moment to order cash on delivery", { type: "datetime-local" })}
          </>
        )}
      </section>
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={busy} onClick={() => void save()}>
          Save
        </button>
      </div>

      <section class="mn-sec" aria-label="Taste">
        <h3 class="mn-h">
          The 3-question taste <small>a picture on every family's page, before they pay</small>
        </h3>
        {c.tasteUrl && <img class="bkg-taste" src={c.tasteUrl} alt="The taste picture" />}
        <div class="bkg-acts">
          <label class="btn small">
            {c.tasteUrl ? "Change the picture" : "Add a picture"}
            <input type="file" accept="image/*" class="bkg-file" aria-label="Taste picture" onChange={(e) => void pickTaste((e.target as HTMLInputElement).files?.[0])} />
          </label>
          {c.tasteUrl && (
            <button type="button" class="btn small ghost" onClick={() => void act(() => mutate(api.bookings.setTaste, { file: null }))}>
              Remove
            </button>
          )}
        </div>
      </section>

      <section class="mn-sec" aria-label="Messages">
        <h3 class="mn-h">
          The messages' words <small>{"{name} {link} {code}… are filled in; a line whose brace is empty is left out"}</small>
        </h3>
        <ul class="bkg-msgs">
          {/* the messages of the ways on (a way turned on here brings its messages at once) */}
          {msgsOn({ ...c, postOn, cod, place: f.place.trim() }).map((id) => (
            <li key={id}>
              <button type="button" class="btn small ghost" onClick={() => setMsg(id)}>
                {msgLabel(id)}
              </button>
              {c.msgs[id] && <small class="muted">your words</small>}
            </li>
          ))}
        </ul>
      </section>
      {msg && <MsgSheet cfg={c} id={msg} onClose={() => setMsg(null)} />}
    </Sheet>
  );
}

function MsgSheet(props: { cfg: BookCfg; id: MsgId; onClose: () => void }) {
  const m = { label: msgLabel(props.id) };
  const [t, setT] = useState(msgText(props.cfg, props.id));
  const save = async (text: string) => {
    if (await act(() => mutate(api.bookings.setCfg, { msg: { id: props.id, text } }), "Saved.")) props.onClose();
  };
  return (
    <Sheet title={m.label} sub="Braces: {name} {me} {ref} {video} {link} {code} {price} {deadline} {applast} {amount} {total} {date} {join} {index} {pin} {video2}; the printed book's: {post} {back} {place} {courier} {codline} {codtotal}. A line starting [digital] is only for families of the app, [printed] for a printed book's." onClose={props.onClose} cls="bkg-sheet">
      <textarea class="bkg-msgtext" rows={12} value={t} onInput={(e) => setT((e.target as HTMLTextAreaElement).value)} />
      <div class="bkg-acts">
        <button type="button" class="btn primary" onClick={() => void save(t)}>
          Save
        </button>
        <button type="button" class="btn ghost" onClick={() => confirm("Back to the first words?") && void save("")}>
          Back to the first words
        </button>
      </div>
    </Sheet>
  );
}

/** The address labels of everyone paid, by post, not posted yet: 14 to an A4 page (2 × 7), printed from this page. */
function LabelsSheet(props: { rows: BookingRow[]; cfg: BookCfg; onClose: () => void }) {
  const print = () => {
    const box = document.createElement("div");
    box.id = "bkg-print";
    for (let i = 0; i < props.rows.length; i += 14) {
      const page = document.createElement("div");
      page.className = "lbl-page";
      for (const x of props.rows.slice(i, i + 14)) {
        const l = document.createElement("div");
        l.className = "lbl";
        const name = document.createElement("b");
        name.textContent = x.det?.kid ?? x.name;
        l.appendChild(name);
        for (const line of (x.det?.addr ?? "").split("\n")) {
          const p = document.createElement("div");
          p.textContent = line;
          l.appendChild(p);
        }
        const tail = document.createElement("div");
        tail.className = "lbl-tail";
        tail.textContent = `${x.det?.district ?? ""} · ${prettyPhone(x.det?.tel || x.phone)} · ${x.code}`;
        l.appendChild(tail);
        if (isCod(x)) {
          const c = document.createElement("div");
          c.className = "lbl-cod";
          c.textContent = `COD: Rs ${totalOf(props.cfg, "cod").toLocaleString("en-US")}`;
          l.appendChild(c);
        }
        page.appendChild(l);
      }
      box.appendChild(page);
    }
    document.body.appendChild(box);
    document.body.classList.add("printing-labels");
    const done = () => {
      document.body.classList.remove("printing-labels");
      box.remove();
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
    // Some phones never say "afterprint": tidy up when the page is used again.
    window.setTimeout(() => document.addEventListener("pointerdown", done, { once: true }), 1000);
  };
  return (
    <Sheet title={`Labels: ${props.rows.length}`} sub="Paid by bank, or cash on delivery · not sent yet · 14 to an A4 page" onClose={props.onClose}>
      <ul class="bkg-lbls">
        {props.rows.map((x) => (
          <li key={x.id}>
            <b>{x.det?.kid ?? x.name}</b> · {x.det?.district} · {x.code}
            {isCod(x) && <em> · COD {rs(totalOf(props.cfg, "cod"))}</em>}
          </li>
        ))}
      </ul>
      <div class="bkg-acts">
        <button type="button" class="btn primary" onClick={print}>
          Print the labels
        </button>
      </div>
      <small class="muted">After posting each one, tap Posted (or Sent, for cash on delivery) and type its number: then send M4 (or MD).</small>
    </Sheet>
  );
}
