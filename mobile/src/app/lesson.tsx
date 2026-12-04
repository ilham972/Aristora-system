// The owner's Preview of a lesson (4 Dec 2026): the T page's Preview opens aristora://lesson?p=<key> on his phone,
// which lands here, in the app, exactly as a student sees the lesson (hidden or not voiced yet all the same: a line
// with no voice plays silent). Its key works for an hour and records nothing. Back or Close: where he was.

import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import type { LessonPlay } from "../../../convex/familyLessons";
import { LessonScreen } from "../lesson/Lesson";
import { lessonLook } from "../lesson/data";
import { problemWords } from "../lib/net";
import { Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C } from "../ui/theme";

export default function LessonPreview() {
  const { p } = useLocalSearchParams<{ p?: string }>();
  const router = useRouter();
  const [play, setPlay] = useState<LessonPlay | null>(null);
  const [err, setErr] = useState("");
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  useEffect(() => {
    setErr("");
    if (!p) return setErr("This link has no lesson in it.");
    lessonLook(String(p))
      .then((x) => (x ? setPlay(x) : setErr("This Preview link has ended (it works for an hour). Tap Preview on the T page again.")))
      .catch((e: unknown) => setErr(problemWords(e)));
  }, [p]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (play) return <LessonScreen play={play} onClose={close} />;
  return (
    <View style={s.page} testID="lesson-preview-wait">
      <Owl size={120} />
      <Txt w="semi" size={15} color={err ? C.wrongInk : C.ink2} style={s.center}>
        {err || "Opening the Preview…"}
      </Txt>
      {!!err && <Press tone="white" label="Close" onPress={close} />}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24, backgroundColor: C.bg },
  center: { textAlign: "center" },
});
