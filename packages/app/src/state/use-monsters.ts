// The creatures for a component (docs/design/wild-shape.md "The monsters file"). The file of the SRD monsters loads only
// when a component wants them: not with the engine, and not when a sheet opens.
import { useMemo } from "react";
import type { Content } from "../engine/engine-2014.ts";
import { type Creature, creaturesOf, loadMonsters } from "../engine/monsters.ts";
import { displayNames, type PackRecord } from "../storage/packs.ts";
import { useHomebrew } from "./homebrew.ts";
import { useLoaded } from "./use-loaded.ts";

let last: { content: Content; packs: PackRecord[]; creatures: Creature[] } | undefined;

/** The creatures of the content. The last list is kept, so that each component with the same content has the same list. */
function listOf(content: Content, packs: PackRecord[]): Creature[] {
  if (last?.content !== content || last.packs !== packs) last = { content, packs, creatures: creaturesOf(content, displayNames(packs)) };
  return last.creatures;
}

/**
 * The SRD creatures and those of the packs that are on, or undefined until the file of the monsters loads and the stored
 * packs are back. A change in My Content makes a new list. A load that fails gives the problem, and `retry` tries again.
 * With `wanted` false, nothing loads and there is no list.
 */
export function useMonsters(wanted = true) {
  const content = useHomebrew((state) => state.content);
  const packs = useHomebrew((state) => state.packs);
  const { loaded: isLoaded, problem, retry } = useLoaded(() => loadMonsters().then(() => true), "The creatures could not load", wanted);
  const creatures = useMemo(() => (wanted && isLoaded ? listOf(content, packs) : undefined), [wanted, isLoaded, content, packs]);
  return { creatures, problem, retry };
}
