// The lists of the four types that are tables (ORC-394, docs/design/compendium.md "The lists of the types"), in the
// list frame. The spells table is ORC-393. The subclasses and the pact boons have no list, and the races list shows the
// subraces under their races (ORC-404).

import { Table, type TableColumn } from "@orc-alchemy/ui";
import { useMemo } from "react";
import { Link } from "react-router";
import type { CompendiumIndex, CompendiumItem, CompendiumType, ListFields, TypeWord } from "./index.ts";
import { ListFrame } from "./ListFrame.tsx";
import { entryPath, type Families, type ListSort, sortFamilies, sortItems, sortPart, sortValue, sourceName } from "./list.ts";

/** The types that this module draws. */
type TableType = Exclude<TypeWord, "classes" | "spells" | "subclasses" | "subraces" | "boons">;

type Column = TableColumn<CompendiumItem>;

const link = (item: CompendiumItem) => (
  <Link to={entryPath(item)} className="underline">
    {item.name}
  </Link>
);
const name: Column = { key: "name", heading: "Name", sortable: true, cell: link };
/** The name of a row of the races list: a subrace has an indent and the label "Subrace" after its name. */
const raceName: Column = {
  ...name,
  cell: (item) =>
    item.type === "subraces" ? (
      <span className="flex flex-wrap items-baseline gap-x-2 pl-6">
        {link(item)}
        <span className="font-sans text-[10.5px] tracking-[0.08em] text-ink-muted uppercase">Subrace</span>
      </span>
    ) : (
      link(item)
    ),
};
const source = (hideNarrow?: boolean): Column => ({ key: "source", heading: "Source", sortable: true, hideNarrow, cell: (item) => sourceName(item.source) });
const text = (key: keyof ListFields, heading: string, hideNarrow?: boolean): Column => ({ key, heading, hideNarrow, cell: (item) => item[key] });

/** The columns of each table, in order. A column with hideNarrow does not show at 390. */
const COLUMNS: Record<TableType, Column[]> = {
  races: [raceName, text("abilityScores", "Ability scores", true), text("size", "Size", true), text("speed", "Speed", true), source()],
  backgrounds: [name, text("skills", "Skills", true), source()],
  feats: [name, text("prerequisite", "Prerequisite", true), source()],
  invocations: [name, text("prerequisite", "Prerequisite", true), source()],
};

/** The `sort` part of the tables: the words of the columns that sort. The object stays the same, as the frame asks. */
const PARTS = { sort: sortPart(["name", "source"]) };

const tableSort = ({ column, reverse }: ListSort) => ({ column, direction: reverse ? ("descending" as const) : ("ascending" as const) });

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The count line of the races list: the races, then the subraces, such as "9 races, 4 subraces". */
function raceCount(rows: readonly CompendiumItem[]) {
  const subraces = rows.filter((row) => row.type === "subraces").length;
  return `${plural(rows.length - subraces, "race", "races")}, ${plural(subraces, "subrace", "subraces")}`;
}

/**
 * The list of a type that is a table, not the classes or the spells: the frame, and the table of the items that agree
 * with the filters, in the order of the sort. The races list has the subraces also: each one is the row under the race
 * that a character gets for its key, and a filter or a sort does not put the two apart.
 */
export function TypeTable({ type, index }: { type: CompendiumType; index: CompendiumIndex | undefined }) {
  const word = type.word as TableType;
  const races = useMemo(() => {
    if (word !== "races" || index === undefined) return undefined;
    const families: Families = {
      isChild: (item) => item.type === "subraces",
      parentOf: (subrace) => (subrace.race === undefined ? undefined : index.itemFor("races", subrace.race)),
    };
    return { items: [...index.items("races"), ...index.items("subraces")], families, count: raceCount };
  }, [word, index]);
  return (
    <ListFrame type={type} index={index} parts={PARTS} {...races}>
      {(rows, { sort }, set) => (
        <Table
          aria-label={type.name}
          columns={COLUMNS[word]}
          rows={races ? sortFamilies(rows, sort, sortValue(sort.column), races.families) : sortItems(rows, sort, sortValue(sort.column))}
          rowKey={entryPath}
          sort={tableSort(sort)}
          onSort={({ column, direction }) => set({ sort: { column, reverse: direction === "descending" } })}
        />
      )}
    </ListFrame>
  );
}
