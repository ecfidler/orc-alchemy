// The converter of stored .orcbrew packs to content packs of the 2014
// engine. It runs when the packs load, and the stored packs stay as they
// are.
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest" and
// "`.orcbrew` pipeline, conflict settlement, and static validation").

import { CURRENT_VERSION, FORMAT } from "../../format/schema.ts";
import { type AnyRecord2014, type Pack2014, RECORD_TYPES_2014, type RecordType2014, SRD51_MONSTERS_PACK, SRD51_PACK } from "../../format/srd51-schema.ts";
import { getBuiltIn2014 } from "../../rules2014/built-in.ts";
import type { Content2014 } from "../../rules2014/content.ts";
import { CONTENT_TYPES, type ContentType, disabledInFile, KEYED_BY_NAME, optionKeyOf } from "../content.ts";
import { plainKey } from "../display.ts";
import { knownContent } from "../known-srd51.ts";
import { checkHomebrew } from "../references.ts";
import { type Homebrew, isStoredMap, type StoredPlugin, type StoredValue, tag, untag } from "../stored.ts";
import { convertBackground } from "./backgrounds.ts";
import { convertClass } from "./classes.ts";
import { type ConvertContext, contextOf } from "./context.ts";
import { withOriginal } from "./copies.ts";
import { asKey, asText, type ConvertIssue, type PackItem, report } from "./item.ts";
import { convertMonster } from "./monsters.ts";
import { convertFeat, convertRace, convertSubrace } from "./origins.ts";
import { convertLanguage, convertSpell, convertWarlockOption } from "./spells.ts";
import { convertSubclass } from "./subclasses.ts";

/** A stored .orcbrew pack, as `packs` and `characterCustom` of the 2014 options take it. */
export interface OrcbrewPack2014 {
  format: "orcbrew";
  name: string;
  plugin: StoredPlugin;
}

/** A homebrew pack of the 2014 options: a content pack, or a stored .orcbrew pack. */
export type HomebrewPack2014 = Pack2014 | OrcbrewPack2014;

export const isStoredPack = (pack: HomebrewPack2014): pack is OrcbrewPack2014 => pack?.format === "orcbrew";

/** The content packs of homebrew packs, and what the converter could not read. */
export interface ConvertedHomebrew {
  /**
   * One pack for each enabled pack, in the same order. A stored pack has its name as its id, with a number when another
   * pack has that id. A content pack is the same object.
   */
  packs: Pack2014[];
  characterCustom?: Pack2014;
  issues: ConvertIssue[];
}

/** Options for convertHomebrew. */
export interface ConvertOptions {
  /** The custom content of the character, which converts with the packs. */
  characterCustom?: HomebrewPack2014;
}

/** How the items of a content type become records of a list. */
interface Converter {
  list: RecordType2014;
  convert(item: PackItem, context: ConvertContext): AnyRecord2014 | undefined;
}

/**
 * The converter of each content type that has records of its own. The engine
 * has no encounters. The selections are in the context, for the levels of the
 * classes and subclasses.
 */
const CONVERTERS: Partial<Record<ContentType, Converter>> = {
  "orcpub.dnd.e5/spells": { list: "spells", convert: convertSpell },
  "orcpub.dnd.e5/monsters": { list: "monsters", convert: convertMonster },
  "orcpub.dnd.e5/backgrounds": { list: "backgrounds", convert: convertBackground },
  "orcpub.dnd.e5/races": { list: "races", convert: convertRace },
  "orcpub.dnd.e5/subraces": { list: "subraces", convert: convertSubrace },
  "orcpub.dnd.e5/classes": { list: "classes", convert: convertClass },
  "orcpub.dnd.e5/subclasses": { list: "subclasses", convert: convertSubclass },
  "orcpub.dnd.e5/invocations": { list: "invocations", convert: convertWarlockOption },
  "orcpub.dnd.e5/boons": { list: "boons", convert: convertWarlockOption },
  "orcpub.dnd.e5/feats": { list: "feats", convert: convertFeat },
  "orcpub.dnd.e5/languages": { list: "languages", convert: convertLanguage },
};

/** The pack and the content type of an item. */
type ItemPlace = Pick<PackItem, "pack" | "packName" | "type" | "issues">;

/** A pack with its enabled items. */
interface Source {
  id: string;
  items: PackItem[];
}

/** An id that the engine takes: not empty, not the id of a built-in pack, and not one that another pack has. */
function packId(name: string, taken: Set<string>): string {
  const base = name.trim() === "" ? "Unnamed Content" : name;
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base} ${n}`;
  taken.add(id);
  return id;
}

/** An enabled item, or undefined for one that is off, that is not a map, or that has no key. */
function readItem(place: ItemPlace, tagged: string, data: StoredValue): PackItem | undefined {
  if (disabledInFile(data)) return undefined;
  const storedKey = plainKey(tagged);
  const unnamed = { ...place, storedKey, name: storedKey };
  if (!isStoredMap(data)) {
    report(unnamed, [], "is not a map, and the engine leaves it out");
    return undefined;
  }
  const key = asKey(optionKeyOf(place.type, data, tagged));
  if (key === undefined) report(unnamed, [], "has no key that the engine can use, and the engine leaves it out");
  return key === undefined ? undefined : { ...place, storedKey, key, name: asText(data["~:name"]) ?? key, data };
}

/**
 * The enabled items of a content type. Of two items with the same option key, the last one counts, as in the old
 * engine. Two races can each have a subrace with the same key, and two classes a subclass.
 */
function readItems(place: ItemPlace, stored: StoredValue): PackItem[] {
  if (stored === null) return [];
  if (!isStoredMap(stored)) {
    report({ ...place, storedKey: place.type, name: place.type }, [], "is not a map of items, and the engine leaves it out");
    return [];
  }
  const byKey = new Map<string, PackItem>();
  for (const [tagged, data] of Object.entries(stored)) {
    const item = readItem(place, tagged, data);
    if (item === undefined) continue;
    const identity = `${untag(item.data["~:race"] ?? item.data["~:class"])}/${item.key}`;
    const other = byKey.get(identity);
    if (other) {
      report(item, [], `has the key "${item.key}", as "${other.name}" before it in the pack, and takes its place`, {
        kind: "duplicate-key",
        reference: item.key,
      });
    }
    byKey.set(identity, item);
  }
  return [...byKey.values()];
}

/** The enabled items of a pack. */
const itemsOf = ({ id, name, plugin }: OrcbrewPack2014 & { id: string }, issues: ConvertIssue[]): PackItem[] =>
  isStoredMap(plugin) ? CONTENT_TYPES.flatMap(({ type }) => readItems({ pack: id, packName: name, type, issues }, plugin[tag(type)] ?? null)) : [];

/** A content pack with no records. */
export function emptyPack({ id }: { id: string }): Pack2014 {
  const lists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []])) as unknown as { [T in RecordType2014]: Pack2014[T] };
  return { format: FORMAT, version: CURRENT_VERSION, rules: "2014", pack: { id, name: id }, ...lists, exhaustionLevels: [], deathSaveRules: [] };
}

/** The record of an item, or undefined when the item cannot be one. */
function convertItem(item: PackItem, { convert }: Converter, context: ConvertContext): AnyRecord2014 | undefined {
  let record: AnyRecord2014 | undefined;
  try {
    record = withOriginal(item, convert(item, context), context, convert);
  } catch (error) {
    report(item, [], `does not convert: ${error instanceof Error ? error.message : String(error)}`);
  }
  const storedKey = asKey(item.data["~:key"]) ?? item.storedKey;
  return record && KEYED_BY_NAME.has(item.type) && storedKey !== item.key ? { ...record, storedKey } : record;
}

function convertPack(source: Source, context: ConvertContext): Pack2014 {
  const pack = emptyPack(source);
  for (const item of source.items) {
    const converter = CONVERTERS[item.type];
    const record = converter && convertItem(item, converter, context);
    if (converter && record) (pack[converter.list] as AnyRecord2014[]).push(record);
  }
  return pack;
}

/** The references of the packs that no loaded content has. */
function danglingReferences(packs: readonly (OrcbrewPack2014 & { id: string })[], content: Content2014): ConvertIssue[] {
  const homebrew: Homebrew = Object.fromEntries(packs.map(({ id, plugin }) => [id, plugin]));
  return checkHomebrew(homebrew, knownContent(content));
}

/**
 * The content packs of homebrew packs. The stored .orcbrew packs convert together, because
 * an item of one can use the content of another, and a content pack stays as it is. A pack or an item that
 * `:disabled?` turns off is left out. The converter does not change its input,
 * and it does not throw for bad content: it leaves out a value that it cannot
 * read, with an issue, and the rest of the item loads. In the browser, await
 * loadSrd51() before the call.
 */
export function convertHomebrew(packs: readonly HomebrewPack2014[], options: ConvertOptions = {}): ConvertedHomebrew {
  const issues: ConvertIssue[] = [];
  const isOn = (pack: HomebrewPack2014) => !isStoredPack(pack) || !disabledInFile(pack.plugin);
  const custom = options.characterCustom && isOn(options.characterCustom) ? [options.characterCustom] : [];
  const enabled = [...packs.filter(isOn), ...custom];
  const taken = new Set<string>([SRD51_PACK, SRD51_MONSTERS_PACK, ...packs.flatMap((pack) => (isStoredPack(pack) ? [] : [pack?.pack?.id]))]);
  const named = enabled.map((pack) => (isStoredPack(pack) ? { ...pack, id: packId(pack.name, taken) } : pack));
  const stored = named.filter((pack) => isStoredPack(pack));
  const sources = new Map(stored.map((pack) => [pack, { id: pack.id, items: itemsOf(pack, issues) }]));
  // An item of a stored pack can name a record of a content pack too.
  const content = { packs: [...getBuiltIn2014().packs, ...enabled.filter((pack) => !isStoredPack(pack))] };
  const context = contextOf(
    [...sources.values()].flatMap(({ items }) => items),
    content,
  );
  const converted = named.map((pack) => (isStoredPack(pack) ? convertPack(sources.get(pack) as Source, context) : pack));
  return {
    packs: converted.slice(0, converted.length - custom.length),
    ...(custom.length > 0 ? { characterCustom: converted.at(-1) } : {}),
    issues: [...issues, ...danglingReferences(stored, content)],
  };
}
