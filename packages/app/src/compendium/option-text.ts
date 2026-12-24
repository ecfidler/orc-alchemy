// The text of an option where the player picks it (ORC-604, docs/design/level-up.md "The text of an option"): a subclass
// with its features, and an option of another choice of a class, such as a Fighting Style. An SRD option has the text of
// the file of its class, and an option of a pack has the text of its record. This is the only module that finds these
// texts: a view gets them as OptionText and SubclassText, and does not read the files or the records itself. An eldritch
// invocation has its prerequisite too (ORC-606), and a text file of its own.

import type { BuilderSelection } from "../engine/builder.ts";
import { type ClassFeatureRow, SUBCLASS_TYPE, subclassDescription } from "../engine/class-detail.ts";
import { maps, tag, trimmedString } from "../engine/content.ts";
import { optionOrigin } from "../engine/custom.ts";
import type { Content, ContentType } from "../engine/engine.ts";
import { type Block, loadSrdClass, loadSrdText, type SrdClass, type SrdInvocation, srdFeaturePart } from "./srd-text.ts";

/** A text to show: the blocks of an SRD text, or the plain text of a pack, which has no marks. */
export type OptionText = { from: "srd"; blocks: readonly Block[] } | { from: "pack"; text: string };

/** A feature of a subclass. A feature of a pack can have no level and no text. */
export interface FeatureText {
  name: string;
  level?: number;
  text?: OptionText;
}

export interface SubclassText {
  /** Its sentence, or the text that the pack gives for the subclass. "" with none. */
  description: string;
  /**
   * The rows of the features table, with the names of `features`. The engine names some SRD features differently, such
   * as "Skill Proficiency" for Bonus Proficiencies. Undefined for a pack: then the engine makes the table, because the
   * choices of a pack subclass are not in its features.
   */
  rows?: ClassFeatureRow[];
  features: FeatureText[];
}

/** Where the texts come from: the loaded packs, the custom content of the character, and the file of the class. */
export interface TextSources {
  homebrew: Content["homebrew"];
  custom: object | undefined;
  /** What loadClassText gives. */
  srd: SrdClass | null;
}

/** The SRD texts of the options of the class; null for a class that is not in the SRD. Each file loads one time. */
export const loadClassText = (classKey: string): Promise<SrdClass | null> => loadSrdClass(classKey).then((file) => file ?? null);

const SELECTION_TYPE: ContentType = "orcpub.dnd.e5/selections";
const BOON_TYPE: ContentType = "orcpub.dnd.e5/boons";
/** The key of the choice of the warlock whose options can be boons of a pack. */
const PACT_BOON = "pact-boon";

type Rec = Record<string, unknown>;

const field = (record: Rec, name: string) => trimmedString(record[tag(name)]);
const packText = (text: string): OptionText | undefined => (text === "" ? undefined : { from: "pack", text });

/** The text that a pack gives for a subclass as a whole: its description and its help. "" with none. */
export const packDescription = (record: Rec) => [field(record, "description"), field(record, "help")].filter((text) => text !== "").join("\n");

/** The features of the record of a pack class or subclass: the traits that have a level, by level, and then the others. */
export function packFeatures(record: Rec): { name: string; level?: number; text: string }[] {
  const features = maps(record[tag("traits")]).map((trait) => {
    const level = trait[tag("level")];
    return { name: field(trait, "name"), level: typeof level === "number" ? level : undefined, text: field(trait, "description") };
  });
  const levelOf = (feature: { level?: number }) => feature.level ?? Number.POSITIVE_INFINITY;
  return features.sort((a, b) => levelOf(a) - levelOf(b));
}

/** The features in rows by level, for the features table. */
function featureRows(features: { name: string; level?: number }[]): ClassFeatureRow[] {
  const levels = new Map<number, string[]>();
  for (const { name, level } of features) if (level !== undefined) levels.set(level, [...(levels.get(level) ?? []), name]);
  return [...levels].map(([level, names]) => ({ level, names }));
}

/** The text of the subclass with the key; undefined when neither a pack nor the SRD file has it. */
export function subclassText({ homebrew, custom, srd }: TextSources, key: string): SubclassText | undefined {
  const origin = optionOrigin(homebrew, custom, SUBCLASS_TYPE, key);
  if (origin.from !== "built-in") {
    const features = packFeatures(origin.item).map(({ name, level, text }) => ({ name, level, text: packText(text) }));
    return { description: packDescription(origin.item), features };
  }
  const subclass = srd?.subclasses.find((s) => s.key === key);
  if (subclass === undefined) return undefined;
  return {
    description: subclassDescription(key),
    rows: featureRows(subclass.features),
    features: subclass.features.map(({ name, level, text }) => ({ name, level, text: { from: "srd", blocks: text } })),
  };
}

/** The name that starts the part of an option in the text of a feature: a small heading or a bold lead. */
const startOf = (block: Block): string | undefined =>
  typeof block !== "object" ? undefined : "heading" in block ? block.heading : "lead" in block ? block.lead : undefined;

/**
 * The part of a class feature about the option with the name, such as Archery in Fighting Style, without that name. A
 * pact boon has its rules, which come first, and not the notes on its look later in the same feature.
 */
function srdOptionBlocks(srd: SrdClass, name: string): Block[] | undefined {
  const part = srdFeaturePart(srd, name, startOf);
  if (part === undefined) return undefined;
  const [start, ...rest] = part;
  return typeof start === "object" && "lead" in start ? [start.text, ...rest] : rest;
}

/** What the text of an option reads of its choice. */
type OptionChoice = Pick<BuilderSelection, "key" | "actualPath" | "options">;

/**
 * The options of the pack record that made the choice; undefined for a choice of the engine. A choice of a pack has the
 * key of its record, but the key alone does not tell: a pack can have a list "Fighting Style" for a class of its own.
 * The engine puts a choice of a pack below a level or a subclass, and gives it the options of the record and no others.
 */
function packOptions({ homebrew, custom }: TextSources, { key, actualPath, options }: OptionChoice) {
  const origin = optionOrigin(homebrew, custom, SELECTION_TYPE, key);
  // The path of a choice of a class itself, such as the Fighting Style of the fighter: class/fighter/fighting-style.
  if (origin.from === "built-in" || actualPath.length <= 3) return undefined;
  const byName = new Map(maps(origin.item[tag("options")]).map((option) => [field(option, "name"), option]));
  return options.every(({ name }) => byName.has(name.trim())) ? byName : undefined;
}

/**
 * The text of an option of a choice of a class that is not the subclass, such as a Metamagic option or a pact boon;
 * undefined for an option with no text.
 */
export function classOptionText(sources: TextSources, choice: OptionChoice, option: { key: string; name: string }): OptionText | undefined {
  const { homebrew, custom, srd } = sources;
  const own = packOptions(sources, choice);
  if (own !== undefined) return packText(field(own.get(option.name.trim())!, "description"));
  if (choice.key === PACT_BOON) {
    const boon = optionOrigin(homebrew, custom, BOON_TYPE, option.key);
    if (boon.from !== "built-in") return packText(field(boon.item, "description"));
  }
  const blocks = srd === null ? undefined : srdOptionBlocks(srd, option.name);
  return blocks && { from: "srd", blocks };
}

export const INVOCATION_TYPE: ContentType = "orcpub.dnd.e5/invocations";

/** The texts of the eldritch invocations of the SRD. The file loads one time. */
export const loadInvocationTexts = (): Promise<SrdInvocation[]> => loadSrdText("invocations");

export interface InvocationText {
  /** What it requires, such as "5th level". Undefined with none, and for a pack, whose record has no prerequisite. */
  prerequisite?: OptionText;
  text?: OptionText;
}

/** The text of the eldritch invocation with the key; undefined when neither a pack nor the SRD file has it. */
export function invocationText({ homebrew, custom }: Omit<TextSources, "srd">, srd: SrdInvocation[], key: string): InvocationText | undefined {
  const origin = optionOrigin(homebrew, custom, INVOCATION_TYPE, key);
  if (origin.from !== "built-in") return { text: packText(field(origin.item, "description")) };
  const found = srd.find((invocation) => invocation.key === key);
  if (found === undefined) return undefined;
  const { prerequisite, description } = found;
  return { prerequisite: prerequisite === undefined ? undefined : { from: "srd", blocks: [prerequisite] }, text: { from: "srd", blocks: description } };
}
