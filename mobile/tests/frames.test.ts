import { intervalOf, statsOf } from "../src/lib/frameStats";

const run = (hz: number, n: number) => Array.from({ length: n }, () => 1000 / hz);

test("a smooth moment drops nothing, at the screen's own rate", () => {
  expect(statsOf(run(60, 120))).toMatchObject({ frames: 120, fps: 60, hz: 60, dropped: 0 });
  expect(statsOf(run(120, 240))).toMatchObject({ frames: 240, fps: 120, hz: 120, dropped: 0 });
  expect(statsOf(run(90, 90))).toMatchObject({ hz: 90, dropped: 0 });
});

test("a long frame counts the frames it swallowed", () => {
  const ds = run(60, 100);
  ds[10] = 50; // three frames' time: two dropped
  ds[50] = 34; // two frames' time: one dropped
  const s = statsOf(ds);
  expect(s.dropped).toBe(3);
  expect(s.worst).toBe(50);
  expect(s.hz).toBe(60);
});

test("a 120 Hz screen: the rate comes from the frames themselves", () => {
  const ds = [...run(120, 200), 25, 16.7];
  expect(intervalOf(ds)).toBeCloseTo(1000 / 120);
  expect(statsOf(ds).dropped).toBe(2 + 1);
});

test("nothing measured is zeros, never a crash", () => {
  expect(statsOf([])).toEqual({ frames: 0, ms: 0, fps: 0, hz: 0, dropped: 0, worst: 0 });
  expect(statsOf([NaN, -1, 0])).toMatchObject({ frames: 0 });
});
