// The loaded content that the converter and the hooks read: the packs, by
// record type and reference, with layered precedence:
// characterCustom > enabled user packs (last wins) > built-in SRD packs.

import { pruneCharacterCustom as pruneCharacterCustomCore, resolveByPrecedence } from "../core/custom.ts";
import type { ChoiceTree } from "../core/entity.ts";
import type { ContentLayer, OptionGrant } from "../core/modifiers.ts";
import { parseReference, referenceTo, SRD_MONSTERS_PACK, SRD_PACK } from "../format/keys.ts";
import { type Pack, RECORD_TYPES, type Records, type RecordType } from "../format/schema.ts";
import type { HookRegistry } from "./hooks/hook.ts";

/** The loaded packs that references resolve against, and the hooks of the engine. */
export interface Content {
  packs: readonly Pack[];
  characterCustom?: Pack;
  hooks?: HookRegistry;
}

const BUILT_IN_PACK_IDS = new Set<string>([SRD_PACK, SRD_MONSTERS_PACK]);
const RECORD_TYPE_SET = new Set<string>(RECORD_TYPES);

/** Record types whose chosen option key may match `nameToKey(record.name)`. */
export const KEYED_BY_NAME_TYPES: ReadonlySet<string> = new Set(["backgrounds", "subraces", "subclasses", "invocations", "boons"]);

const CONTENT_PACK_METADATA_KEYS: ReadonlySet<string> = new Set(["format", "version", "rules", "pack"]);

function isContentPackEnvelope(custom: Record<string, unknown>): boolean {
  return typeof custom.rules === "string" && typeof custom.pack === "object" && custom.pack !== null && !Array.isArray(custom.pack);
}

/**
 * Drops every custom record not referenced by a chosen option on `entity`.
 * Preserves `ContentPack` envelope metadata and empty record-type arrays when
 * at least one record remains, and returns `undefined` when none remain.
 */
export function pruneCharacterCustom<T extends Record<string, unknown>>(entity: ChoiceTree, custom: T | undefined): T | undefined {
  if (!custom) return undefined;
  const isPack = isContentPackEnvelope(custom);
  return pruneCharacterCustomCore(entity, custom, {
    keyedByNameTypes: KEYED_BY_NAME_TYPES,
    metadataKeys: isPack ? CONTENT_PACK_METADATA_KEYS : undefined,
    preserveEmptyArrays: isPack,
  });
}

function isBuiltInPack(packId: string): boolean {
  return BUILT_IN_PACK_IDS.has(packId);
}

function isRecordType(value: string): value is RecordType {
  return RECORD_TYPE_SET.has(value);
}

function findInPack<T extends RecordType>(pack: Pack | undefined, type: T, key: string): Records[T] | undefined {
  return (pack?.[type] as Records[T][] | undefined)?.find((record) => record.key === key);
}

function hasKeyInAnyType(pack: Pack, key: string): boolean {
  return RECORD_TYPES.some((type) => (pack[type] as readonly { key: string }[]).some((record) => record.key === key));
}

function findByKeyPrecedence<T extends RecordType>(content: Content, type: T, key: string): Records[T] | undefined {
  const userPacks = content.packs.filter((p) => !isBuiltInPack(p.pack.id));
  const builtInPacks = content.packs.filter((p) => isBuiltInPack(p.pack.id));
  let builtIn: Records[T] | undefined;
  for (let i = builtInPacks.length - 1; i >= 0; i -= 1) {
    const match = findInPack(builtInPacks[i], type, key);
    if (match) {
      builtIn = match;
      break;
    }
  }
  return resolveByPrecedence({
    characterCustom: findInPack(content.characterCustom, type, key),
    userPacks: userPacks.map((p) => findInPack(p, type, key)),
    builtIn,
  })?.value;
}

/**
 * The record of `type` that `reference` names, or undefined.
 *
 * Explicit `pack:key` references keep pack isolation across user packs and
 * built-in packs, while `characterCustom` overrides any matching bare key and
 * bare-key lookups follow `characterCustom` > later user pack > built-in SRD.
 */
export function findRecord<T extends RecordType>(content: Content, type: T, reference: string): Records[T] | undefined {
  if (!reference.includes(":")) {
    return findByKeyPrecedence(content, type, reference);
  }
  const { pack, key } = parseReference(reference);
  const customMatch = findInPack(content.characterCustom, type, key);
  if (customMatch) return customMatch;

  for (let i = content.packs.length - 1; i >= 0; i -= 1) {
    if (content.packs[i].pack.id !== pack) continue;
    const match = findInPack(content.packs[i], type, key);
    if (match) return match;
  }
  return undefined;
}

/**
 * Each record of `type` in the content, with its reference.
 *
 * Records with distinct `pack:key` references across `packs` stay isolated.
 * Duplicate references within `packs` resolve to the later pack, and any
 * record defined in `characterCustom` wins over lower-layer records with the
 * same key.
 */
export function recordsOf<T extends RecordType>(content: Content, type: T): { reference: string; record: Records[T] }[] {
  const byReference = new Map<string, { reference: string; record: Records[T] }>();
  for (const pack of content.packs) {
    for (const record of pack[type] as Records[T][]) {
      const reference = referenceTo(pack.pack.id, record.key);
      byReference.set(reference, { reference, record });
    }
  }

  if (content.characterCustom) {
    const customRecords = content.characterCustom[type] as Records[T][];
    if (customRecords.length > 0) {
      const customKeys = new Set(customRecords.map((r) => r.key));
      for (const [ref, entry] of byReference) {
        if (customKeys.has(entry.record.key)) byReference.delete(ref);
      }
      for (const record of customRecords) {
        const reference = referenceTo(content.characterCustom.pack.id, record.key);
        byReference.set(reference, { reference, record });
      }
    }
  }

  return [...byReference.values()];
}

/**
 * Resolves which content layer owns `reference` (and its pack ID when in a
 * user pack, plus its bare `recordKey`).
 */
export function layerOf(content: Content, reference: string, type?: RecordType): { layer: ContentLayer; packId?: string; recordKey: string } {
  const hasColon = reference.includes(":");
  const parsed = hasColon ? parseReference(reference) : undefined;
  const pack = parsed?.pack;
  const recordKey = parsed?.key ?? reference;

  if (content.characterCustom) {
    const inCustom =
      pack === content.characterCustom.pack.id ||
      (type !== undefined
        ? findInPack(content.characterCustom, type, recordKey) !== undefined
        : !hasColon && hasKeyInAnyType(content.characterCustom, recordKey));
    if (inCustom) return { layer: "characterCustom", recordKey };
  }

  if (pack !== undefined) {
    if (isBuiltInPack(pack)) return { layer: "built-in", recordKey };
    return { layer: "pack", packId: pack, recordKey };
  }

  for (let i = content.packs.length - 1; i >= 0; i -= 1) {
    const candidate = content.packs[i];
    if (isBuiltInPack(candidate.pack.id)) continue;
    const found = type !== undefined ? findInPack(candidate, type, recordKey) !== undefined : hasKeyInAnyType(candidate, recordKey);
    if (found) return { layer: "pack", packId: candidate.pack.id, recordKey };
  }

  return { layer: "built-in", recordKey };
}

/** Builds a `GrantSource` (without `choicePath`, which the build fills in) for a record reference. */
export function grantFor(
  content: Content,
  reference: string,
  recordType: string,
  featureName?: string,
  extra?: { grantKey?: string; grantMode?: "fixed" | "picked" },
): OptionGrant {
  const { layer, packId, recordKey } = layerOf(content, reference, isRecordType(recordType) ? recordType : undefined);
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

const OWNER_RECORD_TYPES: readonly RecordType[] = ["feats", "classes", "subclasses", "species", "backgrounds", "magicItems", "invocations"];

/** Infers the record type of `reference` in `content`, falling back to `fallback`. */
export function recordTypeOf(content: Content, reference: string, fallback: RecordType): RecordType {
  for (const type of OWNER_RECORD_TYPES) {
    if (findRecord(content, type, reference)) return type;
  }
  return fallback;
}
