// The subclasses of a stored 2014 pack as engine records.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of subclass-option of
// options.cljc, and of make-levels and plugin-subclasses of spell_subs.cljs.

import type { ClassChoiceSpec2014, ClassLevelEffect2014, ClassOptionPool2014, SubclassRecord2014 } from "../../format/srd51-schema.ts";
import type { Ability2014 } from "../../rules2014/constants.ts";
import { SUBCLASS_SPELL_LEVELS } from "../../rules2014/spell-slots.ts";
import { intKeyValue, isStoredMap, type StoredValue } from "../stored.ts";
import { languageChoices, skillChoices } from "./choices.ts";
import { readProgression, readSpellcasting } from "./classes.ts";
import type { ConvertContext } from "./context.ts";
import { toolChoices } from "./equipment.ts";
import { asKey, asText, given, intFrom, keysAt, mapAt, type PackItem, readValue, report } from "./item.ts";
import { asClassChoice, expertiseChoices, readLevelParts, readLevelSelections } from "./levels.ts";
import { readFeaturesAndResources } from "./resources.ts";

/** The spell choices of a subclass that casts the spells of a wizard, with the keys of the old engine (Contract C3). */
interface ThirdCaster {
  place: readonly string[];
  className: string;
  /** The choice of spells from two schools. */
  schoolSpells: { key: string; name: string; refKey: string; schools: string[] };
  /** A cantrip that the subclass always has. */
  cantrip?: string;
}

const THIRD_CASTERS: Readonly<Record<string, ThirdCaster>> = {
  fighter: {
    place: ["class", "fighter", "levels", "level-3", "martial-archetype"],
    className: "Fighter",
    schoolSpells: {
      key: "fighter-abjuration-or-evocation-spells",
      name: "Fighter Abjuration or Evocation Spells",
      refKey: "abjuration-or-evocation-spells-known",
      schools: ["abjuration", "evocation"],
    },
  },
  rogue: {
    place: ["class", "rogue", "levels", "level-3", "roguish-archetype"],
    className: "Rogue",
    schoolSpells: {
      key: "rogue-enchantment-or-illusion-spells",
      name: "Rogue Enchantment or Illusion Spells",
      refKey: "enchantment-or-illusion-spells-known",
      schools: ["enchantment", "illusion"],
    },
    cantrip: "mage-hand",
  },
};

/** The new spells of each level: cantrips, spells of the two schools, and spells of any school, up to a spell level. */
const THIRD_CASTER_LEVELS: readonly { level: number; maxLevel: number; cantrips?: number; school?: number; any?: number }[] = [
  { level: 3, maxLevel: 1, cantrips: 2, school: 2, any: 1 },
  { level: 4, maxLevel: 1, school: 1 },
  { level: 7, maxLevel: 2, school: 1 },
  { level: 8, maxLevel: 2, any: 1 },
  { level: 10, maxLevel: 2, cantrips: 1, school: 1 },
  { level: 11, maxLevel: 2, school: 1 },
  { level: 13, maxLevel: 3, school: 1 },
  { level: 14, maxLevel: 3, any: 1 },
  { level: 16, maxLevel: 3, school: 1 },
  { level: 19, maxLevel: 4, school: 1 },
  { level: 20, maxLevel: 4, any: 1 },
];

function thirdCasterChoices({ key: subclassKey }: PackItem, { place, className, schoolSpells }: ThirdCaster): ClassChoiceSpec2014[] {
  const slug = className.toLowerCase();
  return THIRD_CASTER_LEVELS.flatMap(({ level, maxLevel, cantrips, school, any }) => {
    const choice = (count: number | undefined, key: string, name: string, refKey: string, pool: Partial<ClassOptionPool2014>): ClassChoiceSpec2014[] =>
      count === undefined
        ? []
        : [
            {
              selectionKey: key,
              name,
              level,
              min: count,
              max: count,
              multiselect: true,
              ref: [...place, subclassKey, refKey],
              tags: ["spells"],
              optionPool: { classKey: "wizard", ...pool, kind: "spells" } as ClassOptionPool2014,
            },
          ];
    return [
      ...choice(cantrips, `${slug}-cantrips-known`, `${className} Cantrips Known`, "cantrips-known", { cantripsOnly: true }),
      ...choice(school, schoolSpells.key, schoolSpells.name, schoolSpells.refKey, { maxLevel, schools: schoolSpells.schools }),
      ...choice(any, `${slug}-spells-any-school`, `${className} Spells: Any School`, "spells-known-any-school", { maxLevel }),
    ];
  });
}

/** The spells of `{spell level {index spell}}`, or of a list for each level, without those that no content has. */
function spellRows(item: PackItem, field: string, { spells }: ConvertContext): { spellLevel: number; keys: string[] }[] {
  return Object.entries(mapAt(item, [field])).flatMap(([stored, value]) => {
    const spellLevel = readValue(item, [field, stored], stored, "a spell level from 1 to 5", (key) => intFrom(1, 5)(intKeyValue(key as string)));
    const entries: [string | number, StoredValue][] = Array.isArray(value) ? value.map((key, i) => [i, key]) : isStoredMap(value) ? Object.entries(value) : [];
    const keys = entries.flatMap(([index, key]) => (key === null ? [] : (readValue(item, [field, stored, index], key, "the key of a spell", asKey) ?? [])));
    const known = keys.filter((key) => spells.has(key));
    return spellLevel === undefined || known.length === 0 ? [] : [{ spellLevel, keys: known }];
  });
}

/** The spells that a cleric or a paladin always has prepared, and those that a warlock can choose. */
function subclassSpells(item: PackItem, classKey: string, context: ConvertContext): ClassLevelEffect2014[] {
  if (classKey === "warlock") {
    const expandedSpells = spellRows(item, "~:warlock-spells", context).flatMap(({ keys }) => keys);
    return expandedSpells.length > 0 ? [{ level: 1, effects: { expandedSpells: [...new Set(expandedSpells)] } }] : [];
  }
  if (classKey !== "cleric" && classKey !== "paladin") return [];
  return spellRows(item, `~:${classKey}-spells`, context).map(({ spellLevel, keys }) => ({
    level: SUBCLASS_SPELL_LEVELS[classKey][spellLevel - 1],
    effects: { alwaysPreparedSpells: keys },
  }));
}

/** The spellcasting that a subclass gives to a class without spells of its own. */
function subclassSpellcasting(
  item: PackItem,
  classKey: string,
  casts: Ability2014 | undefined,
  context: ConvertContext,
): { spellcasting?: SubclassRecord2014["spellcasting"]; choices: ClassChoiceSpec2014[]; effects: ClassLevelEffect2014[] } {
  const none = { choices: [], effects: [] };
  if (!isStoredMap(item.data["~:spellcasting"])) return none;
  if (casts !== undefined) {
    report(item, ["~:spellcasting"], "has spellcasting, but its class casts spells already, and the engine leaves it out");
    return none;
  }
  const caster = Object.hasOwn(THIRD_CASTERS, classKey) ? THIRD_CASTERS[classKey] : undefined;
  // The old engine puts the picks of these choices below the class whose list they use, where a character without that
  // class cannot have them. Here they are below the class of the subclass.
  if (caster === undefined) return { ...none, ...given("spellcasting", readSpellcasting(item, context, item.name)) };
  return {
    spellcasting: { ability: "int", progression: readProgression(item) ?? "third", knownMode: "schedule", spellListKey: "wizard" },
    choices: thirdCasterChoices(item, caster),
    effects: caster.cantrip ? [{ level: 3, effects: { knownSpells: [caster.cantrip] } }] : [],
  };
}

/** A subclass, or undefined when it names no class. */
export function convertSubclass(item: PackItem, context: ConvertContext): SubclassRecord2014 | undefined {
  const classKey = asKey(item.data["~:class"]);
  if (classKey === undefined) {
    report(item, ["~:class"], "names no class, and the engine leaves it out");
    return undefined;
  }
  const parent = context.classes.get(classKey);
  const level = parent?.subclassLevel ?? 1;
  const spells = subclassSpellcasting(item, classKey, parent?.ability, context);
  const { levelEffects, levelMechanics } = readLevelParts(item, context, parent?.ability ?? spells.spellcasting?.ability);
  const proficiencies = {
    ...given("armorProficiencies", keysAt(item, ["~:profs", "~:armor"], "all", "an armor key", asKey)),
    ...given("weaponProficiencies", keysAt(item, ["~:profs", "~:weapon"], "all", "a weapon key", asKey)),
    ...given("toolProficiencies", keysAt(item, ["~:profs", "~:tool"], "all", "a tool key", asKey)),
  };
  const levelChoices = [...readLevelSelections(item, context), ...spells.choices].sort((a, b) => a.level - b.level);
  const profChoices = [...toolChoices(item, context.srd), ...skillChoices(item, "all")].map((choice) => asClassChoice(choice, level));
  const languages = languageChoices(item).map((choice) => asClassChoice(choice, level));
  return {
    key: item.key,
    name: item.name,
    classKey,
    ...given("description", asText(item.data["~:help"])),
    ...readFeaturesAndResources(item),
    ...given("levelEffects", [
      ...(Object.keys(proficiencies).length > 0 ? [{ level: 1, effects: proficiencies }] : []),
      ...subclassSpells(item, classKey, context),
      ...spells.effects,
      ...levelEffects,
    ]),
    ...given("levelMechanics", levelMechanics),
    ...given("choices", [...levelChoices, ...profChoices, ...expertiseChoices(item, level), ...languages]),
    ...given("spellcasting", spells.spellcasting),
  };
}
