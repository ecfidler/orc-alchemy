// Loaded 2014 (SRD 5.1) content with deterministic 3-layer precedence:
// characterCustom > enabled user packs (last enabled wins) > built-in SRD 5.1.
// All keys stay bare under Contract C3 (no `srd51:` prefix).

import { pruneCharacterCustom as pruneCharacterCustomCore, resolveByPrecedence } from "../core/custom.ts";
import type { ChoiceTree } from "../core/entity.ts";
import type { ContentLayer, OptionGrant } from "../core/modifiers.ts";
import {
  type ExhaustionLevel2014,
  type Pack2014,
  RECORD_TYPES_2014,
  type Records2014,
  type RecordType2014,
  SRD51_MONSTERS_PACK,
  SRD51_PACK,
} from "../format/srd51-schema.ts";

/** Loaded 2014 packs and optional character-scoped custom layer. */
export interface Content2014 {
  packs: readonly Pack2014[];
  characterCustom?: Pack2014;
}

/** One record entry returned from `recordsOf2014` and `listRecords2014` with bare C3 key. */
export interface RecordEntry2014<T extends RecordType2014> {
  key: string;
  reference: string;
  record: Records2014[T];
}

const BUILT_IN_PACK_IDS = new Set<string>([SRD51_PACK, SRD51_MONSTERS_PACK]);
const RECORD_TYPE_SET = new Set<string>(RECORD_TYPES_2014);

/** Record types whose chosen option key may match `nameToKey(record.name)`. */
export const KEYED_BY_NAME_TYPES_2014: ReadonlySet<string> = new Set(["backgrounds", "subraces", "subclasses", "invocations", "boons"]);

const CONTENT_PACK_METADATA_KEYS: ReadonlySet<string> = new Set(["format", "version", "rules", "pack", "exhaustionLevels", "deathSaveRules"]);

function isBuiltInPack(packId: string): boolean {
  return BUILT_IN_PACK_IDS.has(packId);
}

function isRecordType2014(value: string): value is RecordType2014 {
  return RECORD_TYPE_SET.has(value);
}

function isPackEnvelope(custom: Record<string, unknown>): boolean {
  return typeof custom.rules === "string" && typeof custom.pack === "object" && custom.pack !== null && !Array.isArray(custom.pack);
}

/** The key by which a lookup finds a record: its option key, or its key in the homebrew pack (ORC-402). */
type LookupKey = "key" | "storedKey";

/** The race of a subrace, or the class of a subclass. */
const parentOf = (record: { key: string; raceKey?: string; classKey?: string }): string | undefined => record.raceKey ?? record.classKey;

type KeyedRecord = { key: string; storedKey?: string; raceKey?: string; classKey?: string };

/** The records of each list by their lookup key. A build with large homebrew packs looks up thousands of records. */
const recordIndexes = new WeakMap<readonly unknown[], Partial<Record<LookupKey, ReadonlyMap<string, readonly KeyedRecord[]>>>>();

/** The records by one of their keys. The Bun version of the import and report scripts has no `Map.groupBy`. */
function indexOf(records: readonly KeyedRecord[], by: LookupKey): ReadonlyMap<string, readonly KeyedRecord[]> {
  const index = new Map<string, KeyedRecord[]>();
  for (const record of records) {
    const key = record[by];
    if (key === undefined) continue;
    const same = index.get(key);
    if (same) same.push(record);
    else index.set(key, [record]);
  }
  return index;
}

/** The records of a list with a key, in the order of the list. The list of a loaded pack does not change. */
function recordsWithKey(records: readonly KeyedRecord[], key: string, by: LookupKey): readonly KeyedRecord[] {
  let indexes = recordIndexes.get(records);
  if (indexes === undefined) {
    indexes = {};
    recordIndexes.set(records, indexes);
  }
  indexes[by] ??= indexOf(records, by);
  return indexes[by].get(key) ?? [];
}

function findInPack<T extends RecordType2014>(
  pack: Pack2014 | undefined,
  type: T,
  key: string,
  { by = "key", parentKey }: { by?: LookupKey; parentKey?: string } = {},
): Records2014[T] | undefined {
  const records = pack?.[type] as readonly KeyedRecord[] | undefined;
  if (records === undefined) return undefined;
  return recordsWithKey(records, key, by).find((record) => parentKey === undefined || parentOf(record) === parentKey) as Records2014[T] | undefined;
}

function hasKeyInAnyType(pack: Pack2014, key: string): boolean {
  return RECORD_TYPES_2014.some((type) => findInPack(pack, type, key) !== undefined);
}

function splitPacks(packs: readonly Pack2014[]): { builtInPacks: Pack2014[]; userPacks: Pack2014[] } {
  const builtInPacks: Pack2014[] = [];
  const userPacks: Pack2014[] = [];
  for (const pack of packs) {
    if (isBuiltInPack(pack.pack.id)) builtInPacks.push(pack);
    else userPacks.push(pack);
  }
  return { builtInPacks, userPacks };
}

/**
 * Finds the record of `type` with bare DMV key `key`, following strict 3-layer
 * precedence: `characterCustom` > last enabled user pack > built-in `srd51`.
 * When no layer has the key, a record of a homebrew pack that has it as its
 * stored key matches (ORC-402). Two races can each have a subrace with the
 * same key, and two classes a subclass: `parentKey`, the race or the class,
 * tells them apart.
 */
export function findRecord2014<T extends RecordType2014>(content: Content2014, type: T, key: string, parentKey?: string): Records2014[T] | undefined {
  const find = (by: LookupKey) => findBy(content, type, key, { by, parentKey });
  return find("key") ?? (KEYED_BY_NAME_TYPES_2014.has(type) ? find("storedKey") : undefined);
}

function findBy<T extends RecordType2014>(
  content: Content2014,
  type: T,
  key: string,
  lookup: { by: LookupKey; parentKey?: string },
): Records2014[T] | undefined {
  const { builtInPacks, userPacks } = splitPacks(content.packs);
  let builtIn: Records2014[T] | undefined;
  for (let i = builtInPacks.length - 1; i >= 0; i -= 1) {
    const match = findInPack(builtInPacks[i], type, key, { parentKey: lookup.parentKey });
    if (match) {
      builtIn = match;
      break;
    }
  }
  return resolveByPrecedence({
    characterCustom: findInPack(content.characterCustom, type, key, lookup),
    userPacks: userPacks.map((pack) => findInPack(pack, type, key, lookup)),
    builtIn,
  })?.value;
}

/** What makes a record the same in two layers. Two races, or two classes, can each have an option with the same key. */
function identityOf(record: { key: string; raceKey?: string; classKey?: string }): string {
  return `${parentOf(record) ?? ""}/${record.key}`;
}

/** The merged records of each content by type. A build reads the same lists many times. */
const recordLists = new WeakMap<Content2014, Map<RecordType2014, readonly RecordEntry2014<RecordType2014>[]>>();

/**
 * Returns every record of `type` in `content` with bare DMV keys.
 * Precedence deduplicates by bare key, and for a subrace or a subclass also by its race or class: `characterCustom` > last enabled user pack > built-in `srd51`.
 */
export function recordsOf2014<T extends RecordType2014>(content: Content2014, type: T): RecordEntry2014<T>[] {
  let lists = recordLists.get(content);
  if (lists === undefined) {
    lists = new Map();
    recordLists.set(content, lists);
  }
  const known = lists.get(type) ?? mergedRecords(content, type);
  lists.set(type, known);
  // A copy, because a caller can sort its list.
  return [...known] as RecordEntry2014<T>[];
}

function mergedRecords<T extends RecordType2014>(content: Content2014, type: T): RecordEntry2014<T>[] {
  const { builtInPacks, userPacks } = splitPacks(content.packs);
  const byKey = new Map<string, RecordEntry2014<T>>();
  const addPack = (pack: Pack2014) => {
    for (const record of pack[type] as Records2014[T][]) {
      byKey.set(identityOf(record), { key: record.key, reference: record.key, record });
    }
  };
  for (const pack of builtInPacks) addPack(pack);
  for (const pack of userPacks) addPack(pack);
  if (content.characterCustom) addPack(content.characterCustom);
  return [...byKey.values()];
}

/**
 * Resolves which content layer owns bare key `key` (plus `packId` when from a
 * user pack, and bare `recordKey`). `parentKey` is the race of a subrace, or
 * the class of a subclass.
 */
export function layerOf2014(
  content: Content2014,
  key: string,
  type?: RecordType2014,
  parentKey?: string,
): { layer: ContentLayer; packId?: string; recordKey: string } {
  if (content.characterCustom) {
    const inCustom =
      type !== undefined ? findInPack(content.characterCustom, type, key, { parentKey }) !== undefined : hasKeyInAnyType(content.characterCustom, key);
    if (inCustom) return { layer: "characterCustom", recordKey: key };
  }

  for (let i = content.packs.length - 1; i >= 0; i -= 1) {
    const candidate = content.packs[i];
    if (isBuiltInPack(candidate.pack.id)) continue;
    const found = type !== undefined ? findInPack(candidate, type, key, { parentKey }) !== undefined : hasKeyInAnyType(candidate, key);
    if (found) return { layer: "pack", packId: candidate.pack.id, recordKey: key };
  }

  return { layer: "built-in", recordKey: key };
}

/** Builds an `OptionGrant` (without `choicePath`, which the build fills in) for a bare 2014 key. */
export function grantFor2014(
  content: Content2014,
  key: string,
  recordType: string,
  featureName?: string,
  extra?: { parentKey?: string; grantKey?: string; grantMode?: "fixed" | "picked" },
): OptionGrant {
  const { layer, packId, recordKey } = layerOf2014(content, key, isRecordType2014(recordType) ? recordType : undefined, extra?.parentKey);
  return {
    layer,
    ...(packId !== undefined ? { packId } : {}),
    recordType,
    recordKey,
    ...(featureName !== undefined ? { featureName } : {}),
    ...(extra?.grantKey !== undefined ? { grantKey: extra.grantKey } : {}),
    ...(extra?.grantMode !== undefined ? { grantMode: extra.grantMode } : {}),
  };
}

/**
 * Drops every custom record not referenced by a chosen option on `entity`.
 * Preserves 2014 pack envelope metadata when at least one record remains.
 */
export function pruneCharacterCustom2014<T extends Record<string, unknown>>(entity: ChoiceTree, custom: T | undefined): T | undefined {
  if (!custom) return undefined;
  const isPack = isPackEnvelope(custom);
  return pruneCharacterCustomCore(entity, custom, {
    keyedByNameTypes: KEYED_BY_NAME_TYPES_2014,
    metadataKeys: isPack ? CONTENT_PACK_METADATA_KEYS : undefined,
    preserveEmptyArrays: isPack,
    otherKeysOf: (_type, _key, { storedKey }) => [storedKey],
  });
}

/** Reference catalogs and prose blocks resolved from loaded 2014 content. */
export interface Srd51Catalogs {
  exhaustionLevels: readonly ExhaustionLevel2014[];
  deathSaveRules: readonly string[];
  abilities: readonly Records2014["abilities"][];
  skills: readonly Records2014["skills"][];
  damageTypes: readonly Records2014["damageTypes"][];
  conditions: readonly Records2014["conditions"][];
  languages: readonly Records2014["languages"][];
  tools: readonly Records2014["tools"][];
  weaponProperties: readonly Records2014["weaponProperties"][];
  sizes: readonly Records2014["sizes"][];
  creatureTypes: readonly Records2014["creatureTypes"][];
  alignments: readonly Records2014["alignments"][];
  challengeRatings: readonly Records2014["challengeRatings"][];
  magicItemTypes: readonly Records2014["magicItemTypes"][];
  magicItemRarities: readonly Records2014["magicItemRarities"][];
  featPrerequisites: readonly Records2014["featPrerequisites"][];
}

function resolveProse<T>(content: Content2014, read: (pack: Pack2014) => readonly T[]): readonly T[] {
  const { builtInPacks, userPacks } = splitPacks(content.packs);
  const nonEmpty = (pack: Pack2014 | undefined): readonly T[] | undefined => {
    if (!pack) return undefined;
    const list = read(pack);
    return list.length > 0 ? list : undefined;
  };
  let builtIn: readonly T[] | undefined;
  for (let i = builtInPacks.length - 1; i >= 0; i -= 1) {
    const list = nonEmpty(builtInPacks[i]);
    if (list) {
      builtIn = list;
      break;
    }
  }
  return (
    resolveByPrecedence({
      characterCustom: nonEmpty(content.characterCustom),
      userPacks: userPacks.map((pack) => nonEmpty(pack)),
      builtIn,
    })?.value ?? []
  );
}

/** Returns the SRD 5.1 prose metadata and reference catalogs resolved across `content`. */
export function srd51Catalogs(content: Content2014): Srd51Catalogs {
  const list = <T extends RecordType2014>(type: T) => recordsOf2014(content, type).map((entry) => entry.record);
  return {
    exhaustionLevels: resolveProse(content, (pack) => pack.exhaustionLevels),
    deathSaveRules: resolveProse(content, (pack) => pack.deathSaveRules),
    abilities: list("abilities"),
    skills: list("skills"),
    damageTypes: list("damageTypes"),
    conditions: list("conditions"),
    languages: list("languages"),
    tools: list("tools"),
    weaponProperties: list("weaponProperties"),
    sizes: list("sizes"),
    creatureTypes: list("creatureTypes"),
    alignments: list("alignments"),
    challengeRatings: list("challengeRatings"),
    magicItemTypes: list("magicItemTypes"),
    magicItemRarities: list("magicItemRarities"),
    featPrerequisites: list("featPrerequisites"),
  };
}
