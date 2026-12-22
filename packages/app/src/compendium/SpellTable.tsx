// The spells table (ORC-393, docs/design/compendium.md "The spells table"): the list frame with the filter row (the
// level chips, the class menu and School and components), and one table of all the spells that match the filters.

import { Button, Checkbox, Label, SmallPopup, Table, type TableColumn } from "@orc-alchemy/ui";
import { useId, useMemo, useState } from "react";
import { BoxTag } from "../components/BoxTag.tsx";
import { capitalized } from "../engine/sheet-text.ts";
import type { CompendiumIndex, CompendiumItem, CompendiumType } from "./index.ts";
import { ListFrame, type Setter } from "./ListFrame.tsx";
import { itemId, sortItems, sourceName, tableSort } from "./list.ts";
import { ChipFilter, FilterMenu, toggled, YesNo } from "./list-filters.tsx";
import {
  COMPONENTS,
  classOptions,
  componentsText,
  concentrationOf,
  LEVELS,
  levelChip,
  levelText,
  moreCount,
  SCHOOLS,
  type SpellAddress,
  schoolText,
  spellFilter,
  spellParts,
  spellSortValue,
  timeText,
  YES_NO,
} from "./spell-list.ts";
import { EntryLink } from "./TypeTable.tsx";

type Column = TableColumn<CompendiumItem>;

/** The columns, in order. A column with hideNarrow does not show at 390. */
const COLUMNS: Column[] = [
  {
    key: "name",
    heading: "Name",
    sortable: true,
    cell: (item) => (
      <>
        <EntryLink item={item} />
        {concentrationOf(item) && (
          <BoxTag label="Concentration" className="ml-1.5">
            C
          </BoxTag>
        )}
        {item.spell?.ritual && (
          <BoxTag label="Ritual" className="ml-1.5">
            R
          </BoxTag>
        )}
      </>
    ),
  },
  { key: "level", heading: "Level", sortable: true, nowrap: true, cell: levelText },
  { key: "school", heading: "School", sortable: true, cell: schoolText },
  { key: "time", heading: "Casting time", sortable: true, hideNarrow: true, nowrap: true, cell: timeText },
  { key: "range", heading: "Range", hideNarrow: true, cell: (item) => item.spell?.range },
  // A long duration wraps at 16rem, so the column does not take the spare width of a wide page (ORC-407).
  { key: "duration", heading: "Duration", hideNarrow: true, cell: (item) => <span className="block max-w-[16rem]">{item.spell?.duration}</span> },
  { key: "components", heading: "Components", hideNarrow: true, nowrap: true, cell: componentsText },
  { key: "source", heading: "Source", sortable: true, hideNarrow: true, cell: (item) => sourceName(item.source) },
];

type SetAddress = Setter<ReturnType<typeof spellParts>>;

/** The words of the two filters of School and components that have the values Any, Yes and No. */
const YES_NO_NAMES: Record<(typeof YES_NO)[number], string> = { concentration: "Concentration", ritual: "Ritual" };

/** School and components: a button with the count of its filters that are set, and a small popup with School, Components and the two Yes and No filters. */
function MoreFilters({ address, set }: { address: SpellAddress; set: SetAddress }) {
  const [open, setOpen] = useState(false);
  const schoolId = useId();
  const componentsId = useId();
  const count = moreCount(address);
  return (
    <SmallPopup
      open={open}
      onOpenChange={setOpen}
      title={count === 0 ? "School and components" : `School and components (${count} set)`}
      trigger={
        <Button variant="ghost" className="min-w-36 sm:min-w-60">
          {count === 0 ? "School and components" : `School and components (${count} set)`}
        </Button>
      }
    >
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <div role="group" aria-labelledby={schoolId} className="flex flex-col gap-1">
          <span id={schoolId}>
            <Label>School</Label>
          </span>
          {SCHOOLS.map((school) => (
            <Checkbox
              key={school}
              label={capitalized(school)}
              checked={address.school.includes(school)}
              onCheckedChange={() => set({ school: toggled(address.school, school) })}
            />
          ))}
        </div>
        <div className="flex flex-col gap-3">
          <div role="group" aria-labelledby={componentsId} className="flex flex-col gap-1">
            <span id={componentsId}>
              <Label>Components</Label>
            </span>
            {Object.entries(COMPONENTS).map(([word, component]) => (
              <Checkbox
                key={word}
                label={`${capitalized(component)} (${word.toUpperCase()})`}
                checked={address.components.includes(word)}
                onCheckedChange={() => set({ components: toggled(address.components, word) })}
              />
            ))}
          </div>
          {YES_NO.map((name) => (
            <YesNo key={name} name={YES_NO_NAMES[name]} value={address[name]} onValueChange={(value) => set({ [name]: value })} />
          ))}
        </div>
      </div>
    </SmallPopup>
  );
}

/** The level chips, as [level, label]. */
const LEVEL_CHIPS = LEVELS.map((level) => [level, levelChip(level)] as const);

/**
 * The filter row: the level chips, the class menu and School and components. From the sm width, the buttons have a
 * width that their counts do not change, so the row keeps its height and its place when a filter changes. In a narrow
 * page the two buttons have no room for those widths in one line, so each takes the width of its text and a count can
 * move School and components to the right (ORC-573, the exception of compendium.md).
 */
function FilterRow({ address, set, classes }: { address: SpellAddress; set: SetAddress; classes: [string, string][] }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <ChipFilter name="Level" items={LEVEL_CHIPS} values={address.level} onValuesChange={(level) => set({ level })} />
      <div className="flex items-center gap-2">
        <FilterMenu name="Class" items={classes} values={address.class} onValuesChange={(values) => set({ class: values })} className="min-w-26 sm:min-w-34" />
        <MoreFilters address={address} set={set} />
      </div>
    </div>
  );
}

/** The spells list: the list frame with its filter row, and the table of the spells that agree, in the order of the sort. */
export function SpellTable({ type, index }: { type: CompendiumType; index: CompendiumIndex | undefined }) {
  const classes = useMemo(() => (index === undefined ? [] : classOptions(index)), [index]);
  const parts = useMemo(() => spellParts(classes.map(([key]) => key)), [classes]);
  const filter = useMemo(() => index && spellFilter(index), [index]);
  return (
    <ListFrame
      type={type}
      index={index}
      parts={parts}
      filter={filter}
      filterRow={(address, set) => <FilterRow address={address} set={set} classes={classes} />}
    >
      {(rows, { sort }, set) => (
        <Table
          aria-label={type.name}
          stickyHead
          columns={COLUMNS}
          rows={sortItems(rows, sort, spellSortValue(sort.column))}
          rowKey={itemId}
          sort={tableSort(sort)}
          onSort={({ column, direction }) => set({ sort: { column, reverse: direction === "descending" } })}
        />
      )}
    </ListFrame>
  );
}
