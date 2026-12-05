// A Level, native (5 Dec 2026, his ask: "please build the native page for each level ... it's going to be very fast";
// part 1 of everything after the Level button: docs/android.md "A Level, native"). Top to bottom: ✕, the 3D bar
// (Bar3D: no steps, no count) and the XP he has made here; the owl and the question as printed with his answers in its
// blanks (Paper), or his boxes under it when the book has no blank for each; the native pad; after Check the owl's
// verdict (blue right, gold half, rose wrong; a bell that climbs with every right one in a row), then the next question.
// At the end the server checks the whole Level and Main plays the native reward. Check after every question, as the
// family app's Level (convex/family.ts checkOne, check); the phone never has an answer. What he types is kept per child
// and Level (he comes back to the question he left); a Level the app can't play yet opens the family app's page instead.

import { useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, SlideInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FamilyQuestions } from "../../../convex/family";
import type { Box } from "../../../convex/lib/phone";
import type { Account } from "../lib/accounts";
import { tokenOf } from "../lib/accounts";
import { feel } from "../lib/feel";
import { mutation, NetError, problemWords, query } from "../lib/net";
import { sound } from "../lib/sound";
import { keep } from "../lib/store";
import type { World } from "../lib/today";
import type { Checked } from "../reward/plan";
import { Icon } from "../ui/Icon";
import { Gem, Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { toast } from "../ui/Toast";
import { C } from "../ui/theme";
import { Bar3D } from "./Bar3D";
import { bankOf, barOf, boxesOf, fits, HOT_RUN, marksOf, mathRuns, nativeReady, nextOpen, pretty, typeKey, verdictOf, verdictWords, type FamilyLevel, type FamilyLock, type Verdict } from "./logic";
import { Pad } from "./Pad";
import { Paper } from "./Paper";

type Props = {
  kid: Account;
  w: World;
  n: number;
  /** The Level's name ("4", "3·2"). */
  label: string;
  /** The whole Level checked: the server's answer, for the reward. */
  onChecked: (c: { unitId: string; n: number; value: Checked }) => void;
  /** This Level isn't one the app plays yet (or the server says so now): the family app's page opens it. */
  onWeb: () => void;
  onClose: () => void;
};

type Away = { n: number; s: number; q: number[] };

export function LevelScreen({ kid, w, n, label, onChecked, onWeb, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const base = `lv.${w.unitId}.${n}`;
  const [form, setForm] = useState<FamilyLevel | null>(null);
  const [printed, setPrinted] = useState<Map<number, string> | null>(null);
  const [css, setCss] = useState<string>(() => keep<string>(kid.id, `css.${w.unitId}`) ?? "");
  const [locks, setLocks] = useState<Record<number, FamilyLock>>({});
  const [typed, setTyped] = useState<Record<number, string[]>>(() => keep<Record<number, string[]>>(kid.id, `${base}.typed`) ?? {});
  const [qi, setQi] = useState(0);
  const [bi, setBi] = useState(0);
  const [verdict, setVerdict] = useState<{ q: number; v: Verdict; run: number } | null>(null);
  const [run, setRun] = useState(0);
  const [busy, setBusy] = useState<"check" | "end" | null>(null);
  const token = useRef<string | null>(null);
  const sure = useRef<number | null>(null);
  const away = useRef<Away>({ n: 0, s: 0, q: [] });
  const leftAt = useRef<number | null>(null);
  const alive = useRef(true);

  // Load the Level and its printed questions; a Level the app can't play yet goes to the page.
  useEffect(() => {
    alive.current = true;
    void (async () => {
      const t = await tokenOf(kid.id);
      token.current = t;
      if (!t) return onClose();
      try {
        const f = await query<FamilyLevel>("family:level", { token: t, unitId: w.unitId, n });
        if (!alive.current) return;
        if (!nativeReady(f)) return onWeb();
        const had: Record<number, FamilyLock> = {};
        for (const l of f.locks ?? []) had[l.q] = l;
        setLocks(had);
        const open = nextOpen(f, had);
        setQi(open < 0 ? f.qs.length - 1 : open);
        setForm(f);
        if (w.q) {
          query<FamilyQuestions>("family:questions", { token: t, unitId: w.unitId, n, css: !css }).then(
            (x) => {
              if (!alive.current) return;
              if (x.css) {
                setCss(x.css);
                keep(kid.id, `css.${w.unitId}`, x.css);
              }
              setPrinted(new Map(x.qs.map((p) => [p.q, p.html])));
            },
            () => alive.current && setPrinted(new Map()),
          );
        } else setPrinted(new Map());
        // Everything checked one by one already (the last Check didn't reach the server): check the Level now.
        if (open < 0) void finish(f, had);
      } catch (e) {
        if (!alive.current) return;
        // Offline or refused: the page knows how to say why (and keeps working offline).
        if (!(e instanceof NetError && e.offline)) return onWeb();
        toast(problemWords(e));
        onClose();
      }
    })();
    return () => {
      alive.current = false;
    };
  }, [kid.id, w.unitId, n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the app while a Level is open is counted for the class (the family app's away.ts).
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st !== "active" && leftAt.current === null) leftAt.current = Date.now();
      if (st === "active" && leftAt.current !== null) {
        const a = away.current;
        a.n += 1;
        a.s += Math.round((Date.now() - leftAt.current) / 1000);
        const q = form?.qs[qi]?.q;
        if (q !== undefined && !a.q.includes(q)) a.q.push(q);
        leftAt.current = null;
      }
    });
    return () => sub.remove();
  }, [form, qi]);

  const q = form?.qs[qi] ?? null;
  const boxes = useMemo(() => (q ? boxesOf(q) : []), [q]);
  const lock = q ? locks[q.q] : undefined;
  const vals = q ? (lock ? lock.a : (typed[q.q] ?? [])) : [];
  const html = q ? printed?.get(q.q) : undefined;
  const inside = !!q && !!css && fits(q, html);
  const marks = lock ? marksOf(lock) : null;

  const setVal = (i: number, v: string) => {
    if (!q) return;
    const mine = Array.from({ length: boxes.length }, (_, k) => (k === i ? v : (typed[q.q]?.[k] ?? "")));
    const next = { ...typed, [q.q]: mine };
    setTyped(next);
    keep(kid.id, `${base}.typed`, next);
  };

  const check = async () => {
    if (!form || !q || busy || !token.current) return;
    const a = Array.from({ length: boxes.length }, (_, k) => (typed[q.q]?.[k] ?? "").trim());
    const gaps = a.filter((x) => !x).length;
    if (gaps > 0 && sure.current !== q.q) {
      sure.current = q.q;
      sound("wrong");
      return toast(`${gaps} காலியாக உள்ளன (அவை ✗). சரி என்றால் மீண்டும் CHECK அழுத்து.`);
    }
    sure.current = null;
    setBusy("check");
    try {
      const l = await mutation<FamilyLock>("family:checkOne", { token: token.current, unitId: form.unitId, n: form.n, q: q.q, a, b: boxes.length });
      if (!alive.current) return;
      setLocks((x) => ({ ...x, [q.q]: l }));
      const v = verdictOf(l);
      const r = v === "ok" ? run + 1 : 0;
      setRun(r);
      if (v === "ok") {
        sound("right", Math.max(0, r - 1));
        feel.right(r);
      } else {
        sound("wrong");
        feel.wrong();
      }
      setVerdict({ q: q.q, v, run: r });
    } catch (e) {
      // The owner turned Check-after-every-question off meanwhile: the page checks this Level at its end.
      if (e instanceof NetError && /at its end/.test(e.message)) return onWeb();
      toast(problemWords(e));
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const finish = async (f: FamilyLevel, ls: Record<number, FamilyLock>) => {
    if (!token.current) return;
    setBusy("end");
    try {
      const res = await mutation<Checked>("family:check", {
        token: token.current,
        unitId: f.unitId,
        n: f.n,
        typed: f.qs.map((x) => ({ q: x.q, a: (ls[x.q]?.a ?? typed[x.q] ?? []).map((s) => (s ?? "").trim()), b: boxesOf(x).length })),
        ...(away.current.n ? { away: away.current } : {}),
      });
      keep(kid.id, `${base}.typed`, null);
      if (alive.current) onChecked({ unitId: f.unitId, n: f.n, value: res });
    } catch (e) {
      toast(problemWords(e));
      if (alive.current) setBusy(null);
    }
  };

  const goOn = () => {
    if (!form) return;
    setVerdict(null);
    setBi(0);
    const nx = nextOpen(form, locks, qi + 1);
    if (nx < 0) return void finish(form, locks);
    setQi(nx);
  };

  const onKey = (k: string) => {
    if (!q || lock) return;
    if (k === "→") {
      if (bi < boxes.length - 1) return setBi(bi + 1);
      return void check();
    }
    setVal(bi, typeKey(vals[bi] ?? "", k));
  };

  const bar = form ? barOf(form, locks) : 0;
  const xp = form ? bankOf(form, locks) : 0;
  const hot = run >= HOT_RUN;
  const box: Box | null = !lock ? (boxes[bi] ?? null) : null;
  const last = bi >= boxes.length - 1;
  const v = verdict && q && verdict.q === q.q && lock ? verdict : null;
  const words = v && q && lock ? verdictWords(v.v, lock, q, v.run) : null;
  const vxp = v && q && lock ? (q.re ? ((lock.got ?? 0) >= lock.max ? (q.rb ?? 0) : 0) : (lock.got ?? lock.phoneGot)) : 0;

  return (
    <View style={[StyleSheet.absoluteFill, s.page]} testID="level-screen">
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" testID="level-x" style={s.x}>
          <Icon name="close" size={24} color={C.ink2} width={2.6} />
        </Pressable>
        <Bar3D value={bar} run={run} hot={hot} />
        <View style={s.xp} testID="level-xp">
          <Gem size={18} />
          <Txt w="heavy" size={15} color={C.gemInk}>
            {xp}
          </Txt>
        </View>
      </View>

      {!form || !q ? (
        <View style={s.wait}>
          <Owl size={110} mood="think" />
        </View>
      ) : (
        <>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
            <Animated.View key={q.q} entering={SlideInRight.duration(260)} style={s.head}>
              <Owl size={58} mood={v ? (v.v === "ok" ? "cheer" : "oops") : "idle"} still={!v} />
              <View style={{ flex: 1 }}>
                <Txt w="heavy" size={13} color={C.ink3} style={{ letterSpacing: 1 }}>
                  {`STAGE ${w.no} · LEVEL ${label}`}
                  {q.re ? "  ·  ↻" : ""}
                </Txt>
                <Txt w="heavy" size={18} color={C.ink}>
                  {q.re ? "பழைய கேள்வி: இப்போது வெல்!" : "விடையை எழுது"}
                </Txt>
              </View>
            </Animated.View>
            {html && css ? (
              <Paper id={`${form.unitId}.${q.q}`} html={html} css={css} vals={inside ? vals : []} cur={inside && !lock ? bi : null} marks={inside ? marks : null} onBox={(i) => !lock && setBi(i)} testID="level-paper" />
            ) : (
              <View style={s.noPaper}>
                <Txt w="semi" size={14.5} color={C.ink2}>{`Q${q.q}: புத்தகத்தில் பார்த்து விடையை எழுது.`}</Txt>
              </View>
            )}
            {!inside && (
              <View style={s.chips}>
                {boxes.map((b, i) => (
                  <BoxChip key={i} b={b} v={vals[i] ?? ""} on={!lock && i === bi} mark={marks?.[i]} onPress={() => !lock && setBi(i)} i={i} />
                ))}
              </View>
            )}
          </ScrollView>

          {words && v ? (
            <Animated.View entering={FadeInDown.duration(220)} style={[s.verdict, v.v === "ok" ? s.vOk : v.v === "pt" ? s.vPt : s.vNo, { paddingBottom: insets.bottom + 14 }]} testID="level-verdict">
              <View style={s.vHead}>
                <View style={[s.vMark, { backgroundColor: v.v === "ok" ? C.right : v.v === "pt" ? C.gold3d : C.wrong }]}>
                  {v.v === "ok" ? <Icon name="check" size={20} color="#ffffff" width={3} /> : <Txt w="heavy" size={18} color="#ffffff">{v.v === "pt" ? "½" : "✗"}</Txt>}
                </View>
                <Txt w="heavy" size={21} color={v.v === "ok" ? C.rightInk : v.v === "pt" ? C.goldInk : C.wrongInk} style={{ flex: 1 }}>
                  {words.title}
                </Txt>
                {vxp > 0 && (
                  <Animated.View entering={FadeIn.delay(120)} style={s.vxp}>
                    <Gem size={15} />
                    <Txt w="heavy" size={14} color={C.gemInk}>{`+${vxp} XP`}</Txt>
                  </Animated.View>
                )}
              </View>
              <Txt w="semi" size={15} color={C.ink2} style={{ lineHeight: 21 }}>
                {words.line}
              </Txt>
              <Press label="தொடர்" tone={v.v === "ok" ? "blue" : v.v === "pt" ? "gold" : "rose"} big onPress={goOn} style={{ marginTop: 12 }} testID="level-next" />
            </Animated.View>
          ) : busy === "end" ? (
            <View style={[s.ending, { paddingBottom: insets.bottom + 18 }]}>
              <Owl size={64} mood="cheer" />
              <Txt w="heavy" size={16} color={C.ink2}>
                சரிபார்க்கிறது…
              </Txt>
            </View>
          ) : (
            <View style={{ paddingBottom: insets.bottom + 10 }}>
              <Pad box={box} go={busy === "check" ? "busy" : last ? "check" : "next"} onKey={onKey} />
            </View>
          )}
        </>
      )}
    </View>
  );
}

/** A box under the question (the book has no blank for each of his): its label, what he typed, its unit. */
function BoxChip({ b, v, on, mark, onPress, i }: { b: Box; v: string; on: boolean; mark: boolean | null | undefined; onPress: () => void; i: number }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn, mark === true && s.chipOk, mark === false && s.chipNo]} testID={`level-box-${i}`} accessibilityRole="button" accessibilityLabel={`answer ${i + 1}${v ? `: ${pretty(v)}` : ""}`}>
      {!!b.j && i > 0 && <Txt w="heavy" size={17} color={C.ink2}>{b.j}</Txt>}
      {!!b.l && <Txt w="bold" size={16} color={C.ink2}>{b.l}</Txt>}
      <Txt w="heavy" size={19} color={mark === true ? C.rightInk : mark === false ? C.wrongInk : C.brand2} style={{ minWidth: 34, textAlign: "center" }}>
        {v ? mathRuns(pretty(v)).map(([t, letter], k) => (letter ? <Txt key={k} w="heavy" size={19} style={{ fontStyle: "italic", fontFamily: "serif" }}>{t}</Txt> : t)) : " "}
      </Txt>
      {!!b.u && <Txt w="bold" size={16} color={C.ink2}>{b.u}</Txt>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: C.bg, zIndex: 50 },
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingBottom: 8 },
  x: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  xp: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 34, borderRadius: 17, backgroundColor: "#ffffff", borderWidth: 1, borderColor: C.line },
  wait: { flex: 1, alignItems: "center", justifyContent: "center" },
  body: { padding: 14, paddingBottom: 24, gap: 12 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  noPaper: { padding: 16, borderRadius: 18, backgroundColor: "#ffffff" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 52, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.brandSoft, borderWidth: 2, borderStyle: "dashed", borderColor: C.brandMid },
  chipOn: { borderStyle: "solid", borderColor: C.brand, backgroundColor: "#ffffff" },
  chipOk: { borderStyle: "solid", borderColor: C.right, backgroundColor: C.rightSoft },
  chipNo: { borderStyle: "solid", borderColor: C.wrong, backgroundColor: C.wrongSoft },
  verdict: { paddingHorizontal: 18, paddingTop: 16, borderTopLeftRadius: 26, borderTopRightRadius: 26, gap: 6 },
  vOk: { backgroundColor: C.rightSoft },
  vPt: { backgroundColor: C.goldSoft },
  vNo: { backgroundColor: C.wrongSoft },
  vHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  vMark: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  vxp: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 30, borderRadius: 15, backgroundColor: "#ffffff" },
  ending: { alignItems: "center", gap: 6, paddingTop: 16 },
});
