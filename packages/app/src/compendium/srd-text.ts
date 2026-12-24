// The SRD text of the Compendium entries (ORC-392, docs/design/compendium.md "The SRD text in the app"): the shape of
// the items in the text files of srd/, and the loader of each file. A file loads only when an entry needs it.

import type { LevelTable } from "../engine/class-detail.ts";
import type { TraitTextOf } from "../engine/origin-detail.ts";

/**
 * A marked link, `[[<type word>:<key>|<text>]]`, with the three as its groups. The entry text reader draws the marks;
 * the test of the marks and the script that proposes them find them with this pattern also.
 */
export const MARKED_LINK = /\[\[([^:|\]]+):([^|\]]+)\|(.+?)\]\]/g;

/**
 * One block of a text: a paragraph, a paragraph with a bold lead, a list, a table or a small heading. A string can hold
 * the marks `_italic_` and `[[<type word>:<key>|<text>]]`. Only the entry text reader (EntryText.tsx) draws the marks.
 */
export type Block = string | { lead: string; text: string } | { list: string[] } | { table: { columns: string[]; rows: string[][] } } | { heading: string };

/** A lead ends with a period, unless it has its own end mark, such as "Hit Dice:" or "Spell save DC =". */
export const leadText = (lead: string) => (/[.:!?=]$/.test(lead) ? lead : `${lead}.`);

/** A string of a block without its marks: the text of each marked link, and italic text as plain text. */
const unmarked = (text: string) => text.replace(MARKED_LINK, "$3").replace(/_(.+?)_/g, "$1");

/**
 * The blocks as one plain text, for a place that draws no blocks, such as the traits of an SRD subrace in the builder
 * (ORC-435): each paragraph, a lead with its text, and the items of a list, without the marks. A table and a heading
 * are left out.
 */
export function blocksText(blocks: readonly Block[]): string {
  return blocks
    .flatMap((block) => {
      if (typeof block === "string") return [unmarked(block)];
      if ("lead" in block) return [`${unmarked(leadText(block.lead))} ${unmarked(block.text)}`];
      if ("list" in block) return block.list.map(unmarked);
      return [];
    })
    .join(" ");
}

/** A name to look up. The engine, a record and the SRD text can differ in the apostrophe, the hyphen, and the period after a lead. */
export const plainName = (name: string) => name.replace(/\.$/, "").replaceAll("\u2019", "'").replaceAll("-", " ").toLowerCase();

/** The name in a small heading. */
export const headingOf = (block: Block) => (typeof block === "object" && "heading" in block ? block.heading : undefined);

/** Where a part of a text is: its first block, and the block after its last one. */
export interface PartRange {
  from: number;
  to: number;
}

/** The part of the text under the name: from the block that `startOf` gives the name for, to the next one that it gives a name for. */
export function partRange(text: readonly Block[], name: string, startOf: (block: Block) => string | undefined): PartRange | undefined {
  const from = text.findIndex((block) => plainName(startOf(block) ?? "") === plainName(name));
  if (from < 0) return undefined;
  const next = text.findIndex((block, i) => i > from && startOf(block) !== undefined);
  return { from, to: next < 0 ? text.length : next };
}

/** The part of a feature of the class, or of one of its subclasses, under the name (partRange). The first feature that has the name counts. */
export function srdFeaturePart(srd: SrdClass, name: string, startOf: (block: Block) => string | undefined): Block[] | undefined {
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
export function srdFeatureText(srd: SrdClass | undefined, name: string): string {
  if (srd === undefined) return "";
  const feature = [...srd.features, ...srd.subclasses.flatMap((s) => s.features)].find((f) => f.name === name);
  return blocksText(feature?.text ?? srdFeaturePart(srd, name, headingOf)?.slice(1) ?? []);
}

/** A trait of a race, or the feature of a background: its name and its text. */
export interface SrdTrait {
  name: string;
  text: Block[];
}

/**
 * A subrace, in the file of the races, inside its race. `race` is the key of the race. The facts are only the facts
 * that differ from the race.
 */
export interface SrdSubrace {
  key: string;
  name: string;
  race: string;
  description: Block[];
  facts: { abilityScores?: string; size?: string; speed?: string; darkvision?: string };
  traits: SrdTrait[];
}

/**
 * A race. The value of a fact is the SRD text of the trait of that name, with no lead, so that the traits do not
 * repeat the facts. A race with no darkvision has no `darkvision` fact.
 */
export interface SrdRace {
  key: string;
  name: string;
  description: Block[];
  facts: { abilityScores: string; size: string; speed: string; darkvision?: string; languages: string };
  traits: SrdTrait[];
  subraces: SrdSubrace[];
}

/**
 * The SRD text of each trait of the race and of its subrace with the name, as one plain text by the name of the trait,
 * with Darkvision from the darkvision fact. The race panel of the builder shows it for an SRD race (ORC-503).
 */
export function srdTraitTexts(race: SrdRace, subrace?: string): TraitTextOf {
  const traits = [...race.traits, ...(race.subraces.find((s) => s.name === subrace)?.traits ?? [])];
  const texts = new Map(traits.map((t) => [plainName(t.name), blocksText(t.text)]));
  if (race.facts.darkvision) texts.set(plainName("Darkvision"), race.facts.darkvision);
  return (name) => texts.get(plainName(name));
}

/** A background. The SRD background has no tool proficiencies, so it has no `tools` fact. */
export interface SrdBackground {
  key: string;
  name: string;
  description: Block[];
  facts: { skills: string; tools?: string; languages?: string; equipment: string };
  feature: SrdTrait;
  /** The text of "Suggested Characteristics" and its tables. */
  characteristics: Block[];
}

/** A feat. */
export interface SrdFeat {
  key: string;
  name: string;
  prerequisite: string;
  description: Block[];
}

/** An eldritch invocation (ORC-398). An invocation with no prerequisite has no `prerequisite`. */
export interface SrdInvocation {
  key: string;
  name: string;
  prerequisite?: string;
  description: Block[];
}

/** A feature of a class or a subclass. `level` is the level at which the class gets it. */
export interface SrdFeature {
  name: string;
  level?: number;
  text: Block[];
}

/** A subclass, in the file of its class. `class` is the key of the class. */
export interface SrdSubclass {
  key: string;
  name: string;
  class: string;
  description: Block[];
  features: SrdFeature[];
}

/**
 * A class and its subclass (ORC-396). SRD 5.1 has no description of a class, so the item has none. The level table has
 * the columns of the SRD table in the SRD order and 20 rows; a cell with no value is a dash. `subclassTitle` is the
 * name of the subclass choice, such as "Primal Path", and `subclassesText` is the SRD text about the choice, when the
 * SRD has one.
 */
export interface SrdClass {
  key: string;
  name: string;
  facts: { hitDie: string; hitPointsAtLevel1: string };
  /** `armorAndWeapons` holds the SRD lines Armor, Weapons and Tools, each as a paragraph with a lead. */
  proficiencies: { savingThrows: string; armorAndWeapons: Block[]; skills: string; startingEquipment: Block[] };
  table: LevelTable;
  features: SrdFeature[];
  subclassTitle: string;
  subclassesText?: Block[];
  subclasses: SrdSubclass[];
}

/** An item with a name and a text: an armor, a weapon property, or the special text of a weapon (ORC-555). */
export interface SrdItemText {
  key: string;
  name: string;
  text: Block[];
}

/** A group of gear, such as "Musical Instrument": the SRD paragraph that each item of the group shows. */
export interface SrdGearGroup {
  key: string;
  name: string;
  text: Block[];
}

/**
 * A gear item, by its engine key. An item has its own `text`, or the key of its `group`, or neither: an item with only
 * facts. `name` is the name in the SRD text: the lead of its paragraph, or the name of its table row. An item of a group
 * has no name; the group has the SRD name.
 */
export interface SrdGearItem {
  key: string;
  name?: string;
  text?: Block[];
  group?: string;
}

/** gear.json: the groups and the items. */
export interface SrdGear {
  groups: SrdGearGroup[];
  items: SrdGearItem[];
}

/** weapon-properties.json: the text of each property, and the special text of the Lance and the Net. */
export interface SrdWeaponProperties {
  properties: SrdItemText[];
  special: SrdItemText[];
}

/** The content of each text file. */
export interface SrdTextFiles {
  races: SrdRace[];
  backgrounds: SrdBackground[];
  feats: SrdFeat[];
  invocations: SrdInvocation[];
  gear: SrdGear;
  armor: SrdItemText[];
  "weapon-properties": SrdWeaponProperties;
}

// One import for each file, with its literal path, so that the bundler makes a chunk for each.
const IMPORTS: Record<keyof SrdTextFiles, () => Promise<{ default: unknown }>> = {
  races: () => import("./srd/races.json"),
  backgrounds: () => import("./srd/backgrounds.json"),
  feats: () => import("./srd/feats.json"),
  invocations: () => import("./srd/invocations.json"),
  gear: () => import("./srd/gear.json"),
  armor: () => import("./srd/armor.json"),
  "weapon-properties": () => import("./srd/weapon-properties.json"),
};

// One import for each class, for the same reason. A class entry loads only the file of its class.
const CLASS_IMPORTS: Record<string, () => Promise<{ default: unknown }>> = {
  barbarian: () => import("./srd/classes/barbarian.json"),
  bard: () => import("./srd/classes/bard.json"),
  cleric: () => import("./srd/classes/cleric.json"),
  druid: () => import("./srd/classes/druid.json"),
  fighter: () => import("./srd/classes/fighter.json"),
  monk: () => import("./srd/classes/monk.json"),
  paladin: () => import("./srd/classes/paladin.json"),
  ranger: () => import("./srd/classes/ranger.json"),
  rogue: () => import("./srd/classes/rogue.json"),
  sorcerer: () => import("./srd/classes/sorcerer.json"),
  warlock: () => import("./srd/classes/warlock.json"),
  wizard: () => import("./srd/classes/wizard.json"),
};

/** The keys of the SRD classes that have a text file. */
export const SRD_CLASS_KEYS = Object.keys(CLASS_IMPORTS);

const loads = new Map<string, Promise<unknown>>();

/** The content of a file. It loads once, as a chunk of its own. After a load that fails, the next call tries again. */
function load(id: string, importer: () => Promise<{ default: unknown }>): Promise<unknown> {
  let loading = loads.get(id);
  if (loading === undefined) {
    loading = importer().then(
      (mod) => mod.default,
      (error) => {
        loads.delete(id);
        throw error;
      },
    );
    loads.set(id, loading);
  }
  return loading;
}

/** The items of an SRD text file. */
export const loadSrdText = <F extends keyof SrdTextFiles>(file: F): Promise<SrdTextFiles[F]> => load(file, IMPORTS[file]) as Promise<SrdTextFiles[F]>;

/** The SRD class with the key, with its subclass, or undefined when the SRD has no such class. */
export const loadSrdClass = (key: string): Promise<SrdClass | undefined> =>
  Object.hasOwn(CLASS_IMPORTS, key) ? (load(`classes/${key}`, CLASS_IMPORTS[key]) as Promise<SrdClass>) : Promise.resolve(undefined);
