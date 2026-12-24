// The closed entries of the box "Features & traits" (features-and-traits.md, "Closed entries"; ORC-473): the open
// state of a row by its id, and the ids that Close all closes. engine/closed.ts keeps the ids in the record.

import { useMemo, useState } from "react";
import type { AllSections, AppTab, ItemRow } from "./tabs.ts";

/**
 * The open state of the rows of the box. A row is closed when its id is in `closed`, in each tab that shows it: a
 * feature by its id, a resource group by the id of its resource, a pick group by its id, an item by `item/<identity>`,
 * and a resource bubble of the All tab by the id of its count (`shared/<key>` for a shared count).
 */
export interface Closer {
  closed: ReadonlySet<string>;
  /** Opens (true) or closes (false) the row of this id. */
  onChange: (id: string, open: boolean) => void;
}

/** The props of a row that closes (ClosesProps of the ui package): none without a closer. */
export const openProps = (closer: Closer | undefined, id: string) =>
  closer ? { open: !closer.closed.has(id), onOpenChange: (open: boolean) => closer.onChange(id, open) } : {};

/** The closed ids of a box, their write, and the closer that changes them. */
export interface ClosedState {
  closer: Closer;
  ids: readonly string[];
  write: (ids: readonly string[]) => void;
}

/**
 * The closed ids of a box. With `record` (SheetPlay.closed and onClosed), the ids are in the character record.
 * Without it, they are in React state and the record does not change: the chevrons change the view only, as in the
 * builder preview, the 2024 sheet and the uses preview of the homebrew forms. An id that no row has now stays in the
 * list.
 */
export function useClosed(record?: { closed?: readonly string[]; onClosed?: (ids: readonly string[]) => void }): ClosedState {
  const [viewIds, setViewIds] = useState<readonly string[]>([]);
  const save = record?.onClosed;
  const ids = save ? (record?.closed ?? []) : viewIds;
  const write = save ?? setViewIds;
  const closed = useMemo(() => new Set(ids), [ids]);
  const closer: Closer = { closed, onChange: (id, open) => write(open ? ids.filter((other) => other !== id) : [...ids, id]) };
  return { closer, ids, write };
}

/** True for an item row that closes. A consumable item, which is one line, has nothing to hide. */
export const itemCloses = ({ item }: ItemRow) => !item.consumable;

/**
 * Each id that Close all closes: each entry, group and option of each tab, and each resource bubble of the All tab. An
 * item row closes, but not its options: an option of an item has no text to hide. Each id is in the list once.
 */
export function allRowIds(all: AllSections, tabs: readonly AppTab[]): string[] {
  const ids = new Set<string>();
  for (const entry of all.resources) ids.add(entry.count.id);
  for (const [, items] of all.sections) for (const item of items) ids.add(item.id);
  for (const tab of tabs) {
    for (const item of tab.items) {
      if (item.kind === "entry") ids.add(item.feature.id);
      else if (item.kind === "item") {
        if (itemCloses(item)) ids.add(item.id);
      } else {
        ids.add(item.id);
        for (const option of item.options) ids.add(option.id);
      }
    }
  }
  return [...ids];
}
