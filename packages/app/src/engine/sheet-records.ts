// The names on the 2014 sheet, from the content records that the character builds against (character-2014.ts). A key
// with no record shows as a name made from the key, as the old app's kw-to-name does.
import type { Character2014 } from "./character-2014.ts";
import { isMap, tag } from "./content.ts";
import { engine2014 } from "./engine-2014.ts";
import type { Named } from "./sheet.ts";
import { keyToName } from "./sheet-text.ts";

/** The classes of a stored pack. */
const CLASS_TYPE = tag("orcpub.dnd.e5/classes");

type RecordType = Parameters<ReturnType<typeof engine2014>["findRecord2014"]>[1];

/** The name of the first record with the key, in the order of the types. */
function nameIn({ content }: Character2014, types: readonly RecordType[], key: string): string {
  for (const type of types) {
    const record = engine2014().findRecord2014(content, type, key);
    if (record !== undefined && "name" in record) return record.name;
  }
  return keyToName(key);
}

const ITEM_TYPES: readonly RecordType[] = ["weapons", "armor", "tools", "equipment", "treasure", "magicItems"];
/** The records that can give a spell or a special attack, apart from the classes. */
const SOURCE_TYPES: readonly RecordType[] = ["subraces", "races", "feats", "backgrounds", "magicItems", "classes", "subclasses"];

/** The name of a weapon, an armor, a tool or another item, as "Crossbow, light", or of a group of them, as "Martial". */
export const itemNameOf = (character: Character2014, key: string) => nameIn(character, ITEM_TYPES, key);
export const namedItem = (character: Character2014, key: string): Named => ({ key, name: itemNameOf(character, key) });
export const languageNameOf = (character: Character2014, key: string) => nameIn(character, ["languages"], key);

/**
 * The name of a class. A class of a pack has the name of its pack after it, "Artificer (My Pack)": the engine of the
 * builder names it so, and the prepared spells of the record have this name (setPrepared in spells.ts).
 */
export function classNameOf(character: Character2014, key: string): string {
  const { packs = [], characterCustom } = character.options;
  const pack = [...packs, characterCustom].findLast((p) => {
    const classes = p && "plugin" in p ? p.plugin[CLASS_TYPE] : undefined;
    return isMap(classes) && classes[tag(key)] !== undefined;
  });
  const name = nameIn(character, ["classes"], key);
  return pack && "plugin" in pack ? `${name} (${pack.name})` : name;
}

/** The name of the race, the feat or the item that gives a spell: "High Elf". */
export const sourceNameOf = (character: Character2014, key: string) => nameIn(character, SOURCE_TYPES, key);

/** The name of a spell: "Mage Armor". */
export const spellNameOf = (character: Character2014, key: string) => nameIn(character, ["spells"], key);

/** The name of a chosen origin record, or null for none. */
export const originNameOf = (character: Character2014, type: "races" | "subraces" | "backgrounds", key: string | null) =>
  key === null ? null : nameIn(character, [type], key);

/** The record of a class of the character, and the one of its subclass. */
export function classRecordsOf({ built, content }: Character2014, classKey: string) {
  const subclassKey = built.subclasses[classKey];
  return {
    record: engine2014().findRecord2014(content, "classes", classKey),
    subclass: subclassKey === undefined ? undefined : engine2014().findRecord2014(content, "subclasses", subclassKey, classKey),
  };
}
