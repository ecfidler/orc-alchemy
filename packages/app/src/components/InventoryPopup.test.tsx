// Tests of the Inventory popup (ORC-556, docs/design/inventory.md "The Inventory" and "Keyboard and screen reader"): the
// doors of the Equipment box, the header boxes, the list and its search, the item panel, the phone views and the focus.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addCustomItem, itemWeights, setCarried } from "../engine/equipment.ts";
import { toSheet } from "../engine/sheet.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { srdList } from "../engine/srd-lists.ts";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { type ItemInfoOf, itemInfoOf } from "../items/equipped.ts";
import { changeItemFacts } from "../items/facts.ts";
import { loadItemViewData } from "../items/ItemView.tsx";
import { type Inventory, inventoryOf } from "../items/inventory.ts";
import { loadItemData } from "../items/item-data.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { InventoryPopup } from "./InventoryPopup.tsx";

let info: ItemInfoOf;
let engineWeights: Map<string, number>;
let gearKeys: string[];
let rules: WeightRules;
beforeAll(async () => {
  rules = await loadWeightRules();
  await loadEngine();
  await loadItemData();
  info = itemInfoOf(await srdList("armor"), await srdList("magic-items"));
  engineWeights = await itemWeights();
  gearKeys = (await srdList("equipment")).filter((item) => typeof item.items !== "object").map((item) => item.key);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const readJson = (file: string) => JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters", file), "utf8"));
/** fighter-20: plate and a shield worn, a +1 longsword, an attuned Amulet of Health; a longsword, a handaxe and chain mail from the picks. */
const fighter = (): StrictEntity => readJson("fighter-20.strict.json");

/** Adds an item that is not equipped to a stored list. */
function withItem(entity: StrictEntity, list: string, key: string) {
  const e = engine();
  return setCarried(e, e.addInventoryItem(entity, list, key) as StrictEntity, list, key, false);
}

const built = (entity: StrictEntity) => engine().evaluate(entity).built;
const inventoryFor = (entity: StrictEntity): Inventory => inventoryOf(entity, built(entity), { info, itemName: keyToName, engineWeights, rules });

const inRouter = (element: ReactElement) => render(<RouterProvider router={createMemoryRouter([{ path: "*", element }])} />);

/** The sheet of the character with its Inventory, as the sheet page shows it. */
const showSheet = (entity: StrictEntity) => inRouter(<CharacterSheet sheet={toSheet(built(entity), entity)} inventory={inventoryFor(entity)} />);

/** The popup alone, open with the item of `at`. */
const showPopup = (inventory: Inventory, at?: string) => inRouter(<InventoryPopup open onOpenChange={() => {}} inventory={inventory} at={at} />);

const dialog = () => within(screen.getByRole("dialog", { name: "Inventory" }));
/** The headings of the groups and the names of their rows. */
const listGroups = () =>
  dialog()
    .queryAllByRole("group")
    .filter((group) => group.querySelector("ul"))
    .map((group): [string, string[]] => [
      group.querySelector("h3")?.textContent ?? "",
      within(group)
        .getAllByRole("button")
        .map((row) => row.getAttribute("aria-label") ?? ""),
    ]);
const panelHeading = () => document.querySelector("[data-pane=item] h3");

/** Stubs matchMedia, so the popup has its phone layout (600px and less). */
const asPhone = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width: 600px"), addEventListener() {}, removeEventListener() {} }));

test("a character with 40 items: a click on a name in the box opens the popup with that item, and the search finds it", async () => {
  let entity = fighter();
  for (const key of gearKeys.slice(0, 40)) entity = withItem(entity, "equipment", key);
  const name = keyToName(gearKeys[25]);
  showSheet(entity);
  const box = within(screen.getByRole("group", { name: "Equipment" }));
  const door = box.getByRole("button", { name });
  door.focus();
  fireEvent.click(door);
  await waitFor(() => expect(panelHeading()?.textContent).toBe(name));
  // The focus goes to the panel heading, and the row of the item is the current row.
  expect(document.activeElement).toBe(panelHeading());
  expect(dialog().getByRole("button", { name, current: true })).toBeTruthy();
  // The search finds the item by a part of its name, and the panel keeps its item.
  fireEvent.change(dialog().getByRole("textbox", { name: "Search items" }), { target: { value: name.slice(1, 5).toLowerCase() } });
  expect(
    dialog()
      .getAllByRole("button", { current: true })
      .map((row) => row.getAttribute("aria-label")),
  ).toContain(name);
  fireEvent.change(dialog().getByRole("textbox", { name: "Search items" }), { target: { value: "zzz" } });
  expect(dialog().getByText("No items match.")).toBeTruthy();
  expect(panelHeading()?.textContent).toBe(name);
  // Escape clears the search first; the second Escape closes the popup, and the focus goes back to the door.
  fireEvent.keyDown(dialog().getByRole("textbox", { name: "Search items" }), { key: "Escape" });
  expect(dialog().getByRole("textbox", { name: "Search items" })).toHaveValue("");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(document.activeElement).toBe(door);
});

test("the link Inventory opens the popup with the first item; the groups have headings and no empty group", async () => {
  showSheet(withItem(fighter(), "weapons", "dagger"));
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  const groups = listGroups();
  expect(groups.map(([heading]) => heading)).toEqual(["Equipped", "Weapons", "Armor", "Gear", "Treasure"]);
  // The equipped Longsword is in Equipped and the Dagger in Weapons.
  expect(groups[0][1]).toContain("Longsword");
  expect(groups[1][1]).toEqual(["Dagger"]);
  // The first item of the list is in the panel.
  await waitFor(() => expect(panelHeading()?.textContent).toBe(groups[0][1][0].replace(/ ×\d+$/, "")));
});

test("the search: dag shows the Dagger only, and the X clears it", () => {
  const inventory = inventoryFor(withItem(fighter(), "weapons", "dagger"));
  showPopup(inventory, inventory.items[0].identity);
  const search = dialog().getByRole("textbox", { name: "Search items" });
  fireEvent.change(search, { target: { value: "dag" } });
  expect(listGroups()).toEqual([["Weapons", ["Dagger"]]]);
  fireEvent.click(dialog().getByRole("button", { name: "Clear the search" }));
  expect(search).toHaveValue("");
  expect(document.activeElement).toBe(search);
});

test("the header boxes: Weight, Attuned and Gold, and the mark Over the limit as text past the limit", () => {
  let entity = fighter();
  for (const key of ["ring-of-protection", "cloak-of-protection", "pearl-of-power"])
    entity = setCarried(engine(), engine().addInventoryItem(entity, "other-magic-items", key) as StrictEntity, "other-magic-items", key, true);
  const inventory = inventoryFor(entity);
  showPopup(inventory, inventory.items[0].identity);
  const weight = inventory.weight;
  expect(dialog().getByRole("group", { name: "Weight" }).textContent).toBe(`${weight.total} / ${weight.capacity} lb.Weight`);
  expect(dialog().getByRole("group", { name: "Attuned" }).textContent).toBe("Over the limit4 / 3Attuned");
  expect(dialog().getByRole("group", { name: "Gold" }).textContent).toBe("15Gold");
});

test("a row shows the quantity, the blue mark of the uses and the tag Attuned; the mark reads in words", () => {
  const e = engine();
  let entity = setCarried(e, e.addInventoryItem(fighter(), "other-magic-items", "wand-of-web") as StrictEntity, "other-magic-items", "wand-of-web", true);
  entity = withItem(entity, "weapons", "dagger");
  const inventory = inventoryFor(entity);
  showPopup(inventory, "other-magic-items/wand-of-web");
  const row = dialog().getByRole("button", { name: "Wand Of Web, 7 of 7 charges left, Attuned" });
  expect(row.textContent).toBe("Wand Of Web7 / 7Attuned");
  expect(dialog().getByRole("button", { name: "Handaxe ×2" }).textContent).toBe("Handaxe ×2");
  // The quantity box: the quantity, the uses as text and when they come back.
  const box = document.querySelector("[data-pane=item] dl");
  expect(box?.textContent).toBe("Quantity1Uses7 / 77 of 7 charges leftComes backDawn (1d6 + 1)");
});

test("the item panel of a custom item: the type line, the notes one time, and no link", () => {
  const e = engine();
  let entity = addCustomItem(e, fighter(), "custom-equipment");
  const [, id] = JSON.stringify(entity).match(/"~:orc-alchemy.items\/id":"(\w+)"/) ?? [];
  entity = changeItemFacts(e, entity, `custom/${id}`, { weight: 0.5, notes: "Water from the shrine." });
  showPopup(inventoryFor(entity), `custom/${id}`);
  const panel = within(document.querySelector<HTMLElement>("[data-pane=item]")!);
  expect(panel.getByText("Custom item, gear")).toBeTruthy();
  expect(panel.getAllByText("Water from the shrine.")).toHaveLength(1);
  expect(panel.getByText("Notes")).toBeTruthy();
  expect(panel.queryByRole("link")).toBeNull();
});

/** The pane of the item, and the rows of its fact lists. */
const itemPane = () => document.querySelector<HTMLElement>("[data-pane=item]")!;
const shownFacts = () =>
  Object.fromEntries([...itemPane().querySelectorAll("dl > div")].map((row) => [row.querySelector("dt")?.textContent, row.querySelector("dd")?.textContent]));
const follows = (first: Node, second: Node) => (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

test("the item panel from the top: the name, the type line, the quantity box, then the facts", async () => {
  showPopup(inventoryFor(withItem(fighter(), "weapons", "dagger")), "weapons/dagger");
  const line = await within(itemPane()).findByText("Simple melee weapon");
  await waitFor(() => expect(itemPane().querySelectorAll("dl")).toHaveLength(2));
  const [box, facts] = itemPane().querySelectorAll("dl");
  expect(follows(itemPane().querySelector("h3")!, line)).toBe(true);
  expect(follows(line, box)).toBe(true);
  expect(follows(box, facts)).toBe(true);
  // The item view leaves out its own line.
  expect(within(itemPane()).getAllByText("Simple melee weapon")).toHaveLength(1);
});

test("given a Dice set, which has no weight, when the panel shows it, then the weight is a dash", async () => {
  showPopup(inventoryFor(withItem(fighter(), "equipment", "dice-set")), "equipment/dice-set");
  await waitFor(() => expect(shownFacts().Weight).toBe("—"));
});

test("a coin is a row of Treasure; its panel has no link and no weight", async () => {
  const inventory = inventoryFor(fighter());
  showPopup(inventory, "treasure/gp");
  expect(listGroups().at(-1)?.[0]).toBe("Treasure");
  expect(itemPane().querySelector("dl")?.textContent).toBe("Quantity15");
  // The item view of a coin, once loaded, shows no fact.
  await act(() => loadItemViewData("treasure", "gp"));
  expect(shownFacts().Weight).toBeUndefined();
  expect(within(itemPane()).queryByRole("link")).toBeNull();
});

test("a homebrew item has the type line Homebrew, and no tag Homebrew", () => {
  // As a saved character keeps a homebrew wand after the user turned its pack off.
  const entity = fighter() as Record<string, { "~:orcpub.entity.strict/key": string; "~:orcpub.entity.strict/options": object[] }[]>;
  entity["~:orcpub.entity.strict/selections"]
    .find((selection) => selection["~:orcpub.entity.strict/key"] === "~:other-magic-items")
    ?.["~:orcpub.entity.strict/options"].push({ "~:orcpub.entity.strict/key": "~:wand-of-embers" });
  showPopup(inventoryFor(entity), "other-magic-items/wand-of-embers");
  const line = within(itemPane()).getByText("Homebrew");
  expect(line.tagName).toBe("P");
  expect(follows(line, itemPane().querySelector("dl")!)).toBe(true);
});

test("a character with no items, and a panel with no item", async () => {
  showPopup({ items: [], attunement: { keys: [], count: 0, over: false }, gold: 0, weight: { total: 0, capacity: 150, mark: null }, info });
  expect(dialog().getByText("This character has no items.")).toBeTruthy();
  // With the list, the focus is in the search field.
  await waitFor(() => expect(document.activeElement).toBe(dialog().getByRole("textbox", { name: "Search items" })));
  cleanup();
  showPopup(inventoryFor(fighter()));
  expect(dialog().getByText("Select an item to read it.")).toBeTruthy();
});

test("the arrow keys move between the rows, and Enter shows the item", async () => {
  const inventory = inventoryFor(fighter());
  showPopup(inventory, inventory.items[0].identity);
  const rows = dialog()
    .getAllByRole("button")
    .filter((button) => button.hasAttribute("data-item-row"));
  rows[0].focus();
  fireEvent.keyDown(rows[0], { key: "ArrowDown" });
  expect(document.activeElement).toBe(rows[1]);
  fireEvent.keyDown(rows[1], { key: "End" });
  expect(document.activeElement).toBe(rows.at(-1));
  // A row is a button: Enter clicks it.
  fireEvent.click(rows.at(-1)!);
  await waitFor(() => expect(panelHeading()?.textContent).toBe(inventory.items.at(-1)?.name));
});

test("on a phone the list and the item are two views, with Back to the list", async () => {
  asPhone();
  const inventory = inventoryFor(fighter());
  showPopup(inventory, inventory.items[1].identity);
  expect(document.querySelector("[data-pane=list]")).toHaveAttribute("hidden");
  await waitFor(() => expect(document.activeElement).toBe(panelHeading()));
  act(() => fireEvent.click(dialog().getByRole("button", { name: "Back to the list" })));
  expect(document.querySelector("[data-pane=item]")).toHaveAttribute("hidden");
  expect(document.activeElement?.getAttribute("data-item-row")).toBe(inventory.items[1].identity);
  fireEvent.click(dialog().getByRole("button", { name: inventory.items[2].name }));
  expect(document.querySelector("[data-pane=list]")).toHaveAttribute("hidden");
  expect(panelHeading()?.textContent).toBe(inventory.items[2].name);
});

test("the builder preview has no door", () => {
  const entity = fighter();
  inRouter(<CharacterSheet sheet={toSheet(built(entity), entity)} preview />);
  expect(screen.queryByRole("button", { name: "Inventory" })).toBeNull();
});
