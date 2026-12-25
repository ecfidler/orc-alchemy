// Tests of the controls of the tabs in the Organize mode (ORC-475, docs/design/features-and-traits.md "A user tab",
// "The Edit tabs dialog", "A tab name", "Reset" and "Keyboard and screen reader"): the plus and New tab, Add entries
// and Remove, the Edit tabs dialog, Reset, the open tab after a hide, a delete and a Reset, and the focus.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, expect, test } from "vitest";
import type { PlayedEntity } from "../engine/character-2014.ts";
import { closedIds, setClosedIds } from "../engine/closed.ts";
import { loadEngine } from "../engine/engine.ts";
import type { Entity2014 } from "../engine/engine-2014.ts";
import { type Organization, organization, setOrganization } from "../engine/organization.ts";
import { sheetOf } from "../engine/sheet.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { withPicks } from "../engine/test-characters.ts";
import { withSpent } from "../engine/test-play.ts";
import { clericPaladin } from "../resources/test-characters.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { playMocks, sheetTestHooks } from "./test-sheet.ts";

sheetTestHooks();
beforeAll(() => loadEngine());

/** A cleric 6 / paladin 4 with a race and a background, and the organization `org`. */
const character = (org: Organization = {}) => {
  const start = withPicks(clericPaladin(), [
    [["race"], "elf"],
    [["background"], "acolyte"],
  ]);
  return { ...start, entity: setOrganization(start.entity, org) };
};

let record: PlayedEntity | null = null;
const saved = () => organization(record!.entity);

/** The sheet page in small: the closed ids and the organization change with the controls. */
function PlaySheet({ start }: { start: PlayedEntity }) {
  const [character, setCharacter] = useState(start);
  const { entity } = character;
  record = character;
  const setEntity = (change: (entity: Entity2014) => Entity2014) => setCharacter((now) => ({ ...now, entity: change(now.entity) }));
  const play: SheetPlay = {
    ...playMocks(),
    closed: closedIds(entity),
    onClosed: (ids) => setEntity((now) => setClosedIds(now, ids)),
    organization: organization(entity),
    onOrganization: (next) => setEntity((now) => setOrganization(now, next)),
  };
  return <CharacterSheet sheet={sheetOf(character)} play={play} characterId="c1" />;
}

// A modal dialog hides the rest of the page from the queries; `hidden` reads the box behind it too.
const box = () => within(screen.getByRole("group", { name: "Features & traits", hidden: true }));
const panel = () => within(box().getByRole("tabpanel", { hidden: true }));
const dialog = (name: string) => within(screen.getByRole("dialog", { name }));
const click = (element: HTMLElement) => act(() => fireEvent.click(element));
/** A click that gives the focus first, as a real click does, so a dialog can give it back. */
const press = (element: HTMLElement) => {
  act(() => element.focus());
  click(element);
};
const type = (element: HTMLElement, text: string) => act(() => fireEvent.change(element, { target: { value: text } }));
const tabNames = () =>
  box()
    .getAllByRole("tab", { hidden: true })
    .map((tab) => tab.textContent);
const openTab = () => box().getByRole("tab", { selected: true, hidden: true }).textContent;
const statusLine = () => box().getByRole("status", { hidden: true }).textContent;
const organize = (org: Organization = {}) => {
  render(<PlaySheet start={character(org)} />);
  click(box().getByRole("button", { name: "Organize" }));
};
const COMBAT: Organization = { userTabs: [{ id: "user/1", name: "Combat" }] };

test("the plus shows only in the mode; New tab refuses an empty name and a name in use, then adds the tab at the end and opens it", () => {
  render(<PlaySheet start={character()} />);
  expect(box().queryByRole("button", { name: "New tab" })).toBeNull();
  click(box().getByRole("button", { name: "Organize" }));
  const plus = box().getByRole("button", { name: "New tab" });
  expect(box().getByRole("tablist").contains(plus)).toBe(false);
  press(plus);
  const field = dialog("New tab").getByRole("textbox", { name: "The name of the new tab" });
  expect(field).toHaveProperty("maxLength", 30);
  click(dialog("New tab").getByRole("button", { name: "Add the tab" }));
  expect(dialog("New tab").getByRole("list", { name: "Problems: The name of the new tab" }).textContent).toBe("Give the tab a name.");
  type(field, "cleric");
  expect(dialog("New tab").queryByRole("list", { name: /^Problems/ })).toBeNull();
  act(() => fireEvent.keyDown(field, { key: "Enter" }));
  expect(dialog("New tab").getByRole("list", { name: /^Problems/ }).textContent).toBe('A tab has the name "cleric" already. Give this tab a different name.');
  type(field, "Combat");
  click(dialog("New tab").getByRole("button", { name: "Add the tab" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(tabNames()).toEqual(["All", "Cleric", "Paladin", "Race", "Background", "Combat"]);
  expect(openTab()).toBe("Combat");
  expect(statusLine()).toBe("The tab Combat is new. It has no entries.");
  expect(saved().userTabs).toEqual([{ id: "user/1", name: "Combat" }]);
  expect(panel().getByText("No entries yet. Choose Organize, then add entries.")).toBeTruthy();
  expect(document.activeElement).toBe(box().getByRole("button", { name: "New tab" }));
  // Done ends the mode: the row has only tabs, and the user tab stays.
  click(box().getByRole("button", { name: "Done" }));
  expect(box().queryByRole("button", { name: "New tab" })).toBeNull();
  expect(panel().getByText("No entries yet. Choose Organize, then add entries.")).toBeTruthy();
});

test("Add entries copies an entry at once; it stays in its app tab; Remove takes it away with no question", () => {
  organize({ ...COMBAT, hidden: ["background"] });
  click(box().getByRole("tab", { name: "Combat" }));
  expect(statusLine()).toBe("Your tab Combat. Add entries, move them, or remove them.");
  const addButton = box().getByRole("button", { name: "Add entries" });
  press(addButton);
  const add = dialog("Add entries to Combat");
  expect(add.getByRole("status").textContent).toBe("0 entries in this tab");
  const cleric = within(add.getByRole("group", { name: "Cleric" }));
  const divinity = cleric.getByRole("checkbox", { name: /^Channel Divinity with its \d options?$/ });
  click(divinity);
  expect(divinity).toBeChecked();
  // The tab items of a hidden tab are in the list too.
  expect(add.getByRole("group", { name: "Background (hidden tab)" })).toBeTruthy();
  const paladin = within(add.getByRole("group", { name: "Paladin" }));
  const sense = paladin.getByRole("checkbox", { name: "Divine Sense" });
  click(sense);
  expect(add.getByRole("status").textContent).toBe("2 entries in this tab");
  expect(saved().userTabs?.[0].items).toEqual(["resource/cleric/channel-divinity", "class/paladin/divine-sense"]);
  click(add.getByRole("button", { name: "Done" }));
  expect(document.activeElement).toBe(addButton);

  // In the mode a row of a user tab has Remove; it asks no question, and the focus goes to the Remove in its place.
  click(panel().getByRole("button", { name: "Remove Channel Divinity" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(statusLine()).toBe("Channel Divinity removed from Combat. It stays in its other tabs.");
  expect(saved().userTabs?.[0].items).toEqual(["class/paladin/divine-sense"]);
  expect(document.activeElement).toBe(panel().getByRole("button", { name: "Remove Divine Sense" }));
  // The entry is still in its app tab, and in play the user tab shows its entry in full.
  click(box().getByRole("tab", { name: "Paladin" }));
  expect(panel().getByText("Divine Sense")).toBeTruthy();
  click(box().getByRole("tab", { name: "Combat" }));
  click(box().getByRole("button", { name: "Done" }));
  expect(panel().getByRole("button", { name: "Divine Sense, open" })).toBeTruthy();
});

test("Edit tabs: All first with no control; move, hide, show and rename; the focus goes back to Edit tabs at the close", async () => {
  organize(COMBAT);
  click(box().getByRole("tab", { name: "Race" }));
  const editButton = box().getByRole("button", { name: "Edit tabs" });
  press(editButton);
  const edit = dialog("Edit tabs");
  const rows = () => [...edit.getByRole("list", { name: "Tabs" }).children].map((li) => li.querySelector(".ui-move-content > span")?.textContent);
  expect(rows()).toEqual(["Cleric", "Paladin", "Race", "Background", "Combat"]);
  click(edit.getByRole("button", { name: "Move Paladin up" }));
  expect(rows()).toEqual(["Paladin", "Cleric", "Race", "Background", "Combat"]);
  expect(saved().tabRow).toEqual(["class/paladin", "class/cleric", "race", "background", "user/1"]);
  expect(tabNames()).toEqual(["All", "Paladin", "Cleric", "Race", "Background", "Combat"]);

  // Hide the open tab: it keeps its place in the dialog with the label Hidden, and the sheet opens All.
  click(edit.getByRole("button", { name: "Hide Race" }));
  expect(saved().hidden).toEqual(["race"]);
  expect(rows()[2]).toBe("Race");
  expect(edit.getByText("Hidden")).toBeTruthy();
  expect(tabNames()).not.toContain("Race");
  expect(openTab()).toBe("All");
  expect(statusLine()).toBe("The tab Race is hidden. Its entries stay in the All tab.");
  click(edit.getByRole("button", { name: "Show Race" }));
  expect(statusLine()).toBe("The tab Race shows again.");
  expect(tabNames()).toContain("Race");

  // Rename in the row, with the same check of the name.
  click(edit.getByRole("button", { name: "Rename Combat" }));
  const field = edit.getByRole("textbox", { name: "The name of the tab Combat" });
  type(field, "PALADIN");
  click(edit.getByRole("button", { name: "Save" }));
  expect(edit.getByRole("list", { name: /^Problems/ }).textContent).toBe('A tab has the name "PALADIN" already. Give this tab a different name.');
  type(field, "Fight");
  click(edit.getByRole("button", { name: "Save" }));
  expect(saved().userTabs?.[0].name).toBe("Fight");
  expect(tabNames()).toContain("Fight");

  // The field New tab adds a tab at the end.
  const newField = edit.getByRole("textbox", { name: "New tab" });
  type(newField, "Healing");
  click(edit.getByRole("button", { name: "Add the tab" }));
  expect(rows().at(-1)).toBe("Healing");
  expect((newField as HTMLInputElement).value).toBe("");

  click(edit.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(editButton));
});

test("Rename: the field takes the focus; Escape cancels and keeps the dialog open; after Cancel or Save the focus goes to Rename of the row", async () => {
  organize(COMBAT);
  click(box().getByRole("button", { name: "Edit tabs" }));
  const edit = dialog("Edit tabs");
  click(edit.getByRole("button", { name: "Rename Combat" }));
  const field = edit.getByRole("textbox", { name: "The name of the tab Combat" });
  expect(document.activeElement).toBe(field);
  type(field, "Other");
  act(() => fireEvent.keyDown(field, { key: "Escape" }));
  await act(async () => {});
  expect(screen.getByRole("dialog", { name: "Edit tabs" })).toBeTruthy();
  expect(edit.queryByRole("textbox", { name: "The name of the tab Combat" })).toBeNull();
  expect(saved().userTabs?.[0].name).toBe("Combat");
  await waitFor(() => expect(document.activeElement).toBe(edit.getByRole("button", { name: "Rename Combat" })));

  click(edit.getByRole("button", { name: "Rename Combat" }));
  click(edit.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(document.activeElement).toBe(edit.getByRole("button", { name: "Rename Combat" })));

  click(edit.getByRole("button", { name: "Rename Combat" }));
  type(edit.getByRole("textbox", { name: "The name of the tab Combat" }), "Fight");
  click(edit.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(document.activeElement).toBe(edit.getByRole("button", { name: "Rename Fight" })));
});

test("Delete asks also when the entries of the tab in the record do not show now; the question counts the shown entries", async () => {
  organize({ userTabs: [{ id: "user/1", name: "Old", items: ["class/gone/Old Feature"] }] });
  click(box().getByRole("button", { name: "Edit tabs" }));
  const edit = dialog("Edit tabs");
  click(edit.getByRole("button", { name: "Delete Old" }));
  const ask = within(await screen.findByRole("alertdialog", { name: "Delete the tab Old?" }));
  expect(ask.getByText("It has 0 entries. Each entry stays in the All tab and in the tab of its source.")).toBeTruthy();
  expect(saved().userTabs).toHaveLength(1);
});

test("Delete of a user tab with entries asks first; an empty one goes at once; the focus goes to the next row; an open deleted tab opens All", async () => {
  organize({
    userTabs: [
      { id: "user/1", name: "Combat", items: ["class/paladin/divine-sense"] },
      { id: "user/2", name: "Empty" },
      { id: "user/3", name: "Last" },
    ],
  });
  click(box().getByRole("tab", { name: "Combat" }));
  click(box().getByRole("button", { name: "Edit tabs" }));
  const edit = dialog("Edit tabs");
  const deleteCombat = edit.getByRole("button", { name: "Delete Combat" });
  press(deleteCombat);
  const ask = within(await screen.findByRole("alertdialog", { name: "Delete the tab Combat?" }));
  expect(ask.getByText("It has 1 entry. Each entry stays in the All tab and in the tab of its source.")).toBeTruthy();
  click(ask.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(document.activeElement).toBe(deleteCombat));
  expect(saved().userTabs).toHaveLength(3);

  click(deleteCombat);
  click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete the tab" }));
  await act(async () => {});
  expect(saved().userTabs?.map((t) => t.name)).toEqual(["Empty", "Last"]);
  expect(openTab()).toBe("All");
  expect(statusLine()).toBe("The tab Combat is deleted.");
  await waitFor(() => expect(document.activeElement).toBe(edit.getByRole("button", { name: "Rename Empty" })));

  click(edit.getByRole("button", { name: "Delete Empty" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(saved().userTabs?.map((t) => t.name)).toEqual(["Last"]);
  expect(document.activeElement).toBe(edit.getByRole("button", { name: "Rename Last" }));
});

test("Reset is off with no organization", () => {
  organize();
  expect(box().getByRole("button", { name: "Reset tabs" })).toHaveAttribute("aria-disabled", "true");
});

test("Reset lists the lines that apply, removes the whole key, keeps closed entries and spent uses, and opens All from a user tab", async () => {
  const org: Organization = { hidden: ["background"], userTabs: [{ id: "user/1", name: "Combat" }], orders: { "class/cleric": ["x"] } };
  const { entity, ...rest } = character(org);
  const start = withSpent({ ...rest, entity: setClosedIds(entity, ["class/paladin/divine-sense"]) }, ["shared/channel-divinity", 1]);
  render(<PlaySheet start={start} />);
  click(box().getByRole("button", { name: "Organize" }));
  click(box().getByRole("tab", { name: "Combat" }));
  const resetButton = box().getByRole("button", { name: "Reset tabs" });
  press(resetButton);
  const ask = within(await screen.findByRole("alertdialog", { name: "Reset Features & traits?" }));
  expect(ask.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "The order of the entries that you changed. Each tab gets the order of the app again.",
    "Your tab: Combat.",
    "The hidden tab Background shows again.",
  ]);
  expect(ask.getByText("This undoes your tab changes:")).toBeTruthy();
  expect(ask.getByText("Closed entries and spent uses stay as they are.")).toBeTruthy();
  click(ask.getByRole("button", { name: "Reset" }));
  await act(async () => {});
  expect(saved()).toEqual({});
  expect(Object.keys(record?.entity.values?.other ?? {}).filter((key) => key.includes("organization"))).toEqual([]);
  expect(closedIds(record!.entity)).toEqual(["class/paladin/divine-sense"]);
  expect(record?.play.spent).toEqual({ "shared/channel-divinity": 1 });
  expect(openTab()).toBe("All");
  expect(tabNames()).toEqual(["All", "Cleric", "Paladin", "Race", "Background"]);
  expect(statusLine()).toBe("Features & traits has the layout of the app again.");
  expect(resetButton).toHaveAttribute("aria-disabled", "true");
});
