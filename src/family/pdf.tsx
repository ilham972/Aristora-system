// The prediction paper's PDF on his phone (30 Nov 2026, his voice note: "the download button not work properly ... if
// they press the download button, we have to show the progress bar, the downloading ... because they paid for that ...
// after download ... green color feedback ... the smooth download process").
// Before: the button waited for the server with "…", then opened the file's address in a new tab. A phone blocks a tab
// opened after a wait, so the app itself went to the PDF (Back to come home), the file got a random name, and nothing
// said it had worked.
// Now the button itself is the bar: the server makes his copy (his name on every page; the first time only, while the
// bar creeps), the phone downloads the bytes itself and counts them, and saves the file under its own name
// ("ARISTORA OL Prediction Paper 2026 - <his name>.pdf", convex/paper.ts):
// - Android, a computer: straight into Downloads; the button turns green with a ✓ and says where the file is.
// - An iPhone: a web app there can't save a file by itself, so the button becomes Save (one more tap: the phone's share
//   sheet, Save to Files or Books), green once saved. A phone that can't share a file: Open, in Safari.
// The download lives here, not in the screen: it goes on when he leaves the Stage (a toast says when it is done) and the
// bar is where it was when he comes back. Its own file (map.tsx fetches it as a paid family's prediction paper opens),
// never in the first load.

import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { PaperFile } from "../../convex/paper";
import { progressOf, readAll, saveWay, sizeWords, type Phase } from "./download";
import { action } from "./net";
import { addPdfStyle } from "./pdfStyle";
import { buzz, sound } from "./sound";
import { Icon, problemWords, toast } from "./ui";

addPdfStyle();

type How = "download" | "share" | "open";
type State = { phase: Phase; t0: number; got: number; total: number; note: string; name: string; url: string; file: File | null; how: How };

let st: State = { phase: "idle", t0: 0, got: 0, total: 0, note: "", name: "", url: "", file: null, how: "download" };
/** The bars on the screen now (none = he is elsewhere in the app: a toast tells him instead). */
const shown = new Set<() => void>();
function put(p: Partial<State>) {
  st = { ...st, ...p };
  for (const f of shown) f();
}

/** A tap on the button (the first one comes from map.tsx, before this file was on the phone). */
export function startPdf(): void {
  buzz();
  if (st.phase === "prep" || st.phase === "load") return;
  if (st.phase === "ready") return save();
  void run();
}

const CUT = "இணையம் துண்டிக்கப்பட்டது: data அல்லது Wi-Fi பாருங்க.";

async function run() {
  put({ phase: "prep", t0: Date.now(), got: 0, total: 0, note: "", file: null });
  let f: PaperFile;
  try {
    f = (await action("paper:file")) as PaperFile;
  } catch (e) {
    return failed(problemWords(e));
  }
  put({ phase: "load", url: f.url, name: f.name, total: f.size });
  let blob: Blob;
  try {
    const res = await fetch(f.url);
    if (!res.ok) throw new Error(String(res.status));
    const total = f.size || Number(res.headers.get("content-length")) || 0;
    let at = 0;
    blob = await readAll(res, (got) => {
      const now = Date.now();
      if (now - at < 90 && got < total) return;
      at = now;
      put({ got, total });
    });
    // Cut on the way: never half a paper.
    if (total && blob.size < total) throw new Error("short");
  } catch {
    return failed(CUT);
  }
  const file = new File([blob], f.name, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const how = saveWay(navigator.userAgent, navigator.maxTouchPoints || 0, typeof nav.share === "function" && !!nav.canShare?.({ files: [file] }));
  put({ got: blob.size, total: blob.size, how });
  if (how === "download") {
    keepFile(file);
    return finish();
  }
  // An iPhone: one more tap (a phone opens its share sheet only right after a tap).
  put({ phase: "ready", file });
  sound("pop");
  if (!shown.size) toast("PDF தயார்: Prediction Paper-ல Save அழுத்துங்க.");
}

/** Into the phone's Downloads, under its own name. */
function keepFile(file: File) {
  const u = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = u;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(u), 60_000);
}

/** The iPhone's Save (inside his tap): the share sheet; a sheet that refuses leaves Open for the next tap. */
function save() {
  const file = st.file;
  if (!file) return void run();
  if (st.how !== "share") return open();
  navigator.share({ files: [file] }).then(finish, (e: unknown) => {
    // He closed the sheet: Save waits for him.
    if ((e as Error)?.name !== "AbortError") put({ how: "open" });
  });
}

/** Safari's own PDF page (inside his tap, so never blocked): its Share saves it. */
function open() {
  const tab = window.open(st.url, "_blank");
  if (tab) tab.opener = null;
  else location.href = st.url;
  put({ how: "open" });
  finish();
}

function finish() {
  put({ phase: "done", file: null });
  sound("unlock");
  buzz([18, 70, 26]);
  if (!shown.size) toast("✓ PDF பதிவிறக்கம் முடிந்தது.");
}

function failed(note: string) {
  put({ phase: "fail", note });
  sound("wrong");
}

/** A page with a fold and an arrow down: the paper coming to his phone. */
const DOC = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M6.5 3.5h7.5l4 4v13h-11.5zM13.5 3.5v4.5h4.5M12 10.5v6M9.5 14l2.5 2.5 2.5-2.5" />
  </svg>
);

/** Where his file is now, after it is his (Android: its folder and its name, to find it there). */
const WHERE: Record<How, string> = {
  download: "Phone-ல Files → Downloads-ல இருக்கு:",
  share: "Files அல்லது Books app-ல திறங்க.",
  open: "Safari-ல Share → Save to Files அழுத்துங்க.",
};

/** The button, which holds the bar. */
export function PdfCard() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    shown.add(f);
    return () => void shown.delete(f);
  }, []);
  const s = st;
  // While the server makes his copy, the bar creeps by itself.
  useEffect(() => {
    if (s.phase !== "prep") return;
    const t = window.setInterval(() => redraw((n) => n + 1), 220);
    return () => window.clearInterval(t);
  }, [s.phase]);
  if (s.phase === "idle")
    return (
      <div class="f-pdfw">
        <button type="button" class="f-btn white big f-pdf" onClick={startPdf}>
          📄 PDF பதிவிறக்க (Download)
        </button>
      </div>
    );
  const busy = s.phase === "prep" || s.phase === "load";
  const p = progressOf(s.phase, Date.now() - s.t0, s.got, s.total);
  const pct = `${Math.floor(p * 100)}%`;
  const size = `PDF · ${sizeWords(s.total)}`;
  let ic: ComponentChildren = DOC;
  let main = "";
  let sub = "";
  if (s.phase === "prep") main = "PDF தயாராகிறது…";
  else if (s.phase === "load") main = "பதிவிறக்கம்…";
  else if (s.phase === "ready") {
    ic = <Icon name="save" size={20} />;
    main = s.how === "share" ? "சேமிக்க (Save)" : "திறக்க (Open)";
    sub = size;
  } else if (s.phase === "done") main = s.how === "download" ? "பதிவிறக்கம் முடிந்தது!" : s.how === "share" ? "சேமிக்கப்பட்டது!" : "PDF திறந்தது!";
  else {
    ic = <Icon name="turn" size={20} />;
    main = "மீண்டும் முயற்சி (Try again)";
    sub = s.note;
  }
  const bar = busy || s.phase === "done";
  return (
    <div class="f-pdfw">
      <button
        type="button"
        class={`f-btn white big f-pdf pd-on pd-${s.phase}${busy ? " pd-busy" : ""}`}
        aria-label={`${main}${busy ? ` ${pct}` : ""}${sub ? ` ${sub}` : ""}`}
        aria-busy={busy ? "true" : undefined}
        onClick={startPdf}
      >
        <span class="f-pdf-wash" aria-hidden="true" />
        {s.phase === "done" ? (
          <span class="f-pdf-ok">
            <Icon name="check" size={20} />
          </span>
        ) : (
          <span class="f-pdf-ic">{ic}</span>
        )}
        <span class="f-pdf-t">
          <span class="f-pdf-row">
            <b>{main}</b>
            {busy && <span class="f-pdf-n">{pct}</span>}
          </span>
          {bar ? (
            <span class="f-pdf-bar" aria-hidden="true">
              <i style={{ transform: `scaleX(${p})` }} />
            </span>
          ) : (
            <small>{sub}</small>
          )}
        </span>
      </button>
      {s.phase === "done" && (
        <p class="f-pdf-note" role="status">
          {WHERE[s.how]}
          {s.how === "download" && <b>{s.name}</b>}
        </p>
      )}
    </div>
  );
}
