// The scripts the app puts into the family app's page must parse, and the first page must write exactly what the
// family app reads (src/family/net.ts: its list of children, the one on screen, his tab), then go on to the family app.

import { FAMILY_URL, hooks, pageShown, pressTab, prime, stageThen } from "../src/web/scripts";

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

// Online and studying (6 Dec 2026, his words: "Online mean they are staying in the app. Studying mean they are inside the
// [Level] or inside the map"): out of sight the page's own beat never leaves it (the app beats for him, a native Level
// being studying); in sight it goes out, and its answer is what the page gets later while hidden.
describe("the page's beat, only while the page shows", () => {
  function pageWith(sent: string[]) {
    const ls = storage({});
    const listeners: Record<string, (() => void)[]> = {};
    const doc = {
      documentElement: {},
      head: { appendChild: () => {} },
      createElement: () => ({ textContent: "" }),
      addEventListener: () => {},
      querySelector: () => null,
      dispatchEvent: (e: { type: string }) => (listeners[e.type] ?? []).forEach((f) => f()),
      on: (t: string, f: () => void) => (listeners[t] = [...(listeners[t] ?? []), f]),
    };
    class Resp {
      constructor(
        readonly body: string,
        readonly init: { status: number },
      ) {}
      text() {
        return Promise.resolve(this.body);
      }
      json() {
        return Promise.resolve(JSON.parse(this.body));
      }
      clone() {
        return this;
      }
    }
    const win: Record<string, unknown> = {
      localStorage: ls,
      fetch: (_u: string, init: { body: string }) => {
        sent.push(init.body);
        return Promise.resolve(new Resp('{"status":"success","value":{"show":true,"on":["s1"],"study":{"s2":4}}}', { status: 200 }));
      },
    };
    const g = globalThis as unknown as { Response: unknown; Event: unknown };
    g.Response = Resp;
    g.Event = class {
      constructor(readonly type: string) {}
    };
    const hist = { state: null, pushState: () => {}, replaceState: () => {} };
    win.history = hist;
    win.addEventListener = () => {};
    const run = (js: string) =>
      new Function("window", "document", "history", "addEventListener", "setInterval", "setTimeout", "clearTimeout", js)(win, doc, hist, () => {}, () => 0, () => 0, () => {});
    run(hooks({ top: 0, bottom: 0 }));
    const beat = () => (win.fetch as (u: string, i: { body: string }) => Promise<Resp>)("x/api/mutation", { body: '{"path":"online:beat","args":{"token":"t","inLv":false}}' }).then((r) => r.json());
    return { win, doc, run, beat };
  }

  test("out of sight it stays in the page; in sight it goes; later, out of sight, the page gets that last answer", async () => {
    const sent: string[] = [];
    const p = pageWith(sent);
    const quiet = await p.beat();
    expect(sent).toEqual([]);
    expect(quiet.status).toBe("success");
    let beats = 0;
    p.doc.on("visibilitychange", () => beats++);
    p.run(pageShown(true));
    expect(beats).toBe(1);
    await p.beat();
    expect(sent).toHaveLength(1);
    await new Promise((r) => setTimeout(r, 0));
    p.run(pageShown(false));
    const again = await p.beat();
    expect(sent).toHaveLength(1);
    expect(again.value.study).toEqual({ s2: 4 });
    // Everything else goes as before.
    await (p.win.fetch as (u: string, i: { body: string }) => Promise<unknown>)("x/api/query", { body: '{"path":"family:me","args":{}}' });
    expect(sent).toHaveLength(2);
  });
});
