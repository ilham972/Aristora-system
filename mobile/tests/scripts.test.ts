// The scripts the app puts into the family app's page must parse, and the first page must write exactly what the
// family app reads (src/family/net.ts: its list of children, the one on screen, his tab), then go on to the family app.

import { FAMILY_URL, hooks, pressTab, prime } from "../src/web/scripts";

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
