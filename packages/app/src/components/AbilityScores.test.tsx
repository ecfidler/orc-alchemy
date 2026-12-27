// The ability score control (ORC-345): the four methods with the six boxes, a swap of two scores by two clicks and by
// the keyboard, and the increases of a choice from a different source. A drag and the layout are in
// e2e/ability-scores.spec.ts, as jsdom has no layout.
import { ABILITY_CHOICE } from "@orc-alchemy/engine/2014/stored";
import { notBusy } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "../engine/abilities.ts";
import type { UnbuiltCharacter } from "../engine/character-2014.ts";
import { engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { strictCharacter, withClasses, withPicks } from "../engine/test-characters.ts";
import { RACE_PACK, TAGGED_RACES } from "../engine/test-races.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { openBuild, openStep, resetBuilder } from "./test-builder.tsx";

beforeAll(() => loadEngine2014());
afterEach(async () => {
  await resetBuilder();
  vi.restoreAllMocks();
});

const NAMES = ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"];

const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
const open = (character: UnbuiltCharacter) => openStep("Ability scores", character);
/** A new character with the standard scores, as the builder makes it, and the race. */
const ofRace = (race: string) => withPicks({ entity: setBaseScores(engine2014().emptyCharacter(), "standard-scores", STANDARD_SCORES) }, [[["race"], race]]);
const dwarf = () => ofRace("dwarf");
const control = () => screen.getByRole("region", { name: /^Base Ability Scores/ });
const method = (name: string) => within(control()).getByRole("button", { name });
const box = (name: string) => within(control()).getByRole("group", { name });
const chip = (name: string) => within(box(name)).getByRole("button", { name: new RegExp(`^${name} base score`) });
/** A text of each box, by its data attribute: the total, the modifier, the cost of the next point, or the tokens. */
const read = (attribute: string) => NAMES.map((name) => [...box(name).querySelectorAll(`[${attribute}]`)].map((e) => e.textContent).join(" | "));
const totals = () => read("data-total").map((text) => text.replace("Total ", ""));
/** The text of the live region, without the no-break space that marks every second message as new. */
const status = () =>
  within(control())
    .getByRole("status")
    .textContent!.replace(/\u00a0$/, "");
/** The text of the strip, without its buttons. */
const strip = () => control().querySelector("[data-strip] > span")!.textContent;
const built = () => {
  const { abilities } = openBuild().built;
  return ABILITIES.map((a) => abilities[a]);
};

test("Standard Scores is the default: six boxes with the total, the modifier and the race's token", () => {
  open(dwarf());
  expect(screen.getByRole("heading", { name: /^Base Ability Scores, ?Done$/ })).toBeTruthy();
  // The methods in the order of the spec.
  expect(
    within(screen.getByRole("group", { name: "Base Ability Scores" }))
      .getAllByRole("button")
      .map((b) => b.textContent),
  ).toEqual(["Standard Scores", "Standard Roll", "Point Buy", "Manual Entry"]);
  expect(method("Standard Scores").getAttribute("aria-pressed")).toBe("true");
  expect(totals()).toEqual(["15", "14", "15", "12", "10", "8"]);
  expect(read("data-modifier").map((text) => text.replace("modifier ", ""))).toEqual(["+2", "+2", "+2", "+1", "+0", "−1"]);
  // A dwarf with no subrace has only the Con +2 of its race.
  expect(read("data-source-tag")).toEqual(["", "", "+2 Race", "", "", ""]);
  expect(NAMES.map((name) => chip(name).getAttribute("aria-label"))).toEqual(NAMES.map((name, i) => `${name} base score ${[15, 14, 13, 12, 10, 8][i]}`));
  expect(strip()).toBe("Six set scores: 15, 14, 13, 12, 10 and 8. Drag a score, or pick two, to swap them.");
});

test("the box of the key ability of the first class has the Key ability tag, in the place of a token (ORC-488)", () => {
  open(withClasses(dwarf(), [["barbarian", 1]]));
  expect(read("data-key-ability")).toEqual(["Key ability", "", "", "", "", ""]);
  expect(box("Strength").querySelector("[data-tokens]")!.getAttribute("title")).toBe("Barbarian: main ability");
  cleanup();
  // A cleric: its spellcasting ability, Wisdom. The dwarf's +2 Constitution keeps its token.
  open(withClasses(dwarf(), [["cleric", 1]]));
  expect(read("data-key-ability")).toEqual(["", "", "", "", "Key ability", ""]);
  expect(within(box("Wisdom")).getByText("Cleric: main ability")).toBeTruthy();
  expect(read("data-source-tag")[2]).toBe("+2 Race");
});

test("Arrange for Cleric puts the highest scores in the order of the class, and is disabled once they are (ORC-505)", () => {
  open(withClasses(dwarf(), [["cleric", 1]]));
  const arrange = within(control()).getByRole("button", { name: "Arrange for Cleric" });
  expect(arrange.hasAttribute("disabled")).toBe(false);
  fireEvent.click(arrange);
  // Wisdom 15, Constitution 14 (+2 Race), Strength 13, Dexterity 12, Charisma 10, Intelligence 8.
  expect(built()).toEqual([13, 12, 16, 8, 15, 10]);
  expect(status()).toBe("Arranged for Cleric: Wisdom 15, Constitution 14, Strength 13, Dexterity 12, Charisma 10, Intelligence 8.");
  expect(within(control()).getByRole("button", { name: "Arrange for Cleric" }).hasAttribute("disabled")).toBe(true);
  // A swap takes the order away, and the button can arrange again.
  fireEvent.click(chip("Strength"));
  fireEvent.click(chip("Charisma"));
  expect(within(control()).getByRole("button", { name: "Arrange for Cleric" }).hasAttribute("disabled")).toBe(false);
});

test("the Arrange button shows for Standard Scores and Standard Roll only (ORC-505)", () => {
  open(withClasses(dwarf(), [["cleric", 1]]));
  fireEvent.click(method("Standard Roll"));
  expect(within(control()).getByRole("button", { name: "Arrange for Cleric" })).toBeTruthy();
  fireEvent.click(method("Point Buy"));
  expect(within(control()).queryByRole("button", { name: /^Arrange/ })).toBeNull();
  fireEvent.click(method("Manual Entry"));
  expect(within(control()).queryByRole("button", { name: /^Arrange/ })).toBeNull();
});

test("two clicks swap two scores, and a live region says the result; a second click on the same chip puts it down", () => {
  open(dwarf());
  fireEvent.click(chip("Strength"));
  expect(chip("Strength").getAttribute("aria-pressed")).toBe("true");
  expect(status()).toBe("Strength 15 picked up.");
  expect(strip()).toBe("Now pick the score to swap with. Escape puts it down.");
  fireEvent.click(chip("Strength"));
  expect(chip("Strength").getAttribute("aria-pressed")).toBe("false");
  expect(status()).toBe("Strength 15 put down.");

  fireEvent.click(chip("Strength"));
  fireEvent.click(chip("Charisma"));
  expect(built()).toEqual([8, 14, 15, 12, 10, 15]);
  expect(status()).toBe("Strength 8, Charisma 15");
  expect(
    within(control())
      .queryAllByRole("button", { pressed: true })
      .filter((b) => b.dataset.chip),
  ).toEqual([]);
  expect(totals()).toEqual(["8", "14", "15", "12", "10", "15"]);
});

test("every second message of the live region ends with a no-break space, so the same text two times in a row is said again", () => {
  open(dwarf());
  const live = () => within(control()).getByRole("status").textContent;
  const said: (string | null)[] = [];
  for (let i = 0; i < 3; i++) {
    fireEvent.click(chip("Strength"));
    said.push(live());
  }
  expect(said).toEqual(["Strength 15 picked up.", "Strength 15 put down.\u00a0", "Strength 15 picked up."]);
});

test("a drag ends with no drop when the chip loses the pointer capture", () => {
  open(dwarf());
  const pointer = { pointerId: 3, button: 0 };
  fireEvent.pointerDown(chip("Strength"), { ...pointer, clientX: 10, clientY: 10 });
  fireEvent.pointerMove(chip("Strength"), { ...pointer, clientX: 40, clientY: 30 });
  expect(chip("Strength").style.transform).not.toBe("");
  fireEvent.lostPointerCapture(chip("Strength"), pointer);
  expect(chip("Strength").style.transform).toBe("");
  fireEvent.pointerUp(chip("Strength"), { ...pointer, clientX: 40, clientY: 30 });
  expect(built()).toEqual([15, 14, 15, 12, 10, 8]);
});

test("the keyboard: Enter picks a chip up, Escape puts it down, Space on a second chip swaps, and the focus stays there", () => {
  open(dwarf());
  chip("Dexterity").focus();
  // A key press on a button is a click in a browser; jsdom needs the click.
  fireEvent.keyDown(chip("Dexterity"), { key: "Enter" });
  fireEvent.click(chip("Dexterity"));
  expect(chip("Dexterity").getAttribute("aria-pressed")).toBe("true");
  fireEvent.keyDown(chip("Dexterity"), { key: "Escape" });
  expect(chip("Dexterity").getAttribute("aria-pressed")).toBe("false");
  expect(status()).toBe("Dexterity 14 put down.");

  fireEvent.click(chip("Dexterity"));
  const wisdom = chip("Wisdom");
  wisdom.focus();
  fireEvent.click(wisdom);
  expect(built()).toEqual([15, 10, 15, 12, 14, 8]);
  expect(status()).toBe("Dexterity 10, Wisdom 14");
  expect(document.activeElement).toBe(chip("Wisdom"));
  expect(chip("Wisdom").getAttribute("aria-label")).toBe("Wisdom base score 14");
});

test("the methods are one named tab stop; the arrow keys move between them, a press picks one, and a press of the picked one keeps it", async () => {
  open(dwarf());
  const methods = within(screen.getByRole("group", { name: "Base Ability Scores" })).getAllByRole("button");
  expect(methods.map((m) => m.tabIndex)).toEqual([0, -1, -1, -1]);
  methods[0].focus();
  fireEvent.keyDown(methods[0], { key: "ArrowRight" });
  await waitFor(() => expect(document.activeElement).toBe(method("Standard Roll")));
  fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
  await waitFor(() => expect(document.activeElement).toBe(method("Point Buy")));
  fireEvent.click(document.activeElement!);
  expect(method("Point Buy").getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(method("Point Buy"));
  expect(method("Point Buy").getAttribute("aria-pressed")).toBe("true");
  expect(built()).toEqual([8, 8, 10, 8, 8, 8]);
});

test("Point Buy starts at 8s, shows the cost of the next point, and counts points within the old limits", () => {
  open(dwarf());
  fireEvent.click(method("Point Buy"));
  expect(built()).toEqual([8, 8, 10, 8, 8, 8]);
  expect(strip()).toBe("Each score from 8 to 15 costs points. 27 of 27 points left");
  expect(read("data-next-cost")).toEqual(Array(6).fill("next: 1 pt"));
  const decrease = within(box("Strength")).getByRole("button", { name: "Decrease Strength" });
  const increase = within(box("Strength")).getByRole("button", { name: "Increase Strength" });
  expect(decrease.hasAttribute("disabled")).toBe(true);

  for (let i = 0; i < 5; i++) fireEvent.click(increase);
  expect(read("data-next-cost")[0]).toBe("next: 2 pt");
  for (let i = 0; i < 2; i++) fireEvent.click(increase);
  expect(built()[0]).toBe(15);
  expect(strip()).toBe("Each score from 8 to 15 costs points. 18 of 27 points left");
  expect(read("data-next-cost")[0]).toBe("max");
  expect(increase.hasAttribute("disabled")).toBe(true);
  fireEvent.click(decrease);
  expect(strip()).toBe("Each score from 8 to 15 costs points. 20 of 27 points left");
  expect(increase.hasAttribute("disabled")).toBe(false);

  // Clicking the selected method again changes nothing.
  fireEvent.click(method("Point Buy"));
  expect(built()[0]).toBe(14);
});

test("Point Buy shows points spent over 27, from an import", () => {
  // wizard-5's scores cost 29 points.
  const scores = { str: 8, dex: 14, con: 14, int: 15, wis: 12, cha: 10 };
  open({ entity: setBaseScores(engine2014().emptyCharacter(), "point-buy", scores) });
  expect(strip()).toBe("2 points too many of 27");
  expect(within(box("Strength")).getByRole("button", { name: "Increase Strength" }).hasAttribute("disabled")).toBe(true);
});

test("Standard Roll rolls 4d6 for each ability, and Re-roll rolls again; the scores are chips", () => {
  open(dwarf());
  // Every die a 3, then every die a 5.
  vi.spyOn(Math, "random").mockReturnValue(2 / 6);
  fireEvent.click(method("Standard Roll"));
  expect(built()).toEqual([9, 9, 11, 9, 9, 9]);
  expect(chip("Charisma").getAttribute("aria-label")).toBe("Charisma base score 9");
  vi.spyOn(Math, "random").mockReturnValue(4 / 6);
  fireEvent.click(within(control()).getByRole("button", { name: "Re-roll" }));
  expect(built()).toEqual([15, 15, 17, 15, 15, 15]);
});

test("Manual Entry keeps the scores, and writes a typed score from 1 to 30", () => {
  open(dwarf());
  fireEvent.click(chip("Strength"));
  fireEvent.click(chip("Dexterity"));
  fireEvent.click(method("Manual Entry"));
  expect(built()).toEqual([14, 15, 15, 12, 10, 8]);
  expect(strip()).toBe("Type each base score, from 1 to 30.");

  const str = screen.getByLabelText<HTMLInputElement>("Strength base score");
  expect(str.value).toBe("14");
  // A cleared field is not written, and keeps its text.
  fireEvent.change(str, { target: { value: "" } });
  expect(str.value).toBe("");
  expect(built()[0]).toBe(14);
  fireEvent.change(str, { target: { value: "18" } });
  expect(built()[0]).toBe(18);
  expect(totals()[0]).toBe("18");
  fireEvent.change(str, { target: { value: "31" } });
  expect(built()[0]).toBe(18);
  fireEvent.change(screen.getByLabelText("Constitution base score"), { target: { value: "3" } });
  expect(totals()).toEqual(["18", "15", "5", "12", "10", "8"]);

  // Standard Scores puts the standard scores back.
  fireEvent.click(method("Standard Scores"));
  expect(built()).toEqual([15, 14, 15, 12, 10, 8]);
});

test("the half-elf's increases: a section with its source and left mark, a token in the box, and each ability one time", async () => {
  open(ofRace("half-elf"));
  const section = screen.getByRole("region", { name: /^Ability Score Increase: Half-Elf/ });
  const asi = within(section);
  expect(asi.getByRole("heading").textContent).toMatch(/Choose 2$/);
  // The half-elf's Cha +2 is its race's, so Cha is not offered.
  expect(asi.getByRole("button", { name: "Increase Charisma" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(asi.getByRole("button", { name: "Increase Strength" }));
  // The button is busy until the point shows.
  expect(asi.getByRole("button", { busy: true }).getAttribute("aria-label")).toBe("Increase Strength");
  expect(read("data-source-tag")).toEqual(["", "", "", "", "", "+2 Race"]);
  await notBusy();
  expect(read("data-source-tag")).toEqual(["+1 Race", "", "", "", "", "+2 Race"]);
  // The two points go to different abilities, so Strength does not take the second.
  expect(asi.getByRole("button", { name: "Increase Strength" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(asi.getByRole("button", { name: "Increase Dexterity" }));
  // The second point is on its way: it fills the choice, and only its own button stays on.
  expect(asi.getByRole("button", { name: "Increase Dexterity" }).hasAttribute("disabled")).toBe(false);
  expect(asi.getByRole("button", { name: "Increase Intelligence" }).hasAttribute("disabled")).toBe(true);
  await notBusy();
  expect(asi.getByRole("heading").textContent).toMatch(/Done$/);
  expect(asi.getByRole("button", { name: "Increase Intelligence" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(asi.getByRole("button", { name: "Decrease Strength" }));
  await notBusy();
  expect(asi.getByRole("button", { name: "Decrease Strength" }).hasAttribute("disabled")).toBe(true);
  expect(asi.getByRole("button", { name: "Increase Intelligence" }).hasAttribute("disabled")).toBe(false);
  expect(read("data-source-tag")).toEqual(["", "+1 Race", "", "", "", "+2 Race"]);
});

test("a pack race with three points: one ability takes two of them, and not the third (ORC-623)", async () => {
  const shaper = { "~:key": "~:shaper", "~:name": "Shaper", [ABILITY_CHOICE]: { "~:points": 3, "~:each": 2 } };
  await useHomebrew.getState().saveItem(RACE_PACK, TAGGED_RACES, shaper);
  const entity = setBaseScores(engine2014().emptyCharacter(), "standard-scores", STANDARD_SCORES);
  open(withPicks({ entity }, [[["race"], "shaper"]], useHomebrew.getState().content));
  const asi = within(screen.getByRole("region", { name: /^Ability Score Increase: Shaper/ }));
  const plus = (name: string) => asi.getByRole("button", { name: `Increase ${name}` });
  expect(asi.getByRole("heading").textContent).toMatch(/Choose 3$/);
  for (const name of ["Strength", "Strength"]) {
    fireEvent.click(plus(name));
    await notBusy();
  }
  expect(plus("Strength").hasAttribute("disabled")).toBe(true);
  expect(plus("Dexterity").hasAttribute("disabled")).toBe(false);
  fireEvent.click(plus("Dexterity"));
  await notBusy();
  expect(asi.getByRole("heading").textContent).toMatch(/Done$/);
  expect(read("data-source-tag")).toEqual(["+2 Race", "+1 Race", "", "", "", ""]);
});

test("a plus that would take a total over 20 is disabled", () => {
  const scores = { str: 20, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  open({ entity: setBaseScores(ofRace("half-elf").entity, "manual-entry", scores) });
  const asi = within(screen.getByRole("region", { name: /^Ability Score Increase: Half-Elf/ }));
  expect(asi.getByRole("button", { name: "Increase Strength" }).hasAttribute("disabled")).toBe(true);
  expect(asi.getByRole("button", { name: "Increase Dexterity" }).hasAttribute("disabled")).toBe(false);
});

test("an Ability Score Improvement of a class level is a section with the class and the level; more than two sources fold", () => {
  // fighter-20 has six improvements, the human's +1 and an Amulet of Health.
  open(strictCharacter("fighter-20"));
  expect(screen.getAllByRole("heading", { name: /^Ability Score Improvement: Fighter \d+/ }).map((h) => h.textContent?.replace(/Done$/, ""))).toEqual([
    "Ability Score Improvement: Fighter 4,",
    "Ability Score Improvement: Fighter 8,",
    "Ability Score Improvement: Fighter 12,",
    "Ability Score Improvement: Fighter 14,",
    "Ability Score Improvement: Fighter 16,",
    "Ability Score Improvement: Fighter 19,",
  ]);
  // Con: +1 Race, +3 Improvement and +2 Item (the amulet): two tokens, the second the sum of the rest.
  const con = box("Constitution");
  expect([...con.querySelectorAll("[data-source-tag]")].map((t) => t.textContent)).toEqual(["+1 Race", "+5 more"]);
  expect(con.querySelector("[data-tokens]")!.getAttribute("title")).toBe("+1 Race, +3 Improvement, +2 Item");
  expect(con.querySelector("[data-tokens] .sr-only")!.textContent).toBe("+1 Race, +3 Improvement, +2 Item");
});
