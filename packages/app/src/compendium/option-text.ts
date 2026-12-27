// The text of an option where the player picks it (ORC-604, docs/design/level-up.md "The text of an option"): a subclass
// with its features, and an option of another choice of a class, such as a Fighting Style. An SRD option has the text of
// the SRD record, and an option of a pack has the text of its stored record. This is the only module that finds these
// texts: a view gets them as OptionText and SubclassText, and does not read the records itself. An eldritch invocation
// has its prerequisite too (ORC-606). The Summary of a level up reads the texts of the feats and of the features of the
// class here too (ORC-609), and the Compendium the features of an SRD class.

import { tag } from "@orc-alchemy/engine/2014/stored";
import type { BuilderSelection } from "../engine/builder.ts";
import { CLASS_TYPE, type ClassFeatureRow, SUBCLASS_TYPE, subclassDescription } from "../engine/class-detail.ts";
import { FEAT_TYPE, maps, plainText } from "../engine/content.ts";
import { optionOrigin } from "../engine/custom.ts";
import {
  type ClassRecord2014,
  type Content,
  type ContentType,
  engine2014,
  type StoredMap,
  type StoredPlugin,
  type SubclassRecord2014,
} from "../engine/engine-2014.ts";
import { type Block, blocksText, drawnName, headingOf, markdownBlocks, type PartRange, partRange, plainName } from "./markdown-blocks.ts";

/** A text to show: the blocks of an SRD text, or a plain text with no marks: that of a pack or of the sheet. */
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

/** A feature in the text of an SRD class or subclass. `level` is the level at which the class gets it. */
export interface SrdFeature {
  name: string;
  level: number;
  text: Block[];
}

/** The SRD text of a class: its features, and its subclasses with their features. */
export interface SrdClassText {
  /** The name of the subclass choice, such as "Primal Path". */
  subclassTitle?: string;
  features: readonly SrdFeature[];
  subclasses: readonly { key: string; features: readonly SrdFeature[] }[];
}

/** The features that the SRD text of a class or a subclass lists, in the order of the text. */
export const srdTextFeatures = (record: ClassRecord2014 | SubclassRecord2014): SrdFeature[] =>
  engine2014()
    .classTextFeatures(record)
    .map(({ name, level, text }) => ({ name: drawnName(name), level, text: markdownBlocks(text) }));

const classTexts = new Map<string, SrdClassText | null>();

/** The SRD text of the class with the key; null for a class that is not in the SRD. The text is made one time. */
export function srdClassText(classKey: string): SrdClassText | null {
  let text = classTexts.get(classKey);
  if (text === undefined) {
    const { getRecord, listRecords } = engine2014();
    const record = getRecord("classes", classKey);
    const subclasses = listRecords("subclasses").flatMap(({ record: subclass }) => (subclass.classKey === classKey ? [subclass] : []));
    text = record
      ? {
          subclassTitle: record.subclassTitle,
          features: srdTextFeatures(record),
          subclasses: subclasses.map((subclass) => ({ key: subclass.key, features: srdTextFeatures(subclass) })),
        }
      : null;
    classTexts.set(classKey, text);
  }
  return text;
}

/** The part of a feature of the class, or of one of its subclasses, under the name (partRange). The first feature that has the name counts. */
function srdFeaturePart(srd: SrdClassText, name: string, startOf: (block: Block) => string | undefined): Block[] | undefined {
  for (const { text } of [...srd.features, ...srd.subclasses.flatMap((s) => s.features)]) {
    const range = partRange(text, name, startOf);
    if (range) return text.slice(range.from, range.to);
  }
  return undefined;
}

/**
 * The text of the SRD feature of the class with the name, from the class or one of its subclasses, or else the part
 * of a feature under a heading with the name, as Sorcery Points in Font of Magic; "" with none. The resources of a
 * class in a subclass form show it (ORC-477).
 */
export function srdFeatureText(srd: SrdClassText | null, name: string): string {
  if (srd === null) return "";
  const feature = [...srd.features, ...srd.subclasses.flatMap((s) => s.features)].find((f) => plainName(f.name) === plainName(name));
  return blocksText(feature?.text ?? srdFeaturePart(srd, name, headingOf)?.slice(1) ?? []);
}

/** Where the texts come from: the loaded packs, the custom content of the character, and the SRD text of the class. */
export interface TextSources {
  homebrew: Content["homebrew"];
  custom: StoredPlugin | undefined;
  /** What srdClassText gives. */
  srd: SrdClassText | null;
}

const SELECTION_TYPE: ContentType = "orcpub.dnd.e5/selections";
const BOON_TYPE: ContentType = "orcpub.dnd.e5/boons";
/** The key of the choice of the warlock whose options can be boons of a pack. */
const PACT_BOON = "pact-boon";

type Rec = StoredMap;

const field = (record: Rec, name: string) => plainText(record[tag(name)])?.trim() ?? "";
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
function featureRows(features: readonly { name: string; level?: number }[]): ClassFeatureRow[] {
  const levels = new Map<number, string[]>();
  for (const { name, level } of features) if (level !== undefined) levels.set(level, [...(levels.get(level) ?? []), name]);
  return [...levels].map(([level, names]) => ({ level, names }));
}

/** The text of the subclass with the key; undefined when neither a pack nor the SRD has it. */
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

/** The sentence of the subclass, or the text that the pack gives for it; undefined with none. The sentence of an SRD subclass is not in its record. */
export function subclassSentence(sources: TextSources, key: string): OptionText | undefined {
  return packText(subclassText(sources, key)?.description ?? subclassDescription(key));
}

/** The name that starts the part of an option in the text of a feature: a small heading or a bold lead. */
const startOf = (block: Block): string | undefined =>
  typeof block !== "object" ? undefined : "heading" in block ? block.heading : "lead" in block ? block.lead : undefined;

/**
 * The part of a class feature about the option with the name, such as Archery in Fighting Style, without that name. A
 * pact boon has its rules, which come first, and not the notes on its look later in the same feature.
 */
function srdOptionBlocks(srd: SrdClassText, name: string): Block[] | undefined {
  const part = srdFeaturePart(srd, name, startOf);
  return part && withoutName(part);
}

/** The name that the SRD text gives the option of a class choice: "Two-Weapon Fighting" for the "Two Weapon Fighting" of the engine. */
export function srdOptionName(srd: SrdClassText, name: string): string | undefined {
  const [start] = srdFeaturePart(srd, name, startOf) ?? [];
  return start && startOf(start)?.replace(/\.$/, "");
}

/** The blocks of a part without the name that starts it. */
function withoutName([start, ...rest]: Block[]): Block[] {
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

/** True for a choice that a pack record made. */
export const isPackChoice = (sources: TextSources, choice: OptionChoice) => packOptions(sources, choice) !== undefined;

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

export interface InvocationText {
  /** What it requires, such as "5th level". Undefined with none, and for a pack, whose record has no prerequisite. */
  prerequisite?: OptionText;
  text?: OptionText;
}

/** The text of the eldritch invocation with the key; undefined when neither a pack nor the SRD has it. */
export function invocationText({ homebrew, custom }: Omit<TextSources, "srd">, key: string): InvocationText | undefined {
  const origin = optionOrigin(homebrew, custom, INVOCATION_TYPE, key);
  if (origin.from !== "built-in") return { text: packText(field(origin.item, "description")) };
  const srd = engine2014().getRecord("invocations", key);
  if (srd === undefined) return undefined;
  const { prerequisiteText, blocks = [] } = srd;
  return { prerequisite: prerequisiteText === undefined ? undefined : { from: "srd", blocks: [prerequisiteText] }, text: { from: "srd", blocks } };
}

/** The text of the feat with the key, without its facts; undefined for a feat with no text. */
export function featText({ homebrew, custom }: Omit<TextSources, "srd">, key: string): OptionText | undefined {
  const origin = optionOrigin(homebrew, custom, FEAT_TYPE, key);
  if (origin.from !== "built-in") return packText(field(origin.item, "description"));
  const srd = engine2014().getRecord("feats", key);
  return srd && { from: "srd", blocks: srd.blocks ?? [] };
}

/** The SRD features of a class and of the subclass of a character. */
export interface SrdFeatures {
  ofClass: readonly SrdFeature[];
  ofSubclass: readonly SrdFeature[];
}

/** The SRD features of the class and the subclass with these keys. A class or a subclass of a pack has none, also with the key of an SRD one. */
export function srdFeatures({ homebrew, custom, srd }: TextSources, classKey: string, subclassKey: string | undefined): SrdFeatures {
  const isBuiltIn = (type: ContentType, key: string) => optionOrigin(homebrew, custom, type, key).from === "built-in";
  const subclass = srd?.subclasses.find(({ key }) => key === subclassKey);
  return {
    ofClass: srd !== null && isBuiltIn(CLASS_TYPE, classKey) ? srd.features : [],
    ofSubclass: subclass !== undefined && isBuiltIn(SUBCLASS_TYPE, subclass.key) ? subclass.features : [],
  };
}

/** Where the SRD has the text of a feature of the sheet: a feature, or a part of one. */
export interface SrdPlace {
  feature: SrdFeature;
  part?: PartRange;
}

/**
 * Where the SRD has the text of the feature that the engine gives this name. The engine makes a feature of its own from
 * a part of an SRD feature, as Flurry of Blows in Ki, and names some of them after both: "Channel Divinity: Sacred
 * Weapon". A name of this form with no part of its own, as "Empty Body: Invisibility", is the feature before the colon.
 */
export function srdPlace(features: readonly SrdFeature[], name: string): SrdPlace | undefined {
  const named = (wanted: string) => features.find((feature) => plainName(feature.name) === plainName(wanted));
  const partOf = (wanted: string, start: (block: Block) => string | undefined): SrdPlace | undefined => {
    for (const feature of features) {
      const part = partRange(feature.text, wanted, start);
      if (part) return { feature, part };
    }
    return undefined;
  };
  const whole = named(name);
  if (whole) return { feature: whole };
  const [parent, option] = name.split(": ");
  const part = partOf(name, headingOf) ?? (option === undefined ? undefined : partOf(option, startOf));
  if (part || option === undefined) return part;
  const feature = named(parent);
  return feature && { feature };
}

/** The text at the place. `without` has the parts of the feature that show under their own names. */
export function placeText({ feature, part }: SrdPlace, without: readonly PartRange[] = []): OptionText {
  if (part) return { from: "srd", blocks: withoutName(feature.text.slice(part.from, part.to)) };
  return { from: "srd", blocks: feature.text.filter((_, i) => !without.some(({ from, to }) => i >= from && i < to)) };
}
