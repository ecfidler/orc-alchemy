// PROTOTYPE (ORC-640), throwaway: the sheet of a character in a form, from the own sheet and the stat block (ORC-634).
import type { Character2014 } from "../../src/engine/character-2014.ts";
import { speedAt } from "../../src/engine/conditions.ts";
import type { AcPick } from "../../src/engine/play.ts";
import type { Ability, ArmorClassOption, Sheet, Speed } from "../../src/engine/sheet.ts";
import type { DoorId } from "../orc-639-wild-shape-popup/forms.ts";
import { type Entry, type Monster, modifier } from "../orc-639-wild-shape-popup/monsters.ts";

/** The form that the character is in. */
export interface FormState {
  key: string;
  source: DoorId;
  /** The hit points and the spent Hit Dice of the form. */
  hp: number;
  dice: number;
  worn: string[];
  /** The spent uses of an action or a trait with a limit, by its name. */
  spent: Record<string, number>;
  /** The spell that the character concentrates on for the form, or null. */
  mark: string | null;
  /** True Polymorph after "Keep the form without concentration". */
  kept?: boolean;
  /** The row of "Show AC for" that the player picked. */
  ac?: AcPick;
}

export const TITLES: Record<DoorId, string> = {
  "wild-shape": "Wild Shape",
  shapechange: "Shapechange",
  polymorph: "Polymorph",
  "true-polymorph": "True Polymorph",
  "animal-shapes": "Animal Shapes",
  cloak: "Polymorph",
};

/** Wild Shape and Shapechange keep the class features, the race traits and the feats. */
export const keepsFeatures = (source: DoorId) => source === "wild-shape" || source === "shapechange";

const FORM_ROW = "form";
const MENTAL: readonly Ability[] = ["int", "wis", "cha"];

/** An attack of the form as a row: "Bite", "+4", "2d4+2 Piercing", and the rest of its text. */
export interface FormAttack {
  entry: Entry;
  bonus: string;
  damage: string;
  rest: string;
}

const HEAD = /^(?:Melee or Ranged|Melee|Ranged) (?:Weapon|Spell) Attack: ([+−-]\d+) to hit, (.*?)\. Hit: ([\s\S]*)$/;
const DAMAGE = /^\d+(?: \(([^)]+)\))? (\w+) damage/;
const MORE = /^ plus \d+(?: \(([^)]+)\))? (\w+) damage/;
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const dice = (text: string | undefined) => (text ?? "").replace(/ /g, "");

/** The attack rows of a form, and its other actions, which show under the table with their text. */
export function formActions(m: Monster): { attacks: FormAttack[]; others: Entry[] } {
  const attacks: FormAttack[] = [];
  const others: Entry[] = [];
  for (const entry of m.actions ?? []) {
    const head = HEAD.exec(entry.description);
    if (!head) {
      others.push(entry);
      continue;
    }
    const [, bonus = "", reach = "", hit = ""] = head;
    const first = DAMAGE.exec(hit);
    let damage = "";
    let rest = hit;
    if (first) {
      damage = `${dice(first[1])} ${cap(first[2]!)}`;
      rest = hit.slice(first[0].length);
      const more = MORE.exec(rest);
      if (more) {
        damage += ` plus ${dice(more[1])} ${cap(more[2]!)}`;
        rest = rest.slice(more[0].length);
      }
      rest = cap(rest.replace(/^[.,]?\s*(?:and )?/, ""));
    }
    attacks.push({ entry, bonus, damage: damage || "—", rest: `${cap(reach)}.${rest ? ` ${rest}` : ""}` });
  }
  return { attacks, others };
}

/** The number of circles of a limit: 3 for "3/Day", 1 for "Recharge 5–6". */
export function limitOf({ notes }: Entry): number {
  if (!notes) return 0;
  const day = /^(\d+)\/Day/i.exec(notes);
  return day ? Number(day[1]) : /recharge/i.test(notes) ? 1 : 0;
}

const speedsOf = (m: Monster, character: Character2014 | undefined): Speed[] =>
  (m.speed ?? "").split(", ").flatMap((part) => {
    const match = /^(?:(\w+) )?(\d+) ft\./.exec(part.trim());
    if (!match) return [];
    const feet = Number(match[2]);
    return [{ feet: character ? speedAt(character, feet) : feet, label: match[1] ?? null }];
  });

/** "blindsight 60 ft., darkvision 120 ft., passive Perception 23" as rows, without the passive Perception. */
export function sensesOf(m: Monster): [name: string, value: string][] {
  return (m.senses ?? "").split(", ").flatMap((part): [string, string][] => {
    const match = /^([a-z]+) (.+)$/.exec(part.trim());
    return match && match[1] !== "passive" ? [[cap(match[1]!), match[2]!]] : [];
  });
}

const listed = (text: string | undefined) =>
  !text ? [] : text.split(/; /).flatMap((part) => (/ from | that /.test(part) ? [cap(part)] : part.split(/, (?:and )?/).map(cap)));
const both = (own: string[], form: string[]) => [...own, ...form.filter((x) => !own.some((y) => y.toLowerCase() === x.toLowerCase()))];
const profOf = (cr: number | undefined) => 2 + Math.max(0, Math.floor(((cr ?? 0) - 1) / 4));
const skillKey = (key: string) => key.split("/").pop() ?? key;

/** The maximum of the hit points of the form: exhaustion level 4 halves it. */
export const formMax = (m: Monster, exhaustion: number) => Math.floor((m.hitPoints?.mean ?? 1) / (exhaustion >= 4 ? 2 : 1));

export function sheetInForm(own: Sheet, m: Monster, form: FormState): Sheet {
  const keeps = keepsFeatures(form.source);
  const ownMind = keeps || form.source === "animal-shapes";
  const wis = own.abilities.find((a) => a.ability === "wis")!;
  const mods = {} as Record<Ability, number>;
  const abilities = own.abilities.map((a) => {
    const score = ownMind && MENTAL.includes(a.ability) ? a.score : (m.abilities?.[a.ability] ?? 10);
    const mod = modifier(score);
    mods[a.ability] = mod;
    const printed = m.savingThrows?.[a.ability] ?? modifier(m.abilities?.[a.ability] ?? 10);
    const save = keeps ? Math.max(a.save - a.modifier + mod, printed) : ownMind && MENTAL.includes(a.ability) ? Math.max(mod, printed) : printed;
    return { ability: a.ability, score, modifier: mod, save, saveProficient: keeps ? a.saveProficient : m.savingThrows?.[a.ability] !== undefined };
  });
  const ownMod = (ability: Ability) => own.abilities.find((a) => a.ability === ability)!.modifier;
  const skills = own.skills.map((s) => {
    const stat = m.skills?.[skillKey(s.key)];
    const printed = stat ?? modifier(m.abilities?.[s.ability] ?? 10);
    const mod = mods[s.ability];
    const bonus = keeps ? Math.max(s.bonus - ownMod(s.ability) + mod, printed) : ownMind && MENTAL.includes(s.ability) ? Math.max(mod, printed) : printed;
    return { ...s, bonus, proficient: keeps ? s.proficient : stat !== undefined, expertise: keeps && s.expertise };
  });
  const perception = (list: Sheet["skills"]) => list.find((s) => skillKey(s.key) === "perception")?.bonus ?? wis.modifier;
  const passivePerception = keeps ? 10 + perception(skills) + (own.passivePerception - 10 - perception(own.skills)) : 10 + perception(skills);

  // The rows of "Show AC for": the stat block, then the rows of the character with only the worn items.
  const natural: ArmorClassOption = {
    armor: { key: FORM_ROW, name: `${m.name}${m.armorNotes ? ` (${m.armorNotes})` : ""}` },
    shield: null,
    ac: m.armorClass ?? 10 + mods.dex,
    worn: false,
    shown: false,
  };
  const dexDiff = mods.dex - ownMod("dex");
  const wornRow = ({ armor, shield }: ArmorClassOption) => (!armor || form.worn.includes(armor.name)) && (!shield || form.worn.includes(shield.name));
  const rows = keeps ? [natural, ...own.armorClassOptions.filter(wornRow).map((o) => ({ ...o, ac: o.ac + dexDiff }))] : [natural];
  const picked = form.ac && rows.find((r) => (r.armor?.key ?? null) === form.ac?.armor && (r.shield?.key ?? null) === form.ac?.shield);
  const shown = picked ?? rows.reduce((best, row) => (row.ac > best.ac ? row : best));
  const armorClassOptions = rows.map((r) => ({ ...r, shown: r === shown, worn: false }));

  const senses = sensesOf(m);
  const dark = senses.find(([name]) => name === "Darkvision");
  const max = formMax(m, own.exhaustion);
  const total = m.hitPoints?.dieCount ?? 0;
  return {
    ...own,
    abilities,
    skills,
    passivePerception,
    proficiencyBonus: keeps ? own.proficiencyBonus : profOf(m.challenge),
    armorClass: shown.ac,
    armorClassOptions,
    initiative: keeps ? own.initiative + dexDiff : mods.dex,
    speeds: speedsOf(m, own.character),
    darkvision: dark ? Number.parseInt(dark[1], 10) : 0,
    maxHitPoints: max,
    baseMaxHitPoints: m.hitPoints?.mean ?? 1,
    currentHitPoints: Math.min(form.hp, max),
    hitDice: total > 0 ? [{ die: m.hitPoints?.die ?? 8, total, left: Math.max(0, total - form.dice) }] : [],
    weaponAttacks: own.weaponAttacks.filter((w) => keeps && form.worn.includes(w.name)),
    specialAttacks: keeps ? own.specialAttacks : [],
    numberOfAttacks: keeps ? own.numberOfAttacks : 1,
    resistances: both(keeps ? own.resistances : [], listed(m.damageResistances)),
    immunities: both(keeps ? own.immunities : [], listed(m.damageImmunities)),
    conditionImmunities: both(keeps ? own.conditionImmunities : [], listed(m.conditionImmunities)),
    vulnerabilities: both(keeps ? own.vulnerabilities : [], listed(m.damageVulnerabilities)),
  };
}
