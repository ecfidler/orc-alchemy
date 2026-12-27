// The validators of the homebrew records against the recorded answers of
// the compiled 2014 engine: each item of each fixture pack, and broken
// copies of it.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { describe, expect, it } from "vitest";
import { type ContentType, packEntries } from "./content.ts";
import { parseOrcbrew } from "./index.ts";
import { validate } from "./record-validators.ts";
import { recordedOracle } from "./recorded-oracle.ts";
import { readServerEdn } from "./server-edn.ts";
import type { StoredMap, StoredValue } from "./stored.ts";
import { bySortedText, CUSTOM_ITEMS_EDN, FIXTURES, HAS_PRIVATE, PRIVATE, read, sorted } from "./testing.ts";

type Type = keyof typeof validate;
type AnyValidation = { ok: boolean; problems: { path: (string | number)[]; reason: string }[]; item: object };

const TYPES: Readonly<Record<ContentType, Type>> = {
  "orcpub.dnd.e5/spells": "spell",
  "orcpub.dnd.e5/monsters": "monster",
  "orcpub.dnd.e5/encounters": "encounter",
  "orcpub.dnd.e5/backgrounds": "background",
  "orcpub.dnd.e5/races": "race",
  "orcpub.dnd.e5/subraces": "subrace",
  "orcpub.dnd.e5/classes": "class",
  "orcpub.dnd.e5/subclasses": "subclass",
  "orcpub.dnd.e5/invocations": "invocation",
  "orcpub.dnd.e5/boons": "boon",
  "orcpub.dnd.e5/feats": "feat",
  "orcpub.dnd.e5/languages": "language",
  "orcpub.dnd.e5/selections": "selection",
};

const answer = recordedOracle("record-validators");
const ours = (type: Type, item: StoredMap): AnyValidation => validate[type](item);

/**
 * The result of a validator for a record: whether it is valid, and if there are any, its problems and the fields that the
 * validator changes or removes. A Clojure map with more than 8 keys has no order, so the order of the problems can differ.
 */
function resultOf(type: Type, record: StoredMap) {
  const { ok, problems, item } = ours(type, record);
  const [before, after] = [sorted(record), sorted(item)] as [StoredMap, StoredMap];
  const changed = Object.entries(after).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(before[field]));
  const removed = Object.keys(before).filter((field) => !(field in after));
  return {
    ok,
    ...(problems.length > 0 && { problems: bySortedText(problems.map(({ path, reason }) => [...path, reason])).map((text) => JSON.parse(text) as unknown) }),
    ...(changed.length > 0 && { changed: Object.fromEntries(changed) }),
    ...(removed.length > 0 && { removed }),
  };
}

const M = "orcpub.dnd.e5.magic-items/";
const WRONG: readonly StoredValue[] = [
  null,
  "",
  "  ",
  "text",
  "~~x",
  "9 lives",
  "Two\nlines",
  "Curly\u2019s \u201cname\u201d",
  "~:key",
  "~:ns/key",
  "~:9",
  0,
  -1,
  10,
  1.5,
  true,
  [],
  ["a", "~:b", 3],
  { "~#set": ["~:b"] },
  { "~#set": ["b"] },
  { "~#list": ["b"] },
  {},
  { "~:a": true },
];
/**
 * The fields that the validators read. A broken copy has one of them absent, or with a wrong value. Clojure's spec checks
 * a magic item field on each record. Our validators check it on a magic item alone, because no other record has one.
 */
const FIELDS = [
  ..."name key option-pack race class languages school level casting-time duration range source page summary components description".split(" "),
  ..."options hit-points spell-lists".split(" "),
].map((field) => `~:${field}`);
/** The old engine throws for a number as the spell lists, so these have values of their own. */
const WRONG_SPELL_LISTS: readonly StoredValue[] = [null, {}, { "~:a": true }, { b: true }, { "~:a": false }, { "~:a": 1 }];
const MAGIC_ITEM_FIELDS = [
  ...["name", "type", "rarity", "description", "magical-attack-bonus", "magical-damage-bonus", "modifiers", "subtypes", "attunement"].map((f) => M + f),
].map((field) => `~:${field}`);

/** Copies of an item with one change of a field, and a name for each: the field is absent, or has a wrong value. */
function brokenAt(field: string, item: StoredMap): [name: string, copy: StoredMap][] {
  const { [field]: _, ...rest } = item;
  const values = field === "~:spell-lists" ? WRONG_SPELL_LISTS : WRONG;
  return [["absent", rest], ...values.map((value): [string, StoredMap] => [JSON.stringify(value), { ...item, [field]: value }])];
}

/** For each field, the different results of the broken copies, and the copies that have each one. */
function brokenResults(type: Type, item: StoredMap) {
  const resultsAt = (field: string) => {
    const copiesOf = new Map<string, string[]>();
    for (const [name, copy] of brokenAt(field, item)) {
      const result = JSON.stringify(resultOf(type, copy));
      copiesOf.set(result, [...(copiesOf.get(result) ?? []), name]);
    }
    return [...copiesOf].map(([result, copies]) => ({ copies: copies.join(" "), ...(JSON.parse(result) as object) }));
  };
  return Object.fromEntries((`~:${M}name` in item ? MAGIC_ITEM_FIELDS : FIELDS).map((field) => [field, resultsAt(field)]));
}

function expectOracle(name: string, type: Type, item: StoredMap) {
  expect(resultOf(type, item)).toEqual(answer(name));
}

function expectOracleOnBroken(name: string, type: Type, item: StoredMap) {
  expect(brokenResults(type, item)).toEqual(answer(`broken copies: ${name}`));
}

function itemsIn(text: string): [Type, StoredMap][] {
  const { data } = parseOrcbrew(text, { name: "pack" });
  return Object.values(data ?? {}).flatMap((plugin) =>
    packEntries(plugin).flatMap(({ type, item }): [Type, StoredMap][] => {
      const name = TYPES[type.slice(2) as ContentType];
      return name ? [[name, item as StoredMap]] : [];
    }),
  );
}

describe("each item of a fixture gives the result of the compiled engine", () => {
  // One item of each type is enough for the broken copies.
  const first = new Map<Type, StoredMap>();
  const cases = FIXTURES.map((file) => ({ file, items: itemsIn(read(file)) }));
  for (const [type, item] of cases.flatMap(({ items }) => items)) if (!first.has(type)) first.set(type, item);

  it.each(cases)("$file", ({ file, items }) => {
    items.forEach(([type, item], i) => {
      const name = `${file}, item ${i + 1}, a ${type}`;
      expectOracle(name, type, item);
      if (first.get(type) === item) expectOracleOnBroken(name, type, item);
    });
  });

  it.runIf(HAS_PRIVATE)("the private export has only items that the validators can read", { timeout: 60_000 }, () => {
    const items = itemsIn(read(PRIVATE));
    expect(items.length).toBeGreaterThan(0);
    const unreadable = items.filter(([type, item]) => {
      try {
        ours(type, item);
        return false;
      } catch {
        return true;
      }
    });
    // Only the count, because the content is private.
    expect(unreadable.length).toBe(0);
  });
});

it("a small record of each type, and its broken copies, give the result of the compiled engine", () => {
  const pack = { "~:option-pack": "Test", "~:name": "Example" };
  const records: Partial<Record<Type, StoredMap>> = {
    race: { ...pack, "~:languages": { "~#set": ["Common"] } },
    subrace: { ...pack, "~:race": "~:elf" },
    subclass: { ...pack, "~:class": "~:monk" },
    spell: { ...pack, "~:school": "evocation", "~:level": 1, "~:spell-lists": { "~:wizard": true } },
    selection: { ...pack, "~:options": [{ "~:name": "One" }, { "~:name": "Two", "~:description": "" }] },
    monster: { ...pack, "~:hit-points": { "~:die": 8, "~:die-count": 2, "~:modifier": -1 } },
    magicItem: { [`~:${M}name`]: "Example" },
  };
  for (const type of Object.keys(validate) as Type[]) {
    const record = records[type] ?? pack;
    expectOracle(`a small ${type}`, type, record);
    expectOracleOnBroken(`a small ${type}`, type, record);
  }
});

it.each<[Type, StoredMap]>([
  ["monster", { "~:hit-points": { "~:die": -1 } }],
  ["monster", { "~:hit-points": { "~:die": 8, "~:die-count": "", "~:modifier": "x" } }],
  ["spell", { "~:components": { "~:verbal": null, "~:somatic": "", "~:material-component": 3 } }],
  ["selection", { "~:options": [{ "~:name": "Sea Gift" }, { "~:name": "sea  gift" }, { "~:name": "" }, {}, "x", { "~:name": "Sky", "~:description": 3 }] }],
  ["selection", { "~:options": { "~#list": [{ "~:name": "A" }, { "~:name": "A" }] } }],
  ["magicItem", { [`~:${M}modifiers`]: [{}, "x", { "~:orcpub.modifiers/key": "speed", "~:orcpub.modifiers/args": {} }] }],
  ["magicItem", { [`~:${M}modifiers`]: [{ "~:orcpub.modifiers/key": "~:speed", "~:orcpub.modifiers/args": { "~#list": [] } }] }],
  ["magicItem", { [`~:${M}attunement`]: ["~:any", "", 3], [`~:${M}subtypes`]: { "~#set": ["~:sword"] } }],
])("%s %j gives the problems of the compiled engine", (type, record) => {
  expectOracle(`${type} ${JSON.stringify(record)}`, type, record);
});

it("the custom magic items of the old server are valid", () => {
  const items = readServerEdn(CUSTOM_ITEMS_EDN);
  expect(items).toHaveLength(4);
  for (const item of items) expect(validate.magicItem(item)).toEqual({ ok: true, problems: [], item });
});

it("a record that is not a map throws, as in the compiled engine", () => {
  for (const type of Object.keys(validate) as Type[]) {
    const list = [] as unknown as StoredMap;
    expect(() => validate[type](list)).toThrow(`${type} record is not a map`);
    expect(answer(`a ${type} that is a list`)).toEqual({ error: expect.stringMatching(/record is not a map/) });
  }
});

it("spell lists that are not a map are a problem, and not an error of the engine", () => {
  const spell = { "~:option-pack": "Test", "~:name": "Zap", "~:school": "evocation", "~:level": 1, "~:spell-lists": 3 };
  expect(validate.spell(spell).problems).toEqual([{ path: ["spell-lists"], reason: "invalid" }]);
});
