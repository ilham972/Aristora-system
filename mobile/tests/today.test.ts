import { clock, nextPlay, slNow, span, timeOf, todayLine, type FamilyClasses, type FamilyMe } from "../src/lib/today";

// 3 Dec 2026 is a Thursday. Sri Lanka is UTC+5:30: 10:00 in Colombo = 04:30 UTC.
const at = (hhmm: string, day = "2026-12-03") => Date.parse(`${day}T${hhmm}:00+05:30`);
const noHours: FamilyClasses["hours"] = [null, null, null, null, null, null, null];
const cls = (over: Partial<FamilyClasses>): FamilyClasses => ({
  hours: noHours,
  usual: [],
  week: Array.from({ length: 7 }, (_, i) => ({ day: `2026-11-${30 + i}`, inAt: null, outAt: null })),
  recent: [],
  inClass: null,
  ...over,
});

test("Sri Lanka's day, minute and weekday", () => {
  expect(slNow(at("10:00"))).toEqual({ day: "2026-12-03", min: 600, wd: 3 });
  // 23:50 on Wednesday UTC is already Thursday in Colombo.
  expect(slNow(Date.parse("2026-12-02T20:00:00Z")).day).toBe("2026-12-03");
  expect(clock(0)).toBe("12:00 AM");
  expect(clock(15 * 60 + 30)).toBe("3:30 PM");
  expect(timeOf(at("15:30"))).toBe("3:30 PM");
  expect(span(130)).toBe("2 h 10 min");
  expect(span(0)).toBe("1 min");
});

test("today's class: in class, done, later today, on now, next", () => {
  const hours = [...noHours];
  hours[3] = { from: 15 * 60, to: 18 * 60 }; // Thursday 3–6 PM
  hours[5] = { from: 9 * 60, to: 12 * 60 }; // Saturday
  expect(todayLine(cls({ hours, inClass: at("15:05") }), at("15:40"))).toEqual({ line: "In class now", note: "since 3:05 PM · till 6:00 PM", live: true });
  const week = cls({}).week.map((d, i) => (i === 3 ? { ...d, inAt: at("15:02"), outAt: at("17:45") } : d));
  expect(todayLine(cls({ hours, week }), at("19:00"))?.line).toBe("Today's class ✓");
  expect(todayLine(cls({ hours }), at("13:00"))).toEqual({ line: "Today 3:00 PM – 6:00 PM", note: "in 2 h", live: false });
  expect(todayLine(cls({ hours }), at("16:00"))).toEqual({ line: "Class is on now", note: "till 6:00 PM", live: false });
  expect(todayLine(cls({ hours }), at("19:00"))).toEqual({ line: "Next class: Sat", note: "9:00 AM – 12:00 PM", live: false });
  expect(todayLine(cls({}), at("19:00"))).toBeNull();
  expect(todayLine(null, at("19:00"))).toBeNull();
});

test("his usual days come first for the next class", () => {
  const hours = [...noHours];
  hours[4] = { from: 15 * 60, to: 18 * 60 }; // Friday
  hours[5] = { from: 9 * 60, to: 12 * 60 }; // Saturday
  expect(todayLine(cls({ hours, usual: [5] }), at("19:00"))?.line).toBe("Next class: Sat");
  expect(todayLine(cls({ hours, usual: [] }), at("19:00"))?.line).toBe("Next class: Tomorrow");
});

test("the next Level: his Stage now first, then the newest book given", () => {
  const lv = (n: number, s: string) => ({ n, max: 20, s }) as FamilyMe["worlds"][number]["levels"][number];
  const w = (no: number, over: object) =>
    ({ unitId: `u${no}`, no, ta: `அலகு ${no}`, en: `Unit ${no}`, term: 1, book: true, open: true, phone: true, now: false, q: true, allDone: false, levels: [lv(1, "done"), lv(2, "play")], ...over }) as unknown as FamilyMe["worlds"][number];
  const me = (worlds: FamilyMe["worlds"]) => ({ worlds }) as FamilyMe;
  expect(nextPlay(me([w(1, {}), w(2, { now: true })]))?.world.no).toBe(2);
  expect(nextPlay(me([w(1, { given: 5 }), w(2, { given: 9 })]))?.world.no).toBe(2);
  expect(nextPlay(me([w(1, { phone: false })]))).toBeNull();
  expect(nextPlay(null)).toBeNull();
});
