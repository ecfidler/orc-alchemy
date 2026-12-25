// The order of the feature cards (ORC-511, docs/design/homebrew-forms.md "Features"): Move up, Move down and
// Duplicate on each card, the focus after each, the state of a card that goes with its feature, and the order of the
// saved record. A harness renders Traits on a record in state, as a form does; the last record is in `current`.
import "fake-indexeddb/auto";
import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { answerConfirmDialog } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine2014 } from "../../engine/engine-2014.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { HomebrewBuilder } from "../HomebrewBuilder.tsx";
import { Traits } from "./feature-fields.tsx";
import { editor, type ItemRecord } from "./fields.tsx";
import { copyItem, moveItem } from "./list-order.ts";

beforeAll(() => loadEngine2014());
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

let current: ItemRecord = {};
function Harness({ start, levelName = null }: { start: ItemRecord; levelName?: string | null }) {
  const [record, setRecord] = useState(start);
  current = record;
  return <Traits edit={editor(record, setRecord)} levelName={levelName} />;
}
const feature = (name: string, more: ItemRecord = {}): ItemRecord => ({ "~:name": name, ...more });
const renderTraits = (traits: ItemRecord[], levelName: string | null = null) => {
  const start = { "~:name": "Oath of Tides", "~:traits": traits };
  current = start;
  render(<Harness start={start} levelName={levelName} />);
};
const THREE = () => [feature("Tide Sense", { "~:level": 3 }), feature("Undertow", { "~:level": 7 }), feature("Riptide", { "~:level": 15 })];
const names = () => (current["~:traits"] as ItemRecord[]).map((t) => t["~:name"]);
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
/** The line that a screen reader reads after a move (aria-live). */
const rawSaid = () => document.querySelector("[data-feature-status]")?.textContent;
// Each second text of the status line ends with a no-break space, so that a screen reader reads a repeated text.
const said = () => rawSaid()?.replace(/\u00a0$/, "");

test("moveItem puts one item at its new place; copyItem puts a copy directly after the item", () => {
  expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
  expect(moveItem(["a", "b"], 1, 2)).toEqual(["a", "b"]);
  const list = [{ n: 1, deep: { x: [1] } }, { n: 2 }];
  const copied = copyItem(list, 0);
  expect(copied).toEqual([list[0], list[0], list[1]]);
  expect(copied[1]).not.toBe(list[0]);
  expect((copied[1] as (typeof list)[0]).deep).not.toBe(list[0].deep);
  expect(copyItem(["a", "b"], 1)).toEqual(["a", "b", "b"]);
});

test("each card has Move up, Move down and Duplicate before its X; the ends are disabled", () => {
  renderTraits(THREE(), "Paladin");
  expect(button("Move feature 1 up").disabled).toBe(true);
  expect(button("Move feature 1 down").disabled).toBe(false);
  expect(button("Move feature 2 up").disabled).toBe(false);
  expect(button("Move feature 3 down").disabled).toBe(true);
  expect(button("Duplicate feature 2").textContent).toBe("Duplicate");
  // The Tab order of a card: the fields, the arrows, Duplicate, then the X.
  const card = button("Delete feature 1").closest("[data-feature]") as HTMLElement;
  const order = [...card.querySelectorAll("[data-card-actions] button")].map((b) => b.getAttribute("aria-label"));
  expect(order).toEqual(["Move feature 1 up", "Move feature 1 down", "Duplicate feature 1", "Delete feature 1"]);
});

test("a list with one feature has both arrows disabled", () => {
  renderTraits([feature("Tide Sense")]);
  expect(button("Move feature 1 up").disabled).toBe(true);
  expect(button("Move feature 1 down").disabled).toBe(true);
  expect(button("Duplicate feature 1").disabled).toBe(false);
});

test("Move up: the feature goes one place up, the focus stays on its Move up, and the status line says the place", () => {
  renderTraits(THREE(), "Paladin");
  button("Move feature 3 up").focus();
  fireEvent.click(button("Move feature 3 up"));
  expect(names()).toEqual(["Tide Sense", "Riptide", "Undertow"]);
  expect(document.activeElement).toBe(button("Move feature 2 up"));
  expect(said()).toBe("Riptide moved up: place 2 of 3.");
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Feature 2 name" }).value).toBe("Riptide");
});

test("Move up to the first place: Move up is disabled, so the focus goes to Move down of the card", () => {
  renderTraits(THREE(), "Paladin");
  fireEvent.click(button("Move feature 2 up"));
  expect(names()).toEqual(["Undertow", "Tide Sense", "Riptide"]);
  expect(document.activeElement).toBe(button("Move feature 1 down"));
  expect(button("Move feature 1 up").disabled).toBe(true);
});

test("Move down: the focus stays on Move down, and at the last place it goes to Move up", () => {
  renderTraits(THREE(), "Paladin");
  fireEvent.click(button("Move feature 1 down"));
  expect(names()).toEqual(["Undertow", "Tide Sense", "Riptide"]);
  expect(document.activeElement).toBe(button("Move feature 2 down"));
  expect(said()).toBe("Tide Sense moved down: place 2 of 3.");
  fireEvent.click(button("Move feature 2 down"));
  expect(names()).toEqual(["Undertow", "Riptide", "Tide Sense"]);
  expect(button("Move feature 3 down").disabled).toBe(true);
  expect(document.activeElement).toBe(button("Move feature 3 up"));
  expect(said()).toBe("Tide Sense moved down: place 3 of 3.");
});

test("two moves with the same text: the status line changes, so a screen reader reads it again", () => {
  renderTraits([feature("Riptide"), feature("Riptide")]);
  fireEvent.click(button("Move feature 2 up"));
  const first = rawSaid();
  fireEvent.click(button("Move feature 2 up"));
  expect(said()).toBe("Riptide moved up: place 1 of 2.");
  expect(rawSaid()).not.toBe(first);
});

test("a feature with no name is \u201cThe feature\u201d in the status line", () => {
  renderTraits([feature("Tide Sense"), {}]);
  fireEvent.click(button("Move feature 2 up"));
  expect(said()).toBe("The feature moved up: place 1 of 2.");
});

test("Duplicate: the copy goes directly below with the same fields, and the focus goes to its Name", () => {
  const uses = { "~:orcpub.dnd.e5.units/long-rest": 1 };
  const traits = THREE();
  traits[0] = feature("Tide Sense", { "~:level": 3, "~:type": "~:action", "~:description": "You sense water.", "~:frequency": uses });
  renderTraits(traits, "Paladin");
  fireEvent.click(button("Duplicate feature 1"));
  const saved = current["~:traits"] as ItemRecord[];
  expect(names()).toEqual(["Tide Sense", "Tide Sense", "Undertow", "Riptide"]);
  expect(saved[1]).toEqual(traits[0]);
  expect(Object.keys(saved[1]).sort()).toEqual(Object.keys(traits[0]).sort());
  const copyName = screen.getByRole<HTMLInputElement>("textbox", { name: "Feature 2 name" });
  expect(copyName.value).toBe("Tide Sense");
  expect(document.activeElement).toBe(copyName);
  // The copy is its own feature: a change of its name leaves the first one as it is.
  fireEvent.change(copyName, { target: { value: "Tide Sense II" } });
  expect(names()).toEqual(["Tide Sense", "Tide Sense II", "Undertow", "Riptide"]);
});

test("the state of a card goes with its feature: an open preview stays open after a move", async () => {
  renderTraits(THREE(), "Paladin");
  fireEvent.click(button("Feature 1 preview, closed"));
  expect(screen.getByRole("group", { name: "Feature 1 preview" })).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Feature 2 preview" })).toBeNull();
  fireEvent.click(button("Move feature 1 down"));
  expect(screen.getByRole("group", { name: "Feature 2 preview" })).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Feature 1 preview" })).toBeNull();
  expect(button("Feature 1 preview, closed")).toBeTruthy();
  // A delete of the card above keeps the open preview with its feature too.
  fireEvent.click(button("Delete feature 1"));
  expect(await answerConfirmDialog("Delete feature")).toBe("Delete \u201cUndertow\u201d?");
  await waitFor(() => expect(screen.getByRole("group", { name: "Feature 1 preview" })).toBeTruthy());
  expect(names()).toEqual(["Tide Sense", "Riptide"]);
});

const DEFAULT = "Default Option Source";
function renderForm(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <h1>My Content</h1> },
      { path: "/content/new/:type", element: <HomebrewBuilder /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
const type = (label: string, value: string) => fireEvent.change(screen.getByRole("textbox", { name: label }), { target: { value } });

test("the subclass form saves the features in the order of the cards after a move and a copy, with no new field", async () => {
  const router = renderForm("/content/new/subclass");
  await screen.findByRole("textbox", { name: "Name" });
  type("Name", "Path of Tides");
  for (const [n, name] of ["Tide Sense", "Undertow", "Riptide"].entries()) {
    fireEvent.click(button("Add a feature"));
    type(`Feature ${n + 1} name`, name);
  }
  fireEvent.click(button("Move feature 3 up"));
  fireEvent.click(button("Duplicate feature 1"));
  fireEvent.click(button("Save"));
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
  const pack = useHomebrew.getState().packs.find((p) => p.id === DEFAULT);
  const item = pack && (itemAt(pack.plugin, "~:orcpub.dnd.e5/subclasses", "~:path-of-tides") as ItemRecord | undefined);
  const traits = item?.["~:traits"] as ItemRecord[];
  // Two features with one name save: the validator takes them. A feature has its name only: no key of the card.
  expect(traits).toEqual(["Tide Sense", "Tide Sense", "Riptide", "Undertow"].map((name) => ({ "~:name": name })));
});
