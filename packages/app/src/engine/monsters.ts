// The creatures of the content (docs/design/wild-shape.md "The monsters file" and "The creatures of each source"): the
// SRD 5.1 monsters, which are in a file of their own, and those of the packs that are on.
import { tag } from "@orc-alchemy/engine/2014/stored";
import { optionsOf } from "./character-2014.ts";
import { type Content, engine2014, loadEngine2014, type MonsterRecord2014, type StoredMap } from "./engine-2014.ts";

/** A creature: its stat block, and for a creature that is not of the SRD the stored name of its pack and the name that the user reads. */
export interface Creature {
  record: MonsterRecord2014;
  packId?: string;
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

type MonsterEntry = NonNullable<MonsterRecord2014["traits"]>[number];

/** The SRD stat block without the links on its spells, which only the Compendium has. */
function withoutLinks(record: MonsterRecord2014): MonsterRecord2014 {
  const { withoutLinks: plain } = engine2014();
  const texts = (entries: MonsterEntry[]) => entries.map((entry) => ({ ...entry, description: plain(entry.description) }));
  const { traits, actions, legendaryActions: legendary } = record;
  return {
    ...record,
    ...(traits && { traits: texts(traits) }),
    ...(actions && { actions: texts(actions) }),
    ...(legendary && { legendaryActions: { ...legendary, actions: texts(legendary.actions) } }),
  };
}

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
    if (packId === undefined) return { record: withoutLinks(record) };
    return { record, packId, pack: Object.hasOwn(packNames, packId) ? packNames[packId] : packId };
  });
}

/** The stat block of one monster of a pack, from its stored record and its key in the pack. Another pack with the key does not change it. */
export function packMonster(pack: string, packKey: string, key: string, record: StoredMap): MonsterRecord2014 | undefined {
  const homebrew = { [pack]: { [tag("orcpub.dnd.e5/monsters")]: { [tag(packKey)]: record } } };
  return engine2014().getRecord("monsters", key, optionsOf({ homebrew }));
}
