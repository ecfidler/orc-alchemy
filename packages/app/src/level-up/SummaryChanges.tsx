// The list of the Summary (docs/design/level-up.md, "The Summary"): what the level changes on the sheet, in one column of
// groups. It is built while the page Summary is open only, because each sheet takes time ("Speed").
import { Button } from "@orc-alchemy/ui";
import { type ReactNode, useId, useMemo, useState } from "react";
import { engine } from "../engine/engine.ts";
import { levelUpEnd } from "../engine/level-up-end.ts";
import { toSheet } from "../engine/sheet.ts";
import { type SheetChanges, sheetChanges } from "../engine/sheet-changes.ts";
import type { NumberLine, ValueChange } from "../engine/sheet-changes-numbers.ts";
import { useSheetContent } from "../engine/sheet-content.ts";
import { useBuilderContent } from "../state/builder-character.tsx";
import { useSpellLookup } from "../state/spell-records.ts";
import { FromTo } from "./FromTo.tsx";
import type { LevelUpFrame } from "./frame.ts";

/** What changes from the sheet of the open character to the sheet that the end of the popup gives. */
function useSheetChanges({ before, after }: LevelUpFrame): SheetChanges {
  const sheetContent = useSheetContent(after.built, useBuilderContent());
  const lookup = useSpellLookup();
  return useMemo(
    () => sheetChanges(toSheet(before.built, before.entity, sheetContent), toSheet(after.built, levelUpEnd(engine(), before, after), sheetContent), lookup),
    [before, after, sheetContent, lookup],
  );
}

export function SummaryChanges({ frame }: { frame: LevelUpFrame }) {
  const { numbers } = useSheetChanges(frame);
  return (
    <Group title="Numbers">
      {numbers.map((line) => (
        <NumberRow key={line.label} line={line} />
      ))}
    </Group>
  );
}

/** A group of the list, with its lines. A group with no line does not show. */
function Group({ title, children }: { title: string; children: ReactNode[] }) {
  const id = useId();
  if (children.length === 0) return null;
  return (
    <section aria-labelledby={id} className="space-y-1.5">
      <h3 id={id} className="border-b border-rule-strong pb-0.5 font-sans text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
        {title}
      </h3>
      <ul className="divide-y divide-rule">{children}</ul>
    </section>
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

/** A kind of number: its one change, or how many changes it has, and each of them after a click. */
function NumberRow({ line }: { line: NumberLine }) {
  const { label, changes } = line;
  if (changes.length === 1) {
    const [change] = changes;
    return (
      <Row label={label}>
        {change.name !== null && `${change.name} `}
        <FromTo from={change.old} to={change.new} />
      </Row>
    );
  }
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
