// Settings → Books → T → a skill: its Lesson card (4 Dec 2026; his plan: "a lesson is a script ... I check every
// script"). A lesson is written by a chat and saved only through the Claude link (convex/lessonLink.ts); here he
// checks it and decides:
// - Preview: the lesson in the ARISTORA Android app on this phone, exactly as a student sees it (a key made here, an hour
//   long, carried by the link aristora://lesson?p=…; a line not voiced yet plays silent there). On another phone or a
//   computer it says where to open it.
// - Shown / Hidden: a new lesson waits hidden; Shown puts it on the road (once every line is voiced).
// - Its lines, numbered as the chat names them, each as the screen shows it with his English under it and ▶ to hear
//   its voice: a wrong word = tell the chat that line.
// - Opened, finished, and the check most students miss. ✕ (the owner): the lesson goes.
// - ✎ Edit (the owner, 6 Dec 2026): every line with its feelings, changed here and saved as the next version
//   (src/lessonEdit.tsx); "Your edits" says which lines are his while they are the newest (a chat builds on them).

import { useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Skill } from "../convex/lib/skills";
import type { LessonRow } from "../convex/lessons";
import { mutate } from "./backend";
import { LessonEdit } from "./lessonEdit";
import { act, currentRole, may, toast } from "./store";

export type LessonList = { voice: string; lessons: LessonRow[] };

/** A Preview key: 32 random bytes from this phone, as URL-safe letters. */
function previewKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** The link that opens the ARISTORA app at the lesson (Chrome on Android; without the app, the family app's page). */
export const previewLink = (key: string) => `intent://lesson?p=${key}#Intent;scheme=aristora;package=org.aristora.app;S.browser_fallback_url=${encodeURIComponent("https://app.aristora.org/f/")};end`;

const onAndroid = () => /Android/i.test(navigator.userAgent);

export function LessonCard(props: { skill: Skill; list: LessonList | undefined }) {
  const l = props.list?.lessons.find((x) => x.sk === props.skill.k) ?? null;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const owner = may("owner");
  const audio = useRef<HTMLAudioElement | null>(null);
  if (!props.list) return null;
  if (!l)
    return (
      <div class="ls-card" aria-label="Lesson">
        <div class="vs-head">
          <b>Lesson</b>
          <span>none yet</span>
        </div>
        <p class="vs-note">A chat writes this skill's lesson and saves it here through the Claude link. Then Preview it and show it to students.</p>
      </div>
    );

  const preview = async () => {
    if (!onAndroid()) {
      toast("Preview opens in the ARISTORA app: open this page on your Android phone and tap Preview there.");
      return;
    }
    setBusy(true);
    const key = previewKey();
    const ok = await act(() => mutate(api.lessons.look, { lessonId: l.id, key }));
    setBusy(false);
    if (ok !== undefined) window.location.href = previewLink(key);
  };
  const hear = (url: string) => {
    audio.current?.pause();
    const a = new Audio(url);
    audio.current = a;
    void a.play().catch(() => toast("That voice didn't play: try again."));
  };
  const need = l.lines.length - l.voiced;
  return (
    <div class={`ls-card${l.live ? "" : " off"}`} aria-label="Lesson">
      <div class="vs-head">
        <b>Lesson</b>
        <span>
          v{l.v} · {l.steps} {l.steps === 1 ? "step" : "steps"} · {l.checks} {l.checks === 1 ? "check" : "checks"}
        </span>
        <button type="button" class="ls-prev" disabled={busy} onClick={() => void preview()}>
          {busy ? "Opening…" : "Preview"}
        </button>
      </div>
      <div class="vs-row">
        <div class="vs-t">
          <b lang="ta">{l.title}</b>
          <small>
            {need ? `${l.voiced} of ${l.lines.length} lines voiced: students see it once all are` : `All ${l.lines.length} lines voiced`}
            {l.seen ? ` · ${l.seen} opened · ${l.ended} finished` : ""}
          </small>
          {l.miss && (
            <small class="ls-miss">
              Most missed: step {l.miss.s} ({l.miss.n} of {l.miss.of} wrong at the first try)
            </small>
          )}
          {l.edited && (
            <small class="ls-mine">
              Your edits: {l.edited.lines.length === 1 ? "line" : "lines"} {l.edited.lines.join(", ")}
            </small>
          )}
        </div>
        <button
          type="button"
          class={`vs-live${l.live ? " on" : ""}`}
          aria-pressed={l.live}
          onClick={() => void act(() => mutate(api.lessons.setLive, { lessonId: l.id, live: !l.live, by: currentRole() }))}
        >
          {l.live ? "Shown" : "Hidden"}
        </button>
        {owner && (
          <button
            type="button"
            class="vs-x"
            aria-label="Remove this lesson"
            onClick={() => {
              if (confirm(`Remove the lesson "${l.title}"? Students' progress in it goes too.`)) void act(() => mutate(api.lessons.remove, { lessonId: l.id, by: currentRole() }));
            }}
          >
            ✕
          </button>
        )}
      </div>
      <div class="ls-acts">
        <button type="button" class="ls-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Hide the lines" : `The ${l.lines.length} lines`}
        </button>
        {owner && (
          <button type="button" class="ls-edit" onClick={() => setEditing(true)}>
            ✎ Edit
          </button>
        )}
      </div>
      {editing && <LessonEdit row={l} onClose={() => setEditing(false)} onPreview={() => void preview()} />}
      {open && (
        <ol class="ls-lines">
          {l.lines.map((x) => (
            <li key={x.id} class={x.url ? "" : "nv"}>
              <span class="ls-id">
                {x.id}
                {x.steps.length ? <small>step {x.steps.join(", ")}</small> : null}
              </span>
              <span class="ls-t">
                <span lang="ta">{x.shown}</span>
                {x.en && <small>{x.en}</small>}
              </span>
              {x.url ? (
                <button type="button" class="ls-hear" aria-label={`Hear line ${x.id}`} onClick={() => hear(x.url!)}>
                  ▶
                </button>
              ) : (
                <span class="ls-nv">no voice</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
