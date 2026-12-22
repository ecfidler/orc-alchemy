import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { loadSrd, makeIndex } from "../compendium/index.ts";
import { MI, magicItem, subtypes } from "../compendium/test-magic-items.ts";
import { buildTemplate, loadEngine } from "../engine/engine.ts";
import { ItemView, type ItemViewModel, type ItemViewProps, itemViewModel, loadItemViewData } from "./ItemView.tsx";
import type { ItemList } from "./identity.ts";
import { loadItemData } from "./item-data.ts";
import { magicItemLine, magicItemList } from "./item-lines.ts";

beforeAll(() => loadItemData());
afterEach(cleanup);

const model = async (list: ItemList, key: string, options?: Parameters<typeof itemViewModel>[3]): Promise<ItemViewModel> =>
  itemViewModel(list, key, await loadItemViewData(list, key), options);
const facts = (view: ItemViewModel) => Object.fromEntries(view.facts);

function show(props: ItemViewProps) {
  const router = createMemoryRouter([{ path: "*", element: <ItemView {...props} /> }]);
  return render(<RouterProvider router={router} />).container;
}

/** The labels and the values of the facts that the view shows. */
const shownFacts = (box: HTMLElement) =>
  Object.fromEntries([...box.querySelectorAll("dl > div")].map((row) => [row.querySelector("dt")?.textContent, row.querySelector("dd")?.textContent]));

describe("a weapon", () => {
  test("the line, Damage, Properties, Weight and Cost, then the text of each property", async () => {
    const view = await model("weapons", "longsword");
    expect(view.line).toBe("Martial melee weapon");
    expect(facts(view)).toEqual({ Damage: "1d8 slashing", Properties: "Versatile (1d10)", Weight: "3 lb.", Cost: "15 gp" });
    expect(view.properties).toEqual([{ lead: "Versatile", text: expect.stringMatching(/^This weapon can be used with one or two hands/) }]);
  });

  test("a thrown weapon has Thrown with its range, and the text of Range", async () => {
    const view = await model("weapons", "spear");
    expect(facts(view).Properties).toBe("Thrown (range 20/60), Versatile (1d8)");
    expect(view.properties?.map((block) => (typeof block === "object" && "lead" in block ? block.lead : block))).toEqual(["Range", "Thrown", "Versatile"]);
  });

  test("the Lance and the Net have their special text after the properties", async () => {
    const lance = await model("weapons", "lance");
    expect(facts(lance).Properties).toBe("Reach, Special");
    expect(lance.properties?.at(-1)).toEqual({ lead: "Lance", text: expect.stringMatching(/^You have disadvantage when you use a lance/) });
    const net = await model("weapons", "net");
    expect(net.line).toBe("Martial ranged weapon");
    // The Net has no damage, so it has no Damage line.
    expect(facts(net)).toEqual({ Properties: "Special, Thrown (range 5/15)", Weight: "3 lb.", Cost: "1 gp" });
    expect(net.properties?.slice(-2)).toEqual([{ lead: "Net", text: expect.any(String) }, expect.stringMatching(/^When you use an action/)]);
  });

  test("the shared text of a property has no mark of the weapon itself", async () => {
    const text = JSON.stringify((await model("weapons", "handaxe")).properties);
    expect(text).toContain("handaxe");
    expect(text).not.toContain("[[weapons:handaxe|");
    expect(text).toContain("[[weapons:dagger|");
  });

  test("the Wikipedia link of the engine data does not show", async () => {
    const box = show({ item: { list: "weapons", key: "longsword" } });
    await screen.findByText("Martial melee weapon");
    expect(box.querySelector("a")).toBeNull();
    expect(box.textContent).not.toMatch(/wikipedia/i);
  });
});

describe("armor", () => {
  test("the line, Armor Class, Strength, Stealth, Weight and Cost, then the SRD sentence", async () => {
    const view = await model("armor", "chain-mail");
    expect(view.line).toBe("Heavy armor");
    expect(facts(view)).toEqual({ "Armor Class": "16", Strength: "Str 13", Stealth: "Disadvantage", Weight: "55 lb.", Cost: "75 gp" });
    expect(view.blocks?.[0]).toMatch(/^Made of interlocking metal rings, chain mail/);
    expect(facts(await model("armor", "scale-mail"))["Armor Class"]).toBe("14 + Dex modifier (max 2)");
  });

  test("a fact that the armor does not have gets no line", async () => {
    expect(facts(await model("armor", "leather"))).toEqual({ "Armor Class": "11 + Dex modifier", Weight: "10 lb.", Cost: "10 gp" });
  });

  test("when the view shows a Shield, then its weight is 6 lb.", async () => {
    const view = await model("armor", "shield");
    expect(view.line).toBe("Shield");
    expect(facts(view)).toEqual({ "Armor Class": "+2", Weight: "6 lb.", Cost: "10 gp" });
    expect(view.blocks?.[0]).toMatch(/^A shield is made from wood or metal/);
  });
});

describe("gear", () => {
  test("the category as the line, Weight and Cost, then the SRD text", async () => {
    const view = await model("equipment", "tinderbox");
    expect(view.line).toBe("Adventuring gear");
    expect(facts(view)).toEqual({ Weight: "1 lb.", Cost: "5 sp" });
    expect(view.blocks?.[0]).toMatch(/^This small container holds flint/);
  });

  test("an item of a group shows the paragraph of its group, with the name of the group as the lead", async () => {
    const view = await model("equipment", "lute");
    expect(view.line).toBe("Musical instrument");
    expect(view.blocks).toEqual([{ lead: "Musical Instrument", text: expect.stringMatching(/^Several of the most common types/) }]);
  });

  test("the shared text of a group has no mark of the item itself", async () => {
    const text = JSON.stringify((await model("equipment", "orb")).blocks);
    expect(text).toContain("an orb, a [[gear:crystal|crystal]]");
    expect(JSON.stringify((await model("equipment", "crystal")).blocks)).toContain("an [[gear:orb|orb]], a crystal,");
    expect(JSON.stringify((await model("equipment", "amulet")).blocks)).toContain("can use a [[gear:holy-symbol|holy symbol]] as");
    expect(JSON.stringify((await model("equipment", "holy-symbol")).blocks)).toContain("can use a holy symbol as");
  });

  test("an item with only facts has no text; ammunition shows the weight and the cost of its bundle", async () => {
    const view = await model("equipment", "arrow");
    expect(view.blocks).toBeUndefined();
    expect(facts(view)).toEqual({ Weight: "1 lb. for 20", Cost: "1 gp for 20" });
    expect(facts(await model("equipment", "sling-bullet"))).toEqual({ Weight: "1.5 lb. for 20", Cost: "4 cp for 20" });
  });

  test("other gear sold in a bundle shows the weight and the cost of the bundle", async () => {
    expect(facts(await model("equipment", "rope-hempen"))).toEqual({ Weight: "10 lb. for 50", Cost: "1 gp for 50" });
    expect(facts(await model("equipment", "ball-bearings"))).toEqual({ Weight: "2 lb. for 1,000", Cost: "1 gp for 1,000" });
  });

  test("a pack lists its contents, as plain names with no index", async () => {
    const view = await model("equipment", "explorers-pack");
    expect(view.line).toBe("Equipment pack");
    expect(view.contents).toContainEqual({ key: "torch", name: "Torch", quantity: 10 });
    const box = show({ item: { list: "equipment", key: "explorers-pack" } });
    expect(await screen.findByText("Torch × 10")).toBeTruthy();
    expect(box.querySelector("a")).toBeNull();
  });

  test("with the index, a pack links each item to its entry", async () => {
    show({ item: { list: "equipment", key: "explorers-pack" }, index: makeIndex(await loadSrd(), undefined) });
    expect((await screen.findByRole("link", { name: "Torch × 10" })).getAttribute("href")).toBe("/compendium/gear/srd/torch");
  });
});

describe("a magic item", () => {
  test("the SRD line, Weight and Cost when the data has them, then the text from the engine", async () => {
    const view = await model("other-magic-items", "robe-of-the-archmagi");
    expect(view.line).toBe("Wondrous item, legendary (requires attunement by a sorcerer, warlock, or wizard)");
    expect(view.plain).toMatch(/^This elegant garment/);
    // The data has no weight and no cost of the Bag of Holding: no line.
    expect(facts(await model("other-magic-items", "bag-of-holding"))).toEqual({});
  });

  test("Base items when the name has more than one option", async () => {
    const view = await model("magic-armor", "adamantine-armor-chain-shirt");
    expect(view.line).toBe("Armor, uncommon");
    expect(facts(view)["Base items"]).toMatch(/^Chain Shirt, Scale mail, Breastplate, Half plate/);
    expect(facts(view).Weight).toBe("20 lb.");
    // Spiked Armor is outside SRD 5.1: no base.
    expect(facts(view)["Base items"]).toMatch(/, Plate$/);
    expect(facts(await model("other-magic-items", "bag-of-holding"))["Base items"]).toBeUndefined();
  });

  test("the base items of a +1 item come from the names of its options; the name of an item has only the weight of all", async () => {
    const data = await loadItemViewData("magic-weapons", "longsword-1");
    const own = itemViewModel("magic-weapons", "longsword-1", data);
    expect(facts(own)["Base items"]).toMatch(/^Crossbow, light; Dart; .*; Longsword; /);
    expect(facts(own).Weight).toBe("3 lb.");
    const name = itemViewModel("magic-weapons", "longsword-1", data, { ofName: true });
    expect(Object.keys(facts(name))).toEqual(["Base items"]);
    expect(name.plain).toBe(own.plain);
    // Each option of the name has this weight.
    const thrower = await model("magic-weapons", "dwarven-thrower", { ofName: true });
    expect(facts(thrower)).toEqual({ Weight: "2 lb." });
    expect(facts(await model("magic-weapons", "arrow-1"))["Base items"]).toBe("Arrow, Blowgun needle, Crossbow bolt, Sling bullet");
  });

  test("a homebrew weapon or armor: its base items, as the engine expands them, and its bonuses with the labels of the form (ORC-567)", async () => {
    const own = async (type: "weapon" | "armor" | "ring", words: string[], more: object = {}) => {
      const record = magicItem("Tide", type, { ...subtypes(...words), ...more });
      const list = magicItemList(record);
      return facts(itemViewModel(list, "tide", await loadItemViewData(list, "tide", record)));
    };
    expect(await own("weapon", ["sword", "dagger"])).toEqual({ "Base items": "Dagger, Greatsword, Longsword, Rapier, Scimitar, Shortsword" });
    expect(await own("weapon", ["dagger"], { [`${MI}magical-attack-bonus`]: 1, [`${MI}magical-damage-bonus`]: -2, [`${MI}magical-ac-bonus`]: 0 })).toEqual({
      "Base item": "Dagger",
      "Magical attack bonus": "+1",
      "Magical damage bonus": "−2",
    });
    expect(await own("armor", ["heavy", "shield"], { [`${MI}magical-ac-bonus`]: 2 })).toEqual({
      "Base items": expect.stringMatching(/Shield/),
      "Magical AC bonus": "+2",
    });
    // All weapons and the ammunition, without the engine names outside SRD 5.1. A new weapon has no base item.
    expect(String((await own("weapon", ["all"]))["Base items"]).split("; ")).toHaveLength(41);
    expect(await own("weapon", ["other"])).toEqual({});
    // An item of another type has no attack bonus, also when its record kept one.
    expect(await own("ring", [], { [`${MI}magical-attack-bonus`]: 1, [`${MI}magical-ac-bonus`]: 1 })).toEqual({ "Magical AC bonus": "+1" });
    // The engine makes an option for each of these base items.
    const magicItems = [magicItem("Tide", "weapon", { [`${MI}rarity`]: "~:rare", ...subtypes("sword", "dagger") })];
    await loadEngine();
    const options = buildTemplate(undefined, { magicItems }).shape.find((selection) => selection.key === "magic-weapons")!.options;
    const names = options.flatMap(({ name }) => (name.startsWith("Tide, ") ? [name.slice(6)] : []));
    expect(names.join(", ")).toBe((await own("weapon", ["sword", "dagger"]))["Base items"]);
  });

  test('a homebrew "New weapon": its damage and its properties, as an SRD weapon shows them (ORC-570)', async () => {
    const W = "~:orcpub.dnd.e5.weapons/";
    const own = async (more: object, words = ["other"], type: "weapon" | "armor" = "weapon") => {
      const record = magicItem("Tide", type, { ...subtypes(...words), ...more });
      const list = magicItemList(record);
      return facts(itemViewModel(list, "tide", await loadItemViewData(list, "tide", record)));
    };
    const damage = { [`${W}damage-die-count`]: 2, [`${W}damage-die`]: 6, [`${W}damage-type`]: "~:fire" };
    const melee = { [`${W}melee?`]: true, [`${W}ranged?`]: false };
    const ranged = { [`${W}melee?`]: false, [`${W}ranged?`]: true };
    const range = { [`${W}range`]: { [`${W}min`]: 20, [`${W}max`]: 60 } };
    const versatile = { [`${W}versatile`]: { [`${W}damage-die-count`]: 1, [`${W}damage-die`]: 10 } };
    expect(await own({ ...damage, ...melee, ...versatile, [`${W}reach?`]: true, [`${W}finesse?`]: false, [`${MI}magical-attack-bonus`]: 1 })).toEqual({
      Damage: "2d6 fire",
      Properties: "Reach, Versatile (1d10)",
      "Magical attack bonus": "+1",
    });
    expect((await own({ ...ranged, ...range, [`${W}thrown?`]: true })).Properties).toBe("Thrown (range 20/60)");
    expect((await own({ ...ranged, ...range })).Properties).toBe("Range (20/60)");
    // The form hides the range of a melee weapon, and the record can keep it.
    expect((await own({ ...melee, ...range, [`${W}thrown?`]: true })).Properties).toBe("Thrown");
    // Versatile with no dice yet.
    expect((await own({ ...melee, [`${W}versatile`]: {} })).Properties).toBe("Versatile");
    // Another item has none of them, also when its record kept the details.
    expect(await own(damage, ["longsword"])).toEqual({ "Base item": "Longsword" });
    expect(await own(damage, ["other"], "armor")).toEqual({});
  });

  test("the line has each part that the record has: with no type, the rarity and the attunement (ORC-567)", () => {
    const line = (more: object) => magicItemLine({ [`${MI}name`]: "Tide", ...more });
    const attunement = { [`${MI}attunement`]: ["~:any"] };
    expect(line({ [`${MI}rarity`]: "~:rare", ...attunement })).toBe("Rare (requires attunement)");
    expect(line({ [`${MI}rarity`]: "~:varies" })).toBe("Rarity varies");
    expect(line({ [`${MI}type`]: "~:ring", ...attunement })).toBe("Ring (requires attunement)");
    expect(line(attunement)).toBe("Requires attunement");
    expect(line({})).toBeUndefined();
  });

  test("a homebrew weapon has a weight only in the Inventory, from the row of the character (ORC-567)", async () => {
    const item = { list: "magic-weapons", key: "tide", record: magicItem("Tide", "weapon", subtypes("longsword")) } as const;
    const panel = show({ item, weight: 3, weightDash: true });
    await screen.findByText("Base item");
    expect(shownFacts(panel)).toEqual({ "Base item": "Longsword", Weight: "3 lb." });
    cleanup();
    const entry = show({ item });
    await screen.findByText("Base item");
    expect(shownFacts(entry)).toEqual({ "Base item": "Longsword" });
  });

  test("a homebrew magic item shows its own record", async () => {
    const record = magicItem("Emberbrand", "wondrous-item", {
      key: "emberbrand",
      [`${MI}rarity`]: "~:very-rare",
      [`${MI}attunement`]: ["~:spellcaster"],
      [`${MI}description`]: "It glows.",
    });
    const view = itemViewModel("other-magic-items", "emberbrand", await loadItemViewData("other-magic-items", "emberbrand", record));
    expect(view).toEqual({ line: "Wondrous item, very rare (requires attunement by a spellcaster)", facts: [], plain: "It glows." });
  });
});

describe("treasure", () => {
  test("the quantity, and a gem has its Notes", async () => {
    expect(await model("treasure", "gem-50-gp", { quantity: 3, notes: "A star rose quartz." })).toEqual({
      facts: [["Quantity", "3"]],
      plain: "A star rose quartz.",
    });
    expect(await model("treasure", "gem-50-gp")).toEqual({ facts: [] });
  });
});

describe("a custom item", () => {
  test('when the user adds "Shrine water" with a weight of one of 0.5 lb. and the quantity 3, then the view shows "Custom item, gear", "0.5 lb. each" and "1.5 lb. in all"', () => {
    const box = show({ item: { custom: "gear", facts: { weight: 0.5, notes: "From the shrine." } }, quantity: 3 });
    expect(box.querySelector("p.italic")?.textContent).toBe("Custom item, gear");
    expect(shownFacts(box)).toEqual({ Weight: "0.5 lb. each1.5 lb. in all" });
    expect(screen.getByText("0.5 lb. each")).toBeTruthy();
    expect(screen.getByText("1.5 lb. in all")).toBeTruthy();
    expect(screen.getByText("From the shrine.")).toBeTruthy();
  });

  test("a custom treasure with a cost and no weight", () => {
    const box = show({ item: { custom: "treasure", facts: { cost: 25 } } });
    expect(box.querySelector("p.italic")?.textContent).toBe("Custom item, treasure");
    expect(shownFacts(box)).toEqual({ Cost: "25 gp" });
  });
});

test("the view shows no weight or cost before the item data loads", async () => {
  // The view waits for its data, so the first render shows nothing in place of the facts.
  const box = show({ item: { list: "armor", key: "shield" } });
  expect(box.textContent).toBe("");
  expect(await screen.findByText("6 lb.")).toBeTruthy();
});

describe("the props of the Inventory panel", () => {
  test("withoutLine leaves out the line, and the facts stay", async () => {
    const box = show({ item: { list: "weapons", key: "longsword" }, withoutLine: true });
    await screen.findByText("1d8 slashing");
    expect(screen.queryByText("Martial melee weapon")).toBeNull();
    expect(box.querySelector("p.italic")).toBeNull();
  });

  test("weightDash: an item with no weight shows Weight —, before the cost; the Compendium shows no Weight line", async () => {
    const panel = show({ item: { list: "equipment", key: "dice-set" }, weightDash: true });
    await screen.findByText("Cost");
    expect(Object.keys(shownFacts(panel))).toEqual(["Weight", "Cost"]);
    expect(shownFacts(panel).Weight).toBe("—");
    cleanup();
    const compendium = show({ item: { list: "equipment", key: "dice-set" } });
    await screen.findByText("Cost");
    expect(shownFacts(compendium).Weight).toBeUndefined();
  });

  test("weightDash keeps the weight of an item that has one", async () => {
    const panel = show({ item: { list: "armor", key: "shield" }, weightDash: true });
    await screen.findByText("6 lb.");
    expect(shownFacts(panel).Weight).toBe("6 lb.");
  });
});
