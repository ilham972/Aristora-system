// Settings → Bookings (26 Nov 2026, the founder: "instead of Google Form ... in our Aristora system app ... create
// another page for bookings"): what students book on aristora.org/ol-prediction-2026 (the O/L Prediction Paper 2026,
// until 30 November). Since 28 Nov 2026 (his "build the complete system", the plan after booking) every step after it:
// the next message for each family filled in for one tap on WhatsApp (M1 to M9, his own words in the settings), the
// family's link and the details they give there (or he types them), Paid, Posted with the registered number or
// collected at the class, arrived, refunded; the address labels to print; who brought them (Paid ones count). The owner,
// and the people he gives the Bookings extra; his settings (bank, price, words) are the owner's.

import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import type { BookingRow, BookStats, CfgView } from "../convex/bookings";
import {
  BOOK_STEPS,
  DISTRICTS,
  fillMsg,
  MSG_IDS,
  MSGS,
  msgText,
  nextMsg,
  NOBODY,
  orderLink,
  personRef,
  prettyPhone,
  referrals,
  SIBS_MAX,
  STEP_WORDS,
  stepOf,
  taDate,
  totalOf,
  type BookCfg,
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

type Filter = "all" | "send" | BookStep;

function whenWords(at: number, now: number): string {
  const days = slDayNo(now) - slDayNo(at);
  const day = days === 0 ? "Today" : days === 1 ? "Yesterday" : slDate(at);
  return `${day}, ${slClock(at)}`;
}

const wa = (phone: string, text?: string) => `https://wa.me/94${phone.slice(1)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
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
export function varsOf(b: BookingRow, cfg: BookCfg): Record<string, string> {
  const way = b.det?.way ?? null;
  return {
    name: b.name,
    me: cfg.me,
    ref: personRef(b.ref),
    video: cfg.video,
    video2: cfg.video2,
    link: b.key ? orderLink(b.key) : "",
    code: b.code,
    deadline: taDate(cfg.lastAt, true),
    amount: b.paid ? String(b.paid) : "",
    total: String(totalOf(cfg, way)),
    date: b.paidAt ? taDate(b.paidAt) : "",
    place: cfg.place,
    post: b.post ?? "",
    back: cfg.backAt ? taDate(cfg.backAt) : "",
    join: JOINS.get(b.id) ?? "",
    index: b.app ? String(b.app.index) : "",
    pin: b.app?.code ?? "",
    n: "",
    until: "",
    passes: "",
  };
}

/** One message for one family, filled in. */
export function msgFor(b: BookingRow, cfg: BookCfg, id: MsgId): string {
  const way = b.det?.way;
  const vars = varsOf(b, cfg);
  return fillMsg(msgText(cfg, id), vars, { post: way === "post", collect: way === "collect", app: !!(vars.join || vars.index), paid: !!b.paidAt });
}

const shortLabel = (id: MsgId) => MSGS.find((m) => m.id === id)!.label.split(" · ")[0];

export function BookingsList() {
  const data = useQuery<{ seenAt: number; items: BookingRow[]; stats: BookStats }>(api.bookings.list, {});
  const cfg = useQuery<CfgView>(api.bookings.cfg, {});
  // What was new when the page opened stays marked while it is open (the server's mark moves at once).
  const [before, setBefore] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<{ kind: "more" | "pay" | "post" | "collect"; id: Id<"bookings"> } | null>(null);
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
  // After the exam M8 (Founding Family): every paid family's passes live on its own link.
  const nexts = new Map(all.map((x) => [x.id, nextMsg(x, now, cfg, !!x.paidAt && !x.refAt)]));
  const n = (s: BookStep) => all.filter((x) => steps.get(x.id) === s).length;
  const paidRows = all.filter((x) => x.paidAt && !x.refAt);
  const money = paidRows.reduce((a, x) => a + (x.paid ?? 0), 0);
  const toSend = all.filter((x) => nexts.get(x.id)).length;
  const toLabel = all.filter((x) => x.paidAt && !x.refAt && x.det?.way === "post" && !x.postAt);
  const q = find.trim().toLowerCase();
  const shown = all.filter(
    (x) =>
      (filter === "all" || (filter === "send" ? !!nexts.get(x.id) : steps.get(x.id) === filter)) &&
      (!q || `${x.name} ${x.phone} ${x.code} ${x.ref} ${x.det?.kid ?? ""} ${x.det?.district ?? ""}`.toLowerCase().includes(q)),
  );
  const refs = referrals(all.map((x) => ({ ref: x.ref, ok: x.paidAt && !x.refAt ? x.paidAt : undefined })));
  const sel = open ? all.find((x) => x.id === open.id) ?? null : null;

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
          Tap the green button: WhatsApp opens with that family's next message; press Send there. Last day for posted books: {taDate(cfg.lastAt, true)}.
        </small>
        <small class="bkg-nums">
          {n("posted") + n("done")} posted or collected · {data.stats.apps} apps made, {data.stats.inApp} signed in
          {data.stats.passes > 0 ? ` · ${data.stats.passes} gift passes, ${data.stats.used} used, ${data.stats.done} started` : ""}
          {data.stats.kids > 0 ? ` · ${data.stats.kids} younger children's apps` : ""}
        </small>
        {!cfg.bank && <small class="bkg-warn">{cfg.owner ? "Your bank details aren't set: Settings below." : "The owner hasn't set the bank details yet."}</small>}
        {cfg.post === 0 && <small class="bkg-warn">The post isn't set: families see "Rs {cfg.price} + post".</small>}
      </section>

      <div class="bkg-tools">
        <button type="button" class="btn small" onClick={() => setAdding(true)}>
          + Add a booking
        </button>
        <button type="button" class="btn small" disabled={toLabel.length === 0} onClick={() => setLabels(true)}>
          Labels{toLabel.length ? ` (${toLabel.length})` : ""}
        </button>
        {cfg.owner && (
          <button type="button" class="btn small ghost" onClick={() => setSetting(true)}>
            Settings
          </button>
        )}
      </div>

      <input class="bkg-find" type="search" value={find} placeholder="Find a name, number or code" aria-label="Find a booking" onInput={(e) => setFind((e.target as HTMLInputElement).value)} />

      <div class="segc plain fbk-filter bkg-steps" role="group" aria-label="Show">
        {(
          [
            ["all", `All ${all.length}`],
            ["send", `To send ${toSend}`],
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
      {sel && open?.kind === "collect" && <CollectSheet x={sel} cfg={cfg} onClose={() => setOpen(null)} />}
      {adding && <AddSheet onClose={() => setAdding(false)} />}
      {setting && cfg.owner && <CfgSheet cfg={cfg} onClose={() => setSetting(false)} />}
      {labels && <LabelsSheet rows={toLabel} onClose={() => setLabels(false)} />}
    </div>
  );
}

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

/** A message's WhatsApp button: opens WhatsApp with it filled in, and notes it was sent. */
function MsgLink(props: { x: BookingRow; cfg: BookCfg; id: MsgId; cls?: string; children: ComponentChildren }) {
  const { x, id } = props;
  const needsLink = /\{link\}/.test(msgText(props.cfg, id));
  if (needsLink && !x.key) {
    return (
      <button type="button" class={props.cls ?? "btn small"} disabled title="Making the family's link…">
        {props.children}
      </button>
    );
  }
  return (
    <a
      class={props.cls ?? "btn small"}
      href={wa(x.phone, msgFor(x, props.cfg, id))}
      target="_blank"
      rel="noopener"
      onClick={() => void mutate(api.bookings.mark, { id: x.id, m: id, on: true }).catch(() => {})}
    >
      {props.children}
    </a>
  );
}

function BookItem(props: { x: BookingRow; step: BookStep; next: MsgId | null; cfg: BookCfg; now: number; isNew: boolean; onOpen: (k: "more" | "pay" | "post" | "collect") => void }) {
  const { x, step, next, cfg } = props;
  const d = x.det;
  return (
    <li class={`fbk-item bkg-item s-${step}${props.isNew ? " new" : ""}`}>
      <div class="fbk-w">
        <div class="fbk-top">
          <b>{x.name}</b>
          <span class="fbk-topic">{x.code}</span>
          <span class={`bkg-step s-${step}`}>{STEP_WORDS[step]}</span>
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
            {d.kid} · {d.school} · {districtTa(d.district)} · <b>{d.way === "post" ? "Post" : "Collects at class"}</b>
            {d.sibs.length > 0 && <span> · {d.sibs.length} younger</span>}
          </p>
        )}
        {(x.paidAt || x.postAt || x.collAt || x.refAt || x.missAt) && (
          <p class="bkg-det">
            {x.paidAt && (
              <span>
                ✓ Paid {x.paid ? rs(x.paid) : ""} · {slDate(x.paidAt)}
              </span>
            )}
            {x.postAt && <span> · 📮 {x.post}</span>}
            {x.collAt && <span> · collected</span>}
            {x.arrAt && <span> · arrived</span>}
            {x.missAt && !x.arrAt && <span class="bkg-warnw"> · not arrived yet</span>}
            {x.refAt && <span class="bkg-warnw"> · refunded</span>}
          </p>
        )}
        <small class="muted">{whenWords(x.at, props.now)}</small>
        <div class="bkg-acts">
          {next && (
            <MsgLink x={x} cfg={cfg} id={next} cls="btn small primary bkg-next">
              {shortLabel(next)} ▸ WhatsApp
            </MsgLink>
          )}
          {!x.paidAt && d?.way !== "collect" && (
            <button type="button" class="btn small" onClick={() => props.onOpen("pay")}>
              Paid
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

function MoreSheet(props: { x: BookingRow; cfg: BookCfg; now: number; onClose: () => void; onOpen: (k: "pay" | "post" | "collect") => void }) {
  const { x, cfg } = props;
  const [editing, setEditing] = useState(false);
  const owner = (cfg as CfgView).owner;
  const link = x.key ? orderLink(x.key) : null;
  return (
    <Sheet title={x.name} sub={`${x.code} · ${prettyPhone(x.phone)} · ${STEP_WORDS[stepOf(x)]}`} onClose={props.onClose} cls="bkg-sheet">
      <section class="mn-sec" aria-label="Messages">
        <h3 class="mn-h">Messages</h3>
        <ul class="bkg-msgs">
          {MSG_IDS.map((id) => {
            const m = MSGS.find((y) => y.id === id)!;
            const at = x.sent[id];
            return (
              <li key={id}>
                <MsgLink x={x} cfg={cfg} id={id} cls={`btn small${at ? "" : " primary"}`}>
                  {m.label}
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
            <p>{x.det.way === "post" ? "By post" : "Collects at the class"}</p>
            {x.det.addr && <p class="bkg-addr">{x.det.addr}</p>}
            {x.det.tel && <p>Postman: {prettyPhone(x.det.tel)}</p>}
            {x.det.sibs.length > 0 && <p>Younger: {x.det.sibs.map((s) => `${s.name} (grade ${s.grade})`).join(", ")}</p>}
          </div>
        )}
        {editing ? (
          <DetailsForm x={x} onDone={() => setEditing(false)} />
        ) : (
          !x.postAt &&
          !x.collAt && (
            <button type="button" class="btn small ghost" onClick={() => setEditing(true)}>
              {x.det ? "Change the details" : "Type their details (they sent them on WhatsApp)"}
            </button>
          )
        )}
      </section>

      <section class="mn-sec" aria-label="Money and the book">
        <h3 class="mn-h">Money and the book</h3>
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
          {x.postAt ? (
            <button type="button" class="btn small ghost" onClick={() => confirm("Take back the post?") && void act(() => mutate(api.bookings.setPost, { id: x.id, no: null }))}>
              Not posted
            </button>
          ) : (
            x.paidAt &&
            x.det?.way !== "collect" && (
              <button type="button" class="btn small" onClick={() => props.onOpen("post")}>
                Posted…
              </button>
            )
          )}
          {x.collAt ? (
            <button type="button" class="btn small ghost" onClick={() => void act(() => mutate(api.bookings.setCollected, { id: x.id, on: false }))}>
              Not collected
            </button>
          ) : (
            !x.postAt && (
              <button type="button" class="btn small" onClick={() => props.onOpen("collect")}>
                Collected…
              </button>
            )
          )}
        </div>
        {x.postAt && (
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
              onClick={() => (x.refAt || confirm(`Money given back to ${x.name}?`)) && void act(() => mutate(api.bookings.setRefund, { id: x.id, on: !x.refAt }))}
            >
              {x.refAt ? "✓ Refunded" : "Refunded…"}
            </button>
          </div>
        )}
      </section>

      {x.paidAt && !x.refAt && (
        <section class="mn-sec" aria-label="The app">
          <h3 class="mn-h">
            The ARISTORA app <small>{x.app ? `Index ${x.app.index} · Code ${x.app.code}` : "not made yet"}</small>
          </h3>
          <div class="bkg-acts">
            <button type="button" class="btn small" onClick={() => void act(() => makeAppFor(x), x.app ? "A new join link: send M3 again." : "The app is made: send M3.")}>
              {x.app ? "New join link" : "Make the app"}
            </button>
          </div>
          <small class="muted">The join link works once, for 7 days, and only from this phone's M3 (the index and code always work).</small>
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
          {owner && (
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
          )}
        </div>
      </section>
    </Sheet>
  );
}

function DetailsForm(props: { x: BookingRow; onDone: () => void }) {
  const d = props.x.det;
  const [kid, setKid] = useState(d?.kid ?? props.x.name);
  const [school, setSchool] = useState(d?.school ?? "");
  const [district, setDistrict] = useState(d?.district ?? "");
  const [way, setWay] = useState<BookWay>(d?.way ?? "post");
  const [addr, setAddr] = useState(d?.addr ?? "");
  const [tel, setTel] = useState(d?.tel ?? "");
  const [sibs, setSibs] = useState<{ name: string; grade: number }[]>(d?.sibs ?? []);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const ok = await act(
      () => mutate(api.bookings.saveDetails, { id: props.x.id, kid, school, district, way, addr, tel, sibs: sibs.filter((s) => s.name.trim()) }),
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
      <div class="segc plain" role="group" aria-label="How">
        <button type="button" class={`segc-b${way === "post" ? " on" : ""}`} aria-pressed={way === "post"} onClick={() => setWay("post")}>
          By post
        </button>
        <button type="button" class={`segc-b${way === "collect" ? " on" : ""}`} aria-pressed={way === "collect"} onClick={() => setWay("collect")}>
          Collects at class
        </button>
      </div>
      {way === "post" && (
        <label class="rc-prize">
          <span>Full address</span>
          <textarea rows={4} maxLength={300} value={addr} onInput={(e) => setAddr((e.target as HTMLTextAreaElement).value)} />
        </label>
      )}
      <label class="rc-prize">
        <span>Phone for the postman (empty = their WhatsApp)</span>
        <input value={tel} inputMode="tel" maxLength={16} onInput={(e) => setTel((e.target as HTMLInputElement).value)} />
      </label>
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
  const want = totalOf(cfg, x.det?.way ?? "post");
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
  const [no, setNo] = useState(x.post ?? "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    if (await act(() => mutate(api.bookings.setPost, { id: x.id, no }), `Posted: ${x.name}. Now send M4.`)) props.onClose();
    setBusy(false);
  };
  return (
    <Sheet title={`Posted: ${x.name}`} sub={x.code} onClose={props.onClose}>
      <label class="rc-prize">
        <span>Registered post number (from the post office receipt)</span>
        <input value={no} maxLength={40} autoCapitalize="characters" onInput={(e) => setNo((e.target as HTMLInputElement).value)} />
      </label>
      <div class="bkg-acts">
        <button type="button" class="btn primary" disabled={busy || no.trim().length < 3} onClick={() => void save()}>
          Posted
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
  });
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
        }),
      "Saved.",
    );
    setBusy(false);
    if (ok) props.onClose();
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
      {field("price", "The book (rupees)", { num: true })}
      {field("post", "Post for one packed book (rupees; weigh it at the post office)", { num: true, ph: "not weighed yet" })}
      {field("bank", "Your bank account, as families should see it (bank, branch, name, number)", { area: true, ph: "Bank\nBranch\nAccount name\nAccount number" })}
      {field("wa", "Your WhatsApp number for the slips", { ph: "077 123 4567" })}
      {field("me", "Your name in the messages", { ph: "your name" })}
      {field("place", "Village families collect at (Tamil; empty = post only)", { ph: "எங்கட வகுப்பில், மாலை 4 முதல் 6 மணி வரை" })}
      {field("last", "Last moment to pay for a posted book", { type: "datetime-local" })}
      {field("back", "Money back if not arrived by (empty = no promise)", { type: "date" })}
      {field("video", "The Pay video's link (M1)", { ph: "https://…" })}
      {field("video2", "The Use video's link (M6)", { ph: "https://…" })}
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
          {MSGS.map((m) => (
            <li key={m.id}>
              <button type="button" class="btn small ghost" onClick={() => setMsg(m.id)}>
                {m.label}
              </button>
              {c.msgs[m.id] && <small class="muted">your words</small>}
            </li>
          ))}
        </ul>
      </section>
      {msg && <MsgSheet cfg={c} id={msg} onClose={() => setMsg(null)} />}
    </Sheet>
  );
}

function MsgSheet(props: { cfg: BookCfg; id: MsgId; onClose: () => void }) {
  const m = MSGS.find((y) => y.id === props.id)!;
  const [t, setT] = useState(msgText(props.cfg, props.id));
  const save = async (text: string) => {
    if (await act(() => mutate(api.bookings.setCfg, { msg: { id: props.id, text } }), "Saved.")) props.onClose();
  };
  return (
    <Sheet title={m.label} sub="Braces: {name} {me} {ref} {video} {link} {code} {deadline} {amount} {total} {date} {place} {post} {back} {video2}" onClose={props.onClose} cls="bkg-sheet">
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
function LabelsSheet(props: { rows: BookingRow[]; onClose: () => void }) {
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
    <Sheet title={`Labels: ${props.rows.length}`} sub="Paid, by post, not posted yet · 14 to an A4 page" onClose={props.onClose}>
      <ul class="bkg-lbls">
        {props.rows.map((x) => (
          <li key={x.id}>
            <b>{x.det?.kid ?? x.name}</b> · {x.det?.district} · {x.code}
          </li>
        ))}
      </ul>
      <div class="bkg-acts">
        <button type="button" class="btn primary" onClick={print}>
          Print the labels
        </button>
      </div>
      <small class="muted">After posting each one, tap Posted on it and type the registered number: then send M4.</small>
    </Sheet>
  );
}
