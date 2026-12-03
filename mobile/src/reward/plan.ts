// The reward moment's script, from the server's answer to Check (family:check, the family app's own call: its
// `Checked`, src/family/play.tsx) and what the app knew just before (his week XP, his flame). Pure, so the tests can
// check that the moment always tells the truth: the marks, the XP, the flame are the server's, never invented.

import type { ChipState } from "./parts";

/** What family:check answers (convex/family.ts `check`): the parts the reward needs. */
export type Checked = {
  results: { q: number; max: number; ok: (boolean[] | null)[]; got: number | null; phoneGot: number; free?: true }[];
  got: number;
  phoneMax: number;
  max: number;
  teacher: number[];
  /** His week's XP after this Level. */
  xp: number;
  streak: { days: number; today: boolean };
  trophies: unknown[];
  retry: { q: number; max: number; got: number; from: number }[];
  bonus: number;
  /** He saw each answer as he went: straight to the score. */
  seen?: true;
};

export type RewardPlan = {
  title: string;
  qs: { n: number; state: Exclude<ChipState, 0>; got: number }[];
  /** The marks the phone gave, out of the marks the phone marks. */
  got: number;
  max: number;
  /** Questions the teacher marks (a photo, a reason). */
  teacher: number;
  xpFrom: number;
  xpTo: number;
  flameFrom: number;
  flameTo: number;
  /** This Level lit today's flame. */
  lit: boolean;
  trophies: number;
  perfect: boolean;
  seen: boolean;
  demo: boolean;
};

/** One question's chip: right, wrong, part of its marks, the teacher's, or free. */
export function stateOf(r: Checked["results"][number]): Exclude<ChipState, 0> {
  if (r.free) return 5;
  if (r.got === null) {
    // The teacher marks part of it: what the phone marked decides the chip only when it is all wrong.
    const phoneParts = r.ok.filter((p): p is boolean[] => p !== null).flat();
    if (phoneParts.length && phoneParts.every((x) => !x)) return 2;
    return 4;
  }
  if (r.got >= r.max) return 1;
  if (r.got <= 0) return 2;
  return 3;
}

export function planOf(
  res: Checked,
  before: { xp: number; flame: number; today: boolean },
  title: string,
): RewardPlan {
  const qs = res.results.map((r) => ({ n: r.q, state: stateOf(r), got: r.got ?? r.phoneGot }));
  const lit = res.streak.today && !before.today;
  // A new week began while he played (the race resets on Monday): his XP rolls up from 0.
  const fresh = before.xp > res.xp;
  const marked = qs.filter((q) => q.state !== 4);
  return {
    title,
    qs,
    got: res.got,
    max: res.phoneMax,
    teacher: res.teacher.length,
    xpFrom: fresh ? 0 : before.xp,
    xpTo: res.xp,
    flameFrom: before.flame,
    flameTo: res.streak.days,
    lit,
    trophies: res.trophies.length,
    perfect: marked.length > 0 && marked.every((q) => q.state === 1 || q.state === 5) && res.got >= res.phoneMax,
    seen: !!res.seen,
    demo: false,
  };
}

/** The speed test's demo Level (session 1): a run with one miss, or a perfect one. Nothing is saved. */
export function demoPlan(perfect: boolean, me: { xp: number; days: number; today: boolean }): RewardPlan {
  const pattern = perfect ? [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] : [1, 1, 1, 1, 0, 1, 1, 1, 1, 1];
  const got = pattern.reduce((a, b) => a + b, 0) * 2;
  return {
    title: "Demo Level · nothing is saved",
    qs: pattern.map((x, i) => ({ n: i + 1, state: x ? 1 : 2, got: x ? 2 : 0 })),
    got,
    max: 20,
    teacher: 0,
    xpFrom: me.xp,
    xpTo: me.xp + got,
    flameFrom: me.days,
    flameTo: me.today ? me.days : me.days + 1,
    lit: !me.today,
    trophies: 0,
    perfect,
    seen: false,
    demo: true,
  };
}

/** The gap between two answers: the whole reveal stays near four seconds, however many questions. */
export const gapOf = (n: number) => Math.round(Math.min(430, Math.max(180, 4000 / Math.max(1, n))));
