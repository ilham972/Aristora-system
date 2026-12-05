// The printed question in the native Level (5 Dec 2026): one small WebView drawing the book's question with the family
// app's own renderer and paper (src/level/paperJs.ts, made by scripts/paperJs.ts), its blanks holding his answers. The
// WebView is as tall as the question (the page says its height), so the Level scrolls as one page; a tap on a blank
// picks that box. Nothing in it can load or run anything else (the server and the renderer clean the HTML; no network
// is needed: the font is inline).

import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { C } from "../ui/theme";
import { PAPER_CSS, PAPER_FONT, PAPER_JS } from "./paperJs";

// The library's own type is WebView<P = undefined> (docs/android.md, Gotchas): pin P.
const Web = WebView<object>;
type WebRef = InstanceType<typeof Web>;

/** The page: the font, the family app's colours for the paper, the question's host, the script. */
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>@font-face{font-family:"Baloo Thambi 2";font-style:normal;font-weight:500 800;src:url(data:font/woff2;base64,${PAPER_FONT}) format("woff2")}
:root{--brand:${C.brand};--brand-2:${C.brand2};--brand-soft:${C.brandSoft};--brand-mid:${C.brandMid};--card:#fff;--ink:${C.ink};--ink3:${C.ink3};--line-2:${C.line2};--gold:${C.gold};--gold-3d:${C.gold3d};--right:${C.right};--right-soft:${C.rightSoft};--right-ink:${C.rightInk};--wrong:${C.wrong};--wrong-soft:${C.wrongSoft};--wrong-ink:${C.wrongInk}}
html,body{margin:0;padding:0;background:transparent;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;overflow:hidden}</style>
</head><body><div id="q"></div><script>${PAPER_JS}</script></body></html>`;

type Props = {
  /** Which question (a new key draws it again). */
  id: string;
  html: string;
  css: string;
  vals: string[];
  cur: number | null;
  marks: (boolean | null)[] | null;
  onBox: (i: number) => void;
  testID?: string;
};

export function Paper({ id, html, css, vals, cur, marks, onBox, testID }: Props) {
  const web = useRef<WebRef>(null);
  const [ready, setReady] = useState(false);
  const [h, setH] = useState(120);
  const state = useMemo(() => JSON.stringify({ key: id, html, css, paper: PAPER_CSS, vals, cur, marks }), [id, html, css, vals, cur, marks]);
  useEffect(() => {
    if (ready) web.current?.injectJavaScript(`window.__paper(${state});true;`);
  }, [ready, state]);
  const onMessage = (e: WebViewMessageEvent) => {
    let m: { t?: string; i?: number; h?: number };
    try {
      m = JSON.parse(e.nativeEvent.data) as typeof m;
    } catch {
      return;
    }
    if (m.t === "ready") setReady(true);
    else if (m.t === "h" && typeof m.h === "number" && m.h > 0) setH(Math.min(4000, Math.max(60, m.h)));
    else if (m.t === "box" && typeof m.i === "number") onBox(m.i);
  };
  return (
    <View style={[s.paper, { height: h }]} testID={testID}>
      <Web
        ref={web}
        source={{ html: PAGE, baseUrl: "https://app.aristora.org/f/" }}
        originWhitelist={["https://*", "about:*", "data:*"]}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={(r) => r.url.startsWith("about:") || r.url.startsWith("data:") || r.url === "https://app.aristora.org/f/"}
        javaScriptEnabled
        scrollEnabled={false}
        overScrollMode="never"
        textZoom={100}
        setSupportMultipleWindows={false}
        style={s.web}
      />
    </View>
  );
}

const s = StyleSheet.create({
  paper: { borderRadius: 18, overflow: "hidden", backgroundColor: "#ffffff" },
  web: { flex: 1, backgroundColor: "transparent" },
});
