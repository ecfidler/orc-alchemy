// The optional replacement on the page Spells of the Level up popup (ORC-608, docs/design/level-up.md "Replacing a spell
// or an invocation"). The rules are in engine/level-up-replacement.test.ts.
import "fake-indexeddb/auto";
import { answerConfirmDialog, notBusy } from "@orc-alchemy/ui/testing";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { loadEngine } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { loadSpellContent } from "../engine/spells.ts";
import { toEdn } from "../engine/test-edn.ts";
import { character } from "../engine/test-level-up.ts";
import { useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { able, closeApp, openHitPoints, openPage, openPopup, openStep, openSummary, popup, popupClosed, press, railNames } from "./test-level-up-popup.tsx";

beforeAll(async () => {
  await loadEngine();
  await loadSpellContent();
});
beforeEach(() => useHomebrew.setState(useHomebrew.getInitialState()));
afterEach(closeApp);

async function openSpells(entity: Entity2014) {
  const page = await openPage(entity);
  await openHitPoints();
  openStep("Spells");
  return page;
}

const BARD = "class/bard/bard-spells-known";
const RANGER = "class/ranger/ranger-spells-known";
const INVOCATIONS = "class/warlock/eldritch-invocations";
/** A Bard 2 with its five spells. */
const bard = () => character("bard", 2, { [BARD]: ["sleep", "charm-person", "bane", "heroism", "identify"] });

// By the heading: a list on top hides the popup from the queries by role.
const part = (name: string) => screen.getAllByRole("region", { hidden: true }).find((region) => region.querySelector("h3")?.textContent?.startsWith(name))!;
/** The text of the two boxes of a part: the name of each pick. */
const boxes = (name: string, [old, next]: [string, string]) =>
  [old, next].map((label) => within(part(name)).getByText(label, { exact: true }).nextElementSibling?.firstElementChild?.textContent);
const spellBoxes = () => boxes("Replace a spell", ["Spell to replace", "New spell"]);
const invocationBoxes = () => boxes("Replace an invocation", ["Invocation to replace", "New invocation"]);
/** Opens the list of a box: "Choose: New spell". */
async function openList(button: string) {
  fireEvent.click(within(popup()).getByRole("button", { name: button }));
  return screen.findByRole("dialog", { name: button.replace(/^.*: /, "") });
}
const box = (dialog: HTMLElement, name: string) => within(dialog).getByRole("checkbox", { name: `Chosen: ${name}` });
const row = (dialog: HTMLElement, name: string) => within(dialog).getByRole("button", { name: new RegExp(`^${name}`) });
const reasonOf = (element: HTMLElement) => document.getElementById(element.getAttribute("aria-describedby")!.split(" ").at(-1)!)?.textContent;

/** Picks a spell in the list of a box, and closes the list. */
async function pickSpell(button: string, name: string) {
  const dialog = await openList(button);
  fireEvent.click(box(dialog, name));
  await notBusy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
}
/** Picks an invocation in the list of a box; the list stays open. */
async function pickInvocation(button: string, name: string) {
  const dialog = await openList(button);
  fireEvent.click(within(dialog).getByRole("button", { name }));
  fireEvent.click(within(dialog).getByRole("button", { name: `Choose ${name}` }));
  return dialog;
}
const done = (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));

test("a Ranger 6 has the page Spells with only Replace a spell, and its step has no mark", async () => {
  await openSpells(character("ranger", 5, { [RANGER]: ["alarm", "cure-wounds", "jump", "longstrider"] }));
  expect(railNames()).toContain("Spells");
  const regions = within(popup()).getAllByRole("region");
  expect(regions.map((region) => region.querySelector("h3")?.textContent)).toEqual(["Replace a spell,Optional"]);
  expect(spellBoxes()).toEqual(["None", "None"]);
  expect(within(popup()).getByRole<HTMLButtonElement>("button", { name: "Keep the old spell" })).toHaveAttribute("aria-disabled", "true");
});

test("Sleep and Shatter: the old name is struck out, and the character at the end knows Shatter and not Sleep", async () => {
  await openSpells(bard());
  const old = await openList("Choose: Spell to replace");
  // Only the spells from before the level.
  expect(within(old).getAllByRole("checkbox", { name: /^Chosen: / })).toHaveLength(5);
  fireEvent.click(box(old, "Sleep"));
  await notBusy();
  done(old);
  await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toBe("Change: Spell to replace"));
  expect(spellBoxes()).toEqual(["Sleep", "None"]);
  expect(part("Replace a spell").querySelector("s")).toBeNull();

  const next = await openList("Choose: New spell");
  expect(reasonOf(row(next, "Charm Person"))).toBe("You know this spell already.");
  expect(reasonOf(row(next, "Sleep"))).toBe("This is the spell you replace.");
  fireEvent.click(box(next, "Shatter"));
  await notBusy();
  done(next);
  expect(spellBoxes()).toEqual(["Sleep", "Shatter"]);
  expect(part("Replace a spell").querySelector("s")?.textContent).toBe("Sleep");
  // The level still gives its new spell.
  expect(railNames()).toContain("Spells, choose 1");

  openSummary();
  press("Level up");
  await popupClosed();
  const known = engine2014()
    .optionsAt(useCharacter.getState().entity!, ["class", "bard", "bard-spells-known"])
    .map(({ key }) => key);
  expect(known).toContain("shatter");
  expect(known).not.toContain("sleep");
});

test("a close with a replacement asks, and one half of it does not count", async () => {
  await openSpells(bard());
  await pickSpell("Choose: Spell to replace", "Sleep");
  await pickSpell("Choose: New spell", "Shatter");
  press("Close");
  expect((await screen.findByRole("alertdialog")).textContent).toContain("Replaced: Sleep with Shatter");
  await answerConfirmDialog("Continue");
  fireEvent.click(await within(popup()).findByRole("button", { name: "Keep the old spell" }));
  await notBusy();
  expect(spellBoxes()).toEqual(["None", "None"]);
  await pickSpell("Choose: Spell to replace", "Sleep");
  press("Close");
  await popupClosed();
});

test("Sleep as the spell to replace has the lock in Add new spell", async () => {
  await openSpells(bard());
  await pickSpell("Choose: Spell to replace", "Sleep");
  fireEvent.click(within(popup()).getByRole("button", { name: /^Add new spell: / }));
  const dialog = screen.getByRole("dialog", { name: "Bard Spells Known" });
  expect(within(dialog).queryByRole("checkbox", { name: "Chosen: Sleep" })).toBeNull();
  expect(reasonOf(row(dialog, "Sleep"))).toBe("This is the spell you replace.");
});

test("a new spell that the player then learns with Add new spell is no new spell of the replacement, also after its removal", async () => {
  await openSpells(bard());
  await pickSpell("Choose: New spell", "Shatter");
  expect(spellBoxes()).toEqual(["None", "Shatter"]);
  fireEvent.click(within(popup()).getByRole("button", { name: /^Add new spell: / }));
  const dialog = screen.getByRole("dialog", { name: "Bard Spells Known" });
  fireEvent.click(box(dialog, "Shatter"));
  await notBusy();
  expect(spellBoxes()).toEqual(["None", "None"]);
  fireEvent.click(box(dialog, "Shatter"));
  await notBusy();
  expect(spellBoxes()).toEqual(["None", "None"]);
});

test("a Warlock replaces Agonizing Blast with Devil's Sight; a spell can go at the same level", async () => {
  const { built } = await openSpells(
    character("warlock", 2, {
      "class/warlock/warlock-cantrips-known": ["eldritch-blast"],
      "class/warlock/warlock-spells-known": ["charm-person"],
      [INVOCATIONS]: ["agonizing-blast"],
    }),
  );
  expect(within(popup()).getByRole("button", { name: "Choose: Spell to replace" })).toBeTruthy();
  const old = await pickInvocation("Choose: Invocation to replace", "Agonizing Blast");
  await waitFor(() => expect(document.activeElement?.textContent).toBe("Chosen"));
  done(old);
  const next = await pickInvocation("Choose: New invocation", "Devil's Sight");
  await notBusy();
  fireEvent.click(within(next).getByRole("button", { name: "Agonizing Blast" }));
  expect(within(next).getByRole("region", { name: "Agonizing Blast" }).textContent).toContain("Not available. This is the invocation you replace.");
  done(next);
  expect(invocationBoxes()).toEqual(["Agonizing Blast", "Devil's Sight"]);
  openSummary();
  press("Level up");
  await popupClosed();
  const names = built().features.map(({ name }) => name);
  expect(names).toContain("Devil's Sight");
  expect(names).not.toContain("Agonizing Blast");
});

test("the Book of Ancient Secrets with Alarm: the question lists Alarm; Cancel leaves no new invocation, and Replace makes it", async () => {
  await openSpells(
    character("warlock", 5, {
      "class/warlock/levels/level-3/pact-boon": ["pact-of-the-tome"],
      [INVOCATIONS]: ["book-of-ancient-secrets", "beast-speech"],
      [`${INVOCATIONS}/book-of-ancient-secrets/book-of-ancient-secrets-rituals`]: ["alarm"],
    }),
  );
  const old = await pickInvocation("Choose: Invocation to replace", "Book of Ancient Secrets");
  await notBusy();
  done(old);
  const next = await pickInvocation("Choose: New invocation", "Devil's Sight");
  const question = await screen.findByRole("alertdialog");
  expect(question.textContent).toContain("Replace Book of Ancient Secrets with Devil's Sight?");
  expect(question.textContent).toContain("This removes these picks:");
  expect(question.textContent).toContain("Book of Ancient Secrets Rituals: Alarm");
  await answerConfirmDialog("Cancel");
  expect(invocationBoxes()).toEqual(["Book of Ancient Secrets", "None"]);
  fireEvent.click(within(next).getByRole("button", { name: "Choose Devil's Sight" }));
  await answerConfirmDialog("Replace");
  await waitFor(() => expect(invocationBoxes()).toEqual(["Book of Ancient Secrets", "Devil's Sight"]));
});

test("on a narrow part, the text of the invocation stays open while the pick asks, and closes after Replace", async () => {
  await openSpells(
    character("warlock", 5, {
      "class/warlock/levels/level-3/pact-boon": ["pact-of-the-tome"],
      [INVOCATIONS]: ["book-of-ancient-secrets", "beast-speech"],
      [`${INVOCATIONS}/book-of-ancient-secrets/book-of-ancient-secrets-rituals`]: ["alarm"],
    }),
  );
  const old = await pickInvocation("Choose: Invocation to replace", "Book of Ancient Secrets");
  await notBusy();
  done(old);
  const list = await openList("Choose: New invocation");
  // jsdom has no container queries: hide the panel as the narrow style does.
  list.querySelector<HTMLElement>(".ui-list-panel-detail")!.style.display = "none";
  fireEvent.click(within(list).getByRole("button", { name: "Devil's Sight" }));
  const text = await screen.findByRole("dialog", { name: "Devil's Sight" });
  const choose = () => fireEvent.click(within(text).getByRole("button", { name: "Choose Devil's Sight", hidden: true }));
  choose();
  await answerConfirmDialog("Cancel");
  expect(screen.getByRole("dialog", { name: "Devil's Sight" })).toBe(text);
  choose();
  await answerConfirmDialog("Replace");
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Devil's Sight" })).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(within(list).getByRole("button", { name: "Devil's Sight" })));
});

test("a new Book of Ancient Secrets opens its rituals below the part, and Keep the old invocation asks before Alarm goes", async () => {
  const picks = { "class/warlock/levels/level-3/pact-boon": ["pact-of-the-tome"], [INVOCATIONS]: ["eldritch-sight", "beast-speech"] };
  await openSpells(character("warlock", 5, picks));
  const old = await pickInvocation("Choose: Invocation to replace", "Beast Speech");
  await notBusy();
  done(old);
  const next = await pickInvocation("Choose: New invocation", "Book of Ancient Secrets");
  await notBusy();
  done(next);
  const names = within(popup())
    .getAllByRole("region")
    .map((region) => region.querySelector("h3")?.textContent);
  expect(names.slice(-2)).toEqual(["Replace an invocation,Optional", expect.stringMatching(/^Book of Ancient Secrets Rituals/)]);
  fireEvent.click(within(popup()).getByRole("button", { name: /^Add new spells: Book/ }));
  const rituals = await screen.findByRole("dialog", { name: /^Book of Ancient Secrets Rituals/ });
  fireEvent.click(box(rituals, "Alarm"));
  await notBusy();
  done(rituals);
  const keep = () => fireEvent.click(within(popup()).getByRole("button", { name: "Keep the old invocation" }));
  keep();
  const question = await screen.findByRole("alertdialog");
  expect(question.textContent).toContain("Replace Book of Ancient Secrets with Beast Speech?");
  expect(question.textContent).toContain("Book of Ancient Secrets Rituals: Alarm");
  await answerConfirmDialog("Cancel");
  expect(invocationBoxes()).toEqual(["Beast Speech", "Book of Ancient Secrets"]);
  keep();
  await answerConfirmDialog("Replace");
  await waitFor(() => expect(invocationBoxes()).toEqual(["None", "None"]));
});

test("a Bard 1 as the new class of a Fighter has the page Spells with no Replace a spell", async () => {
  await openPage(able(character("fighter", 1), { cha: 13, str: 14 }));
  await openPopup();
  press("Multiclass");
  fireEvent.click(within(popup()).getByRole("button", { name: "Bard" }));
  fireEvent.click(within(await screen.findByRole("dialog", { name: "Bard" })).getByRole("button", { name: "Choose Bard" }));
  await waitFor(() => expect(railNames()).toContain("Spells, choose 6"));
  openStep("Spells");
  expect(within(popup()).queryByRole("region", { name: /^Replace/ })).toBeNull();
});

test("a homebrew subclass with two lists of known spells: a replacement in one list disables the other, with the reason", async () => {
  const PACK = "Blade Pack";
  const blade = {
    "~:key": "~:spell-blade",
    "~:name": "Spell Blade",
    "~:option-pack": PACK,
    "~:class": "~:fighter",
    "~:spellcasting": { "~:level-factor": 3 },
  };
  await useHomebrew.getState().load(`${PACK}.orcbrew`, toEdn({ "~:orcpub.dnd.e5/subclasses": { "~:spell-blade": blade } }));
  const archetype = "class/fighter/levels/level-3/martial-archetype";
  const picks = {
    [archetype]: ["spell-blade"],
    [`${archetype}/spell-blade/abjuration-or-evocation-spells-known`]: ["alarm", "shield"],
    [`${archetype}/spell-blade/spells-known-any-school`]: ["sleep"],
  };
  await openSpells(character("fighter", 3, picks, useHomebrew.getState().content));
  const parts = () => within(popup()).getAllByRole("region", { name: /^Replace a spell/ });
  expect(parts()).toHaveLength(2);
  fireEvent.click(within(parts()[0]).getByRole("button", { name: "Choose: Spell to replace" }));
  const dialog = await screen.findByRole("dialog", { name: "Spell to replace" });
  fireEvent.click(within(dialog).getAllByRole("checkbox", { name: /^Chosen: / })[0]);
  await notBusy();
  done(dialog);
  const closed = within(parts()[1]).getByRole<HTMLButtonElement>("button", { name: "Choose: Spell to replace" });
  expect(closed.disabled).toBe(true);
  expect(reasonOf(closed)).toBe("You can replace only one spell at each level.");
  fireEvent.click(within(parts()[0]).getByRole("button", { name: "Keep the old spell" }));
  await notBusy();
  expect(closed.disabled).toBe(false);
  expect(closed).not.toHaveAttribute("aria-describedby");
});
