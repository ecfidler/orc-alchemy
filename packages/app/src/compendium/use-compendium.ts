// The index of the Compendium for a component (ORC-391): the pages of the Compendium read it, and so does the item view
// of the Inventory, for an item with links to the entries (ORC-566).

import { useEffect, useMemo, useState } from "react";
import type { Homebrew, StoredMap } from "../engine/engine-2014.ts";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { displayNames } from "../storage/packs.ts";
import { type CompendiumIndex, loadSrd, makeIndex, type SrdContent } from "./index.ts";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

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
  const [srd, setSrd] = useState<SrdContent>();
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt runs the load again.
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    setProblem(null);
    const restored = restorePacks().catch((e) => {
      if (current) setProblem(`The stored homebrew could not be read from this browser: ${message(e)}`);
    });
    Promise.all([loadSrd(), restored]).then(
      ([content]) => current && setSrd(content),
      (e) => current && setProblem(`The Compendium could not load: ${message(e)}`),
    );
    return () => {
      current = false;
    };
  }, [attempt, wanted]);
  const index = useMemo(() => (wanted && srd ? indexOf(srd, homebrew, packs, magicItems) : undefined), [wanted, srd, homebrew, packs, magicItems]);
  return { index, problem, retry: () => setAttempt((n) => n + 1) };
}
