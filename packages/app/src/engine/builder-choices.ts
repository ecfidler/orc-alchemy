// The lists of the homebrew forms (ORC-75), as the old builders subscribed to
// them: the races a subrace can belong to (::races/races), the classes a
// subclass can belong to (::classes/classes), the selections a class level
// can give (::selections/plugin-selections), the languages
// (::langs/languages), the weapons (::mi/custom-and-standard-weapons without
// the custom ones), the spells (::spells/spells-for-level) and the spell
// lists (the keys of ::spells/spell-lists). Each list is the SRD content of
// the engine plus the items of the enabled packs; the selections come from
// the packs only.

import { disabledInFile, itemsAt, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { useMemo } from "react";
import { once } from "./catalogs.ts";
import { classDisplayName } from "./content.ts";
import { engine2014, type Homebrew } from "./engine-2014.ts";

export interface Choice {
  key: string;
  name: string;
}

export interface SpellChoice extends Choice {
  level: number;
}

/** A race, with the values that a subrace shows when it has none of its own. */
export interface RaceChoice extends Choice {
  size?: string;
  speed?: number;
  darkvision?: number;
  /** The ability increases, by short key such as "con". */
  abilities: Record<string, number>;
}

export interface BuilderChoices {
  races: RaceChoice[];
  /** A pack class's name ends with its pack, as in the old class list. */
  classes: Choice[];
  /** Sorted by name. */
  selections: Choice[];
  /** Sorted by name, as the old checkboxes are. */
  languages: Choice[];
  weapons: Choice[];
  /** Sorted by name. */
  spells: SpellChoice[];
  /** The keys of the class spell lists: the SRD ones, then each other list that a pack's spell is on. */
  spellLists: string[];
}

const srdChoices = (type: "classes" | "languages" | "weapons") =>
  engine2014()
    .listRecords(type)
    .map(({ record: { key, name } }): Choice => ({ key, name }));

/** The choices of the SRD. */
const srd = once(() => {
  const { listRecords } = engine2014();
  const spells = listRecords("spells").map(({ record }) => record);
  const listed = new Set<string>(spells.flatMap(({ classes }) => classes));
  const classes = srdChoices("classes");
  return {
    races: listRecords("races").map(
      ({ record: { key, name, size, speed, darkvision, abilityIncreases = [] } }): RaceChoice => ({
        key,
        name,
        size,
        speed,
        darkvision,
        abilities: Object.fromEntries(abilityIncreases.map(({ ability, amount }) => [ability, amount])),
      }),
    ),
    classes,
    languages: srdChoices("languages"),
    weapons: srdChoices("weapons"),
    spells: spells.map(({ key, name, level }): SpellChoice => ({ key, name, level })),
    spellClasses: classes.filter(({ key }) => listed.has(key)).sort(byName),
  };
});

/** The SRD classes with a spell list. */
export const srdSpellClasses = (): Choice[] => srd().spellClasses;

const ABILITY = "orcpub.dnd.e5.character/";

/** The abilities map of a race, with its keys made short: "~:orcpub.dnd.e5.character/con" to "con". */
const shortAbilities = (abilities: unknown) =>
  Object.fromEntries(Object.entries((abilities ?? {}) as Record<string, number>).map(([key, value]) => [untag(key).replace(ABILITY, ""), value]));

/** The items of one content type in all the packs, as Transit-encoded records, with each item's pack. An item that the old app's flag turns off is left out. */
function itemsInPacks(homebrew: Homebrew | undefined, type: string): { pack: string; item: Record<string, unknown> }[] {
  return Object.entries(homebrew ?? {}).flatMap(([pack, plugin]) =>
    Object.values(itemsAt(plugin, tag(type)) ?? {})
      .filter((item) => !disabledInFile(item))
      .map((item) => ({ pack, item: item as Record<string, unknown> })),
  );
}

const choiceOf = (item: Record<string, unknown>): Choice => ({ key: untag(item[tag("key")]), name: String(item[tag("name")] ?? "") });
const byName = (a: Choice, b: Choice) => a.name.localeCompare(b.name);
/** The items by key, so a pack item replaces an SRD item with the same key. */
const unique = <T extends Choice>(items: T[]) => [...new Map(items.map((item) => [item.key, item])).values()];

/** The lists for the homebrew, the enabled packs. */
function builderChoices(homebrew: Homebrew | undefined): BuilderChoices {
  const { races, classes, languages, weapons, spells, spellClasses } = srd();
  const items = (type: string) => itemsInPacks(homebrew, type);
  const packSpells = items("orcpub.dnd.e5/spells");
  return {
    races: unique([
      ...races,
      ...items("orcpub.dnd.e5/races").map(({ item: race }) => ({
        ...choiceOf(race),
        size: race[tag("size")] === undefined ? undefined : untag(race[tag("size")]),
        speed: race[tag("speed")] as number | undefined,
        darkvision: race[tag("darkvision")] as number | undefined,
        abilities: shortAbilities(race[tag("abilities")]),
      })),
    ]),
    classes: unique([
      ...classes,
      ...items("orcpub.dnd.e5/classes").map(({ pack, item }) => {
        const { key, name } = choiceOf(item);
        return { key, name: classDisplayName(name, pack) };
      }),
    ]),
    selections: unique(items("orcpub.dnd.e5/selections").map(({ item }) => choiceOf(item))).sort(byName),
    languages: unique([...languages, ...items("orcpub.dnd.e5/languages").map(({ item }) => choiceOf(item))]).sort(byName),
    weapons,
    spells: unique([...spells, ...packSpells.map(({ item }) => ({ ...choiceOf(item), level: Number(item[tag("level")] ?? 0) }))]).sort(byName),
    spellLists: [
      ...new Set([
        ...spellClasses.map(({ key }) => key),
        ...packSpells.flatMap(({ item }) =>
          Object.entries((item[tag("spell-lists")] ?? {}) as Record<string, unknown>).flatMap(([list, on]) => (on ? [untag(list)] : [])),
        ),
      ]),
    ],
  };
}

/** The lists for the homebrew, the enabled packs. Use it below EngineGate. */
export const useBuilderChoices = (homebrew: Homebrew | undefined): BuilderChoices => useMemo(() => builderChoices(homebrew), [homebrew]);
