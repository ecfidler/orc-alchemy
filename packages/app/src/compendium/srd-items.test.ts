// The SRD text of gear, armor and weapon properties (ORC-555, compendium.md "The files" and "A marked link"). CI has
// no SRD file, so the names of the SRD text are in a small fixture: fixtures/srd-5.1-item-names.json holds each lead
// of a paragraph and each name of a table row in the equipment chapter of the SRD 5.1 text whose SHA-256 it records.

import { beforeAll, describe, expect, test } from "vitest";
import { nameToKw } from "../engine/content.ts";
import { srdList } from "../engine/srd-lists.ts";
import { type ItemWord, KEYS_OUTSIDE_SRD } from "../items/compendium-items.ts";
import { magicItemBaseName, PROPERTY_KEYS, type Rec } from "../items/item-lines.ts";
import names from "./fixtures/srd-5.1-item-names.json";
import { loadSrd, MARK_WORDS, makeIndex, type TypeWord } from "./index.ts";
import { loadSrdText, MARKED_LINK, type SrdGear, type SrdItemText, type SrdWeaponProperties } from "./srd-text.ts";

let gear: SrdGear;
let armor: SrdItemText[];
let weaponProperties: SrdWeaponProperties;
beforeAll(async () => {
  [gear, armor, weaponProperties] = await Promise.all([loadSrdText("gear"), loadSrdText("armor"), loadSrdText("weapon-properties")]);
});

const keysOf = async (list: Parameters<typeof srdList>[0]) => new Set((await srdList(list)).map((item) => item.key));

describe("the engine names outside SRD 5.1 (ORC-566)", () => {
  test("each key of the list is in the engine, and each other engine item is in the index", async () => {
    const index = makeIndex(await loadSrd(), undefined);
    for (const [word, list] of [
      ["weapons", "weapons"],
      ["armor", "armor"],
      ["gear", "equipment"],
    ] as const) {
      const outside = KEYS_OUTSIDE_SRD[word];
      const engine = await keysOf(list);
      for (const key of outside) expect(engine, key).toContain(key);
      expect(index.items(word).map((item) => item.key)).toEqual([...engine].filter((key) => !outside.includes(key)));
    }
  });

  test("the magic items have the key of the name in the engine list, and there are 20 names in all", async () => {
    const names = new Set((await srdList("magic-items")).map((item) => nameToKw(magicItemBaseName(item as Rec))));
    for (const key of KEYS_OUTSIDE_SRD["magic-items"]) expect(names, key).toContain(key);
    const counts = (["weapons", "armor", "gear", "magic-items"] satisfies ItemWord[]).map((word) => new Set(KEYS_OUTSIDE_SRD[word]).size);
    expect(counts).toEqual([3, 1, 6, 10]);
  });
});

describe("gear.json", () => {
  test("46 items with a paragraph of their own, 46 items of a group, and 49 items with only facts", () => {
    expect(gear.items.filter((item) => item.text !== undefined)).toHaveLength(46);
    expect(gear.items.filter((item) => item.group !== undefined)).toHaveLength(46);
    expect(gear.items.filter((item) => item.text === undefined && item.group === undefined)).toHaveLength(49);
    expect(gear.items.filter((item) => item.text !== undefined && item.group !== undefined)).toEqual([]);
  });

  test("each item has an engine key, and each group has items", async () => {
    const equipment = await keysOf("equipment");
    for (const item of gear.items) expect(equipment, item.key).toContain(item.key);
    expect(new Set(gear.items.map((item) => item.key)).size).toBe(gear.items.length);
    const groups = gear.groups.map((group) => group.key);
    for (const item of gear.items) if (item.group !== undefined) expect(groups, item.key).toContain(item.group);
    for (const group of groups)
      expect(
        gear.items.some((item) => item.group === group),
        group,
      ).toBe(true);
  });

  test("the packs have no text: the view lists their contents", () => {
    expect(gear.items.map((item) => item.key)).not.toContain("explorers-pack");
  });
});

describe("armor.json and weapon-properties.json", () => {
  test("the SRD sentence of each SRD armor and the Shield, by the engine key", async () => {
    const engine = await keysOf("armor");
    expect(armor.map((item) => item.key).sort()).toEqual([...engine].filter((key) => key !== "spiked-armor").sort());
  });

  test("the text of each weapon property, and the special text of each weapon with the property Special", async () => {
    expect(weaponProperties.properties.map((item) => item.key)).toEqual([...PROPERTY_KEYS]);
    const special = (await srdList("weapons")).filter((item) => item["orcpub.dnd.e5.weapons/special?"] === true).map((item) => item.key);
    expect(weaponProperties.special.map((item) => item.key)).toEqual(special);
  });
});

test("each name of the three files is in the SRD 5.1 text", () => {
  const srdNames = new Set(names.names);
  const fileNames = [
    ...gear.groups.map((group) => group.name),
    ...gear.items.flatMap((item) => item.name ?? []),
    ...armor.map((item) => item.name),
    ...weaponProperties.properties.map((item) => item.name),
    ...weaponProperties.special.map((item) => item.name),
  ];
  expect(fileNames).toHaveLength(7 + 46 + 49 + 13 + 11 + 2);
  // The SRD names the Shield in the plural, as the lead of its paragraph: "Shields."
  for (const name of fileNames) expect(srdNames.has(name) || srdNames.has(`${name}s`), name).toBe(true);
  // An item of a group has no name of its own: the view shows the engine name, and the group has the SRD name.
  expect(gear.items.filter((item) => item.name === undefined)).toEqual(gear.items.filter((item) => item.group !== undefined));
});

test("each marked link has a mark word and a key of its type, and not the key of its own item", async () => {
  const index = makeIndex(await loadSrd(), undefined);
  // The magic items have no entries until ORC-567: a mark has the key of the name in the engine list.
  const magicItems = new Set((await srdList("magic-items")).map((item) => nameToKw(magicItemBaseName(item as Rec))));
  const items: { key: string }[] = [...gear.groups, ...gear.items, ...armor, ...weaponProperties.properties, ...weaponProperties.special];
  const marks = items.flatMap((item) => [...JSON.stringify(item).matchAll(MARKED_LINK)].map(([, word, key]) => ({ word, key, own: item.key })));
  expect(marks.length).toBeGreaterThan(0);
  for (const { word, key, own } of marks) {
    expect(MARK_WORDS, `${word}:${key}`).toContain(word);
    const known = word === "magic-items" ? magicItems.has(key) : index.item(word as TypeWord, "SRD", key) !== undefined;
    expect(known, `${word}:${key}`).toBe(true);
    expect(key, `${word}:${key}`).not.toBe(own);
  }
});
