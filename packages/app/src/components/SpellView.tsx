// The spell view (ORC-284, docs/design/spells-panel.md "The spell view"):
// the text of one spell from its record. It knows nothing of the Spells
// panel, so the Compendium can use its facts and its text too (the spell
// entry, ORC-399). The owner gives a line
// under the name block, for example the prepare line of the panel, and can
// give a control beside the spell name, for example the Cast control of the
// panel (ORC-320).
import { Label } from "@orc-alchemy/ui";
import { type ReactNode, useId } from "react";
import type { SpellRecord, SpellRecordResult } from "../engine/spell-records.ts";
import { castNoteLine, componentsLine, descriptionParts, durationParts, levelLine } from "../engine/spell-text.ts";
import { BoxTag } from "./BoxTag.tsx";

export type SpellViewProps = {
  /** The name to show when there is no record, or the name of the record is empty: the name that the app makes from the key. */
  name: string;
  /** The record from the spell lookup; undefined when the spell has none. */
  spell: SpellRecordResult | undefined;
  /** The cast note of the known spell, for example "at will". */
  castNote?: string | null;
  /** The owner's line, under the name block and above the facts. */
  children?: ReactNode;
  /**
   * The owner's control, beside the name block on the right. When the name block is too narrow, it goes under the
   * name. Without it, the name block is as it was.
   */
  control?: ReactNode;
};

/** A fact in a `dl`: its label in Inter caps above its value. `wide` makes it take the full width of a grid. */
export function Fact({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-full" : ""}`}>
      <dt>
        <Label>{label}</Label>
      </dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/** A small line of the name block. */
const smallLine = "mt-1.5 font-sans text-[12.5px] text-ink-muted";

/**
 * One spell: the name, the level line with the Ritual tag, "From {pack}"
 * for a pack spell, the cast note, the owner's line, the facts and the
 * description. A field with no value has no line. With no record, the view
 * shows the name, the cast note, the owner's line and "The app has no text
 * for this spell." The view is a region named by the spell name.
 */
export function SpellView({ name, spell, castNote, children, control }: SpellViewProps) {
  const headingId = useId();
  const record = spell?.record;
  const hasFacts = hasSpellFacts(record);
  const note = castNoteLine(castNote);
  const nameBlock = (
    <>
      <h3 id={headingId} className="text-[26px] leading-[1.15] font-semibold text-balance break-words">
        {/* A pack record can have an empty name; the name from the owner then shows. */}
        {record?.name || name}
      </h3>
      {record && (
        <p className="mt-0.5 italic">
          {levelLine(record)}
          {record.ritual && <BoxTag className="ml-2">Ritual</BoxTag>}
        </p>
      )}
      {spell && spell.from !== "SRD" && <p className={smallLine}>From {spell.from.pack}</p>}
      {note && <p className={smallLine}>{note}</p>}
    </>
  );
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      {control ? (
        // The name block and the control: the control is on the right, or under the name when the space is too narrow.
        <div data-name-block className="flex flex-wrap items-start justify-between gap-x-[18px] gap-y-2.5">
          <div className="min-w-[12rem] flex-1">{nameBlock}</div>
          {control}
        </div>
      ) : (
        nameBlock
      )}
      {children && <div className="mt-2.5">{children}</div>}
      {record === undefined && <p className="mt-3">The app has no text for this spell.</p>}
      <SpellFacts record={record} />
      <SpellText record={record} className={`max-w-[56ch] [text-wrap:pretty] ${hasFacts ? "" : "mt-3"}`} />
    </section>
  );
}

/** Whether the record has a fact: a casting time, a range, a duration or a component. */
const hasSpellFacts = (record: SpellRecord | undefined) =>
  Boolean(record?.["casting-time"] || record?.range || record?.duration || componentsLine(record?.components));

/**
 * The facts of a spell in a grid between two rules: Casting time, Range, Duration with its Concentration tag, and
 * Components with the material text. A field with no value has no fact, and a spell with none has no grid.
 */
export function SpellFacts({ record }: { record: SpellRecord | undefined }) {
  if (!hasSpellFacts(record)) return null;
  const components = componentsLine(record?.components);
  const duration = record?.duration ? durationParts(record.duration) : null;
  // Three short facts go in one row where the box has the width, so no cell is empty (ORC-414). The components with
  // a long material text have a row of their own, so they do not count. The grid has at most three tracks, each a
  // third of the box without the two gaps, and two tracks where a third is less than 8.5rem.
  const threeInRow = [record?.["casting-time"], record?.range, duration, components && !components.wide].filter(Boolean).length === 3;
  return (
    <dl
      className={`my-3 grid gap-x-[18px] gap-y-2 border-y border-rule-strong py-2.5 ${threeInRow ? "grid-cols-[repeat(auto-fit,minmax(max(8.5rem,calc((100%_-_36px)/3)),1fr))]" : "grid-cols-2"}`}
    >
      {record?.["casting-time"] && <Fact label="Casting time">{record["casting-time"]}</Fact>}
      {record?.range && <Fact label="Range">{record.range}</Fact>}
      {duration && (
        <Fact label="Duration">
          {duration.concentration && <BoxTag>Concentration</BoxTag>}
          {duration.concentration && duration.rest && " "}
          {duration.rest}
        </Fact>
      )}
      {components && (
        <Fact label="Components" wide={components.wide}>
          {components.text}
        </Fact>
      )}
    </dl>
  );
}

/** The description of a spell as paragraphs, with its "At Higher Levels" part apart. Nothing when the record has no description. */
export function SpellText({ record, className = "" }: { record: SpellRecord | undefined; className?: string }) {
  const text = record?.description ? descriptionParts(record.description) : null;
  if (text === null) return null;
  return (
    <div className={className}>
      {text.paragraphs.map((paragraph, i) => (
        <Paragraph key={i} first={i === 0} text={paragraph} />
      ))}
      {text.higherLevels && (
        <div className="mt-[0.8em] border-t border-rule pt-[0.7em]">
          <p>
            <b className="font-semibold">At Higher Levels.</b> {text.higherLevels[0]}
          </p>
          {text.higherLevels.slice(1).map((paragraph, i) => (
            <Paragraph key={i} first={false} text={paragraph} />
          ))}
        </div>
      )}
    </div>
  );
}

/** A paragraph of the description. A line that starts with a bullet hangs it in the margin. */
function Paragraph({ text, first }: { text: string; first: boolean }) {
  const bullet = text.startsWith("•");
  return <p className={`${first ? "" : "mt-[0.55em]"} ${bullet ? "-indent-[1.1em] pl-[1.1em]" : ""}`}>{text}</p>;
}
