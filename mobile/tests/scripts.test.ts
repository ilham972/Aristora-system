// The scripts the app puts into the family app's page must parse, and the first page must write exactly what the
// family app reads (src/family/net.ts: its list of children, the one on screen, his tab), then go on to the family app.

import { FAMILY_URL, hooks, pressTab, prime, stageThen } from "../src/web/scripts";

function storage(seed: Record<string, string>) {
  const m = new Map(Object.entries(seed));
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    m,
  };
}

const kids = { list: [{ id: "a1", token: "t-secret", name: "Kumar S." }], cur: "a1" };

test("the first page writes who is signed in, keeps his keys, drops others', then opens the family app", () => {
  const html = prime(kids, "race");
  const js = /<script>([\s\S]*)<\/script>/.exec(html)?.[1] ?? "";
  const ls = storage({
    "aristora.family.a1.me": "{}",
    "aristora.family.zz.me": "{}",
    "aristora.family.sound": "off",
    "aristora.family.look.dark": "1",
  });
  const went: string[] = [];
  const win: Record<string, unknown> = { localStorage: ls };
  new Function("window", "location", js)(win, { replace: (u: string) => went.push(u) });
  expect(JSON.parse(ls.m.get("aristora.family.accounts")!)).toEqual(kids.list);
  expect(ls.m.get("aristora.family.current")).toBe("a1");
  expect(JSON.parse(ls.m.get("aristora.family.a1.tab")!)).toBe("race");
  expect(ls.m.has("aristora.family.a1.me")).toBe(true);
  expect(ls.m.has("aristora.family.zz.me")).toBe(false);
  expect(ls.m.get("aristora.family.sound")).toBe("off");
  expect(ls.m.has("aristora.family.look.dark")).toBe(true);
  expect(win.aristoraPrime).toBe(1);
  expect(went).toEqual([FAMILY_URL]);
});

test("a name can't close the first page's script early", () => {
  const html = prime({ list: [{ id: "b2", token: "t", name: "</script><b>x" }], cur: "b2" }, "learn");
  expect(html.match(/<\/script>/g)?.length).toBe(1);
});

test("the page's hooks and the tab press are valid scripts", () => {
  expect(() => new Function(hooks({ top: 24, bottom: 16 }))).not.toThrow();
  expect(() => new Function(pressTab("chat"))).not.toThrow();
  expect(hooks({ top: 24.4, bottom: 0 })).toContain("--safe-t:24px");
});

// A tiny page in the family app's shapes (src/family/map.tsx): its Learn map's Stage buttons, a Stage screen with its
// title and its Levels' buttons. `learn` is how the page's aristoraLearn reaches its Learn tab (after `delay` ms).
function page(delay = 0) {
  const pressed: string[] = [];
  const posts: string[] = [];
  const els: Record<string, { label: string; text?: string; click: () => void }[]> = {};
  const hist = { state: { f: 0 } as { f: number; sheet?: number } };
  const el = (label: string, click: () => void, text?: string) => ({ label, text, click, getAttribute: () => label, get textContent() { return text ?? ""; } });
  const openStage = (ta: string, tag: string) => {
    hist.state = { f: 1 };
    els[".f-stage .f-title"] = [el("", () => {}, ta)];
    els[".f-lv"] = [
      el("Level 13: START", () => pressed.push(`${tag} 13`)),
      el("Level 3: Done ✓", () => pressed.push(`${tag} 3 done`)),
      el("Level 3: START", () => pressed.push(`${tag} 3`)),
    ];
    els[".f-stage-cert .f-btn"] = [el("", () => pressed.push(`${tag} cert`))];
  };
  els[".f-node"] = [el("Stage 4: திசை", () => openStage("திசை", "new")), el("Stage 5: வேறு", () => openStage("வேறு", "other"))];
  const doc = {
    querySelectorAll: (q: string) => els[q] ?? [],
    querySelector: (q: string) => (els[q] ?? [])[0] ?? null,
  };
  const win: Record<string, unknown> = {
    ReactNativeWebView: { postMessage: (m: string) => posts.push(m) },
    aristoraLearn: (pick: () => { click(): void } | null) =>
      setTimeout(() => {
        hist.state = { f: 0 };
        const x = pick();
        if (x) x.click();
      }, delay),
  };
  const run = (js: string) => new Function("window", "document", "history", js)(win, doc, hist);
  return { run, pressed, posts, hist, openStage };
}

describe("a Stage's own button, pressed for the app's card and map", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("its Level's START on that Stage's screen, once", () => {
    const p = page();
    p.run(stageThen("Stage 4: திசை", "திசை", { k: "level", label: "3" }));
    jest.advanceTimersByTime(8000);
    expect(p.pressed).toEqual(["new 3"]);
    expect(p.posts).toEqual([]);
  });

  test("never a Stage screen left open from before, while the page is still stepping back to its map", () => {
    const p = page(900);
    p.openStage("திசை", "old");
    p.run(stageThen("Stage 4: திசை", "திசை", { k: "level", label: "3" }));
    jest.advanceTimersByTime(800);
    expect(p.pressed).toEqual([]);
    jest.advanceTimersByTime(7000);
    expect(p.pressed).toEqual(["new 3"]);
  });

  test("the certificate; nothing to press: the app is told (a miss)", () => {
    const p = page();
    p.run(stageThen("Stage 4: திசை", "திசை", { k: "cert" }));
    jest.advanceTimersByTime(8000);
    expect(p.pressed).toEqual(["new cert"]);
    const q = page();
    q.run(stageThen("Stage 4: திசை", "திசை", { k: "level", label: "9" }));
    jest.advanceTimersByTime(9000);
    expect(q.pressed).toEqual([]);
    expect(q.posts).toEqual(['{"t":"miss"}']);
  });

  test("its words can't break the script", () => {
    expect(() => new Function(stageThen("Stage 1: </script>\"x", "</script>\"x", { k: "video", label: "2" }))).not.toThrow();
  });
});
