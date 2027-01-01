// The index of the Compendium for a component (ORC-391): the pages of the Compendium read it, and so does the item view
// of the Inventory, for an item with links to the entries (ORC-566).

import { useMemo } from "react";
import type { Homebrew, StoredMap } from "../engine/engine-2014.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { useLoaded } from "../state/use-loaded.ts";
import { displayNames } from "../storage/packs.ts";
import { type CompendiumIndex, loadSrd, makeIndex, type SrdContent } from "./index.ts";

type IndexParts = [srd: SrdContent, homebrew: Homebrew | undefined, packs: Parameters<typeof displayNames>[0], magicItems?: readonly StoredMap[]];

let last: { parts: IndexParts; index: CompendiumIndex } | undefined;

/** The index of the parts. The last index is kept, so that each component with the same parts has the same index. */
function indexOf(...parts: IndexParts): CompendiumIndex {
  if (last === undefined || parts.some((part, i) => part !== last?.parts[i])) {
    const [srd, homebrew, packs, magicItems] = parts;
    last = { parts, index: makeIndex(srd, homebrew, displayNames(packs), magicItems) };
  }
  return last.index;
}

/**
 * The index of the SRD, the packs that are on and the homebrew magic items that are on, or undefined until the SRD files
 * load and the stored packs are back. A change in My Content makes a new index. A load that fails gives the problem, and
 * `retry` tries again. With `wanted` false, nothing loads and there is no index.
 */
export function useCompendium(wanted = true) {
  const homebrew = useHomebrew((state) => state.homebrew);
  const packs = useHomebrew((state) => state.packs);
  const magicItems = useHomebrew((state) => state.magicItemsOn);
  const { loaded: srd, problem, retry } = useLoaded(loadSrd, "The Compendium could not load", wanted);
  const index = useMemo(() => (wanted && srd ? indexOf(srd, homebrew, packs, magicItems) : undefined), [wanted, srd, homebrew, packs, magicItems]);
  return { index, problem, retry };
}
