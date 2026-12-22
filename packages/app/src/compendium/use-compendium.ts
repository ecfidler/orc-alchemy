// The index of the Compendium for a component (ORC-391): the pages of the Compendium read it, and so do the panels of
// the Inventory, whose item view has the links of the entries (ORC-566).

import { useEffect, useMemo, useState } from "react";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { displayNames } from "../storage/packs.ts";
import { loadSrd, makeIndex, type SrdContent } from "./index.ts";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The index of the SRD and the packs that are on, or undefined until the SRD files load and the stored packs are back.
 * A change in My Content makes a new index. A load that fails gives the problem, and `retry` tries again.
 */
export function useCompendium() {
  const homebrew = useHomebrew((state) => state.homebrew);
  const packs = useHomebrew((state) => state.packs);
  const [srd, setSrd] = useState<SrdContent>();
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt runs the load again.
  useEffect(() => {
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
  }, [attempt]);
  const index = useMemo(() => srd && makeIndex(srd, homebrew, displayNames(packs)), [srd, homebrew, packs]);
  return { index, problem, retry: () => setAttempt((n) => n + 1) };
}
