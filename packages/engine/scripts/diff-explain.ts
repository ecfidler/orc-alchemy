// The accepted differences between @pubdoor/dmv and the 2014 engine that go by a rule and not by an issue (ORC-243).
// Each rule checks the numbers, so a difference that it does not explain stays without a tag.

import type { Built2014 } from "../src/rules2014/built.ts";
import type { ProjectedSheet } from "./diff-compare.ts";

export const ACCEPTED_DIFFERENCE_DESCRIPTIONS = {
  "srd-feature-names": "Features have the names of SRD 5.1, and the features that DMV does not list are there too",
  "srd-resources": "Uses and rests of SRD 5.1: unlimited Rage and Wild Shape at 20th level, Font of Inspiration, Ki, Divine Intervention, no row for 0 uses",
  "best-worn-pair": "With no stored armor pick, the character wears the armor and shield with the highest Armor Class",
  "every-ac-formula": "Each way to compute the Armor Class has a row; the sheet shows the best one for each armor and shield",
  "speed-bonus": "The walking speed has the bonus of Fast Movement and Unarmored Movement; with no race it is 30 feet",
  "race-weapons": "The weapon training of the race stays in the list when the class has all martial weapons",
  "equipped-weapons": "Attacks list only the equipped weapons, and the unarmed strike of the Monk",
  "aura-minimum": "Aura of Protection adds at least 1",
  "average-hit-points": "A level with no hit points pick, or with a roll of 0, counts the average; no class gives 0",
  "score-cap": "An Ability Score Improvement stops at 20",
  "understood-languages": "Tongue of the Sun and Moon lets the Monk understand all languages, and adds none to the list",
  "caster-without-spells": "A class that casts has its save DC before a spell is picked",
  "unit-weights":
    "20 arrows weigh 1 lb. and not 20 lb., an Explorer's Pack always counts its contents, a Rogue gets 1 shortbow and not 5, and a magic item of the user has the weight of its base item (ORC-528)",
} as const;

export type AcceptedDifferenceCode = keyof typeof ACCEPTED_DIFFERENCE_DESCRIPTIONS;

const RENAMED_FEATURES: Record<string, string> = {
  "Shelter the Faithful": "Shelter of the Faithful",
  "Great Weapon Fighting Style": "Great Weapon Fighting",
};

/** The name of SRD 5.1 for a DMV feature. DMV puts the kind of an option in its name. */
const srdName = (name: string): string =>
  RENAMED_FEATURES[name] ?? name.replace(/^(Eldritch Invocation|Pact Boon): /, "").replace(/ (Fighting Style|Feat)$/, "");
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const contains = (all: readonly string[], part: readonly string[]): boolean => part.every((entry) => all.includes(entry));

function explainsResources(dmv: ProjectedSheet, engine: ProjectedSheet): boolean {
  const level = (key: string) => engine.classLevels[key] ?? 0;
  const expected = new Map<string, unknown>();
  for (const { name, max, recharge } of dmv.classResources) {
    if (typeof max === "number" && max <= 0) continue;
    const row = { name: srdName(name), max, recharge: recharge === "day" ? "dawn" : recharge };
    if ((name === "Rage" && level("barbarian") === 20) || (name === "Wild Shape" && level("druid") === 20)) row.max = "unlimited";
    if (name === "Bardic Inspiration" && level("bard") >= 5) row.recharge = "short-rest";
    expected.set(row.name, row);
  }
  if (level("cleric") >= 10) expected.set("Divine Intervention", { name: "Divine Intervention", max: 1, recharge: "7 days" });
  if (level("monk") >= 2) expected.set("Ki", { name: "Ki", max: level("monk"), recharge: "short-rest" });
  return engine.classResources.length === expected.size && engine.classResources.every((row) => same(row, expected.get(row.name)));
}

/** The best Armor Class for each pair of an armor and a shield. */
function bestPairs(rows: ProjectedSheet["armorClassOptions"]): string[] {
  const best = new Map<string, number>();
  for (const { armor, shield, ac } of rows) best.set(`${armor}/${shield}`, Math.max(ac, best.get(`${armor}/${shield}`) ?? 0));
  return [...best].map(([pair, ac]) => `${pair}=${ac}`).sort();
}

function speedBonus({ classLevels }: ProjectedSheet): number {
  const monk = classLevels.monk ?? 0;
  const unarmored = monk < 2 ? 0 : 10 + 5 * Math.floor((monk - 2) / 4);
  return ((classLevels.barbarian ?? 0) >= 5 ? 10 : 0) + unarmored;
}

function explainsAttacks(dmv: ProjectedSheet, engine: ProjectedSheet, built: Built2014): boolean {
  const equipped = new Set(built.inventory.filter((row) => row.equipped).map((row) => row.key));
  const carried = built.inventory.map((row) => row.key);
  const expected = dmv.weaponAttacks.filter((row) => equipped.has(row.key) || !carried.includes(row.key));
  return same(
    expected,
    engine.weaponAttacks.filter((row) => row.key !== "unarmed-strike" || !engine.classLevels.monk),
  );
}

function explainsAura(dmv: ProjectedSheet, engine: ProjectedSheet): boolean {
  const charisma = engine.abilityModifiers.cha;
  if ((engine.classLevels.paladin ?? 0) < 6 || charisma >= 1) return false;
  return Object.entries(engine.saveBonuses).every(([ability, bonus]) => bonus === dmv.saveBonuses[ability] - charisma + 1);
}

function explainsHitPoints(dmv: ProjectedSheet, engine: ProjectedSheet): boolean {
  if (engine.totalLevel === 0) return engine.maxHitPoints === 0;
  const averages = Object.keys(engine.hitDice).map((die) => Number(die.slice(1)) / 2 + 1);
  return averages.includes(engine.maxHitPoints - dmv.maxHitPoints);
}

/**
 * The lb. that ammunition, the contents of the Explorer's Pack and the shortbow of the Rogue change.
 * DMV leaves out the contents of a pack that a class always gets, and gives a Rogue 5 shortbows.
 * A magic item of the user has the weight of its base item, and DMV gives it none.
 */
function unitWeightDelta(built: Built2014, { quantityOf, weightOf }: DmvItems): number {
  // A row that a second pack fills too names only the first pack, so each row of a pack counts next to an Explorer's Pack.
  const hasPack = built.inventory.some((row) => row.key === "explorers-pack");
  const rows = built.inventory.filter(
    ({ key, weight = 0, source, layer }) => (hasPack && source !== undefined) || (weight > 0 && weight < 0.1) || key === "shortbow" || layer !== "built-in",
  );
  const now = rows.reduce((sum, { weight = 0, quantity }) => sum + weight * quantity, 0);
  const before = [...new Set(rows.map((row) => row.key))].reduce((sum, key) => sum + weightOf(key) * quantityOf(key), 0);
  return now - before;
}

/** The items of the DMV sheet. */
export interface DmvItems {
  quantityOf: (key: string) => number;
  weightOf: (key: string) => number;
}

export interface ExplainInput {
  field: string;
  dmv: ProjectedSheet;
  engine: ProjectedSheet;
  built: Built2014;
  /** The lb. that the missing weights and the custom items add. */
  otherWeightDelta: number;
  dmvItems: DmvItems;
}

/** The accepted rule that explains the whole difference of a field, if one does. */
export function explainDifference({ field, dmv, engine, built, otherWeightDelta, dmvItems }: ExplainInput): AcceptedDifferenceCode | undefined {
  const rules: Record<string, readonly [AcceptedDifferenceCode, () => boolean]> = {
    features: [
      "srd-feature-names",
      () =>
        contains(
          engine.features,
          dmv.features.map((name) => (name === "Sorcery Points" ? "Font of Magic" : srdName(name))),
        ),
    ],
    classResources: ["srd-resources", () => explainsResources(dmv, engine)],
    armorClass: [
      "best-worn-pair",
      () => dmv.armorClass === dmv.unarmoredArmorClass && engine.armorClass === Math.max(...dmv.armorClassOptions.map((option) => option.ac)),
    ],
    armorClassOptions: ["every-ac-formula", () => same(bestPairs(dmv.armorClassOptions), bestPairs(engine.armorClassOptions))],
    walk: ["speed-bonus", () => engine.walk === (dmv.walk || 30) + speedBonus(engine)],
    weaponProficiencies: ["race-weapons", () => dmv.weaponProficiencies.includes("martial") && contains(engine.weaponProficiencies, dmv.weaponProficiencies)],
    weaponAttacks: ["equipped-weapons", () => explainsAttacks(dmv, engine, built)],
    specialAttacks: [
      "equipped-weapons",
      () =>
        built.martialArtsDie !== undefined &&
        same(
          dmv.specialAttacks.filter((attack) => attack.name !== "Martial Arts"),
          engine.specialAttacks,
        ),
    ],
    saveBonuses: ["aura-minimum", () => explainsAura(dmv, engine)],
    maxHitPoints: ["average-hit-points", () => explainsHitPoints(dmv, engine)],
    abilities: ["score-cap", () => Object.entries(engine.abilities).every(([key, score]) => score === Math.min(20, dmv.abilities[key]))],
    languages: ["understood-languages", () => (engine.classLevels.monk ?? 0) >= 13 && contains(dmv.languages, engine.languages)],
    spellModifiers: ["caster-without-spells", () => Object.entries(dmv.spellModifiers).every(([key, value]) => same(value, engine.spellModifiers[key]))],
    totalWeight: ["unit-weights", () => Math.abs(engine.totalWeight - dmv.totalWeight - otherWeightDelta - unitWeightDelta(built, dmvItems)) < 1e-6],
  };
  const rule = rules[field];
  return rule?.[1]() ? rule[0] : undefined;
}
