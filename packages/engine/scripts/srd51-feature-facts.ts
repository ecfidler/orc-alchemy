// The facts of the SRD 5.1 (2014) class features (ORC-543): the values that the level, an ability modifier or the
// proficiency bonus gives, which the prose names only as a rule or as a column of the class table. A fact that a
// resource of the class already has is not here. Spec: docs/design/2014-engine.md ("The facts of a feature").

import type { ClassChoiceSpec2014, ClassFeatureSpec2014, ClassOptionChoice2014, FactNumber2014, ResourceFact2014 } from "../src/format/srd51-class-schema.ts";

type Ability = NonNullable<FactNumber2014["abilities"]>[number];

/** A fact by level: the text from each level. */
const steps = (label: string, values: Readonly<Record<number, string>>): ResourceFact2014 => ({
  label,
  steps: Object.entries(values).map(([from, value]) => ({ from: Number(from), value })),
});
/** A fact with a number of the character. The text has the number at `{n}`, or with its sign at `{+n}`. */
const counted = (label: string, value: string, number: FactNumber2014): ResourceFact2014 => ({ label, steps: [{ from: 1, value }], number });

const saveDc = (ability: Ability) => counted("Save DC", "{n}", { plus: 8, proficiency: 1, abilities: [ability] });
const halfLevel: FactNumber2014 = { level: 0.5, roundUp: true };
const extraDamage = (ability: Ability, min?: number) => counted("Extra damage", "{+n}", { abilities: [ability], ...(min === undefined ? {} : { min }) });
const extraJump = (ability: Ability) => counted("Extra jump distance", "{n} ft.", { abilities: [ability], min: 0 });

const TWO_ATTACKS = steps("Attacks", { 5: "2" });
const AURA_RADIUS = steps("Radius", { 1: "10 ft.", 18: "30 ft." });
const SLOT_RECOVERY = counted("Combined slot levels", "{n}", halfLevel);

/** The facts by the name of the feature, or of the option of a choice. */
type FactsByName = Readonly<Record<string, readonly ResourceFact2014[]>>;

/** By the key of the class or the subclass. */
const FEATURE_FACTS: Readonly<Record<string, FactsByName>> = {
  barbarian: {
    "Extra Attack": [TWO_ATTACKS],
    "Fast Movement": [steps("Speed bonus", { 5: "+10 ft." })],
    "Brutal Critical": [steps("Extra critical dice", { 9: "1", 13: "2", 17: "3" })],
    "Indomitable Might": [counted("Minimum Strength check", "{n}", { score: "str" })],
  },
  "path-of-the-berserker": { "Intimidating Presence": [saveDc("cha")] },
  bard: {
    "Jack of All Trades": [counted("Ability check bonus", "{+n}", { proficiency: 0.5 })],
    "Song of Rest": [steps("Extra healing", { 2: "1d6", 9: "1d8", 13: "1d10", 17: "1d12" })],
  },
  cleric: {
    "Channel Divinity: Turn Undead": [saveDc("wis")],
    "Destroy Undead": [steps("Max CR", { 5: "1/2", 8: "1", 11: "2", 14: "3", 17: "4" })],
    "Divine Intervention": [
      {
        label: "Chance",
        steps: [
          { from: 10, value: "{n}%" },
          { from: 20, value: "100%" },
        ],
        number: { level: 1 },
      },
    ],
  },
  "life-domain": {
    "Channel Divinity: Preserve Life": [counted("Healing", "{n}", { level: 5 })],
    "Divine Strike": [steps("Extra damage", { 8: "1d8", 14: "2d8" })],
  },
  "circle-of-the-land": { "Natural Recovery": [SLOT_RECOVERY], "Nature's Sanctuary": [saveDc("wis")] },
  fighter: {
    "Second Wind": [counted("Healing", "1d10{+n}", { level: 1 })],
    "Extra Attack": [steps("Attacks", { 5: "2", 11: "3", 20: "4" })],
  },
  champion: {
    "Remarkable Athlete": [counted("Ability check bonus", "{+n}", { proficiency: 0.5, roundUp: true }), extraJump("str")],
    Survivor: [counted("Healing each turn", "{n}", { plus: 5, abilities: ["con"] })],
  },
  monk: {
    "Martial Arts": [
      {
        label: "Damage",
        steps: [
          { from: 1, value: "1d4{+n}" },
          { from: 5, value: "1d6{+n}" },
          { from: 11, value: "1d8{+n}" },
          { from: 17, value: "1d10{+n}" },
        ],
        number: { abilities: ["str", "dex"] },
      },
    ],
    "Unarmored Movement": [steps("Speed bonus", { 2: "+10 ft.", 6: "+15 ft.", 10: "+20 ft.", 14: "+25 ft.", 18: "+30 ft." })],
    "Deflect Missiles": [counted("Damage reduction", "1d10{+n}", { level: 1, abilities: ["dex"] })],
    "Slow Fall": [counted("Damage reduction", "{n}", { level: 5 })],
    "Extra Attack": [TWO_ATTACKS],
    "Stunning Strike": [saveDc("wis")],
  },
  "way-of-the-open-hand": {
    "Open Hand Technique": [saveDc("wis")],
    "Wholeness of Body": [counted("Healing", "{n}", { level: 3 })],
    Tranquility: [saveDc("wis")],
    "Quivering Palm": [saveDc("wis"), counted("Duration", "{n} days", { level: 1 })],
  },
  paladin: {
    "Extra Attack": [TWO_ATTACKS],
    "Aura of Protection": [counted("Saving throw bonus", "{+n}", { abilities: ["cha"], min: 1 }), AURA_RADIUS],
    "Aura of Courage": [AURA_RADIUS],
    "Improved Divine Smite": [steps("Extra damage", { 11: "1d8" })],
  },
  "oath-of-devotion": {
    "Channel Divinity: Sacred Weapon": [counted("Attack bonus", "{+n}", { abilities: ["cha"], min: 1 })],
    "Channel Divinity: Turn the Unholy": [saveDc("cha")],
    "Aura of Devotion": [AURA_RADIUS],
  },
  ranger: { "Extra Attack": [TWO_ATTACKS], "Foe Slayer": [counted("Attack or damage bonus", "{+n}", { abilities: ["wis"] })] },
  hunter: { "Colossus Slayer": [steps("Extra damage", { 3: "1d8" })] },
  rogue: { "Sneak Attack": [{ label: "Extra damage", steps: [{ from: 1, value: "{n}d6" }], number: halfLevel }] },
  thief: { "Second-Story Work": [extraJump("dex")] },
  sorcerer: {
    "Careful Spell": [counted("Max creatures", "{n}", { abilities: ["cha"], min: 1 })],
    "Empowered Spell": [counted("Max dice to reroll", "{n}", { abilities: ["cha"], min: 1 })],
  },
  "draconic-bloodline": {
    "Draconic Resilience": [counted("Extra hit points", "{n}", { level: 1 })],
    "Elemental Affinity": [extraDamage("cha")],
    "Draconic Presence": [saveDc("cha")],
  },
  "the-fiend": { "Dark One's Blessing": [counted("Temporary hit points", "{n}", { level: 1, abilities: ["cha"], min: 1 })] },
  wizard: { "Arcane Recovery": [SLOT_RECOVERY] },
  "school-of-evocation": { "Empowered Evocation": [extraDamage("int")] },
};

/** The save DC of the Ki features, for the resource Ki. */
export const KI_FACTS: ResourceFact2014[] = [saveDc("wis")];

/** The facts of the invocations, by key. */
export const INVOCATION_FACTS: Readonly<Record<string, ResourceFact2014[]>> = {
  "agonizing-blast": [extraDamage("cha")],
  lifedrinker: [extraDamage("cha", 1)],
};

interface FeatureOwner {
  key: string;
  features?: ClassFeatureSpec2014[];
  choices?: ClassChoiceSpec2014[];
}

/** The record with the facts of its features and of the options of its choices. Throws when no feature has the name of a fact. */
export function withFeatureFacts<T extends FeatureOwner>(record: T): T {
  const byName = FEATURE_FACTS[record.key];
  if (byName === undefined) return record;
  const used = new Set<string>();
  const patch = <F extends ClassFeatureSpec2014 | ClassOptionChoice2014>(feature: F): F => {
    const facts = byName[feature.name];
    if (facts === undefined) return feature;
    used.add(feature.name);
    return { ...feature, facts: [...facts] };
  };
  const features = record.features?.map(patch);
  const choices = record.choices?.map((choice) => (choice.options ? { ...choice, options: choice.options.map(patch) } : choice));
  const unknown = Object.keys(byName).filter((name) => !used.has(name));
  if (unknown.length > 0) throw new Error(`"${record.key}" has no feature with the name: ${unknown.join(", ")}`);
  return { ...record, ...(features ? { features } : {}), ...(choices ? { choices } : {}) };
}
