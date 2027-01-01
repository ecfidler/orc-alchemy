// The list of the popup that picks a form (ORC-657, docs/design/wild-shape.md "The list of forms" and "Choose forms"): the
// search field, the menu of the creature types of a source that gives more than beasts, the three movement buttons, then a
// group for each challenge rating.
//
// As the list of the Spells panel (SpellList.tsx), it is a list of buttons with a roving tabindex, under real headings. In
// check mode a row has the checkbox "Seen" at its left, beside the button and not in it, and Space on the row changes it.
import { ChevronButton, Label, ListRow, Select, type SelectOption, Toggle } from "@orc-alchemy/ui";
import { type RefObject, useId, useRef } from "react";
import { type FormGroup, type FormHeading, type FormPart, type FormQuery, type FormRow, isSearching, MOVEMENTS, movementsOf } from "../forms/form-groups.ts";
import type { SeenForm } from "../forms/seen-forms.ts";
import { BoxTag } from "./BoxTag.tsx";
import { ListSearch, type RowBox, RowCheckbox, rowMoves, spaceOnBox } from "./list-parts.tsx";

/** The attribute that marks a row button, with the key of its creature. */
export const FORM_ROW = "data-form-row";
/** The attribute that marks a row button, with the name of its creature. */
const ROW_NAME = "data-form-name";

/** The texts of the list. */
export const NO_FORMS = "No forms found.";
const NO_SEEN_FORMS = 'This character has no seen forms. Select "Choose forms" to check the creatures that they have seen.';

/** What the rows share. */
interface RowProps {
  /** The key of the form in the panel, or null. */
  selected: string | null;
  /** The key of the row that is the Tab stop of the list. */
  tabStop: string | null;
  /** The user clicks a row, or presses Enter on it. */
  onPick: (form: SeenForm) => void;
  /** A row gets the focus. */
  onFocusRow: (form: SeenForm) => void;
  /** The box of a row in check mode. */
  boxOf?: (form: SeenForm) => RowBox;
}

export interface FormListProps extends RowProps {
  groups: readonly FormGroup[];
  /** True outside check mode when no form of the list is a seen one: a text then says what to do. */
  noSeen: boolean;
  query: FormQuery;
  onQueryChange: (query: FormQuery) => void;
  /** The options of the menu "Creature type"; without them there is no menu. */
  types?: readonly SelectOption<string | null>[];
  /** The ids of the open groups, of those that close. */
  opened: readonly string[];
  onOpenedChange: (opened: readonly string[]) => void;
}

export function FormList({ groups, noSeen, query, onQueryChange, types, opened, onOpenedChange, ...rows }: FormListProps) {
  const rowsBox = useRef<HTMLDivElement>(null);
  const searching = isSearching(query);
  return (
    <>
      <ListSearch
        label="Search forms"
        mark="data-form-search"
        query={query.text}
        onQueryChange={(text) => onQueryChange({ ...query, text })}
        rows={rowsBox}
        rowAttribute={FORM_ROW}
      />
      {types && (
        <Select
          aria-label="Creature type"
          value={query.type}
          options={types}
          onValueChange={(type) => onQueryChange({ ...query, type })}
          className="mt-1.5 w-full max-[719px]:min-h-10"
        />
      )}
      <MovementButtons query={query} onQueryChange={onQueryChange} />
      {searching && groups.length === 0 && <p className="py-3 [text-wrap:pretty]">{NO_FORMS}</p>}
      <Groups box={rowsBox} groups={groups} searching={searching} opened={opened} onOpenedChange={onOpenedChange} {...rows} />
      {/* Under the forms of a circle, which show with no seen form. */}
      {noSeen && <p className="py-3 [text-wrap:pretty]">{NO_SEEN_FORMS}</p>}
    </>
  );
}

/** "Climbs", "Flies" and "Swims": two pressed buttons show only the forms that do both. */
const MovementButtons = ({ query, onQueryChange }: Pick<FormListProps, "query" | "onQueryChange">) => (
  <div className="flex flex-wrap items-center gap-1.5 pt-1.5 pb-1">
    {MOVEMENTS.map((word) => (
      <Toggle
        key={word}
        pressed={query.movements.includes(word)}
        onPressedChange={(on) => onQueryChange({ ...query, movements: on ? [...query.movements, word] : query.movements.filter((other) => other !== word) })}
        className="max-[719px]:min-h-10"
      >
        {word}
      </Toggle>
    ))}
  </div>
);

function Groups({
  box,
  groups,
  searching,
  opened,
  onOpenedChange,
  ...rows
}: RowProps & Pick<FormListProps, "groups" | "opened" | "onOpenedChange"> & { box: RefObject<HTMLDivElement>; searching: boolean }) {
  return (
    <div ref={box} onKeyDown={rowMoves(FORM_ROW, ROW_NAME)}>
      {groups.map((group) => (
        <Group
          key={group.id}
          group={group}
          // A search opens each group, so there is nothing to close.
          open={!group.closes || searching || opened.includes(group.id)}
          onOpenChange={
            group.closes && !searching ? (open) => onOpenedChange(open ? [...opened, group.id] : opened.filter((id) => id !== group.id)) : undefined
          }
          {...rows}
        />
      ))}
    </div>
  );
}

/** The text of a heading. A text that is not words has a name. */
const HeadingText = ({ heading: { text, name } }: { heading: FormHeading }) =>
  name === undefined ? (
    text
  ) : (
    <span role="img" aria-label={name}>
      {text}
    </span>
  );

/** A group: its heading, which sticks at the top of the list while the group scrolls, and its parts. With `onOpenChange` the heading has a chevron. */
function Group({ group, open, onOpenChange, ...rows }: RowProps & { group: FormGroup; open: boolean; onOpenChange?: (open: boolean) => void }) {
  const id = useId();
  const heading = (
    <span className={`leading-[1.2] font-semibold ${group.closes ? "text-lg" : "text-xl"}`}>
      <HeadingText heading={group.heading} />
    </span>
  );
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id} className="sticky top-0 z-[2] border-b-[1.5px] border-ink bg-paper pt-3.5 pb-[5px] max-[719px]:[&_.ui-chevron-button]:min-h-10">
        {onOpenChange ? (
          <ChevronButton name={group.heading.name ?? group.heading.text} open={open} onOpenChange={onOpenChange}>
            {heading}
          </ChevronButton>
        ) : (
          heading
        )}
      </h3>
      {open && group.parts.map((part) => <Part key={part.id} part={part} {...rows} />)}
    </div>
  );
}

/** The rows of a part, under its own small heading when the group has more than one. */
function Part({ part, ...rows }: RowProps & { part: FormPart }) {
  const id = useId();
  const list = (
    // role="list": without bullets, Safari does not name a ul as a list.
    <ul role="list">
      {part.rows.map((row) => (
        <Row key={row.key} row={row} {...rows} />
      ))}
    </ul>
  );
  if (!part.heading) return list;
  return (
    <div role="group" aria-labelledby={id}>
      <h4 id={id} className="border-b border-rule pt-2.5 pb-1">
        <Label>
          <HeadingText heading={part.heading} />
        </Label>
      </h4>
      {list}
    </div>
  );
}

/**
 * A row: the name, then a tag for each way to move. The name for a screen reader has the tags, and in check mode the state
 * of the box: "Giant Eagle, Flies, not seen". A form of a druid circle has no box. A creature that is not in the content has a muted name that says so.
 */
function Row({ row, selected, tabStop, onPick, onFocusRow, boxOf }: RowProps & { row: FormRow }) {
  const { key, name, creature, ofCircle } = row;
  const box = ofCircle ? undefined : boxOf?.(row);
  const current = key === selected;
  const text = creature ? name : `${name} (not in your content)`;
  const tags = creature ? movementsOf(creature.record) : [];
  const state = box && (box.checked ? "seen" : "not seen");
  return (
    <li className={box ? "relative" : undefined}>
      {box && <RowCheckbox box={box} tall />}
      <ListRow
        currentLook="tint"
        {...{ [FORM_ROW]: key, [ROW_NAME]: name }}
        tabIndex={key === tabStop ? 0 : -1}
        aria-current={current ? "true" : undefined}
        aria-label={[text, ...tags, state].filter(Boolean).join(", ")}
        onClick={() => onPick(row)}
        onFocus={() => onFocusRow(row)}
        {...spaceOnBox(box)}
        className={`gap-x-2 py-[5px] pr-1.5 max-[719px]:min-h-10 ${box ? "pl-[30px]" : "pl-1.5"}`}
      >
        <span className={`min-w-0 [overflow-wrap:anywhere] ${creature ? "" : "text-ink-muted"} ${current ? "font-semibold" : ""}`}>{text}</span>
        {tags.length > 0 && (
          <span aria-hidden="true" className="flex gap-1">
            {tags.map((tag) => (
              <BoxTag key={tag}>{tag}</BoxTag>
            ))}
          </span>
        )}
      </ListRow>
    </li>
  );
}
