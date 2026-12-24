// The page Class of the Level up popup and the Level up button of a class block (ORC-601, docs/design/level-up.md
// "Class" and "In the builder"). No page of the popup makes a pick yet, so a test puts its pick in the draft of the popup.
import "fake-indexeddb/auto";
import { answerConfirmDialog, confirmDialogOpen } from "@orc-alchemy/ui/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import type { StoreApi } from "zustand";
import { STANDARD_SCORES, setBaseScores } from "../engine/abilities.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addAClass } from "../engine/new-character.ts";
import { character, type Picks, pick, stateOf } from "../engine/test-level-up.ts";
import type { BuilderCharacter } from "../state/builder-character.tsx";
import { useCharacter } from "../state/character.ts";
import {
  bard2,
  closeApp,
  expectNoLevelUp,
  HIGHEST_LEVEL,
  heading,
  hitPointMaximum,
  method,
  openHitPoints,
  openPage,
  openPopup,
  popup,
  popupClosed,
  press,
  railNames,
  tooltip,
} from "./test-level-up-popup.tsx";

const made = vi.hoisted(() => ({ drafts: [] as StoreApi<BuilderCharacter>[] }));
vi.mock("../state/builder-character.tsx", async (original) => {
  const module = await original<typeof import("../state/builder-character.tsx")>();
  return {
    ...module,
    createDraft: (...args: Parameters<typeof module.createDraft>) => {
      const draft = module.createDraft(...args);
      made.drafts.push(draft);
      return draft;
    },
  };
});

beforeAll(() => loadEngine());
afterEach(closeApp);

/** Makes the picks in the draft of the open popup. */
const pickInDraft = (picks: Picks) =>
  act(() =>
    made.drafts
      .at(-1)!
      .getState()
      .update((entity) => pick(entity, picks)),
  );
const LORE: Picks = { "class/bard/levels/level-3/bard-college": ["college-of-lore"] };

/** The character with these ability scores, for the prerequisites of a second class. */
const able = (entity: StrictEntity, scores: Partial<typeof STANDARD_SCORES>) => setBaseScores(entity, "standard-scores", { ...STANDARD_SCORES, ...scores });

/** The character with the class added, at the level. */
function withClass(entity: StrictEntity, classKey: string, level: number): StrictEntity {
  let next = addAClass(engine(), entity, classKey);
  for (let n = 1; n < level; n++) next = engine().addLevel(next, classKey) as StrictEntity;
  return next;
}

const fighterRogue = (fighter: number, rogue: number) => withClass(able(character("fighter", fighter), { str: 14, dex: 15 }), "rogue", rogue);
/** A Bard 2 that can take a level of Rogue, but not of Wizard: its Intelligence is 10. */
const nimbleBard2 = () => able(bard2(), { cha: 14, dex: 15, int: 10 });

const title = () => within(popup()).getAllByRole("heading", { level: 2 })[0].textContent;
const cards = () => within(within(popup()).getByRole("group", { name: "Class for this level" })).getAllByRole("button");
/** The cards, with a star at the picked one. */
const cardTexts = () => cards().map((card) => `${card.getAttribute("aria-pressed") === "true" ? "*" : ""}${card.textContent}`);
const pressCard = (name: string) => fireEvent.click(cards().find((card) => card.textContent!.startsWith(name))!);
const multiclass = () => within(popup()).queryByRole("button", { name: "Multiclass" });
const newClass = (name: string) =>
  within(within(popup()).getByRole("region", { name: "Or start a new class" })).getByRole("button", { name, description: /.*/ });
/** Opens the modal of a new class, and picks the class with its button. */
async function chooseNew(name: string) {
  const card = within(within(popup()).getByRole("region", { name: "Or start a new class" })).getByRole("button", { name });
  act(() => card.focus());
  fireEvent.click(card);
  fireEvent.click(await screen.findByRole("button", { name: `Choose ${name}` }));
}

// The page Class.

test("given a Fighter 3 / Rogue 5, when the popup opens from the sheet, then the Rogue is picked and its card says Level 5 to 6", async () => {
  await openPage(fighterRogue(3, 5));
  await openPopup();
  expect(title()).toBe("Level up: Rogue 6");
  expect(cardTexts()).toEqual(["FighterLevel 3 to 4", "*RogueLevel 5 to 6"]);
});

test("given a Bard with Intelligence 10, when the user clicks Multiclass, then the Wizard is dimmed with Needs Int 13, and the focus is on the heading of the classes", async () => {
  await openPage(nimbleBard2());
  await openPopup();
  fireEvent.click(multiclass()!);
  expect(multiclass()).toBeNull();
  expect(document.activeElement?.textContent).toBe("Or start a new class");
  const wizard = newClass("Wizard");
  expect(wizard.hasAttribute("data-unavailable")).toBe(true);
  expect(wizard.textContent).toBe("WizardNeeds Int 13");
  expect(within(popup()).queryByRole("button", { name: "Bard" })).toBeNull();
  fireEvent.click(wizard);
  const choose = await screen.findByRole<HTMLButtonElement>("button", { name: "Choose Wizard" });
  expect(choose.disabled).toBe(true);
  expect(screen.getByText("Not available. It needs Int 13.")).toBeTruthy();
});

test("given a Bard 2, when the user chooses the new class Rogue, then the title is Level up: Rogue 1, a new class, and the focus is on its card", async () => {
  await openPage(nimbleBard2());
  await openPopup();
  fireEvent.click(multiclass()!);
  await chooseNew("Rogue");
  expect(title()).toBe("Level up: Rogue 1, a new class");
  expect(heading().textContent).toBe("Class");
  expect(cardTexts()).toEqual(["BardLevel 2 to 3", "*RogueNew class, level 1"]);
  await waitFor(() => expect(document.activeElement).toBe(cards()[1]));
  // Nothing is added before the end, and the new class shows again on the page.
  expect(useCharacter.getState().dirty).toBe(false);
  press("Next: Hit points");
  press("Back");
  expect(cardTexts()).toEqual(["BardLevel 2 to 3", "*RogueNew class, level 1"]);
  expect(newClass("Rogue")).toBeTruthy();
});

test("given a new class that is picked, when the user ends the popup, then the character has the class at level 1", async () => {
  const { built } = await openPage(nimbleBard2());
  await openPopup();
  fireEvent.click(multiclass()!);
  await chooseNew("Rogue");
  press("Next: Hit points");
  press("Next: Summary");
  press("Level up");
  await popupClosed();
  expect(built().levels).toMatchObject({ bard: { "class-level": 2 }, rogue: { "class-level": 1 } });
});

test("given a College of Lore pick, when the user clicks the card of the Rogue, then the question shows with a solid Cancel; Cancel keeps the pick, and Change the class starts the level again", async () => {
  await openPage(withClass(nimbleBard2(), "rogue", 1));
  await openPopup();
  pickInDraft(LORE);
  act(() => cards()[1].focus());
  pressCard("Rogue");
  const asked = await screen.findByRole("alertdialog");
  expect(asked.textContent).toContain("Change the class? This removes the choices you made for this level.");
  expect(within(asked).getAllByRole("listitem")).toHaveLength(1);
  expect(within(asked).getByRole("listitem").textContent).toBe("Bard College: College of Lore");
  expect(asked.textContent).not.toContain("will not be saved");
  expect(within(asked).getByRole("button", { name: "Cancel" }).dataset.variant).toBe("solid");
  expect(within(asked).getByRole("button", { name: "Change the class" }).dataset.variant).toBe("ghost");
  await answerConfirmDialog("Cancel");
  expect(title()).toBe("Level up: Bard 3");
  pressCard("Rogue");
  expect(within(await screen.findByRole("alertdialog")).getByRole("listitem").textContent).toBe("Bard College: College of Lore");
  await answerConfirmDialog("Change the class");
  await waitFor(() => expect(title()).toBe("Level up: Rogue 2"));
  await waitFor(() => expect(document.activeElement).toBe(cards()[1]));
  // Back to the Bard: its pick is gone, so there is no question.
  pressCard("Bard");
  expect(title()).toBe("Level up: Bard 3");
  expect(railNames()).toEqual(["Class", "Hit points", "Summary"]);
  press("Close");
  await popupClosed();
});

test("given a College of Lore pick, when the user chooses the new class Rogue, then the question shows after the modal, and then the focus is on the picked card", async () => {
  await openPage(nimbleBard2());
  await openPopup();
  pickInDraft(LORE);
  fireEvent.click(multiclass()!);
  await chooseNew("Rogue");
  await answerConfirmDialog("Cancel");
  await waitFor(() => expect(document.activeElement).toBe(cards()[0]));
  expect(cardTexts()).toEqual(["*BardLevel 2 to 3"]);
  await chooseNew("Rogue");
  await answerConfirmDialog("Change the class");
  await waitFor(() => expect(document.activeElement?.textContent).toBe("RogueNew class, level 1"));
});

test("given no pick, when the user clicks the card of the Rogue, then the class changes with no question, and the hit points go too", async () => {
  await openPage(withClass(nimbleBard2(), "rogue", 1));
  await openHitPoints();
  press("Roll or type");
  fireEvent.change(within(popup()).getByRole("textbox", { name: "Hit points from the d8" }), { target: { value: "8" } });
  const typed = hitPointMaximum();
  press("Back");
  pressCard("Rogue");
  expect(await confirmDialogOpen()).toBe(false);
  expect(title()).toBe("Level up: Rogue 2");
  pressCard("Bard");
  press("Next: Hit points");
  expect(method()).toBe("Average");
  expect(hitPointMaximum()).not.toBe(typed);
});

test("given a character with each class, when the page opens, then it has no button Multiclass", async () => {
  const scores = { str: 13, dex: 13, con: 13, int: 13, wis: 13, cha: 13 };
  let entity = able(character("barbarian", 1), scores);
  const classes = stateOf(entity)
    .steps.find(({ name }) => name === "Class")!
    .selections.find(({ key }) => key === "class")!;
  for (const { key } of classes.options) if (key !== "barbarian") entity = withClass(entity, key, 1);
  await openPage(entity);
  await openPopup();
  expect(cards()).toHaveLength(classes.options.length);
  expect(multiclass()).toBeNull();
});

test("a class of a pack that is not loaded has no card", async () => {
  const entity = withClass(able(character("fighter", 1), { str: 14, dex: 15 }), "rogue", 1);
  await openPage(JSON.parse(JSON.stringify(entity).replaceAll("fighter", "rune-knight")));
  await openPopup();
  expect(cardTexts()).toEqual(["*RogueLevel 1 to 2"]);
});

// The class block of the builder.

const block = (name: string) => within(screen.getByRole("region", { name, hidden: true }));
const blockButton = (name: string) => block(name).getByRole<HTMLButtonElement>("button", { name: `Level up ${name}`, hidden: true });
const levelOf = (name: string) => block(name).getByRole<HTMLInputElement>("textbox", { name: `${name} level`, hidden: true }).value;

/** Opens the character on the step Class of the builder. */
async function openBuilder(entity: StrictEntity) {
  const page = await openPage(entity, "build");
  await act(() => page.router.navigate(`/build/${page.id}#class`));
  return page;
}

async function openFromBlock(name: string) {
  act(() => blockButton(name).focus());
  fireEvent.click(blockButton(name));
  await screen.findByRole("dialog", { name: /^Level up: / });
}

test("given a Fighter 3 / Rogue 2, when the user clicks Level up in the block of the Rogue, then the popup opens with the title Level up: Rogue 3 on the page Hit points", async () => {
  await openBuilder(fighterRogue(3, 2));
  expect(blockButton("Rogue").textContent).toBe("Level up");
  await openFromBlock("Rogue");
  expect(title()).toBe("Level up: Rogue 3");
  expect(heading().textContent).toBe("Hit points");
});

test("given the popup from a class block, when the user clicks Back on Hit points, then the page Class opens and stays in the rail", async () => {
  await openBuilder(fighterRogue(3, 2));
  await openFromBlock("Rogue");
  expect(railNames()[0]).toMatch(/^Hit points/);
  press("Back");
  expect(heading().textContent).toBe("Class");
  expect(document.activeElement).toBe(heading());
  expect(within(popup()).getByRole<HTMLButtonElement>("button", { name: "Back" }).disabled).toBe(true);
  expect(cardTexts()).toEqual(["FighterLevel 3 to 4", "*RogueLevel 2 to 3"]);
  press("Next: Hit points");
  expect(railNames()[0]).toBe("Class");
});

test("given a closed class block, when the level is done, then it is one builder change, the block is closed in its place, and the focus is on its button", async () => {
  await openBuilder(fighterRogue(3, 2));
  fireEvent.click(block("Rogue").getByRole("button", { name: "Close Rogue" }));
  await openFromBlock("Rogue");
  press("Next: Summary");
  const entities: unknown[] = [];
  const stop = useCharacter.subscribe((now, last) => now.entity !== last.entity && entities.push(now.entity));
  press("Level up");
  stop();
  await popupClosed();
  expect(entities).toHaveLength(1);
  expect(levelOf("Rogue")).toBe("3");
  expect(block("Rogue").getByRole("button", { name: "Open Rogue" }).getAttribute("aria-expanded")).toBe("false");
  expect([...document.querySelectorAll("[data-class-block]")].map((part) => part.getAttribute("data-class-block"))).toEqual(["fighter", "rogue"]);
  await waitFor(() => expect(document.activeElement).toBe(blockButton("Rogue")));
});

test("given a new level with one skill left to pick, when the popup closes in the builder, then the step Class is still open and the step Proficiencies has the mark 1", async () => {
  // A new Ranger picks one skill. The Fighter picked its two.
  const fighter = pick(character("fighter", 1), { "class/fighter/skill-proficiency": ["athletics", "history"] });
  const { router } = await openBuilder(able(fighter, { str: 15, dex: 14, wis: 13 }));
  const step = (name: RegExp) => screen.getByRole("button", { name });
  expect(step(/^Proficiencies/).getAttribute("aria-label")).toBe("Proficiencies");
  await openFromBlock("Fighter");
  press("Back");
  fireEvent.click(multiclass()!);
  await chooseNew("Ranger");
  press("Next: Hit points");
  press("Next: Summary");
  press("Level up");
  await popupClosed();
  expect(router.state.location.hash).toBe("#class");
  expect(step(/^Class/).getAttribute("aria-current")).toBe("step");
  expect(step(/^Proficiencies/).getAttribute("aria-label")).toBe("Proficiencies, choose 1");
  expect(levelOf("Ranger")).toBe("1");
});

test("given the popup in the builder, when the user clicks Open the character builder, then the popup closes and the step with the open choice shows", async () => {
  // The Bard 2 has each choice of the step Class made, so the first open one is on the step Background.
  const { router, id, built } = await openBuilder(bard2());
  await openFromBlock("Bard");
  press("Next: Summary");
  fireEvent.click(within(popup()).getByRole("link", { name: "Open the character builder" }));
  await popupClosed();
  expect(router.state.location).toMatchObject({ pathname: `/build/${id}`, hash: "#background" });
  await waitFor(() => expect(document.activeElement?.textContent).toBe("Background"));
  expect(built().levels.bard["class-level"]).toBe(2);
});

test("given a character at level 20, when the pointer is on Level up of a class block, then the tooltip gives the reason, and a click opens nothing", async () => {
  await openBuilder(fighterRogue(18, 2));
  for (const name of ["Fighter", "Rogue"]) expectNoLevelUp(blockButton(name), HIGHEST_LEVEL);
  fireEvent.pointerEnter(blockButton("Rogue"), { pointerType: "mouse" });
  expect(tooltip()).toBe(HIGHEST_LEVEL);
  fireEvent.click(blockButton("Rogue"));
  expect(screen.queryByRole("dialog")).toBeNull();
});
