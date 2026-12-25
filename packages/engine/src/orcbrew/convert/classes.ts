// The classes of a stored 2014 pack as engine records.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of class-option, level-option and
// spellcasting-template of options.cljc, and of plugin-classes of
// spell_subs.cljs.

import { nameToKey } from "../../core/template.ts";
import type { ClassRecord2014, ClassSpellcastingRecord2014, MulticlassProficiencies2014 } from "../../format/srd51-schema.ts";
import { type SpellProgression2014, spellcastingStartLevel2014 } from "../../rules2014/spell-slots.ts";
import { collectionItems, intKeyValue, isNothing, isStoredKeyword, isStoredMap, type StoredValue, valueAt } from "../stored.ts";
import type { ConvertContext } from "./context.ts";
import { startingChoices, startingItems, toolChoices } from "./equipment.ts";
import { asAbility, asKey, asText, given, intFrom, keysAt, mapAt, type PackItem, readAt, readValue, report } from "./item.ts";
import { asClassChoice, expertiseChoices, readLevelParts, readLevelSelections, readSkillChoice } from "./levels.ts";
import { readFeaturesAndResources } from "./resources.ts";

const SPELLCASTING = "~:spellcasting";

/** The old app adds the pack to the name of a class, and the keys of its spell selections come from that name (Contract C3). */
const displayName = ({ name, packName }: PackItem) => (packName === "Default Option Source" ? name : `${name} (${packName})`);

const PROGRESSIONS: readonly SpellProgression2014[] = ["full", "half", "third"];
const asProgression = (value: StoredValue): SpellProgression2014 | undefined => PROGRESSIONS[(intFrom(1, 3)(value) ?? 0) - 1];

/** The slots of a class, or a subclass, or undefined for one that casts no spells. */
export const readProgression = (item: PackItem): SpellProgression2014 | undefined =>
  readAt(item, [SPELLCASTING, "~:level-factor"], "a kind of spell slots from 1 to 3", asProgression);

/** The spellcasting ability of an item, or Intelligence, the first choice of the forms. */
export function readSpellAbility(item: PackItem): "int" | NonNullable<ReturnType<typeof asAbility>> {
  const ability = readAt(item, [SPELLCASTING, "~:ability"], "an ability", asAbility);
  if (ability === undefined) report(item, [SPELLCASTING, "~:ability"], "has no spellcasting ability, and the engine uses Intelligence");
  return ability ?? "int";
}

const KNOWN_MODES = ["schedule", "all", "acquire"] as const;
const asKnownMode = (value: StoredValue) => KNOWN_MODES.find((mode) => mode === asKey(value));

/** The totals by level of a table that holds the new ones of each level. */
function totalsAt(item: PackItem, field: string): Record<string, number> | undefined {
  const path = [SPELLCASTING, field];
  const rows = Object.entries(mapAt(item, path)).flatMap(([stored, value]) => {
    const level = readValue(item, [...path, stored], stored, "a level", (key) => intFrom(1, 20)(intKeyValue(key as string)));
    const count = level && readValue(item, [...path, stored], isStoredMap(value) ? (value["~:num"] ?? null) : value, "a number of spells", intFrom(0));
    return level && count ? [{ level, count }] : [];
  });
  let total = 0;
  const totals = rows
    .sort((a, b) => a.level - b.level)
    .map(({ level, count }) => {
      total += count;
      return [String(level), total];
    });
  return totals.length > 0 ? Object.fromEntries(totals) : undefined;
}

/** The spells of the list that a class has for itself. The reference check reports a spell that no content has. */
function ownSpellList(item: PackItem, { spells }: ConvertContext): string[] {
  const path = [SPELLCASTING, "~:spell-list"];
  if (isStoredKeyword(valueAt(item.data, path))) return [];
  const listed = Object.entries(mapAt(item, path)).flatMap(([level, list]) => {
    if (list === null) return [];
    const place = [...path, level];
    const keys = readValue(item, place, list, "a set of spells", collectionItems);
    return (keys ?? []).flatMap((key) => readValue(item, place, key, "the key of a spell", asKey) ?? []);
  });
  return [...new Set(listed)].filter((key) => spells.has(key));
}

const firstLevel = (table: Record<string, number> | undefined) => (table ? Math.min(...Object.keys(table).map(Number)) : Number.POSITIVE_INFINITY);

/** The spellcasting that a class or a subclass stores. `title` is the name in the names of its spell choices, whose keys come from it (Contract C3). */
export function readSpellcasting(item: PackItem, context: ConvertContext, title: string): ClassSpellcastingRecord2014 | undefined {
  const progression = readProgression(item);
  if (progression === undefined) {
    const stored = item.data[SPELLCASTING];
    // A level factor that is not a kind of slots has an issue of its own.
    if (isStoredMap(stored) && Object.keys(stored).length > 0 && isNothing(stored["~:level-factor"]))
      report(item, [SPELLCASTING], "has spellcasting without a level factor, and the engine gives no spells");
    return undefined;
  }
  const listKey = readAt(item, [SPELLCASTING, "~:spell-list-kw"], "a class key", asKey) ?? asKey(valueAt(item.data, [SPELLCASTING, "~:spell-list"]));
  const cantrips = totalsAt(item, "~:cantrips-known");
  const spells = totalsAt(item, "~:spells-known");
  const startLevel = Math.min(firstLevel(cantrips), firstLevel(spells));
  return {
    ability: readSpellAbility(item),
    progression,
    knownMode: readAt(item, [SPELLCASTING, "~:known-mode"], "a way to know spells", asKnownMode) ?? "schedule",
    ...(progression === "full" ? {} : { preparedFactor: 2 }),
    ...(startLevel < spellcastingStartLevel2014(progression) ? { startLevel } : {}),
    spellListKey: listKey ?? item.key,
    ...(listKey === undefined ? given("spellList", ownSpellList(item, context)) : {}),
    ...given("cantripsKnownByLevel", cantrips),
    ...given("spellsKnownByLevel", spells),
    cantripSelectionKey: nameToKey(`${title} Cantrips Known`),
    spellSelectionKey: nameToKey(`${title} Spells Known`),
  };
}

const HIT_DICE = [6, 8, 10, 12] as const;

function readHitDie(item: PackItem): ClassRecord2014["hitDie"] {
  const hitDie = readAt(item, ["~:hit-die"], "a Hit Die that the engine has", (value) => HIT_DICE.find((die) => die === value));
  if (hitDie === undefined) report(item, ["~:hit-die"], "has no Hit Die, and the engine uses a d8");
  return hitDie ?? 8;
}

/**
 * The proficiencies at a field of `~:profs`: those of a first class, and
 * those of a class that the character adds later. The value of a key is true
 * for a proficiency of a first class only.
 */
function proficienciesAt(item: PackItem, field: string, what: string): { first: string[]; later: string[] } {
  const path = ["~:profs", field];
  const map = mapAt(item, path);
  const first = keysAt(item, path, "all", what, asKey);
  const onlyFirst = new Set(Object.keys(map).flatMap((key) => (map[key] === true ? (asKey(key) ?? []) : [])));
  return { first, later: first.filter((key) => !onlyFirst.has(key)) };
}

/** The level and the selection key of the subclasses of a class. */
export function subclassPlace(item: PackItem): Required<Pick<ClassRecord2014, "subclassLevel" | "subclassSelectionKey" | "subclassTitle">> {
  const subclassTitle = asText(item.data["~:subclass-title"]) ?? `${displayName(item)} Archetype`;
  const subclassLevel = readAt(item, ["~:subclass-level"], "a level", intFrom(1, 20)) ?? 1;
  return { subclassLevel, subclassSelectionKey: nameToKey(subclassTitle), subclassTitle };
}

/** A class. Its subclasses are records of their own. */
export function convertClass(item: PackItem, context: ConvertContext): ClassRecord2014 {
  const { srd } = context;
  const armor = proficienciesAt(item, "~:armor", "an armor key");
  const weapons = proficienciesAt(item, "~:weapon", "a weapon key");
  const tools = proficienciesAt(item, "~:tool", "a tool key");
  const spellcasting = readSpellcasting(item, context, displayName(item));
  const firstTools = toolChoices(item, srd, "~:tool-options", "tool-selection").map((choice) => ({ ...asClassChoice(choice, 1), onlyFirstClass: true }));
  const laterTools = toolChoices(item, srd, "~:multiclass-tool-options", "multiclass-tool-selection").map((choice) => asClassChoice(choice, 1));
  const equipment = startingChoices(item, srd);
  const multiclassProficiencies: MulticlassProficiencies2014 = {
    ...given("armor", armor.later),
    ...given("weapons", weapons.later),
    ...given("tools", tools.later),
    ...given("skills", readSkillChoice(item, "~:multiclass-skill-options")),
    ...given("toolChoices", laterTools),
  };
  const { levelEffects, levelMechanics } = readLevelParts(item, context, spellcasting?.ability);
  const asiLevels = readAt(item, ["~:ability-increase-levels"], "a list of levels", collectionItems);
  return {
    key: item.key,
    name: item.name,
    ...given("description", asText(item.data["~:help"])),
    hitDie: readHitDie(item),
    ...subclassPlace(item),
    ...given("subclassesText", asText(item.data["~:subclass-help"])),
    ...given(
      "asiLevels",
      asiLevels?.flatMap((level, i) => readValue(item, ["~:ability-increase-levels", i], level, "a level", intFrom(1, 20)) ?? []),
    ),
    ...given("savingThrowProficiencies", keysAt(item, ["~:profs", "~:save"], "all", "an ability", asAbility)),
    ...given("armorProficiencies", armor.first),
    ...given("weaponProficiencies", weapons.first),
    ...given("toolProficiencies", tools.first),
    ...(Object.keys(multiclassProficiencies).length > 0 ? { multiclassProficiencies } : {}),
    ...given("skillChoices", readSkillChoice(item, "~:skill-options")),
    ...given("fixedStartingEquipment", startingItems(item, srd)),
    ...given("startingEquipmentChoices", equipment),
    ...given("choices", [...firstTools, ...expertiseChoices(item, 1), ...readLevelSelections(item, context).map((choice) => ({ ...choice, inLevel: true }))]),
    ...given("spellcasting", spellcasting),
    ...readFeaturesAndResources(item),
    ...given("levelEffects", levelEffects),
    ...given("levelMechanics", levelMechanics),
    selectionOrder: [
      ...[...firstTools, ...laterTools, ...equipment].map(({ selectionKey }) => selectionKey),
      ...["skill-proficiency", "skill-expertise-double-proficiency-", "multiclass-skill-proficiency", "levels"],
    ],
  };
}
