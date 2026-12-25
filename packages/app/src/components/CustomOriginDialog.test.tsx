// Custom Origin (ORC-138): the fixed last row of the race list (ORC-348), the guided dialog on a draft of the character,
// the save of the swaps, and Edit custom origin, which opens the dialog with the swaps.
import "fake-indexeddb/auto";
import { optionNames, pickOption } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { withPicks } from "../engine/test-characters.ts";
import { fighter20 } from "../engine/test-feats.ts";
import { TAGGED_RACES, withHillDwarf } from "../engine/test-races.ts";
import { useCharacter } from "../state/character.ts";
import { Builder } from "./Builder.tsx";
import { closed, evaluate, save } from "./test-customize-dialog.ts";
import { changeOf, picksIn, section, startCustomOrigin } from "./test-pick.ts";
import { withSheetPanel } from "./test-sheet-panel.ts";

beforeAll(() => loadEngine());
afterEach(() => {
  cleanup();
  useCharacter.setState({ id: null, entity: null, custom: undefined, dirty: false });
});

/** fighter-20, a Human (Illuskan, Standard Human), on the builder's Race step. */
function openRace(entity: Entity2014 = fighter20(), custom?: object) {
  act(() => useCharacter.getState().load("custom-origin", { entity, custom }));
  render(<Builder />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Race/ }));
}

/** The section of the race: the list with a detail panel, or the block of the pick. */
const raceSection = () => section("Race");

/** The paths of the picks of the race: the race, and what the character picks under it. */
const race = () =>
  engine2014()
    .flattenOptions(useCharacter.getState().entity!)
    .map(({ path }) => path.join("/"))
    .filter((path) => path.startsWith("race/"));
const swaps = () => evaluate().built.originSwaps.map(({ from, to }) => `${from} to ${to}`);
const baseSelect = (dialog: HTMLElement) => within(dialog).getByRole("combobox", { name: "Base race" });

/** Opens the dialog from the Custom Origin row of the race list, once its first control shows. */
async function openEntry() {
  startCustomOrigin(raceSection());
  const dialog = await screen.findByRole("dialog", { name: "Custom Origin" });
  await within(dialog).findByRole("combobox", { name: "Base race" });
  return dialog;
}

/** Picks the base race, and waits for its sections. */
async function chooseBase(dialog: HTMLElement, name: string) {
  await pickOption(baseSelect(dialog), name);
  await within(dialog).findByRole("group", { name: "Ability bonuses" });
}

/** Opens the list of the token named `token`, and chooses the row `row`. */
async function swap(dialog: HTMLElement, token: string, row: string, search?: string) {
  fireEvent.click(within(dialog).getByRole("button", { name: token }));
  const list = await screen.findByRole("dialog", { name: /^Replace / });
  if (search !== undefined) fireEvent.change(within(list).getByRole("searchbox", { name: "Search" }), { target: { value: search } });
  fireEvent.click(within(list).getByRole("button", { name: row }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: /^Replace / })).toBeNull());
}

/** The skill line of the sheet (the full sheet panel) with the name, and whether it shows as proficient. */
const proficient = (sheet: HTMLElement, skill: string) => {
  const lines = within(within(sheet).getByRole("group", { name: "Skills" })).getAllByRole("listitem");
  const line = lines.find((li) => new RegExp(`\\b${skill}\\b`).test(li.textContent ?? ""))!;
  return within(line).queryByRole("img", { name: "Proficient" }) !== null;
};

/** fighter-20 as a Half-Orc with +2 Dexterity, +1 Wisdom, Dwarvish for Orc and Stealth for Intimidation. */
const movedHalfOrc = () =>
  withPicks({ entity: fighter20() }, [
    [["race"], "half-orc"],
    [["race", "half-orc", "custom-origin-ability-str"], "dex"],
    [["race", "half-orc", "custom-origin-ability-con"], "wis"],
    [["race", "half-orc", "custom-origin-language-orc"], "dwarvish"],
    [["race", "half-orc", "custom-origin-skill-intimidation"], "stealth"],
  ]).entity;

/** Opens the dialog from the button of the block of the race, once its sections show. */
async function openEdit(name: string) {
  fireEvent.click(within(raceSection()).getByRole("button", { name: `Edit custom origin ${name} (Custom Origin)` }));
  const dialog = await screen.findByRole("dialog", { name: "Custom Origin" });
  await within(dialog).findByRole("group", { name: "Ability bonuses" });
  return dialog;
}

test("Custom Origin on the SRD Half-Orc with the bonuses moved, a language and a skill swapped: the sheet shows them, and Edit opens the earlier picks", async () => {
  openRace();
  const before = evaluate().built.abilities;
  // The row is the last of the race list. Its panel says what a custom origin is; its button opens the dialog and selects nothing.
  fireEvent.click(changeOf(raceSection()));
  fireEvent.click(within(raceSection()).getByRole("button", { name: "Custom Origin" }));
  expect(raceSection()).toHaveTextContent("A custom origin is not saved to your homebrew content.");
  const dialog = await openEntry();
  expect(race()).toEqual(["race/human", "race/human/subrace/illuskan", "race/human/variant/standard-human"]);
  expect(within(dialog).getByRole("note")).toHaveTextContent('Custom Origin follows the optional rule "Customizing Your Origin"');
  expect(save(dialog).disabled).toBe(true);
  expect(await optionNames(baseSelect(dialog))).toEqual(["Dragonborn", "Dwarf", "Elf", "Gnome", "Half-Elf", "Half-Orc", "Halfling", "Human", "Tiefling"]);

  await chooseBase(dialog, "Half-Orc");
  // Nothing differs from the race yet, so Save stays disabled. The line names the picks of the Human that Save removes.
  expect(save(dialog).disabled).toBe(true);
  expect(dialog).toHaveTextContent("Nothing differs from Half-Orc yet. Change one value to save.");
  await waitFor(() =>
    expect(within(dialog).getAllByRole("note")[1]).toHaveTextContent(
      "Save removes these picks of the character: Subrace (Illuskan), Variant (Standard Human), Languages (Common).",
    ),
  );
  // The +2 bonus can go on each ability but Constitution, which the +1 holds.
  const plus2 = within(dialog).getByRole("combobox", { name: "+2 bonus, Half-Orc gives Strength" });
  expect(await optionNames(plus2)).toEqual(["Strength", "Dexterity", "Intelligence", "Wisdom", "Charisma"]);
  await pickOption(plus2, "Dexterity");
  await pickOption(within(dialog).getByRole("combobox", { name: "+1 bonus, Half-Orc gives Constitution" }), "Wisdom");
  expect(within(dialog).getByRole("group", { name: "Ability bonuses" })).toHaveTextContent("moved from Strength");
  await swap(dialog, "Change language Orc", "Dwarvish");
  await swap(dialog, "Change proficiency Intimidation", "Stealth");
  expect(within(dialog).getByRole("button", { name: "Change language Dwarvish, in place of Orc" })).toBeTruthy();
  expect(save(dialog).disabled).toBe(false);
  fireEvent.click(save(dialog));
  await closed();

  // The Half-Orc replaces the Human, whose subrace and variant go. The character keeps no copy of a race.
  expect(race()[0]).toBe("race/half-orc");
  expect(swaps().sort()).toEqual(["con to wis", "intimidation to stealth", "orc to dwarvish", "str to dex"]);
  expect(race().join()).not.toContain("human");
  expect(useCharacter.getState().custom).toBeUndefined();
  expect(useCharacter.getState().entity).toEqual(movedHalfOrc());

  // The block names the custom origin, and its button opens the guided dialog, not the race form.
  expect(picksIn(raceSection())).toEqual(["Half-Orc (Custom Origin)"]);
  const edit = within(raceSection()).getByRole("button", { name: "Edit custom origin Half-Orc (Custom Origin)" });
  expect(edit).toHaveTextContent("Edit custom origin");
  await waitFor(() => expect(document.activeElement).toBe(edit));

  // The sheet: the Human's +1 to each ability goes; +2 Dexterity and +1 Wisdom come.
  await withSheetPanel(async (sheet) => {
    await waitFor(() => expect(sheet).toHaveTextContent("Half-Orc (Custom Origin)"));
    const after = evaluate().built.abilities;
    // fighter-20's Dexterity had the Human's +1 and has +2 now; his Wisdom had +1 and has +1 now.
    expect([after.dex - before.dex, after.wis - before.wis]).toEqual([1, 0]);
    expect(within(sheet).getByLabelText("DEX").textContent).toBe(`${after.dex}+${Math.floor((after.dex - 10) / 2)}`);
    expect(sheet).toHaveTextContent("Dwarvish");
    expect(sheet).not.toHaveTextContent(/\bOrc\b(?! \(Custom)/);
    expect([proficient(sheet, "Stealth"), proficient(sheet, "Intimidation")]).toEqual([true, false]);
  });
  fireEvent.click(edit);
  const again = await screen.findByRole("dialog", { name: "Custom Origin" });
  await within(again).findByRole("group", { name: "Ability bonuses" });
  expect(baseSelect(again)).toHaveTextContent("Half-Orc");
  expect(within(again).getByRole("combobox", { name: "+2 bonus, Half-Orc gives Strength" })).toHaveTextContent("Dexterity");
  expect(within(again).getByRole("combobox", { name: "+1 bonus, Half-Orc gives Constitution" })).toHaveTextContent("Wisdom");
  expect(within(again).getByRole("button", { name: "Change language Dwarvish, in place of Orc" })).toBeTruthy();
  expect(within(again).getByRole("button", { name: "Change proficiency Stealth, in place of Intimidation" })).toBeTruthy();
  expect(within(again).queryByRole("textbox", { name: "Name" })).toBeNull();
  expect(save(again).disabled).toBe(false);
});

test("Edit with a new base race has no swap, and Save replaces the race", async () => {
  openRace(movedHalfOrc());
  const dialog = await openEdit("Half-Orc");
  await chooseBase(dialog, "Elf");
  await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "+2 bonus, Elf gives Dexterity" })).toHaveTextContent("Dexterity"));
  expect(save(dialog).disabled).toBe(true);
  // The Elf has one subrace, the High Elf, so its +1 bonus is a slot too. The dialog has no Subrace select.
  expect(within(dialog).getByRole("combobox", { name: "+1 bonus, Elf gives Intelligence" })).toHaveTextContent("Intelligence");
  expect(within(dialog).queryByRole("combobox", { name: "Subrace" })).toBeNull();
  await pickOption(within(dialog).getByRole("combobox", { name: "+2 bonus, Elf gives Dexterity" }), "Wisdom");
  fireEvent.click(save(dialog));
  await closed();

  expect(race()).toEqual(["race/elf", "race/elf/subrace/high-elf", "race/elf/custom-origin-ability-dex/wis"]);
  expect(picksIn(raceSection())).toEqual(["Elf (Custom Origin)"]);
  // The cantrip choice of the High Elf is a choice of the character.
  expect(evaluate().selections.some(({ actualPath }) => actualPath.join("/").startsWith("race/elf/subrace/high-elf/"))).toBe(true);
});

test("Edit that puts each value back can save too: the race is the plain race again, with its Customize button", async () => {
  const { entity } = withPicks({ entity: withHillDwarf() }, [[["race", "dwarf", "custom-origin-ability-con"], "cha"]]);
  openRace(entity);
  const dialog = await openEdit("Dwarf");
  fireEvent.click(within(dialog).getByRole("button", { name: "Put back +2 on Constitution" }));
  expect(within(dialog).getByRole("combobox", { name: "+2 bonus, Dwarf gives Constitution" })).toHaveTextContent("Constitution");
  expect(save(dialog).disabled).toBe(false);
  fireEvent.click(save(dialog));
  await closed();
  expect(swaps()).toEqual([]);
  expect(picksIn(raceSection())).toEqual(["Dwarf"]);
  expect(within(raceSection()).getByRole("button", { name: "Customize Dwarf" })).toBeTruthy();
});

test("a Hill Dwarf with a tool pick: the +1 of the subrace is a slot, Save names no pick, and Edit shows the same swap (ORC-249)", async () => {
  const { entity } = withPicks({ entity: withHillDwarf() }, [[["race", "dwarf", "tool-proficiency"], "smiths-tools"]]);
  openRace(entity);
  const before = evaluate().built;
  const dialog = await openEntry();
  await chooseBase(dialog, "Dwarf");
  // The Dwarf has one subrace, so the dialog has no Subrace select. The race of the character keeps its picks.
  expect(within(dialog).queryByRole("combobox", { name: "Subrace" })).toBeNull();
  // The tool that he picked is a slot too.
  expect(within(dialog).getByRole("button", { name: "Change proficiency Smith's Tools" })).toBeTruthy();
  await pickOption(within(dialog).getByRole("combobox", { name: "+1 bonus, Dwarf gives Wisdom" }), "Charisma");
  await waitFor(() => expect(save(dialog).disabled).toBe(false));
  expect(within(dialog).getAllByRole("note")).toHaveLength(1);
  fireEvent.click(save(dialog));
  await closed();

  expect(race()).toEqual(expect.arrayContaining(["race/dwarf", "race/dwarf/subrace/hill-dwarf", "race/dwarf/tool-proficiency/smiths-tools"]));
  const after = evaluate().built;
  expect(swaps()).toEqual(["wis to cha"]);
  expect(after.maxHitPoints).toBe(before.maxHitPoints);
  expect(after.toolProficiencies).toEqual(["smiths-tools"]);
  expect([after.abilities.wis, after.abilities.cha]).toEqual([before.abilities.wis - 1, before.abilities.cha + 1]);

  const again = await openEdit("Dwarf");
  expect(within(again).getByRole("combobox", { name: "+2 bonus, Dwarf gives Constitution" })).toHaveTextContent("Constitution");
  expect(within(again).getByRole("combobox", { name: "+1 bonus, Dwarf gives Wisdom" })).toHaveTextContent("Charisma");
  expect(save(again).disabled).toBe(false);
});

/** The names of the rows of the list of the token named `token`. */
async function rows(dialog: HTMLElement, token: string) {
  fireEvent.click(within(dialog).getByRole("button", { name: token }));
  const list = await screen.findByRole("dialog", { name: /^Replace / });
  const names = within(list)
    .getAllByRole("button")
    .filter((b) => b.classList.contains("ui-list-row"))
    .map((b) => b.getAttribute("aria-label"));
  fireEvent.keyDown(list, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: /^Replace / })).toBeNull());
  return names;
}

// ORC-245. fighter-20 is an Acolyte with Elvish and Draconic from the Languages selection, Insight and Religion from
// the background, and Athletics and Perception from the class.
test("the lists leave out a language and a skill that the character holds from another pick, and a line says so", async () => {
  openRace();
  const dialog = await openEntry();
  await chooseBase(dialog, "Half-Orc");
  const languages = await rows(dialog, "Change language Orc");
  expect(languages).toEqual(expect.arrayContaining(["Dwarvish", "Sylvan"]));
  expect(languages).not.toContain("Elvish");
  expect(languages).not.toContain("Draconic");
  const skills = await rows(dialog, "Change proficiency Intimidation");
  expect(skills).toEqual(expect.arrayContaining(["Stealth", "Acrobatics"]));
  for (const held of ["Athletics", "Perception", "Insight", "Religion"]) expect(skills).not.toContain(held);
  expect(dialog).toHaveTextContent("The lists leave out what the character has from its class, its background and its other picks.");
});

test("Human gives a bonus to each ability, so there is nothing to move; its one language can still be swapped", async () => {
  openRace();
  const dialog = await openEntry();
  await chooseBase(dialog, "Human");
  expect(within(dialog).getByRole("group", { name: "Ability bonuses" })).toHaveTextContent(
    "Human gives a bonus to each of the six abilities. Two bonuses cannot go on one ability, so there is nothing to move.",
  );
  expect(within(dialog).queryByRole("combobox", { name: /bonus/ })).toBeNull();
  expect(within(dialog).getByRole("group", { name: "Proficiencies" })).toHaveTextContent("Human gives no skill, tool or weapon proficiency.");
  // fighter-20 is a Human, so he keeps his picks, and no line names one but the language that the Human gives already.
  expect(within(dialog).getByRole("combobox", { name: "Subrace" })).toHaveTextContent("Illuskan");
  expect(within(dialog).queryAllByRole("note")).toHaveLength(1);
  // Without the subrace, the line names its pick.
  await pickOption(within(dialog).getByRole("combobox", { name: "Subrace" }), "No subrace");
  await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "Subrace" })).toHaveTextContent("No subrace"));
  await waitFor(() =>
    expect(within(dialog).getAllByRole("note")[1]).toHaveTextContent("Save removes these picks of the character: Subrace (Illuskan), Languages (Common)."),
  );
  await swap(dialog, "Change language Common", "Dwarvish");
  expect(save(dialog).disabled).toBe(false);
});

test("Dwarf: a weapon becomes a tool from a list with search; the changed token is marked, and its X puts the weapon back", async () => {
  openRace();
  const dialog = await openEntry();
  await chooseBase(dialog, "Dwarf");
  fireEvent.click(within(dialog).getByRole("button", { name: "Change proficiency Battleaxe" }));
  const list = await screen.findByRole("dialog", { name: "Replace Battleaxe with" });
  // The list has the weapons, then the tools by kind. The Dwarf's other weapons are held by their slots, so they are not offered.
  const rows = within(list)
    .getAllByRole("button")
    .map((b) => b.getAttribute("aria-label"));
  expect(rows).toContain("Smith's Tools");
  expect(rows).toContain("Longsword");
  expect(rows).not.toContain("Handaxe");
  expect(rows).not.toContain("Battleaxe");
  fireEvent.change(within(list).getByRole("searchbox", { name: "Search" }), { target: { value: "smith" } });
  fireEvent.click(within(list).getByRole("button", { name: "Smith's Tools" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: /^Replace / })).toBeNull());

  const token = within(dialog).getByRole("button", { name: "Change proficiency Smith's Tools, in place of Battleaxe" });
  expect(token.closest<HTMLElement>(".ui-token")!.dataset.marked).toBe("");
  await waitFor(() => expect(document.activeElement).toBe(token));
  expect(save(dialog).disabled).toBe(false);
  fireEvent.click(within(dialog).getByRole("button", { name: "Put back Battleaxe" }));
  const back = within(dialog).getByRole("button", { name: "Change proficiency Battleaxe" });
  expect(back.closest<HTMLElement>(".ui-token")!.dataset.marked).toBeUndefined();
  expect(document.activeElement).toBe(back);
  // Nothing differs again, so Save is disabled again.
  expect(save(dialog).disabled).toBe(true);
});

test("closing with changes asks first; Close drops them and selects nothing", async () => {
  openRace();
  const dialog = await openEntry();
  await chooseBase(dialog, "Tiefling");
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent.click(await screen.findByRole("button", { name: "Close" }));
  await closed();
  expect(race()[0]).toBe("race/human");
  expect(useCharacter.getState().custom).toBeUndefined();
});

test("a race that Customize made keeps Edit custom, with the race form, also one with the name and the mark of a custom origin", async () => {
  const key = "~:half-orc-custom-origin";
  const copy = {
    "~:key": key,
    "~:name": "Half-Orc (Custom Origin)",
    "~:option-pack": "Custom",
    "~:orcpub.dnd.e5/custom-origin": "~:half-orc",
    "~:custom-origin": "~:half-orc",
    "~:size": "~:medium",
    "~:speed": 30,
    "~:abilities": { "~:orcpub.dnd.e5.character/dex": 2, "~:orcpub.dnd.e5.character/wis": 1 },
    "~:languages": { "~#set": ["Common", "Dwarvish"] },
    "~:traits": [],
  };
  const human = fighter20();
  const entity = { ...human, selections: human.selections.map((s) => (s.key === "race" ? { key: "race", option: { key: "half-orc-custom-origin" } } : s)) };
  openRace(entity, { [TAGGED_RACES]: { [key]: copy } });
  expect(picksIn(raceSection())).toEqual(["Half-Orc (Custom Origin)"]);
  fireEvent.click(within(raceSection()).getByRole("button", { name: "Edit custom Half-Orc (Custom Origin)" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit custom race" });
  expect(await within(dialog).findByRole<HTMLInputElement>("textbox", { name: "Name" })).toHaveValue("Half-Orc (Custom Origin)");
});
