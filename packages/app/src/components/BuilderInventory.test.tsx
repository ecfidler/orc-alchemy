// The Inventory part of the Equipment step (ORC-59, ORC-565, docs/design/character-builder.md "The Inventory part"). The
// starting equipment picks above it are in StartingEquipment.test.tsx.
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { notBusy } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { attunedItems, customItems, hand, storedItems } from "../engine/equipment.ts";
import { characterFile, readCharacterFile } from "../engine/import.ts";
import { addFirstClass, newCharacter } from "../engine/new-character.ts";
import { toSheet } from "../engine/sheet.ts";
import { variantEncumbrance } from "../items/facts.ts";
import { useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { VARIANT_ENCUMBRANCE, VARIANT_ENCUMBRANCE_RULE } from "./BuilderInventory.tsx";
import {
  addItems,
  addRowNames,
  addWithBase,
  equip,
  inventoryPart,
  itemPanel,
  itemRows,
  openAddList,
  openEquipment,
  pickItem,
  searchAll,
  typeQuantity,
} from "./test-builder-inventory.tsx";

const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");

/** fighter-20 without its armor, magic items, hands and attunement: as it is before the Equipment step. */
function unequippedFighter20(): StrictEntity {
  const strict = JSON.parse(readFileSync(join(charactersDir, "fighter-20.strict.json"), "utf8"));
  const lists = ["~:armor", "~:magic-weapons", "~:other-magic-items"];
  strict["~:orcpub.entity.strict/selections"] = strict["~:orcpub.entity.strict/selections"].filter(
    (s: Record<string, string>) => !lists.includes(s["~:orcpub.entity.strict/key"]),
  );
  for (const key of ["worn-armor", "wielded-shield", "main-hand-weapon", "attuned-magic-items"]) {
    delete strict["~:orcpub.entity.strict/values"][`~:orcpub.dnd.e5.character/${key}`];
  }
  return strict;
}

beforeAll(() => loadEngine());
afterEach(cleanup);

const entity = () => useCharacter.getState().entity!;
const sheet = () => toSheet(engine().evaluate(entity()).built, entity());
const region = (name: string) => within(screen.getByRole("region", { name: new RegExp(`^${name}`) }));
const cleric = () => addFirstClass(engine(), newCharacter(engine()), "cleric");
/** The heading of the item in the panel. */
const shownItem = () => itemPanel().getByRole("heading", { level: 4 }).textContent;

test("the step opens with the Inventory part: the first item in the panel, no focus taken, and no table and no Add items button", async () => {
  await openEquipment(unequippedFighter20());
  const part = inventoryPart();
  // One heading "Inventory", an h3; the groups and the item are under it.
  expect(screen.getAllByRole("heading", { name: "Inventory" }).map((h) => h.tagName)).toEqual(["H3"]);
  expect(part.getAllByRole("heading", { level: 3 })).toHaveLength(1);
  expect(part.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toContain("Gear");
  expect(itemRows()[0]!.startsWith(shownItem()!)).toBe(true);
  expect(part.getByRole("button", { name: /^Weight/ })).toBeTruthy();
  expect(part.getByRole("group", { name: "Attuned" }).textContent).toContain("0 / 3");
  expect(part.getByRole("button", { name: /^Gold/ })).toBeTruthy();
  // The focus did not go to the part.
  expect(document.querySelector("[data-inventory-part]")!.contains(document.activeElement)).toBe(false);
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.queryByRole("button", { name: /Add items|Add custom item/ })).toBeNull();
  expect(screen.queryByText(/Equipped Items|Worn armor|Main hand/)).toBeNull();
});

test("the inventory lists of the engine are no option cards, and do not count in the mark of the step", async () => {
  await openEquipment(cleric());
  expect(document.querySelectorAll("[data-starting-pick]")).toHaveLength(5);
  expect(screen.queryByRole("region", { name: /^(Weapons|Magic Weapons|Treasure|Equipment$)/ })).toBeNull();
  const count = () => within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Equipment/ }).textContent;
  const before = count();
  await addItems("Dagger");
  expect(count()).toBe(before);
  expect(before).toMatch(/5$/);
});

test("a character with no starting pick has the Inventory part, and no text that the step is empty", async () => {
  const e = engine();
  await openEquipment(newCharacter(e));
  expect(screen.queryByRole("group", { name: "Starting equipment" })).toBeNull();
  expect(screen.queryByText(/no equipment to pick/)).toBeNull();
  expect(inventoryPart().getByText("This character has no items.")).toBeTruthy();
  // The first item goes to the panel after Done.
  await addItems("Dagger");
  expect(shownItem()).toBe("Dagger");
});

test("fighter-20 equipped through the Equipment step has its AC, hit points and attacks", async () => {
  await openEquipment(unequippedFighter20());
  expect(sheet().armorClass).toBe(18);
  await openAddList();
  await addWithBase("Weapon, +1", "Longsword");
  fireEvent.click(inventoryPart().getByRole("button", { name: "Done" }));
  await addItems("Plate", "Amulet of Health");
  // A new item is not in use.
  expect(sheet().armorClass).toBe(18);
  equip("Plate");
  equip("Longsword +1");
  equip("Amulet of Health");
  const { built } = engine().evaluate(entity());
  expect(built["worn-armor"]).toBe("plate");
  expect(hand(entity(), "wielded-shield")).toBe("shield");
  expect(attunedItems(entity())).toEqual(["amulet-of-health"]);
  expect(sheet().armorClass).toBe(20);
  expect(sheet().maxHitPoints).toBe(204);
  expect(sheet().weaponAttacks.find((w) => w.key === "longsword-1")).toMatchObject({ attackBonus: 12, damageModifier: 6 });

  // Quantity and Remove.
  pickItem("Plate");
  await typeQuantity("2");
  expect(storedItems(entity(), "armor").find((item) => item.key === "plate")?.quantity).toBe(2);
  fireEvent.click(itemPanel().getByRole("button", { name: "Remove" }));
  expect(engine().evaluate(entity()).built.armor!.plate).toBeUndefined();
  // Undo of the toast brings it back, worn and with its quantity.
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(storedItems(entity(), "armor").find((item) => item.key === "plate")?.quantity).toBe(2);
  expect(sheet().armorClass).toBe(20);
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  // Each change is an engine mutation and a render of the step, which jsdom is slow at.
}, 20_000);

test("a typed name adds a custom item; Open of its toast shows it in the panel, and the next text drops the button", async () => {
  await openEquipment(cleric());
  await openAddList();
  searchAll("Shrine water");
  fireEvent.click(inventoryPart().getByRole("button", { name: "Add Shrine water" }));
  expect(customItems(entity(), "custom-equipment")).toMatchObject([{ name: "Shrine water", quantity: 1 }]);
  expect(screen.getByText("Shrine water added.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  expect(shownItem()).toBe("Shrine water");
  expect(document.activeElement?.textContent).toBe("Shrine water");
  expect(screen.queryByRole("button", { name: "Open" })).toBeNull();

  // Another text takes the button away: here a refusal, on the danger red.
  await openAddList();
  searchAll("Bell");
  fireEvent.click(inventoryPart().getAllByRole("button", { name: "Add Bell" })[0]!);
  expect(screen.getByRole("button", { name: "Open" })).toBeTruthy();
  fireEvent.click(inventoryPart().getByRole("button", { name: "Done" }));
  pickItem("Shrine water");
  await typeQuantity("-1");
  const refusal = await screen.findByText("Type a number of 0 or more.");
  expect(refusal.closest('[data-tone="error"]')).not.toBeNull();
  expect(screen.queryByRole("button", { name: "Open" })).toBeNull();
}, 20_000);

test("the toast of an added custom item goes with the step, because Open acts on the part", async () => {
  await openEquipment(cleric());
  await openAddList();
  searchAll("Shrine water");
  fireEvent.click(inventoryPart().getByRole("button", { name: "Add Shrine water" }));
  fireEvent.click(screen.getByRole("button", { name: "Next: Description" }));
  expect(screen.queryByRole("button", { name: "Open" })).toBeNull();
});

test("a Staff of Fire shows its count and the link to change it, and no cost button and no Use button; the form and the way back work", async () => {
  await openEquipment(unequippedFighter20());
  await addItems("Staff of Fire", "Potion of Healing");
  pickItem("Staff of Fire");
  const charges = () => itemPanel().getByRole("group", { name: "Charges" });
  expect(charges().textContent).toMatch(/10.*10/);
  expect(itemPanel().getByText("Fireball")).toBeTruthy();
  const buttons = () =>
    itemPanel()
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label") ?? b.textContent);
  expect(buttons()).toEqual(["Change interactivity", "Remove"]);

  fireEvent.click(itemPanel().getByRole("button", { name: "Change interactivity" }));
  fireEvent.change(itemPanel().getByRole("textbox", { name: "Uses" }), { target: { value: "12" } });
  fireEvent.click(itemPanel().getByRole("button", { name: "Save" }));
  expect(charges().textContent).toMatch(/12.*12/);
  fireEvent.click(itemPanel().getByRole("button", { name: "Back to the SRD interactivity" }));
  expect(charges().textContent).toMatch(/10.*10/);
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();

  // A consumable item has no Use button.
  pickItem("Potion of Healing");
  expect(itemPanel().queryByRole("button", { name: /^Use/ })).toBeNull();
}, 20_000);

test("a starting pick shows in the Inventory: each item of an Explorer's Pack is its own row in Gear (ORC-510)", async () => {
  await openEquipment(cleric());
  await openAddList();
  // A pick keeps the state of the part: the list to add from stays open.
  fireEvent.click(region("Equipment Pack").getByRole("button", { name: "Explorer's Pack" }));
  await notBusy();
  expect(addRowNames()).toHaveLength(5);
  fireEvent.click(inventoryPart().getByRole("button", { name: "Done" }));
  const gear = within(inventoryPart().getByRole("group", { name: "Gear" }))
    .getAllByRole("button")
    .map((row) => row.getAttribute("aria-label"));
  expect(gear).toEqual(expect.arrayContaining(["Backpack", "Bedroll", "Torch ×10", "Waterskin"]));
  expect(gear.filter((name) => name?.includes("Pack"))).toEqual([]);

  // Another pick takes the item in the panel away. The focus does not go to the part.
  pickItem("Bedroll");
  const none = region("Equipment Pack").getByRole("button", { name: "None" });
  none.focus();
  fireEvent.click(none);
  await notBusy();
  expect(itemRows()).not.toContain("Bedroll");
  expect(document.activeElement).toBe(none);
}, 20_000);

test("the part keeps the search and the item when the character changes, also with its first magic item", async () => {
  await openEquipment(unequippedFighter20());
  pickItem("Clothes, common");
  fireEvent.change(inventoryPart().getByRole("textbox", { name: "Search items" }), { target: { value: "clothes" } });
  const e = engine();
  useCharacter.getState().update((now) => e.addInventoryItem(now, "other-magic-items", "bag-of-holding"));
  await waitFor(() => expect(inventoryPart().getByRole<HTMLInputElement>("textbox", { name: "Search items" }).value).toBe("clothes"));
  expect(shownItem()).toBe("Clothes, common");
  expect(itemRows()).toHaveLength(1);
});

test("Escape in the part closes nothing", async () => {
  await openEquipment(cleric());
  await openAddList();
  fireEvent.keyDown(inventoryPart().getByRole("textbox", { name: "Search all items" }), { key: "Escape" });
  expect(inventoryPart().getByRole("button", { name: "Done" })).toBeTruthy();
});

test("Variant encumbrance is off at the start; on, the Weight box shows the mark of the step at once, and off removes the key", async () => {
  await openEquipment(unequippedFighter20());
  const weight = () => inventoryPart().getByRole("button", { name: /^Weight/ }).textContent!;
  const toggle = () => screen.getByRole("checkbox", { name: VARIANT_ENCUMBRANCE });
  expect(toggle()).not.toBeChecked();
  expect(toggle()).toHaveAccessibleDescription(VARIANT_ENCUMBRANCE_RULE);
  // Strength 20: Encumbered over 100 lb., Heavily encumbered over 200 lb., Over capacity over 300 lb.
  await addItems("Plate");
  pickItem("Plate");
  await typeQuantity("2");
  const total = Number(/[\d.]+/.exec(weight())![0]);
  expect(total).toBeGreaterThan(200);
  expect(total).toBeLessThanOrEqual(300);
  expect(weight()).not.toMatch(/ncumbered/);
  fireEvent.click(toggle());
  expect(variantEncumbrance(entity())).toBe(true);
  expect(weight()).toMatch(/^Heavily encumbered/);
  // The switch goes with a saved file.
  const reloaded = readCharacterFile(JSON.stringify(characterFile({ entity: entity() }))).characters[0]!.entity;
  expect(variantEncumbrance(reloaded)).toBe(true);
  fireEvent.click(toggle());
  expect(JSON.stringify(entity())).not.toContain("variant-encumbrance");
  expect(weight()).not.toMatch(/ncumbered/);
}, 20_000);

test("an imported magic item is offered, and wearing it changes the build", async () => {
  const edn = readFileSync(join(charactersDir, "../magic-items/custom-items.edn"), "utf8");
  await useHomebrew.getState().loadMagicItems(engine().readServerEdn(edn));
  try {
    await openEquipment(unequippedFighter20());
    const built = () => engine().evaluate(entity(), useHomebrew.getState().content).built;
    const wis = built().abilities["orcpub.dnd.e5.character/wis"];
    await addItems("Circlet of the Hawk", "Warden's Plate");
    equip("Circlet of the Hawk");
    expect(built().abilities["orcpub.dnd.e5.character/wis"]).toBe(wis + 2);

    // The quantity of a homebrew item changes too.
    await typeQuantity("2");
    expect(storedItems(entity(), "other-magic-items").find((item) => item.key === "circlet-of-the-hawk")?.quantity).toBe(2);

    equip("Warden's Plate");
    expect(built()["worn-armor"]).toBe("wardens-plate");
    // Plate is 18, Warden's Plate adds 2, and the shield of the worn pair 2.
    expect(toSheet(built(), entity()).armorClass).toBe(22);
  } finally {
    for (const { id } of useHomebrew.getState().magicItems) await useHomebrew.getState().removeMagicItem(id);
  }
}, 20_000);
