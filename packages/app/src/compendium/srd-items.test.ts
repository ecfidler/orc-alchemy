// The SRD text of gear, armor and weapon properties (ORC-555, compendium.md "The files" and "A marked link"). CI has
// no SRD file, so the names of the SRD text are in a small fixture: fixtures/srd-5.1-item-names.json holds each lead
// of a paragraph and each name of a table row in the equipment chapter of the SRD 5.1 text whose SHA-256 it records.

import { beforeAll, describe, expect, test } from "vitest";
import { type SrdListName, srdList } from "../engine/srd-lists.ts";
import { PROPERTY_KEYS } from "../items/item-lines.ts";
import names from "./fixtures/srd-5.1-item-names.json";
import { ITEM_WORDS, loadSrd, MARK_WORDS, makeIndex, type TypeWord } from "./index.ts";
import { loadSrdText, MARKED_LINK, type SrdGear, type SrdItemText, type SrdWeaponProperties } from "./srd-text.ts";

let gear: SrdGear;
let armor: SrdItemText[];
let weaponProperties: SrdWeaponProperties;
beforeAll(async () => {
  [gear, armor, weaponProperties] = await Promise.all([loadSrdText("gear"), loadSrdText("armor"), loadSrdText("weapon-properties")]);
});

const keysOf = async (list: SrdListName) => new Set((await srdList(list)).map((item) => item.key));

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
  const lists: Record<(typeof ITEM_WORDS)[number], SrdListName> = { weapons: "weapons", armor: "armor", gear: "equipment", "magic-items": "magic-items" };
  const itemKeys = Object.fromEntries(await Promise.all(ITEM_WORDS.map(async (word) => [word, await keysOf(lists[word])] as const)));
  const items: { key: string }[] = [...gear.groups, ...gear.items, ...armor, ...weaponProperties.properties, ...weaponProperties.special];
  const marks = items.flatMap((item) => [...JSON.stringify(item).matchAll(MARKED_LINK)].map(([, word, key]) => ({ word, key, own: item.key })));
  expect(marks.length).toBeGreaterThan(0);
  for (const { word, key, own } of marks) {
    expect(MARK_WORDS, `${word}:${key}`).toContain(word);
    const known = word in itemKeys ? itemKeys[word as keyof typeof itemKeys].has(key) : index.item(word as TypeWord, "SRD", key) !== undefined;
    expect(known, `${word}:${key}`).toBe(true);
    expect(key, `${word}:${key}`).not.toBe(own);
  }
});
