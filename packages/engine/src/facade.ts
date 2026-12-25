// Unified edition-dispatching facade for 2014 (SRD 5.1) and 2024 (SRD 5.2.1)
// rules (ORC-539, docs/design/2014-engine.md § The facade and Built2014).
// Never statically imports `srd51.json` or `srd52.json` so each edition loads
// only its own content chunk.

import type { OptionValue, Path, StrictEntity } from "./core/entity.ts";
import type { PreviewResult } from "./core/mutations.ts";
import * as core from "./core/mutations.ts";
import type { Pack, Records, RecordType } from "./format/schema.ts";
import { type LoadResult2014, loadPack2014 } from "./format/srd51-load.ts";
import type { Pack2014, Records2014, RecordType2014 } from "./format/srd51-schema.ts";
import { type ChangeSpec, type HitPointsMethod, setHitPointsMethodShared, setLevelHitPointsShared } from "./lifecycle-shared.ts";
import type { Built2014, Entity2014 } from "./rules2014/built.ts";
import { isMonstersLoaded2014, isSrd51Loaded, loadMonsters2014, loadSrd51 } from "./rules2014/built-in.ts";
import { type Content2014, type RecordEntry2014, type Srd51Catalogs, srd51Catalogs } from "./rules2014/content.ts";
import { type EditableRecordIdentity2014, type EditableRecordType2014, editableRecord2014 } from "./rules2014/editable-record.ts";
import { addCoins, setCoins, subtractCoins } from "./rules2014/equipment.ts";
import { buildCharacter2014, type Evaluation2014, evaluate2014, getRecord2014, listRecords2014, needsMonsters2014 } from "./rules2014/evaluate.ts";
import { itemOptionSpentId, itemSpentId } from "./rules2014/item-facts.ts";
import { type SuggestedItemUses, suggestItemUses } from "./rules2014/item-uses-suggestions.ts";
import {
  addClass2014,
  autofill2014,
  deselect2014,
  previewChange2014,
  type ReplaceClassOptions2014,
  removeClass2014,
  replaceClass2014,
  select2014,
  setClassLevel2014,
} from "./rules2014/lifecycle.ts";
import { contentFor2014, type EvaluateOptions2014 } from "./rules2014/options.ts";
import { getPreparedSpells, preparedSpellCount2014, setPreparedSpells, togglePreparedSpell } from "./rules2014/spell-helpers.ts";
import { multiclassCasterLevel2014, PACT_SLOTS_2014, pactSlots2014, SCHEDULES, SUBCLASS_SPELL_LEVELS, spellSlots2014 } from "./rules2014/spell-slots.ts";
import { mysticArcanumSelection2014 } from "./rules2014/spellcasting.ts";
import { setItemQuantity } from "./rules2014/starting-equipment.ts";
import { setAbilityScores } from "./rules2014/template.ts";
import { setWornPair } from "./rules2014/worn-pair.ts";
import type { Built2024 } from "./rules2024/built.ts";
import type { Content } from "./rules2024/content.ts";
import {
  type AutofillOptions2024,
  autofill as autofill2024,
  buildCharacter as buildCharacter2024,
  contentFor as contentFor2024,
  deselect as deselect2024,
  type Entity2024,
  type EvaluateOptions2024,
  type Evaluation2024,
  evaluate as evaluate2024,
  getRecord as getRecord2024,
  listRecords as listRecords2024,
  needsMonsters as needsMonsters2024,
  select as select2024,
} from "./rules2024/evaluate.ts";
import {
  addClass as addClass2024,
  previewChange as previewChange2024,
  removeClass as removeClass2024,
  replaceClass as replaceClass2024,
  setClassLevel as setClassLevel2024,
} from "./rules2024/lifecycle.ts";
import { isMonstersLoaded as isMonstersLoaded2024, loadMonsters as loadMonsters2024 } from "./rules2024/monsters.ts";
import { isSrd52Loaded, loadSrd52 } from "./rules2024/srd52-loader.ts";

/** Supported rules edition tag on options and character envelopes. */
export type RulesEdition = "2014" | "2024";

type FacadeOptions2014 = EvaluateOptions2014 & { rules: "2014" };

/** Options accepted by the unified facade across both editions. */
export type EvaluateOptions = FacadeOptions2014 | EvaluateOptions2024;

/** Options accepted by edition-aware mutation functions. */
export type MutationOptions = EvaluateOptions;

const DEFAULT_2024: EvaluateOptions2024 = { rules: "2024" };

function resolveEdition(rules: unknown): RulesEdition {
  if (rules === "2014" || rules === "2024") return rules;
  throw new Error(`Unsupported rules edition: ${String(rules)}`);
}

/** Evaluates a character entity under the edition selected by `options.rules`. */
export function evaluate(entity: Entity2014, options: FacadeOptions2014): Evaluation2014;
export function evaluate(entity: Entity2024, options: EvaluateOptions2024): Evaluation2024;
export function evaluate(entity: Entity2014 | Entity2024, options: EvaluateOptions): Evaluation2014 | Evaluation2024;
export function evaluate(entity: Entity2014 | Entity2024, options: EvaluateOptions): Evaluation2014 | Evaluation2024 {
  const edition = resolveEdition(options?.rules);
  if (edition === "2014") return evaluate2014(entity as Entity2014, options as FacadeOptions2014);
  return evaluate2024(entity as Entity2024, options as EvaluateOptions2024);
}

/** Builds a character sheet under the edition selected by `options.rules` (defaults to `"2024"`). */
export function buildCharacter(entity: Entity2014, options: FacadeOptions2014): Built2014;
export function buildCharacter(entity: Entity2024, options?: EvaluateOptions2024): Built2024;
export function buildCharacter(entity: Entity2014 | Entity2024, options?: EvaluateOptions): Built2014 | Built2024;
export function buildCharacter(entity: Entity2014 | Entity2024, options: EvaluateOptions = DEFAULT_2024): Built2014 | Built2024 {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return buildCharacter2014(entity as Entity2014, options as FacadeOptions2014);
  return buildCharacter2024(entity as Entity2024, options as EvaluateOptions2024);
}

/** Resolves loaded content layers for `options.rules` (defaults to `"2024"`). */
export function contentFor(options: FacadeOptions2014): Content2014;
export function contentFor(options?: EvaluateOptions2024): Content;
export function contentFor(options?: EvaluateOptions): Content2014 | Content;
export function contentFor(options: EvaluateOptions = DEFAULT_2024): Content2014 | Content {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return contentFor2014(options as FacadeOptions2014);
  return contentFor2024(options as EvaluateOptions2024);
}

/** Lists all records of `type` for `options.rules` (defaults to `"2024"`). */
export function listRecords<T extends RecordType2014>(type: T, options: FacadeOptions2014): RecordEntry2014<T>[];
export function listRecords<T extends RecordType>(type: T, options?: EvaluateOptions2024): { reference: string; record: Records[T] }[];
export function listRecords(
  type: RecordType | RecordType2014,
  options?: EvaluateOptions,
): RecordEntry2014<RecordType2014>[] | { reference: string; record: Records[RecordType] }[];
export function listRecords(
  type: RecordType | RecordType2014,
  options: EvaluateOptions = DEFAULT_2024,
): RecordEntry2014<RecordType2014>[] | { reference: string; record: Records[RecordType] }[] {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return listRecords2014(type as RecordType2014, options as FacadeOptions2014);
  return listRecords2024(type as RecordType, options as EvaluateOptions2024);
}

/**
 * Looks up one record of `type` by bare key (`"2014"`) or reference (`"2024"`). For 2014, `parentKey` is the race of a
 * subrace or the class of a subclass, for two parents that have a record with the same key.
 */
export function getRecord<T extends RecordType2014>(type: T, key: string, options: FacadeOptions2014, parentKey?: string): Records2014[T] | undefined;
export function getRecord<T extends RecordType>(type: T, reference: string, options?: EvaluateOptions2024): Records[T] | undefined;
export function getRecord(
  type: RecordType | RecordType2014,
  keyOrReference: string,
  options?: EvaluateOptions,
  parentKey?: string,
): Records2014[RecordType2014] | Records[RecordType] | undefined;
export function getRecord(
  type: RecordType | RecordType2014,
  keyOrReference: string,
  options: EvaluateOptions = DEFAULT_2024,
  parentKey?: string,
): Records2014[RecordType2014] | Records[RecordType] | undefined {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return getRecord2014(type as RecordType2014, keyOrReference, options as FacadeOptions2014, parentKey);
  return getRecord2024(type as RecordType, keyOrReference, options as EvaluateOptions2024);
}

/**
 * An editable copy of a 2014 race, subrace, background or feat, as a record for `characterCustom`, or undefined when no
 * content has the key. Under the same key, the copy takes the place of the original. With `as`, it has its own key and name.
 * `parentKey` is the race of a subrace, for two races that have a subrace with the same key.
 */
export function editableRecord<T extends EditableRecordType2014>(
  type: T,
  key: string,
  options: FacadeOptions2014,
  as?: EditableRecordIdentity2014,
  parentKey?: string,
): Records2014[T] | undefined {
  // The types refuse 2024, and a caller without types gets an error in place of a 2014 record.
  if (resolveEdition(options.rules) !== "2014") throw new Error("Editable records are for the 2014 rules only");
  return editableRecord2014(type, key, options, as, parentKey);
}

/** Returns true if any active selection of `entity` needs monster data. */
export function needsMonsters(entity: Entity2014, options: FacadeOptions2014): boolean;
export function needsMonsters(entity: Entity2024, options?: EvaluateOptions2024): boolean;
export function needsMonsters(entity: Entity2014 | Entity2024, options?: EvaluateOptions): boolean;
export function needsMonsters(entity: Entity2014 | Entity2024, options: EvaluateOptions = DEFAULT_2024): boolean {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return needsMonsters2014(entity as Entity2014, options as FacadeOptions2014);
  return needsMonsters2024(entity as Entity2024, options as EvaluateOptions2024);
}

/** Loads and caches the SRD monsters pack for `rules` (defaults to `"2024"`). */
export function loadMonsters(rules: "2014"): Promise<Pack2014>;
export function loadMonsters(rules?: "2024"): Promise<Pack>;
export function loadMonsters(rules?: RulesEdition): Promise<Pack | Pack2014>;
export function loadMonsters(rules: RulesEdition = "2024"): Promise<Pack | Pack2014> {
  const edition = resolveEdition(rules);
  return edition === "2014" ? loadMonsters2014() : loadMonsters2024();
}

/** Returns whether the SRD monsters pack for `rules` is loaded (defaults to `"2024"`). */
export function isMonstersLoaded(rules: RulesEdition = "2024"): boolean {
  const edition = resolveEdition(rules);
  return edition === "2014" ? isMonstersLoaded2014() : isMonstersLoaded2024();
}

/** Creates a classless empty character with zero starting equipment for `rules`. */
export function emptyCharacter(rules: "2014"): Entity2014;
export function emptyCharacter(rules: "2024"): Entity2024;
export function emptyCharacter(rules: RulesEdition): Entity2014 | Entity2024;
export function emptyCharacter(rules: RulesEdition): Entity2014 | Entity2024 {
  resolveEdition(rules);
  return { selections: [] };
}

/** Chooses `optionKey` in the selection at `path` for `options.rules` (defaults to `"2024"`). */
export function select(entity: Entity2014, path: Path, optionKey: string, options: FacadeOptions2014, value?: OptionValue): Entity2014;
export function select(entity: Entity2024, path: Path, optionKey: string, options?: EvaluateOptions2024): Entity2024;
export function select(entity: Entity2014 | Entity2024, path: Path, optionKey: string, options?: MutationOptions, value?: OptionValue): Entity2014 | Entity2024;
export function select(
  entity: Entity2014 | Entity2024,
  path: Path,
  optionKey: string,
  options: MutationOptions = DEFAULT_2024,
  value?: OptionValue,
): Entity2014 | Entity2024 {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return select2014(entity as Entity2014, path, optionKey, options as FacadeOptions2014, value);
  return select2024(entity as Entity2024, path, optionKey, options as EvaluateOptions2024);
}

/** Removes `optionKey` and its nested choices from the selection at `path`. */
export function deselect(entity: Entity2014, path: Path, optionKey: string, options: FacadeOptions2014): Entity2014;
export function deselect(entity: Entity2024, path: Path, optionKey: string, options?: EvaluateOptions2024): Entity2024;
export function deselect(entity: Entity2014 | Entity2024, path: Path, optionKey: string, options?: MutationOptions): Entity2014 | Entity2024;
export function deselect(entity: Entity2014 | Entity2024, path: Path, optionKey: string, options: MutationOptions = DEFAULT_2024): Entity2014 | Entity2024 {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return deselect2014(entity as Entity2014, path, optionKey, options as FacadeOptions2014);
  return deselect2024(entity as Entity2024, path, optionKey, options as EvaluateOptions2024);
}

/**
 * Completes the open selections of a character at random for `options.rules` (defaults to `"2024"`). The same seed and the
 * same entity give the same character, and no choice of the entity changes. A 2014 character with no race, class,
 * background or alignment gets one.
 */
export function autofill(entity: Entity2014, options: FacadeOptions2014 & { seed: number }): Entity2014;
export function autofill(entity: Entity2024, options: AutofillOptions2024): Entity2024;
export function autofill(entity: Entity2014 | Entity2024, options: EvaluateOptions & { seed: number }): Entity2014 | Entity2024;
export function autofill(entity: Entity2014 | Entity2024, options: EvaluateOptions & { seed: number }): Entity2014 | Entity2024 {
  const edition = resolveEdition(options.rules ?? "2024");
  if (edition === "2014") return autofill2014(entity as Entity2014, options as FacadeOptions2014 & { seed: number });
  return autofill2024(entity as Entity2024, options as AutofillOptions2024);
}

/** Adds `classKey` at level 1 under `options.rules` (defaults to `"2024"`). */
export function addClass(entity: Entity2014, classKey: string, options: FacadeOptions2014): Entity2014;
export function addClass(entity: Entity2024, classKey: string, options?: EvaluateOptions2024): Entity2024;
export function addClass(entity: Entity2014 | Entity2024, classKey: string, options?: MutationOptions): Entity2014 | Entity2024;
export function addClass(entity: Entity2014 | Entity2024, classKey: string, options: MutationOptions = DEFAULT_2024): Entity2014 | Entity2024 {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return addClass2014(entity as Entity2014, classKey, options as FacadeOptions2014);
  return addClass2024(entity as Entity2024, classKey, options as EvaluateOptions2024);
}

/** Raises or lowers the level of `classKey` in one call. */
export function setClassLevel(entity: Entity2014, classKey: string, level: number, options: FacadeOptions2014): Entity2014;
export function setClassLevel(entity: Entity2024, classKey: string, level: number, options?: EvaluateOptions2024): Entity2024;
export function setClassLevel(entity: Entity2014 | Entity2024, classKey: string, level: number, options?: MutationOptions): Entity2014 | Entity2024;
export function setClassLevel(
  entity: Entity2014 | Entity2024,
  classKey: string,
  level: number,
  options: MutationOptions = DEFAULT_2024,
): Entity2014 | Entity2024 {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return setClassLevel2014(entity as Entity2014, classKey, level, options as FacadeOptions2014);
  return setClassLevel2024(entity as Entity2024, classKey, level, options as EvaluateOptions2024);
}

/** Replaces `fromClassKey` with `toClassKey` in place, keeping level count and other classes intact. */
export function replaceClass(entity: Entity2014, fromClassKey: string, toClassKey: string, options: FacadeOptions2014 & ReplaceClassOptions2014): Entity2014;
export function replaceClass(entity: Entity2024, fromClassKey: string, toClassKey: string, options?: EvaluateOptions2024): Entity2024;
export function replaceClass(entity: Entity2014 | Entity2024, fromClassKey: string, toClassKey: string, options?: MutationOptions): Entity2014 | Entity2024;
export function replaceClass(
  entity: Entity2014 | Entity2024,
  fromClassKey: string,
  toClassKey: string,
  options: MutationOptions = DEFAULT_2024,
): Entity2014 | Entity2024 {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return replaceClass2014(entity as Entity2014, fromClassKey, toClassKey, options as FacadeOptions2014);
  return replaceClass2024(entity as Entity2024, fromClassKey, toClassKey, options as EvaluateOptions2024);
}

/** Removes `classKey` and all its nested selections from `entity`. */
export function removeClass(entity: Entity2014, classKey: string, options: FacadeOptions2014): Entity2014;
export function removeClass(entity: Entity2024, classKey: string, options?: EvaluateOptions2024): Entity2024;
export function removeClass(entity: Entity2014 | Entity2024, classKey: string, options?: MutationOptions): Entity2014 | Entity2024;
export function removeClass(entity: Entity2014 | Entity2024, classKey: string, options: MutationOptions = DEFAULT_2024): Entity2014 | Entity2024 {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return removeClass2014(entity as Entity2014, classKey, options as FacadeOptions2014);
  return removeClass2024(entity as Entity2024, classKey, options as EvaluateOptions2024);
}

/** Previews a mutation in one pass, returning every pick it would remove and the resulting `nextEntity`. */
export function previewChange(entity: Entity2014, change: ChangeSpec, options: FacadeOptions2014): PreviewResult<Entity2014>;
export function previewChange(entity: Entity2024, change: ChangeSpec, options?: EvaluateOptions2024): PreviewResult<Entity2024>;
export function previewChange(
  entity: Entity2014 | Entity2024,
  change: ChangeSpec,
  options?: MutationOptions,
): PreviewResult<Entity2014> | PreviewResult<Entity2024>;
export function previewChange(
  entity: Entity2014 | Entity2024,
  change: ChangeSpec,
  options: MutationOptions = DEFAULT_2024,
): PreviewResult<Entity2014> | PreviewResult<Entity2024> {
  const edition = resolveEdition(options.rules);
  if (edition === "2014") return previewChange2014(entity as Entity2014, change, options as FacadeOptions2014);
  return previewChange2024(entity as Entity2024, change, options as EvaluateOptions2024);
}

/** Sets or clears a free value on a 2014 or 2024 character entity. */
export function setValue<V, K extends keyof V & string>(entity: StrictEntity<V>, key: K, value: V[K] | undefined): StrictEntity<V> {
  return core.setValue(entity, key, value);
}

/** Sets or clears the value of the chosen option at `path` on a 2014 or 2024 character entity. */
export function setOptionValue<E extends Entity2014 | Entity2024>(entity: E, path: Path, value: OptionValue | undefined): E {
  return core.setOptionValue(entity, path, value) as E;
}

/**
 * Sets `values.hitPointsMethod` on a 2014 or 2024 character entity.
 * Switching to `"average"` clears any manual per-level HP roll values.
 */
export function setHitPointsMethod<E extends Entity2014 | Entity2024>(entity: E, method: HitPointsMethod): E {
  return setHitPointsMethodShared(entity, method) as E;
}

/** Sets or clears the rolled Hit Points value for `classKey` at `level` on a 2014 or 2024 character entity. */
export function setLevelHitPoints<E extends Entity2014 | Entity2024>(entity: E, classKey: string, level: number, hitPoints: number | undefined): E {
  return setLevelHitPointsShared(entity, classKey, level, hitPoints) as E;
}

export {
  addCoins,
  type ChangeSpec,
  type EditableRecordIdentity2014,
  type EditableRecordType2014,
  getPreparedSpells,
  type HitPointsMethod,
  isSrd51Loaded,
  isSrd52Loaded,
  itemOptionSpentId,
  itemSpentId,
  type LoadResult2014,
  loadPack2014,
  loadSrd51,
  loadSrd52,
  multiclassCasterLevel2014,
  mysticArcanumSelection2014,
  PACT_SLOTS_2014,
  pactSlots2014,
  preparedSpellCount2014,
  SCHEDULES,
  type Srd51Catalogs,
  SUBCLASS_SPELL_LEVELS,
  type SuggestedItemUses,
  setAbilityScores,
  setCoins,
  setItemQuantity,
  setPreparedSpells,
  setWornPair,
  spellSlots2014,
  srd51Catalogs,
  subtractCoins,
  suggestItemUses,
  togglePreparedSpell,
};
