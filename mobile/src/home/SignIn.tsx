// Sign in with his index number and code (the family app's own way in, the same words: src/family/app.tsx SignIn).
// The phone makes its own key and keeps it in the secure store; the server keeps only its SHA-256.

import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState, type RefObject } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { addAccount, randomKey } from "../lib/accounts";
import { feel } from "../lib/feel";
import { problemWords, signIn } from "../lib/net";
import { sound } from "../lib/sound";
import { markSignInShown, markSignInTap } from "../lib/speed";
import { Press, Txt } from "../ui/kit";
import { Owl } from "../ui/Owl";
import { C, FONT, W } from "../ui/theme";

const digits = (s: string, n: number) => s.replace(/\D/g, "").slice(0, n);

export function SignIn() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { why } = useLocalSearchParams<{ why?: string }>();
  const [index, setIndex] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const codeRef = useRef<TextInputInstance>(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const ready = index.length >= 4 && code.length === 4 && !busy;
  useEffect(markSignInShown, []);

  const go = async () => {
    if (!ready) return;
    setBusy(true);
    setErr(null);
    markSignInTap();
    const t = randomKey(32);
    try {
      const r = await signIn(Number(index), code, t);
      if (r.ok) {
        await addAccount(t, r.name);
        sound("unlock");
        feel.win();
        router.replace("/");
        return;
      }
      sound("wrong");
      feel.wrong();
      shake.set(withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 70 }), withTiming(-6, { duration: 60 }), withTiming(0, { duration: 60 })));
      setErr(r.why === "locked" ? `பல தடவை தவறு. ${r.minutes} நிமிடம் கழித்து மீண்டும் முயற்சி செய்.` : "Index எண் அல்லது code தவறு. மீண்டும் பார்.");
    } catch (e) {
      setErr(problemWords(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.page} behavior="height" testID="signin">
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[s.body, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <Owl size={124} />
        <Txt w="heavy" size={34} color={C.brand} style={{ letterSpacing: 1, marginTop: 6 }}>
          ARISTORA
        </Txt>
        <Txt w="semi" size={16} color={C.ink2} style={{ textAlign: "center" }}>
          வகுப்பும் கற்றலும், ஒரே இடத்தில்.
        </Txt>
        {why ? (
          <Txt w="semi" size={14} color={C.ink2} style={{ textAlign: "center", marginTop: 6 }}>
            {why}
          </Txt>
        ) : null}

        <Animated.View style={[s.form, shakeStyle]}>
          <Field
            label="Index number"
            value={index}
            onChange={(v) => setIndex(digits(v, 6))}
            max={6}
            next={() => codeRef.current?.focus()}
            testID="signin-index"
          />
          <Field label="Code" value={code} onChange={(v) => setCode(digits(v, 4))} max={4} inputRef={codeRef} done={() => void go()} testID="signin-code" />
          {err && (
            <Txt w="semi" size={14} color={C.wrongInk} style={{ textAlign: "center" }} testID="signin-error">
              {err}
            </Txt>
          )}
          <Press label={busy ? "…" : "Sign in"} big disabled={!ready} onPress={() => void go()} testID="signin-go" style={{ marginTop: 6 }} />
        </Animated.View>
        <Txt size={13} color={C.ink3} style={{ textAlign: "center", marginTop: 14 }}>
          மறந்துவிட்டாயா? வகுப்பில் கேள்: மீண்டும் அனுப்புவோம்.
        </Txt>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  next?: () => void;
  done?: () => void;
  inputRef?: RefObject<TextInputInstance | null>;
  testID: string;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <Txt w="bold" size={14} color={C.ink2}>
        {props.label}
      </Txt>
      <TextInput
        ref={props.inputRef}
        value={props.value}
        onChangeText={(v) => {
          if (v.length > props.value.length) sound("key");
          props.onChange(v);
        }}
        keyboardType="number-pad"
        maxLength={props.max}
        returnKeyType={props.next ? "next" : "done"}
        onSubmitEditing={() => (props.next ? props.next() : props.done?.())}
        submitBehavior={props.next ? "submit" : "blurAndSubmit"}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[s.input, focus && s.inputFocus]}
        allowFontScaling={false}
        accessibilityLabel={props.label}
        testID={props.testID}
      />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  body: { alignItems: "center", paddingHorizontal: 24, gap: 4 },
  form: { alignSelf: "stretch", gap: 12, marginTop: 22 },
  input: {
    height: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: C.line2,
    backgroundColor: "#ffffff",
    paddingHorizontal: 16,
    fontFamily: FONT,
    fontWeight: W.bold,
    fontSize: 22,
    letterSpacing: 4,
    color: C.ink,
  },
  inputFocus: { borderColor: C.brand },
});
