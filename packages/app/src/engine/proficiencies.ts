// The Proficiencies step (ORC-346, docs/design/character-builder.md "The Proficiencies step"): its selections in
// groups (Skills, Languages, Tools), one section for each source in the order class, background, race, feat, the
// Expertise sections after the skill sections, the heading name of each section, and the "Already has" line of each
// group, with what the character has from fixed sources.

import { type BuilderSelection, levelOfKey, sourcedHeading, treeNodes } from "./builder.ts";
import { type Built2014, type Content2014, engine2014 } from "./engine-2014.ts";
import { type ProficiencyKind, type ProficiencySources, proficiencyIds, proficiencyKind, type TopSource } from "./selection-control.ts";
import { keyToName } from "./sheet-text.ts";

/**
 * The groups of the step, in their order. "Other proficiencies" holds a selection that gives no skill, language or
 * tool.
 */
export const GROUP_NAMES = ["Skills", "Languages", "Tools", "Other proficiencies"] as const;
export type GroupName = (typeof GROUP_NAMES)[number];

/** A group of the step: its heading, the "Already has" tokens, and its sections in order. */
export interface ProficiencyGroup {
  name: GroupName;
  /** The texts of the tokens: "Insight (Acolyte)", or the name alone when the builder finds no source. */
  alreadyHas: string[];
  sections: BuilderSelection[];
}

/** The group that each kind of fixed proficiency shows in. */
const KIND_GROUP: Record<ProficiencyKind, GroupName> = { skill: "Skills", language: "Languages", tool: "Tools" };

// The order of the sources, by the top-level selection of a position: the order of the steps.
const SOURCE_ORDER = ["class", "background", "race", "feats"];

/** True for an expertise selection, such as the Expertise of a rogue or the Skill Expertise of a bard. */
export const isExpertise = (selection: BuilderSelection) => selection.tags.includes("expertise") || selection.key.includes("expertise");

/** The group of a selection of the step. An expertise selection is in Skills. */
export function groupOf(selection: BuilderSelection): GroupName {
  if (isExpertise(selection)) return "Skills";
  const kind = proficiencyKind(selection);
  return kind === null ? "Other proficiencies" : KIND_GROUP[kind];
}

/**
 * The class level of a selection under a class level, such as the Expertise of a rogue 6 or the bonus skills of a
 * bard college, which is deeper; else null.
 */
function classLevel({ actualPath }: BuilderSelection): string | null {
  if (actualPath[0] !== "class" || actualPath[2] !== "levels") return null;
  return levelOfKey(actualPath[3]);
}

/** The class level for the heading: only for a selection that its class level opens directly ("Expertise: Rogue 6"). */
const headingLevel = (selection: BuilderSelection) => (selection.actualPath.length === 5 ? classLevel(selection) : null);

/**
 * The heading name of a section of the step: what it gives and its sources, "Skills: Fighter", "Languages: Acolyte,
 * Half-Elf", "Expertise: Rogue". An expertise selection of a class level has the level too, as the Ability scores step
 * does: "Expertise: Rogue 6". A selection that gives no single kind keeps its own name before the sources. Without a source, the name alone.
 */
export function proficiencySectionName(selection: BuilderSelection): string {
  const group = groupOf(selection);
  const what = isExpertise(selection) ? "Expertise" : proficiencyKind(selection) !== null ? group : selection.name;
  return sourcedHeading(what, selection.sources, isExpertise(selection) ? headingLevel(selection) : null);
}

/**
 * The heading name of each section of the step. Each section names its sources, also when no other section has its
 * name (spec, "The Proficiencies step"). The selections of the step have proficiencySectionName. A selection that a
 * pick opens keeps its own name before the sources, such as the "Skill Expertise: Rogue" that the "Two Skills" of
 * "Expertise: Rogue" opens: the name of what it gives is the heading of the section that opens it.
 */
export function proficiencySectionNames(selections: BuilderSelection[]): Map<BuilderSelection, string> {
  const ofStep = new Set(selections);
  return new Map(
    treeNodes(selections, { picked: true }).map((node) => [node, ofStep.has(node) ? proficiencySectionName(node) : sourcedHeading(node.name, node.sources)]),
  );
}

const RECORD_TYPES = { skill: "skills", tool: "tools", language: "languages" } as const satisfies Record<ProficiencyKind, string>;

/** The name of a skill, a tool or a language: from its record, or else the key as a name. */
export const proficiencyName = (kind: ProficiencyKind, key: string, content: Content2014): string =>
  engine2014().findRecord2014(content, RECORD_TYPES[kind], key)?.name ?? keyToName(key);

/** A skill, a tool or a language that the character has from a fixed source, not from a pick. */
export interface FixedProficiency {
  kind: ProficiencyKind;
  key: string;
  /** The names of its sources, such as ["Acolyte"]; empty when the builder cannot find one. */
  sources: string[];
}

/**
 * Each skill, tool and language that the character has from a fixed source, with its sources (spec, "The
 * Proficiencies step": "Already has"). One that a selection picked is in the list only when a fixed source gives it too.
 */
export function fixedProficiencies(built: Built2014, { fixed, picks }: ProficiencySources): FixedProficiency[] {
  return [...proficiencyIds(built)].flatMap((id): FixedProficiency[] => {
    if (picks.has(id) && !fixed.has(id)) return [];
    const [kind, key] = id.split(/:(.*)/s) as [ProficiencyKind, string];
    return [{ kind, key, sources: fixed.get(id) ?? [] }];
  });
}

/** What proficiencyGroups reads besides the selections of the step. */
export interface GroupsInput {
  /** What the character has from fixed sources (fixedProficiencies). */
  fixed: FixedProficiency[];
  /** The selected race, background and classes, for the order of a merged selection's sources (topSources). */
  tops: TopSource[];
  /** The class keys, the first class first, for the order of the sections of two classes. */
  classes: string[];
  /** The content of the character, for the names of what it has. */
  content: Content2014;
}

/**
 * The groups of the Proficiencies step from its selections (spec, "The Proficiencies step"). A group with no
 * selection does not show. In a group, the sections are in the order of their sources: class (the first class
 * first, then by level), background, race, feat. In Skills, the Expertise sections come after the skill sections. A
 * merged selection, such as the Languages of the race and the background, is one section, in the place of its first
 * source. The "Already has" tokens are in the order of the names.
 */
export function proficiencyGroups(selections: BuilderSelection[], { fixed, tops, classes, content }: GroupsInput): ProficiencyGroup[] {
  const rankOfName = new Map(tops.map(({ path, name }) => [name, SOURCE_ORDER.indexOf(path[0])]));
  const rank = (selection: BuilderSelection) => {
    // A feat sits under the path of what gave it, such as a class level (class/fighter/levels/level-4/asi-or-feat/feat/feats): it is a feat.
    if (selection.actualPath.includes("feats")) return SOURCE_ORDER.indexOf("feats");
    const own = SOURCE_ORDER.indexOf(selection.actualPath[0]);
    if (own !== -1) return own;
    // A merged top-level selection, such as ["languages"]: the rank of its first source.
    const ranks = selection.sources.map((name) => rankOfName.get(name) ?? SOURCE_ORDER.length);
    return ranks.length > 0 ? Math.min(...ranks) : SOURCE_ORDER.length;
  };
  const classIndex = ({ actualPath }: BuilderSelection) => (actualPath[0] === "class" ? Math.max(classes.indexOf(actualPath[1]), 0) : 0);
  const level = (selection: BuilderSelection) => Number(classLevel(selection) ?? 0);
  // A stable sort: two sections with the same keys keep the order of the step.
  const sorted = [...selections].sort(
    (a, b) => Number(isExpertise(a)) - Number(isExpertise(b)) || rank(a) - rank(b) || classIndex(a) - classIndex(b) || level(a) - level(b),
  );
  return GROUP_NAMES.flatMap((name): ProficiencyGroup[] => {
    const sections = sorted.filter((selection) => groupOf(selection) === name);
    if (sections.length === 0) return [];
    const alreadyHas = fixed
      .filter((item) => KIND_GROUP[item.kind] === name)
      .map((item) => {
        const itemName = proficiencyName(item.kind, item.key, content);
        return item.sources.length > 0 ? `${itemName} (${item.sources.join(", ")})` : itemName;
      })
      .sort((a, b) => a.localeCompare(b));
    return [{ name, alreadyHas, sections }];
  });
}
