// The road on its tilted board (5 Dec 2026, his ask: "when we scroll, we can feel the 3D"): ONE Skia canvas behind the
// Stage's page, drawn by the phone's graphics chip with the camera's matrix (layout.ts boardMatrix) for the scroll
// offset: the road (its side, its top, the violet he has done, the dashes), every stop as a thick disc with its sign,
// the shadows of what stands on it, and the haze where the road goes far. Only the rows near the screen are drawn.
// What stands up (names, START, the owl, chests, the trophy, faces) is not here: Marks.tsx puts it where `project` says.

import { Canvas, Circle, DashPathEffect, Group, LinearGradient, Oval, Path, Rect, Skia, Text, rect, useFont, vec, type SkFont, type SkPath } from "@shopify/react-native-skia";
import { memo, useMemo } from "react";
import { StyleSheet } from "react-native";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";
import type { World } from "../lib/today";
import { PATHS } from "../ui/iconPaths";
import { C } from "../ui/theme";
import { boardMatrix, roadPath, visibleRows, type Cam, type Placed } from "./layout";
import { LESSON_GLYPH, PUCK, ROAD, puckOf, type Glyph } from "./look";

const FONT = require("../../assets/fonts/BalooThambi2-ExtraBold.ttf") as number;

const ICON: Record<Exclude<Glyph, "num" | "lesson">, keyof typeof PATHS> = { check: "check", lock: "lock", clock: "clock", home: "home", play: "play", star: "star" };
const icons = new Map<string, SkPath | null>();
const svgPath = (k: string, d: string) => {
  if (!icons.has(k)) icons.set(k, Skia.Path.MakeFromSVGString(d));
  return icons.get(k) ?? null;
};
const iconPath = (k: keyof typeof PATHS) => svgPath(k, PATHS[k]);

type Props = {
  w: World;
  placed: Placed[];
  cup: { x: number; y: number };
  /** The stop the violet reaches (layout.ts reachedOf). */
  reached: number;
  cam: Cam;
  scroll: SharedValue<number>;
  /** The board's rows now near the screen (a step behind the scroll: the window moves every few hundred points). */
  rows: { from: number; to: number };
};

export const Board = memo(function Board({ w, placed, cup, reached, cam, scroll, rows }: Props) {
  const font = useFont(FONT, 30);
  const matrix = useDerivedValue(() => {
    const m = boardMatrix(scroll.get(), cam);
    return [m[0], m[1], m[3], m[4], m[5], m[7], m[12], m[13], m[15]];
  });
  const clip = useDerivedValue(() => {
    const r = visibleRows(scroll.get(), cam);
    return rect(-400, r.from, cam.w + 800, r.to - r.from);
  });
  const paths = useMemo(() => {
    const pts = [...placed.map((p) => ({ x: p.x, y: p.y })), cup];
    const down = (q: { x: number; y: number }[]) => q.map((a) => ({ x: a.x, y: a.y + ROAD.edge }));
    const done = reached >= 0 ? pts.slice(0, Math.min(pts.length, reached + 1)) : [];
    const make = (q: { x: number; y: number }[]) => (q.length > 1 ? Skia.Path.MakeFromSVGString(roadPath(q)) : null);
    return { bed: make(pts), bedEdge: make(down(pts)), done: make(done), doneEdge: make(down(done)) };
  }, [placed, cup, reached]);
  const shown = placed.filter((p) => p.y > rows.from - 200 && p.y < rows.to + 200);
  const cupShown = cup.y > rows.from - 200 && cup.y < rows.to + 200;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group matrix={matrix} clip={clip}>
        {paths.bedEdge && <Path path={paths.bedEdge} style="stroke" strokeWidth={ROAD.width} color={ROAD.bedEdge} strokeCap="round" strokeJoin="round" />}
        {paths.bed && <Path path={paths.bed} style="stroke" strokeWidth={ROAD.width} color={ROAD.bed} strokeCap="round" strokeJoin="round" />}
        {paths.doneEdge && <Path path={paths.doneEdge} style="stroke" strokeWidth={ROAD.width} color={ROAD.doneEdge} strokeCap="round" strokeJoin="round" />}
        {paths.done && <Path path={paths.done} style="stroke" strokeWidth={ROAD.width} color={ROAD.done} strokeCap="round" strokeJoin="round" />}
        {paths.bed && (
          <Path path={paths.bed} style="stroke" strokeWidth={3.5} color={ROAD.dash} strokeCap="round">
            <DashPathEffect intervals={[12, 16]} />
          </Path>
        )}
        {cupShown && <Oval x={cup.x - 50} y={cup.y + 6} width={100} height={36} color="rgba(42,31,120,0.14)" />}
        {shown.map((p) => (
          <Puck key={p.key} w={w} p={p} font={font} />
        ))}
      </Group>
      {/* The far road fades into the page: the haze that makes it far. */}
      <Rect x={0} y={0} width={cam.w} height={cam.h * 0.3}>
        <LinearGradient start={vec(0, 0)} end={vec(0, cam.h * 0.3)} colors={[C.bg, "rgba(246,245,253,0)"]} />
      </Rect>
    </Canvas>
  );
});

/** A stop's disc: its soft shadow, its side, its top, a ring for his Level now, its number or its sign. */
function Puck({ w, p, font }: { w: World; p: Placed; font: SkFont | null }) {
  const look = puckOf(w, p);
  const r = look.r;
  const t = PUCK.t * (r / PUCK.r);
  const txt = p.k === "level" ? String(p.l.nm ?? p.l.d ?? p.l.n) : "";
  const tw = font && txt ? font.measureText(txt).width : 0;
  const glyph = look.glyph === "num" || look.glyph === "lesson" ? null : iconPath(ICON[look.glyph]);
  const k = (r * 0.95) / 24;
  // A lesson: the owl's bubble (a line) with a play triangle in it (filled), a little bigger than the other signs.
  const ls = look.glyph === "lesson" ? { bubble: svgPath("ls-bubble", LESSON_GLYPH.bubble), play: svgPath("ls-play", LESSON_GLYPH.play), k: (r * 1.12) / 24 } : null;
  return (
    <Group>
      <Oval x={p.x - r - 6} y={p.y - r + 14} width={(r + 6) * 2} height={r * 2 + t + 4} color="rgba(42,31,120,0.13)" />
      <Circle cx={p.x} cy={p.y + t} r={r} color={look.side} />
      <Rect x={p.x - r} y={p.y} width={r * 2} height={t} color={look.side} />
      <Circle cx={p.x} cy={p.y} r={r} color={look.top} />
      {look.ring && <Circle cx={p.x} cy={p.y} r={r + 9} style="stroke" strokeWidth={6} color={look.ring} />}
      {look.glyph === "num" && font && txt ? (
        <Text x={p.x - tw / 2} y={p.y + 11} text={txt} font={font} color={look.ink} />
      ) : ls ? (
        <Group transform={[{ translateX: p.x - (r * 1.12) / 2 }, { translateY: p.y - (r * 1.12) / 2 + r * 0.04 }, { scale: ls.k }]}>
          {ls.bubble && <Path path={ls.bubble} style="stroke" strokeWidth={2.3} strokeCap="round" strokeJoin="round" color={look.ink} />}
          {ls.play && <Path path={ls.play} style="fill" color={look.ink} />}
          {ls.play && <Path path={ls.play} style="stroke" strokeWidth={1.4} strokeJoin="round" color={look.ink} />}
        </Group>
      ) : glyph ? (
        <Group transform={[{ translateX: p.x - (r * 0.95) / 2 }, { translateY: p.y - (r * 0.95) / 2 }, { scale: k }]}>
          <Path path={glyph} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" color={look.ink} />
        </Group>
      ) : null}
    </Group>
  );
}
