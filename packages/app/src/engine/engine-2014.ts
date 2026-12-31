// The 2014 engine (@orc-alchemy/engine) as the app uses it: the rules, the stored forms, the import and the check of
// homebrew, and the play state. It loads in chunks of its own, apart from the 2024 rules and from the SRD 5.2 content.
// EngineGate loads it, so each reader below the gate can call engine2014() at once. The Compendium has no gate: loadSrd
// (compendium/index.ts) loads the engine, and each page of it waits for the index.
//
// listRecords and getRecord with no options read the SRD alone. With the options of a character, a pack wins over it.
//
// A change of a character is a function `(entity, options) => entity`, with the options of optionsOf (character-2014.ts).
// It has the name that the facade of the engine gives it: `select`, and not `select2014`.
//
// The types of this engine come from here. The helpers for the stored form of homebrew need no load: they come from
// @orc-alchemy/engine/2014/stored.
import type * as Rules from "@orc-alchemy/engine/2014";
import type * as Orcbrew from "@orc-alchemy/engine/2014/orcbrew";
import type { Homebrew, StoredMap, StoredPlugin } from "@orc-alchemy/engine/2014/stored";
import type * as Play from "@orc-alchemy/engine/play";

export type {
  AmountNumbers2014,
  AvailableOption,
  AvailableSelection,
  Built2014,
  ClassRecord2014,
  ClassResourceSpec2014,
  ClassTable2014,
  ClassTableColumn2014,
  Coins,
  Content2014,
  EncumbranceStatus2014,
  Entity2014,
  EvaluateOptions2014,
  Evaluation2014,
  Feature2014,
  InventoryItem2014,
  ItemList2014,
  ItemOptionForm2014,
  ItemUsesEntry2014,
  ItemUsesFacts2014,
  LevelStep2014,
  MonsterRecord2014,
  PrereqFailure,
  ProseBlock2014,
  ProseTrait2014,
  RaceRecord2014,
  RemovedItem2014,
  Resource2014,
  ResourceUnit2014,
  RestRule2014,
  ScaledAmount2014,
  Size2014,
  SubclassRecord2014,
  SubraceRecord2014,
} from "@orc-alchemy/engine/2014";
export type {
  CharacterImportIssue,
  FieldProblem,
  KeyConflict,
  PackProblems,
  ParsedOrcbrew,
  Resolution,
  UnresolvedKey,
  UnresolvedKind,
} from "@orc-alchemy/engine/2014/orcbrew";
export type { ContentType, StoredValue } from "@orc-alchemy/engine/2014/stored";
export type {
  ActiveCondition,
  CastPick,
  CastWay,
  ConditionKey,
  DamageOutcome,
  DamageResult,
  DeathSaves,
  PlayCause,
  PlayForm,
  PlayState,
  PrepareKind,
  RestKind,
  StoredPlay,
} from "@orc-alchemy/engine/play";

export type { Homebrew, StoredMap, StoredPlugin };

/**
 * The content that a character builds against: the loaded packs and the enabled custom magic items. Without either, the
 * character builds against the SRD alone.
 */
export interface Content {
  /** Required, so a bare map of packs is not taken for a Content by mistake. */
  homebrew: Homebrew | undefined;
  magicItems?: StoredMap[];
  /** The custom content of one character (characterContent in custom.ts), in the form of a stored pack. */
  custom?: StoredPlugin;
}

/** The names of the validators of the homebrew records. */
export type ValidatorName = keyof typeof Orcbrew.validate;

type RecordOf<T extends Parameters<typeof Rules.getRecord2014>[0]> = NonNullable<ReturnType<typeof Rules.getRecord2014<T>>>;
export type ArmorRecord2014 = RecordOf<"armor">;
export type EquipmentRecord2014 = RecordOf<"equipment">;
export type MagicItemRecord2014 = RecordOf<"magicItems">;
export type SpellRecord2014 = RecordOf<"spells">;
export type WeaponRecord2014 = RecordOf<"weapons">;

/** The functions of the rules by their name here. */
const rulesOf = (rules: typeof Rules) => ({
  // The content.
  contentFor2014: rules.contentFor2014,
  findRecord2014: rules.findRecord2014,
  recordsOf: rules.recordsOf2014,
  layerOf: rules.layerOf2014,
  srd51Catalogs: rules.srd51Catalogs,
  listRecords: rules.listRecords2014,
  getRecord: rules.getRecord2014,
  // The monsters are in a file of their own: listRecords and getRecord read them after this load only.
  loadMonsters: rules.loadMonsters2014,
  readCreatureAttack: rules.readCreatureAttack2014,
  readCreatureSpeed: rules.readCreatureSpeed2014,
  classTextFeatures: rules.classTextFeatures2014,
  withoutLinks: rules.withoutLinks2014,
  // A character and its choices.
  evaluate: rules.evaluate2014,
  emptyCharacter: rules.emptyCharacter2014,
  autofill: rules.autofill2014,
  select: rules.select2014,
  deselect: rules.deselect2014,
  clearChoice: rules.clearChoice2014,
  addClass: rules.addClass2014,
  removeClass: rules.removeClass2014,
  replaceClass: rules.replaceClass2014,
  setClassLevel: rules.setClassLevel2014,
  averageHitPoints: rules.averageHitPoints2014,
  setAbilityScores: rules.setAbilityScores,
  rollAbilityScoreSet: rules.rollAbilityScoreSet2014,
  pointCost: rules.pointCost2014,
  abilityModifier: rules.abilityModifier2014,
  proficiencyBonusAt: rules.proficiencyBonusAt2014,
  POINT_BUDGET: rules.POINT_BUDGET_2014,
  POINT_COSTS: rules.POINT_COSTS_2014,
  MAX_CHARACTER_LEVEL: rules.MAX_CHARACTER_LEVEL_2014,
  spellcastingStartLevel: rules.spellcastingStartLevel2014,
  classSpellSlots: rules.classSpellSlots2014,
  SCHEDULES: rules.SCHEDULES,
  SUBCLASS_SPELL_LEVELS: rules.SUBCLASS_SPELL_LEVELS,
  evaluateScaledAmount: rules.evaluateScaledAmount2014,
  breathWeaponOf: rules.breathWeaponOf2014,
  // The slots of Custom Origin.
  CUSTOM_ORIGIN_TAG: rules.CUSTOM_ORIGIN_TAG_2014,
  isOriginSlotKey: rules.isOriginSlotKey2014,
  originValueOf: rules.originValueOf2014,
  setValue: rules.setValue2014,
  setChosenOption: rules.setChosenOption,
  // The tree of the choices.
  optionsAt: rules.optionsAt,
  remapOption: rules.remapOption,
  removedPicks: rules.removedPicks,
  removeOption: rules.removeOption,
  restoreOption: rules.restoreOption,
  topPicks: rules.topPicks,
  pickCopy: rules.pickCopy2014,
  copiedId: rules.copiedId2014,
  // The prepared spells.
  getPreparedSpells: rules.getPreparedSpells,
  setPreparedSpells: rules.setPreparedSpells,
  // The items. An item is named by its identity.
  parseItemIdentity: rules.parseItemIdentity2014,
  readItemValue: rules.readItemValue2014,
  readItemValues: rules.readItemValues2014,
  itemFactsOf: rules.itemFactsOf2014,
  changeItemFacts: rules.changeItemFacts,
  addInventoryItem: rules.addInventoryItem,
  setInventoryQuantity: rules.setInventoryQuantity,
  removeInventoryItem: rules.removeInventoryItem,
  restoreInventoryItem: rules.restoreInventoryItem,
  forgetLostItems: rules.forgetLostItems,
  forgetLostWorn: rules.forgetLostWorn2014,
  addCustomItem: rules.addCustomItem,
  changeCustomItem: rules.changeCustomItem,
  equipWornPair: rules.equipWornPair,
  setInventoryEquipped: rules.setInventoryEquipped,
  magicItemFamily: rules.magicItemFamily2014,
  resolveMagicItemWeight: rules.resolveMagicItemWeight2014,
  MAX_ATTUNED_ITEMS: rules.MAX_ATTUNED_ITEMS_2014,
  // The Armor Class of a creature in a form.
  FORM_AC_KEY: rules.FORM_AC_KEY,
  isFormulaOption: rules.isFormulaOption,
  // The weight and the coins.
  encumbranceLimits: rules.encumbranceLimits2014,
  CARRY_SIZE_FACTORS: rules.CARRY_SIZE_FACTORS,
  COIN_GP: rules.COIN_GP,
  computeCoinWeight: rules.computeCoinWeight,
  addCoins: rules.addCoins,
  subtractCoins: rules.subtractCoins,
});

/** The readers and the writers of the stored forms, and the import, the check and the export of homebrew. */
type StoredForms = ReturnType<typeof storedFormsOf>;

/** The rules and the content, the readers and writers of the stored forms, and the rules of the play state. */
export type Engine2014 = ReturnType<typeof rulesOf> & StoredForms & typeof Play;

let loading: Promise<Engine2014> | undefined;
let loaded: Engine2014 | undefined;

async function load(): Promise<Engine2014> {
  const [rules, orcbrew, play] = await Promise.all([
    import("@orc-alchemy/engine/2014"),
    import("@orc-alchemy/engine/2014/orcbrew"),
    import("@orc-alchemy/engine/play"),
  ]);
  // The rules read the content at once, and in the browser it is one more chunk.
  await rules.loadSrd51();
  loaded = { ...play, ...storedFormsOf(orcbrew), ...rulesOf(rules) };
  return loaded;
}

const storedFormsOf = (orcbrew: typeof Orcbrew) => ({
  CharacterImportError: orcbrew.CharacterImportError,
  COPY_OF: orcbrew.COPY_OF,
  COPY_OF_PACK: orcbrew.COPY_OF_PACK,
  applyResolutions: orcbrew.applyResolutions,
  characterLimits: orcbrew.characterLimits,
  characterOptions: orcbrew.characterOptions,
  checkHomebrew: orcbrew.checkHomebrew,
  conflictSources: orcbrew.conflictSources,
  conflictsToChoose: orcbrew.conflictsToChoose,
  convertMagicItems: orcbrew.convertMagicItems,
  copyOn: orcbrew.copyOn,
  evaluateStoredFeatures: orcbrew.evaluateStoredFeatures,
  exportCharacter: orcbrew.exportCharacter,
  exportOrcbrew: orcbrew.exportOrcbrew,
  featureIdOf: orcbrew.featureIdOf,
  importCharacter: orcbrew.importCharacter,
  internalCopies: orcbrew.internalCopies,
  knownSrd51: orcbrew.knownSrd51,
  orcbrewToEdn: orcbrew.orcbrewToEdn,
  parseOrcbrew: orcbrew.parseOrcbrew,
  placeMarkedFeats: orcbrew.placeMarkedFeats,
  pruneStoredCustom: orcbrew.pruneStoredCustom,
  readAppAmount: orcbrew.readAppAmount,
  readServerEdn: orcbrew.readServerEdn,
  readStoredFeatures: orcbrew.readStoredFeatures,
  readStoredPlay: orcbrew.readStoredPlay,
  resolutionsFor: orcbrew.resolutionsFor,
  settledBy: orcbrew.settledBy,
  storedRecordOf: orcbrew.storedRecordOf,
  validate: orcbrew.validate,
});

/** Loads the engine and the SRD 5.1 content one time. After a load that fails, the next call tries again. */
export const loadEngine2014 = (): Promise<Engine2014> => {
  loading ??= load().catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
};

/** The loaded engine. Throws before loadEngine2014 resolves; EngineGate guarantees it below the gate. */
export function engine2014(): Engine2014 {
  if (!loaded) throw new Error("The 2014 engine is not loaded yet");
  return loaded;
}
