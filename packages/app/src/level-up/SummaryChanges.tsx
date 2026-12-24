// The list of the Summary (docs/design/level-up.md, "The Summary"): what the level changes on the sheet, in one column of
// groups. It is built while the page Summary is open only, because each sheet takes time ("Speed").
// SummaryFeatures.tsx has the features.
import { Button } from "@orc-alchemy/ui";
import { type ReactNode, useId, useMemo, useState } from "react";
import { type LevelTexts, loadLevelTexts } from "../compendium/option-text.ts";
import { useLoaded } from "../compendium/use-loaded.ts";
import { engine } from "../engine/engine.ts";
import { levelUpChanges } from "../engine/level-up-end.ts";
import { replacedPicks } from "../engine/level-up-replacement.ts";
import type { SheetChanges } from "../engine/sheet-changes.ts";
import type { NumberLine, ValueChange } from "../engine/sheet-changes-numbers.ts";
import type { Replaced, SpellLine } from "../engine/sheet-changes-spells.ts";
import { useSheetContent } from "../engine/sheet-content.ts";
import { useBuilderContent } from "../state/builder-character.tsx";
import { useSpellLookup } from "../state/spell-records.ts";
import { FromTo } from "./FromTo.tsx";
import type { LevelUpFrame } from "./frame.ts";
import { NewFeatures, ScaledFeatures } from "./SummaryFeatures.tsx";
import { SummaryGroup } from "./SummaryGroup.tsx";

/** What changes from the sheet of the open character to the sheet that the end of the popup gives. */
function useSheetChanges({ before, after }: LevelUpFrame, replaced: Replaced[]): SheetChanges {
  const sheetContent = useSheetContent(after.built, useBuilderContent());
  const lookup = useSpellLookup();
  return useMemo(() => levelUpChanges(engine(), before, after, sheetContent, lookup, replaced), [before, after, sheetContent, lookup, replaced]);
}

/** The list. It shows when the texts of the features are there, so that no group moves the others down. */
export function SummaryChanges({ frame }: { frame: LevelUpFrame }) {
  const { value: texts } = useLoaded(`level-up/${frame.classKey}`, () => loadLevelTexts(frame.classKey));
  return texts && <Changes frame={frame} texts={texts} />;
}

function Changes({ frame, texts }: { frame: LevelUpFrame; texts: LevelTexts }) {
  const { after, replacements } = frame;
  const replaced = useMemo(() => replacedPicks(after.steps, replacements), [after.steps, replacements]);
  const { newFeatures, scaledFeatures, spells, numbers, proficiencies } = useSheetChanges(frame, replaced);
  return (
    <>
      <NewFeatures frame={frame} sheetFeatures={newFeatures} texts={texts} />
      <ScaledFeatures features={scaledFeatures} />
      <Lines title="Spells and slots">
        {spells.map((line, i) => (
          // Two classes can each have the line "Spells you can prepare".
          <SpellRow key={`${line.label} ${i}`} line={line} />
        ))}
      </Lines>
      <Lines title="Numbers">
        {numbers.map((line) => (
          <NumberRow key={line.label} line={line} />
        ))}
      </Lines>
      <Lines title="Proficiencies">
        {proficiencies.map(({ label, names }) => (
          <Row key={label} label={label}>
            {names.join(", ")}
          </Row>
        ))}
      </Lines>
    </>
  );
}

/** A group of lines. */
function Lines({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <SummaryGroup title={title} isEmpty={children.length === 0}>
      <ul className="divide-y divide-rule">{children}</ul>
    </SummaryGroup>
  );
}

const ROW = "grid w-full grid-cols-[minmax(0,auto)_minmax(0,1fr)_14px] items-baseline gap-x-3 py-1.5 text-left text-[15.5px] leading-snug";

/** A line of the list: its label, and its text at the right. With `more`, the line is a button that opens `more` under it. */
function Row({ label, more, children }: { label: string; more?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const moreId = useId();
  const line = (
    <>
      <span>{label}</span>
      {/* The space is for a screen reader and a copied text. */}
      <span className="text-right"> {children}</span>
    </>
  );
  if (more === undefined) return <li className={ROW}>{line}</li>;
  return (
    <li>
      <Button
        variant="bare"
        aria-expanded={open}
        aria-controls={open ? moreId : undefined}
        onClick={() => setOpen(!open)}
        className={`${ROW} content-center hover:bg-panel max-[719px]:min-h-10`}
      >
        {line}
        <span aria-hidden="true" className="font-sans text-[11px] text-ink-muted">
          {open ? "▴" : "▾"}
        </span>
      </Button>
      {open && (
        // At the right it ends where the text of the line ends, before the mark.
        <div id={moreId} className="pt-0.5 pr-[26px] pb-2 pl-4 text-[14.5px]">
          {more}
        </div>
      )}
    </li>
  );
}

/** What a line with more than one change says: "18 scores increased", or "3 values changed" when one of them does not rise. */
const countText = ({ counted, changes }: NumberLine) =>
  counted !== null && changes.every((change) => change.direction === "up") ? `${changes.length} ${counted} increased` : `${changes.length} values changed`;

/** A line with one change: "Hit point maximum 31 → 38", "Ability scores Charisma 16 (+3) → 18 (+4)". */
function ChangeRow({ label, change }: { label: string; change: ValueChange }) {
  return (
    <Row label={label}>
      {change.name !== null && `${change.name} `}
      <FromTo from={change.old} to={change.new} />
    </Row>
  );
}

/** A line of spells: their names, how many there are with the names after a click, or a value that changes. */
function SpellRow({ line }: { line: SpellLine }) {
  if (line.kind === "value") return <ChangeRow label={line.label} change={line.change} />;
  const names = line.spells.map((spell) => spell.name).join(", ");
  if (line.kind === "names") return <Row label={line.label}>{names}</Row>;
  return (
    <Row label={line.label} more={names}>
      {line.spells.length} {line.spells.length === 1 ? "spell" : "spells"}
    </Row>
  );
}

/** A kind of number: its one change, or how many changes it has, and each of them after a click. */
function NumberRow({ line }: { line: NumberLine }) {
  const { label, changes } = line;
  if (changes.length === 1) return <ChangeRow label={label} change={changes[0]} />;
  return (
    <Row label={label} more={<Values changes={changes} />}>
      {countText(line)}
    </Row>
  );
}

/** Longer than a bonus with the name of a skill, such as a damage or an ability score. */
const isLong = ({ old, new: now }: ValueChange) => (old ?? "").length + now.length > 8;

/** Each value of an open line, with its old and its new text. Short ones, such as the skills, are in columns. */
function Values({ changes }: { changes: ValueChange[] }) {
  return (
    <ul className={`grid gap-x-6 gap-y-0.5 ${changes.some(isLong) ? "" : "min-[420px]:grid-cols-2 min-[600px]:grid-cols-3"}`}>
      {changes.map((change) => (
        <li key={change.name} className="flex justify-between gap-3">
          <span>{change.name}</span>
          <span className="text-right">
            {" "}
            <FromTo from={change.old} to={change.new} />
          </span>
        </li>
      ))}
    </ul>
  );
}
