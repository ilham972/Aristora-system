// The app's beat (6 Dec 2026, his words: "Online mean they are staying in the app. Studying mean they are inside the
// [Level] or inside the map. They are learning something"): it beats at once when studying starts, stops or moves to
// another Stage; study time (`lv`) is a Level or a lesson since the last beat; it waits while the family app's page
// shows (the page beats itself then); the online faces come back only when a screen asks for them.

const calls: Record<string, unknown>[] = [];
jest.mock("../src/lib/net", () => ({
  mutation: (path: string, args: Record<string, unknown>) => {
    calls.push({ path, ...args });
    return Promise.resolve({ show: true, on: ["s1"], study: { s2: 4 } });
  },
}));

import { setBeat } from "../src/lib/beat";

// The beat's minute timer must not keep Jest waiting: fake timers, and the answers come through promises only.
jest.useFakeTimers();
const base = { token: "t1", page: false, inLv: false, st: null, doing: false };
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

test("online, then studying in a Level of Stage 4, then a map of Stage 5, then out: each change beats at once", async () => {
  setBeat(base);
  await flush();
  expect(calls.at(-1)).toMatchObject({ path: "online:beat", token: "t1", inLv: false, lv: false, w: false });
  calls.length = 0;
  setBeat({ ...base, inLv: true, st: 4, doing: true });
  await flush();
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ inLv: true, st: 4, lv: true });
  // The map: still studying, another Stage; the Level since the last beat still counts as study time once.
  setBeat({ ...base, inLv: true, st: 5, doing: false });
  await flush();
  expect(calls[1]).toMatchObject({ inLv: true, st: 5, lv: true });
  setBeat({ ...base });
  await flush();
  expect(calls[2]).toMatchObject({ inLv: false, lv: false });
  expect(calls[2]).not.toHaveProperty("st");
});

test("while the page shows, the page beats itself: nothing from the app; back to the app's screens: at once", async () => {
  calls.length = 0;
  setBeat({ ...base, page: true });
  await flush();
  expect(calls).toHaveLength(0);
  setBeat({ ...base, page: true, inLv: true, st: 3 });
  await flush();
  expect(calls).toHaveLength(0);
  setBeat({ ...base, page: false, inLv: true, st: 3 });
  await flush();
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ inLv: true, st: 3 });
});
