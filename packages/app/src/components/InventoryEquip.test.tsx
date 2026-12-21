// Tests of Equip and Attune (ORC-557, docs/design/inventory.md "Equipped", "Attuned", "The header boxes", "The item
// panel", "Equip and Attune" and "Keyboard and screen reader"; sheet-interactivity.md "The Show AC for menu"): the
// checkbox of the item panel and the menu "Show AC for" change the sheet at once, as the sheet page does.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pickOption } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addCustomItem, hand, itemWeights, setCarried } from "../engine/equipment.ts";
import { acPick, setAcPick } from "../engine/play.ts";
import { toSheet } from "../engine/sheet.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { srdList } from "../engine/srd-lists.ts";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { equipPair, type ItemInfoOf, type ItemsContext, itemInfoOf, setWornPair } from "../items/equipped.ts";
import { equipInventoryItem, inventoryNameOf, inventoryOf } from "../items/inventory.ts";
import { loadItemData } from "../items/item-data.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { playMocks } from "./test-sheet.ts";

let info: ItemInfoOf;
let engineWeights: Map<string, number>;
let rules: WeightRules;
beforeAll(async () => {
  rules = await loadWeightRules();
  await loadEngine();
  await loadItemData();
  info = itemInfoOf(await srdList("armor"), await srdList("magic-items"));
  engineWeights = await itemWeights();
});
afterEach(cleanup);

const readJson = (file: string) => JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters", file), "utf8"));
/** fighter-20: plate and a shield worn, a +1 longsword, an attuned Amulet of Health; a longsword, a handaxe and chain mail from the picks. */
const fighter = (): StrictEntity => readJson("fighter-20.strict.json");
const VALUES = "~:orcpub.entity.strict/values";
/** fighter-20 with no worn armor and no wielded shield. */
const unworn = (): StrictEntity => {
  const strict = fighter() as Record<string, Record<string, unknown>>;
  for (const key of ["worn-armor", "wielded-shield"]) delete strict[VALUES]![`~:orcpub.dnd.e5.character/${key}`];
  return strict;
};

/** Adds an item to a stored list, with its flag on or off. */
function withItem(entity: StrictEntity, list: string, key: string, on = false): StrictEntity {
  const e = engine();
  return setCarried(e, e.addInventoryItem(entity, list, key) as StrictEntity, list, key, on);
}

const ctxOf = (entity: StrictEntity): ItemsContext => ({ entity, built: engine().evaluate(entity).built, info });

/** The last entity of the sheet page of the test. */
let current: StrictEntity;

/** The sheet page with its Inventory: the checkbox and the menu "Show AC for" write the change and give the toast. */
function SheetPage({ initial, withPlay = true }: { initial: StrictEntity; withPlay?: boolean }) {
  const [state, setState] = useState({ entity: initial, status: "", key: 0 });
  current = state.entity;
  const ctx = ctxOf(state.entity);
  const inventory = inventoryOf(state.entity, ctx.built, { info, itemName: keyToName, engineWeights, rules });
  const apply = (change: { entity: StrictEntity; status: string } | null) =>
    change && setState((last) => ({ entity: change.entity, status: change.status, key: last.key + 1 }));
  const play = {
    ...playMocks(),
    status: state.status,
    statusKey: state.key,
    onEquip: (item: Parameters<typeof equipInventoryItem>[3], on: boolean) => apply(equipInventoryItem(engine(), ctx, inventory, item, on)),
    onAcPick: (pick: { armor: string | null; shield: string | null }) => apply(equipPair(engine(), ctx, pick, inventoryNameOf(inventory))),
  };
  return <CharacterSheet sheet={toSheet(ctx.built, state.entity)} inventory={inventory} play={withPlay ? play : undefined} />;
}

const show = (entity: StrictEntity, withPlay = true) =>
  render(<RouterProvider router={createMemoryRouter([{ path: "*", element: <SheetPage initial={entity} withPlay={withPlay} /> }])} />);

const dialog = () => within(screen.getByRole("dialog", { name: "Inventory" }));
const panel = () => within(document.querySelector<HTMLElement>("[data-pane=item]")!);
/** Opens the popup and shows the item of the row with the name in the panel. */
function openItem(name: string) {
  if (!screen.queryByRole("dialog")) fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  fireEvent.click(dialog().getByRole("button", { name: new RegExp(`^${name}( ×\\d+)?(,|$)`) }));
}
/** The names of the rows of a group of the list. */
const groupRows = (heading: string) => {
  const group = dialog()
    .queryAllByRole("group")
    .find((g) => g.querySelector("h3")?.textContent === heading);
  return group
    ? within(group)
        .getAllByRole("button")
        .map((row) => row.getAttribute("aria-label"))
    : [];
};
/** The names of the rows of the Attacks table. */
const attackRows = () =>
  // The open popup hides the sheet from the screen reader, thus the query takes the hidden elements too.
  within(screen.getByRole("group", { name: "Attacks", hidden: true }))
    .getAllByRole("row", { hidden: true })
    .slice(1)
    .map((row) => row.querySelector("td")?.textContent);

test("when the user checks Equipped on a Dagger, it moves to the group Equipped and the Attacks table gets a Dagger row; out of use, the row goes", () => {
  show(withItem(fighter(), "weapons", "dagger"));
  expect(attackRows()).not.toContain("Dagger");
  openItem("Dagger");
  expect(groupRows("Weapons")).toEqual(["Dagger"]);
  const box = panel().getByRole("checkbox", { name: "Equipped: Dagger" });
  expect(box).not.toBeChecked();
  act(() => fireEvent.click(box));
  expect(panel().getByRole("checkbox", { name: "Equipped: Dagger" })).toBeChecked();
  expect(groupRows("Equipped")).toContain("Dagger");
  expect(attackRows()).toContain("Dagger");
  // The change has no toast.
  expect(screen.queryByText(/equipped in place of/)).toBeNull();
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Dagger" })));
  expect(attackRows()).not.toContain("Dagger");
});

test("when the user equips a Longsword of a pick that was out of use, the Attacks table gets a Longsword row", () => {
  show(fighter());
  openItem("Longsword");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Longsword" })));
  expect(attackRows()).not.toContain("Longsword");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Longsword" })));
  expect(attackRows()).toContain("Longsword");
  expect(groupRows("Equipped")).toContain("Longsword");
});

test("given Leather armor equipped, when the user equips Hide armor, the Leather is not equipped and the toast names the two items", async () => {
  let entity = withItem(withItem(fighter(), "armor", "leather"), "armor", "hide");
  entity = setWornPair(engine(), ctxOf(entity), { armor: "leather", shield: null }).entity;
  show(entity);
  openItem("Hide");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Hide" })));
  expect(await screen.findByText("Hide equipped in place of Leather.")).toBeTruthy();
  expect(groupRows("Equipped")).toContain("Hide");
  expect(groupRows("Armor")).toContain("Leather");
  expect(hand(current, "worn-armor")).toBe("hide");
});

test("given 3 attuned items, attuning a Pearl of Power shows 4 / 3 in the danger colour with Over the limit; ending one shows 3 / 3 with no mark", () => {
  let entity = fighter();
  for (const key of ["ring-of-protection", "cloak-of-protection"]) entity = withItem(entity, "other-magic-items", key, true);
  show(withItem(entity, "other-magic-items", "pearl-of-power"));
  openItem("Pearl Of Power");
  const attuned = () => dialog().getByRole("group", { name: "Attuned" });
  expect(attuned().textContent).toBe("3 / 3Attuned");
  const box = panel().getByRole("checkbox", { name: "Attuned: Pearl Of Power" });
  act(() => fireEvent.click(box));
  expect(attuned().textContent).toBe("Over the limit4 / 3Attuned");
  expect(within(attuned()).getByText("4 / 3").className).toContain("text-danger");
  // No toast, and no line in the panel.
  expect(screen.queryByText(/limit/, { selector: "[data-pane=item] *" })).toBeNull();
  openItem("Cloak Of Protection");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Attuned: Cloak Of Protection" })));
  expect(attuned().textContent).toBe("3 / 3Attuned");
  expect(within(attuned()).getByText("3 / 3").className).not.toContain("text-danger");
});

test("a saved Ring of Protection with its flag on that the list does not name shows as attuned; a Wand of Web has the checkbox Attuned", () => {
  const e = engine();
  let entity = withItem(fighter(), "other-magic-items", "ring-of-protection", true);
  entity = e.setValue(entity, "attuned-magic-items", ["~:amulet-of-health"]);
  show(withItem(entity, "other-magic-items", "wand-of-web"));
  openItem("Ring Of Protection");
  expect(panel().getByRole("checkbox", { name: "Attuned: Ring Of Protection" })).toBeChecked();
  openItem("Wand Of Web");
  expect(panel().getByRole("checkbox", { name: "Attuned: Wand Of Web" })).not.toBeChecked();
  expect(panel().queryByRole("checkbox", { name: /^Equipped/ })).toBeNull();
});

test("gear, treasure and a custom item have no checkbox; a magic item with only text has one", () => {
  let entity: StrictEntity = addCustomItem(engine(), withItem(fighter(), "equipment", "dice-set"), "custom-equipment");
  entity = withItem(entity, "other-magic-items", "bag-of-holding");
  show(entity);
  for (const name of ["Dice Set", "New Custom Item", "Gp"]) {
    openItem(name);
    expect(panel().queryByRole("checkbox"), name).toBeNull();
  }
  openItem("Bag Of Holding");
  expect(panel().getByRole("checkbox", { name: "Equipped: Bag Of Holding" })).toBeTruthy();
});

test("without play controls the panel has no checkbox", () => {
  show(withItem(fighter(), "weapons", "dagger"), false);
  openItem("Dagger");
  expect(panel().queryByRole("checkbox")).toBeNull();
});

test("given Chain mail and a Shield equipped, a pick of Leather armor in Show AC for equips Leather and no shield, with the toast", async () => {
  let entity = withItem(fighter(), "armor", "leather");
  entity = setWornPair(engine(), ctxOf(entity), { armor: "chain-mail", shield: "shield" }).entity;
  show(entity);
  const box = screen.getByRole("button", { name: /^Armor class, / });
  await pickOption(box, /^Leather \d+$/);
  expect(await screen.findByText("Leather equipped in place of Chain Mail.")).toBeTruthy();
  expect([hand(current, "worn-armor"), hand(current, "wielded-shield")]).toEqual(["leather", "none"]);
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  expect(groupRows("Equipped")).toContain("Leather");
  expect(groupRows("Armor")).toEqual(expect.arrayContaining(["Chain Mail", "Shield"]));
});

test("a character with a stored AC pick and no worn armor opens with that pair equipped; the next change writes the worn pair and removes the pick", () => {
  show(setAcPick(engine(), unworn(), { armor: "chain-mail", shield: "shield" }));
  expect(screen.getByRole("button", { name: /^Armor class, / }).textContent).toBe("18Armor Class");
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  expect(groupRows("Equipped")).toEqual(expect.arrayContaining(["Chain Mail", "Shield"]));
  expect(groupRows("Armor")).toContain("Plate");
  openItem("Plate");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Plate" })));
  expect([hand(current, "worn-armor"), hand(current, "wielded-shield"), acPick(current)]).toEqual(["plate", "shield", null]);
});
