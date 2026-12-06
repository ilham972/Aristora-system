// Settings → Books → T → a skill's Lesson → ✎ Edit (6 Dec 2026, his ask: "put any button like edit button ... I can see
// the script of each lesson with the emotions ... so I can edit after see the explanation ... if I need, I can change
// the text also"). The owner only: the lesson speaks in his words.
// - Every line in the lesson's order, under the step that says it, named by when it plays: the step's own line, ✓ when
//   he is right, ✗ a usual mistake (his wrong answer named), ↻ any other wrong answer, ◉ the answer shown; the chat's
//   English note under it.
// - Its words in a box; its feelings ([warm], [excited]: how the owl sounds from there on) as chips: tap one to pick
//   another or take it out; + feeling puts one where the cursor is (never inside a word or a {shown|spoken} group).
// - The words the screen moves on, listed: a line that loses one says so at once (the moves follow their words:
//   convex/lib/lessons.ts editScript, the same function the server runs before THE check).
// - Save sends only the changed lines: the next version, Shown or Hidden as it was; a changed line plays silent until
//   it is voiced again. Unsaved changes stay on this phone (`aristora.lessonEdit.<lesson>`) until saved or dropped.

import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import { parseLine, type Script } from "../convex/lib/lessonCore";
import { movingWords } from "../convex/lib/lessons";
import type { LessonRow } from "../convex/lessons";
import { fetchOnce, mutate } from "./backend";
import { useBackClose } from "./backClose";
import { faceOf, FEELINGS, lineProblem, readDraft, roleWords, rolesOf, squeeze, tagsIn, withFeeling, writeDraft, type Draft, type Role } from "./lessonEditData";
import { act, currentRole, toast } from "./store";
import { Sheet } from "./ui";

export function LessonEdit(props: { row: LessonRow; onClose: () => void; onPreview: () => void }) {
  useBackClose(props.onClose);
  const id = props.row.id;
  const [doc, setDoc] = useState<{ v: number; script: Script } | null | undefined>(undefined);
  const [ta, setTa] = useState<Record<string, string>>({});
  const [old, setOld] = useState<Draft | null>(null);
  const [pick, setPick] = useState<{ line: string; at: number | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const caret = useRef<Record<string, number>>({});
  const audio = useRef<HTMLAudioElement | null>(null);

  const load = async () => {
    const d = await act(() => fetchOnce(api.lessons.script, { lessonId: id }));
    setDoc(d ?? null);
    if (!d) return;
    const saved = readDraft(id);
    if (saved && saved.v === d.v) setTa(saved.ta);
    else if (saved && Object.keys(saved.ta).length) setOld(saved);
  };
  useEffect(() => {
    void load();
    return () => audio.current?.pause();
  }, [id]);

  const roles = useMemo(() => (doc ? rolesOf(doc.script) : new Map<string, Role[]>()), [doc]);
  const moving = useMemo(() => (doc ? movingWords(doc.script) : new Map<string, string[]>()), [doc]);
  const problems = useMemo(() => {
    const out = new Map<string, string>();
    if (doc) for (const [lid, text] of Object.entries(ta)) {
      const p = lineProblem(doc.script, lid, text);
      if (p) out.set(lid, p);
    }
    return out;
  }, [doc, ta]);
  // The lines in the order they play: grouped under the first step that says each.
  const groups = useMemo(() => {
    const out: { step: number; check: boolean; ids: string[] }[] = [];
    if (!doc) return out;
    doc.script.steps.forEach((st, k) => out.push({ step: k + 1, check: !!st.ask, ids: [] }));
    const loose: string[] = [];
    for (const l of doc.script.lines) {
      const first = roles.get(l.id)?.[0];
      if (first) out[first.step - 1].ids.push(l.id);
      else loose.push(l.id);
    }
    if (loose.length) out.push({ step: 0, check: false, ids: loose });
    return out.filter((g) => g.ids.length);
  }, [doc, roles]);

  if (doc === undefined)
    return (
      <Sheet full title="Edit lesson" onClose={props.onClose}>
        <p class="vs-note">Opening…</p>
      </Sheet>
    );
  if (doc === null)
    return (
      <Sheet full title="Edit lesson" onClose={props.onClose}>
        <p class="vs-note">This lesson can't be opened now: close and try again.</p>
      </Sheet>
    );

  const origOf = (lid: string) => doc.script.lines.find((l) => l.id === lid)?.ta ?? "";
  const textOf = (lid: string) => ta[lid] ?? origOf(lid);
  const setLine = (lid: string, text: string) => {
    setTa((prev) => {
      const next = { ...prev };
      if (squeeze(text) === squeeze(origOf(lid))) delete next[lid];
      else next[lid] = text;
      writeDraft(id, { v: doc.v, ta: next });
      return next;
    });
  };
  const changed = Object.keys(ta);
  const urlOf = (lid: string) => props.row.lines.find((x) => x.id === lid)?.url ?? null;
  const hear = (url: string) => {
    audio.current?.pause();
    const a = new Audio(url);
    audio.current = a;
    void a.play().catch(() => toast("That voice didn't play: try again."));
  };
  const save = async () => {
    setBusy(true);
    const r = await act(() => mutate(api.lessons.edit, { lessonId: id, v: doc.v, lines: changed.map((l) => ({ id: l, ta: ta[l] })), by: currentRole() }));
    setBusy(false);
    if (!r) return;
    writeDraft(id, null);
    setTa({});
    toast(`Saved as v${r.v}: ${r.changed.length} ${r.changed.length === 1 ? "line" : "lines"} changed.${r.need ? " A changed line plays silent until it is voiced again." : ""}`);
    await load();
  };
  const choose = (name: string | null) => {
    if (!pick) return;
    setLine(pick.line, withFeeling(textOf(pick.line), name, pick.at, caret.current[pick.line] ?? 0));
    setPick(null);
  };
  const remember = (lid: string, el: HTMLTextAreaElement) => {
    caret.current[lid] = el.selectionStart ?? 0;
  };
  const title = doc.script.title ?? props.row.title;
  return (
    <Sheet
      full
      cls="le-sheet"
      title="Edit lesson"
      sub={`${props.row.skill.replace(/^G\d+-U\d+-/, "")} · v${doc.v} · ${title}`}
      onClose={props.onClose}
      foot={
        <div class="le-foot">
          <button type="button" class="le-prev" onClick={() => (changed.length ? toast("Save first: Preview plays the saved lesson.") : props.onPreview())}>
            Preview
          </button>
          <button type="button" class="le-save" disabled={busy || !changed.length || problems.size > 0} onClick={() => void save()}>
            {busy ? "Saving…" : problems.size ? "Fix the red line first" : changed.length ? `Save ${changed.length} ${changed.length === 1 ? "line" : "lines"}` : "No changes yet"}
          </button>
        </div>
      }
    >
      <p class="le-help">
        Tap a feeling to change it; <b>+ feeling</b> adds one where your cursor is. <span lang="ta">{"{4|நாலு}"}</span>: the screen shows 4, the owl says நாலு. Words under “moves the screen” must stay. A changed line is
        silent until it is voiced again. Unsaved changes stay on this phone.
      </p>
      {old && (
        <div class="le-old">
          <span>
            You had {Object.keys(old.ta).length} unsaved {Object.keys(old.ta).length === 1 ? "line" : "lines"} on v{old.v}.
          </span>
          <button
            type="button"
            onClick={() => {
              const next: Record<string, string> = {};
              for (const [lid, text] of Object.entries(old.ta)) if (doc.script.lines.some((l) => l.id === lid) && squeeze(text) !== squeeze(origOf(lid))) next[lid] = text;
              setTa(next);
              writeDraft(id, { v: doc.v, ta: next });
              setOld(null);
            }}
          >
            Bring back
          </button>
          <button
            type="button"
            onClick={() => {
              writeDraft(id, null);
              setOld(null);
            }}
          >
            Drop
          </button>
        </div>
      )}
      {groups.map((g) => (
        <section class="le-step" key={g.step} aria-label={g.step ? `Step ${g.step}` : "Other lines"}>
          <h3>
            {g.step ? `Step ${g.step}` : "Other lines"}
            {g.check && <small>a check</small>}
          </h3>
          {g.ids.map((lid) => {
            const text = textOf(lid);
            const ch = lid in ta;
            const bad = problems.get(lid);
            const url = ch ? null : urlOf(lid);
            const line = doc.script.lines.find((l) => l.id === lid);
            const moves = moving.get(lid) ?? [];
            let shown = "";
            try {
              const p = parseLine(text);
              const s = p.pieces.map((x) => x.t).join(" ");
              if (s !== p.spoken) shown = s;
            } catch {
              /* the red line says it */
            }
            return (
              <div class={`le-line${ch ? " ch" : ""}${bad ? " bad" : ""}`} key={lid}>
                <div class="le-role">
                  <span>{[...new Set((roles.get(lid) ?? []).map(roleWords))].join(" · ") || "not said"}</span>
                  <i>{lid}</i>
                  {ch && (
                    <button type="button" class="le-undo" onClick={() => setLine(lid, origOf(lid))}>
                      ↺ Undo
                    </button>
                  )}
                  {url && (
                    <button type="button" class="ls-hear" aria-label={`Hear line ${lid}`} onClick={() => hear(url)}>
                      ▶
                    </button>
                  )}
                </div>
                {line?.en && <p class="le-en">{line.en}</p>}
                <textarea
                  class="le-ta"
                  lang="ta"
                  aria-label={`Line ${lid}`}
                  rows={Math.min(9, Math.max(2, Math.ceil(text.length / 32)))}
                  value={text}
                  onInput={(e) => {
                    const el = e.currentTarget as HTMLTextAreaElement;
                    setLine(lid, el.value);
                    remember(lid, el);
                  }}
                  onSelect={(e) => remember(lid, e.currentTarget as HTMLTextAreaElement)}
                  onClick={(e) => remember(lid, e.currentTarget as HTMLTextAreaElement)}
                  onKeyUp={(e) => remember(lid, e.currentTarget as HTMLTextAreaElement)}
                />
                <div class="le-feel">
                  {tagsIn(text).map((t) => (
                    <button type="button" class="le-tag" key={`${t.at}`} onClick={() => setPick({ line: lid, at: t.at })}>
                      {faceOf(t.name)} {t.name}
                    </button>
                  ))}
                  <button type="button" class="le-tag add" onClick={() => setPick({ line: lid, at: null })}>
                    + feeling
                  </button>
                </div>
                {moves.length > 0 && (
                  <p class="le-moves">
                    moves the screen:{" "}
                    {moves.map((w, k) => (
                      <b lang="ta" key={k}>
                        {w}
                      </b>
                    ))}
                  </p>
                )}
                {shown && (
                  <p class="le-shown">
                    screen: <span lang="ta">{shown}</span>
                  </p>
                )}
                {bad && <p class="le-err">{bad}</p>}
              </div>
            );
          })}
        </section>
      ))}
      {pick && <FeelingSheet change={pick.at !== null} onPick={choose} onClose={() => setPick(null)} />}
    </Sheet>
  );
}

/** The feelings to pick for one line (Back closes only this). */
function FeelingSheet(props: { change: boolean; onPick: (name: string | null) => void; onClose: () => void }) {
  useBackClose(props.onClose);
  return (
    <Sheet title={props.change ? "Change the feeling" : "Add a feeling"} sub="How the owl sounds from here on" onClose={props.onClose}>
      <div class="le-feelings">
        {FEELINGS.map(([n, f]) => (
          <button type="button" key={n} class="le-tag big" onClick={() => props.onPick(n)}>
            {f} {n}
          </button>
        ))}
      </div>
      {props.change && (
        <button type="button" class="le-out" onClick={() => props.onPick(null)}>
          Take this feeling out
        </button>
      )}
    </Sheet>
  );
}
