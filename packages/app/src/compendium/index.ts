// The index of the Compendium (ORC-389, docs/design/compendium.md "The index"): for each of its types, the items
// of the SRD and of each pack that is on, and for a type and a key, the item that a character gets. It has no UI. The
// pages read only this module. Some types do not have all pages (ORC-404): see `pages` of CompendiumType.
//
// The SRD items come from the records of the 2014 engine: those of the item types from item-types.ts. The pack items come from the store's `homebrew` view, which holds
// only the packs that are on, without their items that are off. The homebrew magic items come from the store's
// `magicItemsOn`, which holds the items that are on (ORC-567). The index needs no build of a character.

import { CONTENT_TYPES, disabledInFile, isStoredMap, itemsAt, optionKeyOf, readAbilityChoice, setItems, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { once, srdCatalogs } from "../engine/catalogs.ts";
import { mapOf, plainText } from "../engine/content.ts";
import {
  type ContentType,
  engine2014,
  type Homebrew,
  type RaceRecord2014,
  type StoredMap,
  type StoredPlugin,
  type SubraceRecord2014,
} from "../engine/engine-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { shortIncreaseChoice } from "../engine/origin-detail.ts";
import { ABILITIES, abilityOfKey, capitalized, featPrereqText } from "../engine/sheet-text.ts";
import { packSpellRecord, type SpellRecord } from "../engine/spells.ts";
import { ITEM_WORDS, type ItemWord } from "../items/compendium-items.ts";
import { given, homebrewMagicItems, ITEM_TYPES, type ItemColumns, type ItemFields, isItemType, type SrdTypeItem, srdTypeItems } from "./item-types.ts";
import { unmarked } from "./markdown-blocks.ts";

const CHARACTER_WORDS = ["classes", "subclasses", "spells", "races", "subraces", "backgrounds", "feats", "invocations", "boons"] as const;

/** The types whose items a pack can hold, by the word of each in an address, in the order of the Scope table of the spec. */
const PACK_TYPE_WORDS = [...CHARACTER_WORDS, "monsters"] as const;

type PackTypeWord = (typeof PACK_TYPE_WORDS)[number];

/** All types, in the order of the Scope table: the monsters come after the item types. */
const TYPE_WORDS = [...CHARACTER_WORDS, ...ITEM_WORDS, "monsters"] as const;

/** A type of the Compendium, as the word in its address. */
export type TypeWord = (typeof TYPE_WORDS)[number];

export interface CompendiumType {
  word: TypeWord;
  /** The heading of the type, such as "Eldritch invocations". */
  name: string;
  /** The words of the type in a sentence: "eldritch invocation", "eldritch invocations". */
  one: string;
  many: string;
  /** The content type of a pack item of the type. An item type has none: no pack holds its items. */
  contentType?: ContentType;
  /**
   * The pages of the type (ORC-404). "all": a card on the first page, a list, and an entry for each item. "list": a
   * list and the entries, with no card. The eldritch invocations have no card: the entry of the Warlock links to their
   * list. "entries": only the entries. A subclass has no list: the entry of its class links to it. A subrace has no
   * list of its own: the races list shows it under its race. "none": no page. A pact boon has none: the index holds
   * the boons for the entry of the Warlock, which shows them.
   */
  pages: "all" | "list" | "entries" | "none";
}

/** The types that do not have all pages. */
const PAGES: Partial<Record<TypeWord, CompendiumType["pages"]>> = { subclasses: "entries", subraces: "entries", invocations: "list", boons: "none" };

/** The key of the class whose entry links to the list of the eldritch invocations, and its SRD name. */
export const INVOCATIONS_CLASS = { key: "warlock", name: "Warlock" };

/** The types of the index, in the order of the Scope table of the spec. */
export const TYPES: readonly CompendiumType[] = TYPE_WORDS.map((word): CompendiumType => {
  if (isItemType(word)) {
    const { name, one, many } = ITEM_TYPES[word];
    return { word, name, one, many, pages: "all" };
  }
  const contentType = `orcpub.dnd.e5/${word}` as ContentType;
  const { one, many } = CONTENT_TYPES.find((t) => t.type === contentType)!;
  return { word, name: capitalized(many), one, many, contentType, pages: PAGES[word] ?? "all" };
});

/** The types that have a card on the first page, in the order of the first page. */
export const CARD_TYPES: readonly CompendiumType[] = TYPES.filter((type) => type.pages === "all");

/** The types that have a list. */
export const LIST_TYPES: readonly CompendiumType[] = TYPES.filter((type) => type.pages === "all" || type.pages === "list");

/**
 * A stored pack as a source, by its name (the key of the `homebrew` map, not `option-pack`). `name` is the display name
 * of the pack, when it has one (ORC-412).
 */
export interface PackSource {
  pack: string;
  name?: string;
}

/** The source of an item: the SRD, a stored pack, or the store of the homebrew magic items, which are in no pack (ORC-567). */
export type Source = "SRD" | "Homebrew" | PackSource;

/** True for a stored pack. */
export const isPack = (source: Source): source is PackSource => typeof source === "object";

/**
 * The fields that the lists and the relations between entries use. A type has only its own fields, and a field that a
 * pack does not give is absent.
 */
export interface ListFields extends ItemColumns {
  /** A subclass: the key of its class. No list shows it: the class entry finds its subclasses by it. */
  class?: string;
  /** A subrace: the key of its race. The races list puts the subrace under the race that a character gets for the key. */
  race?: string;
  /** A race or a subrace: short text, such as "Dex +2, Int +1". */
  abilityScores?: string;
  /** A race or a monster, such as "Medium". */
  size?: string;
  /** A race, such as "30 ft.", or the text of a monster, such as "30 ft., climb 30 ft." */
  speed?: string;
  /** A race with darkvision, such as "60 ft." */
  darkvision?: string;
  /** A background: the skill names, such as "Insight, Religion". */
  skills?: string;
  /** A feat or an eldritch invocation, as text. */
  prerequisite?: string;
  /** A monster: its challenge rating as a number, such as 0.25. */
  challenge?: number;
  /** A monster: the key of its creature type, such as "swarm-of-tiny-beasts". */
  creatureType?: string;
}

/** An SRD item of a type that a pack can hold too. */
interface SrdItem extends ListFields {
  key: string;
  name: string;
  spell?: SpellRecord;
}

export interface CompendiumItem extends ListFields, ItemFields {
  type: TypeWord;
  source: Source;
  /** The key of the engine option: the key that a character stores. */
  key: string;
  /** The plain name, or the key when the item has none. A class name has no pack after it. */
  name: string;
  /** A pack item only: its key in the pack, which the address of its homebrew form uses. It can differ from key. */
  packKey?: string;
  /** A pack item or a homebrew magic item only: its record, as the store has it (Transit-encoded). */
  record?: StoredMap;
  /** A spell only: its record, as the spell view reads it. A pack spell has the fields that the pack gives. */
  spell?: SpellRecord;
}

/** The SRD content of the index, which loadSrd gives: the items of each type. */
export type SrdContent = Record<PackTypeWord, SrdItem[]> & Record<ItemWord, SrdTypeItem[]>;

type AbilityScores = Pick<RaceRecord2014, "abilityIncreases" | "choices">;

const increases = (abilityIncreases: AbilityScores["abilityIncreases"] = []) =>
  abilityIncreases.map(({ ability, amount }) => `${capitalized(ability)} +${amount}`);

/** The ability increases of an SRD race or subrace as short text: "Str +2, Cha +1", "Cha +2, two others +1", or "All +1". */
function srdAbilityText({ abilityIncreases, choices = [] }: AbilityScores): string | undefined {
  // The human has the increases in the option that the character has unless the player picks another.
  const standard = choices.find(({ selectionKey }) => selectionKey === "variant")?.options?.[0]?.abilityIncreases;
  if (standard?.length === ABILITIES.length) return `All +${standard[0].amount}`;
  const picks = choices.flatMap(({ max, optionPool }) => (optionPool?.kind === "asi" ? [shortIncreaseChoice(max ?? 0, optionPool)] : []));
  const parts = [...increases(abilityIncreases), ...picks];
  return parts.length === 0 ? undefined : parts.join(", ");
}

/** The items of the SRD in the records of the engine. A subrace with no SRD text, such as Calishite, is a name of the engine only. */
function srdContent(): SrdContent {
  const { listRecords } = engine2014();
  const plain = (type: "classes" | "boons") => listRecords(type).map(({ record: { key, name } }) => ({ key, name }));
  const withPrerequisite = (type: "feats" | "invocations") =>
    listRecords(type).map(({ record: { key, name, prerequisiteText } }) => given({ key, name, prerequisite: prerequisiteText && unmarked(prerequisiteText) }));
  const isInSrd = ({ blocks }: SubraceRecord2014) => blocks !== undefined;
  return {
    classes: plain("classes"),
    subclasses: listRecords("subclasses").map(({ record: { key, name, classKey } }) => ({ key, name, class: classKey })),
    spells: listRecords("spells").map(({ record }) => ({ key: record.key, name: record.name, spell: record })),
    races: listRecords("races").map(({ record }) =>
      given({
        key: record.key,
        name: record.name,
        abilityScores: srdAbilityText(record),
        size: record.size && capitalized(record.size),
        speed: feetText(record.speed),
        darkvision: feetText(record.darkvision),
      }),
    ),
    subraces: listRecords("subraces").flatMap(({ record }) =>
      isInSrd(record) ? [given({ key: record.key, name: record.name, race: record.raceKey, abilityScores: srdAbilityText(record) })] : [],
    ),
    backgrounds: listRecords("backgrounds").map(({ record: { key, name, skillProficiencies = [] } }) =>
      given({ key, name, skills: skillProficiencies.map((skill) => skillNames().get(skill) ?? skill).join(", ") || undefined }),
    ),
    feats: withPrerequisite("feats"),
    invocations: withPrerequisite("invocations"),
    boons: plain("boons"),
    monsters: listRecords("monsters").map(({ record: { key, name, challenge, type, size, speed } }) => ({
      key,
      name,
      challenge,
      creatureType: type,
      size: capitalized(size),
      speed,
    })),
    ...srdTypeItems(),
  };
}

let loading: Promise<SrdContent> | undefined;

/**
 * Loads the 2014 engine with its SRD content and the monsters, which have chunks of their own, and makes the SRD items of the index one time.
 * A load that fails is not kept, so the next call tries again.
 */
export function loadSrd(): Promise<SrdContent> {
  loading ??= loadMonsters()
    .then(srdContent)
    .catch((error) => {
      loading = undefined;
      throw error;
    });
  return loading;
}

/** The ability increases of a pack race or subrace as short text: "Wis +2, Dex +1", or "Wis +2, one other +1" with a choice. Absent without any. */
function abilityText(record: StoredMap): string | undefined {
  const abilities = record[tag("abilities")];
  const fixed = Object.entries(isStoredMap(abilities) ? abilities : {}).flatMap(([key, value]) => {
    const ability = abilityOfKey(key);
    if (ability === null || typeof value !== "number") return [];
    return [`${capitalized(ability)} ${value < 0 ? value : `+${value}`}`];
  });
  const choice = readAbilityChoice(record);
  const parts = [...fixed, ...(choice ? [shortIncreaseChoice(choice.points, choice)] : [])];
  return parts.length === 0 ? undefined : parts.join(", ");
}

const skillNames = once(() => new Map<string, string>(srdCatalogs().skills.map(({ key, name }) => [key, name])));

/** The skills of a pack background as text: "Arcana, History". Absent without any. */
function skillText(profs: unknown): string | undefined {
  const skills = isStoredMap(profs) ? profs[tag("skill")] : undefined;
  if (!isStoredMap(skills)) return undefined;
  const names = Object.entries(skills).flatMap(([key, on]) => (on ? [skillNames().get(untag(key)) ?? untag(key)] : []));
  return names.length === 0 ? undefined : names.join(", ");
}

/** A distance of a pack record, such as "30 ft.", or undefined for a value that is not a number above 0. */
export const feetText = (value: unknown) => (typeof value === "number" && value > 0 ? `${value} ft.` : undefined);

/** The size of a pack race, subrace or monster, such as "Medium", or undefined. */
export function sizeText(record: StoredMap): string | undefined {
  const size = record[tag("size")];
  return typeof size === "string" && size !== "" ? capitalized(untag(size)) : undefined;
}

/** The list fields of a pack item of the type. Each field that the record does not give is absent. */
function packFields(type: TypeWord, record: StoredMap, raceName: (key: string) => string): ListFields {
  const field = (name: string) => record[tag(name)];
  const keyword = (name: string) => (typeof field(name) === "string" && field(name) !== "" ? untag(field(name)) : undefined);
  const fields: ListFields = {};
  if (type === "subclasses") fields.class = keyword("class");
  if (type === "subraces") fields.race = keyword("race");
  if (type === "races" || type === "subraces") fields.abilityScores = abilityText(record);
  if (type === "races") {
    fields.size = sizeText(record);
    fields.speed = feetText(field("speed"));
    fields.darkvision = feetText(field("darkvision"));
  }
  if (type === "backgrounds") fields.skills = skillText(field("profs"));
  if (type === "monsters") {
    const challenge = field("challenge");
    fields.challenge = typeof challenge === "number" && challenge >= 0 ? challenge : undefined;
    fields.creatureType = keyword("type");
    fields.size = sizeText(record);
    fields.speed = plainText(field("speed")) || undefined;
  }
  if (type === "feats") fields.prerequisite = featPrereqText(record, raceName);
  return given(fields);
}

/**
 * The items of one type in one pack, in the order of the pack. An item that the old app's flag turns off is left out, as
 * the engine leaves it out. `raceName` gives the name of the race that a character gets for a key.
 */
function packTypeItems(type: PackTypeWord, source: PackSource, plugin: StoredPlugin, raceName: (key: string) => string): CompendiumItem[] {
  const items = itemsAt(plugin, tag(`orcpub.dnd.e5/${type}`)) ?? {};
  return Object.entries(items).flatMap(([tagged, record]) => {
    if (!isStoredMap(record) || disabledInFile(record)) return [];
    const packKey = untag(tagged);
    const storedKey = untag(record[tag("key")] ?? tagged);
    const name = plainText(record[tag("name")]) || storedKey;
    const key = optionKeyOf(`orcpub.dnd.e5/${type}`, record, tagged);
    const spell = type === "spells" ? (packSpellRecord(packKey, record) ?? undefined) : undefined;
    return [{ type, source, key, name, ...packFields(type, record, raceName), packKey, record, ...(spell && { spell }) }];
  });
}

/** The spell keys of the spell list of a pack class, from each level's set. None for a class that uses the list of another class (spell-list-kw). */
function classSpellKeys(record: StoredMap): Set<string> {
  const spellcasting = record[tag("spellcasting")];
  if (!isStoredMap(spellcasting) || spellcasting[tag("spell-list-kw")] !== undefined) return new Set();
  const list = spellcasting[tag("spell-list")];
  return new Set(isStoredMap(list) ? Object.values(list).flatMap((keys) => setItems(keys).map(untag)) : []);
}

export interface CompendiumIndex {
  /** All items of the type: the SRD items first, then the items of each pack in the order of the packs. Two sources with one key are two items. */
  items(type: TypeWord): readonly CompendiumItem[];
  /** The item of the type with the key in the source, or undefined. */
  item(type: TypeWord, source: Source, key: string): CompendiumItem | undefined;
  /** A pack by its stored name: the name that the user reads, its display name when it has one, and whether the index has the pack (the pack is on). */
  pack(pack: string): { name: string; on: boolean };
  /** The item of the type with the key that a character gets, or undefined when no source has the key. */
  itemFor(type: TypeWord, key: string): CompendiumItem | undefined;
  /**
   * The item that a character gets in place of this item, or undefined when a character gets this item. The engine
   * compares the option keys of a homebrew magic item: a character does not get the item when the SRD has each of them.
   * One exception: a homebrew item with the name of a magic item outside SRD 5.1, such as "Alchemy Jug", gives undefined.
   * When the engine has each of its options, the character gets the engine item, but the Compendium has no entry of
   * that item to link to.
   */
  usedInstead(item: CompendiumItem): CompendiumItem | undefined;
  /** The counts of the type for the first page: the SRD items and the homebrew items. */
  counts(type: TypeWord): { srd: number; homebrew: number };
  /** The class keys of a spell item (spec "The spells of a class"). */
  spellClasses(spell: CompendiumItem): string[];
}

/** The text of a source, for a map key: "pack:" and the pack name for a pack, else the word of the source. */
const sourceId = (source: Source) => (isPack(source) ? `pack:${source.pack}` : source);

/**
 * The index of the SRD content and the homebrew, the store's `homebrew` view: the packs that are on, without their
 * items that are off, or undefined with none. The order of its packs is the order in which the engine reads them, so
 * the last pack in it wins. `names` gives the display name of each pack that has one, by its stored name (ORC-412).
 * `magicItems` are the homebrew magic items that are on, the store's `magicItemsOn`.
 */
export function makeIndex(
  srd: SrdContent,
  homebrew: Homebrew | undefined,
  names: Record<string, string> = {},
  magicItems: readonly StoredMap[] = [],
): CompendiumIndex {
  const packs = Object.entries(homebrew ?? {}).filter(([, plugin]) => !disabledInFile(plugin));
  const displayName = (pack: string) => (Object.hasOwn(names, pack) ? names[pack] : undefined);
  const all = new Map<TypeWord, CompendiumItem[]>();
  // The races come before the feats in PACK_TYPE_WORDS, and the last race with a key is the one that a character gets.
  const raceName = (key: string) => all.get("races")?.findLast((race) => race.key === key)?.name ?? key;
  for (const type of ITEM_WORDS)
    all.set(type, [
      ...srd[type].map((item): CompendiumItem => ({ type, source: "SRD", ...item })),
      ...(type === "magic-items" ? homebrewMagicItems(magicItems).map((item): CompendiumItem => ({ type, source: "Homebrew", ...item })) : []),
    ]);
  for (const type of PACK_TYPE_WORDS) {
    all.set(type, [
      ...srd[type].map((item): CompendiumItem => ({ type, source: "SRD", ...item })),
      ...packs.flatMap(([pack, plugin]) =>
        packTypeItems(type, displayName(pack) === undefined ? { pack } : { pack, name: displayName(pack) }, plugin, raceName),
      ),
    ]);
  }
  // Later items replace earlier ones, so a key in one source gives the last item, as the engine reads it.
  const bySource = new Map<string, CompendiumItem>();
  for (const items of all.values()) for (const item of items) bySource.set(`${item.type} ${sourceId(item.source)} ${item.key}`, item);
  const items = (type: TypeWord) => all.get(type)!;
  const item = (type: TypeWord, source: Source, key: string) => bySource.get(`${type} ${sourceId(source)} ${key}`);
  const itemFor = (type: TypeWord, key: string) => {
    // No pack holds a magic item, and the engine leaves out a homebrew one with the key of an SRD item.
    const last = packs.findLast(([pack]) => item(type, { pack }, key) !== undefined);
    return last === undefined ? (item(type, "SRD", key) ?? item(type, "Homebrew", key)) : item(type, { pack: last[0] }, key);
  };
  // The SRD magic items by the key of each option. The engine leaves out a homebrew option with the key of an SRD option, also
  // when the two are in different item lists.
  const srdOptions = new Map(
    srd["magic-items"].flatMap(({ key, optionKeys = [] }) => optionKeys.map((option) => [option, item("magic-items", "SRD", key)!] as const)),
  );
  const pluginClasses = all.get("classes")!.filter((c) => c.record !== undefined);

  return {
    items,
    item,
    pack: (pack) => ({ name: displayName(pack) ?? pack, on: packs.some(([name]) => name === pack) }),
    itemFor,
    usedInstead(own) {
      if (own.source === "Homebrew") {
        const used = (own.optionKeys ?? []).map((option) => srdOptions.get(option));
        return used.every((srdItem) => srdItem !== undefined) ? used[0] : undefined;
      }
      const used = itemFor(own.type, own.key);
      return used === own ? undefined : used;
    },
    counts(type) {
      const srdCount = items(type).filter((i) => i.source === "SRD").length;
      return { srd: srdCount, homebrew: items(type).length - srdCount };
    },
    spellClasses(spell) {
      const own =
        spell.record === undefined
          ? (spell.spell?.classes ?? [])
          : Object.entries(mapOf(spell.record[tag("spell-lists")])).flatMap(([key, on]) => (on ? [untag(key)] : []));
      const fromClasses = pluginClasses.filter((c) => classSpellKeys(c.record!).has(spell.key)).map((c) => c.key);
      return [...new Set([...own, ...fromClasses])];
    },
  };
}
