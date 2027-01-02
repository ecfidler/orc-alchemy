// The page Spells of the Level up popup (ORC-606, docs/design/level-up.md "Spells" and "The text of an option").
import "fake-indexeddb/auto";
import { answerConfirmDialog, notBusy } from "@orc-alchemy/ui/testing";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { type Entity2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { toEdn } from "../engine/test-edn.ts";
import { character, pick } from "../engine/test-level-up.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { closeApp, heading, openHitPoints, openPage, openStep, popup, popupClosed, press, railNames } from "./test-level-up-popup.tsx";

beforeAll(() => loadEngine2014());
beforeEach(() => useHomebrew.setState(useHomebrew.getInitialState()));
afterEach(closeApp);

/** Opens the page Spells of the character. */
async function openSpells(entity: Entity2014) {
  const page = await openPage(entity);
  await openHitPoints();
  openStep("Spells");
  expect(heading().textContent).toBe("Spells");
  return page;
}

const section = (name: string) => within(popup()).findByRole("region", { name: new RegExp(`^${name},`) });
const title = (region: HTMLElement) => within(region).getByRole("heading", { level: 3, hidden: true }).textContent;
const chosen = (region: HTMLElement) => within(region).getByRole("list", { name: /^Chosen: / }).textContent;
const box = (dialog: HTMLElement, name: string) => within(dialog).getByRole("checkbox", { name: `Chosen: ${name}` });
const clickIn = (region: HTMLElement, name: string) => fireEvent.click(within(region).getByRole("button", { name }));

const NINE = ["alarm", "burning-hands", "charm-person", "color-spray", "comprehend-languages", "detect-magic", "disguise-self", "feather-fall", "fog-cloud"];

test("a Wizard 2 with 9 spells in the spellbook: the page says Choose 2, takes no more than two, and does not offer the old spells", async () => {
  await openSpells(character("wizard", 2, { "class/wizard/wizard-spells-known": NINE }));
  const spells = await section("Wizard Spells Known");
  expect(title(spells)).toBe("Wizard Spells Known,Choose 2");
  expect(chosen(spells)).toBe("None");
  const add = within(spells).getByRole("button", { name: "Add new spells: Wizard Spells Known" });
  expect(add.textContent).toBe("Add new spells");
  fireEvent.click(add);
  const dialog = screen.getByRole("dialog", { name: "Wizard Spells Known" });
  expect(within(dialog).queryByRole("checkbox", { name: "Chosen: Alarm" })).toBeNull();
  for (const name of ["Mage Armor", "Web"]) {
    fireEvent.click(box(dialog, name));
    await notBusy();
  }
  expect(box(dialog, "Shield").getAttribute("aria-disabled")).toBe("true");

  // Escape closes only the popup on top, and the focus goes back to its button.
  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() => expect(document.activeElement).toBe(add));
  expect(title(spells)).toBe("Wizard Spells Known,Done");
  expect(chosen(spells)).toContain("Mage Armor");
  expect(chosen(spells)).toContain("Web");
  expect(railNames()).toContain("Spells");
});

test("a Bard 3 learns one spell: the button says Add new spell", async () => {
  await openSpells(character("bard", 2, { "class/bard/bard-spells-known": ["sleep", "bane", "heroism", "identify", "healing-word"] }));
  const spells = await section("Bard Spells Known");
  expect(title(spells)).toBe("Bard Spells Known,Choose 1");
  expect(within(spells).getByRole("button", { name: "Add new spell: Bard Spells Known" }).textContent).toBe("Add new spell");
});

const INVOCATIONS = "Eldritch Invocations";

test("the new invocations of a Warlock 2 have their names and a dialog with the prerequisite and the text of each", async () => {
  await openSpells(pick(character("warlock", 1), { "class/warlock/warlock-cantrips-known": ["eldritch-blast"] }));
  const invocations = await section(INVOCATIONS);
  expect(title(invocations)).toBe("Eldritch Invocations,Choose 2");
  expect(chosen(invocations)).toBe("None");
  const add = within(invocations).getByRole("button", { name: "Add new invocations: Eldritch Invocations" });
  fireEvent.click(add);
  const dialog = screen.getByRole("dialog", { name: INVOCATIONS });
  expect(within(dialog).getByRole("searchbox").getAttribute("placeholder")).toBe("Search 32 invocations");

  clickIn(dialog, "Book of Ancient Secrets");
  const book = within(dialog).getByRole("region", { name: "Book of Ancient Secrets" });
  // The dialog has the names before the text file loads.
  expect((await within(book).findByRole("term")).textContent).toBe("Prerequisite");
  expect(within(book).getByRole("definition").textContent).toBe("Pact of the Tome feature");
  expect(book.textContent).toContain("You can now inscribe magical rituals");
  expect(within(book).getByRole<HTMLButtonElement>("button", { name: "Choose Book of Ancient Secrets" }).disabled).toBe(true);

  for (const name of ["Agonizing Blast", "Devil's Sight"]) {
    clickIn(dialog, name);
    clickIn(dialog, `Choose ${name}`);
    await waitFor(() => expect(document.activeElement?.textContent).toBe(`Remove ${name}`));
  }
  clickIn(dialog, "Beast Speech");
  expect(within(dialog).getByRole("region", { name: "Beast Speech" }).textContent).toContain("Remove a choice first.");
  expect(within(dialog).queryByRole("term")).toBeNull();
  clickIn(dialog, "Done");
  await waitFor(() => expect(document.activeElement).toBe(add));
  expect(chosen(invocations)).toBe("Agonizing Blast, Devil's Sight");
  expect(title(invocations)).toBe("Eldritch Invocations,Done");
  press("Close");
  expect((await screen.findByRole("alertdialog")).textContent).toContain("Eldritch Invocations: Agonizing Blast, Devil's Sight");
  await answerConfirmDialog("Stop leveling up");
  await popupClosed();
});

test("the Book of Ancient Secrets as a new invocation opens its rituals below it", async () => {
  const tome = { "class/warlock/levels/level-3/pact-boon": ["pact-of-the-tome"], "class/warlock/eldritch-invocations": ["devils-sight", "beast-speech"] };
  await openSpells(character("warlock", 4, tome));
  const invocations = await section(INVOCATIONS);
  clickIn(invocations, "Add new invocation: Eldritch Invocations");
  const dialog = screen.getByRole("dialog", { name: INVOCATIONS });
  expect(within(dialog).queryByRole("button", { name: "Devil's Sight" })).toBeNull();
  clickIn(dialog, "Book of Ancient Secrets");
  clickIn(dialog, "Choose Book of Ancient Secrets");
  await within(dialog).findByText("Chosen");
  clickIn(dialog, "Done");
  const rituals = await section("Book of Ancient Secrets Rituals");
  expect(title(rituals)).toBe("Book of Ancient Secrets Rituals,Choose 2");
  expect(within(rituals).getByRole("button", { name: /^Add new spells: / })).toBeTruthy();
  expect(invocations.compareDocumentPosition(rituals) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("another new invocation in the place of a Book of Ancient Secrets with a ritual asks first (ORC-594)", async () => {
  const tome = { "class/warlock/levels/level-3/pact-boon": ["pact-of-the-tome"], "class/warlock/eldritch-invocations": ["devils-sight", "mask-of-many-faces"] };
  await openSpells(character("warlock", 4, tome));
  const invocations = await section(INVOCATIONS);
  clickIn(invocations, "Add new invocation: Eldritch Invocations");
  const list = () => screen.getByRole("dialog", { name: INVOCATIONS });
  clickIn(list(), "Book of Ancient Secrets");
  clickIn(list(), "Choose Book of Ancient Secrets");
  await within(list()).findByText("Chosen");
  clickIn(list(), "Done");
  fireEvent.click(within(await section("Book of Ancient Secrets Rituals")).getByRole("button", { name: /^Add new spells: / }));
  const rituals = screen.getByRole("dialog", { name: "Book of Ancient Secrets Rituals" });
  fireEvent.click(box(rituals, "Alarm"));
  await waitFor(() => expect(box(rituals, "Alarm")).toBeChecked());
  clickIn(rituals, "Done");

  clickIn(await section(INVOCATIONS), "Add new invocation: Eldritch Invocations");
  const swap = () => {
    clickIn(list(), "Beast Speech");
    clickIn(list(), "Choose Beast Speech");
    return screen.findByRole("alertdialog");
  };
  expect((await swap()).textContent).toContain("Book of Ancient Secrets Rituals: Alarm");
  expect(await answerConfirmDialog("Cancel")).toBe("Replace Book of Ancient Secrets with Beast Speech?");
  await swap();
  await answerConfirmDialog("Replace");
  await within(list()).findByText("Chosen");
  clickIn(list(), "Done");
  expect(chosen(await section(INVOCATIONS))).toBe("Beast Speech");
  expect(within(popup()).queryByRole("region", { name: /^Book of Ancient Secrets Rituals/ })).toBeNull();
});

test("an invocation of a pack shows the text and the name of its pack", async () => {
  const rune = { "~:key": "~:rune-sight", "~:name": "Rune Sight", "~:option-pack": "Rune Pack", "~:description": "You read each rune." };
  await useHomebrew.getState().load("Rune Pack.orcbrew", toEdn({ "~:orcpub.dnd.e5/invocations": { "~:rune-sight": rune } }));
  await openSpells(character("warlock", 1));
  clickIn(await section(INVOCATIONS), "Add new invocations: Eldritch Invocations");
  const dialog = screen.getByRole("dialog", { name: INVOCATIONS });
  clickIn(dialog, "Rune Sight");
  const text = within(dialog).getByRole("region", { name: "Rune Sight" }).textContent;
  expect(text).toContain("From Rune Pack");
  expect(text).toContain("You read each rune.");
});
