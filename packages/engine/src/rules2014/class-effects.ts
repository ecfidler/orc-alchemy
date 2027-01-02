// Declarative 2014 class and subclass effect compiler (`ClassEffectSpec2014`
// -> `Built2014` modifiers) (ORC-240).

import type { Modifier, ModifierOptions } from "../core/modifiers.ts";
import type { ClassEffectSpec2014 } from "../format/srd51-schema.ts";
import { ABILITY_CAP_2014, ADD_ORDER_2014, type Built2014, m2014 } from "./built.ts";
import { type Content2014, grantFor2014 } from "./content.ts";
import { addUnique2014, grantSkillModifiers2014, grantToolModifiers2014 } from "./pool-helpers.ts";
import { alwaysPreparedSpellsModifier2014, knownSpellsModifier2014 } from "./spellcasting.ts";

export interface EffectContext2014 {
  gate?: ModifierOptions<Built2014>;
  recordKey?: string;
  recordType?: string;
  grantMode?: "fixed" | "picked";
  /** The id of the feature that has the effects. */
  featureId?: string;
}

function applyCombatEffects(
  classKey: string,
  sourceName: string,
  effects: ClassEffectSpec2014,
  base: ModifierOptions<Built2014>,
  featureId: string | undefined,
): Modifier<Built2014>[] {
  const mods: Modifier<Built2014>[] = [];
  if (effects.armorClassFormula) mods.push(m2014.push("armorClassFormulas", effects.armorClassFormula, base));
  if (effects.acBonus) mods.push(m2014.push("acBonuses", { ...effects.acBonus, source: sourceName }, base));
  if (effects.attacksPerAction !== undefined) {
    const attacks = effects.attacksPerAction;
    mods.push(m2014.update("attacksPerAction", (cur) => Math.max(cur, attacks), base));
  }
  if (effects.criticalHitMinimum !== undefined) {
    const minimum = effects.criticalHitMinimum;
    mods.push(m2014.update("criticalHitMinimum", (cur) => Math.min(cur, minimum), base));
  }
  if (effects.twoWeaponFighting) mods.push(m2014.set("twoWeaponFighting", true, base));
  if (effects.archeryBonus !== undefined) mods.push(m2014.add("archeryBonus", effects.archeryBonus, { ...base, order: ADD_ORDER_2014 }));
  if (effects.duelingBonus !== undefined) mods.push(m2014.add("duelingBonus", effects.duelingBonus, { ...base, order: ADD_ORDER_2014 }));
  if (effects.hpPerLevel) mods.push(m2014.push("hpPerLevelBonuses", { ...effects.hpPerLevel, source: sourceName }, base));
  if (effects.speedBonus) {
    mods.push(
      m2014.push(
        "conditionalSpeedBonuses",
        { amount: effects.speedBonus.amount, condition: effects.speedBonus.condition ?? "always", source: sourceName },
        base,
      ),
    );
  }
  if (effects.martialArtsDie !== undefined) {
    const die = effects.martialArtsDie;
    mods.push(m2014.update("martialArtsDie", (cur) => (cur === null ? die : Math.max(cur, die)), base));
  }
  if (effects.sneakAttackDice !== undefined) {
    const dice = effects.sneakAttackDice;
    mods.push(m2014.update("sneakAttackDice", (cur) => Math.max(cur, dice), base));
  }
  if (effects.jackOfAllTrades) mods.push(m2014.set("jackOfAllTrades", true, base));
  if (effects.remarkableAthlete) mods.push(m2014.set("remarkableAthlete", true, base));
  if (effects.saveBonusAbility) {
    mods.push(
      m2014.push("allSaveBonusAbilities", { ability: effects.saveBonusAbility.ability, min: effects.saveBonusAbility.min ?? 1, source: sourceName }, base),
    );
  }
  if (effects.cantripDamageBonus) mods.push(m2014.push("cantripDamageBonuses", { ...effects.cantripDamageBonus, source: sourceName }, base));
  // A recovery spends the use of its feature. The schema refuses one in the effects of a level, which have no feature.
  if (effects.shortRestRecovery && featureId) {
    mods.push(m2014.push("shortRestRecoveries", { kind: effects.shortRestRecovery.kind, featureId, classKey, source: sourceName }, base));
  }
  return mods;
}

function applyGrantEffects(
  content: Content2014,
  classKey: string,
  sourceName: string,
  effects: ClassEffectSpec2014,
  choicePath: readonly string[],
  base: ModifierOptions<Built2014>,
  extra?: EffectContext2014,
): Modifier<Built2014>[] {
  const mods: Modifier<Built2014>[] = [];
  const recKey = extra?.recordKey ?? classKey;
  const recType = extra?.recordType ?? "classes";
  const grantMode = extra?.grantMode ?? "fixed";
  const grantFor = (grantKey?: string) => ({
    ...grantFor2014(content, recKey, recType, sourceName, {
      parentKey: recType === "subclasses" ? classKey : undefined,
      ...(grantKey ? { grantKey } : {}),
      grantMode,
    }),
    choicePath,
  });

  for (const inc of effects.abilityIncreases ?? []) {
    const grant = grantFor();
    mods.push(
      m2014.push(
        "abilityIncreases",
        { ability: inc.ability, amount: inc.amount, max: inc.max ?? ABILITY_CAP_2014, source: sourceName, grant },
        { ...base, grant },
      ),
    );
  }
  for (const armor of effects.armorProficiencies ?? []) mods.push(addUnique2014("armorProficiencies", armor, { ...base, grant: grantFor(`armor:${armor}`) }));
  for (const weapon of effects.weaponProficiencies ?? [])
    mods.push(addUnique2014("weaponProficiencies", weapon, { ...base, grant: grantFor(`weapon:${weapon}`) }));
  for (const tool of effects.toolProficiencies ?? []) mods.push(...grantToolModifiers2014(tool, { ...base, grant: grantFor(`tool:${tool}`) }));
  for (const skill of effects.skillProficiencies ?? []) mods.push(...grantSkillModifiers2014(skill, { ...base, grant: grantFor(`skill:${skill}`) }));
  for (const lang of effects.languages ?? []) mods.push(addUnique2014("languages", lang, { ...base, grant: grantFor(`language:${lang}`) }));
  return mods;
}

/** The effects that add to a set of the character and that no grant records. */
function applySetEffects(effects: ClassEffectSpec2014, base: ModifierOptions<Built2014>): Modifier<Built2014>[] {
  return [
    ...(effects.savingThrowProficiencies ?? []).map((save) => addUnique2014("savingThrowProficiencies", save, base)),
    ...(effects.toolExpertise ?? []).map((tool) => addUnique2014("toolExpertise", tool, base)),
    ...(effects.resistances ?? []).map((resistance) => addUnique2014("resistances", resistance, base)),
    ...(effects.immunities ?? []).map((immunity) => addUnique2014("immunities", immunity, base)),
    ...(effects.conditionImmunities ?? []).map((condition) => addUnique2014("conditionImmunities", condition, base)),
    ...(effects.limitedConditionImmunities ?? []).map((immunity) => m2014.push("limitedConditionImmunities", immunity, base)),
  ];
}

function applySpellEffects(
  content: Content2014,
  classKey: string,
  sourceName: string,
  { alwaysPreparedSpells, knownSpells }: ClassEffectSpec2014,
  base: ModifierOptions<Built2014>,
): Modifier<Built2014>[] {
  return [
    ...(alwaysPreparedSpells?.length ? [alwaysPreparedSpellsModifier2014(content, classKey, alwaysPreparedSpells, sourceName, base)] : []),
    ...(knownSpells?.length ? [knownSpellsModifier2014(content, classKey, knownSpells, sourceName, base)] : []),
  ];
}

/** Translates every declarative field of `ClassEffectSpec2014` into `Built2014` modifiers. */
export function applyClassEffects2014(
  content: Content2014,
  classKey: string,
  sourceName: string,
  effects: ClassEffectSpec2014,
  choicePath: readonly string[],
  extra?: EffectContext2014,
): Modifier<Built2014>[] {
  const base: ModifierOptions<Built2014> = { ...extra?.gate, name: sourceName };
  return [
    ...applyCombatEffects(classKey, sourceName, effects, base, extra?.featureId),
    ...applyGrantEffects(content, classKey, sourceName, effects, choicePath, base, extra),
    ...applySetEffects(effects, base),
    ...applySpellEffects(content, classKey, sourceName, effects, base),
  ];
}
