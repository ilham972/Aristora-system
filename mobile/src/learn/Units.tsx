// A World's Stages, one picture a page (5 Dec 2026, his Brilliant screenshots: "the big concept" first). The pages
// swipe sideways; each page's picture moves slower than its page, so the next Stage's picture already peeks in at the
// screen's edge; the names fade as their page leaves. A tap on the picture opens that Stage's map (its place on the
// screen goes with it: the picture flies into the map's header). Everything moves on the UI thread.

import { forwardRef, useImperativeHandle, useRef } from "react";
import { Image, Pressable, StyleSheet, View, type HostInstance, type ListRenderItemInfo } from "react-native";
import Animated, { interpolate, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { feel } from "../lib/feel";
import type { FamilyMe, World } from "../lib/today";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/kit";
import { C } from "../ui/theme";
import { ART_RATIO, artOf } from "./art";
import { tagOf, type Tag } from "./home";

export type Rect = { x: number; y: number; w: number; h: number };

export type UnitsHandle = { to(i: number): void };

type Props = {
  me: FamilyMe;
  stages: World[];
  focus: World | null;
  width: number;
  start: number;
  onIndex: (i: number) => void;
  /** His picture tapped: that Stage's map, from where its picture is now. */
  onOpen: (w: World, from: Rect) => void;
};

/** How much slower a picture moves than its page (a share of the screen's width): the next one slides in from behind. */
const PEEK = 0.16;

const TAG_INK: Record<Tag["tone"], string> = { brand: C.brand, gold: C.gold3d, done: C.right, grey: C.ink3 };

export const Units = forwardRef<UnitsHandle, Props>(function Units({ me, stages, focus, width, start, onIndex, onOpen }, ref) {
  const list = useRef<Animated.FlatList<World>>(null);
  const x = useSharedValue(start * width);
  const picW = Math.min(width * 0.66, 280);
  const picH = Math.round(picW * ART_RATIO);
  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });
  // The page in the middle (the card under it follows as soon as a page passes half way).
  useAnimatedReaction(
    () => Math.round(x.get() / width),
    (i, was) => {
      if (was !== null && i !== was) scheduleOnRN(onIndex, Math.max(0, Math.min(stages.length - 1, i)));
    },
  );
  useImperativeHandle(ref, () => ({
    to(i: number) {
      list.current?.scrollToIndex({ index: i, animated: true });
    },
  }));

  const render = ({ item: w, index }: ListRenderItemInfo<World>) => (
    <Page w={w} i={index} x={x} width={width} picW={picW} picH={picH} tag={tagOf(me, w, focus)} onOpen={onOpen} />
  );

  return (
    <Animated.FlatList
      ref={list}
      data={stages}
      keyExtractor={(w) => w.unitId}
      renderItem={render}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      initialScrollIndex={Math.min(start, Math.max(0, stages.length - 1))}
      initialNumToRender={3}
      windowSize={3}
      maxToRenderPerBatch={2}
      removeClippedSubviews={false}
      decelerationRate="fast"
      testID="units"
    />
  );
});

function Page(props: { w: World; i: number; x: SharedValue<number>; width: number; picW: number; picH: number; tag: Tag; onOpen: (w: World, from: Rect) => void }) {
  const { w, i, x, width, picW, picH, tag } = props;
  const pic = useRef<HostInstance>(null);
  const down = useSharedValue(0);
  const shut = !w.book || (!w.open && !w.allDone) || !!w.pay;
  // d: where this page is from the middle, in pages (-1 left, 0 here, 1 right).
  const picStyle = useAnimatedStyle(() => {
    const d = (i * width - x.get()) / width;
    return {
      transform: [{ translateX: -d * width * PEEK }, { scale: interpolate(Math.abs(d), [0, 1], [1, 0.82], "clamp") * (1 - down.get() * 0.04) }],
      opacity: interpolate(Math.abs(d), [0, 1, 1.6], [1, 0.9, 0], "clamp") * (shut ? 0.5 : 1),
    };
  });
  const btn = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs((i * width - x.get()) / width), [0, 0.4], [1, 0], "clamp") }));
  const words = useAnimatedStyle(() => {
    const d = (i * width - x.get()) / width;
    return { opacity: interpolate(Math.abs(d), [0, 0.55], [1, 0], "clamp"), transform: [{ translateX: -d * width * 0.12 }] };
  });
  const open = () => {
    feel.tap();
    if (!pic.current) return props.onOpen(w, { x: 0, y: 0, w: 0, h: 0 });
    pic.current.measureInWindow((px, py, pw, ph) => props.onOpen(w, { x: px, y: py, w: pw, h: ph }));
  };
  return (
    <View style={{ width, alignItems: "center" }}>
      <Animated.View style={[s.words, words]}>
        <Txt w="heavy" size={26} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.72} style={s.title} testID={`unit-title-${w.unitId}`}>
          {w.ta}
        </Txt>
        <Txt w="semi" size={14.5} color={C.ink2} numberOfLines={1} style={s.en}>
          {w.en}
        </Txt>
        <Txt w="heavy" size={13} color={TAG_INK[tag.tone]} style={s.tag}>
          {tag.text}
        </Txt>
      </Animated.View>
      <Pressable
        onPress={open}
        onPressIn={() => down.set(withTiming(1, { duration: 80 }))}
        onPressOut={() => down.set(withSpring(0, { damping: 14, stiffness: 300 }))}
        accessibilityRole="button"
        accessibilityLabel={`Stage ${w.no}: ${w.ta}: open the map`}
        testID={`unit-${w.unitId}`}
      >
        <Animated.View style={[{ width: picW, height: picH }, picStyle]} ref={pic} collapsable={false}>
          <Image source={artOf(w)} style={{ width: picW, height: picH }} fadeDuration={0} />
          {w.book && (
            <Animated.View style={[s.mapBtn, btn]} pointerEvents="none">
              <Icon name={shut ? "lock" : "map"} size={17} color={C.ink} />
            </Animated.View>
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** The dots under the pictures: his page wide; more than 11 Stages show a window of them that moves along. */
export function Dots({ n, at }: { n: number; at: number }) {
  const MAX = 11;
  const from = n <= MAX ? 0 : Math.max(0, Math.min(n - MAX, at - Math.floor(MAX / 2)));
  const shown = Array.from({ length: Math.min(n, MAX) }, (_, k) => from + k);
  return (
    <View style={s.dots} accessibilityLabel={`Stage ${at + 1} of ${n}`}>
      {shown.map((k) => {
        const edge = n > MAX && ((k === from && from > 0) || (k === from + MAX - 1 && from + MAX < n));
        return <Dot key={k} on={k === at} small={edge} />;
      })}
    </View>
  );
}

function Dot({ on, small }: { on: boolean; small: boolean }) {
  const st = useAnimatedStyle(() => ({ width: withTiming(on ? 20 : small ? 5 : 8, { duration: 220 }), backgroundColor: on ? C.ink : C.line2 }), [on, small]);
  return <Animated.View style={[s.dot, { height: small ? 5 : 8 }, st]} />;
}

const s = StyleSheet.create({
  words: { alignItems: "center", paddingHorizontal: 26, minHeight: 86, justifyContent: "flex-end", marginBottom: 2 },
  title: { textAlign: "center", lineHeight: 32 },
  en: { marginTop: 1, textAlign: "center" },
  tag: { marginTop: 4, letterSpacing: 1.2 },
  mapBtn: {
    position: "absolute",
    right: 6,
    bottom: 6,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#281e6e",
  },
  dots: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 18 },
  dot: { borderRadius: 4 },
});
