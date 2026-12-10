// A stop tapped on the road (5 Dec 2026; Brilliant shows a small sheet for the tapped lesson): the Level, what it is now
// (its XP, with the teacher, checked at home, locked and why), the lesson and video before it, what waits on him (photos
// to send, a teacher's answer), and the one button that fits: START, my answers, or the Stage to finish first. The
// family app's own words (map.tsx STATE_WORDS and its toasts).

import { StyleSheet, View } from "react-native";
import type { FamilyMe, World } from "../lib/today";
import { Sheet } from "../chat/parts";
import { Icon } from "../ui/Icon";
import { Press, Txt } from "../ui/kit";
import { LessonIcon } from "../ui/LessonIcon";
import { C } from "../ui/theme";
import { shutBy } from "../home/map";
import { STATE_WORDS } from "../home/home";
import type { Placed } from "./layout";
import { liveLevel } from "./look";

export type SheetAct =
  | { k: "start"; label: string }
  | { k: "book"; n: number }
  | { k: "lesson"; p: Extract<Placed, { k: "lesson" }> }
  | { k: "video"; n: number }
  | { k: "stage"; unitId: string }
  | { k: "pay" };

type Props = {
  me: FamilyMe;
  w: World;
  p: Extract<Placed, { k: "level" }>;
  before: Placed[];
  onAct: (a: SheetAct) => void;
  onClose: () => void;
};

export function LevelSheet({ me, w, p, before, onAct, onClose }: Props) {
  const l = p.l;
  const name = `Level ${l.nm ?? l.d ?? l.n}`;
  const live = liveLevel(w, l);
  const shut = !w.open ? shutBy(me, w) : undefined;
  const state = live
    ? `${l.max} XP: இப்போது உன் Level!`
    : l.got !== undefined
      ? `${l.got} / ${l.max} XP · ${STATE_WORDS[l.s]}`
      : !w.open
        ? shut
          ? `Stage ${shut.no} இல் 75% வேண்டும், அல்லது தவறியவற்றுக்கு விளக்கம்.`
          : "இந்த Stage பூட்டப்பட்டுள்ளது."
        : l.s === "play"
          ? "இந்த Stage ஐ இன்னும் phone இல் சரிபார்க்க முடியாது. தாளை வகுப்பில் கொடு."
          : STATE_WORDS[l.s];
  const act: { label: string; a: SheetAct; tone: "gold" | "white" } | null =
    l.pay || w.pay
      ? { label: "Pay Rs 500", a: { k: "pay" }, tone: "gold" }
      : live
        ? { label: "START", a: { k: "start", label: String(l.nm ?? l.d ?? l.n) }, tone: "gold" }
        : l.hm
          ? { label: "என் விடைகள்", a: { k: "book", n: l.n }, tone: "white" }
          : shut
            ? { label: `Stage ${shut.no} →`, a: { k: "stage", unitId: shut.unitId }, tone: "white" }
            : null;
  return (
    <Sheet title={name} sub={`Stage ${w.no} · ${w.ta}`} onClose={onClose}>
      <View testID="level-sheet">
        <View style={[s.state, live && { backgroundColor: C.goldSoft }]}>
          <Icon name={live ? "star" : l.got !== undefined ? "check" : !w.open || l.s === "later" ? "lock" : "clock"} size={20} color={live ? C.gold3d : C.ink2} />
          <Txt w="bold" size={14.5} color={live ? C.goldInk : C.ink2} style={{ flex: 1, lineHeight: 20 }}>
            {state}
          </Txt>
        </View>
        {before.map((b) =>
          b.k === "lesson" ? (
            <Press
              key={b.key}
              label={`Lesson${b.l.done ? " ✓" : ""}: ${b.l.t}`}
              icon={<LessonIcon size={22} />}
              tone="white"
              onPress={() => onAct({ k: "lesson", p: b })}
              style={{ marginTop: 10 }}
              testID={`sheet-lesson-${b.l.id}`}
            />
          ) : b.k === "video" ? (
            <Press key={b.key} label={`▶ ${b.v.map((v) => v.t).join(", ")}`} tone="white" onPress={() => onAct({ k: "video", n: b.n })} style={{ marginTop: 10 }} testID={`sheet-video-${b.n}`} />
          ) : null,
        )}
        {(l.ph ?? 0) > 0 && (
          <Press label={`📷 ${l.ph} படங்கள் அனுப்ப வேண்டும்`} tone="white" onPress={() => onAct({ k: "book", n: l.n })} style={{ marginTop: 10 }} />
        )}
        {!!l.nw && <Press label="💬 ஆசிரியரின் பதில்" tone="white" onPress={() => onAct({ k: "book", n: l.n })} style={{ marginTop: 10 }} />}
        {act && <Press label={act.label} tone={act.tone} big={act.a.k === "start"} onPress={() => onAct(act.a)} style={{ marginTop: 14 }} testID="sheet-act" />}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  state: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 16, backgroundColor: C.bg },
});
