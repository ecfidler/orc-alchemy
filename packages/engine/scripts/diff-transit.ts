// Direct DMV verbose Transit-JSON (.strict.json) to plain Entity2014 converter
// without calling @pubdoor/dmv (ORC-239).

import type { OptionValue, StrictOption, StrictSelection } from "../src/core/entity.ts";
import {
  ABILITIES_2014,
  type CustomItemInput2014,
  type CustomItemType2014,
  type Entity2014,
  type EntityValues2014,
  ITEM_LISTS_2014,
  type ItemFactsMap2014,
  type ItemValue2014,
  type Size2014,
  type StartingOwner2014,
} from "../src/rules2014/built.ts";
import { parseDmvWeight } from "./srd51-weights.ts";

const ABILITY_KEYS: ReadonlySet<string> = new Set<string>(ABILITIES_2014);

const EQUIPMENT_SELECTION_KEYS: ReadonlySet<string> = new Set<string>(ITEM_LISTS_2014);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDbIdKey(key: string): boolean {
  return key === "~:db/id" || key === "db/id";
}

/** Strips Transit keyword prefix (`~:`) and namespace (`ns/name` -> `name`). */
export function stripTransitKeyword(raw: string): string {
  const withoutPrefix = raw.startsWith("~:") ? raw.slice(2) : raw;
  const slashIndex = withoutPrefix.lastIndexOf("/");
  return slashIndex >= 0 ? withoutPrefix.slice(slashIndex + 1) : withoutPrefix;
}

function decodeTransitString(raw: string): string {
  return raw.startsWith("~:") ? stripTransitKeyword(raw) : raw;
}

function unwrapTransitArray(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value;
  if (isRecord(value) && Array.isArray(value["~#set"])) return value["~#set"];
  return undefined;
}

function parseIntFromValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^-?\d+$/.test(trimmed)) return Number.parseInt(trimmed, 10);
  }
  return undefined;
}

function parseQuantityValue(value: unknown, fallback: number, min: number): number {
  const parsed = parseIntFromValue(value);
  return parsed !== undefined && parsed >= min ? parsed : fallback;
}

function normalizeRecordKeys(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isDbIdKey(k)) continue;
    out[stripTransitKeyword(k)] = v;
  }
  return out;
}

function convertGenericValue(value: unknown): unknown {
  if (typeof value === "string") return decodeTransitString(value);
  const asArray = unwrapTransitArray(value);
  if (asArray) return asArray.map(convertGenericValue);
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (isDbIdKey(k)) continue;
      out[stripTransitKeyword(k)] = convertGenericValue(v);
    }
    return out;
  }
  return value;
}

function convertAbilityScoreMap(raw: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isDbIdKey(k)) continue;
    const ability = stripTransitKeyword(k);
    if (!ABILITY_KEYS.has(ability)) continue;
    const parsed = parseIntFromValue(v);
    if (parsed !== undefined) out[ability] = parsed;
  }
  return out;
}

/** The starting mark of an item, which DMV keeps as one flag for the class and one for the background. */
function startingMark(normalized: Record<string, unknown>): { starting?: StartingOwner2014 } {
  if (normalized["class-starting-equipment?"] === true) return { starting: "class" };
  return normalized["background-starting-equipment?"] === true ? { starting: "background" } : {};
}

/** An item with its quantity and DMV's `equipped?` flag. A missing flag is off, as the app and DMV read it. */
function convertItemValue(raw: Record<string, unknown>): ItemValue2014 {
  const normalized = normalizeRecordKeys(raw);
  const quantity = parseQuantityValue(normalized.quantity, 1, 0);
  return { quantity, equipped: normalized["equipped?"] === true, ...startingMark(normalized) };
}

function extractOptionValue(normalized: Record<string, unknown>, selectionKey: string): OptionValue | undefined {
  const mapValue = normalized["map-value"];
  // An item with no map has no flag, so it is not equipped.
  if (EQUIPMENT_SELECTION_KEYS.has(selectionKey)) return convertItemValue(isRecord(mapValue) ? mapValue : { quantity: normalized["int-value"] });
  if (mapValue !== undefined && mapValue !== null && isRecord(mapValue)) {
    if (selectionKey === "ability-scores") return convertAbilityScoreMap(mapValue);
    return convertGenericValue(mapValue) as OptionValue;
  }

  const intValue = normalized["int-value"];
  if (intValue !== undefined && intValue !== null) {
    const parsed = parseIntFromValue(intValue);
    if (parsed !== undefined) return parsed;
  }

  const stringValue = normalized["string-value"];
  if (stringValue !== undefined && stringValue !== null) {
    return typeof stringValue === "string" ? decodeTransitString(stringValue) : String(stringValue);
  }

  return undefined;
}

function convertOption(raw: unknown, selectionKey: string): StrictOption {
  if (!isRecord(raw)) {
    throw new Error(`Invalid Transit option in selection "${selectionKey}": expected an object.`);
  }
  const normalized = normalizeRecordKeys(raw);
  if (typeof normalized.key !== "string" || normalized.key.length === 0) {
    throw new Error(`Invalid Transit option in selection "${selectionKey}": missing keyword key.`);
  }

  const option: StrictOption = { key: stripTransitKeyword(normalized.key) };
  const value = extractOptionValue(normalized, selectionKey);
  if (value !== undefined) option.value = value;

  const rawNested = normalized.selections;
  if (rawNested !== undefined && rawNested !== null) {
    const nestedArray = unwrapTransitArray(rawNested);
    if (!nestedArray) {
      throw new Error(`Invalid nested selections under "${selectionKey}/${option.key}": expected an array.`);
    }
    const nested = nestedArray.map(convertSelection);
    if (nested.length > 0) option.selections = nested;
  }

  return option;
}

function convertSelection(raw: unknown): StrictSelection {
  if (!isRecord(raw)) {
    throw new Error("Invalid Transit selection: expected an object.");
  }
  const normalized = normalizeRecordKeys(raw);
  if (typeof normalized.key !== "string" || normalized.key.length === 0) {
    throw new Error("Invalid Transit selection: missing keyword key.");
  }
  const key = stripTransitKeyword(normalized.key);

  if (normalized.options !== undefined && normalized.options !== null) {
    const list = unwrapTransitArray(normalized.options);
    if (!list) {
      throw new Error(`Invalid Transit options for selection "${key}": expected an array or set.`);
    }
    return { key, options: list.map((item) => convertOption(item, key)) };
  }

  if (normalized.option !== undefined && normalized.option !== null) {
    return { key, option: convertOption(normalized.option, key) };
  }

  return { key };
}

function convertNullableSlotKey(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value === "string") return stripTransitKeyword(value);
  return undefined;
}

/** A slot of the worn pair, as the app reads it: `none` is nothing worn, and null is not stored. */
function convertWornSlot(value: unknown): string | null | undefined {
  const key = convertNullableSlotKey(value) ?? undefined;
  return key === "none" ? null : key;
}

/** The items of custom-equipment (gear) or custom-treasure. */
function convertCustomItems(raw: unknown, type: CustomItemType2014): CustomItemInput2014[] {
  const list = unwrapTransitArray(raw);
  if (!list) return [];

  const items: CustomItemInput2014[] = [];
  for (const entry of list) {
    if (!isRecord(entry)) continue;
    const normalized = normalizeRecordKeys(entry);
    const name = typeof normalized.name === "string" ? normalized.name : "";
    const quantity = parseQuantityValue(normalized.quantity, 1, 0);
    const equippedRaw = normalized["equipped?"] ?? normalized.equipped;
    const weight = parseDmvWeight(normalized.weight);
    items.push({
      ...(typeof normalized.id === "string" && normalized.id ? { id: normalized.id } : {}),
      ...(type === "treasure" ? { type } : {}),
      name,
      quantity,
      ...(typeof equippedRaw === "boolean" ? { equipped: equippedRaw } : {}),
      ...(weight !== undefined ? { weight } : {}),
      ...startingMark(normalized),
    });
  }
  return items;
}

/** A string or a key of the values that the app stores: a keyword without its tag, or a text without the escape of the app. */
function convertAppText(text: string): string {
  return text.startsWith("~:") ? text.slice(2) : text.replace(/^~(?=[~^`])/, "");
}

/** A value that the app stores, with plain keys and texts. A "/" stays: it is a part of the identity of an item. */
function convertAppValue(value: unknown): unknown {
  if (typeof value === "string") return convertAppText(value);
  if (Array.isArray(value)) return value.map(convertAppValue);
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, part]) => [convertAppText(key), convertAppValue(part)]));
}

/** The item facts, the size, the variant encumbrance and the AC pick, which the app stores under its own keys. */
function convertAppValues(raw: Record<string, unknown>): Partial<EntityValues2014> {
  const facts = convertAppValue(raw["~:orc-alchemy.items/facts"]);
  const size = convertAppValue(raw["~:orc-alchemy.items/size"]);
  const variantEncumbrance = raw["~:orc-alchemy.items/variant-encumbrance"];
  const pick = convertAppValue(raw["~:orc-alchemy.play/ac-pick"]);
  const pickKey = (key: unknown) => (typeof key === "string" ? key : null);
  return {
    ...(isRecord(facts) ? { itemFacts: facts as ItemFactsMap2014 } : {}),
    ...(typeof size === "string" ? { carryingSizeOverride: size as Size2014 } : {}),
    ...(typeof variantEncumbrance === "boolean" ? { variantEncumbrance } : {}),
    ...(isRecord(pick) && ("armor" in pick || "shield" in pick) ? { acPick: { armor: pickKey(pick.armor), shield: pickKey(pick.shield) } } : {}),
  };
}

function convertValues(raw: unknown): Partial<EntityValues2014> | undefined {
  if (!isRecord(raw)) return undefined;
  const normalized = normalizeRecordKeys(raw);
  const values: Partial<EntityValues2014> = convertAppValues(raw);

  if (typeof normalized["character-name"] === "string") {
    values.name = normalized["character-name"];
  }

  const wornArmor = convertWornSlot(normalized["worn-armor"]);
  if (wornArmor !== undefined) values.wornArmor = wornArmor;

  const wieldedShield = convertWornSlot(normalized["wielded-shield"]);
  if (wieldedShield !== undefined) values.wieldedShield = wieldedShield;

  const mainHand = convertNullableSlotKey(normalized["main-hand-weapon"]);
  if (mainHand !== undefined) values.mainHandWeapon = mainHand;

  const offHand = convertNullableSlotKey(normalized["off-hand-weapon"]);
  if (offHand !== undefined) values.offHandWeapon = offHand;

  const attuned = unwrapTransitArray(normalized["attuned-magic-items"]);
  if (attuned) {
    values.attunedItems = attuned.filter((item): item is string => typeof item === "string").map(stripTransitKeyword);
  }

  const customItems = [...convertCustomItems(normalized["custom-equipment"], "gear"), ...convertCustomItems(normalized["custom-treasure"], "treasure")];
  if (customItems.length > 0) {
    values.customItems = customItems;
  }

  return Object.keys(values).length > 0 ? values : undefined;
}

/**
 * Converts a DMV verbose Transit-JSON `.strict.json` object directly into a
 * plain `Entity2014` without calling `@pubdoor/dmv`.
 */
export function transitToEntity2014(raw: unknown): Entity2014 {
  if (!isRecord(raw)) {
    throw new Error("Invalid Transit strict entity: expected a JSON object.");
  }
  const normalized = normalizeRecordKeys(raw);
  const rawSelections = unwrapTransitArray(normalized.selections);
  if (!rawSelections) {
    throw new Error('Invalid Transit strict entity: missing "~:orcpub.entity.strict/selections" array.');
  }

  const selections = rawSelections.map(convertSelection);
  const values = convertValues(normalized.values);
  return values ? { selections, values } : { selections };
}
