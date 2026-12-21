import "fake-indexeddb/auto";
import { answerConfirmDialog, optionNames, pickFromPicker, pickOption, removeToken, warnsBeforeUnload } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { itemAt } from "../../engine/content.ts";
import { engine, loadEngine, type StrictEntity } from "../../engine/engine.ts";
import { addFirstClass, newCharacter } from "../../engine/new-character.ts";
import { toSheet } from "../../engine/sheet.ts";
import { readPackResources } from "../../resources/pack-resources.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { HomebrewBuilder } from "../HomebrewBuilder.tsx";
import { classBuilder } from "./ClassForm.tsx";
import { plural, resourceActions, resourceKey, withFirstRest, withResourceLevel, withUnitOne } from "./resource-form.ts";
import { subclassBuilder } from "./SubclassForm.tsx";
import { choose, pick, shown, tokens, unpick } from "./test-picks.ts";
import { RESOURCE_PACK, resourcePackRecord } from "./test-suggestion-pack.ts";
import { engineAmount } from "./uses-amount.ts";

beforeAll(() => loadEngine());
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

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
const type = (label: string, value: string) =>
  fireEvent.change(screen.queryByRole("textbox", { name: label }) ?? screen.getByRole("combobox", { name: label }), { target: { value } });
const clickIn = (group: string, label: string) => fireEvent.click(within(screen.getByRole("group", { name: group })).getByRole("checkbox", { name: label }));
const problems = (label: string) => screen.queryByRole("list", { name: `Problems: ${label}` })?.textContent ?? null;
const stored = (key: string) => {
  const pack = useHomebrew.getState().packs.find((p) => p.id === DEFAULT);
  return pack && (itemAt(pack.plugin, "~:orcpub.dnd.e5/classes", `~:${key}`) as Record<string, unknown> | undefined);
};
async function saved(router: ReturnType<typeof renderAt>) {
  fireEvent.click(save());
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
}
const group = (name: string) => screen.getByRole("group", { name });
/** Adds the level named `level`, such as "Level 6", with the "+ Add a level" menu of the chips in the section `section`. */
const addChip = (section: string, add: string, level: string) => pickOption(within(group(section)).getByRole("button", { name: add }), level);

/** A selection in the default pack, so a class level can give it. */
const addRuneCarvings = () =>
  useHomebrew.getState().saveItem(DEFAULT, "~:orcpub.dnd.e5/selections", {
    "~:name": "Rune Carvings",
    "~:key": "~:rune-carvings",
    "~:option-pack": DEFAULT,
    "~:options": [{ "~:name": "Fire Rune" }, { "~:name": "Stone Rune" }, { "~:name": "Hill Rune" }],
  });

test("a new class form opens with no problem; a Save with a problem shows it under its field and saves nothing (ORC-489)", async () => {
  renderAt("/content/new/class");
  await screen.findByRole("textbox", { name: "Name" });
  expect(problems("Name")).toBeNull();
  expect(save().disabled).toBe(false);
  fireEvent.click(save());
  expect(problems("Name")).toBe("Name is required.");
  expect(invalid()).toBe(true);
  type("Name", "1 Rune");
  expect(problems("Name")).toBe("Name must start with a letter.");
  type("Name", "Rune Knight");
  expect(problems("Name")).toBeNull();
  expect(invalid()).toBe(false);
  expect(screen.queryByRole("list", { name: "Problems" })).toBeNull();
});

// About 20 picks in a large form, and each pick renders the whole form again: it takes over 10 s, more under load.
test("Save stores the class as the old app stores it, and Edit loads it back", async () => {
  await addRuneCarvings();
  const router = renderAt("/content/new/class");
  await screen.findByRole("textbox", { name: "Name" });
  type("Name", "Rune Knight");
  type("Description", "A warrior of runes.");
  await choose("Hit die", "10");
  await choose("Subclass chosen at level", "3");
  type("Subclass title, such as Path or Circle", "Rune Path");
  type("Subclass description", "The runes you follow.");
  clickIn("Saving throws", "Strength");
  clickIn("Saving throws", "Constitution");
  clickIn("Saving throws", "Constitution");
  await removeToken(group("Ability increase levels"), "Level 4");
  await addChip("Ability increase levels", "Add a level", "Level 6");
  await choose("Spell slots", "Yes");
  await choose("Spell list", "Wizard");
  await choose("Spellcasting ability", "Intelligence");
  await choose("First spell slots at level", "2");
  await choose("Skill Proficiency Choice: choose", "2");
  // A removed token stores false, as the old second click on a checkbox.
  await pick("Skill Proficiency Choice", "Add a skill option", ["Athletics", "History", "Arcana"]);
  await unpick("Skill Proficiency Choice", "Arcana");
  await pick("Skill Expertise Choice", "Add a skill option", "Stealth");
  for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: "Add a level modifier" }));
  await choose("Modifier 1 type", "Armor Proficiency");
  fireEvent.click(screen.getByRole("button", { name: "Delete modifier 1" }));
  await choose("Modifier 1 type", "Weapon Proficiency");
  await choose("Modifier 1 value", "All martial");
  // A new row's level shows "Pick a level", so level 1 can be picked and stored.
  expect(shown("Modifier 1 level")).toBe("Pick a level");
  await choose("Modifier 1 level", "1");
  await choose("Modifier 2 type", "Spell");
  await choose("Modifier 2 level", "3");
  await choose("Modifier 2 spell level", "Cantrip");
  await choose("Modifier 2 spellcasting ability", "Intelligence");
  await choose("Modifier 2 spell", "Fire Bolt");
  fireEvent.click(screen.getByRole("button", { name: "Add selection" }));
  await choose("Selection 1 type", "Rune Carvings");
  await choose("Selection 1 level", "2");
  await choose("Selection 1 amount", "2");
  fireEvent.click(screen.getByRole("button", { name: "Add a feature" }));
  type("Feature 1 name", "Rune Carver");
  await choose("Feature 1 type", "Bonus Action");
  await choose("Feature 1 level", "2");
  type("Feature 1 description", "You carve a rune.");
  await saved(router);

  expect(stored("rune-knight")).toEqual({
    "~:name": "Rune Knight",
    "~:key": "~:rune-knight",
    "~:option-pack": DEFAULT,
    "~:help": "A warrior of runes.",
    "~:hit-die": 10,
    "~:subclass-level": 3,
    "~:subclass-title": "Rune Path",
    "~:subclass-help": "The runes you follow.",
    "~:ability-increase-levels": [6, 8, 12, 16, 19],
    "~:profs": {
      "~:save": { "~:orcpub.dnd.e5.character/str": true },
      "~:skill-options": { "~:choose": 2, "~:options": { "~:athletics": true, "~:history": true, "~:arcana": false } },
      "~:skill-expertise-options": { "~:options": { "~:stealth": true } },
    },
    "~:spellcasting": {
      "~:level-factor": 2,
      "~:known-mode": "~:schedule",
      "~:ability": "~:orcpub.dnd.e5.character/int",
      "~:spells-known": { "~i2": 2, "~i3": 1, "~i5": 1, "~i7": 1, "~i9": 1, "~i11": 1, "~i13": 1, "~i15": 1, "~i17": 1, "~i19": 1 },
      "~:spell-list-kw": "~:wizard",
    },
    "~:level-modifiers": [
      { "~:type": "~:weapon-prof", "~:value": "~:martial", "~:level": 1 },
      { "~:type": "~:spell", "~:level": 3, "~:value": { "~:level": 0, "~:ability": "~:orcpub.dnd.e5.character/int", "~:key": "~:fire-bolt" } },
    ],
    "~:level-selections": [{ "~:type": "~:rune-carvings", "~:level": 2, "~:num": 2 }],
    "~:traits": [{ "~:name": "Rune Carver", "~:type": "~:b-action", "~:level": 2, "~:description": "You carve a rune." }],
  });
  expect(engine().validateForExport(useHomebrew.getState().homebrew!).valid).toBe(true);

  cleanup();
  renderAt(`/content/edit/class/${encodeURIComponent(DEFAULT)}/rune-knight`);
  await screen.findByRole("textbox", { name: "Name" });
  expect(screen.getByRole("form", { name: "Edit class" })).toBeTruthy();
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value).toBe("Rune Knight");
  expect(shown("Hit die")).toBe("10");
  expect(within(group("Saving throws")).getByRole("checkbox", { name: "Strength" })).toBeChecked();
  expect(tokens("Ability increase levels")).toEqual(["6", "8", "12", "16", "19"]);
  expect(shown("Spell list")).toBe("Wizard");
  expect(shown("First spell slots at level")).toBe("2");
  expect(tokens("Skill Proficiency Choice")).toEqual(["Athletics", "History"]);
  expect(tokens("Skill Expertise Choice")).toEqual(["Stealth"]);
  expect(shown("Modifier 2 spell")).toBe("Fire Bolt");
  expect(shown("Selection 1 type")).toBe("Rune Carvings");
  expect(shown("Feature 1 type")).toBe("Bonus Action");
  expect(save().disabled).toBe(false);
}, 40_000);

test("a class with a custom spell list stores its cantrips and spells by level", async () => {
  const router = renderAt("/content/new/class");
  await screen.findByRole("textbox", { name: "Name" });
  type("Name", "Hedge Mage");
  await choose("Spell slots", "Yes");
  await choose("First spell slots at level", "1");
  await choose("Cantrips", "Yes");
  await choose("Cantrips known at level 1", "2");
  await addChip("Levels that add a cantrip", "Add a level", "Level 12");
  await addChip("Levels that add a cantrip", "Add a level", "Level 4");
  await removeToken(group("Levels that add a cantrip"), "Level 4");
  await addChip("Levels that add a cantrip", "Add a level", "Level 10");
  expect(tokens("Levels that add a cantrip")).toEqual(["10", "12"]);
  await removeToken(group("Levels that add a cantrip"), "Level 12");
  await pick("Cantrips", "Add a cantrip", "Fire Bolt");
  await pick("Level 1 spells", "Add a 1st-level spell", ["Magic Missile", "Shield"]);
  await unpick("Level 1 spells", "Shield");
  await pick("Level 9 spells", "Add a 9th-level spell", "Wish");
  await saved(router);

  expect(stored("hedge-mage")!["~:spellcasting"]).toEqual({
    "~:level-factor": 1,
    "~:known-mode": "~:schedule",
    "~:ability": "~:orcpub.dnd.e5.character/cha",
    "~:spells-known": {
      "~i1": 2,
      "~i2": 1,
      "~i3": 1,
      "~i4": 1,
      "~i5": 1,
      "~i6": 1,
      "~i7": 1,
      "~i8": 1,
      "~i9": 1,
      "~i10": 1,
      "~i11": 1,
      "~i13": 1,
      "~i15": 1,
      "~i17": 1,
    },
    "~:cantrips?": true,
    "~:cantrips-known": { "~i1": 2, "~i10": 1 },
    "~:spell-list": { "~i0": { "~#set": ["~:fire-bolt"] }, "~i1": { "~#set": ["~:magic-missile"] }, "~i9": { "~#set": ["~:wish"] } },
  });
  expect(engine().validateForExport(useHomebrew.getState().homebrew!).valid).toBe(true);
  // At level 1 the class picks its two cantrips and two spells from its own list.
  const e = engine();
  const content = { homebrew: useHomebrew.getState().homebrew };
  const { selections } = e.evaluate(e.setClass(e.emptyCharacter(), 0, "hedge-mage", content), content);
  const known = (key: string) => selections.find((s) => s.key === key);
  expect(known("hedge-mage-cantrips-known")).toMatchObject({ optionCount: 1, min: 2 });
  expect(known("hedge-mage-spells-known")).toMatchObject({ optionCount: 1, min: 2 });
});

test("the spell lists include a list that a spell of an enabled pack is on, as the old list (::spells/spell-lists)", async () => {
  await useHomebrew.getState().saveItem("Tinkers", "~:orcpub.dnd.e5/spells", {
    "~:key": "~:spark",
    "~:name": "Spark",
    "~:option-pack": "Tinkers",
    "~:level": 0,
    "~:school": "evocation",
    "~:spell-lists": { "~:artificer": true, "~:monk": false, "~:wizard": true },
  });
  renderAt("/content/new/class");
  await screen.findByRole("textbox", { name: "Name" });
  await choose("Spell slots", "Yes");
  const lists = await optionNames(screen.getByRole("combobox", { name: "Spell list" }));
  expect(lists).toEqual(["Custom", "Bard", "Cleric", "Druid", "Paladin", "Ranger", "Sorcerer", "Warlock", "Wizard", "Artificer"]);
});

test("the level modifier types are in order of use, and the class form has no modifier list", async () => {
  renderAt("/content/new/class");
  await screen.findByRole("textbox", { name: "Name" });
  expect(screen.queryByRole("button", { name: "Add a modifier" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Add a level modifier" }));
  expect(await optionNames(screen.getByRole("combobox", { name: "Modifier 1 type" }))).toEqual([
    "Choose a type",
    "Spell",
    "Armor Proficiency",
    "Weapon Proficiency",
    "Damage Resistance",
    "Damage Immunity",
    "Flying Speed",
    "Flying Speed Equals Walking Speed",
    "Number of Attacks",
    "Saving Throw Advantage",
    "Skill Proficiency",
    "Swimming Speed",
    "Tool Proficiency",
  ]);
});

test("a new class starts with the ability increase levels 4, 8, 12, 16 and 19, as the old default class", async () => {
  const router = renderAt("/content/new/class");
  await screen.findByRole("textbox", { name: "Name" });
  type("Name", "Tide Caller");
  expect(tokens("Ability increase levels")).toEqual(["4", "8", "12", "16", "19"]);
  // The menu has the levels 4 to 20 that are not on a chip.
  expect(await optionNames(within(group("Ability increase levels")).getByRole("button", { name: "Add a level" }))).toEqual(
    [5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 20].map((n) => `Level ${n}`),
  );
  await removeToken(group("Ability increase levels"), "Level 19");
  await addChip("Ability increase levels", "Add a level", "Level 20");
  await addChip("Ability increase levels", "Add a level", "Level 5");
  expect(tokens("Ability increase levels")).toEqual(["4", "5", "8", "12", "16", "20"]);
  await saved(router);
  expect(stored("tide-caller")!["~:ability-increase-levels"]).toEqual([4, 5, 8, 12, 16, 20]);
});

test("the class form: saving throws are one checkbox row, and the subclass fields have their labels above them", async () => {
  renderAt("/content/new/class");
  await screen.findByRole("textbox", { name: "Name" });
  const saves = within(group("Saving throws")).getAllByRole("checkbox");
  expect(saves.map((box) => box.closest("label")?.textContent)).toEqual(["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"]);
  for (const label of ["Subclass title, such as Path or Circle", "Subclass description"]) {
    const field = screen.getByRole("textbox", { name: label }).closest("label")!;
    // The label is its own line: the first child of the grid label, before the input.
    expect(field.className).toContain("ui-field-label");
    expect(field.firstElementChild!.textContent).toBe(label);
  }
  expect(screen.getByText(/Martial Maneuvers, Fighting Style or Eldritch Invocations/)).toBeTruthy();
});

test("an imported class opens with its spell list, levels and false values, and a save keeps it as it was", async () => {
  const item = {
    "~:name": "Tide Sage",
    "~:key": "~:tide-sage",
    "~:option-pack": "Reef",
    "~:hit-die": 8,
    "~:subclass-level": 2,
    "~:ability-increase-levels": [3, 6, 9, 12, 15, 18],
    "~:profs": {
      "~:save": { "~:orcpub.dnd.e5.character/wis": true, "~:orcpub.dnd.e5.character/int": false },
      "~:skill-options": { "~:choose": 2, "~:options": { "~:nature": true, "~:arcana": false, "~:survival": true } },
      "~:skill-expertise-options": { "~:options": { "~:stealth": false } },
    },
    "~:spellcasting": {
      "~:level-factor": 1,
      "~:known-mode": "~:schedule",
      "~:ability": "~:orcpub.dnd.e5.character/wis",
      "~:spells-known": { "~i1": 2, "~i2": 1 },
      "~:cantrips?": true,
      "~:cantrips-known": { "~i1": 3, "~i4": 1, "~i10": 2 },
      // A spell of a pack that is not here, an empty level and a level with spells.
      "~:spell-list": {
        "~i0": { "~#set": ["~:shocking-grasp", "~:tide-call"] },
        "~i1": { "~#set": [] },
        "~i2": { "~#set": ["~:misty-step", "~:hold-person"] },
      },
    },
    "~:level-modifiers": [],
    "~:traits": [],
  };
  await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/classes", item);
  const router = renderAt("/content/edit/class/Reef/tide-sage");
  await screen.findByRole("textbox", { name: "Name" });
  expect(tokens("Ability increase levels")).toEqual(["3", "6", "9", "12", "15", "18"]);
  expect(tokens("Levels that add a cantrip")).toEqual(["4", "10"]);
  // A spell that no list has shows the title of its key as its token. The tokens are in the order of the list.
  expect(tokens("Cantrips")).toEqual(["Shocking Grasp", "Tide Call"]);
  expect(tokens("Level 1 spells")).toEqual([]);
  expect(tokens("Level 2 spells")).toEqual(["Hold Person", "Misty Step"]);
  expect(tokens("Skill Proficiency Choice")).toEqual(["Nature", "Survival"]);
  expect(tokens("Skill Expertise Choice")).toEqual([]);
  expect(within(group("Saving throws")).getByRole("checkbox", { name: "Wisdom" })).toBeChecked();
  expect(within(group("Saving throws")).getByRole("checkbox", { name: "Intelligence" })).not.toBeChecked();
  fireEvent.click(save());
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
  const pack = useHomebrew.getState().packs.find((p) => p.id === "Reef")!;
  expect(itemAt(pack.plugin, "~:orcpub.dnd.e5/classes", "~:tide-sage")).toEqual(item);
});

test("a spell list picker has search, and a removed spell of another pack leaves the set while the others stay", async () => {
  const item = {
    "~:name": "Tide Sage",
    "~:key": "~:tide-sage",
    "~:option-pack": DEFAULT,
    "~:hit-die": 8,
    "~:ability-increase-levels": [4, 8, 12, 16, 19],
    "~:spellcasting": {
      "~:level-factor": 1,
      "~:known-mode": "~:schedule",
      "~:ability": "~:orcpub.dnd.e5.character/wis",
      "~:spells-known": { "~i1": 2 },
      "~:spell-list": { "~i1": { "~#set": ["~:tide-touch", "~:bless"] } },
    },
    "~:level-modifiers": [],
    "~:traits": [],
  };
  await useHomebrew.getState().saveItem(DEFAULT, "~:orcpub.dnd.e5/classes", item);
  const router = renderAt(`/content/edit/class/${encodeURIComponent(DEFAULT)}/tide-sage`);
  await screen.findByRole("textbox", { name: "Name" });
  fireEvent.click(within(group("Level 1 spells")).getByRole("button", { name: "Add a 1st-level spell" }));
  const dialog = await screen.findByRole("dialog", { name: "Add a 1st-level spell" });
  fireEvent.change(within(dialog).getByRole("searchbox", { name: "Search" }), { target: { value: "cure" } });
  expect([...dialog.querySelectorAll(".ui-list-row")].map((row) => row.getAttribute("aria-label"))).toEqual(["Cure Wounds"]);
  fireEvent.click(within(dialog).getByRole("button", { name: "Cure Wounds" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await unpick("Level 1 spells", "Tide Touch");
  expect(tokens("Level 1 spells")).toEqual(["Bless", "Cure Wounds"]);
  await saved(router);
  expect(stored("tide-sage")!["~:spellcasting"]).toEqual({ ...item["~:spellcasting"], "~:spell-list": { "~i1": { "~#set": ["~:bless", "~:cure-wounds"] } } });
});

const RESOURCES = "~:orc-alchemy.content/resources";
const textbox = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
const pressIn = (group: string, value: string) => fireEvent.click(within(screen.getByRole("group", { name: group })).getByRole("button", { name: value }));

test("a resource that the class form saves shows on the sheet of a character of the class (ORC-477)", async () => {
  const router = renderAt("/content/new/class");
  await screen.findByRole("textbox", { name: "Name" });
  type("Name", "Tinkerer");
  // The section is before Selections and Features.
  const sections = [...document.querySelectorAll(".ui-fieldset-legend")].map((legend) => legend.textContent);
  expect(sections.indexOf("Resources")).toBeLessThan(sections.indexOf("Selections"));
  fireEvent.click(screen.getByRole("button", { name: "Add a resource" }));
  type("Resource 1 name", "Focus");
  // The second unit name fills itself from the first until the user changes it.
  type("Resource 1 unit name", "focus die");
  expect(textbox("Resource 1 unit name, plural").value).toBe("focus dice");
  type("Resource 1 description", "You gather focus.");
  await choose("Resource 1 level", "2");
  pressIn("Resource 1 Amount", "Scaled");
  await choose("Resource 1 times", "2");
  pressIn("Resource 1 Recharges", "Short rest");
  await pickFromPicker(screen.getByRole("button", { name: "Add a die, rest rule or fact" }), "Die");
  await choose("Resource 1 die row 1 die", "d8");
  fireEvent.click(within(group("Resource 1 die by level")).getByRole("button", { name: "Add a level" }));
  await choose("Resource 1 die row 2 from level", "11");
  await choose("Resource 1 die row 2 die", "d10");
  await pickFromPicker(screen.getByRole("button", { name: "Add a die, rest rule or fact" }), "Rest rule");
  await choose("Resource 1 rest rule 1 gives back", "2");
  await choose("Resource 1 rest rule 1 from level", "10");
  await pickFromPicker(screen.getByRole("button", { name: "Add a die, rest rule or fact" }), "Fact by level");
  type("Resource 1 fact 1 label", "Range");
  type("Resource 1 fact 1 row 1 value", "30 ft.");
  // The preview draws the group at the example level, and its buttons save nothing.
  const preview = group("Resource 1 preview");
  expect(within(preview).getByText("Focus")).toBeTruthy();
  expect(within(preview).getByText("d8")).toBeTruthy();
  await choose("Resource 1 example level", "17");
  expect(within(preview).getByText("d10")).toBeTruthy();
  const before = JSON.stringify(useHomebrew.getState().packs);
  fireEvent.click(within(preview).getByRole("button", { name: "Spend 1 Focus" }));
  expect(within(preview).getByRole("button", { name: "Focus, 11 of 12 focus dice left" })).toBeTruthy();
  expect(warnsBeforeUnload()).toBe(true);
  expect(JSON.stringify(useHomebrew.getState().packs)).toBe(before);
  await saved(router);

  const resource = (stored("tinkerer")?.[RESOURCES] as Record<string, unknown>[] | undefined)?.[0];
  expect(resource).toEqual({
    "~:key": "~:focus",
    "~:name": "Focus",
    "~:description": "You gather focus.",
    "~:level": 2,
    "~:unit": { "~:one": "focus die", "~:many": "focus dice" },
    "~:amount": { "~:kind": "~:proficiency", "~:times": 2 },
    "~:rest": [
      { "~:rest": "~:short", "~:amount": "~:all" },
      { "~:rest": "~:long", "~:amount": 2, "~:from": 10 },
    ],
    "~:die": [
      { "~:from": 2, "~:value": 8 },
      { "~:from": 11, "~:value": 10 },
    ],
    "~:facts": [{ "~:label": "Range", "~:steps": [{ "~:from": 2, "~:value": "30 ft." }] }],
  });
  // A character of the class has the resource on its sheet.
  const homebrew = useHomebrew.getState().homebrew;
  const e = engine();
  let entity = addFirstClass(e, newCharacter(e), "tinkerer", { homebrew });
  for (let n = 2; n <= 5; n++) entity = e.addLevel(entity, "tinkerer", { homebrew }) as StrictEntity;
  const { built, selections } = e.evaluate(entity, { homebrew });
  const sheet = toSheet(
    built,
    entity,
    { itemNames: new Map(), languageNames: new Map(), weaponDice: new Map(), packResources: readPackResources(homebrew) },
    selections,
  );
  const focus = sheet.resources?.resources.find((r) => r.key === "focus");
  expect(focus).toMatchObject({ name: "Focus", classKey: "tinkerer", die: 8, unit: { one: "focus die", many: "focus dice" } });
  expect(focus?.count.amount).toBe(6);
});

test("the X on a resource asks first, and the delete removes each cost that names it (ORC-477)", async () => {
  const item = {
    "~:name": "Tide Sage",
    "~:key": "~:tide-sage",
    "~:option-pack": DEFAULT,
    "~:hit-die": 8,
    [RESOURCES]: [{ "~:key": "~:focus", "~:name": "Focus", "~:level": 1, "~:amount": { "~:kind": "~:number", "~:value": 2 }, "~:rest": [] }],
    "~:orc-alchemy.content/pick-costs": [{ "~:selection": "~:rune-carvings", "~:resource": "~:focus", "~:amount": 1 }],
    "~:traits": [{ "~:name": "Calm", "~:level": 1, "~:orc-alchemy.content/cost": { "~:resource": "~:focus", "~:amount": 1 } }],
  };
  await useHomebrew.getState().saveItem(DEFAULT, "~:orcpub.dnd.e5/classes", item);
  const router = renderAt(`/content/edit/class/${encodeURIComponent(DEFAULT)}/tide-sage`);
  await screen.findByRole("textbox", { name: "Resource 1 name" });
  expect(warnsBeforeUnload()).toBe(false);
  // A new name keeps the key of a stored resource.
  type("Resource 1 name", "Calm Focus");
  expect(warnsBeforeUnload()).toBe(true);
  type("Resource 1 name", "Focus");
  expect(warnsBeforeUnload()).toBe(false);
  // The leave guard covers the parts too.
  await pickFromPicker(screen.getByRole("button", { name: "Add a die, rest rule or fact" }), "Fact by level");
  expect(warnsBeforeUnload()).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Delete fact 1 of resource 1" }));
  expect(warnsBeforeUnload()).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Delete resource 1" }));
  expect(await answerConfirmDialog("Cancel")).toBe("Delete \u201cFocus\u201d?");
  expect(screen.getByRole("textbox", { name: "Resource 1 name" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Delete resource 1" }));
  await answerConfirmDialog("Delete resource");
  expect(screen.queryByRole("textbox", { name: "Resource 1 name" })).toBeNull();
  await saved(router);
  const saved_ = stored("tide-sage")!;
  expect(saved_[RESOURCES] ?? []).toEqual([]);
  expect(saved_["~:orc-alchemy.content/pick-costs"]).toBeUndefined();
  expect(saved_["~:traits"]).toEqual([{ "~:name": "Calm", "~:level": 1 }]);
});

test("the resource logic of the forms: the key, the unit names, the level of the first rows, the amount (ORC-477)", () => {
  expect(resourceKey("Focus Dice", [])).toBe("focus-dice");
  expect(resourceKey("Ki", ["ki", "ki-2"])).toBe("ki-3");
  expect(resourceKey("  ", [])).toBe("resource");
  expect(["ki point", "die", "focus die", "charge", "battery", "box"].map(plural)).toEqual([
    "ki points",
    "dice",
    "focus dice",
    "charges",
    "batteries",
    "boxes",
  ]);
  // The second name follows the first until the user changes it.
  const one = withUnitOne({}, "spark");
  expect(one["~:unit"]).toEqual({ "~:one": "spark", "~:many": "sparks" });
  expect(withUnitOne(one, "sparkle")["~:unit"]).toEqual({ "~:one": "sparkle", "~:many": "sparkles" });
  const own = { "~:unit": { "~:one": "spark", "~:many": "many sparks" } };
  expect(withUnitOne(own, "flash")["~:unit"]).toEqual({ "~:one": "flash", "~:many": "many sparks" });
  expect(withUnitOne(one, "")["~:unit"]).toBeUndefined();
  // A new level moves the first row of each table, and removes a later row at that level or lower.
  const steps = (...pairs: [number, unknown][]) => pairs.map(([from, value]) => ({ "~:from": from, "~:value": value }));
  const moved = withResourceLevel(
    {
      "~:level": 2,
      "~:amount": { "~:kind": "~:table", "~:steps": steps([2, 1], [5, 2], [11, 3]) },
      "~:die": steps([2, 6], [6, 8]),
      "~:facts": [{ "~:label": "Max CR", "~:steps": steps([2, "1/4"], [8, "1"]) }],
    },
    6,
  );
  expect(moved).toEqual({
    "~:level": 6,
    "~:amount": { "~:kind": "~:table", "~:steps": steps([6, 1], [11, 3]) },
    "~:die": steps([6, 6]),
    "~:facts": [{ "~:label": "Max CR", "~:steps": steps([6, "1/4"], [8, "1"]) }],
  });
  // An ability from another base sets the minimum to 1; a table keeps its first number above 0 for the engine.
  let amount: unknown;
  resourceActions({ "~:amount": { "~:kind": "~:proficiency", "~:plus": 1 } }, (a) => {
    amount = a;
  }).base("cha");
  expect(amount).toEqual({ "~:kind": "~:ability", "~:ability": "~:cha", "~:plus": 1, "~:min": 1 });
  expect(engineAmount([{ from: 1, value: "unlimited" }])).toBe(1);
  expect(
    engineAmount([
      { from: 3, value: 4 },
      { from: 1, value: "unlimited" },
    ]),
  ).toBe(4);
  // The first rest rule gives back all, and has no start level.
  const ruled = withFirstRest({ "~:rest": [{ "~:rest": "~:long", "~:amount": 1, "~:from": 5 }] }, "short");
  expect(ruled["~:rest"]).toEqual([{ "~:rest": "~:short", "~:amount": "~:all" }]);
  // At Save, both forms drop the pick costs of a selection that no Selections row gives (ORC-478); the edit keeps them.
  const costs = { "~:level-selections": [], "~:orc-alchemy.content/pick-costs": [{ "~:selection": "~:runes", "~:resource": "~:focus" }] };
  for (const builder of [classBuilder, subclassBuilder]) expect(builder.toStore?.(costs)).toEqual({ "~:level-selections": [] });
});

test("a resource line: Use this makes the resource, removes the feature, sets the cost of its options, and a toast says so (ORC-480)", async () => {
  const tinker = resourcePackRecord(RESOURCE_PACK[0]) as { "~:traits": Record<string, unknown>[] };
  const named = (...names: string[]) => tinker["~:traits"].filter((t) => names.includes(t["~:name"] as string));
  await useHomebrew.getState().saveItem(DEFAULT, "~:orcpub.dnd.e5/classes", {
    "~:name": "Tinker",
    "~:key": "~:tinker",
    "~:option-pack": DEFAULT,
    "~:hit-die": 8,
    "~:traits": named("Steam Engine", "Gear Strike", "Quick Fix"),
  });
  const router = renderAt(`/content/edit/class/${encodeURIComponent(DEFAULT)}/tinker`);
  const button = await screen.findByRole("button", { name: "Steam Engine resource: Use this" });
  expect(button.closest("p")?.textContent).toBe(
    "The text of “Steam Engine” says “You have a pool of 2 steam points.” Suggested: a resource, 2 steam points (4 at level 5, 6 at level 11), short rest. It has 1 option. Use this",
  );
  // The cost of a new resource is on the resource line; a spell slot has its own line.
  expect(screen.queryByRole("button", { name: "Feature 2 cost: Use this" })).toBeNull();
  expect(screen.getByRole("button", { name: "Feature 3 cost: Use this" }).closest("p")?.textContent).toContain("Suggested: a cost of a spell slot.");
  fireEvent.click(button);
  expect(document.querySelector("[data-toast-status]")?.textContent).toBe("Steam Engine is a resource now, with 1 option.");
  expect(screen.queryByRole("button", { name: "Steam Engine resource: Use this" })).toBeNull();
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Resource 1 name" }).value).toBe("Steam Engine");
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Feature 1 name" }).value).toBe("Gear Strike");
  expect(screen.getByText(/^1 option/)).toBeTruthy();
  await saved(router);
  const [steamEngine, gearStrike, quickFix] = named("Steam Engine", "Gear Strike", "Quick Fix");
  const steps = [2, 5, 11].map((from, i) => ({ "~:from": from, "~:value": 2 * (i + 1) }));
  const resource = { "~:key": "~:steam-engine", "~:name": "Steam Engine", "~:description": steamEngine["~:description"], "~:level": 2 };
  const more = { "~:rest": [{ "~:amount": "~:all", "~:rest": "~:short" }], "~:unit": { "~:one": "steam point", "~:many": "steam points" } };
  const cost = { "~:orc-alchemy.content/cost": { "~:resource": "~:steam-engine", "~:amount": 2 } };
  expect(stored("tinker")).toEqual({
    ...{ "~:name": "Tinker", "~:key": "~:tinker", "~:option-pack": DEFAULT, "~:hit-die": 8 },
    "~:traits": [{ ...gearStrike, ...cost }, quickFix],
    [RESOURCES]: [{ ...resource, "~:amount": { "~:kind": "~:table", "~:steps": steps }, ...more }],
  });
});
