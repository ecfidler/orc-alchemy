// The uses and Consumable in the record of a homebrew magic item (ORC-568, docs/design/homebrew-forms.md "The Uses
// section of the magic item form", and inventory.md "The source of the uses", order 3, and "The record"). Only this
// module reads and writes the two keys.
//
// The port reads the same keys with a strict schema (ItemUses of packages/engine/src/format/srd51-schema.ts): a count
// has its unit, its recharge and what comes back, and a cost that the player chooses is "chosen". The writer fills the
// parts that the user left empty, and the reader takes the default unit away again, because "use" is no name of a unit.

import { isStoredMap, tag } from "@orc-alchemy/engine/2014/stored";
import { maps } from "../engine/content.ts";
import type { StoredMap, StoredValue } from "../engine/engine-2014.ts";
import { compact, type ItemOption, type ItemUses, type Recover } from "./facts.ts";

/** The keys, without the "~:". */
export const HOMEBREW_USES = "orc-alchemy.items/uses";
export const HOMEBREW_CONSUMED = "orc-alchemy.items/consumed";

type Rec = StoredMap;

const OPTIONS = tag("options");
const NAME = tag("name");
const COST = tag("cost");
const OWN_USES = tag("uses");
/** The keys of the maps that the app writes. Another key of a stored map stays at a write. */
const OWN_USES_KEYS = ["amount", "recharge", "recover"].map(tag);
const USES_KEYS = [...OWN_USES_KEYS, tag("unit"), OPTIONS];
const OPTION_KEYS = [NAME, COST, OWN_USES];
const DEFAULT_UNIT = "use";

// The uses as Transit has them. A reader leaves out each part that is not valid, and a writer each empty part. Each string
// is escaped, because the reader of Transit takes a string that starts with "^" for a cache reference.

const escapeKey = (text: string) => (/^[~^`]/.test(text) ? `~${text}` : text);
const unescapeKey = (key: string) => (/^~[~^`]/.test(key) ? key.slice(1) : key);
const readText = (value: unknown) => (typeof value === "string" && value !== "" ? unescapeKey(value) : undefined);
const writeText = (text: string | undefined) => (text ? escapeKey(text) : undefined);
const readAmount = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined);
const readRecover = (value: unknown): Recover | undefined => readAmount(value) ?? readText(value);

/** A map with the keyword keys of the parts, from the parts. */
const tagged = (parts: Record<string, unknown>) => compact(Object.fromEntries(Object.entries(parts).map(([key, part]) => [tag(key), part]))) as StoredMap;

function readOption(value: unknown): ItemOption | undefined {
  if (!isStoredMap(value)) return undefined;
  const name = readText(value[tag("name")]);
  if (name === undefined) return undefined;
  const cost = value[tag("cost")] === "choice" ? "choice" : readAmount(value[tag("cost")]);
  const own = value[tag("uses")];
  const amount = isStoredMap(own) ? readAmount(own[tag("amount")]) : undefined;
  const uses =
    isStoredMap(own) && amount !== undefined
      ? compact({ amount, recharge: readText(own[tag("recharge")]), recover: readRecover(own[tag("recover")]) })
      : undefined;
  return compact({ name, cost, uses }) as ItemOption;
}

/** The uses from their stored map; undefined for a value with no valid part. */
function readUses(value: unknown): ItemUses | undefined {
  if (!isStoredMap(value)) return undefined;
  const options = Array.isArray(value[tag("options")]) ? (value[tag("options")] as unknown[]).flatMap((o) => readOption(o) ?? []) : [];
  return compact({
    unit: readText(value[tag("unit")]),
    amount: readAmount(value[tag("amount")]),
    recharge: readText(value[tag("recharge")]),
    recover: readRecover(value[tag("recover")]),
    options: options.length > 0 ? options : undefined,
  });
}

const writeRecover = (recover: Recover | undefined) => (typeof recover === "string" ? writeText(recover) : recover);

/** The stored map of the uses; undefined for none. */
function writeUses(uses: ItemUses | undefined) {
  if (uses === undefined) return undefined;
  const options = (uses.options ?? []).flatMap((option) => {
    if (!option.name) return [];
    const own = option.uses && tagged({ amount: option.uses.amount, recharge: writeText(option.uses.recharge), recover: writeRecover(option.uses.recover) });
    return [tagged({ name: escapeKey(option.name), cost: option.cost, uses: own })];
  });
  return tagged({
    unit: writeText(uses.unit),
    amount: uses.amount,
    recharge: writeText(uses.recharge),
    recover: writeRecover(uses.recover),
    options: options.length > 0 ? options : undefined,
  });
}

/** The options of the stored uses, each with its cost changed. */
const withCosts = (uses: Rec, change: (cost: StoredValue) => StoredValue): Rec =>
  Array.isArray(uses[OPTIONS])
    ? { ...uses, [OPTIONS]: uses[OPTIONS].map((option) => (isStoredMap(option) && COST in option ? { ...option, [COST]: change(option[COST]) } : option)) }
    : uses;

/** The uses that the record of a homebrew magic item gives; undefined for none, or for a value that is not valid. */
export function homebrewUses(record: StoredMap): ItemUses | undefined {
  const value = (record as Rec)[tag(HOMEBREW_USES)];
  if (!isStoredMap(value)) return undefined;
  // "chosen" and a range {min, max} of the port are both a cost that the player chooses.
  const uses = readUses(withCosts(value, (cost) => (cost === "chosen" || isStoredMap(cost) ? "choice" : cost)));
  if (uses?.unit !== DEFAULT_UNIT) return uses;
  const { unit: _, ...rest } = uses;
  return rest;
}

/** Consumable, as the record of a homebrew magic item gives it; undefined for no value, or for a value that is not valid. */
export function homebrewConsumable(record: StoredMap): boolean | undefined {
  const value = (record as Rec)[tag(HOMEBREW_CONSUMED)];
  return typeof value === "boolean" ? value : undefined;
}

/** The uses with each part that the schema of the port needs. Uses with only options have no count, thus no such part. */
function complete(uses: ItemUses): ItemUses {
  const options = uses.options?.map((option) => (option.uses ? { ...option, uses: { ...option.uses, recharge: option.uses.recharge ?? "none" } } : option));
  const count = uses.amount !== undefined && { unit: uses.unit ?? DEFAULT_UNIT, recharge: uses.recharge ?? "none", recover: uses.recover ?? "all" };
  return { ...uses, ...count, ...(options && { options }) };
}

/** The new map with the keys of the stored map that the app does not know. */
const withUnknown = (next: Rec, stored: unknown, known: readonly string[]): Rec =>
  isStoredMap(stored) ? { ...Object.fromEntries(Object.entries(stored).filter(([key]) => !known.includes(key))), ...next } : next;

/** The new option with what the app does not know of its stored option: other keys, and the range of a cost that the player chooses. */
function withStoredOption(next: Rec, stored: unknown): Rec {
  if (!isStoredMap(stored)) return next;
  const own = next[OWN_USES];
  return withUnknown(
    {
      ...next,
      ...(next[COST] === "chosen" && isStoredMap(stored[COST]) && { [COST]: stored[COST] }),
      ...(isStoredMap(own) && { [OWN_USES]: withUnknown(own, stored[OWN_USES], OWN_USES_KEYS) }),
    },
    stored,
    OPTION_KEYS,
  );
}

/**
 * The new uses with the parts of the stored uses that the app does not know. An option with a stored name (`names`, in
 * the order of the options) takes those of the first stored option with that name. Then each other option takes those of
 * the first stored option that is left with its own name.
 */
function withStoredParts(next: Rec, stored: unknown, names: readonly (string | undefined)[]): Rec {
  if (!isStoredMap(stored)) return next;
  const left = maps(stored[OPTIONS]);
  const take = (name: unknown) => {
    const at = left.findIndex((other) => other[NAME] === name);
    return at === -1 ? undefined : left.splice(at, 1)[0];
  };
  const own = maps(next[OPTIONS]);
  const byStoredName = own.map((_, i) => (names[i] === undefined ? undefined : take(escapeKey(names[i]))));
  const options = own.map((option, i) => withStoredOption(option, byStoredName[i] ?? take(option[NAME])));
  return withUnknown({ ...next, ...(options.length > 0 && { [OPTIONS]: options }) }, stored, USES_KEYS);
}

/**
 * The record with the uses and Consumable. No uses and a Consumable that is off remove their keys. The other keys stay,
 * also in the stored uses. `names` has the stored name of each option of the uses, for an option whose name changed.
 */
export function withHomebrewUses<T extends Rec>(record: T, uses: ItemUses | undefined, consumable: boolean, names: readonly (string | undefined)[] = []): T {
  const next: Rec = { ...record };
  delete next[tag(HOMEBREW_USES)];
  delete next[tag(HOMEBREW_CONSUMED)];
  const stored = uses && writeUses(complete(uses));
  if (stored)
    next[tag(HOMEBREW_USES)] = withStoredParts(
      withCosts(stored, (cost) => (cost === "choice" ? "chosen" : cost)),
      record[tag(HOMEBREW_USES)],
      names,
    );
  if (consumable) next[tag(HOMEBREW_CONSUMED)] = true;
  return next as T;
}
