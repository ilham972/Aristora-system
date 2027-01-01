// Settings → Books → T → Teach (22 Dec 2026, the founder's voice note: "you have to put like a stage one, stage two,
// stage three like that for each skill. So when I teach this, I will use this page"): the page he teaches from.
// - The unit's skills, separated for teaching (its own numbers; the printed book and the students' app keep theirs).
// - Three stages a skill, always the same three buttons in the same place:
//     Stage 1 · Teach     the notes, then every type of question with its worked example and the mistake to warn about;
//     Stage 2 · Try       a few of each type; they do them alone, then he does each on the board (its answer and working
//                         open with a tap; nothing is corrected). A type many got wrong: its name goes back to Stage 1;
//     Stage 3 · Practise  a balanced few of each type to do in class and to correct, past papers first; the past-paper
//                         questions left over are the extra ones. Nobody should need him here: no type is new.
// - PDF: a stage's sheet for this skill or for the whole unit, to print or to send (src/stageSheet.tsx).
// The words are drawn by convex/lib/stageText.ts (escaped, never HTML of its own); a past-paper question is the app's own
// printed copy, a long one with only the parts this skill asks. Which skill and stage were open is kept on this phone.

import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { KeyAnswer } from "../convex/lib/key";
import { textHtml, textWords } from "../convex/lib/stageText";
import { isBook, itemLabel, skillCounts, typeCounts, type BookItem, type OwnItem, type StageExample, type StageSkill, type StageStep, type StageType } from "../convex/lib/teachStages";
import type { StagesUnit } from "../convex/teachStages";
import { BigAnswer } from "./bigAnswer";
import { HRow } from "./hrow";
import { onlyParts } from "./questionParts";
import { drawQuestion, safeFragment } from "./questionView";
import { StageSheet, STAGES, type Printed, type StageNo } from "./stageSheet";
import type { Unit } from "./store";

/** The printed question at this page's size: its number, its paper and the print furniture are on the card already. */
const READ_CSS = `.qv{font-size:11.6pt;padding:2px 0 0;background:none;border-radius:0}.qv .sit,.qv .rp,.qv p,.qv .lead2{font-size:11.6pt!important}.qv .qn,.qv .src,.qv .pqh{display:none!important}`;
const PAPER = /class="(?:src|yr)"[^>]*>([^<]*)</;

/** Words of a plan, drawn. */
export function Words(props: { t: string; cls?: string }) {
  return <div class={`stg-w${props.cls ? ` ${props.cls}` : ""}`} lang="ta" dangerouslySetInnerHTML={{ __html: textHtml(props.t) }} />;
}

/** A drawing. One measured in mm (the drawing kit's, as it prints) stands a little larger on the phone. */
function Figure(props: { svg: string }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!host.current) return;
    host.current.replaceChildren(safeFragment(props.svg));
    const svg = host.current.querySelector("svg");
    const mm = /^([\d.]+)mm$/.exec(svg?.getAttribute("width") ?? "");
    if (svg && mm) {
      svg.style.width = `${(Number(mm[1]) * 1.25).toFixed(1)}mm`;
      svg.style.height = "auto";
    }
  }, [props.svg]);
  return <div class="stg-fig" ref={host} />;
}

function Steps(props: { s: StageStep[] | undefined; a: string; afig?: string }) {
  return (
    <div class="stg-work">
      {props.s?.map((x, i) => (
        <div class="stg-step" key={i}>
          <Words t={x.m} />
          {x.w && <Words t={x.w} cls="why" />}
          {x.fig && <Figure svg={x.fig} />}
        </div>
      ))}
      <Words t={props.a} cls="res" />
      {props.afig && <Figure svg={props.afig} />}
    </div>
  );
}

function Notes(props: { skill: StageSkill }) {
  return (
    <section class="stg-notes" aria-label="Notes">
      <h3 lang="ta">குறிப்பு</h3>
      {props.skill.n.map((n, i) => (n.k === "fig" ? <Figure key={i} svg={n.svg} /> : <Words key={i} t={n.t} cls={`n-${n.k}`} />))}
    </section>
  );
}

function Example(props: { x: StageExample; no: number; of: number }) {
  return (
    <div class="stg-ex">
      <p class="stg-lab" lang="ta">
        உதாரணம்{props.of > 1 ? ` ${props.no}` : ""}
      </p>
      <Words t={props.x.q} cls="ask" />
      {props.x.fig && <Figure svg={props.x.fig} />}
      <Steps s={props.x.s} a={props.x.a} afig={props.x.afig} />
    </div>
  );
}

/** A skill's or a type's name: plain words, with maths where the name needs it ("$x^2 + bx + c$"). */
function Name(props: { t: string; ta?: boolean }) {
  const html = { __html: textHtml(props.t) };
  return props.ta ? <span lang="ta" dangerouslySetInnerHTML={html} /> : <small dangerouslySetInnerHTML={html} />;
}

/** A type's name. In Stages 2 and 3 a tap goes back to its worked example ("look at Type 2 again"). */
function TypeHead(props: { t: StageType; no: number; onTeach?: () => void; children?: ComponentChildren }) {
  const inner = (
    <>
      <b class="stg-no-chip">Type {props.no}</b>
      <span class="stg-tn">
        <Name t={props.t.ta} ta />
        <Name t={props.t.en} />
      </span>
      {props.children}
    </>
  );
  return props.onTeach ? (
    <button type="button" class="stg-th go" aria-label={`Type ${props.no}: see how it is taught (Stage 1)`} onClick={props.onTeach}>
      {inner}
      <i aria-hidden="true">Stage 1 ›</i>
    </button>
  ) : (
    <div class="stg-th">{inner}</div>
  );
}

/** A question of the workbook as printed: the whole of it, or only the parts this type asks. */
function BookQuestion(props: { item: BookItem; html: string; css: string | null; parts: string[] }) {
  const host = useRef<HTMLDivElement>(null);
  const { item, html, parts } = props;
  // Parts printed so that they can't be told apart: the whole question, and which part to do.
  const some = useMemo(() => (item.p && item.p.length < parts.length ? onlyParts(html, parts, item.p, item.lead) : html), [html, parts.join("|"), item]);
  useLayoutEffect(() => {
    if (!host.current) return;
    return drawQuestion(host.current, some ?? html, props.css ?? "", READ_CSS);
  }, [some, html, props.css]);
  return (
    <>
      <div class="stg-paper" ref={host} />
      {some === null && <p class="stg-only">Only {item.p!.join(", ")}</p>}
    </>
  );
}

function BookAnswer(props: { item: BookItem; key_: KeyAnswer | undefined }) {
  const k = props.key_;
  if (!k) return <p class="muted small">No answer in the app for Q{props.item.q}.</p>;
  if (!k.parts?.length)
    return (
      <div class="stg-key">
        <BigAnswer text={k.a ?? "—"} max={20} maxH={110} />
      </div>
    );
  const parts = k.parts.filter((p) => !props.item.p || props.item.p.includes(p.p));
  return (
    <div class="stg-key">
      {parts.map((p) => (
        <div class="stg-pa" key={p.p}>
          {parts.length > 1 && <b>{p.p}</b>}
          <BigAnswer text={p.a} max={20} maxH={110} />
        </div>
      ))}
    </div>
  );
}

/** One question to do, its answer behind a tap. */
function Question(props: { no: number | null; from?: string; open: boolean; onTap: () => void; answer: ComponentChildren; children: ComponentChildren }) {
  return (
    <article class={`stg-q${props.open ? " open" : ""}`}>
      <div class="stg-qh">
        {props.no !== null && <b class="stg-qn">{props.no}</b>}
        <span class="stg-from">{props.from}</span>
        <button type="button" class="stg-show" aria-expanded={props.open} aria-label={`${props.no === null ? "This question" : `Question ${props.no}`}: ${props.open ? "hide the answer" : "show the answer"}`} onClick={props.onTap}>
          {props.open ? "Hide" : "Answer"}
        </button>
      </div>
      {props.children}
      {props.open && <div class="stg-ans">{props.answer}</div>}
    </article>
  );
}

const KEEP = (unit: string) => `aristora.stages.${unit}`;

/** Where he was in this unit, on this phone. */
function kept(unit: string, skills: number): { skill: number; stage: StageNo } {
  try {
    const x = JSON.parse(localStorage.getItem(KEEP(unit)) ?? "null") as { skill?: number; stage?: number } | null;
    if (x && Number.isInteger(x.skill) && x.skill! >= 0 && x.skill! < skills && (x.stage === 1 || x.stage === 2 || x.stage === 3)) return { skill: x.skill!, stage: x.stage };
  } catch {
    /* private mode */
  }
  return { skill: 0, stage: 1 };
}

export function TeachStages(props: { unit: Unit; stages: StagesUnit; printed: Printed | null | "failed"; answers: KeyAnswer[] | null; children?: ComponentChildren }) {
  const { plan, stale } = props.stages;
  const [at, setAt] = useState(() => kept(props.unit.key, plan.skills.length));
  /** Answers opened (or closed again, when all are shown) by a tap. */
  const [taps, setTaps] = useState<Record<string, boolean>>({});
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const [printing, setPrinting] = useState(false);
  /** The type to bring into view once Stage 1 is drawn. */
  const aim = useRef<number | null>(null);
  const body = useRef<HTMLDivElement>(null);

  // A plan saved again with fewer skills while the page is open.
  const si = Math.min(at.skill, plan.skills.length - 1);
  const skill = plan.skills[si];
  const stage = at.stage;
  const go = (skillAt: number, stageAt: StageNo, type: number | null = null) => {
    aim.current = type;
    setAt({ skill: skillAt, stage: stageAt });
    setTaps({});
    setAll(false);
    setMore(false);
  };
  useEffect(() => {
    try {
      localStorage.setItem(KEEP(props.unit.key), JSON.stringify({ skill: si, stage }));
    } catch {
      /* private mode */
    }
  }, [si, stage]);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const t = aim.current === null ? null : el.querySelector<HTMLElement>(`[data-type="${aim.current}"]`);
    aim.current = null;
    el.scrollTop = t ? el.scrollTop + t.getBoundingClientRect().top - el.getBoundingClientRect().top - 8 : 0;
  }, [si, stage]);

  const counts = skillCounts(skill);
  const isOpen = (id: string) => taps[id] ?? all;
  const flip = (id: string) => setTaps({ ...taps, [id]: !isOpen(id) });
  const html = (q: number) => (props.printed && props.printed !== "failed" ? props.printed.qs.get(q) : undefined);
  const css = props.printed && props.printed !== "failed" ? props.printed.css : null;
  const keyOf = (q: number) => props.answers?.find((k) => k.q === q);

  const bookQuestion = (b: BookItem, no: number | null, id: string) => {
    const h = html(b.q);
    const paper = h ? PAPER.exec(h)?.[1]?.replace(/&amp;/g, "&").split(" · ")[0] : "";
    return (
      <Question key={id} no={no} from={`Book ${itemLabel(b)}${paper ? ` · ${paper}` : ""}`} open={isOpen(id)} onTap={() => flip(id)} answer={<BookAnswer item={b} key_={keyOf(b.q)} />}>
        {h ? (
          <BookQuestion item={b} html={h} css={css} parts={keyOf(b.q)?.parts?.map((p) => p.p) ?? []} />
        ) : (
          <p class="muted small">{props.printed === "failed" ? "The questions didn't load: close this page and open it again." : props.printed ? "This question isn't in the app as printed." : "Loading the question…"}</p>
        )}
      </Question>
    );
  };
  const ownQuestion = (o: OwnItem, no: number, id: string) => (
    <Question key={id} no={no} from={`${o.n === undefined ? "" : `Q${o.n} · `}${o.g ? `Like the government book · ${o.g}` : "New question"}`} open={isOpen(id)} onTap={() => flip(id)} answer={<Steps s={o.s} a={o.a} afig={o.afig} />}>
      <Words t={o.ask} cls="ask" />
      {o.fig && <Figure svg={o.fig} />}
    </Question>
  );

  let no = 0;
  const own: number[] = [];
  const inBook: string[] = [];
  {
    let n = 0;
    for (const t of skill.types)
      for (const x of t.d) {
        n++;
        if (isBook(x)) inBook.push(itemLabel(x));
        else if (x.n !== undefined) inBook.push(`Q${x.n}`); // one of ours, in the question book since 31 Dec 2026 (lib/planBook.ts)
        else own.push(n);
      }
  }
  const last = si === plan.skills.length - 1;
  return (
    <>
      <HRow class="sb-pills stg-pills" label="Skills" list={props.unit.key} at={String(si)}>
        {plan.skills.map((s, i) => (
          <button key={i} type="button" class={`stg-pill${i === si ? " on" : ""}`} data-u="" aria-label={`Skill ${i + 1}: ${textWords(s.en)}`} aria-pressed={i === si} onClick={() => go(i, 1)}>
            {i + 1}
          </button>
        ))}
      </HRow>
      <div class="stg-tabs" role="tablist" aria-label="Stages">
        {STAGES.map((x) => (
          <button key={x.n} type="button" role="tab" aria-selected={stage === x.n} class={`s${x.n}${stage === x.n ? " on" : ""}`} onClick={() => go(si, x.n)}>
            <small>Stage {x.n}</small>
            <b>{x.name}</b>
          </button>
        ))}
      </div>
      <div class={`sb-body stg-body s${stage}`} ref={body}>
        {stale && (
          <p class="stg-stale" role="alert">
            The workbook changed after these stages were made. {stale} Ask Claude to check this unit's stages.
          </p>
        )}
        <div class="stg-head">
          <b class="stg-num">{si + 1}</b>
          <div class="stg-names">
            <h2 lang="ta">
              <Name t={skill.ta} ta />
            </h2>
            <Name t={skill.en} />
          </div>
          <button type="button" class="stg-pdf" onClick={() => setPrinting(true)} aria-label={`Print or send Stage ${stage}`}>
            PDF
          </button>
        </div>
        <p class="stg-line">
          {STAGES[stage - 1].line}{" "}
          <b>
            {stage === 1
              ? `${skill.types.length} ${skill.types.length === 1 ? "type" : "types"}, ${counts.ex} ${counts.ex === 1 ? "example" : "examples"}.`
              : stage === 2
                ? `${counts.tries} ${counts.tries === 1 ? "question" : "questions"}.`
                : `${counts.todo} questions${counts.extra ? `, ${counts.extra} extra` : ""}.`}
          </b>
        </p>

        {stage === 1 && (
          <>
            <Notes skill={skill} />
            {skill.types.map((t, j) => {
              const c = typeCounts(t);
              return (
                <section class="stg-type" key={j} data-type={j}>
                  <TypeHead t={t} no={j + 1}>
                    {c.papers > 0 && (
                      <span class="stg-papers" title="How many past-paper questions ask this type">
                        {c.papers}× <small>in papers</small>
                      </span>
                    )}
                  </TypeHead>
                  {t.ex.map((x, k) => (
                    <Example key={k} x={x} no={k + 1} of={t.ex.length} />
                  ))}
                  <div class="stg-warn">
                    <b lang="ta">கவனம்!</b>
                    <Words t={t.no} />
                  </div>
                </section>
              );
            })}
          </>
        )}

        {stage !== 1 && (
          <button type="button" class={`stg-all${all ? " on" : ""}`} aria-pressed={all} onClick={() => (setAll(!all), setTaps({}))}>
            {all ? "Hide all answers" : "Show all answers"}
          </button>
        )}
        {stage === 2 &&
          skill.types.map((t, j) => (
            <section class="stg-group" key={j}>
              <TypeHead t={t} no={j + 1} onTeach={() => go(si, 1, j)} />
              {t.t.map((x, k) => {
                const id = `${j}.${k}`;
                return (
                  <Question key={id} no={++no} open={isOpen(id)} onTap={() => flip(id)} answer={<Steps s={x.s} a={x.a} afig={x.afig} />}>
                    <Words t={x.q} cls="ask" />
                    {x.fig && <Figure svg={x.fig} />}
                  </Question>
                );
              })}
            </section>
          ))}
        {stage === 3 && (
          <>
            <p class="stg-list">
              {inBook.length > 0 && (
                <>
                  <b>In their book:</b> {inBook.join(" · ")}.{" "}
                </>
              )}
              {own.length > 0 && (
                <>
                  <b>Only here (board or PDF):</b> {own.length === 1 ? "question" : "questions"} {own.join(", ")}.
                </>
              )}
            </p>
            {skill.types.map((t, j) => (
              <section class="stg-group" key={j}>
                <TypeHead t={t} no={j + 1} onTeach={() => go(si, 1, j)} />
                {t.d.map((x, k) => (isBook(x) ? bookQuestion(x, ++no, `${j}.${k}`) : ownQuestion(x, ++no, `${j}.${k}`)))}
              </section>
            ))}
            {counts.extra > 0 && (
              <section class="stg-extra">
                <button type="button" class="stg-more" aria-expanded={more} onClick={() => setMore(!more)}>
                  <span>
                    <b>Extra: {counts.extra} more from past papers</b>
                    <small>For a fast student, home or revision. {skill.types.flatMap((t) => (t.e ?? []).map(itemLabel)).join(" · ")}</small>
                  </span>
                  <i aria-hidden="true">{more ? "▴" : "▾"}</i>
                </button>
                {more && skill.types.flatMap((t, j) => (t.e ?? []).map((b, k) => bookQuestion(b, null, `e${j}.${k}`)))}
              </section>
            )}
          </>
        )}

        <button
          type="button"
          class="stg-next"
          disabled={stage === 3 && last}
          onClick={() => (stage === 3 ? go(si + 1, 1) : go(si, (stage + 1) as StageNo))}
        >
          {stage < 3 ? (
            `Next: Stage ${stage + 1} · ${STAGES[stage].name}`
          ) : last ? (
            "The unit's last skill"
          ) : (
            <>
              Next skill: {si + 2} · <Name t={plan.skills[si + 1].ta} ta />
            </>
          )}
        </button>
        {props.children}
      </div>
      {printing && (
        <StageSheet
          unit={props.unit}
          stages={props.stages}
          skill={si}
          stage={stage}
          printed={props.printed === "failed" ? null : props.printed}
          answers={props.answers}
          onClose={() => setPrinting(false)}
        />
      )}
    </>
  );
}
