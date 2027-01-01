// The lists of the types that are tables (ORC-394, ORC-566, ORC-567, docs/design/compendium.md "The lists of the
// types"), in the list frame. The spells table is ORC-393. The subclasses and the pact boons have no list, and the races
// list shows the subraces under their races (ORC-404).

import { FieldLabel, Label, Select, Table, type TableColumn } from "@orc-alchemy/ui";
import { Fragment, type ReactNode, useId, useMemo } from "react";
import { Link, useLocation } from "react-router";
import { NO_VALUE } from "../items/weight-cost.ts";
import type { FromList } from "./Entry.tsx";
import type { CompendiumIndex, CompendiumItem, CompendiumType, ListFields, TypeWord } from "./index.ts";
import { gearCategories, type ItemColumns, magicRarities, magicTypes, type Option } from "./item-types.ts";
import { ListFrame, type Setter } from "./ListFrame.tsx";
import {
  type AddressParts,
  type AddressValues,
  entryPath,
  type Families,
  FIRST_ORDER,
  itemId,
  plural,
  sortFamilies,
  sortItems,
  sortPart,
  sortValue,
  sourceName,
  tableSort,
  wordPart,
  wordsPart,
} from "./list.ts";
import { ChipFilter, FilterMenu, YesNo } from "./list-filters.tsx";
import { challengeText, creatureTypes, MOVEMENT_OPTIONS, monsterAddressParts, monsterAgrees, ratingOptions, SIZE_OPTIONS, typeText } from "./monster-list.ts";

/** The types that this module draws. */
type TableType = Exclude<TypeWord, "classes" | "spells" | "subclasses" | "subraces" | "boons">;

type Column = TableColumn<CompendiumItem>;

/**
 * The link to the entry of an item. It gives the entry the address of the list, so that the link back returns to it. The
 * name can break after a slash, so that a name such as "Antipathy/Sympathy" does not make a narrow table too wide (ORC-415).
 */
export function EntryLink({ item }: { item: CompendiumItem }) {
  const { pathname, search } = useLocation();
  return (
    <Link to={entryPath(item)} state={{ list: pathname + search } satisfies FromList} className="underline">
      {item.name.split("/").map((part, i) =>
        i === 0 ? (
          part
        ) : (
          <Fragment key={i}>
            /<wbr />
            {part}
          </Fragment>
        ),
      )}
    </Link>
  );
}
const link = (item: CompendiumItem) => <EntryLink item={item} />;
const name: Column = { key: "name", heading: "Name", sortable: true, cell: link };
/**
 * The name of a row of the races list: a subrace has the label "Subrace" after its name, and an indent when its race
 * is in the list. A subrace with no race there is a row after all races, so an indent would put it under the wrong race.
 */
const raceName = (families: Families): Column => ({
  ...name,
  cell: (item) =>
    families.isChild(item) ? (
      <span className={`flex flex-wrap items-baseline gap-x-2 ${families.parentOf(item) ? "pl-6" : ""}`}>
        {link(item)}
        <Label>Subrace</Label>
      </span>
    ) : (
      link(item)
    ),
});
const source = (hideNarrow?: boolean): Column => ({ key: "source", heading: "Source", sortable: true, hideNarrow, cell: (item) => sourceName(item.source) });
const text = (key: keyof ListFields, heading: string, hideNarrow?: boolean): Column => ({ key, heading, hideNarrow, cell: (item) => item[key] });
/** A column of an item type: a dash for an item that does not have the fact, as in the SRD tables. */
const itemText = (key: keyof ItemColumns, heading: string, hideNarrow?: boolean): Column => ({
  key,
  heading,
  hideNarrow,
  cell: (item) => item[key] ?? NO_VALUE,
});
const weight = itemText("weight", "Weight", true);
const cost = (hideNarrow?: boolean) => itemText("cost", "Cost", hideNarrow);

/** The columns of each table, in order. A column with hideNarrow does not show at 390. */
const COLUMNS: Record<TableType, Column[]> = {
  races: [name, text("abilityScores", "Ability scores", true), text("size", "Size", true), text("speed", "Speed", true), source()],
  backgrounds: [name, text("skills", "Skills", true), source()],
  feats: [name, text("prerequisite", "Prerequisite", true), source()],
  invocations: [name, text("prerequisite", "Prerequisite", true), source()],
  weapons: [
    name,
    itemText("subtype", "Type", true),
    itemText("damage", "Damage"),
    itemText("properties", "Properties", true),
    weight,
    cost(true),
    source(true),
  ],
  armor: [
    name,
    itemText("subtype", "Type", true),
    itemText("armorClass", "Armor Class"),
    itemText("strength", "Strength", true),
    itemText("stealth", "Stealth", true),
    weight,
    cost(true),
    source(true),
  ],
  gear: [name, itemText("category", "Category", true), weight, cost(), source(true)],
  // A homebrew item can have no type and no rarity: the cell is empty, as for a field that a pack does not give.
  "magic-items": [name, text("subtype", "Type", true), text("rarity", "Rarity"), text("attunement", "Attunement", true), source(true)],
  // A homebrew monster can have no challenge rating, no type and no size.
  monsters: [
    name,
    { key: "cr", heading: "Challenge rating", sortable: true, cell: challengeText },
    { key: "type", heading: "Type", hideNarrow: true, cell: typeText },
    text("size", "Size", true),
    source(true),
  ],
};

/** The types whose first order is not the order by name: the items have a place in the order of the SRD table. */
const SRD_ORDER: ReadonlySet<TypeWord> = new Set(["weapons", "armor"]);

const wordsOf = (options: Option[]) => wordsPart(options.map(([word]) => word));

const oneOf = (picked: readonly string[], word: string | undefined) => picked.length === 0 || (word !== undefined && picked.includes(word));

const FILTER_ROW = "mt-4 flex flex-wrap items-center gap-x-4 gap-y-2";

/** The filters of a table: their parts of the address, whether an item agrees with them, and the filter row. */
interface Filters<P extends AddressParts = AddressParts> {
  parts: P;
  agrees(item: CompendiumItem, address: AddressValues<P>): boolean;
  row(address: AddressValues<P>, set: Setter<P>): ReactNode;
}

/** Filters of any parts, whose types agree inside `filters`. */
const filtersOf = <P extends AddressParts>(filters: Filters<P>) => filters as unknown as Filters;

/** The filters of each table that has them, from the items of the type; with no item while the index loads. */
const FILTERS: Partial<Record<TableType, (items: readonly CompendiumItem[]) => Filters>> = {
  gear(items) {
    const categories = gearCategories(items);
    return filtersOf({
      parts: { category: wordsOf(categories) },
      agrees: (item, { category }) => oneOf(category, item.categoryWord),
      row: ({ category }, set) => (
        <div className={FILTER_ROW}>
          <FilterMenu name="Category" items={categories} values={category} onValuesChange={(values) => set({ category: values })} className="min-w-42" />
        </div>
      ),
    });
  },
  "magic-items"(items) {
    const [rarities, types] = [magicRarities(items), magicTypes(items)];
    return filtersOf({
      parts: { rarity: wordsOf(rarities), type: wordsOf(types), attunement: wordPart(["yes", "no"]) },
      agrees: (item, { rarity, type, attunement }) =>
        oneOf(rarity, item.rarityWord) && oneOf(type, item.typeWord) && (attunement === "" || item.attunementWord === attunement),
      row: ({ rarity, type, attunement }, set) => (
        // At 390 the menu and the radios each have a line: with one line, the count of the menu would move the radios.
        <div className={FILTER_ROW}>
          <ChipFilter name="Rarity" items={rarities} values={rarity} onValuesChange={(values) => set({ rarity: values })} />
          <FilterMenu name="Type" items={types} values={type} onValuesChange={(values) => set({ type: values })} className="min-w-32" />
          <YesNo name="Attunement" value={attunement} onValueChange={(value) => set({ attunement: value })} inline />
        </div>
      ),
    });
  },
  monsters(items) {
    const [ratings, types] = [ratingOptions(items), creatureTypes(items)];
    return filtersOf({
      parts: monsterAddressParts(items),
      agrees: monsterAgrees,
      row: (address, set) => (
        // At 390 the ratings, the two menus, and the movement each have a line, so that the count of a menu moves nothing.
        <div className={FILTER_ROW}>
          <RatingFilter options={ratings} from={address["cr-from"]} to={address["cr-to"]} onChange={set} />
          <div className="flex w-full gap-4 sm:w-auto">
            <FilterMenu name="Type" items={types} values={address.type} onValuesChange={(type) => set({ type })} className="min-w-34" />
            <FilterMenu name="Size" items={SIZE_OPTIONS} values={address.size} onValuesChange={(size) => set({ size })} className="min-w-32" />
          </div>
          <ChipFilter name="Movement" items={MOVEMENT_OPTIONS} values={address.movement} onValuesChange={(movement) => set({ movement })} />
        </div>
      ),
    });
  },
};

/** The menus From and To of the monsters list, under one name. */
function RatingFilter({
  options,
  from,
  to,
  onChange,
}: {
  options: Option[];
  from: string;
  to: string;
  onChange: (change: { "cr-from"?: string; "cr-to"?: string }) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 sm:w-auto">
      <span id={id} className="w-full sm:w-auto">
        <Label>Challenge rating</Label>
      </span>
      <FieldLabel label="From" className="flex items-center gap-1.5">
        <Select value={from} options={options} onValueChange={(value) => onChange({ "cr-from": value })} className="w-20" />
      </FieldLabel>
      <FieldLabel label="To" className="flex items-center gap-1.5">
        <Select value={to} options={options} onValueChange={(value) => onChange({ "cr-to": value })} className="w-20" />
      </FieldLabel>
    </div>
  );
}

/** The count line of the races list: the races, then the subraces, such as "9 races, 4 subraces". */
function raceCount(rows: readonly CompendiumItem[]) {
  const subraces = rows.filter((row) => row.type === "subraces").length;
  return `${plural(rows.length - subraces, "race", "races")}, ${plural(subraces, "subrace", "subraces")}`;
}

/**
 * The list of a type that is a table, not the classes or the spells: the frame, and the table of the items that agree
 * with the filters, in the order of the sort. The races list has the subraces also: each one is the row under the race
 * that a character gets for its key, and a filter or a sort does not put the two apart. The gear list, the
 * magic items list and the monsters list have a filter row.
 */
export function TypeTable({ type, index }: { type: CompendiumType; index: CompendiumIndex | undefined }) {
  const word = type.word as TableType;
  const family = useMemo(() => {
    if (word !== "races" || index === undefined) return undefined;
    const families: Families = {
      isChild: (item) => item.type === "subraces",
      parentOf: (subrace) => (subrace.race === undefined ? undefined : index.itemFor("races", subrace.race)),
    };
    const columns = [raceName(families), ...COLUMNS.races.slice(1)];
    return { columns, frame: { items: [...index.items("races"), ...index.items("subraces")], families, count: raceCount } };
  }, [word, index]);
  const filters = useMemo(() => FILTERS[word]?.(index?.items(word) ?? []), [word, index]);
  // The frame asks for parts that stay the same between renders.
  const parts = useMemo(
    () => ({
      sort: sortPart(
        COLUMNS[word].filter(({ sortable }) => sortable).map(({ key }) => key),
        SRD_ORDER.has(word) ? FIRST_ORDER : "name",
      ),
      ...filters?.parts,
    }),
    [word, filters],
  );
  return (
    <ListFrame type={type} index={index} parts={parts} filter={filters?.agrees} filterRow={filters?.row} {...family?.frame}>
      {(rows, { sort }, set) => (
        <Table
          aria-label={type.name}
          columns={family?.columns ?? COLUMNS[word]}
          rows={family ? sortFamilies(rows, sort, sortValue(sort.column), family.frame.families) : sortItems(rows, sort, sortValue(sort.column))}
          rowKey={itemId}
          sort={tableSort(sort)}
          onSort={({ column, direction }) => set({ sort: { column, reverse: direction === "descending" } })}
        />
      )}
    </ListFrame>
  );
}
