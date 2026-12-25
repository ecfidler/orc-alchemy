// The item types of the index (ORC-566, ORC-567, docs/design/compendium.md "The item types" and "Two items with the same key"):
// the text of the columns, the magic items by name, the homebrew magic items, and which of the two a character gets.

import "fake-indexeddb/auto";
import { beforeAll, expect, test } from "vitest";
import { nameToKw } from "../engine/content.ts";
import { buildTemplate, engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { srdList } from "../engine/srd-lists.ts";
import { strictEntity } from "../engine/test-characters.ts";
import { outsideSrd } from "../items/compendium-items.ts";
import { magicItemBaseName, magicItemList, RARITIES } from "../items/item-lines.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { loadSrd, makeIndex, type SrdContent, type TypeWord } from "./index.ts";
import { MI, magicItem, subtypes } from "./test-magic-items.ts";

let srd: SrdContent;
beforeAll(async () => {
  [srd] = await Promise.all([loadSrd(), loadEngine()]);
});

type Rec = Record<string, unknown>;
test("the item types: the text of the columns, the engine record, and no item outside SRD 5.1 (ORC-566)", () => {
  const index = makeIndex(srd, undefined);
  const fields = (type: TypeWord, key: string) => {
    const { engineRecord, ...item } = index.item(type, "SRD", key)!;
    expect(engineRecord?.key).toBe(key);
    return item;
  };
  expect(fields("weapons", "longsword")).toEqual({
    type: "weapons",
    source: "SRD",
    key: "longsword",
    name: "Longsword",
    subtype: "Martial melee",
    damage: "1d8 slashing",
    properties: "Versatile (1d10)",
    weight: "3 lb.",
    cost: "15 gp",
    order: 2,
  });
  expect(fields("armor", "chain-mail")).toMatchObject({ subtype: "Heavy", armorClass: "16", strength: "Str 13", stealth: "Disadvantage", cost: "75 gp" });
  expect(fields("armor", "shield")).toMatchObject({ subtype: "Shield", armorClass: "+2" });
  // A bundle has the weight and the cost of the bundle. The two tool categories are one.
  expect(fields("gear", "sling-bullet")).toMatchObject({ category: "Ammunition", categoryWord: "ammunition", weight: "1.5 lb. for 20", cost: "4 cp for 20" });
  expect(fields("gear", "thieves-tools")).toMatchObject({ category: "Tool", categoryWord: "tool" });
  expect(index.item("gear", "SRD", "purse")).toBeUndefined();
  expect(index.itemFor("weapons", "firearm-hand")).toBeUndefined();
});

test("the magic items: one SRD item for each name, with the text of the columns (ORC-567)", async () => {
  const items = makeIndex(srd, undefined).items("magic-items");
  const records = (await srdList("magic-items")) as Rec[];
  // No two names have one key.
  expect(new Set(items.map((item) => item.key)).size).toBe(327);
  expect(items.every((item) => item.key === nameToKw(item.name))).toBe(true);
  const { engineRecord, optionKeys, ...weapon } = items.find((item) => item.key === "weapon-1")!;
  expect(weapon).toEqual({
    type: "magic-items",
    source: "SRD",
    key: "weapon-1",
    name: "Weapon, +1",
    subtype: "Weapon",
    typeWord: "weapon",
    rarity: "Uncommon",
    rarityWord: "uncommon",
    attunement: "No",
    attunementWord: "no",
  });
  expect(optionKeys).toContain("longsword-1");
  expect(engineRecord?.key).toBe(optionKeys?.[0]);
  expect(items.find((item) => item.key === "robe-of-the-archmagi")).toMatchObject({ subtype: "Wondrous item", rarity: "Legendary", attunement: "Yes" });
  // The options of one name have the same line and text, so that one option can stand for the name.
  for (const { name } of items) {
    const facts = records
      .filter((record) => magicItemBaseName(record) === name)
      .map((record) => JSON.stringify(["type", "rarity", "attunement", "description"].map((f) => record[`orcpub.dnd.e5.magic-items/${f}`])));
    expect(new Set(facts).size, name).toBe(1);
  }
  // The rarity chips of the SRD are those of the engine.
  expect([...new Set(items.map((item) => item.rarityWord))].sort()).toEqual([...RARITIES].sort());
});

test("the homebrew magic items that are on, as the store gives them, with the source Homebrew (ORC-567)", async () => {
  const { loadMagicItems, setMagicItemEnabled, removeMagicItem } = useHomebrew.getState();
  const wand = magicItem("Wand of Embers", "wand", { [`${MI}rarity`]: "~:very-rare", [`${MI}attunement`]: ["~:any"], [`${MI}description`]: "It glows." });
  await loadMagicItems([wand, magicItem("Dull Ring", "ring")]);
  const index = () => makeIndex(srd, undefined, {}, useHomebrew.getState().magicItemsOn);
  expect(index().counts("magic-items")).toEqual({ srd: 327, homebrew: 2 });
  expect(index().item("magic-items", "Homebrew", "wand-of-embers")).toEqual({
    type: "magic-items",
    source: "Homebrew",
    key: "wand-of-embers",
    name: "Wand of Embers",
    subtype: "Wand",
    typeWord: "wand",
    rarity: "Very rare",
    rarityWord: "very-rare",
    attunement: "Yes",
    attunementWord: "yes",
    optionKeys: ["wand-of-embers"],
    record: wand,
  });
  // A field that the record does not give is absent.
  expect(index().itemFor("magic-items", "dull-ring")).not.toHaveProperty("rarity");
  expect(index().item("magic-items", "SRD", "dull-ring")).toBeUndefined();
  await setMagicItemEnabled("dull-ring", false);
  expect(index().item("magic-items", "Homebrew", "dull-ring")).toBeUndefined();
  expect(index().counts("magic-items").homebrew).toBe(1);
  for (const key of ["wand-of-embers", "dull-ring"]) await removeMagicItem(key);
});

/**
 * The magic items have no pack, thus a test of their own. A homebrew item has the name of an SRD item, or the key of one
 * of its engine options, and a build shows which of the two the engine gives for each option key of the homebrew item. The
 * homebrew items set Charisma to 27, a homebrew weapon has the damage bonus 9, and a homebrew armor the AC bonus 9; the
 * SRD items do none of these.
 */
test("the item that a character gets agrees with the engine for magic-items (ORC-567)", async () => {
  const charisma = {
    "~:orcpub.modifiers/key": "~:ability-override",
    "~:orcpub.modifiers/args": [{ "~:orcpub.modifiers/keyword-arg": "~:orcpub.dnd.e5.character/cha" }, { "~:orcpub.modifiers/int-arg": 27 }],
  };
  const own = (name: string, type: string, ...bases: string[]) =>
    magicItem(name, type, {
      [`${MI}rarity`]: "~:rare",
      [`${MI}magical-damage-bonus`]: 9,
      [`${MI}magical-ac-bonus`]: 9,
      [`${MI}modifiers`]: [charisma],
      ...(bases.length > 0 && subtypes(...bases)),
    });
  /** What the build of a character with the item shows of the three marks. */
  const marks = (list: string, key: string, options: { magicItems?: Rec[] }) => {
    const e = engine();
    const built = e.evaluate(e.addInventoryItem(strictEntity("fighter-20"), list, key) as StrictEntity, options).built as unknown as Rec;
    const combos = built["armor-class-with-armor"] as { armor: string | null; ac: number }[];
    return JSON.stringify([
      (built.abilities as Rec)["orcpub.dnd.e5.character/cha"],
      (built["weapon-modifiers"] as Rec)[key],
      combos.filter((combo) => combo.armor === key),
    ]);
  };
  const optionKeys = (list: string, magicItems?: Rec[]) =>
    (buildTemplate(undefined, { magicItems }).shape as unknown as { key: string; options: { key: string }[] }[])
      .find((selection) => selection.key === list)!
      .options.map((option) => option.key);
  /** Each option of the homebrew item with the source that the engine gives, and the entry that the index names in its place. */
  const result = (item: Rec) => {
    const magicItems = [item];
    const list = magicItemList(item);
    const index = makeIndex(srd, undefined, {}, magicItems);
    const entry = index.items("magic-items").at(-1)!;
    // The option keys of the index are those that the template gets with the item.
    const added = optionKeys(list, magicItems);
    for (const key of optionKeys(list)) added.splice(added.indexOf(key), 1);
    expect([...entry.optionKeys!].sort(), entry.name).toEqual(added.sort());
    const sources = entry.optionKeys!.map((key) => {
      const shown = marks(list, key, { magicItems });
      if (shown.startsWith("[27,")) return "Homebrew";
      expect(shown, key).toBe(marks(list, key, {}));
      return "engine";
    });
    const instead = index.usedInstead(entry);
    // The entry has the line only when no option gives the homebrew item, and the SRD entry never has it. The exception
    // is the name of an engine item outside SRD 5.1: that item has no entry for the line to link to.
    expect(instead !== undefined, entry.name).toBe(sources.every((source) => source === "engine") && !outsideSrd("magic-items", nameToKw(entry.name)));
    if (instead) expect(index.usedInstead(instead)).toBeUndefined();
    return [[...new Set(sources)].sort().join(" and "), instead?.key];
  };
  const results = [
    own("Cloak of Protection", "wondrous-item"),
    own("Dwarven Thrower", "weapon", "dagger"),
    own("Flame Tongue", "weapon", "sword"),
    own("Dwarven Plate", "armor", "leather"),
    // One base gives the key "longsword-1", which is an option of "Weapon, +1".
    own("Longsword +1", "weapon", "longsword"),
    // The name of an SRD item, but none or not all of its option keys.
    own("Flame Tongue", "weapon", "dagger"),
    own("Flame Tongue", "weapon", "longsword", "dagger"),
    // The key of an SRD option of another engine list.
    own("Dwarven Thrower", "ring"),
    // A base outside SRD 5.1 is a base of the engine, so the item has two options.
    own("Tide Blade", "weapon", "longsword", "firearm-hand"),
    own("Tide Edge", "weapon", "other"),
    own("Tide Cloak", "wondrous-item"),
    own("Tide Mail", "armor", "plate"),
    // The names of engine items outside SRD 5.1.
    own("Alchemy Jug", "wondrous-item"),
    own("Rod of the Pact Keeper +1", "rod"),
    own("Weapon of Warning", "weapon", "dagger"),
  ].map((item) => [`${item[`${MI}name`]}, ${String(item[`${MI}subtypes`] ?? item[`${MI}type`]).replaceAll("~:", "")}`, ...result(item)]);
  expect(results).toEqual([
    ["Cloak of Protection, wondrous-item", "engine", "cloak-of-protection"],
    ["Dwarven Thrower, dagger", "engine", "dwarven-thrower"],
    ["Flame Tongue, sword", "engine", "flame-tongue"],
    ["Dwarven Plate, leather", "engine", "dwarven-plate"],
    ["Longsword +1, longsword", "engine", "weapon-1"],
    ["Flame Tongue, dagger", "Homebrew", undefined],
    ["Flame Tongue, longsword,dagger", "Homebrew and engine", undefined],
    ["Dwarven Thrower, ring", "Homebrew", undefined],
    ["Tide Blade, longsword,firearm-hand", "Homebrew", undefined],
    ["Tide Edge, other", "Homebrew", undefined],
    ["Tide Cloak, wondrous-item", "Homebrew", undefined],
    ["Tide Mail, plate", "Homebrew", undefined],
    ["Alchemy Jug, wondrous-item", "engine", undefined],
    ["Rod of the Pact Keeper +1, rod", "engine", undefined],
    ["Weapon of Warning, dagger", "Homebrew", undefined],
  ]);
  // A link by the key stays with the SRD item first.
  expect(makeIndex(srd, undefined, {}, [own("Flame Tongue", "weapon", "dagger")]).itemFor("magic-items", "flame-tongue")?.source).toBe("SRD");
});
