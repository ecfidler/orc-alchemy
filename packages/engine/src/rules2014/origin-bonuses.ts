// The bonuses of a 2014 origin or feat that change a derived value of the
// sheet: initiative, passive scores, speeds, medium armor, two-weapon
// fighting, and "proficiency or expertise" (ORC-241,
// docs/design/2014-engine.md § `.orcbrew` pipeline).

import type { Modifier } from "../core/modifiers.ts";
import type { OriginMechanics2014 } from "../format/srd51-schema.ts";
import { ADD_ORDER_2014, type ArmorStats2014, type Built2014, m2014 } from "./built.ts";
import { LATE_ORDER_2014 } from "./inventory-rows.ts";
import { addUnique2014 } from "./pool-helpers.ts";

/** Each bonus field with the number of the sheet that it adds to. */
const NUMBER_BONUSES = [
  ["speedBonus", "speed"],
  ["initiativeBonus", "initiative"],
  ["passivePerceptionBonus", "passivePerception"],
  ["passiveInvestigationBonus", "passiveInvestigation"],
] as const;

/** Changes each medium armor that the character carries, thus also its options in the AC menu. */
function mediumArmorModifier(name: string, change: (armor: ArmorStats2014) => ArmorStats2014): Modifier<Built2014> {
  return m2014.update("carriedArmors", (armors) => armors.map((armor) => (armor.category === "medium" ? change(armor) : armor)), {
    order: LATE_ORDER_2014,
    name,
  });
}

/** Proficiency in the skill or with the tool, and expertise when another grant gives the proficiency too. */
function proficiencyOrExpertise(name: string, kind: "skill" | "tool", key: string): Modifier<Built2014>[] {
  const id = `${kind}:${key}`;
  const [proficiencies, grants, expertise] =
    kind === "skill" ? (["skillProficiencies", "skillGrants", "expertise"] as const) : (["toolProficiencies", "toolGrants", "toolExpertise"] as const);
  return [
    m2014.push("proficiencyUpgrades", id, { name }),
    addUnique2014(proficiencies, key as never, { name }),
    m2014.update(expertise, (keys) => ((keys as readonly string[]).includes(key) ? keys : ([...keys, key] as typeof keys)), {
      deps: [grants, "proficiencyUpgrades"],
      when: (q) => (q(grants) as readonly string[]).includes(key) || q("proficiencyUpgrades").filter((upgrade) => upgrade === id).length > 1,
      name,
    }),
  ];
}

/** Compiles the bonus fields of `mech` into `Built2014` modifiers. */
export function bonusMechanics2014(name: string, mech: OriginMechanics2014): Modifier<Built2014>[] {
  const mods: Modifier<Built2014>[] = [];
  for (const [field, target] of NUMBER_BONUSES) {
    const bonus = mech[field];
    if (bonus) mods.push(m2014.add(target, bonus, { order: ADD_ORDER_2014, name }));
  }
  for (const kind of mech.speedsEqualWalking ?? []) {
    mods.push(m2014.update("speeds", (speeds, q) => ({ ...speeds, [kind]: Math.max(speeds[kind] ?? 0, q("speed")) }), { deps: ["speed"], name }));
  }
  const { mediumArmorMaxDex: maxDex } = mech;
  if (maxDex !== undefined) {
    mods.push(mediumArmorModifier(name, (armor) => (armor.dexLimit === null ? armor : { ...armor, dexLimit: Math.max(armor.dexLimit, maxDex) })));
  }
  if (mech.mediumArmorStealth) mods.push(mediumArmorModifier(name, ({ stealthDisadvantage: _, ...armor }) => armor));
  if (mech.dualWieldOneHanded) mods.push(m2014.set("dualWieldOneHanded", true, { name }));
  for (const skill of mech.skillProficiencyOrExpertise ?? []) mods.push(...proficiencyOrExpertise(name, "skill", skill));
  for (const tool of mech.toolProficiencyOrExpertise ?? []) mods.push(...proficiencyOrExpertise(name, "tool", tool));
  return mods;
}
