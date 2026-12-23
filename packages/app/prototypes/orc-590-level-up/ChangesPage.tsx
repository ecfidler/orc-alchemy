// PROTOTYPE (ORC-590), throwaway: the last page: what is left to choose, then everything that changes on the sheet (ORC-589).
import { Button } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { loadSrdClass, type SrdClass } from "../../src/compendium/srd-text.ts";
import { treeNodes } from "../../src/engine/builder.ts";
import { engine } from "../../src/engine/engine.ts";
import { keyToName } from "../../src/engine/sheet-text.ts";
import { useSpellLookup } from "../../src/state/spell-records.ts";
import { type Change, type Changes, changesOf, type Piece } from "./changes.ts";
import { finished, PAGE_NAMES } from "./level.ts";
import { type Frame, useBuild, useLevelUp } from "./run.tsx";

/** The character as it is after the end, for the list and for the finish. */
export function useAfter(frame: Frame) {
  const { saved } = useLevelUp();
  const entity = useMemo(() => finished(engine(), saved.entity, saved.built, frame.run.draft, frame.after.built), [saved, frame.run.draft, frame.after.built]);
  return useBuild(entity);
}

function useChanges(frame: Frame): Changes | null {
  const { saved } = useLevelUp();
  const after = useAfter(frame);
  const lookup = useSpellLookup();
  const [srd, setSrd] = useState<{ key: string; srd: SrdClass | undefined } | null>(null);
  const { classKey, swaps } = frame.run;
  useEffect(() => {
    let live = true;
    void loadSrdClass(classKey).then((found) => live && setSrd({ key: classKey, srd: found }));
    return () => {
      live = false;
    };
  }, [classKey]);
  return useMemo(() => {
    if (srd?.key !== classKey || lookup === null) return null;
    const done = Object.values(swaps).flatMap((s) => (s.old && s.next ? [{ old: s.old, next: s.next }] : []));
    return changesOf(saved.sheet, after.sheet, classKey, srd.srd, (key) => lookup(key)?.record.name ?? keyToName(key), done);
  }, [srd, lookup, saved, after, classKey, swaps]);
}

export function ChangesPage({ frame, columns }: { frame: Frame; columns: "one" | "two" }) {
  const { setPage, saved } = useLevelUp();
  const changes = useChanges(frame);
  if (changes === null) return null;
  const left = frame.pages.filter((page) => frame.leftOn(page) > 0);
  // Picks that were open before this level: the builder has them (ORC-586).
  const older = saved.steps
    .filter((s) => !["Equipment", "Description", "Name"].includes(s.name))
    .flatMap((s) => treeNodes(s.selections, { picked: true }))
    .filter((n) => n.remaining > 0).length;
  const features = (
    <>
      {changes.features.length > 0 && (
        <Group title="New features">
          {changes.features.map((f) => (
            <Feature key={f.name} name={f.name} text={f.text} />
          ))}
        </Group>
      )}
      {changes.grown.length > 0 && (
        <Group title="Features that scale">
          {changes.grown.map((g) => (
            <article key={g.name}>
              <h4 className="text-[17px] leading-snug font-semibold">{g.name}</h4>
              <p className="text-[15.5px] leading-[1.45]">
                <Marked pieces={g.pieces} />
              </p>
            </article>
          ))}
        </Group>
      )}
    </>
  );
  const rest = (
    <>
      {changes.spells.length > 0 && (
        <Group title="Spells and slots">
          <Rows>
            {changes.spells.map((s) => (
              <Row key={s.label + s.text + (s.change?.to ?? "")} label={s.label} names={s.names}>
                {s.change ? <FromTo change={s.change} /> : s.text}
              </Row>
            ))}
          </Rows>
        </Group>
      )}
      {changes.numbers.length > 0 && (
        <Group title="Numbers">
          <Rows>
            {changes.numbers.map((line) =>
              line.changes.length === 1 ? (
                <Row key={line.label} label={line.label}>
                  {line.changes[0].name !== line.label && line.changes[0].name !== "Attacks" && !line.label.startsWith("Uses of")
                    ? `${line.changes[0].name} `
                    : ""}
                  <FromTo change={line.changes[0]} />
                </Row>
              ) : (
                <Row key={line.label} label={line.label} changes={line.changes}>
                  {line.changes.length} scores increased
                </Row>
              ),
            )}
          </Rows>
        </Group>
      )}
      {changes.proficiencies.length > 0 && (
        <Group title="Proficiencies">
          <Rows>
            {changes.proficiencies.map((p) => (
              <Row key={p.label} label={p.label}>
                {p.text}
              </Row>
            ))}
          </Rows>
        </Group>
      )}
    </>
  );
  return (
    <div className="space-y-5">
      {(left.length > 0 || older > 0) && (
        <div className="space-y-2 border border-rule-strong bg-paper-raised px-3 py-2.5 text-[15.5px]">
          {left.length > 0 && (
            <p>
              Still to choose:{" "}
              {left.map((page, i) => (
                <span key={page}>
                  <Button variant="plain" className="underline" onClick={() => setPage(page)}>
                    {PAGE_NAMES[page]}
                  </Button>
                  {i < left.length - 1 ? ", " : "."}
                </span>
              ))}{" "}
              You can also choose later in the character builder.
            </p>
          )}
          {older > 0 && (
            <p>
              Choices from earlier levels are still open.{" "}
              <Button variant="plain" className="underline" onClick={() => {}}>
                Open the character builder
              </Button>
            </p>
          )}
        </div>
      )}
      {columns === "two" ? (
        <div className="grid gap-x-7 gap-y-5 min-[860px]:grid-cols-2">
          <div className="space-y-5">{features}</div>
          <div className="space-y-5">{rest}</div>
        </div>
      ) : (
        <>
          {features}
          {rest}
        </>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-2.5">
      <h3 id={id} className="border-b border-rule-strong pb-0.5 font-sans text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** The text that shows before the cut: about four lines at 680 px. */
const CUT = 380;

function Feature({ name, text }: { name: string; text: string }) {
  const [all, setAll] = useState(false);
  const long = text.length > CUT + 80;
  const shown = !long || all ? text : `${text.slice(0, text.lastIndexOf(" ", CUT))}…`;
  return (
    <article>
      <h4 className="text-[17px] leading-snug font-semibold">{name}</h4>
      <p className="text-[15.5px] leading-[1.45]">{shown}</p>
      {long && (
        <Button
          variant="plain"
          aria-expanded={all}
          aria-label={`${all ? "Show less" : "Show all"} of ${name}`}
          onClick={() => setAll(!all)}
          className="font-sans text-[13.5px] underline max-[719px]:min-h-10"
        >
          {all ? "Show less" : "Show all"}
        </Button>
      )}
    </article>
  );
}

const Marked = ({ pieces }: { pieces: Piece[] }) =>
  pieces.map((piece, i) =>
    piece.kind === "same" ? (
      <span key={i}>{piece.text}</span>
    ) : piece.kind === "old" ? (
      <span key={i}>
        <span className="sr-only">from </span>
        <s className="text-ink-muted decoration-1">{piece.text.trim()}</s>{" "}
      </span>
    ) : (
      <b key={i} className="font-bold">
        <span className="sr-only">to </span>
        {piece.text}
      </b>
    ),
  );

const FromTo = ({ change }: { change: Change }) =>
  change.from === null || change.from === "0" ? (
    <b className="font-semibold tabular-nums">{change.to}</b>
  ) : (
    <span className="tabular-nums">
      <span className="text-ink-muted">{change.from}</span>
      <span aria-hidden="true" className="mx-1.5 text-ink-muted">
        →
      </span>
      <span className="sr-only"> to </span>
      <b className="font-semibold">{change.to}</b>
    </span>
  );

const Rows = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-rule">{children}</ul>;

/** One line of the list. With changes or names it is a button that opens them below. */
function Row({ label, changes, names, children }: { label: string; changes?: Change[]; names?: string[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const line = (
    <>
      <span className="min-w-0">{label}</span>
      <span className="min-w-0 text-right">{children}</span>
    </>
  );
  const grid = "grid w-full grid-cols-[minmax(0,auto)_minmax(0,1fr)_14px] items-baseline gap-x-3 py-1.5 text-left text-[15.5px] leading-snug";
  if (!changes && !names)
    return (
      <li className={grid}>
        {line}
        <span />
      </li>
    );
  return (
    <li>
      <Button variant="bare" aria-expanded={open} onClick={() => setOpen(!open)} className={`${grid} hover:bg-panel max-[719px]:min-h-10`}>
        {line}
        <span aria-hidden="true" className="font-sans text-[11px] text-ink-muted">
          {open ? "▴" : "▾"}
        </span>
      </Button>
      {open && changes && (
        <ul className="grid grid-cols-2 gap-x-6 gap-y-0.5 pb-2 pl-4 text-[14.5px] min-[560px]:grid-cols-3">
          {changes.map((c) => (
            <li key={c.name} className="flex justify-between gap-2">
              <span className="min-w-0">{c.name}</span>
              <span className="whitespace-nowrap">
                <FromTo change={c} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {open && names && <p className="pb-2 pl-4 text-[14.5px] leading-snug">{names.join(", ")}</p>}
    </li>
  );
}
