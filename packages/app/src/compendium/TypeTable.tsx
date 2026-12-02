// The lists of the seven types that are tables (ORC-394, docs/design/compendium.md "The lists of the types"), in the
// list frame. The spells table is ORC-393.

import { Table, type TableColumn } from "@orc-alchemy/ui";
import { Link } from "react-router";
import type { CompendiumIndex, CompendiumItem, CompendiumType, ListFields, TypeWord } from "./index.ts";
import { ListFrame } from "./ListFrame.tsx";
import { entryPath, type ListSort, sortItems, sortPart, sortValue, sourceName } from "./list.ts";

/** The types that this module draws. */
type TableType = Exclude<TypeWord, "classes" | "spells">;

type Column = TableColumn<CompendiumItem>;

const name: Column = {
  key: "name",
  heading: "Name",
  sortable: true,
  cell: (item) => (
    <Link to={entryPath(item)} className="underline">
      {item.name}
    </Link>
  ),
};
const source = (hideNarrow?: boolean): Column => ({ key: "source", heading: "Source", sortable: true, hideNarrow, cell: (item) => sourceName(item.source) });
const text = (key: keyof ListFields, heading: string, hideNarrow?: boolean): Column => ({ key, heading, hideNarrow, cell: (item) => item[key] });

/** The columns of each table, in order. A column with hideNarrow does not show at 390. */
function columns(type: TableType, index: CompendiumIndex): Column[] {
  const relation = (key: "class" | "race", heading: string, hideNarrow?: boolean): Column => ({
    key,
    heading,
    sortable: true,
    hideNarrow,
    cell: sortValue(index, key),
  });
  switch (type) {
    case "subclasses":
      return [name, relation("class", "Class"), source(true)];
    case "races":
      return [name, text("abilityScores", "Ability scores", true), text("size", "Size", true), text("speed", "Speed", true), source()];
    case "subraces":
      return [name, relation("race", "Race"), text("abilityScores", "Ability scores", true), source(true)];
    case "backgrounds":
      return [name, text("skills", "Skills", true), source()];
    case "feats":
    case "invocations":
      return [name, text("prerequisite", "Prerequisite", true), source()];
    case "boons":
      return [name, source()];
  }
}

/** The `sort` part of each table: the words of its columns that sort. Each object stays the same, as the frame asks. */
const PARTS = Object.fromEntries(
  (["subclasses", "races", "subraces", "backgrounds", "feats", "invocations", "boons"] as const).map((type) => [
    type,
    { sort: sortPart(["name", ...(type === "subclasses" ? ["class"] : type === "subraces" ? ["race"] : []), "source"]) },
  ]),
) as Record<TableType, { sort: ReturnType<typeof sortPart> }>;

const tableSort = ({ column, reverse }: ListSort) => ({ column, direction: reverse ? ("descending" as const) : ("ascending" as const) });

/**
 * The list of a type that is a table, not the classes or the spells: the frame, and the table of the items that agree
 * with the filters, in the order of the sort.
 */
export function TypeTable({ type, index }: { type: CompendiumType; index: CompendiumIndex | undefined }) {
  const word = type.word as TableType;
  return (
    <ListFrame type={type} index={index} parts={PARTS[word]}>
      {(rows, { sort }, set) => (
        <Table
          aria-label={type.name}
          columns={columns(word, index!)}
          rows={sortItems(rows, sort, sortValue(index!, sort.column))}
          rowKey={entryPath}
          sort={tableSort(sort)}
          onSort={({ column, direction }) => set({ sort: { column, reverse: direction === "descending" } })}
        />
      )}
    </ListFrame>
  );
}
