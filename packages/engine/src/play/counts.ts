// The counts that a character spends and gets back: the class resources, the
// features, the items and the spells with uses of their own. One list for both
// editions, by the ids of `PlayState.spent`.
// Spec: docs/design/2014-engine.md ("Play-state schema" and "Short Rest, Long
// Rest, and Dawn").

import type { Built2014, Feature2014, FeatureUses2014, InventoryItem2014, ItemUsesEntry2014 } from "../rules2014/built.ts";
import { ID_KIND } from "../rules2014/id-kinds.ts";
import { identityOf, itemCountId2014 } from "../rules2014/item-facts.ts";
import type { Built2024, Uses } from "../rules2024/built.ts";
import type { PlayedCharacter } from "./character.ts";
import { wholeNumber, withCount } from "./numbers.ts";
import type { PlayState } from "./state.ts";

export type RestKind = "short" | "long" | "dawn";

/** What comes back: all, a number, or a roll that the user makes, such as "1d6 + 1". */
export type RecoverAmount = "all" | number | { readonly roll: string };

export interface PlayCount {
  /** The key of the count in `PlayState.spent`. */
  id: string;
  kind: "resource" | "feature" | "item" | "spell";
  /**
   * The name of the resource, the feature or the item. An option of an item has the name of the item first: "Staff of the
   * Magi: Spell Absorption". A 2014 spell has the key of its source here, because the built character has no spell names.
   */
  name: string;
  /** The key of the spell, for the kind "spell". */
  spell?: string;
  amount: number;
  /** What each rest gives back. A count with no entry for a rest does not come back at it. */
  recover: readonly { on: RestKind; amount: RecoverAmount }[];
}

type Recover = PlayCount["recover"];

/** The recharges that a rest gives back. The others (each turn, none, a text of the user) come back at no rest. */
const REST_OF_RECHARGE: Readonly<Record<string, RestKind>> = { "short-rest": "short", "long-rest": "long", dawn: "dawn" };

function recoverOf(recharge: string | undefined, recover: "all" | number | string = "all"): Recover {
  const on = REST_OF_RECHARGE[recharge ?? ""];
  if (!on) return [];
  return [{ on, amount: typeof recover === "string" && recover !== "all" ? { roll: recover } : recover }];
}

/** The id of the uses that a spell of a class has of its own, such as a Mystic Arcanum. */
export const classSpellCountId = (classKey: string, source: string, spell: string): string => `class/${classKey}/${source}/${spell}`;
/** The id of the uses of a spell that a race, a feat or an item gives. */
export const innateSpellCountId = (source: string, spell: string): string => `${ID_KIND.innate}/${source}/${spell}`;
/** The id of a special attack, such as a breath weapon. The source is the key of the record that gives the attack. */
export const specialAttackId = (source: string, key: string): string => `${ID_KIND.attack}/${source}/${key}`;
/** The id of the uses of a 2024 spell. The source is the reference of the record that gives the spell. */
export const grantedSpellCountId = (source: string, spell: string): string => `spell/${source}/${spell}`;

/** The counts with a number of uses. Unlimited uses and uses each turn have no count to spend. */
const usesCount = (count: Pick<PlayCount, "id" | "kind" | "name" | "spell">, uses: FeatureUses2014 | undefined): PlayCount[] =>
  uses && uses.amount !== "unlimited" && uses.recharge !== "turn" ? [{ ...count, amount: uses.amount, recover: recoverOf(uses.recharge) }] : [];

function resourceCounts2014({ resources }: Built2014): PlayCount[] {
  return resources.flatMap(({ id, name, max, rest }) =>
    max === "unlimited" ? [] : [{ id, kind: "resource", name, amount: max, recover: rest.map((rule) => ({ on: rule.rest, amount: rule.amount })) }],
  );
}

/** The features with a count of their own. The count of the others is the one of a resource. */
export function ownCountFeatures2014({ features, resources }: Built2014): Feature2014[] {
  const replaced = new Set(resources.flatMap((resource) => resource.replaces));
  return features.filter(({ id }) => !replaced.has(id));
}

/** The uses of the invocations that cast a spell, by the id of the invocation. The built character has them on the spell. */
export const invocationUses2014 = ({ spellcasting }: Built2014): ReadonlyMap<string, FeatureUses2014 | undefined> =>
  new Map(
    spellcasting.flatMap(({ specialSpells }) => specialSpells.flatMap(({ invocationCost: cost }) => (cost ? [[cost.featureId, cost.uses] as const] : []))),
  );

const featureCounts2014 = (built: Built2014): PlayCount[] =>
  ownCountFeatures2014(built).flatMap(({ id, name, uses }) => usesCount({ id, kind: "feature", name }, uses));

function spellCounts2014({ spellcasting, innateSpells }: Built2014): PlayCount[] {
  const ofClasses = spellcasting.flatMap(({ classKey, specialSpells }) =>
    specialSpells.flatMap(({ spell, source, uses, invocationCost: cost }) =>
      // The use of an invocation is the use of its feature.
      cost
        ? usesCount({ id: cost.featureId, kind: "feature", name: cost.featureName }, cost.uses)
        : usesCount({ id: classSpellCountId(classKey, source, spell), kind: "spell", name: source, spell }, uses),
    ),
  );
  const innate = innateSpells.flatMap(({ spell, source, uses }) =>
    usesCount({ id: innateSpellCountId(source, spell), kind: "spell", name: source, spell }, uses),
  );
  return [...ofClasses, ...innate];
}

function itemCounts2014({ itemUses, inventory }: Built2014): PlayCount[] {
  const rows = new Map<string, InventoryItem2014>(inventory.map((row) => [itemCountId2014(identityOf(row)), row]));
  return itemUses.flatMap(({ id, name, uses, optionIds }: ItemUsesEntry2014): PlayCount[] => {
    // A row with no copies has no count, and its spent uses stay in the play state.
    const quantity = rows.get(id)?.quantity ?? 0;
    const count = (
      countId: string,
      countName: string,
      own: { amount?: number; recharge?: string; recover?: "all" | number | string } | undefined,
    ): PlayCount[] =>
      own?.amount === undefined || quantity === 0
        ? []
        : [{ id: countId, kind: "item", name: countName, amount: own.amount * quantity, recover: recoverOf(own.recharge, own.recover) }];
    return [...count(id, name, uses), ...(uses?.options ?? []).flatMap((option, i) => count(optionIds[i] ?? "", `${name}: ${option.name}`, option.uses))];
  });
}

const recoverOf2024 = ({ recover }: Uses): Recover => recover.map(({ on, amount }) => ({ on: on === "short-rest" ? "short" : "long", amount }));

function counts2024({ features, spells, shortRestRecoveries }: Built2024): PlayCount[] {
  // Slot recovery is once per Long Rest, also for a feature with no uses in the content (Natural Recovery).
  const recoveries = new Set(shortRestRecoveries.map(({ featureId }) => featureId));
  const once: Uses = { amount: 1, recover: [{ on: "long-rest", amount: "all" }] };
  const ofFeatures = features.flatMap(({ key, name, uses = recoveries.has(key) ? once : undefined }): PlayCount[] =>
    uses ? [{ id: key, kind: "feature", name, amount: uses.amount, recover: recoverOf2024(uses) }] : [],
  );
  const ofSpells = spells.flatMap(({ spell, source, name, uses }): PlayCount[] =>
    uses ? [{ id: grantedSpellCountId(source, spell), kind: "spell", name, spell, amount: uses.amount, recover: recoverOf2024(uses) }] : [],
  );
  return [...ofFeatures, ...ofSpells];
}

/** Each count of the character, with one entry for an id. */
export function playCounts(character: PlayedCharacter): PlayCount[] {
  const { rules, built } = character;
  const counts = rules === "2024" ? counts2024(built) : [resourceCounts2014, featureCounts2014, spellCounts2014, itemCounts2014].flatMap((of) => of(built));
  return [...new Map(counts.toReversed().map((count) => [count.id, count])).values()].reverse();
}

/** The spent uses of a count, at most its amount. */
export const spentOf = (play: PlayState, { id, amount }: Pick<PlayCount, "id" | "amount">): number => Math.min(play.spent[id] ?? 0, amount);

/** The uses that are left of a count. */
export const usesLeft = (play: PlayState, count: Pick<PlayCount, "id" | "amount">): number => count.amount - spentOf(play, count);

/** Sets the spent uses of a count, from 0 to its amount. */
export const setSpent = (play: PlayState, { id, amount }: Pick<PlayCount, "id" | "amount">, spent: number): PlayState => ({
  ...play,
  spent: withCount(play.spent, id, Math.min(amount, wholeNumber(spent))),
});

/** Spends uses. Null when fewer are left. */
export const spendUses = (play: PlayState, count: Pick<PlayCount, "id" | "amount">, uses = 1): PlayState | null =>
  uses > usesLeft(play, count) ? null : setSpent(play, count, spentOf(play, count) + wholeNumber(uses));

/** Gives back spent uses. */
export const regainUses = (play: PlayState, count: Pick<PlayCount, "id" | "amount">, uses = 1): PlayState =>
  setSpent(play, count, spentOf(play, count) - wholeNumber(uses));
