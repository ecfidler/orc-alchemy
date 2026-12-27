// The SRD items of the index and the names of SRD 5.1 (ORC-555, ORC-566, compendium.md "The item types"). CI has no SRD
// file, so the names of the SRD text are in a small fixture: fixtures/srd-5.1-item-names.json holds each lead of a
// paragraph and each name of a table row in the equipment chapter of the SRD 5.1 text whose SHA-256 it records.

import { nameToKey } from "@orc-alchemy/engine/2014/stored";
import { beforeAll, describe, expect, test } from "vitest";
import { engine2014 } from "../engine/engine-2014.ts";
import { ITEM_WORDS, KEYS_OUTSIDE_SRD } from "../items/compendium-items.ts";
import { PROPERTY_KEYS, srdMagicItems } from "../items/item-lines.ts";
import names from "./fixtures/srd-5.1-item-names.json";
import { loadSrd, makeIndex, type SrdContent } from "./index.ts";

let srd: SrdContent;
beforeAll(async () => {
  srd = await loadSrd();
});

describe("the engine names outside SRD 5.1 (ORC-566)", () => {
  test("each key of the list is in the engine, and each other engine item is in the index", () => {
    const index = makeIndex(srd, undefined);
    for (const [word, list] of [
      ["weapons", "weapons"],
      ["armor", "armor"],
      ["gear", "equipment"],
    ] as const) {
      const outside = KEYS_OUTSIDE_SRD[word];
      const engine = engine2014()
        .listRecords(list)
        .map(({ key }) => key);
      for (const key of outside) expect(engine, key).toContain(key);
      expect(index.items(word).map((item) => item.key)).toEqual(engine.filter((key) => !outside.includes(key)));
    }
  });

  test("the magic items: each name of the engine that is not in the list of names is in the index, 327 names", () => {
    const outside = KEYS_OUTSIDE_SRD["magic-items"];
    const engine = [...srdMagicItems().keys()].map(nameToKey);
    for (const key of outside) expect(engine, key).toContain(key);
    const items = makeIndex(srd, undefined).items("magic-items");
    expect(items.map((item) => item.key)).toEqual(engine.filter((key) => !outside.includes(key)));
    expect(items).toHaveLength(327);
  });

  test("there are 14 names in all", () => {
    expect(ITEM_WORDS.map((word) => new Set(KEYS_OUTSIDE_SRD[word]).size)).toEqual([3, 1, 6, 4]);
  });
});

test("the app has a text of the properties column for each weapon property of the engine", () => {
  const { contentFor2014, srd51Catalogs } = engine2014();
  expect(srd51Catalogs(contentFor2014()).weaponProperties.map(({ key }) => key)).toEqual([...PROPERTY_KEYS]);
});

test("each record with an SRD text, and each group of gear, has a name of the SRD 5.1 text", () => {
  const { contentFor2014, listRecords, srd51Catalogs } = engine2014();
  const srdNames = new Set(names.names);
  // The SRD names the Shield in the plural, as the lead of its paragraph: "Shields."
  const inSrd = (name: string) => srdNames.has(name) || srdNames.has(`${name}s`);
  const catalogs = srd51Catalogs(contentFor2014());
  for (const { name } of [...catalogs.weaponProperties, ...catalogs.equipmentGroups]) expect(inSrd(name), name).toBe(true);
  // The name of the record, or the name of the SRD when the record keeps another one.
  const srdNameOf = (record: { name: string; srdName?: string }) => record.srdName ?? record.name;
  for (const list of ["weapons", "armor", "equipment"] as const)
    for (const { record } of listRecords(list)) if (record.text) expect(inSrd(srdNameOf(record)), record.key).toBe(true);
  // The gear with facts alone is in a table of the SRD too, without the packs and the things that only a pack has.
  const gear = listRecords("equipment").filter(({ key }) => !KEYS_OUTSIDE_SRD.gear.includes(key));
  const others = gear.filter(({ record }) => !record.textGroup && record.category !== "pack" && !inSrd(srdNameOf(record)));
  expect(others.map(({ key }) => key)).toEqual([
    "alms-box",
    "bag-of-sand",
    "censer",
    "costume",
    "incense",
    "knife-small",
    "prayer-book",
    "prayer-wheel",
    "string",
    "vestements",
  ]);
});
