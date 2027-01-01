// Character-local content (ORC-133): the customized options that one
// character holds in its record's `custom`, a single-plugin map in the form of
// a stored pack's plugin. The character builds against the loaded content
// with `custom` as the content of the character (characterContent). Other
// characters never see it.

import { disabledInFile, isStoredMap, itemsAt, nameToKey, optionKeyOf, tag, withItem, withoutItem } from "@orc-alchemy/engine/2014/stored";
import { optionsOf } from "./character-2014.ts";
import { closedIds, setClosedIds } from "./closed.ts";
import { BACKGROUND_TYPE, OPTION_PACK } from "./content.ts";
import { type Content, type ContentType, type Entity2014, engine2014, type StoredMap, type StoredPlay, type StoredPlugin } from "./engine-2014.ts";
import { organization, setOrganization } from "./organization.ts";
import { sameJson } from "./same-json.ts";

/** The reserved pack name of a character's custom content. An imported or saved pack cannot have it. */
export const CUSTOM_PACK = "Custom (this character)";

/** The error message when a pack has the reserved name. */
export const reservedPackMessage = (name: string = CUSTOM_PACK) =>
  `The pack name ${name} is reserved for content that one character customizes. Rename the pack.`;

/** True if custom holds at least one item. */
export function hasCustomItems(custom: StoredPlugin | undefined): custom is StoredPlugin {
  return custom !== undefined && Object.values(custom).some((items) => isStoredMap(items) && Object.keys(items).length > 0);
}

const memo = new WeakMap<Content, WeakMap<object, Content>>();

/**
 * What a character with this custom content builds against: content itself
 * when custom is undefined or has no items, else content with custom. The same pair gives the same object,
 * so a hook that memoizes on it does not run again.
 */
export function characterContent(content: Content, custom: StoredPlugin | undefined): Content {
  if (!hasCustomItems(custom)) return content;
  let forContent = memo.get(content);
  if (forContent === undefined) {
    forContent = new WeakMap();
    memo.set(content, forContent);
  }
  let result = forContent.get(custom);
  if (result === undefined) {
    result = { ...content, custom };
    forContent.set(custom, result);
  }
  return result;
}

/**
 * The custom content without the items that the entity does not select, or
 * undefined when no item is left. custom itself when nothing is dropped.
 */
export const pruneCustom = (entity: Entity2014, custom: StoredPlugin | undefined): StoredPlugin | undefined =>
  hasCustomItems(custom) ? engine2014().pruneStoredCustom(entity, custom as StoredPlugin) : undefined;

// Customize (ORC-134): a character's copy of one option, such as a feat. The
// copy is an item of custom, and the character selects it in place of the
// option it copies. The option itself stays in the lists.

/** The name that a copy of the option named `name` opens with. */
export const customName = (name: string) => `${name} (Custom)`;

/**
 * The key of a copy of the content type with the name, which is also the
 * key of its option. A background's copy has the key that the engine gives
 * a background with the name (optionKeyOf), with each "-" kept: "Sage
 * (Custom)" is sage-custom-. A copy of each other type has the nameToKey key
 * without a "-" at the start or the end: "Skill Expert (Custom)" is
 * skill-expert-custom. The engine keys a feat or a race by its stored key,
 * which saveCopy sets to this key. "" for a name without letters or
 * digits.
 */
export function copyKey(contentType: ContentType, name: string): string {
  const key = nameToKey(name);
  const trimmed = key.replace(/^-+|-+$/g, "");
  return trimmed === "" || contentType !== BACKGROUND_TYPE ? trimmed : key;
}

/** The copy key of the item's name (copyKey), or "" when the item has no name. */
export function copyKeyOf(contentType: ContentType, item: StoredMap): string {
  const name = item[tag("name")];
  return typeof name === "string" ? copyKey(contentType, name) : "";
}

/**
 * The item that gives the option with the key, and the place of its plugin in the list, as the engine finds it: the last
 * enabled item with that option key (optionKeyOf) of the last enabled plugin that has one. `accepts` leaves out more items.
 */
export function findOptionItem(
  plugins: readonly unknown[],
  contentType: ContentType,
  key: string,
  accepts: (item: StoredMap) => boolean = () => true,
): { at: number; item: StoredMap } | undefined {
  for (let at = plugins.length - 1; at >= 0; at--) {
    const plugin = plugins[at];
    if (!isStoredMap(plugin) || disabledInFile(plugin)) continue;
    const item = Object.entries(itemsAt(plugin, tag(contentType)) ?? {}).findLast(
      ([tagged, item]) => isStoredMap(item) && !disabledInFile(item) && accepts(item) && optionKeyOf(contentType, item, tagged) === key,
    )?.[1];
    if (isStoredMap(item)) return { at, item };
  }
  return undefined;
}

/**
 * Where a selected option comes from, by its content type and key:
 * - "custom": the character's custom content has an item with the key. The
 *   character builds with custom as the last pack, so its item is the one
 *   that the character has, even when a loaded pack has the key too.
 * - "pack": an enabled loaded pack has an enabled item with the key. With
 *   several, the last pack in the homebrew's order, which the engine merges
 *   last.
 * - "built-in": neither has it, so it is the engine's own SRD content. The
 *   engine cannot give a built-in option as a pack item.
 * homebrew is the loaded content's, without custom.
 */
export type OptionOrigin = { from: "custom"; item: StoredMap } | { from: "pack"; pack: string; item: StoredMap } | { from: "built-in" };

export function optionOrigin(homebrew: Content["homebrew"], custom: StoredPlugin | undefined, contentType: ContentType, key: string): OptionOrigin {
  const own = findOptionItem([custom], contentType, key);
  if (own) return { from: "custom", item: own.item };
  // The app's content always holds a multi-plugin map (characterContent).
  const packs = isStoredMap(homebrew) ? Object.entries(homebrew) : [];
  const found = findOptionItem(
    packs.map(([, plugin]) => plugin),
    contentType,
    key,
  );
  if (found) return { from: "pack", pack: packs[found.at][0], item: found.item };
  return { from: "built-in" };
}

const KEY = tag("key");

/** The item as the form edits it: without its key and its option source, which the save sets. */
export function formRecord(item: StoredMap): StoredMap {
  const { [KEY]: _key, [OPTION_PACK]: _pack, ...rest } = item;
  return rest;
}

/** The types of the options that the builder customizes, with the name of their records in the engine. */
const COPIED_TYPES = { "orcpub.dnd.e5/feats": "feats", "orcpub.dnd.e5/backgrounds": "backgrounds", "orcpub.dnd.e5/races": "races" } as const;
export type CopiedType = keyof typeof COPIED_TYPES;

/**
 * The item that the form of a new copy of the option opens with: the pack item, or the stored form of an SRD record,
 * with the name of a copy. It names its original, so the engine gives the copy what the stored form cannot hold, such as
 * the tool of the Dwarf. The copy of a pack item also names the pack. A copy of a copy names the first original. Undefined when no content has the option.
 */
export function newCopy(content: Content, contentType: CopiedType, key: string, name: string): StoredMap | undefined {
  const { COPY_OF, COPY_OF_PACK, contentFor2014, getRecord, storedRecordOf } = engine2014();
  const origin = optionOrigin(content.homebrew, content.custom, contentType, key);
  let item: StoredMap;
  if (origin.from !== "built-in") item = formRecord(origin.item);
  else {
    const options = optionsOf(content);
    const type = COPIED_TYPES[contentType];
    const record = getRecord(type, key, options);
    if (record === undefined) return undefined;
    item = storedRecordOf(type, record, contentFor2014(options));
  }
  const original = item[COPY_OF] === undefined ? { [COPY_OF]: tag(key), ...(origin.from === "pack" && { [COPY_OF_PACK]: origin.pack }) } : {};
  return { ...item, ...original, [tag("name")]: customName(name) };
}

export interface Customization {
  contentType: ContentType;
  /** The path of the option that the character selects now, such as ["feats", "skill-expert"]. */
  path: string[];
  /** The copy, as the form's validator returned it. Its key comes from its name (copyKey). */
  item: StoredMap;
  /** The key of the copy in custom that item replaces, when the user edits a copy. */
  replacedKey?: string;
}

/**
 * The item as custom stores a copy of the content type: keyed by copyKeyOf
 * of its name, with CUSTOM_PACK as its option source. key is "" for a name
 * without letters or digits.
 */
function storedCopy(contentType: ContentType, item: StoredMap): { key: string; stored: StoredMap } {
  const key = copyKeyOf(contentType, item);
  return { key, stored: { ...item, [KEY]: tag(key), [OPTION_PACK]: CUSTOM_PACK } };
}

/** True when the option with the key is a copy in the character's custom content (optionOrigin "custom"). */
export const isCustomCopy = (homebrew: Content["homebrew"], custom: StoredPlugin | undefined, contentType: ContentType, key: string) =>
  optionOrigin(homebrew, custom, contentType, key).from === "custom";

export interface SavedCopy {
  /** The entity with the copy selected, and without the picks that the save removes (removed). */
  entity: Entity2014;
  custom: StoredPlugin;
  /** The key of the copy (copyKeyOf). */
  key: string;
  /** What the character builds against with the new custom content. */
  content: Content;
  /**
   * The picks that the save removes, as their paths in the entity before the save, such as
   * ["background", "sage", "tool-proficiency-artisans-tools", "smiths-tools"]. A pick under a listed pick is not listed.
   */
  removed: string[][];
  /** The id that the copy gives to a feature or a count of the option that it replaces. The spent uses need it (withCopiedIds). */
  idOf: (id: string) => string;
}

/**
 * Saves a copy in one change. It writes the item into custom under its content type, with the key of its name and with
 * CUSTOM_PACK as its option source, and the option at the path becomes the copy (pickCopy of the engine): its picks stay,
 * but for those that the copy does not offer. The closed entries and the organization of the sheet stay too. An edit with replacedKey replaces that item. content is what the character
 * builds against, without custom. The dialog's Save stores the result, and its line of removed picks shows `removed`
 * before Save. Throws if the name gives no key.
 */
export function saveCopy(
  entity: Entity2014,
  custom: StoredPlugin | undefined,
  content: Content,
  { contentType, path, item, replacedKey }: Customization,
): SavedCopy {
  const { key, stored } = storedCopy(contentType, item);
  if (key === "") throw new Error("The copy needs a name with a letter or a digit");
  const type = tag(contentType);
  const without = replacedKey === undefined || replacedKey === key ? (custom ?? {}) : withoutItem(custom ?? {}, type, tag(replacedKey));
  const next = withItem(without, type, tag(key), stored);
  const withCopy = characterContent(content, next);
  const picked = engine2014().pickCopy(entity, path, key, optionsOf(characterContent(content, custom)), optionsOf(withCopy));
  const idOf = engine2014().copiedId(path, key);
  return { ...picked, entity: withSheetIds(picked.entity, idOf), custom: next, key, content: withCopy, idOf };
}

/** The entity with other ids for its closed entries and for the entries of its organization. */
function withSheetIds(entity: Entity2014, idOf: (id: string) => string): Entity2014 {
  const closed = closedIds(entity);
  const next = closed.some((id) => idOf(id) !== id) ? setClosedIds(entity, closed.map(idOf)) : entity;
  const [now, moved] = [organization(next), organization(next, idOf)];
  return sameJson(now, moved) ? next : setOrganization(next, moved);
}

/** The play state after a copy took the place of an option (SavedCopy.idOf): the spent uses stay spent. */
export const withCopiedIds = (play: StoredPlay, idOf: (id: string) => string): StoredPlay => ({
  ...play,
  spent: Object.fromEntries(Object.entries(play.spent).map(([id, count]) => [idOf(id), count])),
});
