// Character-scoped custom content helpers: pruning unused records and
// resolving content layers by deterministic precedence.

import { type ChoiceTree, flattenOptions } from "./entity.ts";
import type { ContentLayer } from "./modifiers.ts";
import { nameToKey } from "./template.ts";

/** Options configuring generic `pruneCharacterCustom` behavior for a rules layer or envelope. */
export interface PruneCustomOptions {
  /** Bucket keys whose chosen option key may match `nameToKey(record.name)`. */
  keyedByNameTypes?: ReadonlySet<string>;
  /** Top-level metadata keys copied verbatim without counting as kept records. */
  metadataKeys?: ReadonlySet<string>;
  /** The other keys that an option for a record can have, such as a stored key. `key` is the key of the record. */
  otherKeysOf?: (bucketName: string, key: string, record: Readonly<Record<string, unknown>>) => readonly unknown[];
  /** Keep empty array buckets as `[]` when at least one record across all buckets remains. */
  preserveEmptyArrays?: boolean;
}

function bareKey(key: string): string {
  const colon = key.indexOf(":");
  return colon >= 0 ? key.slice(colon + 1) : key;
}

function collectSelectedKeys(entity: ChoiceTree): Set<string> {
  const keys = new Set<string>();
  for (const flat of flattenOptions(entity)) {
    const optionKey = flat.path[flat.path.length - 1];
    if (!optionKey) continue;
    keys.add(optionKey);
    const bare = bareKey(optionKey);
    if (bare !== optionKey) keys.add(bare);
  }
  return keys;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether a chosen option names a record of the bucket. */
function selectionTest(selected: ReadonlySet<string>, bucketName: string, { keyedByNameTypes, otherKeysOf }: PruneCustomOptions) {
  const keyedByName = keyedByNameTypes?.has(bucketName) ?? false;
  return (key: string, record: Readonly<Record<string, unknown>>): boolean => {
    const { name } = record;
    const nameKeys = keyedByName && typeof name === "string" && name.length > 0 ? [nameToKey(name)] : [];
    return [key, ...nameKeys, ...(otherKeysOf?.(bucketName, key, record) ?? [])].some(
      (candidate) => typeof candidate === "string" && (selected.has(candidate) || selected.has(bareKey(candidate))),
    );
  };
}

type SelectionTest = ReturnType<typeof selectionTest>;

function pruneArrayBucket(
  bucket: readonly unknown[],
  isSelected: SelectionTest,
  { preserveEmptyArrays = false }: PruneCustomOptions,
): { value?: unknown[]; keptCount: number; changed: boolean } {
  if (bucket.length === 0) {
    return preserveEmptyArrays ? { value: bucket as unknown[], keptCount: 0, changed: false } : { keptCount: 0, changed: true };
  }
  const kept = bucket.filter((entry) => isPlainObject(entry) && typeof entry.key === "string" && isSelected(entry.key, entry));
  if (kept.length === bucket.length) return { value: bucket as unknown[], keptCount: kept.length, changed: false };
  if (kept.length > 0) return { value: kept, keptCount: kept.length, changed: true };
  return preserveEmptyArrays ? { value: [], keptCount: 0, changed: true } : { keptCount: 0, changed: true };
}

function pruneMapBucket(bucket: Record<string, unknown>, isSelected: SelectionTest): { value?: Record<string, unknown>; keptCount: number; changed: boolean } {
  const entries = Object.entries(bucket);
  if (entries.length === 0) return { keptCount: 0, changed: true };
  const kept = entries.filter(([key, value]) => isSelected(key, isPlainObject(value) ? value : {}));
  if (kept.length === entries.length) return { value: bucket, keptCount: kept.length, changed: false };
  return kept.length > 0 ? { value: Object.fromEntries(kept), keptCount: kept.length, changed: true } : { keptCount: 0, changed: true };
}

/**
 * Drops every custom record not referenced by a chosen option on `entity`.
 * Returns the original `custom` reference when nothing is dropped, and
 * `undefined` when zero custom records remain across all record buckets.
 */
export function pruneCharacterCustom<T extends Record<string, unknown>>(
  entity: ChoiceTree,
  custom: T | undefined,
  options: PruneCustomOptions = {},
): T | undefined {
  if (!custom) return undefined;
  const selected = collectSelectedKeys(entity);
  const result: Record<string, unknown> = {};
  let keptRecords = 0;
  let changed = false;

  for (const [bucketName, bucket] of Object.entries(custom)) {
    if (options.metadataKeys?.has(bucketName)) {
      result[bucketName] = bucket;
      continue;
    }
    if (bucket === undefined) {
      changed = true;
      continue;
    }
    const isSelected = selectionTest(selected, bucketName, options);
    if (Array.isArray(bucket)) {
      const pruned = pruneArrayBucket(bucket, isSelected, options);
      keptRecords += pruned.keptCount;
      if (pruned.changed) changed = true;
      if (pruned.value !== undefined) result[bucketName] = pruned.value;
      continue;
    }
    if (isPlainObject(bucket)) {
      const pruned = pruneMapBucket(bucket, isSelected);
      keptRecords += pruned.keptCount;
      if (pruned.changed) changed = true;
      if (pruned.value !== undefined) result[bucketName] = pruned.value;
      continue;
    }
    result[bucketName] = bucket;
  }

  if (keptRecords === 0) return undefined;
  return changed ? (result as T) : custom;
}

/**
 * Resolves a value across content layers in deterministic precedence order:
 * `characterCustom` > last defined entry in `userPacks` > `builtIn`.
 */
export function resolveByPrecedence<T>(layers: {
  characterCustom?: T;
  userPacks?: readonly (T | undefined)[];
  builtIn?: T;
}): { value: T; layer: ContentLayer; packIndex?: number } | undefined {
  if (layers.characterCustom !== undefined) {
    return { value: layers.characterCustom, layer: "characterCustom" };
  }
  if (layers.userPacks) {
    for (let i = layers.userPacks.length - 1; i >= 0; i -= 1) {
      const candidate = layers.userPacks[i];
      if (candidate !== undefined) return { value: candidate, layer: "pack", packIndex: i };
    }
  }
  if (layers.builtIn !== undefined) {
    return { value: layers.builtIn, layer: "built-in" };
  }
  return undefined;
}
