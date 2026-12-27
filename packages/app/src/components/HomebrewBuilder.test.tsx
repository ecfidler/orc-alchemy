import { validateForExport } from "@orc-alchemy/engine/2014/orcbrew";
import "fake-indexeddb/auto";
import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { pickFromPicker, pickOption, removeToken } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { type Homebrew, loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { useCharacter } from "../state/character.ts";
import { useFlash } from "../state/flash.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { listPacks, type PackRecord } from "../storage/packs.ts";
import { Builder } from "./Builder.tsx";
import { spellBuilder } from "./builders/SpellForm.tsx";
import { BUILDERS, HomebrewBuilder } from "./HomebrewBuilder.tsx";

beforeAll(() => loadEngine2014());

afterEach(async () => {
  cleanup();
  delete BUILDERS.test;
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

const SPELLS = "~:orcpub.dnd.e5/spells";
const DEFAULT = "Default Option Source";

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <h1>My Content</h1> },
      { path: "/content/new/:type", element: <HomebrewBuilder /> },
      { path: "/content/edit/:type/:pack/:key", element: <HomebrewBuilder /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
/** True when a Save had problems and the form still has one: the line at Save lists them (ORC-489). */
const invalid = () => screen.queryByRole("group", { name: "Problems of the form" }) !== null;
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const problems = (label: string) => screen.queryByRole("list", { name: `Problems: ${label}` })?.textContent ?? null;
const storedItem = (pack: string, key: string) => {
  const record = useHomebrew.getState().packs.find((p) => p.id === pack);
  return record && (itemAt(record.plugin, SPELLS, `~:${key}`) as StoredMap | undefined);
};

/** Fills the new spell form with Fire Pop, a 1st-level wizard evocation, and saves it. */
async function authorFirePop(optionSource?: string) {
  const router = renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  type("Name", "Fire Pop");
  await pickOption(screen.getByRole("combobox", { name: "Level" }), "1st");
  await pickOption(screen.getByRole("combobox", { name: "School" }), "Evocation");
  type("Casting time", "1 action");
  type("Range", "60 feet");
  type("Duration", "Instantaneous");
  type("Description", "A small burst of fire.");
  fireEvent.click(screen.getByRole("checkbox", { name: "Verbal" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Material" }));
  type("Material component", "a match");
  await pickFromPicker(screen.getByRole("button", { name: "Add a class" }), "Wizard");
  if (optionSource !== undefined) type("Pack to save in", optionSource);
  fireEvent.click(save());
  // Save builds the packs with the spell, which is slow under load.
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
}

test("a new form opens with no problem; a field shows its problem after a change when the focus leaves it (ORC-489)", async () => {
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  expect([problems("Name"), problems("Class spell lists"), save().disabled]).toEqual([null, null, false]);
  type("Name", "1 Fire");
  expect(problems("Name")).toBeNull();
  fireEvent.blur(screen.getByLabelText("Name"));
  expect(problems("Name")).toBe("Name must start with a letter.");
  // The class lists did not change, so they show no problem before a Save.
  expect(problems("Class spell lists")).toBeNull();
  type("Name", "Fire Pop");
  expect(problems("Name")).toBeNull();
});

test("a Save with problems saves nothing: each problem shows, the focus goes to the first field, and a line at Save links to each (ORC-489)", async () => {
  const router = renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  fireEvent.click(save());
  expect(router.state.location.pathname).toBe("/content/new/spell");
  expect(problems("Name")).toBe("Name is required.");
  // A spell must be on at least one class list, and a new spell is on none.
  expect(problems("Class spell lists")).toBe("Add at least one class.");
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Name")));
  const line = screen.getByRole("group", { name: "Problems of the form" });
  expect(line.textContent).toBe("2 problems: Name is required. Add at least one class. ");
  fireEvent.click(within(line).getByRole("button", { name: "Add at least one class." }));
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add a class" }));

  // After the Save, each problem shows as the form changes.
  type("Name", "1 Fire");
  expect(problems("Name")).toBe("Name must start with a letter.");
  type("Name", "Fire Pop");
  expect(problems("Name")).toBeNull();
  expect(invalid()).toBe(true);
  await pickFromPicker(screen.getByRole("button", { name: "Add a class" }), "Wizard");
  expect(invalid()).toBe(false);
  await removeToken(screen.getByRole("group", { name: "Class spell lists" }), "Wizard");
  expect(problems("Class spell lists")).toBe("Add at least one class.");
  expect(invalid()).toBe(true);
  await pickFromPicker(screen.getByRole("button", { name: "Add a class" }), "Wizard");
  expect(invalid()).toBe(false);
  expect(screen.queryByRole("list", { name: "Problems" })).toBeNull();
});

test("a problem of a field the form does not show is listed at the top", async () => {
  BUILDERS.test = { ...spellBuilder, fields: ["school"] };
  renderAt("/content/new/test");
  await screen.findByRole("form", { name: "New spell" });
  fireEvent.click(save());
  expect([...screen.getByRole("list", { name: "Problems" }).children].map((li) => li.textContent)).toEqual(["name is required.", "spell-lists is required."]);
});

test("Save stores the spell in the default pack, enabled, as the old app stores it", async () => {
  await authorFirePop();
  const pack = useHomebrew.getState().packs.find((p) => p.id === DEFAULT)!;
  expect(pack.enabled).toBe(true);
  expect(storedItem(DEFAULT, "fire-pop")).toEqual({
    "~:name": "Fire Pop",
    "~:key": "~:fire-pop",
    "~:option-pack": DEFAULT,
    "~:level": 1,
    "~:school": "evocation",
    "~:casting-time": "1 action",
    "~:range": "60 feet",
    "~:duration": "Instantaneous",
    "~:description": "A small burst of fire.",
    "~:components": { "~:verbal": true, "~:material": true, "~:material-component": "a match" },
    "~:spell-lists": { "~:wizard": true },
  });
  // It is stored, and the characters' content has it.
  expect(((await listPacks()) as PackRecord[]).map((p) => p.id)).toEqual([DEFAULT]);
  expect(itemAt((useHomebrew.getState().content.homebrew as Homebrew)[DEFAULT], SPELLS, "~:fire-pop")).toBeDefined();
});

test("the option source names the pack; Edit loads the stored spell, and a rename keeps its key", async () => {
  await authorFirePop("My Spells");
  cleanup();
  renderAt("/content/edit/spell/My%20Spells/fire-pop");
  await screen.findByRole("form", { name: "Edit spell" });
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Fire Pop");
  expect(screen.getByLabelText<HTMLInputElement>("Pack to save in").value).toBe("My Spells");
  expect(screen.getByRole("combobox", { name: "Level" }).textContent).toBe("1st");
  expect(screen.getByRole("checkbox", { name: "Verbal" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Somatic" })).not.toBeChecked();

  type("Name", "Fire Burst");
  fireEvent.click(save());
  await screen.findByRole("heading", { name: "My Content" }, { timeout: 10_000 });
  const pack = useHomebrew.getState().packs.find((p) => p.id === "My Spells")!;
  expect(Object.keys(pack.plugin)).toEqual([SPELLS]);
  expect(Object.keys((pack.plugin as Homebrew)[SPELLS])).toEqual(["~:fire-pop"]);
  expect(storedItem("My Spells", "fire-pop")!["~:name"]).toBe("Fire Burst");
});

test("the title names the stored spell, each section is a heading, and Save gives the next page the text of what it saved (ORC-489)", async () => {
  await authorFirePop("My Spells");
  expect(useFlash.getState().text).toBe("Saved Fire Pop in My Spells.");
  cleanup();
  renderAt("/content/edit/spell/My%20Spells/fire-pop");
  await screen.findByRole("form", { name: "Edit spell" });
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Edit spell: Fire Pop");
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Components", "Class spell lists"]);
  expect(screen.getByRole("link", { name: "Back to My Content" }).getAttribute("href")).toBe("/content");
  // The line under the pack field says what a new name does.
  expect(screen.getByText("The pack to save the spell in or the name of a new pack.")).toBeTruthy();
  type("Pack to save in", "Other Spells");
  expect(screen.getByText("This is a new pack that will be created on save.")).toBeTruthy();
});

test("a name that another spell of the pack has is a problem, so that a save does not replace that spell (ORC-489)", async () => {
  await authorFirePop("My Spells");
  cleanup();
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  type("Name", "Fire Pop");
  fireEvent.blur(screen.getByLabelText("Name"));
  // The default pack has no Fire Pop.
  expect(problems("Name")).toBeNull();
  type("Pack to save in", "My Spells");
  expect(problems("Name")).toBe("This pack already has a spell with this name.");
  // The Save saves nothing: the stored spell keeps its text.
  fireEvent.click(save());
  expect(invalid()).toBe(true);
  expect(storedItem("My Spells", "fire-pop")!["~:description"]).toBe("A small burst of fire.");
  type("Name", "Fire Pop II");
  expect(problems("Name")).toBeNull();
  cleanup();
  // The stored spell can keep its own name.
  renderAt("/content/edit/spell/My%20Spells/fire-pop");
  await screen.findByRole("form", { name: "Edit spell" });
  expect(problems("Name")).toBeNull();
});

test("the Material component field shows only with Material (ORC-489)", async () => {
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  expect(screen.queryByLabelText("Material component")).toBeNull();
  fireEvent.click(screen.getByRole("checkbox", { name: "Material" }));
  expect(screen.getByLabelText("Material component")).toBeTruthy();
});

test("an edit of an item that is not stored says so", async () => {
  renderAt("/content/edit/spell/Nothing/fire-pop");
  expect(await screen.findByRole("heading", { name: "There is no spell fire-pop in the pack Nothing" })).toBeTruthy();
});

// The done-when of ORC-74: a spell made in the form is a wizard's option, and its pack passes the old export check.
test("a spell authored in the form is in a wizard's spell selection, and its pack passes validateForExport", async () => {
  await authorFirePop();
  cleanup();
  useCharacter.getState().load("homebrew-spell-wizard", buildCharacter([["wizard", 1]]));
  render(<Builder />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Spells/ }));
  // The spell is an option of the "Add spells" popup of the selection (ORC-357). The step shows its spell selections
  // when the spell records load.
  fireEvent.click(await screen.findByRole("button", { name: "Add spells: Wizard Spells Known" }));
  expect(await within(screen.getByRole("dialog", { name: "Wizard Spells Known" })).findByRole("checkbox", { name: "Chosen: Fire Pop" })).toBeTruthy();

  expect(validateForExport(useHomebrew.getState().homebrew!).valid).toBe(true);
});
