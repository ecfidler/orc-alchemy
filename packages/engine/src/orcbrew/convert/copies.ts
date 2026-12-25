// A copy of a race, a background or a feat takes from its original what the
// stored form cannot hold, such as the ancestry of the Dragonborn.
// Spec: docs/design/2014-engine.md ("Custom Origin and editable built-in
// records" and "`.orcbrew` pipeline, conflict settlement, and static
// validation").

import type { AnyRecord2014, InnateSpellSpecRecord2014, RaceRecord2014 } from "../../format/srd51-schema.ts";
import { moveRefs2014, optionPath2014 } from "../../rules2014/record-refs.ts";
import { unqualify } from "../content.ts";
import { type StoredRecordTypes, storedRecordOf } from "../stored-record.ts";
import type { ConvertContext } from "./context.ts";
import type { PackItem } from "./item.ts";

type CopyType = keyof StoredRecordTypes;
const COPY_TYPES: ReadonlySet<string> = new Set<CopyType>(["races", "backgrounds", "feats"]);

/** The fields that a copy never takes: its identity, its text, and what the forms edit in full, but in another shape. */
const OWN_FIELDS = new Set([
  "key",
  "storedKey",
  "name",
  "copyOf",
  "description",
  "blocks",
  "facts",
  "traits",
  "feature",
  "characteristics",
  "prerequisiteText",
  "features",
  "abilityIncreases",
]);

type Fields = Record<string, unknown>;

/** What makes two items of a list the same: the key of a choice, a spell or an item, or the value itself. */
function identityOf(item: unknown): string {
  if (typeof item !== "object" || item === null) return String(item);
  const { selectionKey, against, spell, key } = item as Fields;
  return String(selectionKey ?? against ?? spell ?? key ?? JSON.stringify(item));
}

const isObject = (value: unknown): value is Fields => typeof value === "object" && value !== null && !Array.isArray(value);

/** The value of a field with the parts of the original that `held`, the original through its stored form, does not have. */
function withMissing(own: unknown, original: unknown, held: unknown): unknown {
  if (Array.isArray(original)) {
    const known = new Set([held, own].flatMap((list) => (Array.isArray(list) ? list.map(identityOf) : [])));
    const missing = original.filter((item) => !known.has(identityOf(item)));
    return missing.length > 0 ? [...((own as unknown[] | undefined) ?? []), ...missing] : own;
  }
  if (isObject(original) && (held === undefined || isObject(held))) {
    const missing = Object.entries(original).filter(([key]) => held?.[key] === undefined);
    return missing.length > 0 ? { ...Object.fromEntries(missing), ...(own as Fields | undefined) } : own;
  }
  return held === undefined ? (own ?? original) : own;
}

/** A spell of the copy with the uses that its original has. The note names the level of the cast, so it stays only with that level. */
function withSpellUses(spell: InnateSpellSpecRecord2014, originals: readonly InnateSpellSpecRecord2014[]): InnateSpellSpecRecord2014 {
  const original = originals.find((other) => other.spell === spell.spell);
  if (!original) return spell;
  const { uses, ritualOnly, castNote } = original;
  return {
    ...spell,
    ...(uses ? { uses } : {}),
    ...(ritualOnly ? { ritualOnly } : {}),
    ...(castNote && original.castLevel === spell.castLevel ? { castNote } : {}),
  };
}

/** `record` with what the original has and its stored form cannot hold. */
function withFieldsOf(record: Fields, original: AnyRecord2014, held: Fields): Fields {
  const result: Fields = { ...record };
  for (const [field, value] of Object.entries(original)) {
    if (OWN_FIELDS.has(field)) continue;
    const next = withMissing(record[field], value, held[field]);
    if (next !== undefined) result[field] = next;
  }
  const spells = record.innateSpells as InnateSpellSpecRecord2014[] | undefined;
  const { innateSpells = [] } = original as RaceRecord2014;
  return spells ? { ...result, innateSpells: spells.map((spell) => withSpellUses(spell, innateSpells)) } : result;
}

/**
 * The record of an item, and of a copy with the part of its original that the stored form cannot hold: the other
 * choices, the advantages on saving throws, and more. The fields of a form come from the copy alone, so a value that the
 * player removes is not there. A race copy also offers the subraces of its original (`copyOf`). An original that is a
 * stored item, or that no content has, gives only the subraces.
 */
export function withOriginal(
  item: PackItem,
  record: AnyRecord2014 | undefined,
  context: ConvertContext,
  convert: (item: PackItem, context: ConvertContext) => AnyRecord2014 | undefined,
): AnyRecord2014 | undefined {
  const type = unqualify(item.type);
  const original = record && COPY_TYPES.has(type) ? context.originalOf(item) : undefined;
  if (!original) return record;
  const copyOf = type === "races" ? { copyOf: original.key } : {};
  if (!original.record) return { ...record, ...copyOf } as AnyRecord2014;
  const data = storedRecordOf(type as CopyType, original.record as StoredRecordTypes[CopyType], context.srd);
  const held = convert({ ...item, key: original.key, storedKey: original.key, name: item.name, data, issues: [] }, context);
  const copy = structuredClone(withFieldsOf(record as Fields, original.record, held as Fields));
  moveRefs2014(copy, optionPath2014(type as CopyType, original.key), optionPath2014(type as CopyType, item.key));
  return { ...copy, ...copyOf } as AnyRecord2014;
}
