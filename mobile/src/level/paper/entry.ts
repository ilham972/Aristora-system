// The printed question inside the native Level (5 Dec 2026): a tiny page in a WebView that draws the book's question
// with the family app's own renderer (src/questionView.ts drawQuestion: the shadow root, the cleaning, the fitting) and
// the family app's paper (src/family/play.tsx PAPER_CSS), then puts his answers in its blanks (the family app's
// kinds.tsx paintSlots, "fill" only in part 1). Bundled into a string by mobile/scripts/paperJs.ts (never by Metro: it
// runs in the WebView). The app sends the state (window.__paper); a tap on a blank comes back as {t: "box", i}.
import { drawQuestion } from "../../../../src/questionView";
import { mathRuns, pretty } from "../logic";

type State = { key: string; html: string; css: string; paper: string; vals: string[]; cur: number | null; marks: (boolean | null)[] | null };
type Bridge = { postMessage(s: string): void };

const host = document.getElementById("q") as HTMLDivElement;
let drawn = "";
const post = (o: object) => (window as unknown as { ReactNativeWebView?: Bridge }).ReactNativeWebView?.postMessage(JSON.stringify(o));

function paint(st: State) {
  const root = host.shadowRoot;
  if (!root) return;
  root.querySelectorAll<HTMLElement>("[data-fill]").forEach((el, i) => {
    el.dataset.fx = String(i);
    el.setAttribute("role", "button");
    const v = st.vals[i] ?? "";
    el.replaceChildren(
      ...mathRuns(v ? pretty(v) : "").map(([t, letter]) => {
        if (!letter) return t;
        const it = document.createElement("i");
        it.className = "mi fx-v";
        it.textContent = t;
        return it;
      }),
    );
    el.classList.toggle("fx-on", st.cur === i);
    el.classList.toggle("fx-has", !!v);
    el.classList.toggle("fx-ok", !!st.marks && st.marks[i] === true);
    el.classList.toggle("fx-no", !!st.marks && st.marks[i] === false);
  });
}

(window as unknown as { __paper: (st: State) => void }).__paper = (st) => {
  if (st.key !== drawn) {
    drawn = st.key;
    drawQuestion(host, st.html, st.css, st.paper);
  }
  paint(st);
};

host.addEventListener("click", (e) => {
  for (const n of e.composedPath()) {
    if (n instanceof HTMLElement && n.dataset?.fx !== undefined && n.matches("[data-fill]")) {
      post({ t: "box", i: Number(n.dataset.fx) });
      return;
    }
  }
});

// Its height, so the app can lay the question out and scroll it with the page.
new ResizeObserver(() => post({ t: "h", h: Math.ceil(document.documentElement.scrollHeight) })).observe(document.body);
post({ t: "ready" });
