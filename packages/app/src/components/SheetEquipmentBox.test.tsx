// Tests of the Equipment box with the Inventory (ORC-561, docs/design/inventory.md "The Equipment box"): the group
// Equipped, the lines with their counts and Use buttons, the list that scrolls, and the footer with its doors.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, expect, test, vi } from "vitest";
import { engine, type StrictEntity } from "../engine/engine.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { setFeatureSpent } from "../engine/spent.ts";
import { srdList } from "../engine/srd-lists.ts";
import { removeItem, setItemQuantity } from "../items/item-changes.ts";
import { ADD_ITEM, EQUIPPED, SheetEquipment } from "./SheetEquipment.tsx";
import { current, dialog, fighter, inventoryFor, inventoryTestHooks, itemSheet, type Page, panel, showPage, withItem } from "./test-inventory.tsx";
import { sheet } from "./test-sheet.ts";
import { WEIGHT } from "./WeightPopup.tsx";

inventoryTestHooks();

let gearKeys: string[] = [];
beforeAll(async () => {
  gearKeys = (await srdList("equipment")).map((item) => item.key);
});

/**
 * The play of the sheet page: a change of a count writes its spent uses; Use takes 1 from the quantity; the add
 * handlers make the box show "+ Add item".
 */
const playOf = ({ state, set }: Page): Partial<SheetPlay> => ({
  onUses: (id, spent) => set(setFeatureSpent(engine(), state.entity, [], id, spent)),
  onUseItem: (item) => set(setItemQuantity(engine(), state.entity, item.identity, item.quantity - 1)),
  onAddItem: vi.fn(),
  onCoin: vi.fn(),
  onAddCustom: vi.fn(),
});

const show = (entity: StrictEntity) => showPage(entity, playOf);
const box = () => screen.getByRole("group", { name: "Equipment" });
const lineTexts = () => [...box().querySelectorAll("[data-equipment-line]")].map((line) => line.textContent);

test("given 30 items, the list scrolls in the box with the Gold box, and + Add item and the weight line stay in view", () => {
  let entity = fighter();
  for (const key of gearKeys.slice(0, 30)) entity = withItem(entity, "equipment", key);
  show(entity);
  const scroll = box().querySelector<HTMLElement>("[data-equipment-scroll]")!;
  // The list shows 20 lines of 28px and then scrolls; on a phone it shows all lines.
  expect(scroll.className).toContain("overflow-y-auto");
  expect(scroll.className).toContain("max-h-[calc(20*1.75rem+1.5rem)]");
  expect(scroll.className).toContain("max-[719px]:max-h-none");
  expect(scroll.querySelectorAll("[data-equipment-line]").length).toBeGreaterThan(30);
  expect(within(scroll).getByRole("button", { name: /^Gold, / })).toBeTruthy();
  const footer = box().querySelector<HTMLElement>("[data-equipment-footer]")!;
  expect(scroll.contains(footer)).toBe(false);
  expect(within(footer).getByRole("button", { name: ADD_ITEM })).toBeTruthy();
  expect(within(footer).getByRole("button", { name: /^Weight, .* lb\./ })).toBeTruthy();
  // The link is in the label row, thus a mark of the weight does not move it (ORC-570).
  expect(footer.contains(within(box()).getByRole("button", { name: "Inventory" }))).toBe(false);
});

test("given a Wand of Magic Missiles with 7 charges, the line shows the number 7 in a pill, not circles", () => {
  show(withItem(fighter(), "other-magic-items", "wand-of-magic-missiles"));
  const line = box().querySelector<HTMLElement>('[data-equipment-line="other-magic-items/wand-of-magic-missiles"]')!;
  expect(within(line).queryByRole("slider")).toBeNull();
  const pill = within(line).getByRole("button", { name: /^Wand of Magic Missiles, 7 of 7 charges left$/i });
  expect(pill.textContent).toBe("7");
  // A click on the number opens the count popup with Spend, Regain and Set.
  fireEvent.click(pill);
  const popup = within(screen.getByRole("dialog", { name: /^Wand of Magic Missiles$/i }));
  expect(["Spend", "Regain", "Set to"].map((name) => popup.getByRole("button", { name }).textContent)).toEqual(["Spend", "Regain", "Set to"]);
});

test("given two Wands of Magic Missiles, the line shows one count of 14 charges", () => {
  show(setItemQuantity(engine(), withItem(fighter(), "other-magic-items", "wand-of-magic-missiles"), "other-magic-items/wand-of-magic-missiles", 2));
  expect(within(box()).getAllByRole("button", { name: /^Wand of Magic Missiles, 14 of 14 charges left$/i })).toHaveLength(1);
});

test("an equipped Dagger is in the group Equipped of the box, and one that is not equipped is below its rule", () => {
  /** True when the line of the Dagger is not below the last equipped line, which has the ink rule. */
  const daggerEquipped = () => {
    const lines = [...box().querySelectorAll("[data-equipment-line]")];
    return (
      lines.findIndex((line) => line.getAttribute("data-equipment-line") === "weapons/dagger") <=
      lines.findIndex((line) => line.className.includes("border-ink"))
    );
  };
  show(withItem(fighter(), "weapons", "dagger", true));
  expect(daggerEquipped()).toBe(true);
  cleanup();
  show(withItem(fighter(), "weapons", "dagger"));
  expect(daggerEquipped()).toBe(false);
});

test("given a Pearl of Power, a click on its circle spends the use, and the circle has the slash", () => {
  show(withItem(fighter(), "other-magic-items", "pearl-of-power"));
  const circles = () => within(box()).getByRole("slider", { name: /^Pearl of Power$/i });
  fireEvent.click(circles().querySelector(".ui-slot-circle")!);
  expect(circles().getAttribute("aria-valuetext")).toBe("0 of 1 uses left");
  expect(circles().querySelector(".ui-slot-circle")?.hasAttribute("data-marked")).toBe(true);
});

test("while the Inventory loads, the box shows its lines and keeps the space of the footer, with no control (ORC-570)", () => {
  const { equipment } = itemSheet(fighter());
  const { container } = render(<SheetEquipment equipment={equipment} armorClassOptions={[]} columns={1} inventory={null} onOpenAdd={() => {}} />);
  expect(lineTexts().length).toBeGreaterThan(0);
  expect(container.querySelector(".invisible")?.textContent).toContain(ADD_ITEM);
  // A sheet with no Inventory (the 2024 sheet) has no footer and no space for it.
  cleanup();
  render(<SheetEquipment equipment={equipment} armorClassOptions={[]} columns={1} />);
  expect(box().querySelector(".invisible")).toBeNull();
});

test("the label Equipped and its rule show above and below the equipped items, and not with no equipped item", () => {
  const inventory = inventoryFor(fighter());
  const { rerender } = render(<SheetEquipment equipment={sheet.equipment} armorClassOptions={[]} columns={1} inventory={inventory} />);
  expect(within(box()).getByText(EQUIPPED)).toBeTruthy();
  const lines = [...box().querySelectorAll("[data-equipment-line]")];
  const equipped = inventory.items.filter((item) => item.equipped).length;
  expect(equipped).toBeGreaterThan(0);
  // The equipped items are first, and the last one has the ink rule; the old note "(equipped)" is gone.
  expect(lines.map((line) => line.className.includes("border-ink"))).toEqual(lines.map((_, index) => index === equipped - 1));
  expect(box().textContent).not.toContain("(equipped)");
  const none = { ...inventory, items: inventory.items.map((item) => ({ ...item, equipped: false })) };
  rerender(<SheetEquipment equipment={sheet.equipment} armorClassOptions={[]} columns={1} inventory={none} />);
  expect(within(box()).queryByText(EQUIPPED)).toBeNull();
  expect(box().querySelector(".border-ink")).toBeNull();
});

test("an item of a pick shows its new quantity, and a removed item of a pick has no line", () => {
  const e = engine();
  const changed = setItemQuantity(e, fighter(), "weapons/handaxe", 3);
  show(changed);
  expect(lineTexts()).toContain("Handaxe ×3");
  const removed = removeItem(e, changed, e.evaluate(changed).built, "weapons/handaxe")!.entity;
  show(removed);
  expect(screen.getAllByRole("group", { name: "Equipment" }).at(-1)?.textContent).not.toContain("Handaxe");
});

test("+ Add item opens the popup in the list to add from", () => {
  show(fighter());
  fireEvent.click(within(box()).getByRole("button", { name: ADD_ITEM }));
  expect(dialog().getByRole("button", { name: "Done" })).toBeTruthy();
});

test("the name of a line opens the popup with its item in the panel", () => {
  show(fighter());
  fireEvent.click(within(box()).getByRole("button", { name: /^Handaxe/ }));
  expect(panel().getByRole("heading", { name: /^Handaxe/ })).toBeTruthy();
});

const POTION = "other-magic-items/potion-of-healing";
/** The entity with `n` Potions of Healing. */
const withPotions = (n: number) => setItemQuantity(engine(), withItem(fighter(), "other-magic-items", "potion-of-healing"), POTION, n);
const potionLine = () => box().querySelector<HTMLElement>(`[data-equipment-line="${POTION}"]`);
const potionUse = () => within(potionLine()!).getByRole("button", { name: /^Use Potion of Healing$/i });

test("given a Potion of Healing at quantity 0, its line stays and its Use button is disabled", () => {
  show(withPotions(0));
  expect(potionLine()).not.toBeNull();
  expect(potionUse().getAttribute("aria-disabled") ?? potionUse().getAttribute("disabled")).not.toBeNull();
});

test("given a Potion of Healing at quantity 1, a click on Use in the box takes 1 from the quantity", async () => {
  show(withPotions(1));
  fireEvent.click(potionUse());
  await waitFor(() => expect(inventoryFor(current).items.find((item) => item.identity === POTION)?.quantity).toBe(0));
});

/** The Equipment box of the fighter with the weight of the Inventory changed to `total` of `capacity`. */
function renderWeight(total: number, capacity: number, mark: "Over capacity" | null) {
  const inventory = inventoryFor(fighter());
  render(
    <SheetEquipment
      equipment={sheet.equipment}
      armorClassOptions={[]}
      columns={1}
      inventory={{ ...inventory, weight: { ...inventory.weight, total, capacity, mark } }}
      onOpenInventory={vi.fn()}
    />,
  );
  return within(box().querySelector<HTMLElement>("[data-equipment-footer]")!);
}

test("over the capacity, the weight button reads Weight, then the mark Over capacity, then the numbers", () => {
  const footer = renderWeight(160, 150, "Over capacity");
  const button = footer.getByRole("button", { name: /^Weight/ });
  expect(button.textContent).toBe(`${WEIGHT}Over capacity160 / 150 lb.`);
});

test("at a total equal to the capacity, the weight button has no mark", () => {
  const footer = renderWeight(150, 150, null);
  expect(footer.getByRole("button", { name: /^Weight/ }).textContent).toBe(`${WEIGHT}150 / 150 lb.`);
});
