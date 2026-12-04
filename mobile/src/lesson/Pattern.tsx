// The pattern machine (4 Dec 2026), the lessons' first tool: one tool for Grade 8's and Grade 9's Number patterns, never a
// picture made for one lesson (his rule: "improve the tool instead"). What it draws, all from the script's state
// (lib/lessonCore.ts PatternState):
// - rows on one grid of columns: the pattern's terms as tiles with a comma between every two (his rule), the jump from
//   each term to the next on an arc under them (+4, −3, the step that changes), the places n under them, the
//   multiples (4n) and the gap (−1) that make the general term, a week or a row number in a story;
// - the n machine: a rule (Tₙ = 4n − 1) with what goes in (n = 100, n + 1) and what comes out, either side his box;
// - working lines (4 × 100 − 1 = 399; 3n = 40, n = 13⅓; a total added up);
// - figures over the terms: square dots, triangle dots, two triangles in a rectangle, odd numbers in L layers, rows of
//   dots, matchstick triangles and squares in a row: one Skia canvas for all of them (a canvas is a GPU surface each).
// His boxes ("?a") are where he types; the owl points ("hi") with a gold ring. Light on a cheap Redmi: a new value pops
// in (transform and opacity), a wrong box shakes, the ring breathes; nothing else moves.

import { Canvas, Path, Skia, type SkPath } from "@shopify/react-native-skia";
import { useEffect, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, ZoomIn } from "react-native-reanimated";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { blankOf, columnsOf, type Cell, type Fig, type Machine, type PatternState, type Row } from "./core";
import { figureOf } from "./figures";

export type BoxLook = { given: Record<string, string>; sel: string | null; marks: Record<string, "ok" | "no">; shake: number; tap: string | null; tapMark?: "ok" | "no" };

type Props = BoxLook & {
  s: PatternState;
  width: number;
  /** His box tapped (to type in it). */
  onBox?: (id: string) => void;
  /** A cell tapped (a tap check), "t3". */
  onCell?: (at: string) => void;
  /** The ask is a tap: cells press. */
  tapping?: boolean;
};

const TONE: Record<NonNullable<Row["tone"]>, string> = { violet: C.brand, gold: C.gold3d, blue: C.right, rose: C.wrong, soft: C.ink3 };

/** "-3" as he reads it: a real minus. */
const shown = (v: string) => v.replace(/-/g, "−");

export function Pattern(p: Props) {
  const { s, width } = p;
  const labelW = s.rows.some((r) => r.l) ? 40 : 0;
  const cols = Math.max(1, columnsOf(s));
  const colW = Math.min(66, (width - labelW) / cols);
  const tile = Math.max(28, Math.round(colW - 13));
  const font = tile >= 48 ? 23 : tile >= 40 ? 20 : tile >= 34 ? 17 : 15;
  const grid = { labelW, colW, tile, font, cols };
  const hi = new Set(s.hi ?? []);
  return (
    <View style={{ width, alignItems: "center", gap: 10 }} testID="pattern">
      {!!s.cap && (
        <Animated.View entering={FadeIn.duration(200)} key={`cap:${s.cap}`} style={st.cap}>
          <Txt w="bold" size={15} color={C.brand}>
            {shown(s.cap)}
          </Txt>
        </Animated.View>
      )}
      {!!s.fig && <Figures fig={s.fig} grid={grid} width={labelW + cols * colW} />}
      {s.rows.length > 0 && (
        <View style={{ width: labelW + cols * colW, gap: 6 }}>
          {s.rows.map((r) => (
            <Animated.View key={r.id} entering={FadeInDown.duration(260)} style={st.row}>
              {labelW > 0 && (
                <View style={[st.label, { width: labelW }]}>
                  <Txt w="bold" size={14} color={C.ink3} numberOfLines={1}>
                    {r.l ?? ""}
                  </Txt>
                </View>
              )}
              <RowCells r={r} grid={grid} hi={hi} p={p} />
            </Animated.View>
          ))}
        </View>
      )}
      {!!s.m && <MachineView m={s.m} hi={hi.has("m")} p={p} width={width} />}
      {!!s.w && (
        <View style={{ gap: 6, alignItems: "center" }}>
          {s.w.map((line, i) => (
            <Animated.View key={`w${i}:${line.join("|")}`} entering={FadeInDown.duration(240)} style={[st.work, hi.has(`w${i + 1}`) && st.workHi]}>
              {line.map((c, j) => {
                const id = blankOf(c);
                return id ? <Box key={j} id={id} p={p} w={Math.max(52, tile + 8)} font={font} /> : <Txt key={`${j}:${c}`} w="bold" size={20} color={C.ink}>{shown(c)}</Txt>;
              })}
            </Animated.View>
          ))}
        </View>
      )}
    </View>
  );
}

type Grid = { labelW: number; colW: number; tile: number; font: number; cols: number };

function RowCells({ r, grid, hi, p }: { r: Row; grid: Grid; hi: Set<string>; p: Props }) {
  const color = r.tone ? TONE[r.tone] : r.k === "terms" ? C.ink : C.ink2;
  if (r.k === "steps") {
    // Between the columns: an arc from each term to the next, the jump under it.
    return (
      <View style={{ flexDirection: "row", paddingLeft: grid.colW / 2 }}>
        {r.c.map((c, i) => {
          const id = blankOf(c);
          return (
            <View key={i} style={{ width: grid.colW, alignItems: "center" }}>
              {c !== "" && <View style={[st.arc, { width: grid.colW - 14, borderColor: r.tone ? TONE[r.tone] : C.brandMid }]} />}
              {id ? (
                <Box id={id} p={p} w={Math.max(44, grid.tile - 4)} font={grid.font - 3} small />
              ) : (
                <Animated.View key={c} entering={ZoomIn.duration(200)}>
                  <Txt w="heavy" size={Math.max(13, grid.font - 6)} color={r.tone ? TONE[r.tone] : C.brand}>
                    {shown(c)}
                  </Txt>
                </Animated.View>
              )}
            </View>
          );
        })}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row" }}>
      {r.c.map((c, i) => {
        const at = `${r.id}${i + 1}`;
        const id = blankOf(c);
        const lit = hi.has(at);
        const last = i === r.c.length - 1 || r.c[i + 1] === "";
        const body = id ? (
          <Box id={id} p={p} w={grid.tile} font={grid.font} />
        ) : c === "" ? null : c === "…" ? (
          <Txt w="heavy" size={grid.font} color={C.ink3}>
            …
          </Txt>
        ) : r.k === "terms" ? (
          <Tile v={c} w={grid.tile} font={grid.font} color={color} tapped={p.tap === at ? (p.tapMark ?? "sel") : null} />
        ) : (
          <Animated.View key={c} entering={ZoomIn.duration(200)}>
            <Txt w="bold" size={Math.max(14, grid.font - 4)} color={color} numberOfLines={1} adjustsFontSizeToFit>
              {shown(c)}
            </Txt>
          </Animated.View>
        );
        const cell = (
          <View style={{ width: grid.colW, alignItems: "center", justifyContent: "center", minHeight: r.k === "terms" ? grid.tile + 6 : 26 }}>
            {lit && <Ring w={r.k === "terms" ? grid.tile + 10 : grid.colW - 4} h={r.k === "terms" ? grid.tile + 12 : 30} />}
            {body}
            {r.k === "terms" && !last && c !== "…" && (
              <Txt w="heavy" size={grid.font} color={C.ink3} style={[st.comma, { right: 0 }]}>
                ,
              </Txt>
            )}
          </View>
        );
        return p.tapping && r.k === "terms" && !id && c !== "" && c !== "…" ? (
          <Pressable key={i} onPress={() => p.onCell?.(at)} accessibilityRole="button" accessibilityLabel={`${c}`} testID={`cell-${at}`}>
            {cell}
          </Pressable>
        ) : (
          <View key={i}>{cell}</View>
        );
      })}
    </View>
  );
}

/** A term on a tile: white, a 3D edge; it pops in when its value is new. */
function Tile({ v, w, font, color, tapped }: { v: string; w: number; font: number; color: string; tapped: "ok" | "no" | "sel" | null }) {
  const look = tapped === "ok" ? st.tileOk : tapped === "no" ? st.tileNo : tapped === "sel" ? st.tileSel : null;
  return (
    <Animated.View key={v} entering={ZoomIn.duration(220)} style={[st.tile, { width: w, height: w + 4 }, look]}>
      <Txt w="heavy" size={font} color={tapped === "ok" ? C.rightInk : tapped === "no" ? C.wrongInk : color} numberOfLines={1} adjustsFontSizeToFit style={st.center}>
        {shown(v)}
      </Txt>
    </Animated.View>
  );
}

/** His box: empty and dashed, the one he types into lit violet, blue once right, rose (shaking) when wrong. */
function Box({ id, p, w, font, small = false }: { id: string; p: BoxLook & { onBox?: (id: string) => void }; w: number; font: number; small?: boolean }) {
  const v = p.given[id] ?? "";
  const mark = p.marks[id];
  const sel = p.sel === id;
  const x = useSharedValue(0);
  useEffect(() => {
    if (mark === "no") x.set(withSequence(withTiming(-9, { duration: 50 }), withTiming(9, { duration: 70 }), withTiming(-6, { duration: 60 }), withTiming(0, { duration: 60 })));
  }, [p.shake, mark, x]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const look = mark === "ok" ? st.boxOk : mark === "no" ? st.boxNo : sel ? st.boxSel : v ? st.boxFull : st.boxEmpty;
  const ink = mark === "ok" ? C.rightInk : mark === "no" ? C.wrongInk : C.ink;
  const h = small ? Math.round(w * 0.72) : w + 4;
  return (
    <Pressable onPress={() => p.onBox?.(id)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Box ${id}${v ? `: ${v}` : ""}`} testID={`box-${id}`}>
      <Animated.View style={[st.box, { minWidth: w, height: h }, look, move]}>
        <Txt w="heavy" size={font} color={ink} numberOfLines={1} adjustsFontSizeToFit style={st.center}>
          {v ? shown(v) : sel ? "|" : "?"}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

/** Where the owl points: a gold ring that breathes. */
function Ring({ w, h }: { w: number; h: number }) {
  const o = useSharedValue(0.35);
  useEffect(() => {
    o.set(withRepeat(withSequence(withTiming(1, { duration: 520 }), withTiming(0.35, { duration: 520 })), -1));
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View pointerEvents="none" style={[st.ring, { width: w, height: h, borderRadius: Math.min(16, h / 2) }, a]} />;
}

/** The n machine: n goes in, the rule works, the term comes out. */
function MachineView({ m, hi, p, width }: { m: Machine; hi: boolean; p: Props; width: number }) {
  const side = Math.min(88, Math.max(64, width * 0.22));
  const part = (c: Cell | undefined, label: string) => {
    if (c === undefined || c === "") return null;
    const id = blankOf(c);
    return (
      <View style={[st.pill, { width: side }]}>
        <Txt w="bold" size={13} color={C.ink3}>
          {label}
        </Txt>
        {id ? (
          <Box id={id} p={p} w={side - 14} font={18} small />
        ) : (
          <Animated.View key={c} entering={ZoomIn.duration(200)}>
            <Txt w="heavy" size={19} color={C.ink} numberOfLines={1} adjustsFontSizeToFit>
              {shown(c)}
            </Txt>
          </Animated.View>
        )}
      </View>
    );
  };
  const rid = blankOf(m.r);
  return (
    <Animated.View entering={FadeInDown.duration(260)} style={st.mrow}>
      {part(m.i, m.il ?? "n")}
      {m.i !== undefined && m.i !== "" && <Txt w="heavy" size={20} color={C.brandMid}>→</Txt>}
      <View style={[st.machine, hi && st.machineHi]}>
        <Txt w="bold" size={12} color="rgba(255,255,255,0.75)">
          {m.ol ?? "Tₙ"} =
        </Txt>
        {rid ? (
          <Box id={rid} p={p} w={96} font={19} small />
        ) : (
          <Animated.View key={m.r} entering={ZoomIn.duration(220)}>
            <Txt w="heavy" size={22} color="#ffffff" numberOfLines={1} adjustsFontSizeToFit>
              {shown(m.r)}
            </Txt>
          </Animated.View>
        )}
      </View>
      {m.o !== undefined && m.o !== "" && <Txt w="heavy" size={20} color={C.brandMid}>→</Txt>}
      {part(m.o, m.ol ?? "Tₙ")}
    </Animated.View>
  );
}

// ---- Figures: one canvas, every stage drawn at one scale (so the growth is what he sees) ----

function Figures({ fig, grid, width }: { fig: Fig; grid: Grid; width: number }) {
  const H = 78;
  const paths = useMemo(() => {
    const stages = fig.n.map((n) => figureOf(fig, n));
    const sticky = fig.k === "stri" || fig.k === "ssq";
    // Extents in units: dots sit on whole numbers (0 … w − 1), sticks run 0 … w.
    const ext = (x: { w: number; h: number }) => (sticky ? { x: x.w, y: x.h } : { x: x.w - 1, y: x.h - 1 });
    const big = stages.reduce((m, x) => (x.w ? { x: Math.max(m.x, ext(x).x), y: Math.max(m.y, ext(x).y) } : m), { x: 0, y: 0 });
    const pad = sticky ? 0.3 : 1;
    const unit = Math.min((grid.colW - 8) / (big.x + pad), (H - 10) / (big.y + pad), 13);
    const violet = Skia.PathBuilder.Make();
    const gold = Skia.PathBuilder.Make();
    const sticks = Skia.PathBuilder.Make();
    stages.forEach((x, i) => {
      if (!x.w) return;
      const e = ext(x);
      const cx = grid.labelW + i * grid.colW + grid.colW / 2;
      // Every stage stands on the same floor, so the growth is what he sees.
      const ox = cx - (e.x * unit) / 2;
      const oy = H - 5 - e.y * unit - (sticky ? 0 : unit * 0.45);
      const r = Math.max(1.6, unit * 0.34);
      for (const d of x.dots) (d.gold ? gold : violet).addCircle(ox + d.x * unit, oy + d.y * unit, r);
      for (const [x1, y1, x2, y2] of x.sticks) sticks.moveTo(ox + x1 * unit, oy + y1 * unit).lineTo(ox + x2 * unit, oy + y2 * unit);
    });
    return { violet: violet.detach() as SkPath, gold: gold.detach() as SkPath, sticks: sticks.detach() as SkPath, unit };
  }, [fig, grid.colW, grid.labelW]);
  return (
    <Animated.View entering={FadeIn.duration(260)} key={JSON.stringify(fig)} pointerEvents="none">
      <Canvas style={{ width, height: H }}>
        <Path path={paths.violet} color={C.brand} />
        <Path path={paths.gold} color={C.gold3d} />
        <Path path={paths.sticks} color={C.gold3d} style="stroke" strokeWidth={Math.max(2.5, paths.unit * 0.16)} strokeCap="round" />
      </Canvas>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  cap: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: C.brandSoft },
  row: { flexDirection: "row", alignItems: "center" },
  label: { alignItems: "flex-end", paddingRight: 8 },
  center: { textAlign: "center" },
  comma: { position: "absolute", bottom: 2 },
  tile: { alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#ffffff", borderWidth: 2, borderColor: C.line2, borderBottomWidth: 5, paddingHorizontal: 2 },
  tileSel: { borderColor: C.brand, backgroundColor: C.brandSoft },
  tileOk: { borderColor: C.right, backgroundColor: C.rightSoft },
  tileNo: { borderColor: C.wrong, backgroundColor: C.wrongSoft },
  box: { alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 2.5, paddingHorizontal: 6 },
  boxEmpty: { borderColor: C.brandMid, borderStyle: "dashed", backgroundColor: "#ffffff" },
  boxSel: { borderColor: C.brand, backgroundColor: C.brandSoft },
  boxFull: { borderColor: C.brandMid, backgroundColor: "#ffffff" },
  boxOk: { borderColor: C.right, backgroundColor: C.rightSoft },
  boxNo: { borderColor: C.wrong, backgroundColor: C.wrongSoft },
  ring: { position: "absolute", borderWidth: 3, borderColor: C.gold },
  arc: { height: 14, borderWidth: 2.5, borderTopWidth: 0, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, marginBottom: 1 },
  mrow: { flexDirection: "row", alignItems: "center", gap: 6 },
  machine: { minWidth: 118, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, backgroundColor: C.brand, borderBottomWidth: 5, borderColor: C.brand3, alignItems: "center", gap: 2 },
  machineHi: { borderWidth: 3, borderBottomWidth: 6, borderColor: C.gold },
  pill: { alignItems: "center", gap: 4, paddingVertical: 8, borderRadius: 16, backgroundColor: "#ffffff", borderWidth: 2, borderColor: C.line },
  work: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14 },
  workHi: { backgroundColor: C.goldSoft },
});
