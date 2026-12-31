// The names of the creatures of the content, for the suggested Wild Shape limits of stored packs (ORC-658;
// docs/design/homebrew-forms.md, "Rules for the Wild Shape limits"). The file of the SRD monsters loads only when a pack
// has a druid circle whose text can name other forms, so My Content does not load it for each user.
import { useMemo } from "react";
import type { StoredPlugin } from "../../engine/engine-2014.ts";
import { type CreatureName, creatureNames } from "../../engine/monsters.ts";
import { useMonsters } from "../../state/use-monsters.ts";
import { needsCreatures } from "./wild-shape-pack.ts";

/**
 * The creatures that the rows of these packs read. `ready` is false while the load goes on. Without a pack that needs
 * them, and after a load that fails, there are no creatures. Give a list of packs that is the same between renders.
 */
export function useCreatureNames(plugins: readonly StoredPlugin[]): { creatures: readonly CreatureName[]; ready: boolean } {
  const wanted = useMemo(() => plugins.some(needsCreatures), [plugins]);
  const { creatures, problem } = useMonsters(wanted);
  return { creatures: creatureNames(creatures), ready: !wanted || creatures !== undefined || problem !== null };
}
