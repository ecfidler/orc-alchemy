// What a stored class or subclass gives at its levels: the level modifiers,
// the level selections, and the choices of its proficiencies.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of level-modifier and
// make-level-selections of spell_subs.cljs.

import { SKILL_KEYS } from "../../format/schema.ts";
import type {
  ClassChoiceSpec2014,
  ClassLevelEffect2014,
  ClassOptionPool2014,
  ClassRecord2014,
  LevelMechanics2014,
  OriginChoiceSpec2014,
  OriginMechanics2014,
  SkillChoice2014,
} from "../../format/srd51-schema.ts";
import type { Ability2014, Skill2014 } from "../../rules2014/constants.ts";
import { findRecord2014 } from "../../rules2014/content.ts";
import type { StoredPath } from "../display.ts";
import { WEAPON_GROUPS } from "../references.ts";
import { isStoredMap, type StoredMap, type StoredValue } from "../stored.ts";
import type { ConvertContext } from "./context.ts";
import { asAbility, asInt, asKey, asSkill, countAt, intFrom, keysAt, mapAt, mapsAt, type PackItem, readValue, report } from "./item.ts";
import { propMechanics, saveAdvantageText } from "./props.ts";

/** The level at a path of an entry, or 1 when it has none. A level that is not from 1 to 20 gives an issue. */
function levelOf(item: PackItem, entry: StoredMap, path: StoredPath): number | undefined {
  const level = entry["~:level"] ?? null;
  return level === null ? 1 : readValue(item, [...path, "~:level"], level, "a level", intFrom(1, 20));
}

interface ModifierType {
  what: string;
  read(value: StoredValue, context: ConvertContext): OriginMechanics2014 | undefined;
}

const keyed = (what: string, make: (key: string) => OriginMechanics2014): ModifierType => ({
  what,
  read: (value) => {
    const key = asKey(value);
    return key === undefined ? undefined : make(key);
  },
});

const speed = (kind: "fly" | "swim"): ModifierType => ({
  what: "a speed",
  read: (value) => {
    const feet = intFrom(0)(value);
    return feet === undefined ? undefined : { speeds: { [kind]: feet } };
  },
});

/** The types of a level modifier with fixed mechanics. The number of attacks and the spells are effects of a class. */
const MODIFIERS: Readonly<Record<string, ModifierType>> = {
  // The reference check reports a weapon that no content has.
  "weapon-prof": {
    what: "a weapon key",
    read: (value, { srd }) => {
      const key = asKey(value);
      if (key === undefined) return undefined;
      return WEAPON_GROUPS.has(key) || findRecord2014(srd, "weapons", key) ? { weaponProficiencies: [key] } : {};
    },
  },
  "armor-prof": keyed("an armor key", (key) => ({ armorProficiencies: [key] })),
  "tool-prof": keyed("a tool key", (key) => ({ toolProficiencies: [key] })),
  "skill-prof": {
    what: "a skill",
    read: (value) => {
      const skill = asSkill(value);
      return skill && { skillProficiencies: [skill] };
    },
  },
  "damage-resistance": keyed("a damage type", (key) => ({ resistances: [key] })),
  "damage-immunity": keyed("a damage type", (key) => ({ immunities: [key] })),
  "saving-throw-advantage": {
    what: "a key, or a list of keys",
    read: (value) => {
      const keys = (Array.isArray(value) ? value : [value]).flatMap((key) => asKey(key) ?? []);
      return keys.length > 0 ? { saveAdvantages: keys.map((key) => ({ against: saveAdvantageText(key) })) } : undefined;
    },
  },
  "flying-speed": speed("fly"),
  "swimming-speed": speed("swim"),
  "flying-speed-equals-walking-speed": { what: "a value", read: () => ({ speedsEqualWalking: ["fly"] }) },
};

/** The effects and the mechanics of a class or subclass by level. */
export type LevelParts = Required<Pick<ClassRecord2014, "levelEffects" | "levelMechanics">>;

/**
 * A spell of a level modifier. With the ability of the class, it is a spell
 * that the class knows. A class without spells, and a spell with another
 * ability, give it as an innate spell.
 */
function levelSpell(item: PackItem, value: StoredMap, path: StoredPath, context: ConvertContext, casts: Ability2014 | undefined) {
  const spell = readValue(item, [...path, "~:key"], value["~:key"] ?? null, "the key of a spell", asKey);
  // The reference check reports a spell that no content has.
  if (spell === undefined) return undefined;
  const known = context.spells.get(spell);
  const stored = asInt(value["~:level"]) ?? 0;
  const level = known?.level ?? (stored >= 0 && stored <= 9 ? stored : 0);
  const ability = asAbility(value["~:ability"]);
  if (casts !== undefined && (ability === undefined || ability === casts)) return { effects: { knownSpells: [known ? spell : { spell, level }] } };
  if (ability === undefined) report(item, path, `has no ability for the spell "${spell}", and the engine uses Charisma`);
  return { mechanics: { innateSpells: [{ spell, ability: ability ?? "cha", ...(level === 0 ? { atWill: true } : {}) }] } };
}

function levelModifier(
  item: PackItem,
  modifier: StoredMap,
  path: StoredPath,
  context: ConvertContext,
  casts: Ability2014 | undefined,
): { effects?: ClassLevelEffect2014["effects"]; mechanics?: OriginMechanics2014 } | undefined {
  const type = asKey(modifier["~:type"]) ?? "";
  const value = modifier["~:value"] ?? null;
  const place = [...path, "~:value"];
  if (type === "spell") {
    const spell = readValue(item, place, value, "a spell", (stored) => (isStoredMap(stored) ? stored : undefined));
    return spell && levelSpell(item, spell, place, context, casts);
  }
  if (type === "num-attacks") {
    const attacksPerAction = readValue(item, place, value, "a number of attacks", intFrom(1));
    return attacksPerAction === undefined ? undefined : { effects: { attacksPerAction } };
  }
  if (!Object.hasOwn(MODIFIERS, type)) {
    report(item, [...path, "~:type"], "has a level modifier of a type that the engine does not know, and the engine leaves it out");
    return undefined;
  }
  const { what, read } = MODIFIERS[type];
  const mechanics = readValue(item, place, value, what, (stored) => read(stored, context));
  return mechanics && Object.keys(mechanics).length > 0 ? { mechanics } : undefined;
}

/** The level modifiers of an item, and its props from level 1. `casts` is the spellcasting ability of the class. */
export function readLevelParts(item: PackItem, context: ConvertContext, casts: Ability2014 | undefined): LevelParts {
  const props = propMechanics(item);
  const levelMechanics: LevelMechanics2014[] = Object.keys(props).length > 0 ? [{ level: 1, mechanics: props }] : [];
  const levelEffects: ClassLevelEffect2014[] = [];
  for (const { value: modifier, path } of mapsAt(item, ["~:level-modifiers"])) {
    const level = levelOf(item, modifier, path);
    const parts = level === undefined ? undefined : levelModifier(item, modifier, path, context, casts);
    if (level === undefined || parts === undefined) continue;
    if (parts.effects) levelEffects.push({ level, effects: parts.effects });
    if (parts.mechanics) levelMechanics.push({ level, mechanics: parts.mechanics });
  }
  return { levelEffects, levelMechanics };
}

/** The choices that an item gives at its levels, from the selections of the packs. */
export function readLevelSelections(item: PackItem, { selections }: ConvertContext): ClassChoiceSpec2014[] {
  return mapsAt(item, ["~:level-selections"]).flatMap(({ value: entry, path }) => {
    const type = readValue(item, [...path, "~:type"], entry["~:type"] ?? null, "the key of a selection", asKey);
    const level = levelOf(item, entry, path);
    const stored = entry["~:num"] ?? null;
    const count = stored === null ? 1 : readValue(item, [...path, "~:num"], stored, "a number to choose", intFrom(1));
    // The reference check reports a selection that no content has.
    const selection = type === undefined ? undefined : selections.get(type);
    if (level === undefined || count === undefined || selection === undefined || selection.options.length === 0) return [];
    const { key, name, options } = selection;
    // A choice asks for no more options than it has (ORC-310).
    const max = Math.min(count, options.length);
    return { selectionKey: key, name, level, min: max, max, ...(max > 1 ? { multiselect: true } : {}), pickGroup: key, tags: ["class"], options };
  });
}

/** The skills of a choice at a field of `~:profs`. The old engine offers each key, also one that is off. */
export function readSkillChoice(item: PackItem, field: string): SkillChoice2014 | undefined {
  const path = ["~:profs", field];
  const options = mapAt(item, [...path, "~:options"]);
  const from: Skill2014[] = options["~:any"] ? [...SKILL_KEYS] : keysAt(item, [...path, "~:options"], "all", "a skill", asSkill);
  const choose = Math.min(from.length === 0 ? 0 : countAt(item, path), from.length);
  return choose > 0 ? { choose, from } : undefined;
}

/** The choice of skills with expertise, whose pick gives the proficiency too. */
export function expertiseChoices(item: PackItem, level: number): ClassChoiceSpec2014[] {
  const skills = readSkillChoice(item, "~:skill-expertise-options");
  if (skills === undefined) return [];
  return [
    {
      selectionKey: "skill-expertise-double-proficiency-",
      name: "Skill Expertise (Double Proficiency)",
      level,
      min: skills.choose,
      max: skills.choose,
      multiselect: true,
      tags: ["profs"],
      optionPool: { kind: "expertise", from: skills.from, withProficiency: true },
    },
  ];
}

/** A choice of skills, tools or languages as the choice of a class or subclass. */
export function asClassChoice(choice: OriginChoiceSpec2014, level: number): ClassChoiceSpec2014 {
  const { selectionKey, name, min, max, multiselect, ref, tags, options, optionPool } = choice;
  return {
    selectionKey,
    name,
    level,
    min,
    max: max ?? Math.max(1, min),
    ...(multiselect || min > 1 ? { multiselect: true } : {}),
    ...(ref ? { ref } : {}),
    ...(tags ? { tags } : {}),
    ...(optionPool ? { optionPool: optionPool as ClassOptionPool2014 } : {}),
    ...(options
      ? {
          options: options.map(({ key, name: label, toolProficiencies, choices }) => ({
            key,
            name: label,
            ...(toolProficiencies ? { effects: { toolProficiencies } } : {}),
            ...(choices ? { choices: choices.map((nested) => asClassChoice(nested, level)) } : {}),
          })),
        }
      : {}),
  };
}
