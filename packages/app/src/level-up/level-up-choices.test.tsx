// The page Class choices of the Level up popup (ORC-604, docs/design/level-up.md "Class choices" and "The text of an
// option").
import "fake-indexeddb/auto";
import { answerConfirmDialog } from "@orc-alchemy/ui/testing";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { loadClassText } from "../compendium/option-text.ts";
import { type Content, loadEngine } from "../engine/engine.ts";
import { character } from "../engine/test-level-up.ts";
import { RUNE_PACK, runeOrcbrew } from "../engine/test-subclasses.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { bard2, closeApp, heading, openHitPoints, openPage, openSummary, popup, popupClosed, press, railNames } from "./test-level-up-popup.tsx";

// One test makes the load of the text file fail.
vi.mock("../compendium/option-text.ts", { spy: true });

beforeAll(() => loadEngine());
beforeEach(() => {
  vi.mocked(loadClassText).mockReset();
  useHomebrew.setState(useHomebrew.getInitialState());
});
afterEach(closeApp);

/** Opens the page Class choices of the character. */
async function openChoices(entity: ReturnType<typeof character>) {
  const page = await openPage(entity);
  await openHitPoints();
  press("Next: Class choices");
  return page;
}

const choice = (name: string) => within(popup()).findByRole("region", { name: new RegExp(`^${name},`) });
const rows = (region: HTMLElement) =>
  within(region)
    .getAllByRole("listitem")
    .flatMap((item) => item.querySelector(".ui-list-panel-row")?.getAttribute("aria-label") ?? []);
/** The panel beside the list, with the text of the option. */
const panel = (region: HTMLElement, name: string) => within(region).findByRole("region", { name });
/** Clicks a row of the list, or a button of its panel. */
const clickIn = (region: HTMLElement, name: string) => fireEvent.click(within(region).getByRole("button", { name }));

test("a Sorcerer 3 has Metamagic with Choose 2 and the text of Careful Spell; a picked option has Remove, and a full choice locks the others", async () => {
  await openChoices(character("sorcerer", 2));
  const metamagic = await choice("Metamagic");
  expect(within(metamagic).getByRole("heading", { level: 3 }).textContent).toBe("Metamagic,Choose 2");
  expect(rows(metamagic)).toHaveLength(8);
  expect((await panel(metamagic, "Careful Spell")).textContent).toContain("you spend 1 sorcery point");
  // The heading of the page has the focus, and not the list.
  expect(document.activeElement).toBe(heading());

  clickIn(metamagic, "Choose Careful Spell");
  const remove = await within(metamagic).findByRole("button", { name: "Remove Careful Spell" });
  expect(document.activeElement).toBe(remove);
  clickIn(metamagic, "Quickened Spell");
  clickIn(metamagic, "Choose Quickened Spell");
  await within(metamagic).findByRole("button", { name: "Remove Quickened Spell" });
  clickIn(metamagic, "Subtle Spell");
  const locked = within(metamagic).getByRole<HTMLButtonElement>("button", { name: "Choose Subtle Spell" });
  expect(locked.disabled).toBe(true);
  expect((await panel(metamagic, "Subtle Spell")).textContent).toContain("Remove a choice first.");

  clickIn(metamagic, "Careful Spell");
  clickIn(metamagic, "Remove Careful Spell");
  await waitFor(() => expect(document.activeElement?.textContent).toBe("Choose Careful Spell"));
  expect(within(metamagic).getByRole("heading", { level: 3 }).textContent).toBe("Metamagic,Choose 1");
});

test("a Ranger 2 has Fighting Style as a list with the text of each style; Choose on another style changes the pick", async () => {
  await openChoices(character("ranger", 1));
  const style = await choice("Fighting Style");
  for (const name of rows(style)) {
    clickIn(style, name);
    expect((await panel(style, name)).querySelector("p")?.textContent).toMatch(/^(You|When|While)/);
  }
  clickIn(style, "Archery");
  clickIn(style, "Choose Archery");
  await waitFor(() => expect(document.activeElement?.textContent).toBe("Chosen"));
  expect(railNames()).toContain("Class choices");
  clickIn(style, "Two Weapon Fighting");
  clickIn(style, "Choose Two Weapon Fighting");
  await within(style).findByText("Chosen");
  clickIn(style, "Archery");
  expect(within(style).getByRole("button", { name: "Choose Archery" })).toBeTruthy();
});

test("College of Lore shows its sentence, its table and the full text of its features, and the pick stays when the page opens again", async () => {
  await openChoices(bard2());
  const college = await choice("Bard College");
  clickIn(college, "College of Lore");
  const text = await panel(college, "College of Lore");
  expect(within(text).getByText("A bard who collects knowledge and secrets from all sources.")).toBeTruthy();
  const cells = within(text).getAllByRole("row").slice(1);
  expect(cells.map((row) => row.querySelector("td")?.textContent)).toEqual(["3", "6", "14"]);
  const feature = within(text).getByRole("heading", { name: /^Bonus Proficiencies/ });
  expect(feature.textContent).toBe("Bonus ProficienciesLevel 3");
  expect(feature.parentElement?.textContent).toContain("you gain proficiency with three skills of your choice");
  clickIn(college, "Choose College of Lore");
  await within(college).findByText("Chosen");
  press("Back");
  press("Next: Class choices");
  expect(within(await panel(await choice("Bard College"), "College of Lore")).getByText("Chosen")).toBeTruthy();
  expect(document.activeElement).toBe(heading());
});

test("the Circle of the Land opens its land below it, with the circle spells of each, and adds the cantrip of the page Spells", async () => {
  await openChoices(character("druid", 1));
  const circle = await choice("Druid Circle");
  clickIn(circle, "Choose Circle of the Land");
  const land = await choice("Land Type");
  expect(circle.compareDocumentPosition(land) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(await panel(land, "Arctic")).getByRole("table").textContent).toContain("hold person, spike growth");
  // The page Spells is not in the rail before ORC-606 builds it. The box of the Summary names each page with a choice left.
  openSummary();
  expect(within(popup()).getByText(/^Still to choose/).textContent).toMatch(/^Still to choose: .*Class choices, Spells\./);
});

test("a favored enemy has no text, so it has the control of the builder", async () => {
  await openChoices(character("ranger", 5));
  const enemy = await choice("Favored Enemy 2");
  expect(await within(enemy).findByRole("button", { name: "Type", pressed: false })).toBeTruthy();
  expect(enemy.querySelector(".ui-list-panel")).toBeNull();
});

test("given a text file that does not load, when the page opens, then each choice has the control of the builder and a pick works", async () => {
  vi.mocked(loadClassText).mockRejectedValue(new Error("offline"));
  await openChoices(bard2());
  const college = await choice("Bard College");
  fireEvent.click(await within(college).findByRole("button", { name: "Choose Bard College" }));
  fireEvent.click(await screen.findByRole("button", { name: "Choose College of Lore" }));
  expect(await within(college).findByRole("button", { name: "Change Bard College" })).toBeTruthy();
  expect(railNames()).toContain("Class choices");
});

test("given a pack subclass with a choice, then both have the texts of the pack, and a new subclass asks before it takes the pick of the choice", async () => {
  await useHomebrew.getState().load(`${RUNE_PACK}.orcbrew`, runeOrcbrew());
  const content: Content = useHomebrew.getState().content;
  await openChoices(character("fighter", 2, {}, content));
  const archetype = await choice("Martial Archetype");
  clickIn(archetype, "Rune Path");
  const text = await panel(archetype, "Rune Path");
  expect(text.textContent).toContain(`From ${RUNE_PACK}`);
  expect(text.textContent).toContain("You learn the runes of the giants.");
  expect(within(text).getByRole("heading", { name: /^Rune Lore/ }).parentElement?.textContent).toBe("Rune LoreLevel 3You read each rune.");
  clickIn(archetype, "Choose Rune Path");
  const gift = await choice("Rune Gift");
  expect(rows(gift)).toEqual(["Archery", "Fire Rune"]);
  clickIn(gift, "Fire Rune");
  expect((await panel(gift, "Fire Rune")).textContent).toContain("Your weapon burns.");
  clickIn(gift, "Choose Fire Rune");
  await within(gift).findByText("Chosen");

  clickIn(archetype, "Champion");
  clickIn(archetype, "Choose Champion");
  expect(await answerConfirmDialog("Cancel")).toContain("Replace Rune Path with Champion?");
  expect(within(await choice("Rune Gift")).getByText("Chosen")).toBeTruthy();
  press("Close");
  await answerConfirmDialog("Stop leveling up");
  await popupClosed();
});
