// The numbers that change between two sheets (ORC-597, docs/design/level-up.md "Numbers").
import { UNLIMITED, type Unlimited } from "../resources/amount.ts";
import { type ResourceEntry, resourceEntries, restTag } from "../resources/sheet-resources.ts";
import { dieName, type HitDie } from "./hit-dice.ts";
import type { Sheet, SheetFeature, Speed, Spellcaster, WeaponAttack } from "./sheet.ts";
import { allFeatures, specialAttackParts, usesDisplay } from "./sheet-features.ts";
import { ABILITY_NAMES, beamsNote, bonusStr, capitalized, weaponNotes } from "./sheet-text.ts";
import { type CantripAttack, cantripAttacks } from "./spell-attacks.ts";
import type { SpellLookup } from "./spell-records.ts";

/** A value that changes, with the texts of the sheet. */
export interface ValueChange {
  /** What has the value, such as "Stealth" or "Longsword"; null when the label of the line says it. */
  name: string | null;
  /** null for a new value with nothing before it. */
  old: string | null;
  new: string;
  /** null for a new value, and for a value that has no size, such as a limit in words. */
  direction: "up" | "down" | null;
}

/** One kind of number, with one or more changes. */
export interface NumberLine {
  label: string;
  /** What the line counts when it has more than one change: "18 scores increased", "3 attacks increased". null for a kind that has only one value. */
  counted: "scores" | "attacks" | null;
  changes: ValueChange[];
}

/** A value of the sheet: its text, and its size for the direction of a change. */
interface Value {
  text: string;
  size: number | null;
}
const count = (n: number): Value => ({ text: String(n), size: n });
const bonus = (n: number): Value => ({ text: bonusStr(n), size: n });
const amount = (n: number | Unlimited): Value => (n === UNLIMITED ? { text: capitalized(n), size: Number.POSITIVE_INFINITY } : count(n));

/** The change of a value as a list, empty when the text is the same. */
export function changeOf(name: string | null, old: Value | null | undefined, now: Value): ValueChange[] {
  if (!old) return [{ name, old: null, new: now.text, direction: null }];
  if (old.text === now.text) return [];
  const step = old.size === null || now.size === null ? 0 : Math.sign(now.size - old.size);
  return [{ name, old: old.text, new: now.text, direction: step > 0 ? "up" : step < 0 ? "down" : null }];
}

export const countChange = (name: string | null, old: number | null | undefined, now: number) =>
  changeOf(name, old === null || old === undefined ? null : count(old), count(now));

/** Each item of the second list with its item of the first list: the one with the same key and the same place among that key. */
export function pairs<T>(before: readonly T[], after: readonly T[], keyOf: (item: T) => string): [old: T | undefined, now: T][] {
  const left = new Map<string, T[]>();
  for (const item of before) left.set(keyOf(item), [...(left.get(keyOf(item)) ?? []), item]);
  return after.map((now) => [left.get(keyOf(now))?.shift(), now]);
}

/** A 2024 paladin has two casters with the name "Paladin": one prepares, and one has the spells that are always prepared. */
export const casterPairs = (before: Sheet, after: Sheet) =>
  pairs(before.spellcasting?.casters ?? [], after.spellcasting?.casters ?? [], (c) => `${c.name}/${c.ability}/${c.prepares}`);

/** The names of the casters when they need one: null for a caster whose name is the only one. */
export const casterName = (casters: readonly Spellcaster[]) => {
  const several = new Set(casters.map((c) => c.name)).size > 1;
  return (caster: Spellcaster) => (several ? caster.name : null);
};

/** The numbers that change, in the order of the spec. The lookup gives the damage of the attack cantrips; a 2024 sheet has none. */
export function numberChanges(before: Sheet, after: Sheet, lookup: SpellLookup | null): NumberLine[] {
  const lines: NumberLine[] = [
    single("Hit point maximum", countChange(null, before.maxHitPoints, after.maxHitPoints)),
    single("Current hit points", currentHitPointChange(before, after)),
    single("Hit dice", changeOf(null, hitDice(before.hitDice), hitDice(after.hitDice))),
    single("Proficiency bonus", changeOf(null, bonus(before.proficiencyBonus), bonus(after.proficiencyBonus))),
    single("Attacks with the Attack action", countChange(null, before.numberOfAttacks, after.numberOfAttacks)),
    ...abilityLines(before, after),
    single("Passive Perception", countChange(null, before.passivePerception, after.passivePerception)),
    single("Initiative", changeOf(null, bonus(before.initiative), bonus(after.initiative))),
    single("Armor Class", countChange(null, before.armorClass, after.armorClass)),
    ...speedLines(before.speeds, after.speeds),
    ...attackLines(before, after, lookup),
    ...casterLines(before, after),
    ...countLines(before, after),
  ];
  return lines.filter((line) => line.changes.length > 0);
}

const single = (label: string, changes: ValueChange[]): NumberLine => ({ label, counted: null, changes });

/** Hit points that are full before and after say the same as the maximum, so they have no line. */
function currentHitPointChange(before: Sheet, after: Sheet): ValueChange[] {
  const current = (sheet: Sheet) => sheet.currentHitPoints ?? sheet.maxHitPoints;
  const full = (sheet: Sheet) => current(sheet) >= sheet.maxHitPoints;
  return full(before) && full(after) ? [] : countChange(null, current(before), current(after));
}

/** "5d10 and 1d6". */
const hitDice = (dice: readonly HitDie[]): Value => ({
  text: dice.map(({ die, total }) => `${total}${dieName(die)}`).join(" and "),
  size: dice.reduce((sum, { total }) => sum + total, 0),
});

/**
 * Ability scores, saving throws, skills and tools. A bonus that rises because of a new proficiency or Expertise is not
 * here: its name is in Proficiencies.
 */
function abilityLines(before: Sheet, after: Sheet): NumberLine[] {
  const score = (a: Sheet["abilities"][number]): Value => ({ text: `${a.score} (${bonusStr(a.modifier)})`, size: a.score });
  const abilities = pairs(before.abilities, after.abilities, (a) => a.ability);
  return [
    {
      label: "Ability scores",
      counted: "scores",
      changes: abilities.flatMap(([old, now]) => changeOf(ABILITY_NAMES[now.ability], old && score(old), score(now))),
    },
    {
      label: "Saving throws",
      counted: "scores",
      changes: abilities.flatMap(([old, now]) =>
        now.saveProficient && !old?.saveProficient ? [] : changeOf(ABILITY_NAMES[now.ability], old && bonus(old.save), bonus(now.save)),
      ),
    },
    {
      label: "Skills",
      counted: "scores",
      changes: pairs(before.skills, after.skills, (s) => s.key).flatMap(([old, now]) =>
        (now.proficient && !old?.proficient) || (now.expertise && !old?.expertise) ? [] : changeOf(now.name, old && bonus(old.bonus), bonus(now.bonus)),
      ),
    },
    {
      label: "Tools",
      counted: "scores",
      changes: pairs(before.tools, after.tools, (t) => t.key).flatMap(([old, now]) =>
        old && (old.expertise || !now.expertise) ? changeOf(now.name, bonus(old.bonus), bonus(now.bonus)) : [],
      ),
    },
  ];
}

/** The speeds that are not on foot, by their labels on the sheet. */
const OTHER_SPEED = /^(burrow|climb|fly|swim)$/i;

/**
 * One line for each speed. A level can split the speed on foot in two, "unarmored" and "armored", or give a speed for
 * each armor of the character, "Hide armor". Each is then compared with the speed that it had before the level: the
 * armored one, or else the speed on foot.
 */
function speedLines(before: readonly Speed[], after: readonly Speed[]): NumberLine[] {
  const feet = (speed: Speed): Value => ({ text: `${speed.feet} ft.`, size: speed.feet });
  return after.map((speed, i) => {
    const onFoot = speed.label === null || !OTHER_SPEED.test(speed.label);
    const labeled = (label: string | null) => before.slice(1).find((s) => s.label === label);
    const old = i === 0 ? before[0] : (labeled(speed.label) ?? (onFoot ? (labeled("armored") ?? before[0]) : undefined));
    return single(speed.label === null ? "Speed" : `Speed (${speed.label})`, changeOf(null, old && feet(old), feet(speed)));
  });
}

/** The average of the dice and the modifiers in a damage text. It gives only the direction of a change. */
const damageSize = (text: string) =>
  [...text.matchAll(/(\d+)d(\d+)|([+−-])(\d+)/g)].reduce(
    (sum, [, dice, die, sign, n]) => sum + (dice ? (Number(dice) * (Number(die) + 1)) / 2 : sign === "+" ? Number(n) : -Number(n)),
    0,
  );
const damage = (text: string, times = 1): Value => ({ text, size: damageSize(text) * times });

/** The damage of a weapon as its row of Attacks shows it: "1d8+3 Slashing (1d10+3 two-handed)". */
const weaponDamage = (weapon: WeaponAttack): Value => damage([weapon.damage ?? bonusStr(weapon.damageModifier), ...weaponNotes(weapon)].join(" "));

/** The damage of an attack cantrip as its row of Attacks shows it: more dice, or "1d10 Force (2 beams)". */
const cantripDamage = ({ damage: dice, beams }: CantripAttack): Value =>
  damage([dice ?? "—", ...(beamsNote(beams) === null ? [] : [beamsNote(beams)])].join(" "), beams ?? 1);

/** The attack bonus or the save DC of a special attack, and its damage. */
function specialAttack(attack: SheetFeature): { attack: Value | null; damage: Value | null } {
  const { toHit, save, damage: dice } = specialAttackParts(attack.text);
  const dc = save && { text: `${save.ability.toUpperCase()} DC ${save.dc}`, size: save.dc };
  return { attack: toHit === null ? dc : bonus(toHit), damage: dice === null ? null : damage(dice) };
}

/**
 * Attack bonuses and damage: the weapons, the special attacks and the attack cantrips, in the order of Attacks. The
 * attack bonus and the DC of a cantrip are those of its caster, and a new cantrip or special attack is in another group.
 */
function attackLines(before: Sheet, after: Sheet, lookup: SpellLookup | null): NumberLine[] {
  const weapons = pairs(before.weaponAttacks, after.weaponAttacks, (w) => w.key);
  const special = pairs(before.specialAttacks, after.specialAttacks, (a) => a.id).flatMap(([old, now]) =>
    old ? [{ name: now.name, old: specialAttack(old), now: specialAttack(now) }] : [],
  );
  const cantrips = pairs(
    cantripAttacks(before.spellcasting, before.totalLevel, lookup),
    cantripAttacks(after.spellcasting, after.totalLevel, lookup),
    (c) => c.key,
  );
  return [
    {
      label: "Attack bonuses",
      counted: "attacks",
      changes: [
        ...weapons.flatMap(([old, now]) => changeOf(now.name, old && bonus(old.attackBonus), bonus(now.attackBonus))),
        ...special.flatMap(({ name, old, now }) => (now.attack ? changeOf(name, old.attack, now.attack) : [])),
      ],
    },
    {
      label: "Damage",
      counted: "attacks",
      changes: [
        ...weapons.flatMap(([old, now]) => changeOf(now.name, old && weaponDamage(old), weaponDamage(now))),
        ...special.flatMap(({ name, old, now }) => (now.damage ? changeOf(name, old.damage, now.damage) : [])),
        ...cantrips.flatMap(([old, now]) => (old ? changeOf(now.name, cantripDamage(old), cantripDamage(now)) : [])),
      ],
    },
  ];
}

/** The spell save DC and the spell attack bonus. Two casters with the same name and the same change are one change. */
function casterLines(before: Sheet, after: Sheet): NumberLine[] {
  const casters = casterPairs(before, after);
  const nameOf = casterName(after.spellcasting?.casters ?? []);
  const line = (label: string, value: (caster: Spellcaster) => Value): NumberLine => {
    const changes = casters.flatMap(([old, now]) => changeOf(nameOf(now), old && value(old), value(now)));
    return { label, counted: "scores", changes: [...new Map(changes.map((c) => [`${c.name}/${c.old}/${c.new}`, c])).values()] };
  };
  return [line("Spell save DC", (c) => count(c.saveDc)), line("Spell attack bonus", (c) => bonus(c.attackBonus))];
}

/** The label of a resource count: its unit when the unit has the name of the resource, "Ki points" for Ki, or else the name. */
const resourceLabel = ({ resource: { name, unit } }: ResourceEntry) => (unit.many.toLowerCase().startsWith(name.toLowerCase()) ? capitalized(unit.many) : name);

/** The label of another value of a resource: "Wild Shape max CR". "Rage damage" starts with the name of its resource already. */
const valueLabel = (resource: string, value: string) =>
  `${value} `.toLowerCase().startsWith(`${resource} `.toLowerCase())
    ? value
    : `${resource} ${value.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase())}`;

/** The label of the uses of a feature: "Uses of Indomitable", or the name alone for a pool, "Lay on Hands", whose units are not uses. */
const usesLabel = ({ name, uses }: SheetFeature) => (usesDisplay(uses).kind === "pool" ? name : `Uses of ${name}`);

/**
 * The count of each resource, the count of each other feature, and the other values of the resources: the die, the
 * facts and the rest rules. A new feature is in New features with its text, so the count of the resource that replaces it is not here. A
 * resource of a pack replaces no feature, so a new one is here, also when a new feature has its name.
 */
function countLines(before: Sheet, after: Sheet): NumberLine[] {
  const had = new Map(allFeatures(before.features).map((f) => [f.id, f]));
  const oldEntries = new Map(resourceEntries(before).map((entry) => [entry.count.id, entry]));
  const counts: NumberLine[] = [];
  const values: NumberLine[] = [];
  for (const entry of resourceEntries(after)) {
    const { resource } = entry;
    const old = oldEntries.get(entry.count.id);
    if (!old && resource.replaces !== undefined && !had.has(resource.replaces)) continue;
    // A paladin of level 1 or 2 can have Channel Divinity as a plain feature, before its resource.
    const oldAmount = old ? old.count.amount : had.get(resource.replaces ?? "")?.uses?.amount;
    counts.push(single(resourceLabel(entry), changeOf(null, oldAmount === undefined ? null : amount(oldAmount), amount(entry.count.amount))));
    const die = (size: number | undefined): Value | null => (size === undefined ? null : { text: dieName(size), size });
    const newDie = die(resource.die);
    if (newDie) values.push(single(valueLabel(resource.name, "die"), changeOf(null, die(old?.resource.die), newDie)));
    for (const { label, value } of resource.facts) {
      const oldFact = old?.resource.facts.find((fact) => fact.label === label);
      values.push(single(valueLabel(resource.name, label), changeOf(null, oldFact && fact(oldFact.value), fact(value))));
    }
    // Only a change of the rest rules has a line, in the words of the tag on the sheet.
    const rests = restTag(resource.rest);
    if (old && rests) values.push(single(valueLabel(resource.name, "recharge"), changeOf(null, restValue(restTag(old.resource.rest)), restValue(rests)!)));
  }
  const replaced = new Set(after.resources?.replaced);
  const uses = allFeatures(after.features).flatMap((f) => {
    const old = had.get(f.id);
    if (!old || !f.uses || replaced.has(f.id)) return [];
    return [single(usesLabel(f), changeOf(null, old.uses && amount(old.uses.amount), amount(f.uses.amount)))];
  });
  return [...counts, ...uses, ...values];
}

/** The value of a fact: text, whose size is known only when it is a number, such as "+3". */
const fact = (text: string): Value => ({ text, size: /^[+-]?\d+$/.test(text) ? Number(text) : null });

/** "Short rest, Long rest". */
const restValue = (tag: string[] | undefined): Value | null => (tag ? { text: tag.join(", "), size: null } : null);
