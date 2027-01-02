// The Class step (ORC-349, docs/design/character-builder.md "The class cards" and "The class block"): the cards and the
// modal of a class, the pick of the first class, the class block with its level control, About and Change, and the
// question of ORC-344 before a change of class or a lower level removes picks.
import "fake-indexeddb/auto";
import { answerConfirmDialog } from "@orc-alchemy/ui/testing";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { evaluationOf, optionsOf } from "../engine/character-2014.ts";
import { addAClass } from "../engine/class-block.ts";
import { storedHitPoints } from "../engine/classes.ts";
import { splitPack } from "../engine/content.ts";
import { type Entity2014, engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { buildCharacter, strictCharacter } from "../engine/test-characters.ts";
import { CLASS_PACK, runeKnightOrcbrew } from "../engine/test-classes.ts";
import { useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { Builder } from "./Builder.tsx";
import { OTHER_STEPS_TITLE } from "./MainPick.tsx";
import { resetBuilder } from "./test-builder.tsx";
import {
  addClass,
  changeClass,
  chooseFirstClass,
  classCard,
  hitPointsOf,
  hitPointsTotal,
  levelHitPoints,
  removeClass,
  section,
  setHitPointsMethod,
} from "./test-pick.ts";

const fixture = (name: string): Entity2014 => strictCharacter(name).entity;
/** A new fighter at the level: its levels after 1 have no hit points. */
const fighterAt = (level: number): Entity2014 => buildCharacter([["fighter", level]]).entity;
/** A new character with the first class, with the loaded packs. */
const newWith = (classKey: string): Entity2014 => addAClass(engine2014().emptyCharacter(), classKey, optionsOf(useHomebrew.getState().content));

beforeAll(() => loadEngine2014());
afterEach(async () => {
  vi.restoreAllMocks();
  await resetBuilder();
});

/** Opens the entity in the builder, on the Class step. */
function open(entity: Entity2014) {
  act(() => useCharacter.getState().load("class-step", { entity }));
  render(<Builder step="Class" />);
}

/** A fighter 3 with the fighting style Defense and the subclass Champion. */
const fighter3 = (): Entity2014 =>
  buildCharacter(
    [["fighter", 3]],
    [
      [["class", "fighter", "fighting-style"], "defense"],
      [["class", "fighter", "levels", "level-3", "martial-archetype"], "champion"],
    ],
  ).entity;

const built = () => evaluationOf(useCharacter.getState().entity!, useHomebrew.getState().content).built;
const levels = () => Object.fromEntries(built().classes.map((key) => [key, built().classLevels[key]]));
const block = (name: string) => screen.getByRole("region", { name });
const levelField = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name: `${name} level` });
const status = () => document.querySelector("[data-toast-status]")?.textContent ?? "";

/** The rows of the open question: each place, and its lines. */
const questionRows = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll("dl > div")].map((group) => [
    group.querySelector("dt")?.textContent,
    ...[...group.querySelectorAll("dd")].map((line) => line.textContent),
  ]);

/** Types a level in the field of the class, and presses Enter. */
function typeLevel(name: string, level: string) {
  const field = levelField(name);
  field.focus();
  fireEvent.change(field, { target: { value: level } });
  fireEvent.keyDown(field, { key: "Enter" });
}

test("a new character picks its first class: a card opens the modal, and Choose picks the class", async () => {
  open(engine2014().emptyCharacter());
  const classes = section("Class");
  expect(within(classes).getAllByRole("heading")[0].textContent).toBe("Class,Choose 1");
  const cards = [...classes.querySelectorAll("[data-class-card]")];
  expect(cards.map((card) => card.textContent)).toEqual([
    "Barbarian",
    "Bard",
    "Cleric",
    "Druid",
    "Fighter",
    "Monk",
    "Paladin",
    "Ranger",
    "Rogue",
    "Sorcerer",
    "Warlock",
    "Wizard",
  ]);
  // Each SRD class has its icon (theme.md, "Class icons").
  expect(cards.map((card) => card.querySelector("svg")?.dataset.icon)).toEqual([
    "anger",
    "note",
    "sun",
    "leaf",
    "helmet",
    "figure",
    "shield",
    "arrow",
    "dagger",
    "spiral",
    "chain",
    "book",
  ]);

  // A click opens the modal and does not pick the class. The modal has the facts and the features table.
  const card = classCard(classes, "Fighter");
  card.focus();
  fireEvent.click(card);
  const modal = await screen.findByRole("dialog", { name: "Fighter" });
  expect(within(modal).getByText("A master of weapons and armor.")).toBeTruthy();
  const facts = [...modal.querySelectorAll("dt")].map((dt) => `${dt.textContent}: ${dt.nextElementSibling?.textContent}`);
  expect(facts).toEqual([
    "Hit die: d10",
    "Saving throws: Strength, Constitution",
    "Armor, weapons: All armor, shields; simple and martial weapons",
    "Skills: Two of Acrobatics, Animal Handling, Athletics, History, Insight, Intimidation, Perception, Survival",
    "Subclass: Martial Archetype, at level 3",
  ]);
  const features = within(modal).getByRole("table");
  expect(
    within(features)
      .getAllByRole("columnheader")
      .map((th) => th.textContent),
  ).toEqual(["Level", "Features"]);
  expect(within(features).getAllByRole("row")[1].textContent).toBe("1Fighting Style, Second Wind");
  expect(built().classes).toEqual([]);
  // The detail scrolls, and "Choose Fighter" is in the footer row below it, so it stays in view (ORC-367).
  const choose = within(modal).getByRole("button", { name: "Choose Fighter" });
  expect(modal.querySelector(".ui-modal-body")!.contains(choose)).toBe(false);
  expect(modal.querySelector(".ui-modal-foot")!.contains(choose)).toBe(true);

  // Escape closes the modal, and the focus goes back to its card.
  fireEvent.keyDown(modal, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(classCard(section("Class"), "Fighter")));

  // "Choose Fighter" picks the class: its block takes the place of the cards, and its Change button has the focus.
  await chooseFirstClass("Fighter");
  await waitFor(() => expect(levels()).toEqual({ fighter: 1 }));
  expect(within(block("Fighter")).getByRole("heading", { level: 3 }).textContent).toBe("Fighter");
  expect(section("Class").querySelector("[data-class-card]")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Change Fighter" })));
  // The class equipment comes with the first class, and the body has the choices of today.
  expect(within(block("Fighter")).getByRole("region", { name: /^Fighting Style/ })).toBeTruthy();
});

test("splitPack takes the pack off the end of a pack class name, and keeps any other name whole (ORC-429)", () => {
  expect(splitPack("Sorcerer (Divine Soul) (Xanathar's Guide)", "Xanathar's Guide")).toEqual({ name: "Sorcerer (Divine Soul)", pack: "Xanathar's Guide" });
  expect(splitPack("Artificer (Eberron)", "Other Pack")).toEqual({ name: "Artificer (Eberron)" });
  expect(splitPack("Fighter", undefined)).toEqual({ name: "Fighter" });
  expect(splitPack(" (Pack)", "Pack")).toEqual({ name: " (Pack)" });
});

test("About opens the modal of the class with no Choose button; a pack class card has no icon", async () => {
  await useHomebrew.getState().load(`${CLASS_PACK}.orcbrew`, runeKnightOrcbrew());
  open(newWith("fighter"));
  fireEvent.click(screen.getByRole("button", { name: "About Fighter" }));
  const modal = await screen.findByRole("dialog", { name: "Fighter" });
  expect(within(modal).queryByRole("button", { name: /^Choose/ })).toBeNull();
  fireEvent.keyDown(modal, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  fireEvent.click(screen.getByRole("button", { name: "Change Fighter" }));
  const dialog = await screen.findByRole("dialog", { name: "Change Fighter" });
  // The cards of Change do not show the class of the block.
  expect(within(dialog).queryAllByRole("button", { name: "Fighter" })).toEqual([]);
  const pack = classCard(dialog, "Rune Knight (Class Pack)");
  expect(pack.querySelector("svg")).toBeNull();
  // The card shows the name, and the pack small under it (ORC-429).
  expect([pack.querySelector("[data-class-name]")?.textContent, pack.querySelector("small")?.textContent]).toEqual(["Rune Knight", CLASS_PACK]);
  fireEvent.click(pack);
  // The title and the button name the class without its pack; the pack is once, under the title (ORC-488).
  const packModal = await screen.findByRole("dialog", { name: "Rune Knight" });
  expect(within(packModal).getByText("A warrior of runes.")).toBeTruthy();
  expect(within(packModal).getByText(`From ${CLASS_PACK}`)).toBeTruthy();
  expect(within(packModal).getByRole("button", { name: "Change to Rune Knight" })).toBeTruthy();
});

test("a pack class shows its pack once, small under its name in the block, and the summary card has no pack (ORC-488)", async () => {
  await useHomebrew.getState().load(`${CLASS_PACK}.orcbrew`, runeKnightOrcbrew());
  open(newWith("rune-knight"));
  const name = screen.getByRole("heading", { level: 3, name: /^Rune Knight/ });
  const pack = name.querySelector("small");
  expect([pack?.previousSibling?.textContent, pack?.textContent]).toEqual(["Rune Knight", CLASS_PACK]);
  const card = screen.getByRole("region", { name: "Summary" });
  const classLine = within(card).getByText("Class").nextElementSibling;
  expect(classLine?.textContent).toBe("Rune Knight 1");
});

test("a change of class with picks asks first: Cancel keeps the class, and Replace makes the change", async () => {
  open(fighter3());
  await changeClass("Fighter", "Wizard");
  const question = await screen.findByRole("alertdialog", { name: "Replace Fighter with Wizard?" });
  expect(questionRows(question)).toEqual([
    ["Class", "Fighting Style: Defense"],
    ["Level 3", "Martial Archetype: Champion"],
  ]);
  await answerConfirmDialog("Cancel");
  expect(levels()).toEqual({ fighter: 3 });
  // After Cancel, the focus goes to the Change button of the block.
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Change Fighter" })));

  await changeClass("Fighter", "Wizard");
  expect(await answerConfirmDialog("Replace")).toBe("Replace Fighter with Wizard?");
  await waitFor(() => expect(levels()).toEqual({ wizard: 1 }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Change Wizard" })));
});

test("a change of class with no pick asks nothing", async () => {
  open(newWith("fighter"));
  await changeClass("Fighter", "Rogue");
  await waitFor(() => expect(levels()).toEqual({ rogue: 1 }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("a lower level with picks asks first; the field and the buttons set the level", async () => {
  open(fighter3());
  expect(levelField("Fighter").value).toBe("3");
  // A lower level that removes the Champion asks: Cancel keeps the level and the field shows it again.
  typeLevel("Fighter", "2");
  const question = await screen.findByRole("alertdialog", { name: "Lower Fighter to level 2?" });
  expect(questionRows(question)).toEqual([["Level 3", "Martial Archetype: Champion"]]);
  await answerConfirmDialog("Cancel");
  expect(levels()).toEqual({ fighter: 3 });
  expect(levelField("Fighter").value).toBe("3");
  // The focus goes back to the field that asked.
  await waitFor(() => expect(document.activeElement).toBe(levelField("Fighter")));

  // The minus button asks the same question; Remove lowers the level.
  fireEvent.click(screen.getByRole("button", { name: "Remove a Fighter level" }));
  expect(await answerConfirmDialog("Remove")).toBe("Lower Fighter to level 2?");
  await waitFor(() => expect(levels()).toEqual({ fighter: 2 }));
  // A lower level with no pick to remove asks nothing.
  fireEvent.click(screen.getByRole("button", { name: "Remove a Fighter level" }));
  await waitFor(() => expect(levels()).toEqual({ fighter: 1 }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(screen.getByRole("button", { name: "Remove a Fighter level" }).hasAttribute("disabled")).toBe(true);

  // The plus button and a typed level raise it.
  fireEvent.click(screen.getByRole("button", { name: "Add a Fighter level" }));
  await waitFor(() => expect(levels()).toEqual({ fighter: 2 }));
  typeLevel("Fighter", "5");
  await waitFor(() => expect(levels()).toEqual({ fighter: 5 }));
});

test("the level field takes 1 to 20: another number shows in the status toast and changes nothing", async () => {
  open(newWith("fighter"));
  for (const typed of ["0", "21"]) {
    typeLevel("Fighter", typed);
    await waitFor(() => expect(status()).toBe("A class level is from 1 to 20."));
    // A refusal is an error: the toast shows it on a red note (ORC-372).
    expect(document.querySelector<HTMLElement>("[data-toast-status]")?.dataset.tone).toBe("error");
    expect(levels()).toEqual({ fighter: 1 });
    expect(levelField("Fighter").value).toBe("1");
  }
  typeLevel("Fighter", "20");
  await waitFor(() => expect(levels()).toEqual({ fighter: 20 }));
  expect(screen.getByRole("button", { name: "Add a Fighter level" }).hasAttribute("disabled")).toBe(true);
});

test("a character with two classes has a block for each, and Remove of the first class asks first", async () => {
  open(fixture("fighter-3-wizard-2"));
  for (const name of ["Fighter", "Wizard"]) {
    const each = within(block(name));
    expect(each.getByRole("textbox", { name: `${name} level` })).toBeTruthy();
    for (const button of [`Remove a ${name} level`, `Add a ${name} level`, `About ${name}`, `Change ${name}`])
      expect(each.getByRole("button", { name: button })).toBeTruthy();
  }
  expect(levelField("Fighter").value).toBe("3");
  expect(levelField("Wizard").value).toBe("2");
  // The body of each block has Choices, Hit points and the choices on other steps.
  for (const name of ["Choices", "Hit points", OTHER_STEPS_TITLE])
    expect(within(block("Wizard")).getByRole("region", { name: new RegExp(`^${name}`) })).toBeTruthy();

  // Removing the first class removes the picks of the fighter. The wizard keeps its level.
  removeClass("Fighter");
  expect(await answerConfirmDialog("Cancel")).toBe("Remove Fighter?");
  expect(levels()).toEqual({ fighter: 3, wizard: 2 });
  removeClass("Fighter");
  await answerConfirmDialog("Remove");
  await waitFor(() => expect(levels()).toEqual({ wizard: 2 }));
  // With one class, there is no Remove button.
  expect(screen.queryByRole("button", { name: "Remove Wizard" })).toBeNull();
});

test("Up and Down in the level field set the level from the level of the class, also after a typed level", async () => {
  open(newWith("fighter"));
  const field = levelField("Fighter");
  field.focus();
  fireEvent.keyDown(field, { key: "ArrowUp" });
  await waitFor(() => expect(levels()).toEqual({ fighter: 2 }));
  // A typed level that did not count yet does not count after an arrow: the level is 3, and the loss of the focus keeps it.
  fireEvent.change(levelField("Fighter"), { target: { value: "5" } });
  fireEvent.keyDown(levelField("Fighter"), { key: "ArrowUp" });
  await waitFor(() => expect(levels()).toEqual({ fighter: 3 }));
  await waitFor(() => expect(levelField("Fighter").value).toBe("3"));
  expect(document.activeElement).toBe(levelField("Fighter"));
  fireEvent.blur(levelField("Fighter"));
  await waitFor(() => expect(levelField("Fighter").value).toBe("3"));
  expect(levels()).toEqual({ fighter: 3 });
  fireEvent.keyDown(levelField("Fighter"), { key: "ArrowDown" });
  await waitFor(() => expect(levels()).toEqual({ fighter: 2 }));
});

test("after the minus button lowers a class to level 1, the focus goes to the level field", async () => {
  open(fighterAt(2));
  const minus = screen.getByRole("button", { name: "Remove a Fighter level" });
  minus.focus();
  fireEvent.click(minus);
  await waitFor(() => expect(levels()).toEqual({ fighter: 1 }));
  await waitFor(() => expect(document.activeElement).toBe(levelField("Fighter")));
});

test("after Remove of a class, the focus goes to the Change button of the block that stays; after Cancel, back to Remove", async () => {
  open(fixture("fighter-3-wizard-2"));
  const remove = screen.getByRole("button", { name: "Remove Fighter" });
  remove.focus();
  fireEvent.click(remove);
  await answerConfirmDialog("Cancel");
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove Fighter" })));
  removeClass("Fighter");
  await answerConfirmDialog("Remove");
  await waitFor(() => expect(levels()).toEqual({ wizard: 2 }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Change Wizard" })));
  // The wizard is now the first class: its level 1 has the maximum of the die, as on the sheet.
  await waitFor(() => expect(hitPointsTotal("Wizard")).toBe(built().maxHitPoints));
});

/** The entity with the key of its fighter renamed: a class of a pack that is not loaded (ORC-613). */
const withMissingFighter = (entity: Entity2014): Entity2014 => JSON.parse(JSON.stringify(entity).replaceAll('"fighter"', '"rune-knight"'));
const classBlocks = () => [...document.querySelectorAll<HTMLElement>("[data-class-block]")].map((each) => each.dataset.classBlock);
/** The stored classes of the character, each with its choices. */
const storedClasses = () => [useCharacter.getState().entity!.selections!.find(({ key }) => key === "class")!.options ?? []].flat();

test("given a class of a pack that is not loaded, the step shows the other class, its changes keep the class that is missing, and the pack brings the block back", async () => {
  open(withMissingFighter(fixture("fighter-3-wizard-2")));
  const [missing] = storedClasses();
  expect(missing.key).toBe("rune-knight");
  expect(classBlocks()).toEqual(["wizard"]);
  expect(hitPointsTotal("Wizard")).toBe(built().maxHitPoints);
  // The step has one class block, so the block has no Remove.
  expect(screen.queryByRole("button", { name: "Remove Wizard" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Add a Wizard level" }));
  await waitFor(() => expect(levels()).toEqual({ wizard: 3 }));
  await changeClass("Wizard", "Cleric");
  await answerConfirmDialog("Replace");
  await waitFor(() => expect(classBlocks()).toEqual(["cleric"]));
  expect(storedClasses().map(({ key }) => key)).toEqual(["rune-knight", "cleric"]);
  expect(storedClasses()[0]).toEqual(missing);

  await act(async () => {
    await useHomebrew.getState().load(`${CLASS_PACK}.orcbrew`, runeKnightOrcbrew());
  });
  await waitFor(() => expect(classBlocks()).toEqual(["rune-knight", "cleric"]));
});

test("given only a class of a pack that is not loaded, the step shows no class block, and Add a class adds one", async () => {
  open(withMissingFighter(fighter3()));
  const [missing] = storedClasses();
  expect(classBlocks()).toEqual([]);
  await addClass("Wizard");
  await waitFor(() => expect(classBlocks()).toEqual(["wizard"]));
  expect(storedClasses().map(({ key }) => key)).toEqual(["rune-knight", "wizard"]);
  expect(storedClasses()[0]).toEqual(missing);
});

test("given a class of a pack that is not loaded between two classes, after Remove of the first class the focus goes to the block of the last", async () => {
  open(
    withMissingFighter(
      buildCharacter([
        ["cleric", 1],
        ["fighter", 1],
        ["wizard", 1],
      ]).entity,
    ),
  );
  expect(classBlocks()).toEqual(["cleric", "wizard"]);
  removeClass("Cleric");
  await waitFor(() => expect(classBlocks()).toEqual(["wizard"]));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Change Wizard" })));
  expect(storedClasses().map(({ key }) => key)).toEqual(["rune-knight", "wizard"]);
});

// ORC-351: the section Hit points, the other-steps list, "Add a class", Remove and the button that closes a block.

const WIZARD_2 = ["class", "wizard", "levels", "level-2", "hit-points"];
const stored = (path: string[]) => storedHitPoints(useCharacter.getState().entity!, path);

test("Hit points, Average: the toggle, the hit die and the total of each class, which add up to the sheet", () => {
  open(fixture("fighter-3-wizard-2"));
  const wizard = within(hitPointsOf("Wizard"));
  expect(wizard.getByRole("button", { name: "Average" }).getAttribute("aria-pressed")).toBe("true");
  expect(wizard.getByText("Hit die d6, and +2 from Constitution at each level")).toBeTruthy();
  expect([hitPointsTotal("Fighter"), hitPointsTotal("Wizard")]).toEqual([28, 12]);
  expect(hitPointsTotal("Fighter") + hitPointsTotal("Wizard")).toBe(built().maxHitPoints);
  // Average has no number fields.
  expect(screen.queryByRole("textbox", { name: /hit points$/ })).toBeNull();
});

test("Hit points, By level: a field for each level, a roll, Roll all and a typed number; level 1 of the first class is fixed", async () => {
  open(fixture("fighter-3-wizard-2"));
  setHitPointsMethod("Fighter", "By level");
  await waitFor(() => expect(levelHitPoints("Fighter", 1).value).toBe("10"));
  // Level 1 of the first class is the maximum of the die, and it cannot change. It has no roll button.
  expect(levelHitPoints("Fighter", 1).disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "Roll Fighter level 1" })).toBeNull();
  expect(levelHitPoints("Fighter", 2).value).toBe("6");

  setHitPointsMethod("Wizard", "By level");
  await waitFor(() => expect(stored(WIZARD_2)).toEqual({ method: "manual-entry", value: 4 }));
  expect(levelHitPoints("Wizard", 1).disabled).toBe(false);
  // A roll of a d6 with 0.5 is 4, and with 0.99 it is 6.
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  fireEvent.click(screen.getByRole("button", { name: "Roll Wizard level 2" }));
  await waitFor(() => expect(stored(WIZARD_2)).toEqual({ method: "roll", value: 6 }));
  expect(levelHitPoints("Wizard", 2).value).toBe("6");
  // A typed number from 1 to the die counts; another number does not.
  fireEvent.change(levelHitPoints("Wizard", 2), { target: { value: "9" } });
  expect(stored(WIZARD_2)).toEqual({ method: "roll", value: 6 });
  fireEvent.change(levelHitPoints("Wizard", 2), { target: { value: "3" } });
  await waitFor(() => expect(stored(WIZARD_2)).toEqual({ method: "manual-entry", value: 3 }));
  fireEvent.blur(levelHitPoints("Wizard", 2));
  vi.spyOn(Math, "random").mockReturnValue(0);
  fireEvent.click(within(hitPointsOf("Wizard")).getByRole("button", { name: "Roll all" }));
  await waitFor(() => expect([levelHitPoints("Wizard", 1).value, levelHitPoints("Wizard", 2).value]).toEqual(["1", "1"]));
  // 1 + 1 + 2 × 2 from Constitution; the totals still add up to the sheet.
  expect(hitPointsTotal("Wizard")).toBe(6);
  expect(hitPointsTotal("Fighter") + hitPointsTotal("Wizard")).toBe(built().maxHitPoints);

  // Average writes the averages again, and the fields go.
  setHitPointsMethod("Wizard", "Average");
  await waitFor(() => expect(stored(WIZARD_2)).toEqual({ method: "average", value: 4 }));
  expect(screen.queryByRole("textbox", { name: "Wizard level 2 hit points" })).toBeNull();
});

test("a change to Average and back to By level puts back the rolled and typed numbers; a new level since then has the average", async () => {
  open(fighterAt(3));
  const level = (n: number) => ["class", "fighter", "levels", `level-${n}`, "hit-points"];
  // A roll at level 2 and a typed number at level 3.
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  fireEvent.click(screen.getByRole("button", { name: "Roll Fighter level 2" }));
  await waitFor(() => expect(stored(level(2))).toEqual({ method: "roll", value: 10 }));
  fireEvent.change(levelHitPoints("Fighter", 3), { target: { value: "3" } });
  await waitFor(() => expect(stored(level(3))).toEqual({ method: "manual-entry", value: 3 }));
  fireEvent.blur(levelHitPoints("Fighter", 3));

  setHitPointsMethod("Fighter", "Average");
  await waitFor(() => expect(stored(level(2))).toEqual({ method: "average", value: 6 }));
  // A new level with the method Average gets the average.
  fireEvent.click(screen.getByRole("button", { name: "Add a Fighter level" }));
  await waitFor(() => expect(stored(level(4))).toEqual({ method: "average", value: 6 }));

  setHitPointsMethod("Fighter", "By level");
  await waitFor(() => expect([2, 3, 4].map((n) => levelHitPoints("Fighter", n).value)).toEqual(["10", "3", "6"]));
  expect([2, 3, 4].map((n) => stored(level(n)))).toEqual([
    { method: "roll", value: 10 },
    { method: "manual-entry", value: 3 },
    { method: "manual-entry", value: 6 },
  ]);
});

test("a level change that makes the character level more than 20 is refused; the plus button is disabled at character level 20", async () => {
  open(engine2014().setClassLevel(fixture("fighter-3-wizard-2"), "fighter", 18, optionsOf()));
  expect(levels()).toEqual({ fighter: 18, wizard: 2 });
  // Fighter 18 and Wizard 2 are character level 20: no plus button adds a level.
  for (const name of ["Fighter", "Wizard"]) expect(screen.getByRole("button", { name: `Add a ${name} level` }).hasAttribute("disabled")).toBe(true);
  // The Up key and a typed level show the reason in the status toast and change nothing.
  expect(status()).toBe("");
  levelField("Fighter").focus();
  fireEvent.keyDown(levelField("Fighter"), { key: "ArrowUp" });
  await waitFor(() => expect(status()).toBe("A character has 20 levels at most."));
  expect(levels()).toEqual({ fighter: 18, wizard: 2 });
  typeLevel("Wizard", "3");
  expect(levels()).toEqual({ fighter: 18, wizard: 2 });
  await waitFor(() => expect(levelField("Wizard").value).toBe("2"));
  // A lower level gives the plus buttons back.
  fireEvent.click(screen.getByRole("button", { name: "Remove a Wizard level" }));
  await answerConfirmDialog("Remove");
  await waitFor(() => expect(levels()).toEqual({ fighter: 18, wizard: 1 }));
  for (const name of ["Fighter", "Wizard"]) expect(screen.getByRole("button", { name: `Add a ${name} level` }).hasAttribute("disabled")).toBe(false);
});

test("a new level gets the average with the method Average, and an empty field, left, with By level", async () => {
  open(fighterAt(2));
  const FIGHTER_2 = ["class", "fighter", "levels", "level-2", "hit-points"];
  // A level that the engine gave no hit points: the class is By level, and its field is empty, with the mark.
  expect(levelHitPoints("Fighter", 2).value).toBe("");
  expect(within(hitPointsOf("Fighter")).getByText("Choose 1")).toBeTruthy();
  setHitPointsMethod("Fighter", "Average");
  await waitFor(() => expect(stored(FIGHTER_2)).toEqual({ method: "average", value: 6 }));
  fireEvent.click(screen.getByRole("button", { name: "Add a Fighter level" }));
  await waitFor(() => expect(stored(["class", "fighter", "levels", "level-3", "hit-points"])).toEqual({ method: "average", value: 6 }));
  setHitPointsMethod("Fighter", "By level");
  await waitFor(() => expect(levelHitPoints("Fighter", 3).value).toBe("6"));
  fireEvent.click(screen.getByRole("button", { name: "Add a Fighter level" }));
  await waitFor(() => expect(levelHitPoints("Fighter", 4).value).toBe(""));
  expect(stored(["class", "fighter", "levels", "level-4", "hit-points"])).toBeNull();
});

test("the choices on other steps (ORC-433): a line for each kind that the class gives, with the picks and the step, as text", () => {
  open(fixture("fighter-3-wizard-2"));
  const list = (name: string) => within(block(name)).getByRole("list", { name: OTHER_STEPS_TITLE });
  const lines = (name: string) =>
    within(list(name))
      .getAllByRole("listitem")
      .map((line) => line.textContent);
  expect(lines("Fighter")).toEqual([
    "Skills,Athletics, Perception,Proficiencies",
    "Starting equipment,Chain Mail, Martial Weapon and Shield, Longsword, Two Handaxes, Dungeoneer's Pack,Equipment",
  ]);
  expect(lines("Wizard")[0]).toBe("Cantrip,Acid Splash, Chill Touch, Dancing Lights,Spells");
  // A line does not open its step.
  expect(within(list("Wizard")).queryAllByRole("button")).toEqual([]);
});

test("Add a class: the cards of the other classes, a class that the character cannot take dimmed with its need, and Add", async () => {
  open(fixture("fighter-3-wizard-2"));
  fireEvent.click(screen.getByRole("button", { name: "Add a class" }));
  const dialog = await screen.findByRole("dialog", { name: "Add a class" });
  // The cards do not show a class of the character.
  expect(within(dialog).queryAllByRole("button", { name: "Fighter" })).toEqual([]);
  const monk = classCard(dialog, "Monk");
  expect(monk.hasAttribute("data-unavailable")).toBe(true);
  expect(monk.textContent).toContain("Needs Dex 13 and Wis 13");
  expect(classCard(dialog, "Rogue").hasAttribute("data-unavailable")).toBe(false);
  // The modal of a class that the character cannot take has the reason beside a disabled Add.
  fireEvent.click(monk);
  const modal = await screen.findByRole("dialog", { name: "Monk" });
  expect(within(modal).getByText("Not available. It needs Dex 13 and Wis 13.")).toBeTruthy();
  expect(within(modal).getByRole("button", { name: "Add Monk" }).hasAttribute("disabled")).toBe(true);
  fireEvent.keyDown(modal, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Monk" })).toBeNull());
  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  // Add Rogue adds the class at level 1 with the average hit points, and the focus goes to its Change button.
  await addClass("Rogue");
  await waitFor(() => expect(levels()).toEqual({ fighter: 3, wizard: 2, rogue: 1 }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Change Rogue" })));
  expect(stored(["class", "rogue", "levels", "level-1", "hit-points"])).toEqual({ method: "average", value: 5 });
});

test("Add a class is disabled at character level 20", async () => {
  open(fighterAt(20));
  expect(screen.getByRole("button", { name: "Add a class" }).hasAttribute("disabled")).toBe(true);
});

test("with two classes, a block closes and opens; a closed block shows its left mark", async () => {
  open(
    buildCharacter([
      ["fighter", 1],
      ["rogue", 1],
    ]).entity,
  );
  const close = screen.getByRole("button", { name: "Close Rogue" });
  expect(close.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(close);
  const open_ = screen.getByRole("button", { name: "Open Rogue" });
  expect(open_.getAttribute("aria-expanded")).toBe("false");
  expect(document.getElementById(open_.getAttribute("aria-controls")!)?.hidden).toBe(true);
  // The rogue has its hit points of level 1, its Expertise rows... left: the header shows the sum of its marks.
  const header = block("Rogue").querySelector("h3")!.parentElement!;
  expect(within(header).getByText(/^Choose \d+$/)).toBeTruthy();
  fireEvent.click(open_);
  expect(screen.getByRole("button", { name: "Close Rogue" }).getAttribute("aria-expanded")).toBe("true");
  expect(within(block("Rogue").querySelector("h3")!.parentElement!).queryByText(/left$/)).toBeNull();
});
