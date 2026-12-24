// 2014 rules engine evaluation, content lookup, pack validation, and problem
// reporting (ORC-539, docs/design/2014-engine.md § The facade and Built2014).

import { type AvailableSelection, describeSelections } from "../core/availability.ts";
import { build, buildWithContributions, findProblems, hasActiveSelectionTag, type Problem } from "../core/build.ts";
import { flattenOptions, optionsAt, type StrictEntity } from "../core/entity.ts";
import type { Contributions, Modifier, Reader } from "../core/modifiers.ts";
import type { Template } from "../core/template.ts";
import { validatePackEnvelope } from "../format/pack-validation.ts";
import { MAGIC_ITEM_LISTS_2014, type Pack2014, type Records2014, type RecordType2014, SRD51_MONSTERS_PACK, SRD51_PACK } from "../format/srd51-schema.ts";
import { normalizeCoins } from "./base-rules.ts";
import {
  ABILITIES_2014,
  ADD_ORDER_2014,
  type Built2014,
  clampAbilityScore,
  type Entity2014,
  type ItemFactsMap2014,
  MAX_ABILITY_SCORE,
  MIN_ABILITY_SCORE,
  m2014,
} from "./built.ts";
import { getBuiltIn2014, getSrd51, withSrd51Monsters } from "./built-in.ts";
import type { WornChoice2014 } from "./combat.ts";
import { type Content2014, findRecord2014, type RecordEntry2014, recordsOf2014 } from "./content.ts";
import { armorStatsOf2014 } from "./equipment.ts";
import { inventoryModifiers2014, LATE_ORDER_2014, removedArmorKeys2014 } from "./inventory-rows.ts";
import { customItemRows2014, itemIdentity2014, readItemValues2014, resolveItemUses, storedItemFlags2014 } from "./item-facts.ts";
import { attuneModifier2014, carryMagicArmor2014, failedItemPrereqs2014 } from "./magic-items.ts";
import { normalizePreparedSpellsMap } from "./spell-helpers.ts";
import { createTemplate2014 } from "./template.ts";
import { wornPairBase2014 } from "./worn-pair.ts";

/** Options for evaluating or querying 2014 rules content. */
export interface EvaluateOptions2014 {
  rules?: "2014";
  /** Enabled user packs. Built-in SRD 5.1 is always included beneath them. */
  packs?: readonly Pack2014[];
  /** Character-scoped custom content layer, taking precedence over all packs. */
  characterCustom?: Pack2014;
}

/** Result of evaluating a 2014 character entity. */
export interface Evaluation2014 {
  built: Built2014;
  selections: AvailableSelection[];
  problems: Problem[];
  contributions: Contributions<Built2014>;
}

export type MutationOptions2014 = EvaluateOptions2014;

const DEFAULT_OPTIONS_2014: EvaluateOptions2014 = { rules: "2014" };

let cachedBuiltInContent: Content2014 | null = null;
let cachedBuiltInTemplate: Template<Built2014> | null = null;

const RESERVED_2014_PACK_IDS = [SRD51_PACK, SRD51_MONSTERS_PACK] as const;

function validatePack2014(pack: Pack2014, seen: Set<string>): void {
  validatePackEnvelope(pack, "2014", RESERVED_2014_PACK_IDS, seen, "for 2014 engine");
}

/** Resolves `Content2014` for `options`, validating that all packs target `"2014"`. */
export function contentFor2014(options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): Content2014 {
  if (options.rules !== undefined && options.rules !== "2014") {
    throw new Error(`Unsupported rules edition for 2014 engine: ${String(options.rules)}`);
  }
  const hasPacks = Boolean(options.packs?.length);
  const hasCustom = options.characterCustom !== undefined;
  if (!hasPacks && !hasCustom) return getBuiltIn2014();
  const seen = new Set<string>([SRD51_PACK]);
  for (const pack of options.packs ?? []) validatePack2014(pack, seen);
  if (options.characterCustom) {
    validatePack2014(options.characterCustom, new Set<string>([SRD51_PACK]));
  }
  return {
    packs: [getSrd51(), ...(options.packs ?? [])],
    ...(options.characterCustom ? { characterCustom: options.characterCustom } : {}),
  };
}

/** Returns the 2014 template for `options`, caching the built-in template lazily. */
export function templateFor2014(options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): Template<Built2014> {
  const content = contentFor2014(options);
  const builtIn = getBuiltIn2014();
  if (content === builtIn) {
    if (cachedBuiltInContent !== builtIn || !cachedBuiltInTemplate) {
      cachedBuiltInContent = builtIn;
      cachedBuiltInTemplate = createTemplate2014(builtIn);
    }
    return cachedBuiltInTemplate;
  }
  return createTemplate2014(content);
}

function contentForRecordType2014(type: RecordType2014, options: EvaluateOptions2014): Content2014 {
  const content = contentFor2014(options);
  return type === "monsters" ? withSrd51Monsters(content) : content;
}

/** Lists all 2014 records of `type` with bare DMV keys. */
export function listRecords2014<T extends RecordType2014>(type: T, options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): RecordEntry2014<T>[] {
  return recordsOf2014(contentForRecordType2014(type, options), type);
}

/** Looks up one 2014 record of `type` by bare DMV key `key`. */
export function getRecord2014<T extends RecordType2014>(type: T, key: string, options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): Records2014[T] | undefined {
  return findRecord2014(contentForRecordType2014(type, options), type, key);
}

/**
 * Returns true if `entity` needs monster data (active `"monsters"` selection,
 * Druid level 2+ Wild Shape, Pact of the Chain, or `find-familiar` selected or
 * prepared) without loading `srd51-monsters.json`.
 */
export function needsMonsters2014(entity: Entity2014, options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): boolean {
  if (hasActiveSelectionTag(templateFor2014(options), entity, "monsters")) return true;
  if (optionsAt(entity, ["class", "druid", "levels"]).length >= 2) return true;
  const flat = flattenOptions(entity);
  if (flat.some(({ path }) => path.at(-1) === "pact-of-the-chain" || path.at(-1) === "find-familiar")) return true;
  return Object.values(entity.values?.preparedSpells ?? {}).some((spells) => spells.includes("find-familiar"));
}

/** What the entity stores of its items, as the build reads it. */
interface StoredItems {
  facts: ItemFactsMap2014;
  /** The equipped flag of each stored item, by identity. */
  flags: ReadonlyMap<string, boolean | undefined>;
  /** The armor and shields of the starting equipment that the user removed. */
  removedArmor: ReadonlySet<string>;
}

function collectCleanValues(values: NonNullable<Entity2014["values"]>): Partial<Built2014> {
  const { size, variantEncumbrance } = readItemValues2014(values);
  const clean: Partial<Built2014> = {};
  if (values.name !== undefined) clean.name = values.name;
  if (values.hitPointsMethod !== undefined) clean.hitPointsMethod = values.hitPointsMethod;
  if (values.coins !== undefined) clean.coins = normalizeCoins(values.coins);
  if (size !== undefined) clean.carryingSizeOverride = size;
  if (variantEncumbrance !== undefined) clean.variantEncumbrance = variantEncumbrance;
  if (values.preparedSpells !== undefined) clean.preparedSpells = normalizePreparedSpellsMap(values.preparedSpells);
  return clean;
}

function buildCustomItemModifiers(values: NonNullable<Entity2014["values"]>, facts: ItemFactsMap2014): Modifier<Built2014>[] {
  if (!values.customItems?.length) return [];
  const customRows = customItemRows2014(values.customItems, facts);
  return [m2014.update("inventory", (items) => [...items, ...customRows], { name: "Custom items" })];
}

const magicFlags = (flags: StoredItems["flags"], key: string) =>
  MAGIC_ITEM_LISTS_2014.map((list) => itemIdentity2014(list, key)).flatMap((identity) => (flags.has(identity) ? [flags.get(identity)] : []));

/**
 * The attunement that `values.attunedItems` gives: its items first, in its order. An item whose stored flag is off is not
 * attuned, also when the list or its nested selection names it. An item that the character does not have, or that needs
 * no attunement, is not attuned.
 */
function buildAttunedValueModifiers(values: NonNullable<Entity2014["values"]>, stored: StoredItems, content: Content2014, problems: Problem[]) {
  const mods: Modifier<Built2014>[] = [];
  for (const key of values.attunedItems ?? []) {
    const record = findRecord2014(content, "magicItems", key);
    if (!record) {
      problems.push({ kind: "unknown-choice", path: ["values", "attunedItems", key], reason: `Unresolved magic item "${key}"` });
      continue;
    }
    const held = magicFlags(stored.flags, key).length > 0 || values.wornArmor === key || values.wieldedShield === key;
    if (held && record.attunement) mods.push(attuneModifier2014(record));
  }
  const isOff = (key: string) => {
    const flags = magicFlags(stored.flags, key);
    return flags.length > 0 && flags.every((flag) => flag === false);
  };
  mods.push(
    m2014.update("attunedItems", (keys) => keys.filter((key) => !isOff(key)), {
      order: LATE_ORDER_2014,
      when: (q) => q("attunedItems").some(isOff),
      name: "Unequipped items",
    }),
  );
  return mods;
}

/** One slot of the stored worn pair: the key of its item, null for none, and the item when the inventory does not have it. */
function wornSlot(
  key: string | null | undefined,
  wantShield: boolean,
  stored: StoredItems,
  content: Content2014,
  problems: Problem[],
): { key: string | null; modifiers: Modifier<Built2014>[] } {
  const none = { key: null, modifiers: [] };
  if (key == null || stored.removedArmor.has(key)) return none;
  const armor = findRecord2014(content, "armor", key);
  if (armor && (armor.category === "shield") === wantShield) {
    const notCarried = (q: Reader<Built2014>) => !q("carriedArmors").some((carried) => carried.key === key);
    return { key, modifiers: [m2014.push("carriedArmors", armorStatsOf2014(armor), { when: notCarried, order: ADD_ORDER_2014, name: armor.name })] };
  }
  const magic = findRecord2014(content, "magicItems", key);
  if (magic?.armor && (magic.armor.category === "shield") === wantShield) return { key, modifiers: carryMagicArmor2014(magic, { unlessCarried: true }) };
  const valueKey = wantShield ? "wieldedShield" : "wornArmor";
  problems.push({ kind: "unknown-choice", path: ["values", valueKey, key], reason: `Unresolved ${wantShield ? "shield" : "armor"} item "${key}"` });
  return none;
}

/** The choice of the worn pair: `wornArmor` and `wieldedShield` when one of them is stored, else the AC pick. */
function wornChoice(
  values: NonNullable<Entity2014["values"]>,
  stored: StoredItems,
  content: Content2014,
  problems: Problem[],
): { choice: WornChoice2014; modifiers: Modifier<Built2014>[] } {
  if (values.wornArmor === undefined && values.wieldedShield === undefined) return { choice: { acPick: values.acPick }, modifiers: [] };
  const armor = wornSlot(values.wornArmor, false, stored, content, problems);
  const shield = wornSlot(values.wieldedShield, true, stored, content, problems);
  return { choice: { stored: { armor: armor.key, shield: shield.key } }, modifiers: [...armor.modifiers, ...shield.modifiers] };
}

/** Internal build helper mapping `Entity2014` values onto a `Built2014` build context. */
export function prepareBuild2014(
  entity: Entity2014,
  content: Content2014,
  baseTemplate: Template<Built2014>,
): { buildEntity: StrictEntity<Built2014>; template: Template<Built2014>; valueProblems: Problem[] } {
  const values = entity.values ?? {};
  const valueProblems: Problem[] = [];
  const { facts } = readItemValues2014(values);
  const flags = storedItemFlags2014(entity);
  const stored: StoredItems = { facts, flags, removedArmor: removedArmorKeys2014(facts, flags) };
  const worn = wornChoice(values, stored, content, valueProblems);
  const template: Template<Built2014> = {
    ...baseTemplate,
    base: {
      ...baseTemplate.base,
      ...wornPairBase2014(worn.choice),
      itemUses: m2014.derived(["inventory"], (q) => resolveItemUses(q("inventory"), facts)),
    },
    modifiers: [
      ...(baseTemplate.modifiers ?? []),
      ...buildCustomItemModifiers(values, facts),
      ...buildAttunedValueModifiers(values, stored, content, valueProblems),
      ...worn.modifiers,
      ...inventoryModifiers2014(facts, stored.removedArmor),
    ],
  };

  return {
    buildEntity: { selections: entity.selections, values: collectCleanValues(values) },
    template,
    valueProblems,
  };
}

function collectAbilityRangeProblems(entity: Entity2014): Problem[] {
  const problems: Problem[] = [];
  for (const opt of optionsAt(entity, ["ability-scores"])) {
    if (!opt.value || typeof opt.value !== "object") continue;
    const rawScores = opt.value as Record<string, unknown>;
    for (const ability of ABILITIES_2014) {
      const raw = rawScores[ability];
      if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
      if (raw < MIN_ABILITY_SCORE || raw > MAX_ABILITY_SCORE) {
        problems.push({
          kind: "prerequisite",
          path: ["ability-scores", opt.key, ability],
          reason: `Ability score "${ability}" (${raw}) is out of range (${MIN_ABILITY_SCORE} to ${MAX_ABILITY_SCORE}) and was clamped to ${clampAbilityScore(raw)}`,
        });
      }
    }
  }
  return problems;
}

/**
 * The item prerequisites that an attuned item does not meet: they do not switch the attunement off. The core reports
 * those of an item whose nested selection is chosen.
 */
function collectAttunementProblems(entity: Entity2014, content: Content2014, built: Built2014, existingProblems: readonly Problem[]): Problem[] {
  const reported = new Set(
    existingProblems.filter((p) => p.kind === "prerequisite" && p.path.at(-2) === "attuned" && p.path.at(-1) === "yes").map((p) => p.path.at(-3)),
  );
  const named = new Set(entity.values?.attunedItems ?? []);
  return built.attunedItems.flatMap((key): Problem[] => {
    const record = reported.has(key) ? undefined : findRecord2014(content, "magicItems", key);
    const failed = record ? failedItemPrereqs2014(record, built) : [];
    if (!record || failed.length === 0) return [];
    return [
      {
        kind: "prerequisite",
        path: named.has(key) ? ["values", "attunedItems", key] : [record.list, key],
        reason: `"${record.name}" needs: ${failed.map((p) => p.label).join(", ")}`,
      },
    ];
  });
}

/** Builds a `Built2014` sheet from `entity`. */
export function buildCharacter2014(entity: Entity2014, options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): Built2014 {
  const content = contentFor2014(options);
  const { buildEntity, template } = prepareBuild2014(entity, content, templateFor2014(options));
  return build<Built2014>(buildEntity, template);
}

/** Evaluates a 2014 character entity, returning `built`, `selections`, `problems`, and `contributions`. */
export function evaluate2014(entity: Entity2014, options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): Evaluation2014 {
  const content = contentFor2014(options);
  const { buildEntity, template, valueProblems } = prepareBuild2014(entity, content, templateFor2014(options));
  const { built, contributions } = buildWithContributions<Built2014>(buildEntity, template);
  const coreProblems = findProblems(buildEntity, built, template);
  const problems: Problem[] = [
    ...coreProblems,
    ...valueProblems,
    ...collectAbilityRangeProblems(entity),
    ...collectAttunementProblems(entity, content, built, coreProblems),
  ];
  return {
    built,
    selections: describeSelections(buildEntity, built, template),
    problems,
    contributions,
  };
}
