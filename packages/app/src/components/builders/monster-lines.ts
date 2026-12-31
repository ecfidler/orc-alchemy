// The lines of the monster form that say what the sheet gets from the text of
// the speed and of an action (docs/design/homebrew-forms.md, "Monster";
// ORC-638). The readers are those of the sheet, so a line never says more
// than the sheet shows.

import { engine2014 } from "../../engine/engine-2014.ts";
import { bonusStr } from "../../engine/sheet-text.ts";
import type { SheetLine } from "./SheetLine.tsx";

const SPEED_EXAMPLE = "Write the speed like this: 40 ft., climb 30 ft., swim 30 ft.";
/** The longest result: each speed, with hover. */
const LONGEST_SPEED = "On the sheet: 120 ft., burrow 120 ft., climb 120 ft., fly 120 ft. (hover), swim 120 ft.";
const ATTACK_EXAMPLE =
  "The sheet shows this attack as text only. For a row in the Attacks box, write it like this: Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage.";

type Damage = NonNullable<ReturnType<ReturnType<typeof engine2014>["readCreatureAttack"]>>["damage"];

/** "bonus to AC", "bonus that drops", and not "bonus to attack", "bonus to its attack rolls" or "bonus, 2d6". */
const BONUS_TO_OTHER = String.raw`bonus (?=[a-z])(?!(?:(?:to|on) )?(?:(?:its|the|their|all) )?(?:(?:melee|ranged) )?(?:(?:weapon|spell) )?(?:attacks?|hit)\b)`;

/**
 * A text that looks like an attack roll. A bonus such as "+5" counts, but not
 * the number after the dice, as in "2d4 +2", the end of a range, as in "5-6", or a
 * bonus to another thing, such as "a +2 bonus to AC" or "+10 ft.".
 */
const ATTACK_ROLL = new RegExp(
  [
    String.raw`\b(?:weapon|spell) attack\b`,
    String.raw`\bto hit\b`,
    String.raw`\bhit:`,
    String.raw`(?<![a-z\d]|d\d+\)?\s*)[+−–-]\d+\b(?! (?:penalty|ft|feet)\b| ${BONUS_TO_OTHER})`,
  ].join("|"),
  "i",
);

/** "7 (2d4 + 2) piercing", or "1 piercing" for a flat number. */
const damageText = ({ average, dice, type }: Damage) =>
  `${average}${dice ? ` (${dice.replace(/[+-]/, (sign) => (sign === "+" ? " + " : " − "))})` : ""} ${type}`;

function speedText(text: string): string | undefined {
  if (text.trim() === "") return undefined;
  const speed = engine2014().readCreatureSpeed(text);
  if (!speed) return SPEED_EXAMPLE;
  const others = Object.entries(speed.speeds).map(([kind, feet]) => `${kind} ${feet} ft.${kind === "fly" && speed.hover ? " (hover)" : ""}`);
  return `On the sheet: ${[`${speed.walk} ft.`, ...others].join(", ")}`;
}

function attackText(text: string): string | undefined {
  const attack = engine2014().readCreatureAttack(text);
  if (!attack) return ATTACK_ROLL.test(text) ? ATTACK_EXAMPLE : undefined;
  const damage = [attack.damage, ...(attack.extraDamage ? [attack.extraDamage] : [])].map(damageText).join(" plus ");
  return `On the sheet: ${bonusStr(attack.attackBonus)} to hit, ${attack.reach.toLowerCase()}, ${damage}.`;
}

/** The line under the speed. */
export const speedLine = (text: string): SheetLine => ({ text: speedText(text), reserve: LONGEST_SPEED });

/** The line under the description of an action. A text that is no attack roll, such as Multiattack, has none. */
export const attackLine = (text: string): SheetLine => ({ text: attackText(text), reserve: ATTACK_EXAMPLE });
