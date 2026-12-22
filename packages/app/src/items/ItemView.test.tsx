import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { ItemView, type ItemViewModel, type ItemViewProps, itemViewModel, loadItemViewData } from "./ItemView.tsx";
import type { ItemList } from "./identity.ts";
import { loadItemData } from "./item-data.ts";

beforeAll(() => loadItemData());
afterEach(cleanup);

const model = async (list: ItemList, key: string, quantity?: number, notes?: string): Promise<ItemViewModel> =>
  itemViewModel(list, key, await loadItemViewData(list, key), quantity, notes);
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

  test("a pack lists its contents, as plain names while the gear has no entry", async () => {
    const view = await model("equipment", "explorers-pack");
    expect(view.line).toBe("Equipment pack");
    expect(view.contents).toContainEqual({ key: "torch", name: "Torch", quantity: 10 });
    const box = show({ item: { list: "equipment", key: "explorers-pack" } });
    expect(await screen.findByText("Torch × 10")).toBeTruthy();
    expect(box.querySelector("a")).toBeNull();
  });

  test("a pack links each item whose entry exists", async () => {
    show({ item: { list: "equipment", key: "explorers-pack" }, itemLink: (_list, key) => (key === "torch" ? "/compendium/gear/torch" : undefined) });
    expect((await screen.findByRole("link", { name: "Torch × 10" })).getAttribute("href")).toBe("/compendium/gear/torch");
    expect(screen.getByText("Bedroll").closest("a")).toBeNull();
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

  test("a homebrew magic item shows its own record", async () => {
    const record = {
      key: "emberbrand",
      "~:orcpub.dnd.e5.magic-items/name": "Emberbrand",
      "~:orcpub.dnd.e5.magic-items/type": "~:wondrous-item",
      "~:orcpub.dnd.e5.magic-items/rarity": "~:very-rare",
      "~:orcpub.dnd.e5.magic-items/attunement": ["~:spellcaster"],
      "~:orcpub.dnd.e5.magic-items/description": "It glows.",
    };
    const view = itemViewModel("other-magic-items", "emberbrand", await loadItemViewData("other-magic-items", "emberbrand", record));
    expect(view).toEqual({ line: "Wondrous item, very rare (requires attunement by a spellcaster)", facts: [], plain: "It glows." });
  });
});

describe("treasure", () => {
  test("the quantity, and a gem has its Notes", async () => {
    expect(await model("treasure", "gem-50-gp", 3, "A star rose quartz.")).toEqual({ facts: [["Quantity", "3"]], plain: "A star rose quartz." });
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
