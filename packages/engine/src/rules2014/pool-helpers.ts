// Shared 2014 (SRD 5.1) selection-ordering, proficiency-modifier, and
// skill/tool/language pool option helpers used by class and origin builders
// (ORC-240, ORC-541).

import type { Modifier, ModifierOptions } from "../core/modifiers.ts";
import { nameToKey, type Option, option, type Prereq, type Selection } from "../core/template.ts";
import type { ToolCategory2014 } from "../format/srd51-schema.ts";
import { type Built2014, m2014, type OriginSlotKind2014, type OriginSwap2014, SKILLS_2014, type Skill2014 } from "./built.ts";
import { type Content2014, findRecord2014, grantFor2014, recordsOf2014 } from "./content.ts";

type StringListKey2014 =
  | "armorProficiencies"
  | "weaponProficiencies"
  | "toolProficiencies"
  | "toolExpertise"
  | "skillProficiencies"
  | "languages"
  | "resistances"
  | "immunities"
  | "conditionImmunities"
  | "savingThrowProficiencies";

/** `modifier` with the condition and the dependencies of `gate` next to its own. */
export function gated2014(
  modifier: Modifier<Built2014>,
  { deps = [], when: gateWhen }: Pick<ModifierOptions<Built2014>, "deps" | "when">,
): Modifier<Built2014> {
  if (!gateWhen) return modifier;
  const { when } = modifier;
  return { ...modifier, deps: [...new Set([...modifier.deps, ...deps])], when: (q) => gateWhen(q) && (!when || when(q)) };
}

/** Appends `item` to a string-list key without duplicating values while preserving grant contributions. */
export function addUnique2014<K extends StringListKey2014>(key: K, item: Built2014[K][number], options: ModifierOptions<Built2014> = {}): Modifier<Built2014> {
  return m2014.update(key, (items) => ((items as readonly unknown[]).includes(item) ? items : ([...items, item] as Built2014[K])), options);
}

/** Grants proficiency in `skill` while recording the raw grant for background duplicate-skill replacement checks. */
export function grantSkillModifiers2014(skill: Skill2014, options: ModifierOptions<Built2014> = {}): Modifier<Built2014>[] {
  return [addUnique2014("skillProficiencies", skill, options), m2014.push("skillGrants", skill, options)];
}

/** Grants proficiency with `tool` while recording the raw grant, which "proficiency or expertise" counts. */
export function grantToolModifiers2014(tool: string, options: ModifierOptions<Built2014> = {}): Modifier<Built2014>[] {
  return [addUnique2014("toolProficiencies", tool, options), m2014.push("toolGrants", tool, options)];
}

/** Formats a bare key as a readable title fallback when a catalog entry is absent. */
export function titleFromKey2014(key: string): string {
  return key
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

/** Looks up the display name of a skill from `content` with a formatted fallback. */
export function skillName2014(content: Content2014, skill: Skill2014): string {
  return findRecord2014(content, "skills", skill)?.name ?? titleFromKey2014(skill);
}

/** Sorts `selections` to match `order` when specified, preserving relative order for unspecified keys. */
export function orderSelectionsByKeys2014(selections: Selection<Built2014>[], order: readonly string[] | undefined): Selection<Built2014>[] {
  if (!order?.length) return selections;
  const rank = new Map(order.map((key, idx) => [key, idx]));
  return [...selections].sort((a, b) => (rank.get(a.key) ?? Number.POSITIVE_INFINITY) - (rank.get(b.key) ?? Number.POSITIVE_INFINITY));
}

/** Context for building picked skill, tool, or language proficiency pool options. */
export interface ProficiencyPoolContext2014 {
  content: Content2014;
  recordKey: string;
  /** The race of a subrace, or the class of a subclass. */
  parentKey?: string;
  recordType: string;
  featureName: string;
  modName?: string;
  gate?: ModifierOptions<Built2014>;
}

/** Whether a Custom Origin pick gives the value `to` of the kind. */
export const isSwapTarget2014 = (swaps: readonly OriginSwap2014[], kind: OriginSlotKind2014, to: string) =>
  swaps.some((swap) => swap.toKind === kind && swap.to === to);

/** The label and the failure of an option whose value the character has already. */
export function alreadyHeld2014(kind: Exclude<OriginSlotKind2014, "ability">, value: string, name: string): Pick<Prereq<Built2014>, "label" | "failure"> {
  return kind === "language"
    ? { label: `Does not know ${name} already`, failure: { code: "already-known", required: value } }
    : { label: `Not already proficient in ${name}`, failure: { code: "already-proficient", required: value } };
}

/** A pick of a value that the character has already, also from a Custom Origin pick, would do nothing. */
function notHeldPrereq(kind: "language" | "tool", value: string, name: string): Prereq<Built2014> {
  return {
    ...alreadyHeld2014(kind, value, name),
    canChoose: (b) => !(kind === "language" ? b.languages : b.toolProficiencies).includes(value) && !isSwapTarget2014(b.originSwaps, kind, value),
    stillValid: () => true,
  };
}

/** Builds skill-proficiency pool options with already-proficient prereqs and grant provenance. */
export function skillPoolOptions2014(ctx: ProficiencyPoolContext2014, from?: readonly Skill2014[]): Option<Built2014>[] {
  const modName = ctx.modName ?? ctx.featureName;
  return (from ?? (Object.keys(SKILLS_2014) as Skill2014[])).map((skill) => {
    const label = skillName2014(ctx.content, skill);
    const grant = grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, ctx.featureName, {
      parentKey: ctx.parentKey,
      grantKey: `skill:${skill}`,
      grantMode: "picked",
    });
    return option<Built2014>({
      key: skill,
      name: label,
      grant,
      modifiers: grantSkillModifiers2014(skill, { ...ctx.gate, name: modName, grant }),
      prereqs: [
        {
          label: `Not already proficient in ${label}`,
          canChoose: (b) => !b.skillProficiencies.includes(skill),
          stillValid: () => true,
          failure: { code: "already-proficient", label: `Already proficient in ${label}`, required: skill },
        },
      ],
    });
  });
}

/** Builds tool-proficiency pool options from explicit `keys` or filtered by `categories`. */
export function toolPoolOptions2014(
  ctx: ProficiencyPoolContext2014,
  pool: { keys?: readonly string[]; categories?: readonly ToolCategory2014[] },
): Option<Built2014>[] {
  const modName = ctx.modName ?? ctx.featureName;
  const entries = pool.keys
    ? pool.keys.map((key) => ({
        key,
        name: findRecord2014(ctx.content, "tools", key)?.name ?? findRecord2014(ctx.content, "equipment", key)?.name ?? titleFromKey2014(key),
      }))
    : recordsOf2014(ctx.content, "tools")
        .filter(({ record }) => !pool.categories || pool.categories.includes(record.toolCategory))
        .map(({ key, record }) => ({ key, name: record.name }));
  return entries.map(({ key, name }) => {
    const grant = grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, ctx.featureName, {
      parentKey: ctx.parentKey,
      grantKey: `tool:${key}`,
      grantMode: "picked",
    });
    return option<Built2014>({
      key,
      name,
      grant,
      modifiers: grantToolModifiers2014(key, { ...ctx.gate, name: modName, grant }),
      prereqs: [notHeldPrereq("tool", key, name)],
    });
  });
}

/** Builds an option for each weapon, or for each weapon of `from` that has a record. */
export function weaponPoolOptions2014(ctx: ProficiencyPoolContext2014, pool: { from?: readonly string[]; keyedByName?: boolean } = {}): Option<Built2014>[] {
  const modName = ctx.modName ?? ctx.featureName;
  const weapons = recordsOf2014(ctx.content, "weapons").filter(({ key }) => !pool.from || pool.from.includes(key));
  return weapons.map(({ key, record }) => {
    const grant = grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, ctx.featureName, {
      parentKey: ctx.parentKey,
      grantKey: `weapon:${key}`,
      grantMode: "picked",
    });
    return option<Built2014>({
      key: pool.keyedByName ? nameToKey(record.name) : key,
      name: record.name,
      grant,
      modifiers: [addUnique2014("weaponProficiencies", key, { ...ctx.gate, name: modName, grant })],
    });
  });
}

/**
 * Builds language-proficiency pool options with optional exotic-language filtering, or for the languages of `from`. An
 * option has the key of the language's name (Contract C3), or with `byRecordKey` the key of the record. The two are the
 * same for each SRD language.
 */
export function languagePoolOptions2014(
  ctx: ProficiencyPoolContext2014,
  pool: { includeExotic?: boolean; from?: readonly string[]; byRecordKey?: boolean },
): Option<Built2014>[] {
  const modName = ctx.modName ?? ctx.featureName;
  const languages = pool.from
    ? pool.from.map((key) => ({ key, record: findRecord2014(ctx.content, "languages", key) ?? { name: titleFromKey2014(key), exotic: false } }))
    : recordsOf2014(ctx.content, "languages");
  return languages
    .filter(({ record }) => pool.includeExotic !== false || !record.exotic)
    .map(({ key, record }) => {
      const grant = grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, ctx.featureName, {
        parentKey: ctx.parentKey,
        grantKey: `language:${key}`,
        grantMode: "picked",
      });
      return option<Built2014>({
        key: pool.byRecordKey ? key : nameToKey(record.name),
        name: record.name,
        grant,
        modifiers: [addUnique2014("languages", key, { ...ctx.gate, name: modName, grant })],
        prereqs: [notHeldPrereq("language", key, record.name)],
      });
    });
}
