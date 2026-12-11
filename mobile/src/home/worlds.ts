// The Worlds panel (12 Dec 2026, his ask: "instead of just putting CTA button, left side we can put ... world icon ...
// that will open the sidebar ... we can put the world 1, world 2, world 3 ... each one we can explain what is that, term
// 1 or term 2, term 3 like that or revision ... clearly as a big card"): its width and each World card's words. Pure
// (tests/home.test.ts); the panel itself is home/WorldDrawer.tsx.

import type { FamilyMe } from "../lib/today";
import { chipOf, worldDone } from "./home";
import type { WorldGroup } from "./map";

/** The panel's width: most of the screen, the home page still a strip on its right (at most 340). */
export const drawerW = (width: number): number => Math.round(Math.min(340, width * 0.84));

export type WorldCard = {
  key: string;
  /** "World 1", "Prediction", "1A" (the chip's own words). */
  title: string;
  /** The big mark on its card: the number of "World 1", "1A", "O/L", "11" of "Grade 11", else the first letter. */
  mark: string;
  /** What it is: "Term 1 · முதலாம் தவணை", "O/L Prediction Paper 2026" (each once, never the title again). */
  what: string;
  /** Its Stages in the app (a "soon" one isn't) and how many of them are done. */
  done: number;
  total: number;
  /** Every Stage in the app done (the chip's ✓: home.ts worldDone). */
  finished: boolean;
  /** No Stage of it in the app yet. */
  soon: boolean;
};

/** The big mark on a World's card. */
export function markOf(title: string): string {
  const n = /^(?:World|Grade) (\d+)$/.exec(title);
  if (n) return n[1];
  if (title.length <= 3) return title;
  return title.slice(0, 1).toUpperCase();
}

export function worldCard(me: FamilyMe, g: WorldGroup): WorldCard {
  const title = chipOf(me, g);
  const what = [g.en, g.name].filter((x, i, all) => !!x && x !== title && all.indexOf(x) === i).join(" · ");
  const inApp = g.stages.filter((w) => w.book);
  const done = inApp.filter((w) => w.allDone).length;
  return { key: g.key, title, mark: markOf(title), what, done, total: inApp.length, finished: worldDone(g), soon: inApp.length === 0 };
}

/** What the home page hands the panel when the globe is touched (Main draws the panel over the bar: home/WorldDrawer.tsx). */
export type WorldsAsk = {
  cards: WorldCard[];
  /** The World on the home page (its card is the chosen one). */
  at: string;
  /** A finger on a card: the home page shows that World now, under the panel (null: back to the chosen one). */
  prep: (key: string | null) => void;
  /** A card tapped: that World is the home page's (the panel closes). */
  pick: (key: string) => void;
};
