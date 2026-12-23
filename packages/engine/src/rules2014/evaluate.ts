// 2014 rules engine evaluation, content lookup, pack validation, and problem
// reporting (ORC-539, docs/design/2014-engine.md § The facade and Built2014).

import { type AvailableSelection, describeSelections } from "../core/availability.ts";
import { build, buildWithContributions, findProblems, hasActiveSelectionTag, type Problem } from "../core/build.ts";
import { flattenOptions, optionsAt, type StrictEntity } from "../core/entity.ts";
import type { Contributions, Modifier, Reader } from "../core/modifiers.ts";
import { nameToKey, type Template } from "../core/template.ts";
import { validatePackEnvelope } from "../format/pack-validation.ts";
import { type Pack2014, type Records2014, type RecordType2014, SRD51_MONSTERS_PACK, SRD51_PACK } from "../format/srd51-schema.ts";
import { normalizeCoins } from "./base-rules.ts";
import {
  ABILITIES_2014,
  ADD_ORDER_2014,
  type Built2014,
  clampAbilityScore,
  type Entity2014,
  type InventoryItem2014,
  type ItemFactOverride2014,
  MAX_ABILITY_SCORE,
  MAX_ATTUNED_ITEMS_2014,
  MIN_ABILITY_SCORE,
  m2014,
} from "./built.ts";
import { getBuiltIn2014, getSrd51, withSrd51Monsters } from "./built-in.ts";
import { type Content2014, findRecord2014, type RecordEntry2014, recordsOf2014 } from "./content.ts";
import { armorStatsOf2014 } from "./equipment.ts";
import { failedItemPrereqs2014, ITEM_PREREQ_DEPS_2014, magicArmorStats2014, meetsItemPrereqs2014, resolveItemUses } from "./magic-items.ts";
import { normalizePreparedSpellsMap } from "./spell-helpers.ts";
import { createTemplate2014 } from "./template.ts";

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

function mergeManualItemFacts(entity: Entity2014): Readonly<Record<string, ItemFactOverride2014>> | undefined {
  const plain = entity.values?.itemFacts;
  const legacy = entity.values?.["orc-alchemy.items/facts"];
  if (!plain && !legacy) return undefined;
  return { ...legacy, ...plain };
}

function equippedSlotModifiers(content: Content2014, key: string, wantShield: boolean, problems: Problem[]): Modifier<Built2014>[] {
  const keyField = wantShield ? "shield" : "wornArmor";
  const statsField = wantShield ? "shieldStats" : "wornArmorStats";
  const armor = findRecord2014(content, "armor", key);
  if (armor && (armor.category === "shield") === wantShield) {
    const stats = armorStatsOf2014(armor);
    return [
      m2014.set(keyField, stats.key, { order: ADD_ORDER_2014, name: stats.name }),
      m2014.set(statsField, stats, { order: ADD_ORDER_2014, name: stats.name }),
      m2014.push("carriedArmors", stats, { order: ADD_ORDER_2014, name: stats.name }),
    ];
  }
  const magic = findRecord2014(content, "magicItems", key);
  if (magic?.armor && (magic.armor.category === "shield") === wantShield) {
    const deps = magic.attunement ? (["attunedItems"] as const) : ([] as const);
    const stats = (q: Reader<Built2014>) => magicArmorStats2014(magic, !magic.attunement || q("attunedItems").includes(magic.key));
    return [
      m2014.set(keyField, magic.key, { order: ADD_ORDER_2014, name: magic.name }),
      m2014.set(statsField, stats, { deps, order: ADD_ORDER_2014, name: magic.name }),
      m2014.push("carriedArmors", stats, { deps, order: ADD_ORDER_2014, name: magic.name }),
    ];
  }
  const valueKey = wantShield ? "wieldedShield" : "wornArmor";
  const label = wantShield ? "shield" : "armor";
  problems.push({ kind: "unknown-choice", path: ["values", valueKey, key], reason: `Unresolved ${label} item "${key}"` });
  return [];
}

function collectCleanValues(values: NonNullable<Entity2014["values"]>): Partial<Built2014> {
  const clean: Partial<Built2014> = {};
  if (values.name !== undefined) clean.name = values.name;
  if (values.hitPointsMethod !== undefined) clean.hitPointsMethod = values.hitPointsMethod;
  if (values.coins !== undefined) clean.coins = normalizeCoins(values.coins);
  if (values.carryingSizeOverride !== undefined) clean.carryingSizeOverride = values.carryingSizeOverride;
  if (values.variantEncumbrance !== undefined) clean.variantEncumbrance = values.variantEncumbrance;
  if (values.mainHandWeapon !== undefined) clean.mainHandWeapon = values.mainHandWeapon;
  if (values.offHandWeapon !== undefined) clean.offHandWeapon = values.offHandWeapon;
  if (values.preparedSpells !== undefined) clean.preparedSpells = normalizePreparedSpellsMap(values.preparedSpells);
  return clean;
}

function buildCustomItemModifiers(values: NonNullable<Entity2014["values"]>): Modifier<Built2014>[] {
  if (!values.customItems?.length) return [];
  const customRows: InventoryItem2014[] = values.customItems.map((item) => ({
    key: item.key ?? nameToKey(item.name),
    name: item.name,
    list: item.list ?? "custom",
    quantity: item.quantity,
    ...(item.weight !== undefined ? { weight: item.weight } : {}),
    ...(item.equipped !== undefined ? { equipped: item.equipped } : {}),
    ...(item.uses ? { uses: item.uses } : {}),
    ...(item.consumed !== undefined ? { consumed: item.consumed } : {}),
    custom: true,
  }));
  return [m2014.update("inventory", (items) => [...items, ...customRows], { name: "Custom items" })];
}

function buildAttunedValueModifiers(values: NonNullable<Entity2014["values"]>, content: Content2014, problems: Problem[]): Modifier<Built2014>[] {
  if (!values.attunedItems?.length) return [];
  const mods: Modifier<Built2014>[] = [];
  for (const key of values.attunedItems) {
    const record = findRecord2014(content, "magicItems", key);
    if (!record) {
      problems.push({ kind: "unknown-choice", path: ["values", "attunedItems", key], reason: `Unresolved magic item "${key}"` });
      continue;
    }
    mods.push(
      record.prerequisites?.length
        ? m2014.push("attunedRequests", key, {
            deps: ITEM_PREREQ_DEPS_2014,
            when: (q) => meetsItemPrereqs2014(record, q),
            name: record.name,
          })
        : m2014.push("attunedRequests", key, { name: record.name }),
    );
  }
  return mods;
}

function buildEquippedValueModifiers(values: NonNullable<Entity2014["values"]>, content: Content2014, problems: Problem[]): Modifier<Built2014>[] {
  const mods: Modifier<Built2014>[] = [];
  if (values.wornArmor === null) {
    mods.push(
      m2014.set("wornArmor", null, { order: ADD_ORDER_2014, name: "Unequipped armor" }),
      m2014.set("wornArmorStats", null, { order: ADD_ORDER_2014, name: "Unequipped armor" }),
    );
  } else if (typeof values.wornArmor === "string") {
    mods.push(...equippedSlotModifiers(content, values.wornArmor, false, problems));
  }
  if (values.wieldedShield === null) {
    mods.push(
      m2014.set("shield", null, { order: ADD_ORDER_2014, name: "Unequipped shield" }),
      m2014.set("shieldStats", null, { order: ADD_ORDER_2014, name: "Unequipped shield" }),
    );
  } else if (typeof values.wieldedShield === "string") {
    mods.push(...equippedSlotModifiers(content, values.wieldedShield, true, problems));
  }
  return mods;
}

/** Internal build helper mapping `Entity2014` values onto a `Built2014` build context. */
export function prepareBuild2014(
  entity: Entity2014,
  content: Content2014,
  baseTemplate: Template<Built2014>,
): { buildEntity: StrictEntity<Built2014>; template: Template<Built2014>; valueProblems: Problem[] } {
  const values = entity.values ?? {};
  const valueProblems: Problem[] = [];
  const extraModifiers: Modifier<Built2014>[] = [
    ...buildCustomItemModifiers(values),
    ...buildAttunedValueModifiers(values, content, valueProblems),
    ...buildEquippedValueModifiers(values, content, valueProblems),
  ];

  const manualFacts = mergeManualItemFacts(entity);
  const template: Template<Built2014> = {
    ...baseTemplate,
    base: {
      ...baseTemplate.base,
      itemUses: m2014.derived(["inventory"], (q) => resolveItemUses(q("inventory"), manualFacts)),
    },
    modifiers: [...(baseTemplate.modifiers ?? []), ...extraModifiers],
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

function collectAttunementValueProblems(entity: Entity2014, content: Content2014, built: Built2014, existingProblems: readonly Problem[]): Problem[] {
  const problems: Problem[] = [];
  const reported = new Set(
    existingProblems.filter((p) => p.kind === "prerequisite" && p.path.at(-2) === "attuned" && p.path.at(-1) === "yes").map((p) => p.path.at(-3)),
  );
  const seen = new Set<string>();
  for (const key of entity.values?.attunedItems ?? []) {
    if (seen.has(key) || reported.has(key)) continue;
    seen.add(key);
    const record = findRecord2014(content, "magicItems", key);
    if (!record) continue;
    const failed = failedItemPrereqs2014(record, built);
    if (failed.length > 0) {
      problems.push({
        kind: "prerequisite",
        path: ["values", "attunedItems", key],
        reason: `"${record.name}" needs: ${failed.map((p) => p.label).join(", ")}`,
      });
      continue;
    }
    if (!built.attunedItems.includes(key) && built.attunedRequests.includes(key)) {
      problems.push({
        kind: "prerequisite",
        path: ["values", "attunedItems", key],
        reason: `"${key}" exceeds the attunement limit of ${MAX_ATTUNED_ITEMS_2014} attuned magic items`,
      });
    }
  }
  return problems;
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
    ...collectAttunementValueProblems(entity, content, built, coreProblems),
  ];
  return {
    built,
    selections: describeSelections(buildEntity, built, template),
    problems,
    contributions,
  };
}
