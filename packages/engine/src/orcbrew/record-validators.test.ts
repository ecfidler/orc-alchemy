// The validators of the homebrew records against the compiled 2014 engine:
// each item of each fixture pack, and broken copies of it.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { validate as oracle, readServerEdn as oracleServerEdn } from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { type ContentType, packEntries } from "./content.ts";
import { parseOrcbrew } from "./index.ts";
import { validate } from "./record-validators.ts";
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

/** A Clojure map with more than 8 keys has no order, so the order of the problems can differ. */
const comparable = ({ ok, problems, item }: AnyValidation) => ({
  ok,
  problems: bySortedText(problems.map(({ path, reason }) => ({ path, reason }))),
  item: sorted(item),
});

const ours = (type: Type, item: StoredMap) => comparable(validate[type](item));
const theirs = (type: Type, item: StoredMap) => comparable(oracle[type](item) as AnyValidation);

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

/** Copies of an item, each with one change. */
function* broken(item: StoredMap): Generator<StoredMap> {
  for (const field of `~:${M}name` in item ? MAGIC_ITEM_FIELDS : FIELDS) {
    const { [field]: _, ...rest } = item;
    yield rest;
    for (const value of field === "~:spell-lists" ? WRONG_SPELL_LISTS : WRONG) {
      yield { ...item, [field]: value };
    }
  }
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
  const seen = new Set<Type>();

  it.each(FIXTURES)("%s", (file) => {
    for (const [type, item] of itemsIn(read(file))) {
      expect(ours(type, item)).toEqual(theirs(type, item));
      if (seen.has(type)) continue;
      // One item of each type is enough for the broken copies.
      seen.add(type);
      for (const copy of broken(item)) expect(ours(type, copy), JSON.stringify(copy).slice(0, 300)).toEqual(theirs(type, copy));
    }
  });

  it.runIf(HAS_PRIVATE)("the private export", { timeout: 60_000 }, () => {
    const items = itemsIn(read(PRIVATE));
    expect(items.length).toBeGreaterThan(0);
    const different = items.filter(([type, item]) => JSON.stringify(ours(type, item)) !== JSON.stringify(theirs(type, item)));
    // Only the count, because the content is private.
    expect(different.length).toBe(0);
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
    for (const copy of [record, ...broken(record)]) expect(ours(type, copy), `${type} ${JSON.stringify(copy)}`).toEqual(theirs(type, copy));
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
  expect(ours(type, record)).toEqual(theirs(type, record));
});

it("the custom magic items of the old server are valid", () => {
  const items = oracleServerEdn(CUSTOM_ITEMS_EDN) as StoredMap[];
  expect(items).toHaveLength(4);
  for (const item of items) expect(validate.magicItem(item)).toEqual({ ok: true, problems: [], item });
});

it("a record that is not a map throws, as in the compiled engine", () => {
  for (const type of Object.keys(validate) as Type[]) {
    const list = [] as unknown as StoredMap;
    expect(() => validate[type](list)).toThrow(`${type} record is not a map`);
    expect(() => oracle[type](list)).toThrow(/record is not a map/);
  }
});

it("spell lists that are not a map are a problem, and not an error of the engine", () => {
  const spell = { "~:option-pack": "Test", "~:name": "Zap", "~:school": "evocation", "~:level": 1, "~:spell-lists": 3 };
  expect(validate.spell(spell).problems).toEqual([{ path: ["spell-lists"], reason: "invalid" }]);
});
