// The values of a strict entity of the old engine as the plain values of the
// 2014 engine: the name, the items, the prepared spells and the details. A
// value that no reader knows stays under `other`.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { nameToKey } from "../core/template.ts";
import {
  CARRY_SIZE_FACTORS,
  type CharacterDetails2014,
  type CustomItemInput2014,
  type CustomItemType2014,
  type EntityValues2014,
  type ItemFactsMap2014,
  type ItemValue2014,
  type Size2014,
  type StartingOwner2014,
  type WornPair2014,
} from "../rules2014/built.ts";
import { isNoWeight, parseDmvWeight } from "./dmv-weight.ts";
import { anyItems, isStoredMap, isStoredText, type StoredMap, type StoredValue, textOf, untag } from "./stored.ts";
import { readItemFacts } from "./strict-facts.ts";
import { entriesOf, isEmptyValue, partsOf, readInteger, readKey, readQuantity, safeInteger, untaggedValue } from "./strict-parts.ts";

/** The names of a class by its key, for the prepared spells of an old record. A class that no content has gives none. */
export type ClassNames = (classKey: string) => readonly string[];

type Values = Partial<EntityValues2014>;

const readText = (value: StoredValue): string | undefined => (isStoredText(value) ? textOf(value) : undefined);
const readBoolean = (value: StoredValue): boolean | undefined => (typeof value === "boolean" ? value : undefined);

// The items.

/** The starting mark of an item, which the old app keeps as one flag for the class and one for the background. */
function startingMark(parts: StoredMap): { starting?: StartingOwner2014 } {
  if (parts["class-starting-equipment?"] === true) return { starting: "class" };
  return parts["background-starting-equipment?"] === true ? { starting: "background" } : {};
}

/** An item with its quantity and its `equipped?` flag. A missing flag is off, as in the old app. */
export function readItemState(map: StoredMap): ItemValue2014 {
  const parts = partsOf(map);
  return { quantity: readQuantity(parts.quantity), equipped: parts["equipped?"] === true, ...startingMark(parts) };
}

/** The fields of a custom item that the engine has. */
const CUSTOM_ITEM_FIELDS: ReadonlySet<string> = new Set([
  ...["id", "name", "quantity", "weight", "equipped?", "equipped"],
  ...["class-starting-equipment?", "background-starting-equipment?"],
]);

/** Fields of a custom item that the engine does not have, or that it cannot read. */
export interface CustomItemIssue {
  reason: "custom-item-fields";
  name: string;
  fields: string[];
}

/** The weight of a custom item, or null for one that it cannot read. A weight below 0 is 0. */
function readWeight(value: StoredValue | undefined): number | null | undefined {
  if (isNoWeight(value)) return undefined;
  const pounds = parseDmvWeight(value);
  return pounds === undefined || !Number.isFinite(pounds) ? null : Math.max(0, pounds);
}

function readCustomItem(item: StoredMap, type: CustomItemType2014, report: (issue: CustomItemIssue) => void): CustomItemInput2014 {
  const parts = partsOf(item);
  const [id, name = ""] = [readText(parts.id ?? null), readText(parts.name ?? null)];
  const equipped = readBoolean(parts["equipped?"] ?? parts.equipped ?? null);
  const weight = readWeight(parts.weight);
  const unread = new Set([
    ...(weight === null ? ["weight"] : []),
    ...(readText(parts.id ?? null) === undefined ? ["id"] : []),
    ...(readText(parts.name ?? null) === undefined ? ["name"] : []),
    ...(equipped === undefined ? ["equipped?", "equipped"] : []),
  ]);
  const isLost = (field: string) => !CUSTOM_ITEM_FIELDS.has(field) || unread.has(field);
  const fields = Object.entries(parts).flatMap(([field, value]) => (isLost(field) && !isEmptyValue(value) ? [field] : []));
  if (fields.length > 0) report({ reason: "custom-item-fields", name, fields });
  return {
    ...(id ? { id } : {}),
    ...(type === "treasure" ? { type } : {}),
    name,
    quantity: readQuantity(parts.quantity),
    ...(equipped !== undefined ? { equipped } : {}),
    ...(typeof weight === "number" ? { weight } : {}),
    ...startingMark(parts),
  };
}

/** One of the two hands. The app writes null for an empty hand. */
const readHand = (value: StoredValue): string | null | undefined => (value === null ? null : readKey(value));

/** A slot of the worn pair, as the app reads it: `none` is nothing worn, and null is not stored. */
function readWornSlot(value: StoredValue): string | null | undefined {
  const key = readKey(value);
  return key === "none" ? null : key;
}

const readKeys = (value: StoredValue): string[] | undefined => anyItems(value)?.flatMap((item) => readKey(item) ?? []);

const readFacts = (value: StoredValue): ItemFactsMap2014 | undefined => (isStoredMap(value) ? readItemFacts(untaggedValue(value)) : undefined);

function readSize(value: StoredValue): Size2014 | undefined {
  const size = readKey(value);
  return size !== undefined && Object.hasOwn(CARRY_SIZE_FACTORS, size) ? (size as Size2014) : undefined;
}

/** The AC pick of the app. One of its two slots can be missing, which is none. A slot that is not a key makes the pick not valid. */
function readAcPick(value: StoredValue): WornPair2014 | undefined {
  if (!isStoredMap(value)) return undefined;
  const parts = partsOf(value);
  if (parts.armor === undefined && parts.shield === undefined) return undefined;
  const [armor, shield] = [readHand(parts.armor ?? null), readHand(parts.shield ?? null)];
  return armor === undefined || shield === undefined ? undefined : { armor, shield };
}

// The prepared spells.

/** R2: the class names with their prepared spells, from a list of records or from the map of an unsaved record. */
function preparedEntries(value: StoredValue): [className: string, spells: StoredValue][] | undefined {
  if (isStoredMap(value)) return Object.entries(value).map(([name, spells]) => [textOf(name), spells]);
  return anyItems(value)?.flatMap((record) => {
    const { "class-name": name = null, "prepared-spells": spells = null } = isStoredMap(record) ? partsOf(record) : {};
    const className = readText(name);
    return className === undefined ? [] : [[className, spells]];
  });
}

/** The name of a class without its pack: "Artificer (Kibbles)" gives "Artificer". */
const withoutPack = (name: string) => name.replace(/ \(.*\)$/, "");

/**
 * The key of the class that has a name. A name that no class has is that of the one class of the character that no
 * content has, because its pack is off. With none or several such classes, it gives the key of the name.
 */
function classKeyOf(name: string, classKeys: readonly string[], classNames: ClassNames): string {
  const base = withoutPack(name);
  const found =
    classKeys.find((key) => classNames(key).includes(name)) ?? classKeys.find((key) => classNames(key).some((other) => withoutPack(other) === base));
  if (found !== undefined) return found;
  const ownKey = nameToKey(base);
  const missing = classKeys.filter((key) => classNames(key).length === 0);
  // A class that the character had before is in the content, and its spells do not go to the missing one.
  return missing.length === 1 && classNames(ownKey).length === 0 ? missing[0] : ownKey;
}

/** The prepared spells by class key. A class with none has no entry. */
function readPrepared(value: StoredValue, classKeys: readonly string[], classNames: ClassNames): Record<string, string[]> | undefined {
  const entries = preparedEntries(value);
  if (entries === undefined) return undefined;
  const prepared: Record<string, string[]> = {};
  for (const [name, spells] of entries) {
    const keys = readKeys(spells) ?? [];
    const classKey = classKeyOf(name, classKeys, classNames);
    if (keys.length > 0) prepared[classKey] = [...new Set([...(prepared[classKey] ?? []), ...keys])];
  }
  return prepared;
}

// The details.

/** The texts of the details by their key in the old app. */
const DETAIL_TEXTS = {
  "player-name": "playerName",
  age: "age",
  sex: "sex",
  height: "height",
  weight: "weight",
  hair: "hair",
  eyes: "eyes",
  skin: "skin",
  "personality-trait-1": "personalityTrait1",
  "personality-trait-2": "personalityTrait2",
  ideals: "ideals",
  bonds: "bonds",
  flaws: "flaws",
  description: "description",
  notes: "notes",
  "image-url": "imageUrl",
  "faction-name": "factionName",
  "faction-image-url": "factionImageUrl",
} as const satisfies Record<string, keyof CharacterDetails2014>;

/** R5: the experience points can be a text. A text that is blank or not a number gives 0. */
function readXps(value: StoredValue): number | undefined {
  if (typeof value === "string") return Math.max(0, readInteger(value) ?? 0);
  return typeof value === "number" ? Math.max(0, safeInteger(value)) : undefined;
}

/** A text of the details. A number is a text too. An empty one is left out. */
const readDetail = (value: StoredValue): string | undefined => (typeof value === "number" ? String(value) : readText(value) || undefined);

// All values.

/** The values of the play state. strict-play.ts reads them. */
export const PLAY_VALUES = [
  "current-hit-points",
  "features-used",
  "slots-used",
  "orc-alchemy.play/temp-hit-points",
  "orc-alchemy.play/death-saves",
  "orc-alchemy.play/hit-dice-spent",
  "orc-alchemy.play/uses-spent",
  "orc-alchemy.play/spent",
  "orc-alchemy.play/concentration",
  "orc-alchemy.play/conditions",
  "orc-alchemy.play/exhaustion",
  "orc-alchemy.play/inspiration",
] as const;

/** Values with no use in a file: the old app removes the two marks of a picture that did not load each time it saves. */
const IGNORED: ReadonlySet<string> = new Set([...PLAY_VALUES, "image-url-failed", "faction-image-url-failed"]);

const OLD_NAMESPACE = /^orcpub\.dnd\.e5\.(?:character|spells)\//;

/** The name of a value: bare for one of the old app, also without a namespace (R7), and with its namespace for one of the new app. */
export const valueName = (storedKey: string): string => untag(storedKey).replace(OLD_NAMESPACE, "");

/** The value of each name. A key with a namespace wins over the same old key without one. */
export function valuesByName(raw: StoredMap): Map<string, { key: string; value: StoredValue }> {
  const byName = new Map<string, { key: string; value: StoredValue }>();
  for (const [storedKey, value] of entriesOf(raw)) {
    const [name, key] = [valueName(storedKey), untag(storedKey)];
    if (key !== name || !byName.has(name)) byName.set(name, { key, value });
  }
  return byName;
}

/** The object without its undefined values. */
const defined = <T extends object>(parts: T): T => Object.fromEntries(Object.entries(parts).filter(([, value]) => value !== undefined)) as T;

const filled = <T extends object>(value: T): T | undefined => (Object.keys(value).length > 0 ? value : undefined);

interface ValuesOptions {
  classNames?: ClassNames;
  report: (issue: CustomItemIssue) => void;
}

/** The plain values of a strict entity with these classes, without its play state. A value that is empty is left out. */
export function valuesOfStrict(raw: StoredMap, classKeys: readonly string[], { classNames = (key) => [key], report }: ValuesOptions): Values {
  const rest = valuesByName(raw);
  for (const name of IGNORED) rest.delete(name);
  /** Reads a value. One that the reader does not take stays in `rest`. */
  const take = <T>(name: string, read: (value: StoredValue) => T | undefined): T | undefined => {
    const stored = rest.get(name);
    const result = stored && read(stored.value);
    if (result !== undefined) rest.delete(name);
    return result;
  };

  /** The items of custom-equipment (gear) or custom-treasure. */
  const takeCustomItems = (name: string, type: CustomItemType2014) =>
    take(name, (value) =>
      anyItems(value)
        ?.filter(isStoredMap)
        .map((item) => readCustomItem(item, type, report)),
    ) ?? [];

  const attuned = take("attuned-magic-items", readKeys);
  const customItems = [...takeCustomItems("custom-equipment", "gear"), ...takeCustomItems("custom-treasure", "treasure")];
  const values: Values = {
    name: take("character-name", readText),
    wornArmor: take("worn-armor", readWornSlot),
    wieldedShield: take("wielded-shield", readWornSlot),
    mainHandWeapon: take("main-hand-weapon", readHand),
    offHandWeapon: take("off-hand-weapon", readHand),
    attunedItems: attuned?.length ? attuned : undefined,
    customItems: customItems.length > 0 ? customItems : undefined,
    itemFacts: filled(take("orc-alchemy.items/facts", readFacts) ?? {}),
    carryingSizeOverride: take("orc-alchemy.items/size", readSize),
    variantEncumbrance: take("orc-alchemy.items/variant-encumbrance", readBoolean),
    acPick: take("orc-alchemy.play/ac-pick", readAcPick),
    preparedSpells: filled(take("prepared-spells-by-class", (value) => readPrepared(value, classKeys, classNames)) ?? {}),
    details: filled(
      defined<CharacterDetails2014>({
        xps: take("xps", readXps),
        ...Object.fromEntries(Object.entries(DETAIL_TEXTS).map(([name, detail]) => [detail, take(name, readDetail)])),
      }),
    ),
    other: filled(Object.fromEntries([...rest.values()].flatMap(({ key, value }) => (isEmptyValue(value) ? [] : [[key, untaggedValue(value)]])))),
  };
  return defined(values);
}
