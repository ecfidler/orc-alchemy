// The creatures of the content (docs/design/wild-shape.md "The monsters file" and "The creatures of each source"): the
// SRD 5.1 monsters, which are in a file of their own, and those of the packs that are on.
import { optionsOf } from "./character-2014.ts";
import { type Content, engine2014, loadEngine2014, type MonsterRecord2014 } from "./engine-2014.ts";

/** A creature: its stat block, and the display name of its pack when it is not of the SRD. */
export interface Creature {
  record: MonsterRecord2014;
  pack?: string;
}

/** The key and the name of a creature. The suggested Wild Shape limits of a circle need no more (ORC-658). */
export interface CreatureName {
  key: string;
  name: string;
}
export const NO_CREATURES: readonly CreatureName[] = [];

const nameLists = new WeakMap<Creature[], CreatureName[]>();

/** The keys and the names of the creatures: the same list for the same creatures, because the rows of a pack are kept by it. */
export function creatureNames(creatures: Creature[] | undefined): readonly CreatureName[] {
  if (!creatures) return NO_CREATURES;
  const known = nameLists.get(creatures);
  if (known) return known;
  const names = creatures.map(({ record: { key, name } }) => ({ key, name }));
  nameLists.set(creatures, names);
  return names;
}

/** Loads the engine and the SRD monsters one time. After a load that fails, the next call tries again. */
export const loadMonsters = async (): Promise<void> => {
  await (await loadEngine2014()).loadMonsters();
};

/**
 * The creatures of the content, after loadMonsters. A pack creature with the key of an SRD creature replaces it.
 * `packNames` has the display names of the packs that have one, by their stored names.
 */
export function creaturesOf(content: Content, packNames: Record<string, string>): Creature[] {
  const { contentFor2014, layerOf, listRecords } = engine2014();
  const options = optionsOf(content);
  const layers = contentFor2014(options);
  return listRecords("monsters", options).map(({ key, record }) => {
    const { packId } = layerOf(layers, key, "monsters");
    if (packId === undefined) return { record };
    return { record, pack: Object.hasOwn(packNames, packId) ? packNames[packId] : packId };
  });
}
