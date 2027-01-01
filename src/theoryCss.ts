// The theory sheets' look (31 Dec 2026, src/theoryPrint.ts), inside the print root after the book's own rules. Black and white only
// (a copier eats greys). A box is where his pencil goes: nothing else on a sheet may have one.
import { OWL_CSS } from "./sheetOwlCss";

export const THEORY_CSS = `
.thp { box-sizing: border-box; width: 210mm; height: 296.8mm; position: relative; overflow: hidden; background: #fff; break-after: page; -webkit-text-size-adjust: none; text-size-adjust: none; font: 500 12.6pt/1.5 "Baloo Thambi 2", "TMuktaLat", "Mukta Malar", sans-serif; font-variant-numeric: lining-nums; padding: 7.5mm 11mm 0; display: flex; flex-direction: column; color: #000; }
.thp * { box-sizing: border-box; margin: 0; padding: 0; }
.thp > * { position: relative; }
.thp .hand { position: absolute; left: 0; top: 0; pointer-events: none; } .thp .hand.under { z-index: 0; } .thp .hand.over { z-index: 3; }
.th-top, .th-main, .th-fold { z-index: 1; }
.th-em { height: 1.3em; width: auto; vertical-align: -.26em; fill: #000; overflow: visible; display: inline-block; }
.thp b { font-weight: 700; } .thp i { font-style: normal; }

/* the signs of maths (convex/lib/stageText.ts) */
.thp .stg-m { white-space: nowrap; font-weight: 600; font-size: 1.1em; } .thp .stg-m.w { white-space: normal; }
.thp b .stg-m { font-weight: 800; }
.thp .stg-m i.v { font: italic 700 1.04em "STIX Two Text", serif; }
.thp .stg-m sup { font-size: .68em; line-height: 0; vertical-align: .62em; font-weight: 700; margin-left: .04em; } .thp .stg-m sub { font-size: .66em; line-height: 0; }
.thp .stg-u { font-weight: 600; }
.thp .stg-f { display: inline-flex; flex-direction: column; vertical-align: middle; text-align: center; line-height: 1.12; font-size: .92em; } .thp .stg-f i { padding: 0 .8mm; } .thp .stg-f i + i { border-top: 1pt solid #000; }
.thp .stg-b { display: inline-block; min-width: 10.5mm; height: 9mm; border: 1.15pt solid #000; border-radius: 1.4mm; vertical-align: -2.7mm; background: #fff; margin: 0 .5mm; font-size: 1rem; }
.thp .stg-m sup .stg-b { height: 7.2mm; vertical-align: 1.4mm; margin: 0 .3mm; }
.thp .stg-b.f { display: inline-flex; align-items: center; justify-content: center; min-width: 7mm; height: 7mm; padding: 0 1.2mm; vertical-align: middle; font-size: 1em; }
.thp .stg-r { display: inline-flex; align-items: stretch; vertical-align: middle; line-height: 1.12; } .thp .stg-r svg { flex: none; width: .62em; height: auto; } .thp .stg-r > i { border-top: 1pt solid #000; padding: .3mm .8mm 0 .5mm; } .thp .stg-r small { align-self: flex-start; font-size: .58em; margin-right: -.42em; }
.thp .stg-mx { display: inline-table; vertical-align: middle; border: solid #000; border-width: 0 1pt; border-radius: 3mm / 50%; padding: .2mm 1mm; text-align: center; line-height: 1.25; } .thp .stg-mx > span { display: table-row; } .thp .stg-mx > span > span { display: table-cell; padding: 0 1.6mm; }
.thp .stg-c { text-align: center; }
.thp .stg-lad { display: table; margin: 1.4mm auto; line-height: 1.24; font-size: 1.1em; } .thp .stg-lad > div { display: table-row; } .thp .stg-lad > div > span { display: table-cell; vertical-align: middle; }
.thp .stg-lad > div > span:first-child { min-width: 9mm; text-align: right; padding: .3mm 1.8mm 0; border-right: 1.3pt solid #000; } .thp .stg-lad > div > span:last-child { min-width: 14mm; padding: .3mm 2.6mm 0; border-bottom: 1.3pt solid #000; } .thp .stg-lad > div:last-child > span { border-color: transparent !important; }
.thp .stg-lad .stg-b { height: 7.2mm; vertical-align: middle; margin: .4mm 0; } .thp .stg-lad .stg-m.nx { display: inline-block; min-width: 8mm; text-align: right; }
.thp .stg-sum { display: table; margin: 1.4mm auto; font-size: 1.15em; line-height: 1.3; font-variant-numeric: lining-nums tabular-nums; } .thp .stg-sum > div { display: table-row; } .thp .stg-sum > div > span { display: table-cell; padding: .2mm 1.6mm 0; text-align: right; } .thp .stg-sum > .hd > span { font-size: .8em; } .thp .stg-sum > .eq > span { border-top: 1.1pt solid #000; }
.thp .stg-tb { border-collapse: collapse; margin: 1.6mm auto; } .thp .stg-tb th, .thp .stg-tb td { border: 1pt solid #000; padding: .8mm 1.8mm 0; text-align: center; font-size: 10.4pt; line-height: 1.3; font-weight: 600; } .thp .stg-tb th { font-weight: 700; } .thp .th-turn .stg-tb td, .thp .gd .stg-tb td { height: 11mm; min-width: 18mm; font-size: 12pt; }
.th-ln { display: inline-block; border-bottom: 1.2pt solid #000; height: 7mm; margin: 0 1mm; vertical-align: -1mm; }

.th-top { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 5mm; height: 8.5mm; font-size: 9.6pt; font-weight: 600; white-space: nowrap; }
.th-code b { font-size: 14pt; font-weight: 800; letter-spacing: .03em; margin-right: 1.4mm; }
.th-road { display: flex; gap: 1.2mm; align-items: center; }
.th-rd { width: 5mm; height: 5mm; line-height: 5.4mm; text-align: center; font-size: 7.6pt; font-weight: 700; border: .7pt solid #000; border-radius: 50%; }
.th-rd.on { color: #fff; border: 0; width: 6.6mm; height: 6.6mm; line-height: 7mm; font-size: 10pt; }
.th-nm { display: flex; align-items: flex-end; } .th-nm i { display: inline-block; border-bottom: .9pt solid #000; height: 5mm; margin: 0 2mm 0 1mm; } .th-nm .l1 { width: var(--nm, 38mm); } .th-nm .l2 { width: 13mm; margin-right: 0; }
.th-fd { font-weight: 700; display: flex; align-items: center; gap: 1.2mm; } .th-fd > .th-em { height: 4.6mm; } .th-help b { display: inline-block; background: #000; color: #fff; width: 4.4mm; height: 4.4mm; line-height: 4.8mm; border-radius: 1mm; text-align: center; font-size: 8pt; margin: 0 1mm 0 2.4mm; }
.th-main { flex: 1; min-height: 0; padding-top: 2.4mm; font-size: calc(var(--z, 1) * 12.6pt); }

.th-title { display: flex; align-items: center; gap: 4.5mm; }
.th-no1 { flex: none; width: 15mm; height: 15mm; color: #fff; font-weight: 800; font-size: 25pt; line-height: 16.4mm; text-align: center; }
.th-tt { flex: 1; min-width: 0; } .th-title h1 { font-size: 23pt; font-weight: 800; line-height: 1.14; display: inline-block; } .th-ex { font-size: 10.4pt; font-weight: 600; margin-top: 3.2mm; line-height: 1.35; }
.th-tm { flex: none; line-height: 1.5; font-size: 10.4pt; font-weight: 700; text-align: right; } .th-tm b { font-size: 13pt; font-weight: 800; }
.th-strip { display: grid; grid-template-columns: .92fr 1.1fr 1.1fr; margin-top: 3.4mm; font-size: 8.8pt; line-height: 1.3; font-weight: 600; }
.th-strip > div { padding: 1.4mm 2.4mm 1.6mm; } .th-strip > div + div { border-left: .9pt solid #000; }
.th-strip b { display: block; font-size: 9.6pt; font-weight: 800; } .th-strip span { display: flex; align-items: flex-end; min-height: 5.6mm; white-space: nowrap; } .th-strip span > i { flex: 1; border-bottom: .9pt solid #000; height: 4.4mm; margin-left: 1.4mm; }
.th-strip .ty { font-size: 8.2pt; } .th-strip .ty > i { flex: none; border: 0; width: 5.6mm; height: auto; margin: 0; text-align: center; font-size: 10.4pt; font-weight: 800; line-height: 1.1; }

.th-hook { display: flex; align-items: center; gap: 6.4mm; } .th-owl { flex: none; width: 25mm; } .th-owl svg { width: 100%; display: block; } .th-owl.s { width: 15mm; }
.th-bub { flex: 1; min-width: 0; padding: 2.4mm 4.6mm 2mm; } .th-bub .th-p + .th-p { margin-top: .8mm; }

.th-type { display: flex; align-items: center; gap: 3.6mm; border-top: 2.2pt solid #000; padding-top: 2.6mm; }
.th-tn { flex: none; width: 12.4mm; height: 12.4mm; color: #fff; text-align: center; font-size: 15.4pt; font-weight: 800 !important; line-height: 1; padding-top: 1.9mm !important; } .th-tn i { display: block; font-size: 6.8pt; font-weight: 700; line-height: 1; margin-bottom: .2mm; } .th-tn .th-em { fill: #fff; height: 7.4mm; vertical-align: 0; margin-top: .4mm; }
.th-type h2 { font-size: calc(var(--z, 1) * 17pt); font-weight: 800; line-height: 1.2; } .th-type p { font-size: 10pt; font-weight: 600; line-height: 1.4; margin-top: .4mm; }

.th-b { display: grid; grid-template-columns: 12.4mm minmax(0, 1fr); column-gap: 3.6mm; }
.th-g { text-align: center; line-height: 1; } .th-n { display: block; width: 7.6mm; height: 7.6mm; line-height: 8.3mm; margin: 0 auto !important; font-size: 12pt; font-weight: 800 !important; } .th-g > .th-em { height: 6mm; margin-top: 1.6mm; background: #fff; }
.th-p { line-height: 1.56; } .th-p + .th-p { margin-top: 1mm; }
.th-w > * + * { margin-top: 1.8mm; }
.th-big { text-align: center; font-size: 1.9em; line-height: 1.3; font-weight: 700; }
.th-key { display: flex; gap: 2.4mm; align-items: flex-start; border-left: 1.5mm solid #000; padding: .8mm 0 .2mm 3mm !important; font-weight: 700; } .th-key > .th-em { flex: none; height: 6.4mm; margin-top: .4mm; }
.th-steps { display: grid; grid-template-columns: minmax(20mm, max-content) minmax(58mm, 1fr); align-items: center; } .th-steps > * { padding: 1.1mm 0 .7mm; } .th-steps > :nth-child(n + 3) { border-top: 1pt dotted #000; }
.th-m { font-size: 1.16em; font-weight: 600; padding-right: 5mm !important; align-self: stretch; display: flex; align-items: center; } .th-y { line-height: 1.46; padding-left: 4mm !important; border-left: 1.4pt solid #000; align-self: stretch; display: flex; align-items: center; } .th-y > *, .th-m > * { min-width: 0; }
.th-steps.one { grid-template-columns: 1fr; } .th-steps.one .th-y { display: none; } .th-steps.one .th-m { border-top: 0; }
.th-chain { display: flex; align-items: flex-start; justify-content: center; font-size: 1.72em; line-height: 1.2; font-weight: 700; } .th-chain .stg-m { font-size: 1em; } .th-op { padding: 0 .28em; } .th-tok { display: inline-flex; flex-direction: column; align-items: center; } .th-tok > i { font-size: 9pt; font-weight: 800; width: 4.8mm; height: 4.8mm; line-height: 5.3mm; text-align: center; margin-top: 1.4mm; } .th-to { font-size: 1.24em; line-height: 1; }
.th-cols { display: flex; justify-content: center; align-items: flex-start; gap: 3mm; } .th-col { text-align: center; } .th-col .a { font-size: 1.62em; line-height: 1.15; font-weight: 700; } .th-col .v { height: 7mm; margin: .8mm 0; } .th-col .b { font-size: 1.24em; font-weight: 700; line-height: 1.3; } .th-col .w { font-size: .92em; line-height: 1.35; } .th-cols > .th-op { font-size: 1.24em; padding-top: calc(1.62em * 1.15 + 6.4mm); line-height: 1.3; font-weight: 700; }
.th-fig { line-height: 0; text-align: center; } .th-fig svg { max-width: 100%; height: auto; display: inline-block; font-family: "Baloo Thambi 2", sans-serif; }

.th-turn { position: relative; padding: 5.4mm 5mm 2.6mm !important; margin-top: 3mm !important; } .th-tab { position: absolute; left: 5mm; top: -3.2mm; background: #000; color: #fff; font-weight: 700; font-size: 10.6pt; line-height: 1.5; padding: .5mm 3mm 0 !important; border-radius: 1.6mm; white-space: nowrap; }
.th-q { display: inline-flex; align-items: baseline; font-size: 1.12em; line-height: 1.85; font-weight: 600; margin-right: 12mm !important; max-width: 100%; } .th-q > span { min-width: 0; } .th-l { flex: none; font-size: 10.6pt; font-weight: 800; width: 5.4mm; } .th-l::after { content: ")"; }
.th-q.ck { display: flex; align-items: center; margin: 0 0 1mm !important; line-height: 1.4; } .th-tick { flex: none; display: inline-block; width: 6.6mm; height: 6.4mm; margin-right: 3mm !important; } .th-say { font-size: 10.6pt; font-weight: 600; margin-bottom: 1.4mm !important; line-height: 1.4; }
.th-no { display: flex; gap: 4mm; align-items: center; } .th-lab { font-weight: 600; } .th-bad .x { font-size: 1.12em; font-weight: 700; } .th-no > div:last-child { flex: 1; min-width: 0; }
.th-ask { font-size: 1.2em; font-weight: 700; line-height: 1.45; } .th-p.lk { font-size: .95em; } .th-p.lk b { display: inline-block; width: 5.8mm; height: 5.8mm; line-height: 6.3mm; text-align: center; font-size: 10pt; margin: 0 .8mm !important; }
.th-up { display: flex; align-items: center; gap: 4mm; border-top: 1.6pt solid #000; border-bottom: 1.6pt solid #000; padding: 2mm 3mm 1.4mm !important; } .th-up > .th-em { flex: none; height: 11mm; } .th-up b { display: block; font-size: 1.3em; font-weight: 800; line-height: 1.25; } .th-up span { display: block; font-size: .95em; line-height: 1.4; }

.gd .th-gn { display: block; width: 7.4mm; height: 7.4mm; line-height: 8mm; margin: 0 auto !important; background: #000; color: #fff; border-radius: 1.6mm; font-size: 12pt; font-weight: 800 !important; }
.th-gq { display: flex; align-items: flex-start; gap: 3mm; font-size: 1.08em; font-weight: 600; line-height: 1.5; } .th-gq > span:first-child { flex: 1; min-width: 0; } .th-gq > span .stg-b { margin-top: .7mm; margin-bottom: .7mm; } .th-gt { flex: none; font-size: 8.6pt; font-weight: 700; line-height: 1; margin-top: 2.2mm !important; } .th-gq .th-tick { margin: 0 0 0 1mm !important; }
.th-ans { display: flex; align-items: flex-end; justify-content: flex-end; font-size: 10.4pt; font-weight: 600; line-height: 1; } .th-ans i { width: 62mm; border-bottom: 1.1pt solid #000; margin-left: 2mm; height: 5mm; }
.th-b.gd { border-top: 1pt dotted #000; padding-top: 2.4mm !important; } .th-type + .gd { border-top: 0; }
.th-work { height: 100%; } .th-work span { font-size: 11pt; font-weight: 700; }

.th-fold { flex: none; height: 17.5mm; border-top: 1.4pt dashed #000; margin: 0 -11mm; padding: 1mm 11mm 0; font-size: 8.8pt; font-weight: 600; } .th-fold.bare { border-top-color: transparent; } .th-fold.bare .th-fl { visibility: hidden; }
.th-fl { white-space: nowrap; display: flex; align-items: center; gap: 1mm; line-height: 1.3; } .th-fl span { margin-left: auto; font-weight: 500; font-size: 7.6pt; overflow: hidden; text-overflow: ellipsis; }
.th-key-s { transform: rotate(180deg); margin-top: 1mm !important; font-size: 9.8pt; line-height: 1.32; display: flex; flex-wrap: wrap; gap: 1.1mm 5mm; align-items: baseline; } .th-key-s > span { max-width: 186mm; } .th-key-s b { font-weight: 800; } .th-key-s b:not(.g) { display: inline-block; border: .8pt solid #000; border-radius: 50%; min-width: 4.4mm; height: 4.4mm; line-height: 4.8mm; text-align: center; font-size: 8pt; } .th-key-s b.g { display: inline-block; height: 4.3mm; line-height: 4.9mm; background: #000; color: #fff; border-radius: 1mm; padding: 0 1.2mm !important; } .th-key-s i { font-weight: 800; } .th-key-s .stg-m i.v { font-weight: 700; } .th-key-s .stg-m { font-size: 1em; }
/* the interview teacher's card (src/interviewPrint.ts) */
.ic .th-main { padding-top: 1mm; display: flex; flex-direction: column; font-size: calc(var(--z, 1) * 13pt); } .ic .th-main.two { justify-content: space-between; padding-bottom: 2.4mm; }
.ic-t { background: #000; color: #fff; border-radius: 1.4mm; padding: .4mm 3mm 0 !important; font-weight: 700; }
.ic-f { flex: none; display: flex; flex-wrap: wrap; align-items: center; align-content: flex-start; height: 14.5mm; padding-top: 1.6mm !important; border-top: 1.6pt solid #000; font-size: 10pt; line-height: 1.3; font-weight: 600; margin-bottom: 3mm !important; } .ic-f > div { white-space: nowrap; } .ic-f > div + div { margin-left: 5mm; } .ic-f > span { flex: 1 0 100%; text-align: right; font-size: 7.4pt; font-weight: 500; white-space: nowrap; }
.ic-s { padding: 1mm 0 1mm !important; } .ic-s + .ic-s { border-top: 2.2pt solid #000; padding-top: 4mm !important; }
.ic-s header { display: flex; align-items: center; gap: 4mm; margin-bottom: 2.2mm; } .ic-s header > div { flex: 1; min-width: 0; } .ic-s h2 { font-size: 19pt; font-weight: 800; line-height: 1.15; } .ic-s header p { font-size: 10.4pt; font-weight: 600; line-height: 1.3; } .ic-s header > i { font-size: 12pt; font-weight: 800; }
.ic-no { flex: none; width: 13mm; height: 13mm; line-height: 14.2mm; text-align: center; color: #fff; font-size: 21pt; font-weight: 800 !important; }
.ic-st { display: grid; grid-template-columns: 13mm minmax(0, 1fr); column-gap: 4mm; } .ic-st + .ic-st { margin-top: 2.6mm; } .ic .th-n { text-align: center; } .ic-st .th-n { margin-top: .4mm !important; } .ic-st h3 { font-size: 12pt; font-weight: 800; line-height: 1.5; margin-bottom: .6mm; }
.ic-q { display: grid; grid-template-columns: 7mm minmax(0, 1fr) auto; column-gap: 1mm; padding: 1.6mm 0 1mm !important; border-top: 1pt dotted #000; line-height: 1.42; } .ic-q > b { font-size: 15pt; font-weight: 800; line-height: 1.24; } .ic-q .q { font-weight: 600; } .ic-q .a { grid-column: 2 / 4; font-weight: 700; } .ic-q .a .th-em { height: 1.05em; }
.ic-ty { flex: none; align-self: start; border: 1pt solid #000; border-radius: 1.4mm; padding: .5mm 2mm 0 !important; font-size: 9.6pt; font-weight: 800; line-height: 1.4; white-space: nowrap; display: inline-block; }
.ic-why { font-size: 1.16em; font-weight: 700; line-height: 1.4; } .ic-r { display: flex; gap: 2.4mm; margin-top: 1.4mm; line-height: 1.42; } .ic-r > .th-em { flex: none; height: 5.4mm; margin-top: .5mm; } .ic-r > div { flex: 1; min-width: 0; }
.ic-how h1 { font-size: 24pt; font-weight: 800; line-height: 1.2; display: inline-block; margin-top: 2mm; } .ic-sub { font-size: 12.4pt; font-weight: 600; margin: 3mm 0 3.6mm !important; }
.ic-h { display: grid; grid-template-columns: 11mm minmax(0, 1fr); column-gap: 3.6mm; padding-bottom: 3mm !important; } .ic-h h3 { font-size: 15pt; font-weight: 800; line-height: 1.3; } .ic-h p { line-height: 1.5; }
.ic-2 { display: grid; grid-template-columns: 1fr 1.24fr; column-gap: 6mm; border-top: 1.6pt solid #000; padding: 1.4mm 0 1.6mm !important; font-size: 11.6pt; } .ic-2 h3 { font-size: 12.4pt; font-weight: 800; line-height: 1.5; } .ic-2 p { line-height: 1.45; padding: .9mm 0 .5mm !important; border-top: 1pt dotted #000; } .ic-2.w { margin-top: 2mm; }

/* on a phone's page: a gap between the papers (the preview counts pages by it: src/bookPreview.tsx) */
:host(.th-host) .thp { margin-bottom: 6mm; } :host(.th-host) .thp.th-edit { margin-bottom: 0; }

/* the page he changes words on: one column, every piece he may touch with a dotted line round it */
.thp.th-edit { width: 134mm; height: auto; min-height: 60mm; padding: 5mm 4mm 9mm; } .th-edit .th-strip { display: none; }
.th-edit .th-title { flex-wrap: wrap; } .th-edit .th-tt { flex-basis: 80mm; } .th-edit .th-tm { text-align: left; } .th-edit .th-tm > div:first-child { display: none; } .th-edit .th-gt { margin-right: 1mm !important; }
.th-edit .th-room { height: 0 !important; } .th-ans.in { justify-content: flex-start; font-size: 1em; line-height: 1.5; margin-top: 1mm !important; } .th-ans.in > span { margin-left: 1.6mm; font-weight: 700; }
.th-fill { text-decoration: none; border-bottom: 1.2pt solid #000; padding: 0 1.4mm; font-weight: 700; } .th-edit .stg-b.f { height: auto; min-height: 7mm; }
.th-edit [data-at] { outline: 1px dashed #7b8794; outline-offset: 1.6px; border-radius: 3px; cursor: pointer; } .th-edit [data-at]:active { background: #e8edf5; } .th-edit [data-at].hit { outline: 2px solid #1d6fd8; background: #eaf2fd; }
.th-words.thp { width: auto; min-height: 0; padding: 2mm 1mm; } .th-edit .out { opacity: .38; } 
${OWL_CSS}
`;
