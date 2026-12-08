// Ask help on a wrong question, native (8 Dec 2026). The skeleton's Help ends with "🙋 தவறிய கேள்விக்கு உதவி கேள்" and a
// unit with "🙋 இந்த அலகில் உதவி கேள்"; his report on Preview: "you missed ... ask help button ... if I go inside the help,
// I can't ask help". The family app's Ask help (help.tsx AskSheet, opened from a Level's book) without leaving Us:
// 1. the question: his marked Levels with marks lost (the unit's, or every unit's; the last first), a Level opens its
//    lost questions (family:book): 🙋 on each one nobody explained yet, or how its thread stands (a tap opens it);
// 2. the sheet: his photo first (his rule: the teacher explains from his working), who sees it (everyone with his name,
//    without it, the teachers, one teacher), the teacher (or the thread the question already has: he joins it), send
//    (help:ask) → its thread opens here. The server decides everything (his question, the day's limit, the thread).

import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import type { HelpStart } from "../../../convex/help";
import type { LevelBook } from "../../../convex/lib/homeWork";
import { NetError, problemWords } from "../lib/net";
import { sound } from "../lib/sound";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";
import { toast } from "../ui/Toast";
import type { UsApi } from "./api";
import { ASK_ST, ASK_TOLD, ASK_WHO, askChose, askLevels, askWhoOf, lostQs, type AskLevel, type AskWho } from "./home";
import { Face, Sheet, tick } from "./parts";
import { NoCamera, pickPhoto, sendPicked, type Picked } from "./photos";
import { usePics } from "./pics";
import { ChooseSheet } from "./WriteBar";

type Worlds = Parameters<typeof askLevels>[0];

/** The button at the bottom of Help (every unit) or of a unit (its own Levels). */
export function AskButton({ label, testID, onPress }: { label: string; testID: string; onPress: () => void }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={() => (tick(), onPress())} style={({ pressed }) => [s.askBtn, pressed && { opacity: 0.7 }]}>
      <Txt w="heavy" size={15}>
        {label}
      </Txt>
    </Pressable>
  );
}

type Props = { api: UsApi; worlds: Worlds; unitId?: string | null; onThread: (id: string) => void; onClose: () => void };

export function AskHelp({ api, worlds, unitId, onThread, onClose }: Props) {
  const levels = askLevels(worlds, unitId);
  const [open, setOpen] = useState<string | null>(levels.length === 1 ? `${levels[0].unitId}.${levels[0].n}` : null);
  const [books, setBooks] = useState<Record<string, LevelBook | string>>({});
  const [ask, setAsk] = useState<{ l: AskLevel; q: number } | null>(null);
  const load = (l: AskLevel) => {
    const k = `${l.unitId}.${l.n}`;
    if (books[k] && typeof books[k] !== "string") return;
    api.book(l.unitId, l.n).then(
      (b) => setBooks((x) => ({ ...x, [k]: b })),
      (e) => setBooks((x) => ({ ...x, [k]: problemWords(e) })),
    );
  };
  useEffect(() => {
    if (open) {
      const l = levels.find((x) => `${x.unitId}.${x.n}` === open);
      if (l) load(l);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ask)
    return (
      <AskSheet
        api={api}
        l={ask.l}
        q={ask.q}
        onClose={() => setAsk(null)}
        onDone={(id) => {
          setAsk(null);
          onClose();
          onThread(id);
        }}
      />
    );
  return (
    <Sheet title="🙋 உதவி கேள்" sub={unitId && levels[0] ? `Stage ${levels[0].no} · ${levels[0].ta}: எந்தக் கேள்வி?` : "எந்த Level, எந்தக் கேள்வி?"} onClose={onClose}>
      <View testID="ask-help">
        {levels.length === 0 ? (
          <Txt size={14} color={C.ink2} style={{ textAlign: "center", paddingVertical: 22, lineHeight: 20 }}>
            {unitId ? "இந்த அலகில் நீ புள்ளிகள் இழந்த Level இல்லை. 👏" : "நீ புள்ளிகள் இழந்த Level இல்லை. 👏"}
            {"\n"}ஒரு Level ஐ Check செய்த பின் தவறிய கேள்விகள் இங்கே வரும்.
          </Txt>
        ) : (
          levels.map((l) => {
            const k = `${l.unitId}.${l.n}`;
            const on = open === k;
            const b = books[k];
            return (
              <View key={k} style={s.level}>
                <Pressable testID={`ask-level-${l.no}-${l.n}`} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => (tick(), setOpen(on ? null : k))} style={s.levelRow}>
                  <View style={s.no}>
                    <Txt w="heavy" size={12.5}>
                      L{l.name}
                    </Txt>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt w="heavy" size={14.5} numberOfLines={1}>
                      Level {l.name}
                      {unitId ? "" : ` · Stage ${l.no}`}
                    </Txt>
                    <Txt size={12} color={C.ink2} numberOfLines={1}>
                      {unitId ? `${l.got}/${l.max} XP` : `${l.ta} · ${l.got}/${l.max} XP`}
                    </Txt>
                  </View>
                  <View style={{ transform: [{ rotate: on ? "90deg" : "0deg" }] }}>
                    <Icon name="next" size={16} color={C.ink3} />
                  </View>
                </Pressable>
                {on && (
                  <View style={s.qs}>
                    {!b ? (
                      <View style={{ alignItems: "center", paddingVertical: 10 }}>
                        <Owl size={40} still />
                      </View>
                    ) : typeof b === "string" ? (
                      <Txt size={13} color={C.ink2} style={{ paddingVertical: 8 }}>
                        {b}
                      </Txt>
                    ) : lostQs(b.qs).length === 0 ? (
                      <Txt size={13} color={C.ink2} style={{ paddingVertical: 8 }}>
                        எல்லாக் கேள்விகளும் சரி அல்லது ஆசிரியர் பார்க்கிறார்.
                      </Txt>
                    ) : (
                      lostQs(b.qs).map((q) => {
                        const hp = q.hp;
                        return (
                          <View key={q.q} style={s.qRow}>
                            <View style={s.el} />
                            <Txt w="heavy" size={14} style={{ width: 40 }}>
                              Q{q.q}
                            </Txt>
                            <Txt size={12.5} color={C.ink2} style={{ flex: 1 }} numberOfLines={1}>
                              {q.got}/{q.max}
                              {q.back ? " · ↻ மீண்டும் வரும்" : ""}
                            </Txt>
                            {hp === "can" ? (
                              <Pressable testID={`ask-q-${q.q}`} accessibilityRole="button" accessibilityLabel={`Ask help for question ${q.q}`} onPress={() => (tick(), setAsk({ l, q: q.q }))} style={s.act}>
                                <Txt w="heavy" size={12.5}>
                                  🙋 உதவி கேள்
                                </Txt>
                              </Pressable>
                            ) : hp ? (
                              <Pressable testID={`ask-open-${q.q}`} accessibilityRole="button" onPress={() => (tick(), onClose(), onThread(hp.id))} style={[s.act, s.actSoft]}>
                                <Txt w="bold" size={12} color={C.ink2}>
                                  {ASK_ST[hp.st]} ›
                                </Txt>
                              </Pressable>
                            ) : null}
                          </View>
                        );
                      })
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}
      </View>
    </Sheet>
  );
}

/** His photo first, who sees it, the teacher; then help:ask. Also a unit's நானும் (he got the same question wrong). */
export function AskSheet({ api, l, q, onClose, onDone }: { api: UsApi; l: AskLevel; q: number; onClose: () => void; onDone: (id: string) => void }) {
  const [d, setD] = useState<HelpStart | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tid, setTid] = useState<string | null>(null);
  const [who, setWho] = useState<AskWho>("all");
  const [pics, setPics] = useState<Picked[]>([]);
  const [choose, setChoose] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.start(l.unitId, q).then(
      (x) => {
        if (x.mine?.st === "open") setWho(askWhoOf(x.mine));
        setD(x);
      },
      (e) => setErr(problemWords(e)),
    );
  }, [api, l.unitId, q]);
  usePics((d?.teachers ?? []).map((t) => t.pic));
  // His question waits already (a teacher asked for his photo); his own thread with one teacher.
  const open = d?.mine?.st === "open";
  const own = open && !!d?.mine?.one;
  // Hers already, or the question's own thread (unless one teacher only): no teacher to pick.
  const fixed = open || (!!d?.thread && who !== "one");
  const add = async (camera: boolean) => {
    setChoose(false);
    try {
      const x = await pickPhoto(camera);
      if (x) setPics((p) => [...p, x].slice(0, 2));
    } catch (e) {
      toast(e instanceof NoCamera ? "Camera அனுமதி இல்லை: Settings → Apps → ARISTORA → Permissions." : problemWords(e));
    }
  };
  const can = !busy && pics.length > 0 && (fixed || !!tid);
  const send = async () => {
    if (!can) return;
    setBusy(true);
    try {
      const ph = await sendPicked(api, pics);
      const r = await api.ask({ unitId: l.unitId, q, ...(tid && !fixed ? { tid } : {}), ph, ...askChose(who, own) });
      sound("send");
      onDone(r.id);
    } catch (e) {
      toast(e instanceof NetError && e.offline ? "இணையம் இல்லை. பிறகு அனுப்பு." : problemWords(e));
      setBusy(false);
    }
  };
  const step = (n: number, t: string) => (
    <View style={s.step}>
      <View style={s.stepN}>
        <Txt w="heavy" size={12} color="#ffffff">
          {n}
        </Txt>
      </View>
      <Txt w="heavy" size={14.5}>
        {t}
      </Txt>
    </View>
  );
  return (
    <Sheet title={`🙋 Q${q} · உதவி கேள்`} sub={`Stage ${l.no} · Level ${l.name}`} onClose={onClose}>
      <View testID="ask-sheet">
        {err ? (
          <Txt size={14} color={C.ink2} style={{ paddingVertical: 16 }}>
            {err}
          </Txt>
        ) : !d ? (
          <View style={{ alignItems: "center", paddingVertical: 20 }}>
            <Owl size={56} />
          </View>
        ) : d.left === 0 && !open && !d.thread ? (
          <Txt size={14} color={C.ink2} style={{ paddingVertical: 16, lineHeight: 20 }}>
            இன்றைக்குப் போதுமான கேள்விகள் அனுப்பினாய். மற்றவை நாளை, அல்லது வகுப்பில்.
          </Txt>
        ) : (
          <>
            {step(1, "உன் வழிமுறையைப் படம் எடு")}
            <View style={s.pics}>
              {pics.map((x, i) => (
                <View key={x.big}>
                  <Image source={{ uri: x.small }} style={s.thumb} />
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove the photo" onPress={() => setPics((p) => p.filter((_, j) => j !== i))} style={s.thumbX}>
                    <Icon name="close" size={11} color="#ffffff" width={3} />
                  </Pressable>
                </View>
              ))}
              {pics.length < 2 && (
                <Pressable testID="ask-photo" accessibilityRole="button" accessibilityLabel="Take a photo" onPress={() => (tick(), setChoose(true))} style={s.cam}>
                  <Icon name="camera" size={22} color={C.ink2} />
                  <Txt w="bold" size={11.5} color={C.ink2}>
                    {pics.length ? "இன்னொன்று" : "படம் எடு"}
                  </Txt>
                </Pressable>
              )}
            </View>
            {!own && (
              <>
                {step(2, "யார் பார்க்கலாம்?")}
                {ASK_WHO.filter(([k]) => k !== "one" || !open).map(([k, b, sm]) => (
                  <Pressable key={k} testID={`ask-who-${k}`} accessibilityRole="radio" accessibilityState={{ checked: who === k }} onPress={() => (tick(), setWho(k))} style={[s.who, who === k && s.whoOn]}>
                    <View style={[s.radio, who === k && s.radioOn]} />
                    <View style={{ flex: 1 }}>
                      <Txt w="heavy" size={14}>
                        {b}
                      </Txt>
                      <Txt size={12} color={C.ink2}>
                        {sm}
                      </Txt>
                    </View>
                  </Pressable>
                ))}
              </>
            )}
            <Txt size={12.5} color={C.ink2} style={s.told}>
              {ASK_TOLD[who]}
            </Txt>
            {step(own ? 2 : 3, who === "one" && !open ? "எந்த ஆசிரியர் மட்டும்?" : fixed ? "விளக்குபவர்" : "யார் விளக்க வேண்டும்?")}
            {fixed ? (
              <Txt size={13.5} style={s.fixed}>
                {d.thread && !own ? `${d.thread.tname} ஆசிரியர்${d.thread.n > 0 ? ` · இந்தக் கேள்வியை ஏற்கனவே ${d.thread.n} பேருக்கு விளக்கியுள்ளார்: அதையும் பார்ப்பாய்.` : ""}` : "உன் ஆசிரியர் காத்திருக்கிறார்."}
              </Txt>
            ) : (
              <View style={s.tchs}>
                {d.teachers.map((t) => (
                  <Pressable key={t.id} testID={`ask-tch-${t.id}`} accessibilityRole="radio" accessibilityState={{ checked: tid === t.id }} onPress={() => (tick(), setTid(t.id))} style={[s.tch, tid === t.id && s.tchOn]}>
                    <Face name={t.n} pic={t.pic} size={34} tch />
                    <Txt w="bold" size={13} numberOfLines={1}>
                      {t.n}
                    </Txt>
                  </Pressable>
                ))}
              </View>
            )}
            <Pressable testID="ask-send" accessibilityRole="button" disabled={!can} onPress={() => void send()} style={[s.send, !can && { opacity: 0.4 }]}>
              <Txt w="heavy" size={16} color="#ffffff">
                {busy ? "…" : "அனுப்பு"}
              </Txt>
            </Pressable>
            {d.left !== null && !fixed && (
              <Txt size={12} color={C.ink3} style={{ textAlign: "center", marginTop: 6 }}>
                இன்று இன்னும் {d.left}
              </Txt>
            )}
          </>
        )}
      </View>
      {choose && <ChooseSheet onPick={(c) => void add(c)} onClose={() => setChoose(false)} />}
    </Sheet>
  );
}

const s = StyleSheet.create({
  askBtn: { height: 48, borderRadius: 16, borderWidth: 2, borderColor: C.ink, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff" },
  level: { borderBottomWidth: 1, borderBottomColor: C.line },
  levelRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56 },
  no: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  qs: { paddingLeft: 22, paddingBottom: 8 },
  qRow: { flexDirection: "row", alignItems: "center", gap: 8, height: 44 },
  el: { width: 12, height: 26, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: C.line2, borderBottomLeftRadius: 9, marginTop: -22 },
  act: { height: 30, paddingHorizontal: 11, borderRadius: 11, borderWidth: 2, borderColor: C.ink, justifyContent: "center", backgroundColor: "#ffffff" },
  actSoft: { borderWidth: 1.5, borderColor: C.line2 },
  step: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, marginBottom: 8 },
  stepN: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  pics: { flexDirection: "row", gap: 10 },
  thumb: { width: 72, height: 72, borderRadius: 14, backgroundColor: C.lav },
  thumbX: { position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  cam: { width: 72, height: 72, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.ink3, alignItems: "center", justifyContent: "center", gap: 2 },
  who: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, marginBottom: 6 },
  whoOn: { borderColor: C.ink, backgroundColor: C.bg },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.ink3 },
  radioOn: { borderWidth: 6, borderColor: C.ink },
  told: { marginTop: 4, lineHeight: 18 },
  fixed: { paddingVertical: 6, lineHeight: 19 },
  tchs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tch: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, maxWidth: "48%" },
  tchOn: { borderColor: C.ink, backgroundColor: C.bg },
  send: { marginTop: 14, height: 50, borderRadius: 16, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
});
