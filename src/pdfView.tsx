// A PDF on the screen (2 Dec 2026, the founder: "instead of save button, change that into preview button, so I can see
// the government syllabus there of each unit", and the Fighter book's files on the T page). The same viewer as the skill
// book's Preview (src/bookPreview.tsx: its look, the pinch, the double tap, ✕ or Back), but the pages are a PDF's, drawn
// by pdf.js. pdf.js is two files of its own (dist/assets/pdfjs-<version>.js and its worker, copied there by
// scripts/build.mjs), fetched only the first time a PDF is previewed: nothing of it is in the app's load.
// A phone keeps only the pages near the screen drawn (a drawn A4 page is a few MB of picture); the others are blank
// boxes of the right size, drawn as they scroll near. After a pinch the pages in view are drawn again, sharp.
// One viewer for the whole app (`PdfHost`, beside the toasts in src/app.tsx): a sheet or a line opens it with
// `openPdf`, so it is never drawn inside a sheet (a sheet rising moves anything fixed inside it) and a sheet's own
// children never change under it.

import { useEffect, useRef, useState } from "preact/hooks";
import { useBackClose } from "./backClose";

declare const __PDFJS__: string;

const MM = 96 / 25.4;
/** A page's width on the table before any zoom (an A4 page's, as the skill book's Preview). */
const PAGE_W = 210 * MM;
/** The gap under a page and the table's edge round the pages (the skill book's Preview's). */
const GAP = 6 * MM;
const EDGE = 8;
const MAX = 5;
const TAP_ZOOM = 2.5;
/** The most pixels across a drawn page may have (a phone's memory: a picture this wide is about 8 MB). */
const DRAW_MAX = 2000;

type PdfPage = {
  getViewport(o: { scale: number }): { width: number; height: number };
  render(o: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number }; canvas?: HTMLCanvasElement }): { promise: Promise<void>; cancel(): void };
  cleanup(): void;
};
type PdfDoc = { numPages: number; getPage(n: number): Promise<PdfPage> };
/** pdf.js 6: the loading task, not the document, ends it (its worker with it). */
type PdfTask = { promise: Promise<PdfDoc>; destroy(): Promise<void> };
type PdfJs = { getDocument(o: Record<string, unknown>): PdfTask; GlobalWorkerOptions: { workerSrc: string } };

let lib: Promise<PdfJs> | null = null;
/** pdf.js, once a page has asked for it: its own file and its worker's, never in the app's load. */
function pdfjs(): Promise<PdfJs> {
  if (!lib) {
    const src = `/assets/pdfjs-${__PDFJS__}.js`;
    lib = (import(/* @vite-ignore */ src) as Promise<PdfJs>).then((m) => {
      m.GlobalWorkerOptions.workerSrc = `/assets/pdfjs-worker-${__PDFJS__}.js`;
      return m;
    });
    lib.catch(() => (lib = null));
  }
  return lib;
}

export type PdfOpen = { title: string; load: () => Promise<Uint8Array>; saveWords?: string; onSave?: () => void };

let shown: (PdfOpen & { n: number }) | null = null;
let opened = 0;
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((f) => f());

/** Opens a PDF on the screen, over everything (one at a time). */
export function openPdf(o: PdfOpen) {
  shown = { ...o, n: ++opened };
  tell();
}

/** The app's one PDF viewer (src/app.tsx): nothing until `openPdf`. */
export function PdfHost() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((x) => x + 1);
    watchers.add(f);
    return () => {
      watchers.delete(f);
    };
  }, []);
  if (!shown) return null;
  const o = shown;
  return (
    <PdfView
      key={o.n}
      title={o.title}
      load={o.load}
      saveWords={o.saveWords}
      onSave={o.onSave}
      onClose={() => {
        if (shown?.n === o.n) shown = null;
        tell();
      }}
    />
  );
}

type View = { k: number; fit: number; h: number };
type Slot = { box: HTMLDivElement; canvas: HTMLCanvasElement; ratio: number; drawn: number; job: { cancel(): void } | null };

export function PdfView(props: { title: string; load: () => Promise<Uint8Array>; saveWords?: string; onSave?: () => void; onClose: () => void }) {
  useBackClose(props.onClose);
  const scroller = useRef<HTMLDivElement>(null);
  const sizer = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ t: "loading" } | { t: "ready"; pages: number } | { t: "failed"; why: string }>({ t: "loading" });
  const [at, setAt] = useState(1);
  const view = useRef<View>({ k: 0, fit: 0, h: 0 });
  const slots = useRef<Slot[]>([]);
  const doc = useRef<PdfDoc | null>(null);
  const task = useRef<PdfTask | null>(null);
  const near = useRef(new Set<number>());
  const redraw = useRef<number | null>(null);

  /** Draws page i (0 first) at the zoom it is seen at now, unless it is drawn that sharp already. */
  const draw = async (i: number) => {
    const s = slots.current[i];
    const d = doc.current;
    if (!s || !d) return;
    const want = Math.min(DRAW_MAX, Math.round(PAGE_W * (view.current.k || 1) * Math.min(window.devicePixelRatio || 1, 3)));
    if (s.drawn >= want * 0.9 && s.drawn <= want * 1.6) return;
    s.job?.cancel();
    const page = await d.getPage(i + 1);
    if (!near.current.has(i)) return;
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: want / base.width });
    const c = document.createElement("canvas");
    c.width = Math.round(vp.width);
    c.height = Math.round(vp.height);
    const g = c.getContext("2d");
    if (!g) return;
    const job = page.render({ canvasContext: g, viewport: vp, canvas: c });
    s.job = job;
    try {
      await job.promise;
    } catch {
      return; // cancelled: a sharper drawing (or none) replaced it
    }
    s.job = null;
    if (!near.current.has(i)) return;
    c.className = "pdv-c";
    s.box.replaceChildren(c);
    s.canvas.width = s.canvas.height = 0;
    s.canvas = c;
    s.drawn = c.width;
    page.cleanup();
  };
  /** A page far from the screen gives its picture back. */
  const forget = (i: number) => {
    const s = slots.current[i];
    if (!s) return;
    s.job?.cancel();
    s.job = null;
    s.canvas.width = s.canvas.height = 0;
    s.box.replaceChildren();
    s.drawn = 0;
  };

  const apply = (k: number, keep?: { cx: number; cy: number; sx: number; sy: number }) => {
    const v = view.current;
    const s = scroller.current;
    const z = sizer.current;
    const h = host.current;
    if (!s || !z || !h || !v.fit) return;
    v.k = Math.min(v.fit * MAX, Math.max(v.fit, k));
    z.style.width = `${PAGE_W * v.k}px`;
    z.style.height = `${v.h * v.k}px`;
    h.style.transform = `scale(${v.k})`;
    if (keep) {
      s.scrollLeft = keep.cx * v.k + EDGE - keep.sx;
      s.scrollTop = keep.cy * v.k + EDGE - keep.sy;
    }
    // Sharp again once the zoom has settled: only the pages near the screen.
    if (redraw.current) clearTimeout(redraw.current);
    redraw.current = window.setTimeout(() => {
      for (const i of near.current) void draw(i);
    }, 250);
  };
  const bookAt = (sx: number, sy: number) => {
    const s = scroller.current as HTMLDivElement;
    const k = view.current.k || 1;
    return { cx: (s.scrollLeft + sx - EDGE) / k, cy: (s.scrollTop + sy - EDGE) / k, sx, sy };
  };
  const fitWidth = () => Math.max(0.05, ((scroller.current?.clientWidth ?? 360) - 2 * EDGE) / PAGE_W);

  useEffect(() => {
    let live = true;
    let watch: IntersectionObserver | null = null;
    (async () => {
      const [bytes, m] = await Promise.all([props.load(), pdfjs()]);
      if (!live) return;
      const t = m.getDocument({ data: bytes, isEvalSupported: false, disableAutoFetch: true, verbosity: 0 });
      task.current = t;
      const d = await t.promise;
      if (!live) return;
      doc.current = d;
      const h = host.current as HTMLDivElement;
      let y = 0;
      for (let i = 0; i < d.numPages; i++) {
        const vp = (await d.getPage(i + 1)).getViewport({ scale: 1 });
        if (!live) return;
        const ratio = vp.height / vp.width;
        const box = document.createElement("div");
        box.className = "pdv-p";
        box.style.height = `${PAGE_W * ratio}px`;
        box.dataset.i = String(i);
        h.appendChild(box);
        slots.current.push({ box, canvas: document.createElement("canvas"), ratio, drawn: 0, job: null });
        y += PAGE_W * ratio + GAP;
      }
      const v = view.current;
      v.h = Math.max(0, y - GAP);
      v.fit = fitWidth();
      apply(v.fit);
      watch = new IntersectionObserver(
        (seen) => {
          for (const e of seen) {
            const i = Number((e.target as HTMLElement).dataset.i);
            if (e.isIntersecting) {
              near.current.add(i);
              void draw(i);
            } else {
              near.current.delete(i);
              forget(i);
            }
          }
        },
        { root: scroller.current, rootMargin: "150% 0px" },
      );
      for (const s of slots.current) watch.observe(s.box);
      setState({ t: "ready", pages: d.numPages });
    })().catch((e: unknown) => live && setState({ t: "failed", why: e instanceof Error ? e.message : String(e) }));
    return () => {
      live = false;
      watch?.disconnect();
      if (redraw.current) clearTimeout(redraw.current);
      for (let i = 0; i < slots.current.length; i++) forget(i);
      slots.current = [];
      doc.current = null;
      void task.current?.destroy().catch(() => undefined);
      task.current = null;
    };
  }, []);

  // A turned phone: the same zoom against the new width, the same place.
  useEffect(() => {
    const onResize = () => {
      const v = view.current;
      const s = scroller.current;
      if (!s || !v.fit) return;
      const ratio = v.k / v.fit;
      const keep = bookAt(s.clientWidth / 2, s.clientHeight / 2);
      v.fit = fitWidth();
      apply(v.fit * ratio, { ...keep, sx: s.clientWidth / 2, sy: s.clientHeight / 2 });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Two fingers: pinch. One finger: the browser's own scroll. A double tap: zoom in there, or back to the width.
  useEffect(() => {
    const s = scroller.current;
    if (!s) return;
    let pinch: { d0: number; k0: number; cx: number; cy: number } | null = null;
    let moved = false;
    let from = { x: 0, y: 0 };
    let lastTap = { t: 0, x: 0, y: 0 };
    const rel = (t: Touch) => {
      const r = s.getBoundingClientRect();
      return { x: t.clientX - r.left, y: t.clientY - r.top };
    };
    const two = (e: TouchEvent) => {
      const a = rel(e.touches[0]);
      const b = rel(e.touches[1]);
      return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const onStart = (e: TouchEvent) => {
      moved = e.touches.length > 1;
      if (e.touches.length === 1) from = rel(e.touches[0]);
      if (e.touches.length === 2) {
        const p = two(e);
        const at0 = bookAt(p.x, p.y);
        pinch = { d0: Math.max(1, p.d), k0: view.current.k, cx: at0.cx, cy: at0.cy };
      }
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && !moved) {
        const p = rel(e.touches[0]);
        moved = Math.hypot(p.x - from.x, p.y - from.y) > 10;
      }
      if (!pinch || e.touches.length < 2) return;
      e.preventDefault();
      const p = two(e);
      apply(pinch.k0 * (p.d / pinch.d0), { cx: pinch.cx, cy: pinch.cy, sx: p.x, sy: p.y });
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
      if (e.touches.length > 0 || moved || e.changedTouches.length !== 1) return;
      const p = rel(e.changedTouches[0]);
      const now = Date.now();
      if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 36) {
        e.preventDefault();
        lastTap = { t: 0, x: 0, y: 0 };
        toggleZoom(p.x, p.y);
      } else lastTap = { t: now, x: p.x, y: p.y };
    };
    const noGesture = (e: Event) => e.preventDefault();
    s.addEventListener("touchstart", onStart, { passive: true });
    s.addEventListener("touchmove", onMove, { passive: false });
    s.addEventListener("touchend", onEnd, { passive: false });
    s.addEventListener("touchcancel", onEnd, { passive: false });
    s.addEventListener("gesturestart", noGesture);
    return () => {
      s.removeEventListener("touchstart", onStart);
      s.removeEventListener("touchmove", onMove);
      s.removeEventListener("touchend", onEnd);
      s.removeEventListener("touchcancel", onEnd);
      s.removeEventListener("gesturestart", noGesture);
    };
  }, []);

  const toggleZoom = (sx: number, sy: number) => {
    const v = view.current;
    if (!v.fit) return;
    const keep = bookAt(sx, sy);
    apply(v.k > v.fit * 1.05 ? v.fit : v.fit * TAP_ZOOM, keep);
  };

  const onScroll = () => {
    const v = view.current;
    const s = scroller.current;
    if (!s || !v.k || state.t !== "ready") return;
    const y = (s.scrollTop + s.clientHeight / 3 - EDGE) / v.k;
    let top = 0;
    let n = 1;
    for (let i = 0; i < slots.current.length; i++) {
      top += PAGE_W * slots.current[i].ratio + GAP;
      n = i + 1;
      if (y < top) break;
    }
    setAt(n);
  };

  const sub = state.t === "ready" ? `Page ${at} of ${state.pages}` : state.t === "loading" ? "Opening…" : "Couldn't open it";
  return (
    <div class="bpv pdv" role="dialog" aria-modal="true" aria-label={`Preview of ${props.title}`}>
      <div class="bpv-top">
        <button type="button" class="bpv-x" onClick={props.onClose} aria-label="Close the preview">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          </svg>
        </button>
        <div class="bpv-t">
          <b>{props.title}</b>
          <span aria-live="polite">{sub}</span>
        </div>
        {props.onSave && (
          <button type="button" class="bpv-pdf" disabled={state.t !== "ready"} onClick={props.onSave} aria-label="Save this PDF on the phone">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            {props.saveWords ?? "PDF"}
          </button>
        )}
      </div>
      <div
        class="bpv-s"
        ref={scroller}
        onScroll={onScroll}
        onDblClick={(e) => {
          const r = scroller.current?.getBoundingClientRect();
          if (r) toggleZoom(e.clientX - r.left, e.clientY - r.top);
        }}
      >
        {state.t === "loading" ? <p class="bpv-msg">Opening the PDF…</p> : null}
        {state.t === "failed" ? <p class="bpv-msg">It couldn't be opened here: {state.why}</p> : null}
        <div class="bpv-z" ref={sizer}>
          <div class="pdv-h" ref={host} />
        </div>
      </div>
      {state.t === "ready" ? <p class="bpv-hint">Pinch or double-tap to zoom</p> : null}
    </div>
  );
}
