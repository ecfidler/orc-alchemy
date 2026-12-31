// The texts of a stat block (docs/design/wild-shape.md "The stat block"). The numbers are those of the creature, as
// printed. A value that a pack does not have (`absent` in the record) gives no text. StatBlock.tsx draws them.
import { srdCatalogs } from "./catalogs.ts";
import { engine2014, type MonsterRecord2014 } from "./engine-2014.ts";
import type { Ability } from "./sheet.ts";
import { ABILITIES, bonusStr, capitalized, keyToName } from "./sheet-text.ts";

/** A line of the stat block: its label and its value. */
export type StatBlockFact = [label: string, value: string];

export type StatBlockEntry = NonNullable<MonsterRecord2014["traits"]>[number];

type Absent = NonNullable<MonsterRecord2014["absent"]>[number];
/** False for a value that the pack of the creature does not give. */
export const isGiven = ({ absent }: MonsterRecord2014, value: Absent) => !absent?.includes(value);

const factsOf = (facts: [label: string, value: string | undefined][]) => facts.filter((fact): fact is StatBlockFact => Boolean(fact[1]));

/** The words of a creature type as the SRD writes them: "beast", "swarm of Tiny beasts". */
export const creatureTypeWords = (type: string) => type.replaceAll("-", " ").replace(/(?<=^swarm of )\w/, (letter) => letter.toUpperCase());

/** The size, the type and the alignment: "Medium humanoid (elf), neutral evil". It is "" when the creature has none of them. */
export function kindLine(monster: MonsterRecord2014): string {
  const { size, type, subtypes, alignment } = monster;
  const kind = [
    isGiven(monster, "size") && size,
    isGiven(monster, "type") && creatureTypeWords(type),
    subtypes && `(${subtypes.join(", ").replace("any-race", "any race")})`,
  ];
  return capitalized([kind.filter(Boolean).join(" "), alignment].filter(Boolean).join(", "));
}

/** "2d8 + 2", with a true minus sign as in bonusStr. */
function diceText({ dieCount, die, modifier = 0 }: MonsterRecord2014["hitPoints"]): string {
  const [sign, ...digits] = bonusStr(modifier);
  return `${dieCount}d${die}${modifier === 0 ? "" : ` ${sign} ${digits.join("")}`}`;
}

/** The Armor Class, the hit points with their dice, and the speed. */
export function defenseFacts(monster: MonsterRecord2014): StatBlockFact[] {
  const { armorClass, armorNotes, hitPoints, speed } = monster;
  return factsOf([
    ["Armor Class", isGiven(monster, "armorClass") ? `${armorClass}${armorNotes ? ` (${armorNotes})` : ""}` : undefined],
    ["Hit points", isGiven(monster, "hitPoints") ? `${hitPoints.mean}${isGiven(monster, "hitDice") ? ` (${diceText(hitPoints)})` : ""}` : undefined],
    ["Speed", speed],
  ]);
}

/** The ability scores that the creature has, with their modifiers: "12 (+1)". */
export const abilityTexts = (monster: MonsterRecord2014): [ability: Ability, text: string][] =>
  ABILITIES.filter((ability) => isGiven(monster, ability)).map((ability) => {
    const score = monster.abilities[ability];
    return [ability, `${score} (${bonusStr(engine2014().abilityModifier(score))})`];
  });

/** The passive Perception of a creature whose record has no senses, or undefined with no Perception bonus and no Wisdom. */
function passivePerception(monster: MonsterRecord2014): string | undefined {
  const bonus = monster.skills?.perception ?? (isGiven(monster, "wis") ? engine2014().abilityModifier(monster.abilities.wis) : undefined);
  return bonus === undefined ? undefined : `passive Perception ${10 + bonus}`;
}

const ratingOf = (challenge: number) => srdCatalogs().challengeRatings.find(({ value }) => value === challenge);

/** A challenge rating as the SRD writes it: "1/4". */
export const challengeLabel = (challenge: number) => ratingOf(challenge)?.label ?? String(challenge);

/** "1/4 (50 XP)". The XP is that of the SRD table, and a rating that is not in the table has none. */
function challengeText(challenge: number): string {
  const rating = ratingOf(challenge);
  return rating ? `${rating.label} (${rating.xp.toLocaleString("en-US")} XP)` : String(challenge);
}

const skillName = (key: string) => srdCatalogs().skills.find((skill) => skill.key === key)?.name ?? keyToName(key);

/** The lines after the ability scores, in the order of the SRD: the saving throws to the challenge. */
export function otherFacts(monster: MonsterRecord2014): StatBlockFact[] {
  const { savingThrows = {}, skills = {} } = monster;
  const saves = ABILITIES.flatMap((ability) => {
    const bonus = savingThrows[ability];
    return bonus === undefined ? [] : [`${capitalized(ability)} ${bonusStr(bonus)}`];
  });
  return factsOf([
    ["Saving throws", saves.join(", ")],
    [
      "Skills",
      Object.entries(skills)
        .map(([key, bonus]) => `${skillName(key)} ${bonusStr(bonus)}`)
        .join(", "),
    ],
    ["Damage vulnerabilities", monster.damageVulnerabilities],
    ["Damage resistances", monster.damageResistances],
    ["Damage immunities", monster.damageImmunities],
    ["Condition immunities", monster.conditionImmunities],
    ["Senses", monster.senses ?? passivePerception(monster)],
    ["Languages", monster.languages],
    ["Challenge", isGiven(monster, "challenge") ? challengeText(monster.challenge) : undefined],
  ]);
}

/** The name of a trait or an action with its notes, as the text after it starts: "Fire Breath (Recharge 5–6)." */
export const entryName = ({ name, notes }: StatBlockEntry) => `${name.replace(/\.$/, "")}${notes ? ` (${notes})` : ""}.`;
