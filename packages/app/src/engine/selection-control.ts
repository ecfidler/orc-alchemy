// The control rule of a builder selection (ORC-343, docs/design/character-builder.md "The control for each kind of
// selection"), and the options that the character cannot take ("A pick that the character cannot take"): which control
// a selection gets, and the reason of each option that is not available. It also finds where the character's skills,
// tools and languages come from, which the "Already has" line of the Proficiencies step reads (proficiencies.ts).

import { type BuilderSelection, type BuilderStep, isSource, levelOfKey, sourcedHeading, treeNodes } from "./builder.ts";
import type { CharacterBuild } from "./character-2014.ts";
import type { Built2014, PrereqFailure } from "./engine-2014.ts";

/** The control of a selection: option cards, the ui Picker with tokens, or a Choose button with the ui ListModal. */
export type ControlKind = "cards" | "picker" | "list";

/** A selection with this many options or fewer has option cards. */
export const MAX_CARDS = 6;

/** A picker or a list with more options than this has a search field (docs/design/homebrew-forms.md, "Picker"). */
export const SEARCH_ABOVE = 20;

/**
 * True when the selection takes more than one pick: its max is more than 1, or it has none. A multiselect with a max
 * of 1, such as the language of a human, takes one pick.
 */
export const picksMany = (selection: BuilderSelection) => selection.max === null || selection.max > 1;

/** The options of the selection. MainPick.tsx and the Level up popup still read them through this function. */
export const shownOptions = (selection: BuilderSelection) => selection.options;

/**
 * The control of a selection: cards to MAX_CARDS options, then a picker for more than one pick, or a list for one pick.
 * The caller keeps the first kind while the step is open, so a change of the number of options does not change the
 * control.
 */
export function controlKind(selection: BuilderSelection): ControlKind {
  if (selection.options.length <= MAX_CARDS) return "cards";
  return picksMany(selection) ? "picker" : "list";
}

/** True when a picker or a list of `count` options has a search field. */
export const hasSearch = (count: number) => count > SEARCH_ABOVE;

/** "A", "A and B", "A, B and C"; with `serialComma`, "A, B, and C", as the old builder's text of the Spells step. */
export function listText(items: string[], { serialComma = false } = {}): string {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}${serialComma ? "," : ""} and ${items.at(-1)}`;
}

/** The reason of an option that gives only what the character already has from these sources: "From Acolyte". */
export const fromText = (sources: string[]) => `From ${listText(sources)}`;

/**
 * The text of an option that is not available, for a place that shows it beside a disabled Choose button, such as a
 * detail panel: "Not available. It needs the class Paladin."
 */
export const notAvailableText = (reason: string) => `Not available. ${reason}`;

/** What an option needs ("proficiency in Acrobatics", after "It needs"), or a text that is a sentence of its own, with no full stop. */
type Reason = { needs: string } | { text: string };

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** The nouns of a value that the character has already, by the kind of the selection. */
const HELD: Record<string, string> = { feat: "feat", invocation: "invocation", skill: "skill", tool: "tool", language: "language" };

/** The reason of one prerequisite that the character does not meet. The engine gives a code with facts, and a label that names them. */
function reasonOf(failure: PrereqFailure, selection: BuilderSelection): Reason {
  const { code, label, ability, minimum, required, maxLevel } = failure;
  switch (code) {
    case "already-known":
    case "already-proficient":
    case "already-taken": {
      if (/^Not already expert in /.test(label)) return { text: `You already have expertise in ${label.replace(/^Not already expert in /, "")}` };
      const kind = proficiencyKind(selection) ?? (selection.tags.includes("feats") ? "feat" : selection.kind);
      return code === "already-known" && kind !== "language"
        ? { text: "You already know this spell" }
        : { text: `You already have this ${HELD[kind] ?? "option"}` };
    }
    case "ability-minimum":
      return { needs: required === undefined && ability !== undefined ? `${ability.toUpperCase()} ${minimum} or higher` : label };
    case "proficiency":
      return { needs: lowerFirst(label).replace(/ \w+ armor$/, (armor) => armor.toLowerCase()) };
    case "spellcaster":
    case "level":
      return { needs: lowerFirst(label) };
    case "class":
    case "subclass":
      return { needs: `the ${code} ${label.replace(/^(Class|Subclass):? /, "")}` };
    case "race":
      return { text: `${label.replace(/^Race: /, "")} Only` };
    case "class-level":
      return { text: `You must have at least ${minimum} ${label.replace(/ level \d+$/, "").toLowerCase()} levels` };
    case "pact-boon":
      return { text: `You must have Pact Boon: ${label.replace(/ feature$/, "")}` };
    case "spell-known":
      return { text: `You must know the ${label.toLowerCase()}` };
    case "spellbook":
      return { needs: "the spell in your spellbook" };
    case "max-level":
      return { text: `A character has ${maxLevel} levels at most` };
    default:
      return { text: label.trim().replace(/\.+$/, "") };
  }
}

/** The reason of the prerequisites that the character does not meet: "It needs STR 13 or higher.", "You already have this skill.". */
export function reasonText(unmet: readonly PrereqFailure[], selection: BuilderSelection): string {
  const reasons = unmet.map((failure) => reasonOf(failure, selection));
  const needs = reasons.flatMap((reason) => ("needs" in reason ? [reason.needs] : []));
  const texts = reasons.flatMap((reason) => ("text" in reason ? [reason.text] : []));
  return [...(needs.length > 0 ? [`It needs ${listText(needs)}`] : []), ...(texts.length > 0 ? [texts.join(", ")] : [])].map((text) => `${text}.`).join(" ");
}

/** A top-level option of the character: its path in the entity and its name. */
export interface TopSource {
  path: [selection: string, option: string];
  name: string;
}

/** Where the skills, the tools and the languages of the character come from, each by "{kind}:{key}". */
export interface ProficiencySources {
  /** The names of the options that give it with no pick (fixedSources). */
  fixed: Map<string, string[]>;
  /** The sources of the selections that picked it (pickSources). */
  picks: Map<string, string[]>;
}

const TOP_SOURCES = ["race", "background", "class"];

/** The selected options of the top-level class, background and race selections of the steps, as TopSource. */
export function topSources(steps: BuilderStep[]): TopSource[] {
  return steps.flatMap((step) =>
    step.selections
      .filter((s) => s.actualPath.length === 1 && TOP_SOURCES.includes(s.actualPath[0]))
      .flatMap((s) => s.options.filter((o) => o.selected).map((o): TopSource => ({ path: [s.actualPath[0], o.key], name: o.name }))),
  );
}

/** Where the character picked each skill, tool and language, by "{kind}:{key}": the sources of each selection that picked it, or its name when it has none. */
export function pickSources(steps: BuilderStep[]): Map<string, string[]> {
  const picks = new Map<string, string[]>();
  // Each selection of the steps, and the selections that their picks open, once.
  for (const node of treeNodes(
    steps.flatMap((step) => step.selections),
    { picked: true },
  )) {
    const kind = proficiencyKind(node);
    if (kind === null) continue;
    for (const key of node.selected) {
      const id = `${kind}:${key}`;
      picks.set(id, [...new Set([...(picks.get(id) ?? []), ...(node.sources.length > 0 ? node.sources : [node.name])])]);
    }
  }
  return picks;
}

/** The kind of proficiency that a selection's options give, by its tags; an expertise selection gives none. */
export function proficiencyKind(selection: Pick<BuilderSelection, "key" | "tags">): ProficiencyKind | null {
  if (selection.key.includes("expertise")) return null;
  if (selection.tags.includes("skill-profs")) return "skill";
  if (selection.tags.includes("tool-profs")) return "tool";
  if (selection.tags.includes("language-profs")) return "language";
  return null;
}

/** The kinds of proficiency that a character has from fixed sources and from picks. */
export type ProficiencyKind = "skill" | "tool" | "language";

/** The ids ("{kind}:{key}") of each skill, tool and language that the built character has. */
export function proficiencyIds(built: Built2014): Set<string> {
  return new Set([
    ...built.skillProficiencies.map((key) => `skill:${key}`),
    ...built.toolProficiencies.map((key) => `tool:${key}`),
    ...built.languages.map((key) => `language:${key}`),
  ]);
}

/** The fields of the built character that hold the proficiencies. */
const PROFICIENCY_FIELDS = ["skillProficiencies", "toolProficiencies", "languages"] as const;

/**
 * The options that give each skill, tool and language with no pick, by "{kind}:{key}": the name of the nearest class,
 * subclass, background, race, subrace or feat option above the grant, such as ["Elf"] for Perception. The value of a slot
 * of Custom Origin, which no step shows, is not a pick of the builder: it is here too.
 */
export function fixedSources(contributions: CharacterBuild["contributions"], steps: BuilderStep[]): Map<string, string[]> {
  const nodes = new Map(treeNodes(steps.flatMap((step) => step.selections)).map((node) => [node.actualPath.join("/"), node]));
  const nameAt = (path: readonly string[]): string[] => {
    if (path.length < 2) return [];
    const node = nodes.get(path.slice(0, -1).join("/"));
    const name = node && isSource(node) ? node.options.find((option) => option.key === path.at(-1))?.name : undefined;
    return name === undefined ? nameAt(path.slice(0, -2)) : [name];
  };
  const fixed = new Map<string, string[]>();
  for (const field of PROFICIENCY_FIELDS)
    for (const { grant, source } of contributions[field] ?? []) {
      if (!grant?.grantKey) continue;
      const path = grant.choicePath ?? source;
      if (grant.grantMode === "picked" && nodes.has(path.slice(0, -1).join("/"))) continue;
      fixed.set(grant.grantKey, [...new Set([...(fixed.get(grant.grantKey) ?? []), ...nameAt(path)])]);
    }
  return fixed;
}

/**
 * The reason of each option of the selection that the character cannot take, by option key. A picked option and an
 * option with no prerequisite are always available. A skill, a tool or a language that the character has: "From
 * {source}". Any other option: what the prerequisites of the engine need (reasonText).
 */
export function unavailableOptions(selection: BuilderSelection, { fixed, picks }: ProficiencySources): Map<string, string> {
  const kind = proficiencyKind(selection);
  return new Map(
    selection.options.flatMap(({ key, selected, unmet }): [string, string][] => {
      if (selected || unmet.length === 0) return [];
      const id = `${kind}:${key}`;
      const sources = kind === null ? [] : [...new Set([...(fixed.get(id) ?? []), ...(picks.get(id) ?? [])])];
      return [[key, sources.length > 0 ? fromText(sources) : reasonText(unmet, selection)]];
    }),
  );
}

/**
 * The heading name of each section on a step: the selections of the step and the selections that their picks open,
 * flat. When two sections have the same name, each heading names its sources: "Skill Proficiency: Fighter" (spec,
 * "Text").
 */
export function sectionNames(selections: BuilderSelection[]): Map<BuilderSelection, string> {
  const all = treeNodes(selections, { picked: true });
  const count = new Map<string, number>();
  for (const node of all) count.set(node.name, (count.get(node.name) ?? 0) + 1);
  return new Map(
    all.map((node) => [node, (count.get(node.name) ?? 0) > 1 && node.sources.length > 0 ? `${node.name}: ${node.sources.join(", ")}` : node.name]),
  );
}

/**
 * The heading name of each section on the Feats step (docs/design/character-builder.md, "The Feats step"): as
 * sectionNames, but each feat selection of the step names its sources, also when no other section has its name:
 * "Feats: Variant Human". A feat selection with no source, such as the top-level feats of an imported
 * character, keeps its name. Two feats of one class have the level too: "Feats: Fighter 4". The sections that a feat
 * opens are named as on another step.
 */
export function featSectionNames(selections: BuilderSelection[]): Map<BuilderSelection, string> {
  const names = sectionNames(selections);
  const headings = selections.map((selection) => sourcedHeading(selection.name, selection.sources));
  selections.forEach((selection, i) => {
    const isRepeated = headings.filter((heading) => heading === headings[i]).length > 1;
    const level = isRepeated && selection.actualPath[2] === "levels" ? ` ${levelOfKey(selection.actualPath[3])}` : "";
    names.set(selection, `${headings[i]}${level}`);
  });
  return names;
}
