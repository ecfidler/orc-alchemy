// The Armor Class, the speeds and the attacks of the 2014 sheet, from the character of the new engine (character-2014.ts).
import type { Character2014 } from "./character-2014.ts";
import type { Built2014 } from "./engine-2014.ts";
import type { ArmorClassOption, CantripAttack, Named, Sheet, Speed, WeaponAttack } from "./sheet.ts";
import { bonusStr, byName, capitalized } from "./sheet-text.ts";

/** By the name of the armor, each with the shield first. The rows with no armor come last. */
const byPair = (a: ArmorClassOption, b: ArmorClassOption) =>
  Number(a.armor === null) - Number(b.armor === null) ||
  (a.armor?.name ?? "").localeCompare(b.armor?.name ?? "") ||
  Number(a.shield === null) - Number(b.shield === null);

/** The name of an armor or a shield that the character has. */
const armorName = ({ carriedArmors }: Built2014, key: string | null): Named | null =>
  key === null ? null : { key, name: carriedArmors.findLast((armor) => armor.key === key)?.name ?? key };

/**
 * The AC and the rows of the table "AC by armor". The row of the worn pair shows. It is worn when the user chose the pair;
 * else the pair is the best one, and no row has the tag (inventory.md "How the app reads a saved character").
 */
export function armorRows({ entity, built }: Character2014): Pick<Sheet, "armorClass" | "armorClassOptions"> {
  const { wornArmor, wieldedShield, acPick } = entity.values ?? {};
  // An AC pick of an older record that is not in the table is not the worn pair.
  const isPicked = (acPick?.armor ?? null) === (built.wornArmor ?? null) && (acPick?.shield ?? null) === (built.shield ?? null);
  const isChosen = wornArmor !== undefined || wieldedShield !== undefined || (acPick !== undefined && isPicked);
  const pairs = Map.groupBy(built.armorClassOptions, ({ armor, shield }) => `${armor ?? ""}/${shield ?? ""}`);
  const rows = [...pairs.values()].map((options): ArmorClassOption => {
    const [{ armor, shield }] = options as [(typeof options)[number]];
    const shown = armor === built.wornArmor && shield === built.shield;
    return { armor: armorName(built, armor), shield: armorName(built, shield), ac: Math.max(...options.map(({ ac }) => ac)), worn: shown && isChosen, shown };
  });
  return { armorClass: built.armorClass, armorClassOptions: rows.sort(byPair) };
}

/** The special speeds that the sheet shows after the walking speed, in their order. */
const SPECIAL_SPEEDS = ["swim", "fly", "climb", "burrow"] as const;

/**
 * The speeds: the walking speed, then the special ones. A bonus that ends in some armor, such as Fast Movement, gives the
 * speed "unarmored" and the one in each armor of the character, or one row "armored" for a bonus that ends in all armor.
 */
export function speedsOf({ built }: Character2014): Speed[] {
  const { speed, speeds, conditionalSpeedBonuses, wornArmorStats, shieldStats, carriedArmors } = built;
  const bonus = (condition: Built2014["conditionalSpeedBonuses"][number]["condition"]) =>
    conditionalSpeedBonuses.filter((b) => b.condition === condition).reduce((sum, b) => sum + b.amount, 0);
  const [light, unarmored] = [bonus("no-heavy-armor"), bonus("unarmored-no-shield")];
  const armored = speed - (wornArmorStats?.category === "heavy" ? 0 : light) - (wornArmorStats || shieldStats ? 0 : unarmored);
  const walking: Speed[] = light + unarmored === 0 ? [{ feet: speed, label: null }] : [{ feet: armored + light + unarmored, label: "unarmored" }];
  if (light > 0) {
    const armors = byName(carriedArmors.filter(({ category }) => category !== "shield"));
    walking.push(...armors.map(({ name, category }) => ({ feet: armored + (category === "heavy" ? 0 : light), label: `${name} armor` })));
  } else if (unarmored > 0) walking.push({ feet: armored, label: "armored" });
  return [...walking, ...SPECIAL_SPEEDS.flatMap((kind) => (speeds[kind] ? [{ feet: speeds[kind], label: kind }] : []))];
}

/** Damage dice with a modifier: "1d8+3", and "1d8" for the modifier 0. */
const diceText = (dice: string, modifier: number) => `${dice}${modifier === 0 ? "" : bonusStr(modifier)}`;

/** The rows of the weapons in use, by name. */
export const weaponRows = ({ weaponAttacks }: Built2014): WeaponAttack[] =>
  byName(
    weaponAttacks.map(({ key, name, attackBonus, damageDice, versatileDice, damageModifier, offHandDamageModifier, damageType, proficient }) => ({
      key,
      name,
      attackBonus,
      damageModifier,
      offHandDamageModifier: offHandDamageModifier ?? null,
      proficient,
      ...(damageDice && { damage: { dice: diceText(damageDice, damageModifier), type: capitalized(damageType) } }),
      ...(versatileDice && { versatileDamage: diceText(versatileDice, damageModifier) }),
      ...(damageDice && offHandDamageModifier !== undefined && { offHandDamage: diceText(damageDice, offHandDamageModifier) }),
    })),
  );

/** The rows of the attack cantrips, by name: one for each cantrip, with the numbers of the first source that gives it. */
export function cantripRows({ cantripAttacks }: Built2014): CantripAttack[] {
  const rows = new Map(cantripAttacks.toReversed().map((attack) => [attack.key, attack]));
  return byName(
    [...rows.values()].map(({ key, name, attackBonus, save, saveDc, damageDice, damageModifier, damageType, beams }) => ({
      key,
      name,
      attackBonus: attackBonus ?? null,
      save: save === undefined || saveDc === undefined ? null : { ability: save, dc: saveDc },
      damage: damageDice ? { dice: diceText(damageDice, damageModifier), type: capitalized(damageType) } : null,
      beams: beams ?? null,
    })),
  );
}
