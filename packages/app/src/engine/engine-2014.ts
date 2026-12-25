// The 2014 engine of a character (@orc-alchemy/engine): the rules, the stored forms and the play state. It loads in
// chunks of its own, apart from the 2024 rules and from the SRD 5.2 content. loadEngine (engine.ts) loads it with the
// engine of the Compendium and the homebrew forms, so each reader below EngineGate can call engine2014() at once.
//
// A change of a character is a function `(entity, options) => entity`, with the options of optionsOf (character-2014.ts).
// It has the name that the facade of the engine gives it: `select`, and not `select2014`.
//
// The types of this engine come from here. Its Built2014 is not the one of engine.ts, which is of the old engine.
import type * as Rules from "@orc-alchemy/engine/2014";
import type * as Orcbrew from "@orc-alchemy/engine/2014/orcbrew";
import type * as Play from "@orc-alchemy/engine/play";

export type {
  AvailableOption,
  AvailableSelection,
  Built2014,
  Coins,
  Content2014,
  EncumbranceStatus2014,
  Entity2014,
  EvaluateOptions2014,
  Evaluation2014,
  Feature2014,
  InventoryItem2014,
  ItemList2014,
  ItemUsesEntry2014,
  ItemUsesFacts2014,
  PrereqFailure,
  RemovedItem2014,
  Resource2014,
  Size2014,
} from "@orc-alchemy/engine/2014";
export type { CharacterImportIssue, StoredPlugin, UnresolvedKey, UnresolvedKind } from "@orc-alchemy/engine/2014/orcbrew";
export type {
  ActiveCondition,
  CastPick,
  CastWay,
  ConditionKey,
  DamageOutcome,
  DamageResult,
  DeathSaves,
  PlayCause,
  PlayState,
  PrepareKind,
  RestKind,
  StoredPlay,
} from "@orc-alchemy/engine/play";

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
  POINT_BUDGET: rules.POINT_BUDGET_2014,
  POINT_COSTS: rules.POINT_COSTS_2014,
  MAX_CHARACTER_LEVEL: rules.MAX_CHARACTER_LEVEL_2014,
  spellcastingStartLevel: rules.spellcastingStartLevel2014,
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
  setWornPair: rules.setWornPair,
  equipWornPair: rules.equipWornPair,
  setInventoryEquipped: rules.setInventoryEquipped,
  magicItemFamily: rules.magicItemFamily2014,
  resolveMagicItemWeight: rules.resolveMagicItemWeight2014,
  MAX_ATTUNED_ITEMS: rules.MAX_ATTUNED_ITEMS_2014,
  // The weight and the coins.
  encumbranceLimits: rules.encumbranceLimits2014,
  CARRY_SIZE_FACTORS: rules.CARRY_SIZE_FACTORS,
  computeCoinWeight: rules.computeCoinWeight,
  addCoins: rules.addCoins,
  subtractCoins: rules.subtractCoins,
});

/** The readers and the writers of the stored forms. */
type StoredForms = Pick<
  typeof Orcbrew,
  | "COPY_OF"
  | "COPY_OF_PACK"
  | "CharacterImportError"
  | "characterLimits"
  | "characterOptions"
  | "convertMagicItems"
  | "exportCharacter"
  | "featureIdOf"
  | "importCharacter"
  | "placeMarkedFeats"
  | "pruneStoredCustom"
  | "readServerEdn"
  | "readStoredPlay"
  | "storedRecordOf"
>;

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

const storedFormsOf = (orcbrew: typeof Orcbrew): StoredForms => ({
  COPY_OF: orcbrew.COPY_OF,
  COPY_OF_PACK: orcbrew.COPY_OF_PACK,
  CharacterImportError: orcbrew.CharacterImportError,
  characterLimits: orcbrew.characterLimits,
  characterOptions: orcbrew.characterOptions,
  convertMagicItems: orcbrew.convertMagicItems,
  exportCharacter: orcbrew.exportCharacter,
  featureIdOf: orcbrew.featureIdOf,
  importCharacter: orcbrew.importCharacter,
  placeMarkedFeats: orcbrew.placeMarkedFeats,
  pruneStoredCustom: orcbrew.pruneStoredCustom,
  readServerEdn: orcbrew.readServerEdn,
  readStoredPlay: orcbrew.readStoredPlay,
  storedRecordOf: orcbrew.storedRecordOf,
});

/** Loads the engine and the SRD 5.1 content one time. */
export const loadEngine2014 = (): Promise<Engine2014> => {
  loading ??= load();
  return loading;
};

/** The loaded engine. Throws before loadEngine (engine.ts) resolves. */
export function engine2014(): Engine2014 {
  if (!loaded) throw new Error("The 2014 engine is not loaded yet");
  return loaded;
}
