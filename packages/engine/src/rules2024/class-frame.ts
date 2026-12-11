// The parts of a class that every class has, from its typed fields: the
// levels and their Hit Points, the multiclass prerequisites, the total level
// cap, and the first-class versus multiclass proficiencies (SRD 5.2.1 p22 to
// p26). The class converter in records.ts uses them.

import type { Modifier, ModifierOptions, OptionModifier, Reader } from "../core/modifiers.ts";
import { type OptionParts, option, type Prereq, selection } from "../core/template.ts";
import type { BackgroundRecord, ClassRecord } from "../format/schema.ts";
import { ABILITY_NAMES } from "./abilities.ts";
import { type AbilityScores, type Built2024, m, type Skill } from "./built.ts";
import { skillName } from "./choices.ts";
import { type Content, findRecord } from "./content.ts";
import { equipmentInCategory } from "./equipment.ts";

/** The minimum ability score required to multiclass into or out of a class (SRD 5.2.1 p24). */
export const MULTICLASS_MINIMUM = 13;

/** The highest total level a character can reach across all classes (SRD 5.2.1 p23). */
const MAX_TOTAL_LEVEL = 20;

/** The fixed Hit Points of a level after the first: half the die plus 1 (SRD 5.2.1 p23). */
export function fixedHitPoints(hitDie: number): number {
  return hitDie / 2 + 1;
}

/** Whether `abilities` meet a class's primary ability prerequisite for multiclassing (SRD 5.2.1 p24). */
export function meetsPrimaryAbility(abilities: AbilityScores, primary: ClassRecord["primaryAbility"]): boolean {
  if (primary === undefined) return true;
  if (Array.isArray(primary)) return primary.every((ability) => abilities[ability] >= MULTICLASS_MINIMUM);
  const met = primary.from.filter((ability) => abilities[ability] >= MULTICLASS_MINIMUM).length;
  return met >= primary.choose;
}

/** Readable label for a class's multiclass ability prerequisite, e.g. "Strength 13 or Dexterity 13". */
export function primaryAbilityLabel(primary: NonNullable<ClassRecord["primaryAbility"]>): string {
  const format = (ability: keyof AbilityScores) => `${ABILITY_NAMES[ability]} ${MULTICLASS_MINIMUM}`;
  if (Array.isArray(primary)) return primary.map(format).join(" and ");
  if (primary.choose === 1) return primary.from.map(format).join(" or ");
  return `${primary.choose} of ${primary.from.map(format).join(", ")}`;
}

/**
 * The multiclassing ability prerequisites on a class option (SRD 5.2.1 p24):
 * - A single-class character has no ability score prerequisite.
 * - To multiclass, the character must have 13 in the primary ability of the
 *   new class AND of every current class.
 */
export function classMulticlassPrereqs(content: Content, reference: string, record: ClassRecord): Prereq<Built2024>[] {
  const prereqs: Prereq<Built2024>[] = [];
  const { primaryAbility } = record;
  if (primaryAbility !== undefined) {
    prereqs.push({
      label: primaryAbilityLabel(primaryAbility),
      canChoose: (built) => built.classes.length === 0 || meetsPrimaryAbility(built.abilities, primaryAbility),
      stillValid: (built) => built.classes.length <= 1 || meetsPrimaryAbility(built.abilities, primaryAbility),
    });
  }
  prereqs.push({
    label: "Ability prerequisites of current classes",
    canChoose: (built) =>
      built.classes.length === 0 ||
      built.classes
        .filter((ref) => ref !== reference)
        .every((ref) => meetsPrimaryAbility(built.abilities, findRecord(content, "classes", ref)?.primaryAbility)),
    // Each chosen class checks its own primaryAbility via its own prereq, avoiding duplicate problems.
    stillValid: () => true,
  });
  prereqs.push({
    label: `Total character level ${MAX_TOTAL_LEVEL} or less`,
    canChoose: (built) => built.totalLevel < MAX_TOTAL_LEVEL,
    // Level options validate the <= 20 cap via maxTotalLevelPrereq(), avoiding duplicate class-level problems.
    stillValid: () => true,
  });
  return prereqs;
}

/** Prerequisite capping a character's total level across all classes at 20. */
export function maxTotalLevelPrereq(): Prereq<Built2024> {
  return {
    label: `Total character level ${MAX_TOTAL_LEVEL} or less`,
    canChoose: (built) => built.totalLevel < MAX_TOTAL_LEVEL,
    stillValid: (built) => built.totalLevel <= MAX_TOTAL_LEVEL,
  };
}

/**
 * The modifiers of one class level: the class level, and the Hit Points of
 * the level. Level 1 of the first class gives the full die. Each other
 * level gives the fixed number, or the number rolled, which is the value of
 * the level option. A value that is not a roll of the die gives the fixed
 * number. The Constitution modifier is in `maxHitPoints`.
 */
export function classLevelModifiers(classRef: string, hitDie: number, level: number): OptionModifier<Built2024>[] {
  const isFirstClass = (q: Reader<Built2024>) => q("classes")[0] === classRef;
  // At level 1 the rolled number applies only to a class that is not the first (SRD 5.2.1 p24).
  const laterLevel = level === 1 ? { deps: ["classes" as const], when: (q: Reader<Built2024>) => !isFirstClass(q) } : {};
  // A roll of the die is a whole number from 1 to the die. Any other value gives the fixed number.
  const isRoll = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= hitDie;
  const rolled = m.deferred((value) => m.push("hitPointsPerLevel", isRoll(value) ? value : fixedHitPoints(hitDie), laterLevel), fixedHitPoints(hitDie));
  return [
    m.update("classLevels", (levels) => ({ ...levels, [classRef]: (levels[classRef] ?? 0) + 1 })),
    ...(level === 1 ? [m.push("hitPointsPerLevel", hitDie, { deps: ["classes"], when: isFirstClass })] : []),
    rolled,
  ];
}

function addUnique(key: "weaponProficiencies" | "armorTraining" | "toolProficiencies", item: string, options: ModifierOptions<Built2024>): Modifier<Built2024> {
  return m.update(key, (items) => (items.includes(item) ? items : [...items, item]), options);
}

interface ToolPartsOptions {
  key?: string;
  gate?: ModifierOptions<Built2024>;
  prereq?: (built: Built2024) => boolean;
}

/**
 * The tool proficiencies of the typed tool field of a record: a tool, the
 * tools of a list, or a choice. `chosenTools` keeps the tools by the
 * reference of the record, for the `{ "chosen": ... }` items of its starting
 * equipment.
 */
export function toolParts(
  content: Content,
  reference: string,
  selectionName: string,
  tool: ClassRecord["tools"] | BackgroundRecord["tool"],
  { key, gate = {}, prereq }: ToolPartsOptions = {},
): OptionParts<Built2024> {
  if (tool === undefined) return { modifiers: [], selections: [] };
  // A proficiency counts once: the Rogue and the Criminal both give Thieves' Tools.
  const proficiency = (ref: string) => [
    addUnique("toolProficiencies", ref, gate),
    m.update("chosenTools", (chosen) => ({ ...chosen, [reference]: [...(chosen[reference] ?? []), ref] }), gate),
  ];
  if (typeof tool === "string" || Array.isArray(tool)) return { modifiers: [tool].flat().flatMap(proficiency), selections: [] };
  const from = tool.from;
  const tools = Array.isArray(from)
    ? from.map((ref) => ({ reference: ref, name: findRecord(content, "equipment", ref)?.name ?? ref }))
    : equipmentInCategory(content, from.category).map(({ reference: ref, record }) => ({ reference: ref, name: record.name }));
  return {
    modifiers: [],
    selections: [
      selection({
        ...(key ? { key } : {}),
        name: selectionName,
        min: tool.choose,
        max: tool.choose,
        ...(prereq ? { prereq } : {}),
        options: tools.map(({ reference: ref, name }) => option<Built2024>({ key: ref, name, modifiers: proficiency(ref) })),
      }),
    ],
  };
}

function skillChoiceSelection(
  content: Content,
  key: string,
  name: string,
  skills: ClassRecord["skills"],
  gate: ModifierOptions<Built2024>,
  prereq: (built: Built2024) => boolean,
) {
  return selection<Built2024>({
    key,
    name,
    min: skills.choose,
    max: skills.choose,
    prereq,
    options: skills.from.map((skill) =>
      option<Built2024>({ key: skill, name: skillName(content, skill), modifiers: [m.push("skillProficiencies", skill as Skill, gate)] }),
    ),
  });
}

/**
 * Saving throw, weapon, armor, skill, and tool proficiencies of a class,
 * gated on whether the class is the character's first class or a multiclass
 * (SRD 5.2.1 p24).
 */
export function classProficiencyParts(content: Content, reference: string, record: ClassRecord): OptionParts<Built2024> {
  const isFirst = (built: Built2024) => built.classes[0] === reference;
  const isSubsequent = (built: Built2024) => built.classes[0] !== reference;
  const firstGate: ModifierOptions<Built2024> = { deps: ["classes"], when: (q) => q("classes")[0] === reference };
  const multiGate: ModifierOptions<Built2024> = { deps: ["classes"], when: (q) => q("classes")[0] !== reference };

  const firstTools = toolParts(content, reference, "Tool Proficiencies", record.tools, { key: "tool-proficiencies", gate: firstGate, prereq: isFirst });
  const multiTools = toolParts(content, reference, "Multiclass Tool Proficiencies", record.multiclass?.tools, {
    key: "multiclass-tool-proficiencies",
    gate: multiGate,
    prereq: isSubsequent,
  });

  return {
    modifiers: [
      ...record.savingThrows.map((ability) => m.push("savingThrowProficiencies", ability, firstGate)),
      ...(record.weaponProficiencies ?? []).map((category) => addUnique("weaponProficiencies", category, firstGate)),
      ...(record.armorTraining ?? []).map((category) => addUnique("armorTraining", category, firstGate)),
      ...firstTools.modifiers,
      ...(record.multiclass?.weaponProficiencies ?? []).map((category) => addUnique("weaponProficiencies", category, multiGate)),
      ...(record.multiclass?.armorTraining ?? []).map((category) => addUnique("armorTraining", category, multiGate)),
      ...multiTools.modifiers,
    ],
    selections: [
      skillChoiceSelection(content, "skill-proficiencies", "Skill Proficiencies", record.skills, firstGate, isFirst),
      ...firstTools.selections,
      ...(record.multiclass?.skills
        ? [skillChoiceSelection(content, "multiclass-skill-proficiencies", "Multiclass Skill Proficiencies", record.multiclass.skills, multiGate, isSubsequent)]
        : []),
      ...multiTools.selections,
    ],
  };
}
