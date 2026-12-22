// Tests of the order of the tabs with the organization (ORC-474, docs/design/features-and-traits.md "What the user can
// change" and "The organization"): the saved order, a new item at the end, a feature that goes away and comes back,
// the options of a group, the id of a pick, and the All tab, which takes no move.
import { expect, test } from "vitest";
import type { Organization } from "../engine/organization.ts";
import type { SheetFeature } from "../engine/sheet.ts";
import type { InventoryItem } from "../items/inventory.ts";
import { moveOption, moveTabItem, organizedTab, tabItemId } from "./organize.ts";
import type { AppTab, TabItem } from "./tabs.ts";

const feature = (id: string, group?: SheetFeature["group"]) => ({ id, name: id, group }) as SheetFeature;
const entry = (id: string): TabItem => ({ kind: "entry", feature: feature(id) });
const pick = (id: string, options: string[]): TabItem => ({ kind: "pick", id, name: id, options: options.map((o) => feature(o)) });
const tabOf = (items: TabItem[], id: AppTab["id"] = "class/cleric"): AppTab => ({ id, label: "Cleric", items });
const ids = (tab: AppTab) => tab.items.map(tabItemId);
/** Moves the item at `from` to `to` in the tab as it shows with the organization, and gives the new organization. */
const move = (org: Organization, items: TabItem[], from: number, to: number) =>
  moveTabItem(org, "class/cleric", ids(organizedTab(tabOf(items), org)), from, to);

test("a tab that the user did not change has the order of the app", () => {
  const tab = tabOf([entry("a"), entry("b")]);
  expect(organizedTab(tab, {})).toEqual(tab);
  expect(organizedTab(tab, { orders: { race: ["b", "a"] } })).toEqual(tab);
});

test("the first move saves the full order of the tab; a new item goes at the end of the tab", () => {
  const items = [entry("a"), entry("b"), entry("c")];
  const org = move({ hidden: ["race"] }, items, 2, 0);
  expect(org).toEqual({ hidden: ["race"], orders: { "class/cleric": ["c", "a", "b"] } });
  expect(ids(organizedTab(tabOf([entry("new"), ...items]), org))).toEqual(["c", "a", "b", "new"]);
});

test("a feature that goes away at a level down and comes back keeps its place, also after a move while it is away", () => {
  const items = ["a", "b", "c", "d"].map(entry);
  const first = move({}, items, 3, 0);
  expect(first.orders?.["class/cleric"]).toEqual(["d", "a", "b", "c"]);
  const levelDown = items.filter((item) => tabItemId(item) !== "b");
  expect(ids(organizedTab(tabOf(levelDown), first))).toEqual(["d", "a", "c"]);
  // A move while b is away keeps b at its place in the record.
  const second = move(first, levelDown, 2, 1);
  expect(second.orders?.["class/cleric"]).toEqual(["d", "c", "b", "a"]);
  expect(ids(organizedTab(tabOf(items), second))).toEqual(["d", "c", "b", "a"]);
});

test("the tab item of a pick is its pick group, also when the group shows as one plain entry", () => {
  const single: TabItem = {
    kind: "entry",
    feature: feature("class/warlock/Agonizing Blast", { kind: "pick", id: "pick/warlock/invocations", key: "invocations", name: "Invocations" }),
  };
  expect(tabItemId(single)).toBe("pick/warlock/invocations");
  expect(tabItemId(pick("pick/warlock/invocations", ["x", "y"]))).toBe("pick/warlock/invocations");
  const org: Organization = { orders: { "class/cleric": ["pick/warlock/invocations", "a"] } };
  expect(ids(organizedTab(tabOf([entry("a"), single]), org))).toEqual(["pick/warlock/invocations", "a"]);
});

test("the options of a group have one order, the same in each tab, and a new option goes at the end", () => {
  const group = pick("g", ["x", "y", "z"]);
  const org = moveOption({}, "g", ["x", "y", "z"], 0, 2);
  expect(org).toEqual({ optionOrders: { g: ["y", "z", "x"] } });
  const options = (tab: AppTab) => (tab.items[0].kind === "pick" ? tab.items[0].options.map((o) => o.id) : []);
  expect(options(organizedTab(tabOf([group]), org))).toEqual(["y", "z", "x"]);
  expect(options(organizedTab(tabOf([group], "other"), org))).toEqual(["y", "z", "x"]);
  expect(options(organizedTab(tabOf([pick("g", ["w", "x", "y", "z"])]), org))).toEqual(["y", "z", "x", "w"]);
});

test("an item row moves by its id, and its options have an order of their own (ORC-562)", () => {
  const options = ["Fireball", "Wall of Fire"].map((name) => ({ id: `item/staff/${name}`, name }));
  const staff: TabItem = { kind: "item", id: "item/staff", item: { name: "Staff" } as InventoryItem, options };
  const shown = [entry("a"), staff];
  const moved = moveTabItem({}, "items", shown.map(tabItemId), 1, 0);
  expect(moved.orders).toEqual({ items: ["item/staff", "a"] });
  const org = moveOption(
    moved,
    "item/staff",
    options.map((o) => o.id),
    1,
    0,
  );
  const [first] = organizedTab(tabOf(shown, "items"), org).items;
  expect(first?.kind === "item" && first.options.map((o) => o.name)).toEqual(["Wall of Fire", "Fireball"]);
});

test("the All tab and a move to a place that is not in the list do not change the organization", () => {
  const org: Organization = { hidden: ["race"] };
  const all: AppTab = { id: "all", label: "All", items: [] };
  expect(organizedTab(all, { orders: { all: ["a"] } })).toBe(all);
  expect(moveTabItem(org, "all", ["a", "b"], 0, 1)).toBe(org);
  for (const [from, to] of [
    [0, 0],
    [0, 2],
    [-1, 0],
    [0.5, 1],
  ])
    expect(moveTabItem(org, "class/cleric", ["a", "b"], from, to)).toBe(org);
  expect(moveOption(org, "g", ["a"], 0, 1)).toBe(org);
});
