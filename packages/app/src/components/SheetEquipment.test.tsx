// The tests of the Equipment box of the character sheet. Each test renders the whole sheet.
import { cleanup, render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { renderAtWidth, sheet, sheetTestHooks } from "./test-sheet.ts";

sheetTestHooks();

test("the Gold box adds up the coins as gold pieces, and the coins leave the equipment list", () => {
  const coin = (key: string, quantity: number) => ({ key, name: key.toUpperCase(), quantity, equipped: false });
  const treasure = [coin("cp", 5), coin("sp", 14), coin("ep", 1), coin("gp", 37), coin("pp", 2), { key: "ruby", name: "Ruby", quantity: 1, equipped: false }];
  render(<CharacterSheet sheet={{ ...sheet, equipment: { ...sheet.equipment, treasure } }} />);
  // 0.05 + 1.4 + 0.5 + 37 + 20
  expect(screen.getByLabelText("Gold").textContent).toBe("58.95");
  const equipment = within(screen.getByRole("group", { name: "Equipment" }));
  expect(equipment.getByText("Ruby")).toBeTruthy();
  expect(equipment.queryByText("GP")).toBeNull();
});

test("in two columns the lines go down the first column, then down the second under the Gold box (ORC-498)", () => {
  const item = (index: number) => ({ key: `item-${index}`, name: `Item ${index}`, quantity: 1, equipped: false });
  const other = Array.from({ length: 7 }, (_, index) => item(index + 1));
  const sevenItems = { ...sheet, equipment: { weapons: [], armor: [], magicItems: [], other, treasure: [] } };
  const { container } = render(<CharacterSheet sheet={sevenItems} />);
  const lines = (column: string) => [...container.querySelectorAll(`[data-equipment-column="${column}"] p`)].map((line) => line.textContent);
  // The Gold box is about two lines tall, so the first column has ceil((7 + 2) / 2) = 5 lines and the second has 2.
  expect(lines("1")).toEqual(["Item 1", "Item 2", "Item 3", "Item 4", "Item 5"]);
  expect(lines("2")).toEqual(["Item 6", "Item 7"]);
  // The column balance chooses two columns when nothing is laid out, as in jsdom (a tie).
  const list = container.querySelector("[data-equipment-list]");
  expect(list?.getAttribute("data-equipment-list")).toBe("2");
  // The Gold box is first in the DOM, as in one column, so the reading order does not change.
  expect(list?.firstElementChild?.textContent).toBe("0Gold");
  // The narrow builder preview has one column of parts, thus one Equipment column; all lines are in the first one.
  cleanup();
  renderAtWidth(390, <CharacterSheet sheet={sevenItems} preview />);
  expect(document.querySelector("[data-equipment-list]")?.getAttribute("data-equipment-list")).toBe("1");
  expect(document.querySelectorAll('[data-equipment-column="1"] p')).toHaveLength(7);
});

test("a custom item is a gear line with its quantity, its name and its carried state (ORC-121)", () => {
  const other = [...sheet.equipment.other, { key: "custom-equipment:0", name: "Lucky Coin", quantity: 2, equipped: true }];
  const treasure = [...sheet.equipment.treasure, { key: "custom-treasure:0", name: "Ruby", quantity: 1, equipped: false }];
  render(<CharacterSheet sheet={{ ...sheet, equipment: { ...sheet.equipment, other, treasure } }} />);
  const equipment = within(screen.getByRole("group", { name: "Equipment" }));
  expect(equipment.getByText("Lucky Coin").closest("p")?.textContent).toBe("Lucky Coin ×2");
  expect(equipment.getByText("Ruby").closest("p")?.textContent).toBe("Ruby");
});

test("only the armor and the shield of the AC that shows have the note (equipped), not an equipped weapon (ORC-485)", () => {
  const item = (key: string, name: string) => ({ key, name, quantity: 1, equipped: true });
  const equipment = {
    ...sheet.equipment,
    weapons: [item("longsword", "Longsword")],
    armor: [item("chain-mail", "Chain Mail"), item("leather", "Leather"), item("shield", "Shield")],
  };
  render(<CharacterSheet sheet={{ ...sheet, equipment }} />);
  const lines = within(screen.getByRole("group", { name: "Equipment" }))
    .getAllByRole("paragraph")
    .map((line) => line.textContent);
  expect(lines).toEqual(["Longsword", "Chain Mail (equipped)", "Leather", "Shield (equipped)"]);
});

test("an AC pick of a pair that is not equipped gives no note to that pair, and none to the worn armor that is not shown (ORC-485)", () => {
  const item = (key: string, name: string, equipped: boolean) => ({ key, name, quantity: 1, equipped });
  const equipment = { ...sheet.equipment, armor: [item("chain-mail", "Chain Mail", true), item("leather", "Leather", false), item("shield", "Shield", false)] };
  const armorClassOptions = [
    { armor: { key: "chain-mail", name: "Chain Mail" }, shield: null, ac: 16, worn: true, shown: false },
    { armor: { key: "leather", name: "Leather" }, shield: { key: "shield", name: "Shield" }, ac: 15, worn: false, shown: true },
  ];
  render(<CharacterSheet sheet={{ ...sheet, equipment, armorClassOptions }} />);
  const lines = within(screen.getByRole("group", { name: "Equipment" }))
    .getAllByRole("paragraph")
    .map((line) => line.textContent);
  expect(lines).toEqual(["Chain Mail", "Leather", "Shield"]);
});
