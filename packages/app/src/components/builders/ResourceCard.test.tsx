// The Undo of the parts of a resource card (ORC-512, docs/design/homebrew-forms.md "Row lists"): the X of the die, of a
// rest rule, of a fact by level and of a level row removes it at once, with the Undo note of a row list.
import "fake-indexeddb/auto";
import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { pickFromPicker, warnsBeforeUnload } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine2014, type StoredMap } from "../../engine/engine-2014.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { HomebrewBuilder } from "../HomebrewBuilder.tsx";
import { choose } from "./test-picks.ts";

beforeAll(() => loadEngine2014());
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

const DEFAULT = "Default Option Source";
const RESOURCES = "~:orc-alchemy.content/resources";

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <h1>My Content</h1> },
      { path: "/content/edit/:type/:pack/:key", element: <HomebrewBuilder /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const stored = (key: string) => {
  const pack = useHomebrew.getState().packs.find((p) => p.id === DEFAULT);
  return pack && (itemAt(pack.plugin, "~:orcpub.dnd.e5/classes", `~:${key}`) as StoredMap | undefined);
};
async function saved(router: ReturnType<typeof renderAt>) {
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
}

test("the X of a rest rule, of a fact and of a level row removes it at once, and Undo puts it back at its place (ORC-512)", async () => {
  const LONG_ALL = { "~:rest": "~:long", "~:amount": "~:all" };
  const SHORT_ONE = { "~:rest": "~:short", "~:amount": 1, "~:from": 3 };
  const SHORT_ALL = { "~:rest": "~:short", "~:amount": "~:all", "~:from": 5 };
  const RANGE = {
    "~:label": "Range",
    "~:steps": [
      { "~:from": 1, "~:value": "30 ft." },
      { "~:from": 5, "~:value": "60 ft." },
    ],
  };
  const DIE = { "~:label": "Die", "~:steps": [{ "~:from": 1, "~:value": "d6" }] };
  const resource: StoredMap = {
    "~:key": "~:focus",
    "~:name": "Focus",
    "~:level": 1,
    "~:amount": { "~:kind": "~:number", "~:value": 2 },
    "~:rest": [LONG_ALL, SHORT_ONE, SHORT_ALL],
    "~:facts": [RANGE, DIE],
  };
  const item = { "~:name": "Tide Sage", "~:key": "~:tide-sage", "~:option-pack": DEFAULT, "~:hit-die": 8, [RESOURCES]: [resource] };
  await useHomebrew.getState().saveItem(DEFAULT, "~:orcpub.dnd.e5/classes", item);
  const router = renderAt(`/content/edit/class/${encodeURIComponent(DEFAULT)}/tide-sage`);
  await screen.findByRole("textbox", { name: "Resource 1 name" });
  const addPart = screen.getByRole("button", { name: "Add a die, rest rule or fact" });
  // The preview has statuses too, so the note is the status with the text.
  const notes = () => screen.queryAllByRole("status").filter((status) => status.textContent?.includes("Removed"));
  const undo = async (text: string) => {
    expect(notes().map((note) => note.textContent)).toEqual([expect.stringContaining(text)]);
    const note = notes()[0];
    await waitFor(() => expect(document.activeElement).toBe(within(note).getByRole("button", { name: "Undo" })));
    fireEvent.click(within(note).getByRole("button", { name: "Undo" }));
    expect(notes()).toEqual([]);
  };
  const ruleRests = () => [1, 2].map((i) => screen.queryByRole("combobox", { name: `Resource 1 rest rule ${i} gives back` })?.textContent ?? null);
  const factLabels = () => [1, 2].map((i) => (screen.queryByRole("textbox", { name: `Resource 1 fact ${i} label` }) as HTMLInputElement | null)?.value ?? null);

  // A rest rule: the first one goes, and Undo puts it back before the other one.
  fireEvent.click(screen.getByRole("button", { name: "Delete rest rule 1 of resource 1" }));
  expect(ruleRests()).toEqual(["All", null]);
  await undo("Removed rest rule 1.");
  expect(ruleRests()).toEqual(["1", "All"]);
  expect(document.activeElement).toBe(addPart);

  // A fact: the first one goes, and Undo puts it back before the other one.
  fireEvent.click(screen.getByRole("button", { name: "Delete fact 1 of resource 1" }));
  expect(factLabels()).toEqual(["Die", null]);
  await undo("Removed fact 1.");
  expect(factLabels()).toEqual(["Range", "Die"]);

  // A level row of a fact has the note in its own list, before its "Add a level".
  const rows = screen.getByRole("group", { name: "Resource 1 fact 1 by level" });
  fireEvent.click(within(rows).getByRole("button", { name: "Delete Resource 1 fact 1 row 2" }));
  expect(screen.queryByRole("textbox", { name: "Resource 1 fact 1 row 2 value" })).toBeNull();
  expect(within(rows).getByRole("status").textContent).toContain("Removed level row 2.");
  await undo("Removed level row 2.");
  expect((screen.getByRole("textbox", { name: "Resource 1 fact 1 row 2 value" }) as HTMLInputElement).value).toBe("60 ft.");
  expect(document.activeElement).toBe(within(rows).getByRole("button", { name: "Add a level" }));

  // After each Undo the resource is as it was, so the form has no change to save.
  expect(warnsBeforeUnload()).toBe(false);
  await saved(router);
  expect((stored("tide-sage")![RESOURCES] as unknown[])[0]).toEqual(resource);
});

test("the X of the die removes it at once, and Undo puts the die back with its rows (ORC-512)", async () => {
  const DIE = [
    { "~:from": 1, "~:value": 8 },
    { "~:from": 11, "~:value": 10 },
  ];
  const resource = { "~:key": "~:focus", "~:name": "Focus", "~:level": 1, "~:amount": { "~:kind": "~:number", "~:value": 2 }, "~:die": DIE };
  const item = { "~:name": "Tide Sage", "~:key": "~:tide-sage", "~:option-pack": DEFAULT, "~:hit-die": 8, [RESOURCES]: [resource] };
  await useHomebrew.getState().saveItem(DEFAULT, "~:orcpub.dnd.e5/classes", item);
  const router = renderAt(`/content/edit/class/${encodeURIComponent(DEFAULT)}/tide-sage`);
  await screen.findByRole("textbox", { name: "Resource 1 name" });
  const dieRows = () => screen.queryByRole("group", { name: "Resource 1 die by level" });
  fireEvent.click(screen.getByRole("button", { name: "Delete the die of resource 1" }));
  expect(dieRows()).toBeNull();
  const note = screen.getAllByRole("status").find((status) => status.textContent?.includes("Removed the die."))!;
  const undoButton = within(note).getByRole("button", { name: "Undo" });
  await waitFor(() => expect(document.activeElement).toBe(undoButton));
  fireEvent.click(undoButton);
  expect(dieRows()).not.toBeNull();
  expect(screen.getByRole("combobox", { name: "Resource 1 die row 2 die" }).textContent).toBe("d10");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add a die, rest rule or fact" }));
  expect(warnsBeforeUnload()).toBe(false);
  await saved(router);
  expect((stored("tide-sage")![RESOURCES] as unknown[])[0]).toEqual(resource);
});

test("after the X of a level row, a changed From level or an added row takes the Undo note away, so a level is in one row only (ORC-512)", async () => {
  const fact = (...froms: number[]) => ({ "~:label": "Range", "~:steps": froms.map((from) => ({ "~:from": from, "~:value": `${from * 10} ft.` })) });
  const resource = { "~:key": "~:focus", "~:name": "Focus", "~:level": 1, "~:amount": { "~:kind": "~:number", "~:value": 2 }, "~:facts": [fact(1, 5, 10)] };
  const item = { "~:name": "Tide Sage", "~:key": "~:tide-sage", "~:option-pack": DEFAULT, "~:hit-die": 8, [RESOURCES]: [resource] };
  await useHomebrew.getState().saveItem(DEFAULT, "~:orcpub.dnd.e5/classes", item);
  renderAt(`/content/edit/class/${encodeURIComponent(DEFAULT)}/tide-sage`);
  await screen.findByRole("textbox", { name: "Resource 1 name" });
  const rows = screen.getByRole("group", { name: "Resource 1 fact 1 by level" });
  const froms = () => [...rows.querySelectorAll('[aria-label$="from level"]')].map((select) => select.textContent);
  const note = () => within(rows).queryByRole("status");

  // Rows 1, 5 and 10: the user removes 5, then sets the last row to 5. Undo is gone, so no two rows have level 5.
  fireEvent.click(within(rows).getByRole("button", { name: "Delete Resource 1 fact 1 row 2" }));
  expect(note()?.textContent).toContain("Removed level row 2.");
  await choose("Resource 1 fact 1 row 2 from level", "5");
  expect(froms()).toEqual(["5"]);
  expect(note()).toBeNull();

  // An added row also takes the note away.
  fireEvent.click(within(rows).getByRole("button", { name: "Delete Resource 1 fact 1 row 2" }));
  expect(note()?.textContent).toContain("Removed level row 2.");
  fireEvent.click(within(rows).getByRole("button", { name: "Add a level" }));
  expect(note()).toBeNull();
});

test("after the X of a rest rule, an added part takes the Undo note away, so Undo does not put the rule at a wrong place (ORC-512)", async () => {
  const resource: StoredMap = {
    "~:key": "~:focus",
    "~:name": "Focus",
    "~:level": 1,
    "~:amount": { "~:kind": "~:number", "~:value": 2 },
    "~:rest": [
      { "~:rest": "~:long", "~:amount": "~:all" },
      { "~:rest": "~:short", "~:amount": 1, "~:from": 3 },
    ],
  };
  const item = { "~:name": "Tide Sage", "~:key": "~:tide-sage", "~:option-pack": DEFAULT, "~:hit-die": 8, [RESOURCES]: [resource] };
  await useHomebrew.getState().saveItem(DEFAULT, "~:orcpub.dnd.e5/classes", item);
  renderAt(`/content/edit/class/${encodeURIComponent(DEFAULT)}/tide-sage`);
  await screen.findByRole("textbox", { name: "Resource 1 name" });
  const notes = () => screen.queryAllByRole("status").filter((status) => status.textContent?.includes("Removed"));
  fireEvent.click(screen.getByRole("button", { name: "Delete rest rule 1 of resource 1" }));
  expect(notes().map((note) => note.textContent)).toEqual([expect.stringContaining("Removed rest rule 1.")]);
  await pickFromPicker(screen.getByRole("button", { name: "Add a die, rest rule or fact" }), "Fact by level");
  expect(screen.getByRole("textbox", { name: "Resource 1 fact 1 label" })).toBeTruthy();
  expect(notes()).toEqual([]);
});
