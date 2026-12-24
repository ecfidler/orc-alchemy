// Tests of the coin popup and the weight popup (ORC-564, docs/design/inventory.md "The coin popup" and "The weight
// popup"), from their two doors: the Equipment box of the sheet and the header of the Inventory popup.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { engine, type StrictEntity } from "../engine/engine.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { changeCoin } from "../items/coins.ts";
import { setItemSize, setVariantEncumbrance } from "../items/facts.ts";
import { COIN_HINT } from "./CoinPopup.tsx";
import { current, fighter, inventoryFor, inventoryTestHooks, type Page, showPage, withItem } from "./test-inventory.tsx";

inventoryTestHooks();

/** The play of the sheet page: a typed text of a coin applies, or its refusal shows. */
const playOf = ({ state, built, set, refuse }: Page): Partial<SheetPlay> => ({
  onCoin: (coin, text) => {
    const result = changeCoin(engine(), state.entity, built, coin, text);
    if ("refusal" in result) refuse(result.refusal);
    else set(result.entity);
  },
});

const withGold = (count: number): StrictEntity => {
  const entity = fighter();
  return (changeCoin(engine(), entity, engine().evaluate(entity).built, "gp", String(count)) as { entity: StrictEntity }).entity;
};
const gp = () => inventoryFor(current).coins.gp;
const toast = () => document.querySelector("[data-toast-status]")?.textContent;

/** The box or the header that holds the doors: of the sheet, or of the Inventory popup, which this opens. */
const DOORS = {
  "the Equipment box": () => screen.getByRole("group", { name: "Equipment" }),
  "the Inventory popup": () => {
    if (!screen.queryByRole("dialog", { name: "Inventory" })) fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
    return screen.getByRole("dialog", { name: "Inventory" });
  },
};

/** Opens the popup of a door, and gives the button and the popup. */
function openFrom(door: HTMLElement, name: RegExp, title: string) {
  const button = within(door).getByRole("button", { name });
  button.focus();
  fireEvent.click(button);
  return { button, popup: within(screen.getByRole("dialog", { name: title })) };
}

for (const [name, door] of Object.entries(DOORS)) {
  test(`${name}: the coin popup has one field for each coin; 230 gp and "+15" give 245, and "-500" is refused`, async () => {
    showPage(withGold(230), playOf);
    const { button, popup } = openFrom(door(), /^Gold, 230$/, "Coins");
    expect(popup.getAllByRole("textbox").map((field) => field.getAttribute("aria-label"))).toEqual(["Copper", "Silver", "Electrum", "Gold", "Platinum"]);
    expect(popup.getByText(COIN_HINT)).toBeTruthy();
    const field = popup.getByRole("textbox", { name: "Gold" });
    expect(field).toHaveValue("230");

    // Enter saves, the popup stays open, and the field shows the new count.
    fireEvent.change(field, { target: { value: "+15" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(gp()).toBe(245);
    expect(field).toHaveValue("245");
    expect(button).toHaveAccessibleName("Gold, 245");
    // The blur after Enter does not add 15 again.
    fireEvent.blur(field);
    expect(gp()).toBe(245);

    // A blur saves too; a count below 0 is refused, and the field shows the count again.
    fireEvent.change(field, { target: { value: "-500" } });
    fireEvent.blur(field);
    expect(gp()).toBe(245);
    expect(field).toHaveValue("245");
    expect(toast()).toBe("Not enough gold: 245 gp, less than 500. The count did not change.");
    fireEvent.change(field, { target: { value: "ten" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(toast()).toBe("Type a new count, or + or - and an amount.");

    // Escape closes only the small popup, saves a valid text one time, and the focus goes back to the box.
    fireEvent.change(field, { target: { value: "+5" } });
    fireEvent.keyDown(field, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Coins" })).toBeNull());
    expect(gp()).toBe(250);
    expect(screen.queryByRole("dialog", { name: "Inventory" }) !== null).toBe(name === "the Inventory popup");
    await waitFor(() => expect(document.activeElement).toBe(button));
  });

  test(`${name}: the weight popup shows the parts, the capacity with its reason, the mark and the steps`, async () => {
    // Strength 20. The size and the switch are in the record.
    const e = engine();
    const entity = setVariantEncumbrance(e, setItemSize(e, withGold(230), "tiny"), true);
    const { weight } = inventoryFor(entity);
    showPage(entity, playOf);
    const { button, popup } = openFrom(door(), /^Weight, /, "Weight");
    expect(button).toHaveAccessibleName(`Weight, ${weight.total} / 150 lb., ${weight.mark}`);
    expect(popup.getAllByRole("term").map((term) => [term.textContent, term.nextElementSibling?.textContent])).toEqual([
      ["Items", `${weight.items} lb.`],
      ["Coins", "4.6 lb."],
      ["Total", `${weight.mark}${weight.total} lb.`],
      ["Carrying capacity", "150 lb."],
    ]);
    expect(popup.getByText("Strength 20 × 15 lb. × 0.5 (Tiny)")).toBeTruthy();
    expect(popup.getAllByRole("listitem").map((step) => step.textContent)).toEqual([
      "Encumbered, more than 50 lb.",
      "Heavily encumbered, more than 100 lb.",
      "Over capacity, more than 150 lb.",
    ]);
    expect(popup.queryByRole("textbox")).toBeNull();
    expect(popup.queryByRole("button")).toBeNull();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Weight" })).toBeNull());
    expect(screen.queryByRole("dialog", { name: "Inventory" }) !== null).toBe(name === "the Inventory popup");
  });
}

test("with Variant encumbrance off, the weight popup has no steps, and under the capacity it has no mark", () => {
  showPage(withItem(fighter(), "equipment", "dice-set"), playOf);
  const { popup } = openFrom(DOORS["the Equipment box"](), /^Weight, .* \/ 300 lb\.$/, "Weight");
  expect(popup.queryByRole("list")).toBeNull();
  expect(popup.getByText("Total").nextElementSibling?.textContent).toMatch(/^[\d.]+ lb\.$/);
});

test("a read-only sheet: the Gold box is not a button in the two doors, and the weight popup opens", () => {
  showPage(fighter(), null);
  const box = DOORS["the Equipment box"]();
  expect(within(box).queryByRole("button", { name: /^Gold/ })).toBeNull();
  expect(within(box).getByRole("group", { name: "Gold" }).textContent).toBe("15");
  const inventory = DOORS["the Inventory popup"]();
  expect(within(inventory).queryByRole("button", { name: /^Gold/ })).toBeNull();
  expect(within(inventory).getByRole("group", { name: "Gold" }).textContent).toBe("15Gold");
  expect(openFrom(inventory, /^Weight, /, "Weight").popup.getByText("Carrying capacity")).toBeTruthy();
});
