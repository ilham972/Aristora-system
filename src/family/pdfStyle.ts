// The prediction paper's download bar (30 Nov 2026, src/family/pdf.tsx): it comes with its own file, so the first load
// carries none of it. The button holds the bar: what is happening and its %, and under it a track the violet fills
// (transform only), a light running over it while it works; the button keeps its height from the first tap to the end.
// When the file is his, the button turns green and a check pops in (his ask: "green color feedback"; the only green in
// the family app, kept to this one moment: --ok here, its dark values in dark.css).

const CSS = `
.f-pdfw{--ok:#1fab5c;--ok-3d:#158a48;--ok-soft:#e5f7ec;--ok-ink:#12743c;margin:12px auto 0;width:calc(100% - 32px);max-width:420px}
.f-pdfw .f-pdf{margin:0 0 5px;width:100%}
.f-pdf.pd-on{justify-content:flex-start;gap:11px;padding:8px 14px 8px 10px;text-align:left}
.f-pdf.pd-busy:active{transform:none;box-shadow:0 5px 0 var(--edge)}
.f-pdf-wash{position:absolute;inset:0;border-radius:inherit;background:var(--ok-soft);opacity:0;transition:opacity .4s ease;pointer-events:none}
.f-pdf-ic{position:relative;flex:none;width:36px;height:36px;display:grid;place-items:center;border-radius:11px;background:var(--brand-soft);color:var(--brand)}
.f-pdf-t{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;color:var(--brand-deep)}
.f-pdf-row{display:flex;align-items:center;gap:8px}
.f-pdf-row b{flex:1;min-width:0;font:800 16px/1.3 var(--display);letter-spacing:0}
.f-pdf-n{flex:none;font:800 15px/1 var(--display);font-variant-numeric:tabular-nums;color:var(--brand)}
.f-pdf-t small{display:block;margin-top:-3px;font:700 12.5px/1.35 var(--text);color:var(--ink2)}
.f-pdf-bar{position:relative;display:block;height:6px;border-radius:3px;background:var(--lav);overflow:hidden}
.f-pdf-bar i{position:absolute;inset:0;transform-origin:0 50%;border-radius:3px;background:var(--brand);overflow:hidden;transition:transform .45s cubic-bezier(.22,.75,.3,1)}
.f-pdf.pd-busy .f-pdf-bar i::after{content:"";position:absolute;top:0;bottom:0;left:0;width:40%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.6),rgba(255,255,255,0));animation:f-pdfrun 1.3s linear infinite}
@keyframes f-pdfrun{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
.f-pdf.pd-done{--edge:var(--ok-3d)}
.f-pdf.pd-done .f-pdf-wash{opacity:1}
.f-pdf.pd-done .f-pdf-t{color:var(--ok-ink)}
.f-pdf.pd-done .f-pdf-bar{background:var(--card)}
.f-pdf.pd-done .f-pdf-bar i{background:var(--ok)}
.f-pdf-ok{position:relative;flex:none;width:36px;height:36px;display:grid;place-items:center;border-radius:50%;background:var(--ok);color:#fff;animation:f-pdfpop .55s cubic-bezier(.2,.9,.3,1.35) both}
@keyframes f-pdfpop{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
.f-pdf.pd-ready{--edge:var(--brand-3);background:linear-gradient(180deg,#7a6bf0,var(--brand) 60%);color:#fff}
.f-pdf.pd-ready .f-pdf-t,.f-pdf.pd-ready .f-pdf-t small{color:#fff}
.f-pdf.pd-ready .f-pdf-ic{background:rgba(255,255,255,.2);color:#fff}
.f-pdf.pd-fail{padding-top:10px;padding-bottom:10px;box-shadow:inset 0 0 0 2px var(--wrong),0 5px 0 var(--edge)}
.f-pdf.pd-fail .f-pdf-t{color:var(--wrong-ink)}
.f-pdf.pd-fail .f-pdf-ic{background:var(--wrong-soft);color:var(--wrong)}
.f-pdf-note{margin:3px 8px 0;font:600 13px/1.45 var(--text);color:var(--ink2);text-align:center}
.f-pdf-note b{display:block;font-weight:800;color:var(--ink);overflow-wrap:anywhere}
@media (prefers-reduced-motion:reduce){.f-pdf-wash,.f-pdf-bar i{transition:none}.f-pdf-ok,.f-pdf.pd-busy .f-pdf-bar i::after{animation:none}}
`;

/** Puts the bar's style on the page once. */
export function addPdfStyle(): void {
  if (document.getElementById("f-pdf-css")) return;
  const s = document.createElement("style");
  s.id = "f-pdf-css";
  s.textContent = CSS;
  document.head.appendChild(s);
}
