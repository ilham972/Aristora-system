// Settings → Owl → Understanding test (9 Dec 2026; the server: convex/owlTest.ts, the rules: convex/lib/owlTest.ts).
// His test of the owl that talks: the lines his students really write and what each means; a run sends every line to
// the owl on two brains (each writes in English what it heard, then replies), an AI judge marks ✓ / ✗ and his own
// tap wins; each brain's score per run, so the owl before and after a change can be compared. Below, the last lines
// students really sent the owl (grade only) with what it heard: + Test puts one in the test.

import { useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { OwlTests, RealLine, TestAnswer, TestLineOut } from "../convex/owlTest";
import { mutate } from "./backend";
import { useQuery } from "./live";
import { modelName } from "./owlNames";
import { act, toast } from "./store";

const when = (at: number) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const PLACEHOLDER = "Ya loosu madhiri kadhekkira = he says Aristoo talks like a crazy person (teasing Aristoo)\nenakku aluppa irukku = he is bored";

/**
 * His corrections teach Aristoo (10 Dec 2026): this exchange as a good example (⭐), or his better reply (✎), into “How
 * your students talk”, which every reply reads first (convex/owl.ts addExample).
 */
function Teach({ him, mean, reply }: { him: string; mean?: string; reply: string }) {
  const [better, setBetter] = useState<string | null>(null);
  const [kept, setKept] = useState(false);
  const save = (owl: string, said: string) =>
    void act(async () => {
      const r = await mutate(api.owl.addExample, { him, owl, ...(mean ? { mean } : {}) });
      if (!r.ok) return toast(r.why);
      setKept(true);
      setBetter(null);
      toast(said);
    });
  if (kept) return <small class="muted">✓ In “How your students talk”: Aristoo reads it on every reply.</small>;
  if (better !== null)
    return (
      <div class="ot-add">
        <input class="ot-in" aria-label="How Aristoo should answer" placeholder="How Aristoo should answer" value={better} onInput={(e) => setBetter((e.target as HTMLInputElement).value)} />
        <button type="button" class="btn small primary" disabled={!better.trim()} onClick={() => save(better, "Saved: Aristoo answers like this now.")}>
          Save
        </button>
      </div>
    );
  return (
    <div class="ot-teach">
      {reply && (
        <button type="button" class="btn small ghost" onClick={() => save(reply, "Saved as a good example.")}>
          ⭐ Example
        </button>
      )}
      <button type="button" class="btn small ghost" onClick={() => setBetter("")}>
        ✎ Better reply
      </button>
    </div>
  );
}

function Answer({ r, him, mean }: { r: TestAnswer; him: string; mean: string }) {
  const name = modelName(r.model);
  const tap = (ok: boolean | null) =>
    void act(async () => {
      await mutate(api.owlTest.testTap, { id: r.id, ok });
    });
  return (
    <div class={`ot-a ${r.verdict}`}>
      <div class="ot-ah">
        <b>{name}</b>
        {r.kind && <span class="ot-kind">{r.kind}</span>}
        <span class="ot-v">
          {r.verdict === "y" ? "✓" : r.verdict === "n" ? "✗" : "?"}
          <small>{r.ok !== undefined ? " you" : r.judge ? " judge" : ""}</small>
        </span>
      </div>
      {r.err ? <p class="ot-err">{r.err}</p> : <p class="ot-heard">Heard: {r.heard || "(nothing)"}</p>}
      {r.why && r.ok === undefined && r.judge === "n" && <small class="muted">Judge: {r.why}</small>}
      {r.say && (
        <p class="ot-say">
          {r.say}
          {r.go && <span class="ot-go">▶ {r.go}</span>}
        </p>
      )}
      {r.mem && <p class="ot-mem">🧠 {r.mem}</p>}
      <div class="ot-taps">
        <button type="button" class={`btn small ${r.ok === true ? "primary" : "ghost"}`} aria-pressed={r.ok === true} aria-label={`${name} understood`} onClick={() => tap(r.ok === true ? null : true)}>
          ✓
        </button>
        <button type="button" class={`btn small ${r.ok === false ? "primary" : "ghost"}`} aria-pressed={r.ok === false} aria-label={`${name} misunderstood`} onClick={() => tap(r.ok === false ? null : false)}>
          ✗
        </button>
      </div>
      {!r.err && <Teach him={him} mean={mean} reply={r.say} />}
    </div>
  );
}

function Line({ l }: { l: TestLineOut }) {
  return (
    <div class="ot-line">
      {l.before && <small class="muted">After Aristoo said: “{l.before}”</small>}
      <p class="ot-t">“{l.t}”</p>
      <p class="ot-mean">Means: {l.mean}</p>
      {l.res.map((r) => (
        <Answer key={r.id} r={r} him={l.t} mean={l.mean} />
      ))}
      {!l.res.length && <small class="muted">Not in the last run yet.</small>}
      <button
        type="button"
        class="btn small ghost ot-rm"
        onClick={() =>
          void act(async () => {
            await mutate(api.owlTest.testRemove, { id: l.id });
            toast("Removed from the test.");
          })
        }
      >
        Remove
      </button>
    </div>
  );
}

function Real({ x, tested }: { x: RealLine; tested: boolean }) {
  const [mean, setMean] = useState<string | null>(null);
  return (
    <div class="ot-line">
      <small class="muted">
        {x.grade !== null && <span class="ot-g">{x.grade}</span>} {when(x.at)}
      </small>
      {x.before && <small class="muted">After Aristoo said: “{x.before}”</small>}
      <p class="ot-t">“{x.t}”</p>
      {x.heard ? (
        <p class="ot-heard">
          Heard: {x.heard} {x.kind && <span class="ot-kind">{x.kind}</span>}
        </p>
      ) : (
        <small class="muted">No “heard” on this one (it came before 10 Dec 2026, or Aristoo failed).</small>
      )}
      {x.owl && <p class="ot-say">{x.owl}</p>}
      {x.mem && <p class="ot-mem">🧠 Remembers: {x.mem}</p>}
      {x.owl && <Teach him={x.t} reply={x.owl} />}
      {tested ? (
        <small class="muted">In the test ✓</small>
      ) : mean === null ? (
        <button type="button" class="btn small ghost" onClick={() => setMean("")}>
          + Test
        </button>
      ) : (
        <div class="ot-add">
          <input class="ot-in" aria-label="What it means" placeholder="What he really means" value={mean} onInput={(e) => setMean((e.target as HTMLInputElement).value)} />
          <button
            type="button"
            class="btn small primary"
            disabled={!mean.trim()}
            onClick={() =>
              void act(async () => {
                const r = await mutate(api.owlTest.testAdd, { t: x.t, mean, ...(x.before ? { before: x.before } : {}) });
                toast(r.added ? "Added to the test." : r.dup ? "It's already in the test." : "Not added.");
                setMean(null);
              })
            }
          >
            Add
          </button>
        </div>
      )}
    </div>
  );
}

export function OwlTest() {
  const d = useQuery<OwlTests>(api.owlTest.tests, {});
  const [text, setText] = useState("");
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!d)
    return (
      <section class="us-card">
        <b>Understanding test</b>
        <p class="muted">Loading…</p>
      </section>
    );
  const latest = d.runs[0];
  const missed = d.lines.filter((l) => l.res.some((r) => r.verdict === "n"));
  const shown = all || !latest ? d.lines : missed;
  const tested = new Set(d.lines.map((l) => l.t.toLowerCase()));
  const run = (only?: "new") => {
    setBusy(true);
    void act(async () => {
      const r = await mutate(api.owlTest.testRun, only ? { only } : {});
      toast(`Running ${r.n} line${r.n === 1 ? "" : "s"}… the answers come in here.`);
    }).finally(() => setBusy(false));
  };
  return (
    <>
      <section class="us-card">
        <b>Understanding test</b>
        <small class="muted">
          Lines your students really write and what each means. A run sends every line to Aristoo on two brains: each writes in English what it heard, then replies. The AI judge marks ✓ when that matches your meaning; tap ✓ or ✗ to overrule it.
        </small>
        <small class="muted">Aristoo now: {d.v}</small>
        {latest && (
          <div class="ot-run">
            <small class="muted">
              Last run · {when(latest.at)} · {latest.v}
              {latest.err ? ` · ${latest.err}` : ""}
            </small>
            {latest.models.map((m) => {
              const s = latest.sc[m] ?? { y: 0, n: 0, open: 0 };
              const p = latest.pct[m];
              return (
                <p key={m} class="ot-score">
                  <b>{modelName(m)}</b>
                  <span class="ot-pct">{p === null ? "–" : `${p}%`}</span>
                  <small class="muted">
                    {s.y} ✓ · {s.n} ✗{s.open ? ` · ${s.open} not judged` : ""}
                    {d.cost[m] !== null && d.cost[m] !== undefined ? ` · ≈ LKR ${d.cost[m]!.toFixed(2)} a reply` : ""}
                  </small>
                </p>
              );
            })}
          </div>
        )}
        {d.busy && latest && (
          <div class="us-open">
            <span>
              <b>
                Running… {latest.done} of {latest.n}
              </b>
            </span>
            <button type="button" class="btn ghost" onClick={() => void act(() => mutate(api.owlTest.testStop, {}))}>
              Stop
            </button>
          </div>
        )}
        {d.runs.length > 1 && (
          <div class="ot-runs">
            {d.runs.slice(1).map((r) => (
              <small key={r.id} class="muted">
                {when(r.at)} · {r.v} · {r.models.map((m) => `${modelName(m)} ${r.pct[m] === null ? "–" : `${r.pct[m]}%`}`).join(" · ")}
              </small>
            ))}
          </div>
        )}
        {!d.key && <p class="us-who red">ANTHROPIC_API_KEY is missing in Convex: the test can't run.</p>}
        <div class="row-actions wrap">
          <button type="button" class="btn primary" disabled={busy || d.busy || !d.lines.length || !d.key} onClick={() => run()}>
            Run the test
          </button>
          {d.fresh > 0 && !d.busy && (
            <button type="button" class="btn ghost" disabled={busy || !d.key} onClick={() => run("new")}>
              Run the {d.fresh} new line{d.fresh === 1 ? "" : "s"}
            </button>
          )}
        </div>
        {d.lines.length > 0 && (
          <small class="muted">
            {d.lines.length} line{d.lines.length === 1 ? "" : "s"} · about LKR {d.lines.length * d.lkr} a run (both brains and the judge)
          </small>
        )}
        <b>Add lines</b>
        <small class="muted">One a line: what he wrote = what it means. No names.</small>
        <div class="us-field">
          <textarea rows={4} aria-label="Test lines" placeholder={PLACEHOLDER} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        </div>
        <div class="row-actions">
          <button
            type="button"
            class="btn primary"
            disabled={!text.trim()}
            onClick={() =>
              void act(async () => {
                const r = await mutate(api.owlTest.testAdd, { text });
                const parts = [`Added ${r.added}.`];
                if (r.dup) parts.push(`${r.dup} already in the test.`);
                if (r.bad.length) parts.push(`${r.bad.length} without “=”: ${r.bad[0]}`);
                if (r.full) parts.push("The test is full (300 lines).");
                toast(parts.join(" "));
                if (!r.bad.length) setText("");
              })
            }
          >
            Add
          </button>
        </div>
      </section>

      {d.lines.length > 0 && (
        <section class="us-card">
          <b>The lines</b>
          {latest && (
            <div class="row-actions wrap">
              <button type="button" class={`btn small ${all ? "ghost" : "primary"}`} aria-pressed={!all} onClick={() => setAll(false)}>
                Misunderstood ({missed.length})
              </button>
              <button type="button" class={`btn small ${all ? "primary" : "ghost"}`} aria-pressed={all} onClick={() => setAll(true)}>
                All ({d.lines.length})
              </button>
            </div>
          )}
          {shown.length === 0 && <small class="muted">Both brains understood every line in the last run.</small>}
          {shown.map((l) => (
            <Line key={l.id} l={l} />
          ))}
        </section>
      )}

      <section class="us-card">
        <b>Real lines</b>
        <small class="muted">The last lines students sent Aristoo (grade only, no names), what it heard, said and remembered. + Test puts one in the test with what it means; ⭐ and ✎ teach Aristoo.</small>
        {d.real.length === 0 && <small class="muted">None yet.</small>}
        {d.real.map((x) => (
          <Real key={x.id} x={x} tested={x.tested || tested.has(x.t.toLowerCase())} />
        ))}
      </section>
    </>
  );
}
