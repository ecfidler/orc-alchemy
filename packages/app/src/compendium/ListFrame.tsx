// The frame of a list (ORC-394, docs/design/compendium.md "The frame of a list"): the Back button, the heading row
// with the name box and the source filter, an optional filter row, the count line, and the place of the items. The
// classes list (cards) and the spells list (a filter row and more address parts) use the same frame.

import { Button, ButtonLink, FieldLabel, Menu, Select, TextInput } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { PAGE_TITLE } from "./entry-parts.tsx";
import { type CompendiumIndex, type CompendiumItem, type CompendiumType, INVOCATIONS_CLASS } from "./index.ts";
import {
  type AddressParts,
  type AddressValues,
  entryPath,
  type Families,
  matches,
  plural,
  readAddress,
  sourceOptions,
  textPart,
  withParents,
  wordPart,
  writeAddress,
} from "./list.ts";

/**
 * The parts of a list in the query string, and a setter of some of them. A change replaces the current history item,
 * so Back leaves the list, and keeps the scroll place. A part at its default goes out of the address, and a value that
 * a part does not know reads as its default. The parts that the hook does not name stay as they are.
 */
function useAddress<P extends AddressParts>(parts: P): [AddressValues<P>, (change: Partial<AddressValues<P>>) => void] {
  const [params, setParams] = useSearchParams();
  const values = useMemo(() => readAddress(parts, params), [parts, params]);
  const set = (change: Partial<AddressValues<P>>) => setParams((current) => writeAddress(parts, current, change), { replace: true, preventScrollReset: true });
  return [values, set];
}

/**
 * The Back button of a list (ORC-404). It opens the first page of the Compendium. A list with no card there opens
 * from the entry of the Warlock, so its button opens that entry: the entry of the class that a character gets, or the
 * SRD entry while the index loads. Its text does not change when the index comes.
 */
function BackButton({ type, index }: { type: CompendiumType; index: CompendiumIndex | undefined }) {
  if (type.word !== "invocations") {
    return (
      <ButtonLink icon="left" render={<Link to="/compendium" />}>
        Back to Compendium
      </ButtonLink>
    );
  }
  const { key, name } = INVOCATIONS_CLASS;
  const to = entryPath(index?.itemFor("classes", key) ?? { type: "classes", source: "SRD", key, name });
  return (
    <ButtonLink icon="left" render={<Link to={to} />}>
      Back to {name}
    </ButtonLink>
  );
}

/**
 * The text of a box whose value `q` is in the address, and the function for a change of the box. The box keeps its own
 * text, so a key is not lost while the address changes. A change of the address from elsewhere (a link, Clear filters,
 * Back) sets the text. The name box of a list and the search box of the first page use it.
 */
export function useBoxText(q: string, write: (text: string) => void): [string, (next: string) => void] {
  const [text, setText] = useState(q);
  const written = useRef(q);
  useEffect(() => {
    if (q !== written.current) {
      written.current = q;
      setText(q);
    }
  }, [q]);
  const onText = (next: string) => {
    setText(next);
    written.current = next;
    write(next);
  };
  return [text, onText];
}

/** A value added to a list of values, or taken out of it. */
export const toggled = (values: readonly string[], value: string) => (values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);

/**
 * A filter of a filter row with some values of a list: a menu of checkboxes with the count of its values in its label,
 * such as "Class (2 set)". `className` gives a width that the count does not change, so that the row keeps its place.
 */
export function FilterMenu({
  name,
  items,
  values,
  onValuesChange,
  className,
}: {
  name: string;
  items: [value: string, label: string][];
  values: readonly string[];
  onValuesChange: (values: readonly string[]) => void;
  className: string;
}) {
  return (
    <Menu
      label={values.length === 0 ? name : `${name} (${values.length} set)`}
      title={name}
      items={items}
      checkedValues={values}
      onPick={(value) => onValuesChange(toggled(values, value))}
      size="normal"
      // The down mark of a select, so the fixed width does not read as an empty box (ORC-414).
      downMark
      className={className}
    />
  );
}

export type Setter<P extends AddressParts> = (change: Partial<AddressValues<P>>) => void;

export interface ListFrameProps<P extends AddressParts> {
  type: CompendiumType;
  /** The index, or undefined while it loads. The count line and the items show once it is there. */
  index: CompendiumIndex | undefined;
  /**
   * The parts of the address besides `q` and `source`, by name: `sort` for a table, and the parts of a filter row. Keep
   * the object the same between renders. Each part but `sort` is a filter, which "Clear filters" sets to its default.
   */
  parts?: P;
  /** Whether an item agrees with the filters of `parts`. The name box and the source filter apply before it. */
  filter?: (item: CompendiumItem, address: AddressValues<P>) => boolean;
  /**
   * The items of the list, when they are not only the items of the type: the races list has the subraces also. Keep
   * the array the same between renders. The default is the items of the type in the index.
   */
  items?: readonly CompendiumItem[];
  /** The families of the items. The parent of a child that agrees with the filters shows also. */
  families?: Families;
  /** The text of the count line for the rows. The default is the count and the word of the type, such as "12 feats". */
  count?: (rows: readonly CompendiumItem[]) => string;
  /** The filter row, under the heading row. The spells list and the gear list have one. */
  filterRow?: (address: AddressValues<P>, set: Setter<P>) => ReactNode;
  /** The items that agree with the filters, in the order of the index. There is at least one. */
  children: (rows: CompendiumItem[], address: AddressValues<P>, set: Setter<P>) => ReactNode;
}

const NO_PARTS = {};

const NO_ITEMS: readonly CompendiumItem[] = [];

export function ListFrame<P extends AddressParts = Record<never, never>>({
  type,
  index,
  parts,
  filter,
  items: given,
  families,
  count,
  filterRow,
  children,
}: ListFrameProps<P>) {
  const items = useMemo(() => given ?? index?.items(type.word) ?? NO_ITEMS, [given, index, type]);
  const options = useMemo(() => sourceOptions(items), [items]);
  const all = useMemo(
    () => ({ ...(parts ?? NO_PARTS), q: textPart, source: wordPart(options.map(([value]) => value)) }) as P & { q: typeof textPart; source: typeof textPart },
    [parts, options],
  );
  const [address, setAddress] = useAddress(all);
  const filters = Object.keys(all).filter((name) => name !== "sort");
  const filtered = filters.some((name) => all[name].write(address[name]) !== all[name].write(all[name].default));
  const clear = () => {
    setAddress(Object.fromEntries(filters.map((name) => [name, all[name].default])) as Partial<AddressValues<typeof all>>);
  };

  const [text, onText] = useBoxText(address.q, (q) => setAddress({ q } as Partial<AddressValues<typeof all>>));

  const agreed = items.filter((item) => matches(item, address.q, address.source) && (filter?.(item, address) ?? true));
  const rows = families ? withParents(items, agreed, families) : agreed;
  return (
    <>
      <BackButton type={type} index={index} />
      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h1 className={PAGE_TITLE}>{type.name}</h1>
        {/* In a narrow page the two controls share one row below the heading, so the items come sooner (ORC-409). */}
        <div className="grid w-full grid-cols-2 items-end gap-3 sm:flex sm:w-auto sm:flex-wrap">
          <FieldLabel label="Name" className="min-w-0 sm:w-56 sm:max-w-full">
            <TextInput value={text} onValueChange={onText} />
          </FieldLabel>
          <FieldLabel label="Source" className="min-w-0 sm:w-48 sm:max-w-full">
            <Select
              value={address.source}
              options={options}
              onValueChange={(source) => setAddress({ source } as Partial<AddressValues<typeof all>>)}
              className="w-full"
            />
          </FieldLabel>
        </div>
      </div>
      {filterRow?.(address, setAddress)}
      {/* The line keeps its height, so the button can come and go and nothing below moves. */}
      <div className="mt-4 flex h-8 items-center gap-4">
        <span aria-live="polite" className="text-[15px] text-ink-muted">
          {index && (count?.(rows) ?? plural(rows.length, type.one, type.many))}
        </span>
        {filtered && (
          <Button variant="link" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>
      <div className="mt-2">
        {index && (rows.length === 0 ? <p>No {type.many} match. Change the search or clear the filters.</p> : children(rows, address, setAddress))}
      </div>
    </>
  );
}
