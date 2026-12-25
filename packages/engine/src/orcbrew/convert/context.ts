// What the converter knows of all packs together: the spells of every pack
// and of the content, and the selections that the class levels use.
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest" and
// "`.orcbrew` pipeline, conflict settlement, and static validation").

import { nameToKey } from "../../core/template.ts";
import type { AnyRecord2014, RecordType2014 } from "../../format/srd51-schema.ts";
import { getBuiltIn2014 } from "../../rules2014/built-in.ts";
import type { Ability2014 } from "../../rules2014/constants.ts";
import { type Content2014, findRecord2014, recordsOf2014 } from "../../rules2014/content.ts";
import { unqualify } from "../content.ts";
import { readProgression, readSpellAbility, subclassPlace } from "./classes.ts";
import { asInt, asKey, asText, keysAt, mapsAt, type PackItem } from "./item.ts";

/** A selection of a pack, which the levels of a class or subclass can offer. */
export interface SelectionChoices2014 {
  key: string;
  name: string;
  /** Each option with the key of its name (Contract C3). */
  options: { key: string; name: string; text: string }[];
}

/** A spell of the SRD or of a pack: its level, and each class that has it on its list. */
export interface KnownSpell {
  level: number | undefined;
  classes: ReadonlySet<string>;
}

/** What a subclass must know of its class. */
export interface KnownClass {
  subclassLevel: number | undefined;
  /** The spellcasting ability of a class that casts spells. */
  ability: Ability2014 | undefined;
}

/** The content that the items of each pack can use. */
export interface ConvertContext {
  /** The built-in content: the lists of weapons, tools and skills. */
  srd: Content2014;
  spells: ReadonlyMap<string, KnownSpell>;
  selections: ReadonlyMap<string, SelectionChoices2014>;
  classes: ReadonlyMap<string, KnownClass>;
  /** The original of an item that is a copy (`COPY_OF`), or undefined for another item. */
  originalOf(item: PackItem): Original | undefined;
}

/** The key of a copy that names its original: `{:orc-alchemy.content/copy-of :elf}`. */
export const COPY_OF = "~:orc-alchemy.content/copy-of";

/** The key of a copy that names the pack of its original. The copy of an option of the content has none. */
export const COPY_OF_PACK = "~:orc-alchemy.content/copy-of-pack";

/** What a copy comes from: the key, and the record of a content pack. A stored item has none, because the copy has each of its fields. */
export interface Original {
  key: string;
  record?: AnyRecord2014;
}

/**
 * The first original of a copy: the original of a copy is its original too. For an original of a stored pack
 * (`COPY_OF_PACK`), only the key: with that pack off, a record of another source with the key is not the original.
 */
function findOriginal(items: readonly PackItem[], content: Content2014, copy: PackItem): Original | undefined {
  const seen = new Set<string>([copy.key]);
  let key = asKey(copy.data[COPY_OF]);
  if (key !== undefined && copy.data[COPY_OF_PACK] !== undefined) return { key };
  while (key !== undefined && !seen.has(key)) {
    seen.add(key);
    const named = key;
    const item = items.findLast((other) => other.type === copy.type && other.key === named);
    const next = asKey(item?.data[COPY_OF]);
    if (next === undefined) return { key, record: item ? undefined : findRecord2014(content, unqualify(copy.type) as RecordType2014, key) };
    key = next;
  }
  return undefined;
}

const SPELLS = "orcpub.dnd.e5/spells";
const SELECTIONS = "orcpub.dnd.e5/selections";
const CLASSES = "orcpub.dnd.e5/classes";

/** The classes that have a spell of a pack on their lists. A key that cannot be one gives an issue. */
const spellListsOf = (item: PackItem): string[] => keysAt(item, ["~:spell-lists"], "on", "a class key", asKey);

/**
 * The spells by key. A pack that has the spell of another pack or of the content
 * adds classes to the lists of the spell, and the last level counts, as in
 * the old engine.
 */
function spellsOf(items: readonly PackItem[], content: Content2014): Map<string, KnownSpell> {
  const spells = new Map<string, KnownSpell>(
    recordsOf2014(content, "spells").map(({ key, record }) => [key, { level: record.level, classes: new Set(record.classes) }]),
  );
  for (const item of items) {
    if (item.type !== SPELLS) continue;
    const classes = new Set([...(spells.get(item.key)?.classes ?? []), ...spellListsOf(item)]);
    spells.set(item.key, { level: asInt(item.data["~:level"]), classes });
  }
  return spells;
}

/** The selection of a pack item of the type "orcpub.dnd.e5/selections". An option without a name gives an issue. */
export function selectionChoices(item: PackItem): SelectionChoices2014 {
  const options = new Map<string, SelectionChoices2014["options"][number]>();
  mapsAt(item, ["~:options"]).forEach(({ value }, i) => {
    const name = asText(value["~:name"]) ?? `[Option ${i + 1}]`;
    const key = nameToKey(name);
    options.set(key, { key, name, text: asText(value["~:description"]) ?? "" });
  });
  return { key: item.key, name: item.name, options: [...options.values()] };
}

/** The classes by key. The last stored pack with a key counts, and then the content. */
function classesOf(items: readonly PackItem[], content: Content2014): Map<string, KnownClass> {
  const classes = new Map<string, KnownClass>(
    recordsOf2014(content, "classes").map(({ key, record }) => [key, { subclassLevel: record.subclassLevel, ability: record.spellcasting?.ability }]),
  );
  for (const item of items) {
    if (item.type !== CLASSES) continue;
    // The converter of the class reports the values that it cannot read.
    const quiet = { ...item, issues: [] };
    classes.set(item.key, { subclassLevel: subclassPlace(quiet).subclassLevel, ability: readProgression(quiet) && readSpellAbility(quiet) });
  }
  return classes;
}

/**
 * The context for the items of all stored packs, in the order of the packs:
 * the last one with a key counts. `content` has the records that need no
 * conversion: the SRD and the content packs.
 */
export function contextOf(items: readonly PackItem[], content: Content2014): ConvertContext {
  const selections = items.filter(({ type }) => type === SELECTIONS).map((item) => [item.key, selectionChoices(item)] as const);
  return {
    srd: getBuiltIn2014(),
    spells: spellsOf(items, content),
    selections: new Map(selections),
    classes: classesOf(items, content),
    originalOf: (item) => findOriginal(items, content, item),
  };
}
