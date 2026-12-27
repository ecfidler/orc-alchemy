// The ability score choice of a stored race or subrace (ORC-623). The
// converter and the Compendium list of the app both read it here.
// Spec: docs/design/2014-engine.md ("Ability score choice of a stored race").
//
// The app imports this file in its main chunk, so it must not import the
// rules, the content or the EDN reader.

import type { Ability2014 } from "../rules2014/constants.ts";
import { unqualify } from "./content.ts";
import { isStoredMap, type StoredMap, type StoredValue, tag, untag } from "./stored.ts";

/** The key of the choice: `{:points 3 :each 2}`. The race and subrace forms do not write it. */
export const ABILITY_CHOICE = tag("orc-alchemy.content/ability-choice");

const ABILITIES: readonly Ability2014[] = ["str", "dex", "con", "int", "wis", "cha"];

/** The increases of +1 that the player places. */
export interface AbilityChoice {
  points: number;
  /** The most of them that one ability can take. */
  each: number;
  from: Ability2014[];
}

const isCount = (value: StoredValue | undefined): value is number => Number.isSafeInteger(value) && (value as number) > 0;

/** The choice of the item, null for one that cannot be read, or undefined for an item without a choice. */
export function readAbilityChoice(item: StoredMap): AbilityChoice | null | undefined {
  const choice = item[ABILITY_CHOICE] ?? undefined;
  if (choice === undefined) return undefined;
  if (!isStoredMap(choice)) return null;
  const { [tag("points")]: points, [tag("each")]: each = 1 } = choice;
  if (!isCount(points) || !isCount(each)) return null;
  const abilities = item[tag("abilities")];
  const fixed = Object.entries(isStoredMap(abilities) ? abilities : {}).flatMap(([key, amount]) => (isCount(amount) ? [unqualify(untag(key))] : []));
  const from = ABILITIES.filter((ability) => !fixed.includes(ability));
  const count = Math.min(points, each * from.length);
  return count === 0 ? undefined : { points: count, each: Math.min(each, count), from };
}
