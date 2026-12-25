// SRD 5.1 (2014) Paladin class and Oath of Devotion subclass mechanics (ORC-240).

import type { ClassRecord2014, SubclassRecord2014 } from "../src/format/srd51-class-schema.ts";
import {
  armorItem,
  equipmentPackChoice,
  feat,
  fightingStyleChoice,
  fixedCost,
  holySymbolChoice,
  martialWeaponOrTwoChoice,
  NONE_EQUIP_OPTION,
  STANDARD_ASI_LEVELS,
  simpleMeleeWeaponSubchoice,
  slotCost,
  weaponItem,
} from "./srd51-classes-helpers.ts";

export const PALADIN_CLASS: ClassRecord2014 = {
  key: "paladin",
  name: "Paladin",
  hitDie: 10,
  primaryAbility: ["str", "cha"],
  subclassLevel: 3,
  subclassSelectionKey: "sacred-oath",
  subclassTitle: "Sacred Oath",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["wis", "cha"],
  armorProficiencies: ["light", "medium", "heavy", "shields"],
  weaponProficiencies: ["simple", "martial"],
  multiclassProficiencies: {
    armor: ["light", "medium", "shields"],
    weapons: ["simple", "martial"],
  },
  skillChoices: {
    choose: 2,
    from: ["athletics", "insight", "intimidation", "medicine", "persuasion", "religion"],
  },
  fixedStartingEquipment: [armorItem("chain-mail")],
  startingEquipmentChoices: [
    martialWeaponOrTwoChoice(),
    holySymbolChoice(),
    {
      selectionKey: "starting-equipment-melee-weapon",
      name: "Starting Equipment: Melee Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        { key: "five-javelins", name: "Five Javelins", items: [weaponItem("javelin", 5)] },
        { key: "simple-melee-weapon", name: "Simple Melee Weapon", choices: [simpleMeleeWeaponSubchoice()] },
        NONE_EQUIP_OPTION,
      ],
    },
    equipmentPackChoice(["priests-pack", "explorers-pack"]),
  ],
  choices: [fightingStyleChoice("paladin", 2, ["defense", "dueling", "great-weapon-fighting", "protection"], ["class", "level", "level-2"])],
  spellcasting: {
    ability: "cha",
    progression: "half",
    knownMode: "all",
    preparedFactor: 2,
    startLevel: 2,
    spellListKey: "paladin",
  },
  features: [
    feat(
      1,
      "Divine Sense",
      "action",
      "As an action, detect the location of any celestial, fiend, or undead within 60 feet that is not behind total cover, as well as any consecrated or desecrated place or object.",
      {
        uses: { amount: { kind: "ability", ability: "cha", plus: 1, min: 1 }, recharge: "long-rest" },
      },
    ),
    feat(
      1,
      "Lay on Hands",
      "action",
      "You have a pool of healing power equal to your paladin level x 5. As an action, touch a creature to restore hit points or expend 5 hit points to cure one disease or neutralize one poison.",
      {
        uses: { amount: { kind: "level", times: 5 }, recharge: "long-rest" },
      },
    ),
    feat(
      2,
      "Divine Smite",
      "trait",
      "When you hit a creature with a melee weapon attack, you can expend one spell slot to deal 2d8 extra radiant damage for a 1st-level slot (+1d8 per level above 1st, max 5d8; +1d8 against undead or fiends).",
      { cost: slotCost },
    ),
    feat(3, "Divine Health", "trait", "The divine magic flowing through you makes you immune to disease.", {
      effects: { immunities: ["disease"] },
    }),
    feat(5, "Extra Attack", "trait", "You can attack twice, instead of once, whenever you take the Attack action on your turn.", {
      effects: { attacksPerAction: 2 },
    }),
    feat(
      6,
      "Aura of Protection",
      "trait",
      "Whenever you or a friendly creature within 10 feet of you (30 feet at 18th level) must make a saving throw, the creature gains a bonus equal to your Charisma modifier (minimum +1).",
      {
        effects: { saveBonusAbility: { ability: "cha", min: 1 } },
      },
    ),
    feat(
      10,
      "Aura of Courage",
      "trait",
      "You and friendly creatures within 10 feet of you (30 feet at 18th level) can't be frightened while you are conscious.",
      {
        effects: { conditionImmunities: ["frightened"] },
      },
    ),
    feat(11, "Improved Divine Smite", "trait", "Whenever you hit a creature with a melee weapon, the creature takes an extra 1d8 radiant damage."),
    feat(14, "Cleansing Touch", "action", "You can use your action to end one spell on yourself or on one willing creature that you touch.", {
      uses: { amount: { kind: "ability", ability: "cha", min: 1 }, recharge: "long-rest" },
    }),
  ],
  resources: [
    {
      key: "channel-divinity",
      name: "Channel Divinity",
      level: 3,
      replaces: "Channel Divinity",
      shared: "channel-divinity",
      amount: { kind: "number", value: 1 },
      rest: [{ rest: "short", amount: "all" }],
      options: [
        { feature: "Channel Divinity: Sacred Weapon", cost: fixedCost(1) },
        { feature: "Channel Divinity: Turn the Unholy", cost: fixedCost(1) },
      ],
    },
  ],
  slotCostFeatures: ["Divine Smite"],
};

export const DEVOTION_SUBCLASS: SubclassRecord2014 = {
  key: "oath-of-devotion",
  name: "Oath of Devotion",
  classKey: "paladin",
  levelEffects: [
    { level: 3, effects: { alwaysPreparedSpells: ["protection-from-evil-and-good", "sanctuary"] } },
    { level: 5, effects: { alwaysPreparedSpells: ["lesser-restoration", "zone-of-truth"] } },
    { level: 9, effects: { alwaysPreparedSpells: ["beacon-of-hope", "dispel-magic"] } },
    { level: 13, effects: { alwaysPreparedSpells: ["freedom-of-movement", "guardian-of-faith"] } },
    { level: 17, effects: { alwaysPreparedSpells: ["commune", "flame-strike"] } },
  ],
  features: [
    feat(
      3,
      "Channel Divinity: Sacred Weapon",
      "action",
      "As an action, imbue one weapon you are holding for 1 minute: add your Charisma modifier (minimum +1) to attack rolls, emit bright light 20 feet and dim light 20 feet, and treat it as magical.",
      { partOf: "Channel Divinity" },
    ),
    feat(
      3,
      "Channel Divinity: Turn the Unholy",
      "action",
      "As an action, present your holy symbol; each fiend or undead within 30 feet that can see or hear you must make a Wisdom saving throw or be turned for 1 minute.",
      { partOf: "Channel Divinity" },
    ),
    feat(7, "Aura of Devotion", "trait", "You and friendly creatures within 10 feet of you (30 feet at 18th level) can't be charmed while you are conscious.", {
      effects: { conditionImmunities: ["charmed"] },
    }),
    feat(15, "Purity of Spirit", "trait", "You are always under the effects of a protection from evil and good spell."),
    feat(
      20,
      "Holy Nimbus",
      "action",
      "As an action, emanate sunlight for 1 minute (bright light 30 feet, dim light 30 feet); enemies starting their turn in the bright light take 10 radiant damage, and you have advantage on saving throws against spells cast by fiends or undead.",
      {
        uses: { amount: { kind: "number", value: 1 }, recharge: "long-rest" },
      },
    ),
  ],
};
