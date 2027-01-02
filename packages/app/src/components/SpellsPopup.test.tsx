// The Spells step: the prepared spells, and the popup of a warlock, the one pick, the live region and the focus (ORC-357).

import { answerConfirmDialog, notBusy } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { strictCharacter, withPicks } from "../engine/test-characters.ts";
import { box, caster, chosen, entity, marks, open, openPopup, openPreparer } from "./spells-step-testing.tsx";

// The prepare boxes wait for the spell records (ORC-288), so the records load first.
beforeAll(() => loadEngine2014());
afterEach(cleanup);

/** The spells of the class that the character has prepared, without the spells that are always prepared. */
const prepared = (classKey: string) => engine2014().getPreparedSpells(entity(), classKey);

test("a wizard 1 adds two spells in the popup, and prepares one spell of 1 in the Spells panel of the step", async () => {
  open("spells-wizard-1-prepare", caster("wizard"));
  openPopup("Wizard Spells Known");
  fireEvent.click(box("Alarm"));
  await notBusy();
  fireEvent.click(box("Burning Hands"));
  await notBusy();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  // Int 10: a wizard 1 prepares 1 spell.
  expect(marks()).toEqual([["left", "Choose 1"]]);
  const panel = within(await openPreparer());
  fireEvent.click(panel.getByRole("checkbox", { name: "Prepared: Alarm" }));
  expect(marks()).toEqual([["done", "Done"]]);
  expect(prepared("wizard")).toEqual(["alarm"]);
  expect(panel.getByRole("checkbox", { name: "Prepared: Alarm" })).toBeChecked();
  // At the limit the other boxes stay on (ORC-288).
  expect(panel.getByRole("checkbox", { name: "Prepared: Burning Hands" })).not.toHaveAttribute("aria-disabled", "true");
  fireEvent.click(panel.getByRole("checkbox", { name: "Prepared: Alarm" }));
  expect(prepared("wizard")).toEqual([]);
});

test("a cleric gets its prepare count, and no paragraph on known spells (ORC-488)", () => {
  open("spells-cleric-1", caster("cleric"));
  expect(screen.queryByText(/Except for cantrips/)).toBeNull();
  // Wis 13: a cleric 1 prepares 2 of the spells it knows.
  expect(marks()).toEqual([["left", "Choose 2"]]);
});

test("a Life cleric's domain spells are always prepared and take no place in its count", async () => {
  open("spells-life-cleric-1", withPicks(caster("cleric"), [[["class", "cleric", "levels", "level-1", "divine-domain"], "life-domain"]]));
  expect(marks()).toEqual([["left", "Choose 2"]]);
  // The step names the domain spells on a line of their own (ORC-437).
  expect(screen.getByRole("region", { name: "Prepared spells: Cleric" }).textContent).toMatch(/Always prepared: .*Bless/);
  const panel = within(await openPreparer());
  const bless = panel.getByRole("checkbox", { name: "Prepared: Bless" });
  expect(bless).toBeChecked();
  expect(bless).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(panel.getByRole("checkbox", { name: "Prepared: Bane" }));
  expect(marks()).toEqual([["left", "Choose 1"]]);
  expect(prepared("cleric")).toEqual(["bane"]);
  // A click on the always-prepared box changes nothing.
  fireEvent.click(panel.getByRole("checkbox", { name: "Prepared: Bless" }));
  expect(panel.getByRole("checkbox", { name: "Prepared: Bless" })).toBeChecked();
  expect(marks()).toEqual([["left", "Choose 1"]]);
  expect(prepared("cleric")).toEqual(["bane"]);
});

test("a cleric at the limit can prepare one more spell: the mark is red and says to remove 1 (ORC-288, ORC-488)", async () => {
  open("spells-cleric-over", caster("cleric"));
  const panel = within(await openPreparer());
  const box = (name: string) => panel.getByRole("checkbox", { name: `Prepared: ${name}` });
  // Under the limit: yellow.
  expect(marks()).toEqual([["left", "Choose 2"]]);
  fireEvent.click(box("Bane"));
  fireEvent.click(box("Bless"));
  // At the limit: Done.
  expect(marks()).toEqual([["done", "Done"]]);
  expect(box("Command")).not.toHaveAttribute("aria-disabled", "true");
  fireEvent.click(box("Command"));
  // Over the limit: red, with the spells to remove. The app removes nothing.
  expect(marks()).toEqual([["over", "Remove 1"]]);
  expect(prepared("cleric")).toEqual(["bane", "bless", "command"]);
  fireEvent.click(box("Bless"));
  expect(marks()).toEqual([["done", "Done"]]);
});

test("the Spells step of a paladin 2 is not empty: it has no spell to pick, but it has spells to prepare", () => {
  open("spells-paladin-2", caster("paladin", 2));
  const spells = within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Spells/ });
  expect(spells.hasAttribute("data-dimmed")).toBe(false);
  expect(screen.queryByText("This character has no spell to pick.")).toBeNull();
  expect(screen.getByRole("region", { name: /^Prepared spells: Paladin/ })).toBeTruthy();
});

const INVOCATIONS = "Eldritch Invocations";
/** The names of the picked invocations on the step. */
const invocationNames = () => screen.getByRole("list", { name: `Chosen: ${INVOCATIONS}`, hidden: true }).textContent;
/** Opens the list of the invocations, and returns its dialog. */
function openInvocations() {
  fireEvent.click(screen.getByRole("button", { name: `Add invocations: ${INVOCATIONS}` }));
  return within(screen.getByRole("dialog", { name: INVOCATIONS }));
}

test("Eldritch Invocations of a warlock 2 shows each option with its prerequisite and its text (ORC-594)", async () => {
  open("spells-warlock-2", caster("warlock", 2));
  expect(invocationNames()).toBe("None");
  // The options are not spells, so there is no "Add spells" popup (ORC-357).
  expect(screen.queryByRole("button", { name: `Add spells: ${INVOCATIONS}` })).toBeNull();
  const dialog = openInvocations();
  fireEvent.click(dialog.getByRole("button", { name: "Ascendant Step" }));
  const text = dialog.getByRole("region", { name: "Ascendant Step" }).textContent;
  expect(text).toContain("Prerequisite9th level");
  expect(text).toContain("You can cast levitate on yourself at will");
  fireEvent.click(dialog.getByRole("button", { name: "Devil's Sight" }));
  expect(dialog.getByRole("region", { name: "Devil's Sight" }).textContent).toContain("You can see normally in darkness");
  fireEvent.click(dialog.getByRole("button", { name: "Choose Devil's Sight" }));
  await dialog.findByRole("button", { name: "Remove Devil's Sight" });
  fireEvent.click(dialog.getByRole("button", { name: "Done" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(invocationNames()).toBe("Devil's Sight");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: `Add invocations: ${INVOCATIONS}` }));
});

test("the removal of the Book of Ancient Secrets with a ritual asks first; of an invocation with no picks it does not (ORC-594)", async () => {
  open("spells-warlock-10", strictCharacter("warlock-10-drow"));
  // The spell selections of the warlock keep the popup (ORC-357).
  for (const name of ["Warlock Cantrips Known", "Warlock Spells Known", "Book of Shadows Cantrips", "Book of Ancient Secrets Rituals"])
    expect(screen.getByRole("button", { name: `Add spells: ${name}` })).toBeTruthy();
  const before = invocationNames();
  const dialog = openInvocations();
  const remove = (name: string) => {
    fireEvent.click(dialog.getByRole("button", { name }));
    fireEvent.click(dialog.getByRole("button", { name: `Remove ${name}` }));
  };
  remove("Book of Ancient Secrets");
  expect((await screen.findByRole("alertdialog")).textContent).toContain("Book of Ancient Secrets Rituals: ");
  expect(await answerConfirmDialog("Cancel")).toBe("Remove Book of Ancient Secrets?");
  expect(invocationNames()).toBe(before);
  remove("Book of Ancient Secrets");
  await answerConfirmDialog("Remove");
  await waitFor(() => expect(invocationNames()).not.toContain("Book of Ancient Secrets"));
  expect(screen.queryByRole("region", { name: /^Book of Ancient Secrets Rituals/, hidden: true })).toBeNull();
  const other = invocationNames()!.split(", ")[0];
  remove(other);
  await waitFor(() => expect(invocationNames()).not.toContain(other));
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("Mystic Arcanum: a box replaces the one pick, and the box of the pick is disabled with its reason", async () => {
  open("spells-warlock-11", caster("warlock", 11));
  const name = "Mystic Arcanum: Spell Level 6";
  const popup = openPopup(name);
  fireEvent.click(box("Circle of Death"));
  await notBusy();
  expect(box("Circle of Death")).toBeChecked();
  expect(box("Circle of Death")).toHaveAttribute("aria-disabled", "true");
  expect(document.getElementById(box("Circle of Death").getAttribute("aria-describedby")!)!.textContent).toBe("Pick another spell in its place.");
  expect(popup.getByRole("heading", { level: 2 }).textContent).toBe(`${name},Done`);
  // A box of another spell replaces the pick.
  fireEvent.click(box("Conjure Fey"));
  await notBusy();
  expect(box("Conjure Fey")).toBeChecked();
  expect(box("Circle of Death")).not.toBeChecked();
  expect(box("Circle of Death")).not.toHaveAttribute("aria-disabled", "true");
  expect(chosen(name)).toEqual(["Conjure Fey"]);
});

test("a change of the count goes in the live region of the popup, with the selection", async () => {
  open("spells-wizard-1-live", caster("wizard"));
  const popup = openPopup("Wizard Cantrips Known");
  const live = () => screen.getByRole("dialog").querySelector('[aria-live="polite"]')!.textContent;
  fireEvent.click(box("Acid Splash"));
  await notBusy();
  expect(live()).toBe("Wizard Cantrips Known: Choose 2");
  for (const name of ["Fire Bolt", "Light"]) fireEvent.click(box(name));
  await notBusy();
  expect(live()?.trim()).toBe("Wizard Cantrips Known: Done");
  expect(popup.getByRole("heading", { level: 2 })).toBeTruthy();
});

test("at the close the focus goes back to the name that opened the popup, or to Add spells when that spell was removed", async () => {
  open("spells-wizard-1-focus", caster("wizard"));
  openPopup("Wizard Spells Known");
  fireEvent.click(box("Magic Missile"));
  await notBusy();
  fireEvent.click(box("Sleep"));
  await notBusy();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Done" }));
  const name = (spell: string) => within(screen.getByRole("list", { name: "Chosen: Wizard Spells Known" })).queryByRole("button", { name: spell });
  // The popup opens from a name and closes: the focus goes back to the name.
  fireEvent.click(name("Sleep")!);
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(document.activeElement).toBe(name("Sleep")));
  // The popup opens from a name, and the user removes that spell: the focus goes to Add spells.
  fireEvent.click(name("Magic Missile")!);
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("checkbox", { name: "Chosen: Magic Missile" }));
  await notBusy();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add spells: Wizard Spells Known" })));
  expect(name("Magic Missile")).toBeNull();
});
