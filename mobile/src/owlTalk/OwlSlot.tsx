// The owl's place on the talk screen (8 Dec 2026). His words: "Don't put effort to create owl, I will create that later,
// you build the system". So this is the one slot his new owl drops into: it gets the mood of what it says (happy,
// cheer, talk, oops, strong, cool, and think while a reply is coming) and whether its voice is playing now. Until then
// it is the owl the app already has (ui/Owl.tsx), unchanged.

import { Owl, type Mood } from "../ui/Owl";

export function OwlSlot({ mood, speaking, size }: { mood: Mood; speaking: boolean; size: number }) {
  return <Owl size={size} mood={speaking && mood === "idle" ? "talk" : mood} testID="owl-slot" />;
}
