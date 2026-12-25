// @orc-alchemy/engine: the unified 2014 (SRD 5.1) and 2024 (SRD 5.2.1) rules
// engine. Specs: docs/design/2014-engine.md and docs/design/2024-engine.md.

export { type AutofillOptions, seededRandom, shuffled } from "./core/autofill.ts";
export { describePrereqFailure, describeSelections } from "./core/availability.ts";
export * from "./core/build.ts";
export { resolveByPrecedence } from "./core/custom.ts";
export * from "./core/entity.ts";
export * from "./core/modifiers.ts";
export { cascadeCleanup, MutationError, type PreviewResult, type RemovedPick } from "./core/mutations.ts";
export * from "./core/template.ts";
export * from "./edn/index.ts";
export {
  addClass,
  addCoins,
  buildCharacter,
  type ChangeSpec,
  contentFor,
  deselect,
  type EditableRecordIdentity2014,
  type EditableRecordType2014,
  type EvaluateOptions,
  editableRecord,
  emptyCharacter,
  evaluate,
  getPreparedSpells,
  getRecord,
  type HitPointsMethod,
  isMonstersLoaded,
  isSrd51Loaded,
  isSrd52Loaded,
  itemOptionSpentId,
  itemSpentId,
  type LoadResult2014,
  listRecords,
  loadMonsters,
  loadPack2014,
  loadSrd51,
  loadSrd52,
  type MutationOptions,
  multiclassCasterLevel2014,
  mysticArcanumSelection2014,
  needsMonsters,
  PACT_SLOTS_2014,
  pactSlots2014,
  preparedSpellCount2014,
  previewChange,
  type RulesEdition,
  removeClass,
  replaceClass,
  SCHEDULES,
  type Srd51Catalogs,
  SUBCLASS_SPELL_LEVELS,
  type SuggestedItemUses,
  select,
  setAbilityScores,
  setClassLevel,
  setCoins,
  setHitPointsMethod,
  setLevelHitPoints,
  setOptionValue,
  setPreparedSpells,
  setValue,
  spellSlots2014,
  srd51Catalogs,
  subtractCoins,
  suggestItemUses,
  togglePreparedSpell,
} from "./facade.ts";
export * from "./format/keys.ts";
export { checkReferences, type IssuePath, type LoadIssue, type LoadOptions, type LoadResult, loadPack, type Upgrade } from "./format/load.ts";
export * from "./format/schema.ts";
export * from "./format/srd51-schema.ts";
export {
  type AbilityScoreMethod2014,
  type AmountNumbers2014,
  type ArmorClassOption2014,
  type Built2014,
  type CantripAttack2014,
  type CantripDamageBonus2014,
  type ClassSpellcasting2014,
  type ClassSpellEntry2014,
  type Coins,
  type CoinType,
  type ConditionalSpeedBonus2014,
  type Content2014,
  CUSTOM_ORIGIN_TAG_2014,
  type CustomItemInput2014,
  type EncumbranceStatus2014,
  type Entity2014,
  type EntityValues2014,
  type EvaluateOptions2014,
  type Evaluation2014,
  evaluateScaledAmount2014,
  type Feature2014,
  type FeatureSection2014,
  type FeatureUses2014,
  type HpPerLevelBonus2014,
  type InnateSpell2014,
  type InventoryItem2014,
  type InvocationSpellCost2014,
  type ItemFacts2014,
  type ItemUsesEntry2014,
  type ItemValue2014,
  isMonkWeapon2014,
  type KnownMode2014,
  MULTICLASS_MINIMUM_2014,
  type MutationOptions2014,
  meetsPrimaryAbility2014,
  type OriginSlotKind2014,
  type OriginSwap2014,
  type PactSlots2014,
  primaryAbilityLabel2014,
  primaryRecharge2014,
  pruneCharacterCustom2014,
  type RecordEntry2014,
  type Resource2014,
  type ResourceFactValue2014,
  type ResourceOptionLink2014,
  type SaveBonusAbility2014,
  type ScaledResource2014,
  type ShortRestRecovery2014,
  type SlotContribution2014,
  type SpellProgression2014,
  scaleResource2014,
  stepAt2014,
  UNLIMITED_2014,
  type UnarmedAttackEntry2014,
  type Unlimited2014,
  type WeaponAttack2014,
} from "./rules2014/index.ts";
export { type ArmorClassFormula, type Built2024, isProficient, SPEED_KINDS, UNARMED_STRIKE } from "./rules2024/built.ts";
export { type Content, findRecord, grantFor, KEYED_BY_NAME_TYPES, layerOf, pruneCharacterCustom, recordsOf } from "./rules2024/content.ts";
export {
  type AutofillOptions2024,
  type AvailableOption,
  type AvailableSelection,
  addLevel,
  autofill,
  type ContentPack,
  type Entity2024,
  type EvaluateOptions2024,
  type Evaluation2024,
  type MutationOptions2024,
  removeLevel,
  type SelectionSource,
} from "./rules2024/evaluate.ts";
export { defineHook, HOOKS, type Hook, type HookRegistry } from "./rules2024/hooks/index.ts";
export { averageHitPoints, MAX_CHARACTER_LEVEL } from "./rules2024/lifecycle.ts";
export { MAX_ATTUNED_ITEMS, magicItemOption } from "./rules2024/magic-items.ts";
export { type ContentPackOptions, loadContentPack } from "./rules2024/packs.ts";
export { RecordError } from "./rules2024/record-values.ts";
export { backgroundOption, classOption, featOption, featSelection, speciesOption, subclassOption } from "./rules2024/records.ts";
export { createTemplate, POINT_BUDGET, POINT_COSTS, pointCost, STANDARD_ARRAY } from "./rules2024/template.ts";
