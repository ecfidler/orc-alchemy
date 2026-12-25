// Customize a feat (ORC-134), a background (ORC-135) or a race (ORC-136) for one character:
// the Customize button in the block of a feat (ORC-435), the type's form in a
// dialog, and the save that writes the copy into the character's custom
// content and selects it.
// The background tests are in CustomizeDialogBackground.test.tsx.
import { flattenOptions } from "@orc-alchemy/engine/2014";
import "fake-indexeddb/auto";
import { answerConfirmDialog, pickFromPicker, removeToken } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { evaluationOf } from "../engine/character-2014.ts";
import { CUSTOM_PACK } from "../engine/custom.ts";
import { loadEngine } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { withPicks } from "../engine/test-characters.ts";
import { FEAT_PACK, FEATS_AT, fighter20, SKILL, SKILL_EXPERT } from "../engine/test-feats.ts";
import { DEEP_SYLVAR, RACE_PACK, RACE_PACKS, SYLVAR, TAGGED_RACES, TAGGED_SUBRACES, withHillDwarf, withSylvar } from "../engine/test-races.ts";
import { useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { Builder } from "./Builder.tsx";
import { COPY_OF, COPY_OF_PACK, closed, contentNow, dialogNamed, evaluate, field, picksAt, save } from "./test-customize-dialog.ts";
import { withSheetPanel } from "./test-sheet-panel.ts";

beforeAll(() => loadEngine());
afterEach(async () => {
  cleanup();
  useCharacter.setState({ id: null, entity: null, custom: undefined, dirty: false });
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

const FEATS = "~:orcpub.dnd.e5/feats";

/** fighter-20, who takes the SRD feat Grappler, or with `pack` the pack feat Skill Expert with Arcana for its skill. */
async function open(pack = false) {
  await useHomebrew.getState().saveItem(FEAT_PACK, FEATS, SKILL_EXPERT);
  let entity = fighter20();
  if (pack) {
    const picks: [string[], string][] = [
      [FEATS_AT, "skill-expert"],
      [SKILL, "skill"],
      [[...SKILL, "skill", "skill-proficiency"], "arcana"],
    ];
    entity = withPicks({ entity }, picks, useHomebrew.getState().content).entity;
  }
  act(() => useCharacter.getState().load("customize", { entity }));
  render(<Builder />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Feats/ }));
  return screen.getByRole("region", { name: /^Feats/ });
}

const selectedFeats = () => picksAt(FEATS_AT);
const skills = () => evaluate().built.skillProficiencies;
/** The names of the feats that the character can pick: the options of the feat selection. */
const featNames = () =>
  evaluate()
    .selections.find((s) => s.actualPath.join("/") === FEATS_AT.join("/"))!
    .options.map((o) => o.name);

test("the Feats step has one section for the feat selection, with its source and left mark in its heading, and a block for each feat with Customize (ORC-352, ORC-435)", async () => {
  const section = await open();
  expect(section.getAttribute("aria-labelledby")).toBeTruthy();
  // (jsdom drops the space at the end of an inline span; a browser reads "Feats: Fighter, Done".)
  expect(within(section).getByRole("heading", { level: 3 }).textContent).toBe("Feats: Fighter,Done");
  for (const name of ["About Grappler", "Customize Grappler", "Remove Grappler"]) expect(within(section).getByRole("button", { name })).toBeTruthy();
  // Each feat is picked, so the list does not show.
  expect(within(section).queryByRole("searchbox")).toBeNull();
  expect(within(section).queryByText("Select a feat to read about it.")).toBeNull();
});

test("Customize on a pack feat makes '<Name> (Custom)', selects it, and keeps the feat's choices; the original stays in the list", async () => {
  const lines = await open(true);
  expect(within(lines).getAllByRole("heading", { level: 4 })[0]).toHaveTextContent("Skill Expert");
  // About shows the text of the pack feat (ORC-435).
  fireEvent.click(within(lines).getByRole("button", { name: "About Skill Expert" }));
  expect(await screen.findByRole("dialog", { name: "Skill Expert" })).toHaveTextContent("You know skills.");
  fireEvent.keyDown(screen.getByRole("dialog", { name: "Skill Expert" }), { key: "Escape" });
  await closed();
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Skill Expert" }));
  const dialog = await dialogNamed("Customize Skill Expert");
  expect(field(dialog, "Name").value).toBe("Skill Expert (Custom)");
  expect(field(dialog, "Description").value).toBe("You know skills.");
  // The copy of a pack feat shows each modifier that holds a value.
  expect(within(dialog).getByRole("group", { name: "Skill or Tool Proficiency" })).toBeTruthy();
  expect(within(dialog).queryByRole("combobox", { name: "Pack to save in" })).toBeNull();
  expect(within(dialog).queryByRole("button", { name: /delete/i })).toBeNull();
  // The note is for a race, and the line of removed picks shows only when a save removes a pick.
  expect(within(dialog).queryByRole("note")).toBeNull();
  expect(save(dialog).disabled).toBe(false);
  fireEvent.click(save(dialog));
  await closed();

  expect(selectedFeats()).toEqual(["skill-expert-custom"]);
  expect(skills()).toContain("arcana");
  const { custom } = useCharacter.getState();
  expect(custom).toEqual({
    [FEATS]: {
      "~:skill-expert-custom": {
        ...SKILL_EXPERT,
        "~:key": "~:skill-expert-custom",
        "~:name": "Skill Expert (Custom)",
        [COPY_OF]: "~:skill-expert",
        [COPY_OF_PACK]: FEAT_PACK,
        "~:option-pack": CUSTOM_PACK,
      },
    },
  });
  // The line now edits the copy, and the focus is on its button.
  const edit = within(lines).getByRole("button", { name: "Edit custom Skill Expert (Custom)" });
  await waitFor(() => expect(document.activeElement).toBe(edit));
  // The original is still in the list for this character, and the copy shows by its name only.
  expect(featNames()).toEqual(expect.arrayContaining(["Skill Expert", "Skill Expert (Custom)"]));
  // Another character, without this custom content, has the original and not the copy.
  const { listRecords } = engine2014();
  const options = listRecords("feats", evaluationOf(fighter20(), useHomebrew.getState().content).options).map(({ key }) => key);
  expect(options).toContain("skill-expert");
  expect(options).not.toContain("skill-expert-custom");
});

test("Customize on the SRD feat opens a form with its name and description", async () => {
  const lines = await open();
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Grappler" }));
  const dialog = await dialogNamed("Customize Grappler");
  expect(field(dialog, "Name").value).toBe("Grappler (Custom)");
  expect(field(dialog, "Description").value).toMatch(/advantage on attack rolls against a creature you are grappling/);
  // Only the common modifiers show.
  expect(within(dialog).queryByRole("group", { name: "Skill or Tool Proficiency" })).toBeNull();
  expect(within(dialog).getByRole("button", { name: "Add a prerequisite" })).toBeTruthy();
  fireEvent.click(save(dialog));
  await closed();
  expect(selectedFeats()).toEqual(["grappler-custom"]);
  expect(featNames()).toEqual(expect.arrayContaining(["Grappler", "Grappler (Custom)"]));
});

test("Edit custom changes the copy, and the sheet shows the change; a new name replaces the copy", async () => {
  const lines = await open(true);
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Skill Expert" }));
  fireEvent.click(save(await dialogNamed("Customize Skill Expert")));
  await closed();

  fireEvent.click(within(lines).getByRole("button", { name: "Edit custom Skill Expert (Custom)" }));
  const dialog = await dialogNamed("Edit custom feat");
  expect(field(dialog, "Name").value).toBe("Skill Expert (Custom)");
  fireEvent.change(field(dialog, "Name"), { target: { value: "Skill Savant" } });
  fireEvent.change(field(dialog, "Description"), { target: { value: "You know every skill." } });
  fireEvent.click(save(dialog));
  await closed();

  expect(selectedFeats()).toEqual(["skill-savant"]);
  expect(skills()).toContain("arcana");
  expect(Object.keys((useCharacter.getState().custom as Record<string, object>)[FEATS])).toEqual(["~:skill-savant"]);
  await withSheetPanel(async (sheet) => {
    await waitFor(() => expect(sheet).toHaveTextContent("You know every skill."));
    expect(sheet).toHaveTextContent("Skill Savant");
  });
  expect(within(lines).getByRole("button", { name: "Edit custom Skill Savant" })).toBeTruthy();
  // The original stays.
  expect(featNames()).toEqual(expect.arrayContaining(["Skill Expert", "Skill Savant"]));
  expect(featNames()).not.toContain("Skill Expert (Custom)");
});

test("a name whose key another feat of the list has is a problem on Name, and a Save with it saves nothing (ORC-489)", async () => {
  const lines = await open(true);
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Skill Expert" }));
  const dialog = await dialogNamed("Customize Skill Expert");
  for (const name of ["Skill Expert", "grappler!"]) {
    fireEvent.change(field(dialog, "Name"), { target: { value: name } });
    // The problem shows when the focus leaves the field.
    fireEvent.blur(field(dialog, "Name"));
    expect(within(dialog).getByRole("list", { name: "Problems: Name" })).toHaveTextContent("Another feat in the list has this name");
    fireEvent.click(save(dialog));
    expect(within(dialog).getByRole("group", { name: "Problems of the form" })).toHaveTextContent("1 problem: Another feat in the list has this name");
  }
  expect(featNames()).not.toContain("Skill Expert (Custom)");
  fireEvent.change(field(dialog, "Name"), { target: { value: "Skill Expert (Custom)" } });
  expect(within(dialog).queryByRole("list", { name: "Problems: Name" })).toBeNull();
  expect(within(dialog).queryByRole("group", { name: "Problems of the form" })).toBeNull();
});

test("closing with changes asks first; Stay keeps the dialog, and Close drops the changes", async () => {
  const lines = await open(true);
  const button = within(lines).getByRole("button", { name: "Customize Skill Expert" });
  button.focus();
  fireEvent.click(button);
  let dialog = await dialogNamed("Customize Skill Expert");
  // Without changes, Cancel closes at once.
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await closed();
  await waitFor(() => expect(document.activeElement).toBe(button));

  fireEvent.click(button);
  dialog = await dialogNamed("Customize Skill Expert");
  fireEvent.change(field(dialog, "Description"), { target: { value: "Changed." } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(await answerConfirmDialog("Stay")).toBe("This feat has changes that are not saved. Close anyway?");
  expect(field(dialog, "Description").value).toBe("Changed.");
  fireEvent.keyDown(dialog, { key: "Escape" });
  await answerConfirmDialog("Close");
  await closed();
  expect(selectedFeats()).toEqual(["skill-expert"]);
  expect(useCharacter.getState().custom).toBeUndefined();

  // The next open starts from the pack feat again.
  fireEvent.click(button);
  dialog = await dialogNamed("Customize Skill Expert");
  expect(field(dialog, "Description").value).toBe("You know skills.");
});

test("a copy that the character no longer selects does not block its name: Customize on the original again replaces it", async () => {
  const lines = await open(true);
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Skill Expert" }));
  fireEvent.click(save(await dialogNamed("Customize Skill Expert")));
  await closed();
  // The user drops the copy and picks the original again, before autosave prunes the copy.
  act(() => useCharacter.getState().update((entity) => withPicks({ entity }, [[FEATS_AT, "skill-expert"]], contentNow()).entity));
  expect(selectedFeats()).toEqual(["skill-expert"]);
  expect(featNames()).toContain("Skill Expert (Custom)");

  fireEvent.click(within(lines).getByRole("button", { name: "Customize Skill Expert" }));
  const dialog = await dialogNamed("Customize Skill Expert");
  fireEvent.change(field(dialog, "Description"), { target: { value: "A new copy." } });
  expect(within(dialog).queryByRole("list", { name: "Problems: Name" })).toBeNull();
  expect(save(dialog).disabled).toBe(false);
  fireEvent.click(save(dialog));
  await closed();
  expect(selectedFeats()).toEqual(["skill-expert-custom"]);
  expect(useCharacter.getState().custom).toEqual({
    [FEATS]: {
      "~:skill-expert-custom": {
        ...SKILL_EXPERT,
        "~:key": "~:skill-expert-custom",
        "~:name": "Skill Expert (Custom)",
        [COPY_OF]: "~:skill-expert",
        [COPY_OF_PACK]: FEAT_PACK,
        "~:description": "A new copy.",
        "~:option-pack": CUSTOM_PACK,
      },
    },
  });
});

// The race (ORC-136). fighter-20 is a Human, of the subrace Illuskan and the variant Standard Human.

/**
 * fighter-20 on the Race step, a Human, or with `entity` another character, with the pack race Sylvar and its subrace
 * Deep Sylvar loaded. It gives the section of the race: the block of the pick, whose header has Customize (ORC-348).
 */
async function openRace(entity: Entity2014 = fighter20()) {
  await useHomebrew.getState().saveItem(RACE_PACK, TAGGED_RACES, SYLVAR);
  await useHomebrew.getState().saveItem(RACE_PACK, TAGGED_SUBRACES, DEEP_SYLVAR);
  act(() => useCharacter.getState().load("customize", { entity }));
  render(<Builder />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Race/ }));
  return screen.getByRole("region", { name: "Race" });
}
/** The paths of the picks of the race: the race, and what the character picks under it. */
const race = () =>
  flattenOptions(useCharacter.getState().entity!)
    .map(({ path }) => path.join("/"))
    .filter((path) => path.startsWith("race/"));
/** The entity with the race and its picks under the key of the copy. */
const withCopy = (entity: Entity2014, key: string): Entity2014 => ({
  ...entity,
  selections: entity.selections.map((s) => (s.key === "race" ? { ...s, option: { ...s.option!, key } } : s)),
});
const ORIGIN_NOTE =
  'The optional rule "Customizing Your Origin" in Tasha\'s Cauldron of Everything (page 8) lets a character move the race\'s ability score increases to other abilities, and change its languages and proficiencies for others. Make those changes here. Skill, weapon and tool proficiencies are in the "+ Add a modifier" list.';

const SYLVAR_COPY = {
  ...SYLVAR,
  "~:key": "~:sylvar-custom",
  "~:name": "Sylvar (Custom)",
  "~:option-pack": CUSTOM_PACK,
  [COPY_OF]: "~:sylvar",
  [COPY_OF_PACK]: RACE_PACK,
};

test("Customize on a pack race makes '<Name> (Custom)', selects it, and the sheet shows its ability bonuses, speed, languages and the feature with its uses", async () => {
  const lines = await openRace(withSylvar());
  expect(within(lines).getByRole("button", { name: "Customize Sylvar" })).toHaveTextContent("Customize");
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Sylvar" }));
  const dialog = await dialogNamed("Customize Sylvar");
  expect(field(dialog, "Name").value).toBe("Sylvar (Custom)");
  expect(field(dialog, "Description").value).toBe(SYLVAR["~:help"]);
  // The note names the optional rule. The copy keeps each pick, so no line says that Save removes one.
  expect(within(dialog).getByRole("note")).toHaveTextContent(ORIGIN_NOTE);
  expect(within(dialog).getByRole<HTMLInputElement>("textbox", { name: "Feature 1 name" }).value).toBe("Leafstep");
  fireEvent.click(save(dialog));
  await closed();

  expect(race()).toEqual(["race/sylvar-custom"]);
  expect(useCharacter.getState().custom).toEqual({ [TAGGED_RACES]: { "~:sylvar-custom": SYLVAR_COPY } });
  expect(useCharacter.getState().entity).toEqual(withCopy(withSylvar(), "sylvar-custom"));
  const edit = within(lines).getByRole("button", { name: "Edit custom Sylvar (Custom)" });
  await waitFor(() => expect(document.activeElement).toBe(edit));
  await withSheetPanel(async (sheet) => {
    await waitFor(() => expect(sheet).toHaveTextContent("Sylvar (Custom)"));
    // +2 Wisdom and +1 Dexterity on fighter-20's scores, as before the save.
    expect(within(sheet).getByLabelText("WIS").textContent).toBe("14+2");
    expect(within(sheet).getByLabelText("DEX").textContent).toBe("17+3");
    expect(within(sheet).getByRole("group", { name: "Speed" }).textContent).toBe("35 ft.");
    expect(within(sheet).getByLabelText("Darkvision").textContent).toContain("60");
    for (const text of ["Common, Draconic, Elvish, Sylvan", "Leafstep"]) expect(sheet).toHaveTextContent(text);
    // The feature keeps its uses: one use, back on a long rest.
    const bubble = within(within(sheet).getByRole("group", { name: "Features & traits" })).getByRole("group", { name: "Leafstep" });
    expect(within(bubble).getByRole("img", { name: "Leafstep uses spent: 0 of 1" }).querySelectorAll(".ui-slot-circle")).toHaveLength(1);
    expect(within(bubble).getByText("Long rest")).toBeTruthy();
  });

  // Edit custom opens the copy with the same note.
  fireEvent.click(edit);
  const again = await dialogNamed("Edit custom race");
  expect(within(again).getByRole("note")).toHaveTextContent(ORIGIN_NOTE);
});

/** The text of each line of the dialog that names the picks that Save removes. */
const removedLines = (dialog: HTMLElement) =>
  within(dialog)
    .getAllByRole("note")
    .flatMap(({ textContent }) => (textContent?.includes("Save removes") ? [textContent] : []));

test("Customize on the SRD race opens a form with its name and description, and the note; the subrace and the variant stay under the copy", async () => {
  // Without his pick of Common, which the Human gives him already.
  const human = engine2014().removeOption(fighter20(), ["languages"], "common");
  const lines = await openRace(human);
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Human" }));
  const dialog = await dialogNamed("Customize Human");
  expect(field(dialog, "Name").value).toBe("Human (Custom)");
  expect(field(dialog, "Description").value).toMatch(/^It\u2019s hard to make generalizations about humans/);
  // Only the note of the optional rule shows: the copy keeps the subrace and the variant.
  const notes = within(dialog).getAllByRole("note");
  expect(notes).toHaveLength(1);
  expect(notes[0]).toHaveTextContent(ORIGIN_NOTE);
  const before = evaluate().built;
  fireEvent.click(save(dialog));
  await closed();

  expect(race()).toEqual(["race/human-custom", "race/human-custom/subrace/illuskan", "race/human-custom/variant/standard-human"]);
  expect(useCharacter.getState().entity).toEqual(withCopy(human, "human-custom"));
  const { built, unresolved } = evaluate();
  expect(unresolved).toEqual([]);
  expect(built.abilities).toEqual(before.abilities);
});

test("Customize with no edits leaves a spent use of the race spent", async () => {
  const picks: [string[], string][] = [
    [["race"], "dragonborn"],
    [["race", "dragonborn", "draconic-ancestry"], "red"],
  ];
  const lines = await openRace(withPicks({ entity: fighter20() }, picks).entity);
  act(() => useCharacter.getState().updateWithPlay(({ play }) => ({ play: { ...play, spent: { "race/dragonborn/breath-weapon": 1 } } })));
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Dragonborn" }));
  fireEvent.click(save(await dialogNamed("Customize Dragonborn")));
  await closed();
  expect(race()[0]).toBe("race/dragonborn-custom");
  expect(useCharacter.getState().play?.spent).toEqual({ "race/dragonborn-custom/breath-weapon": 1 });
});

test("a pick of a language that the race gives already stays, and no line names it", async () => {
  const lines = await openRace();
  expect(picksAt(["languages"])).toContain("common");
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Human" }));
  const dialog = await dialogNamed("Customize Human");
  expect(removedLines(dialog)).toEqual([]);
  fireEvent.click(save(dialog));
  await closed();
  expect(picksAt(["languages"])).toContain("common");
  expect(evaluate().built.languages).toContain("common");
});

test("Customize on an SRD Dwarf with a tool pick: the pick stays under the copy, so no line says that Save removes a pick", async () => {
  const { entity } = withPicks({ entity: withHillDwarf() }, [[["race", "dwarf", "tool-proficiency"], "smiths-tools"]]);
  const lines = await openRace(entity);
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Dwarf" }));
  const dialog = await dialogNamed("Customize Dwarf");
  // Only the note of the optional rule shows.
  expect(within(dialog).getAllByRole("note")).toHaveLength(1);
  fireEvent.click(save(dialog));
  await closed();
  expect(useCharacter.getState().entity).toEqual(withCopy(entity, "dwarf-custom"));
  expect(evaluate().built.toolProficiencies).toEqual(["smiths-tools"]);
});

test("Customize on a pack race with a pack subrace: the subrace stays under the copy, with its values", async () => {
  const lines = await openRace(withSylvar(true));
  expect(race()).toEqual(["race/sylvar", "race/sylvar/subrace/deep-sylvar"]);
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Sylvar" }));
  const dialog = await dialogNamed("Customize Sylvar");
  // Only the note of the optional rule shows.
  expect(within(dialog).getAllByRole("note")).toHaveLength(1);
  fireEvent.click(save(dialog));
  await closed();
  expect(useCharacter.getState().entity).toEqual(withCopy(withSylvar(true), "sylvar-custom"));
  expect(evaluate().built.subrace).toBe("deep-sylvar");
  expect(useCharacter.getState().custom).toEqual({ [TAGGED_RACES]: { "~:sylvar-custom": SYLVAR_COPY } });
  // The +1 Intelligence of Deep Sylvar counts with the increases of the copy.
  expect(evaluate().built.abilities).toEqual(evaluationOf(withSylvar(true), { homebrew: RACE_PACKS }).built.abilities);
});

// fighter-20 has Elvish from its Languages selection and Insight from the Acolyte background (ORC-245).
test("Customize on a race names a language and a skill that the form adds and the character holds from another pick; a value of the race and a new value get no line (ORC-246)", async () => {
  const lines = await openRace();
  fireEvent.click(within(lines).getByRole("button", { name: "Customize Human" }));
  const dialog = await dialogNamed("Customize Human");
  const sign = () =>
    within(dialog)
      .getAllByRole("note")
      .map((note) => note.textContent ?? "")
      .filter((text) => text.includes("from another pick"));
  const group = (name: string) => within(dialog).getByRole("group", { name });
  // The Human has Common, and the character has Common from another pick also. The form did not add it, so no line shows.
  expect(sign()).toEqual([]);

  const pick = (scope: HTMLElement, add: string, names: string[]) => pickFromPicker(within(scope).getByRole("button", { name: add }), names);
  await pick(group("Languages"), "Add a language", ["Elvish", "Dwarvish"]);
  expect(sign()).toEqual(["The character has this from another pick also: Elvish. It counts only once."]);
  await pick(dialog, "Add a modifier", ["Skill Proficiencies"]);
  await pick(group("Skill Proficiencies"), "Add a skill", ["Insight", "Stealth"]);
  expect(sign()).toEqual(["The character has these from another pick also: Elvish, Insight. They count only once."]);
  // A class gives the group "martial", so the group gets a line, with its name in the form.
  await pick(dialog, "Add a modifier", ["Weapon Proficiencies"]);
  await pick(group("Weapon Proficiencies"), "Add a weapon", ["All martial weapons"]);
  expect(sign()[0]).toContain("Elvish, Insight, All martial weapons.");
  await removeToken(group("Weapon Proficiencies"), "All martial weapons");
  // The sign stops no save, and it goes when the form no longer has the values.
  expect(save(dialog).disabled).toBe(false);
  await removeToken(group("Languages"), "Elvish");
  await removeToken(group("Skill Proficiencies"), "Insight");
  expect(sign()).toEqual([]);
});
