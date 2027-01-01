// The sheet of a character in the form of a creature (ORC-659, docs/design/wild-shape.md "The mark", "The Hit Points box in a
// form", "The form in Conditions and statuses" and "Casting"). sheet-form.test.ts has the tests of the values.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { expect, test } from "vitest";
import type { SavedCharacter } from "../engine/character-2014.ts";
import { conditionsChange } from "../engine/conditions.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { type Sheet, sheetOf } from "../engine/sheet.ts";
import { sheetInForm, turnBackChange } from "../engine/sheet-form.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { inForm } from "../engine/test-form.ts";
import { applied, withPlay } from "../engine/test-play.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { asPhone } from "./test-phone.ts";
import { playMocks, sheetTestHooks } from "./test-sheet.ts";

sheetTestHooks();
const monsters = loadMonsters();

const druid = (level = 5) => buildCharacter([["druid", level]]);
async function renderSheet(of: () => SavedCharacter, play: Partial<SheetPlay> = {}): Promise<Sheet> {
  await monsters;
  const sheet = sheetInForm(sheetOf(of()));
  render(<CharacterSheet sheet={sheet} play={{ ...playMocks(), ...play }} />);
  return sheet;
}
const marks = () => document.querySelectorAll("[data-form-mark]").length;
const popup = () => [...document.querySelectorAll(".ui-tooltip p")].map((line) => line.textContent);
const point = (element: HTMLElement) => fireEvent.pointerEnter(element, { pointerType: "mouse" });

test("given Stealth +2 and a Wolf with +4, when the player points at the number, then the popup gives the normal value", async () => {
  const sheet = await renderSheet(() => inForm(druid(), "wolf"));
  const normal = sheet.form!.normal.skills.find(({ key }) => key === "stealth")!.bonus;
  const number = screen.getByRole("button", { name: `Stealth +4. Value modified by Wild Shape. Normal Value: +${normal}` });
  expect(number.textContent).toBe("+4");
  expect(screen.getByRole("button", { name: "Speed 40 ft. Value modified by Wild Shape. Normal Value: 30 ft." })).toBeTruthy();
  expect(number.querySelector("[data-form-mark]")).not.toBeNull();
  point(number);
  expect(popup()).toEqual(["Value modified by Wild Shape", `Normal Value: +${normal}`]);
  fireEvent.scroll(window);
  expect(popup()).toEqual([]);
  // A number that is the same has no mark, and is no button.
  expect(screen.queryByRole("button", { name: /^Arcana/ })).toBeNull();
});

test("a number in a control keeps the click of the control, and the two lines are in its description", async () => {
  await renderSheet(() => inForm(druid(), "brown-bear"));
  const strength = screen.getByRole("button", { name: /^Strength/, description: /Value modified by Wild Shape ?Normal Value: / });
  point(strength);
  expect(popup()).toHaveLength(2);
  fireEvent.click(strength);
  expect(popup()).toEqual([]);
  expect(strength.getAttribute("aria-pressed")).toBe("true");
  const hitDice = screen.getByRole("button", { name: /^Hit dice/, description: /Normal Value: 5 \/ 5 d8/ });
  expect(hitDice.querySelector("[data-form-mark]")).not.toBeNull();
  const ac = screen.getByRole("button", { name: "Armor class, 11", description: /Normal Value: / });
  expect(ac.querySelector("[data-form-mark][data-large]")).not.toBeNull();
});

test("with no form, the sheet has no mark, no token of a form and no normal hit points", async () => {
  await renderSheet(druid);
  expect(marks()).toBe(0);
  expect(screen.queryByText("Normal HP")).toBeNull();
  expect(screen.queryByRole("button", { name: "Turn back" })).toBeNull();
  expect(screen.queryByText("No casting in this form")).toBeNull();
});

test("given Restrained, then the speed of the Wolf is 0 with the red cause and no mark", async () => {
  await renderSheet(() => applied(inForm(druid(), "wolf"), conditionsChange({ kind: "add", condition: "restrained" })).character);
  const speed = screen.getByRole("group", { name: "Speed" });
  expect(speed.textContent).toContain("0 ft.");
  expect(within(speed).getByText("Restrained")).toBeTruthy();
  expect(speed.querySelector("[data-form-mark]")).toBeNull();
});

test("the Hit Points box has the hit points of the form, and the normal ones as text", async () => {
  await renderSheet(() => withPlay(inForm(druid(), "wolf"), { currentHp: 20 }));
  expect(screen.getByRole("button", { name: "Hit points, 11 of 11" }).textContent).toBe("11 / 11");
  expect(screen.getByRole("group", { name: "Normal HP" }).textContent).toMatch(/^20 \/ \d+$/);
});

test("the form is the first token, and Turn back gives the focus to Add condition", async () => {
  await monsters;
  const wolf = withPlay(inForm(druid(), "wolf"), { concentration: "moonbeam" });
  const TheSheet = () => {
    const [character, setCharacter] = useState(wolf);
    const onTurnBack = () => setCharacter(applied(character, turnBackChange).character);
    return <CharacterSheet sheet={sheetInForm(sheetOf(character))} play={{ ...playMocks(), onTurnBack }} />;
  };
  render(<TheSheet />);
  const box = screen.getByRole("group", { name: "Conditions and statuses" });
  const tokens = [...box.querySelectorAll<HTMLElement>(".ui-token")];
  expect(tokens[0]?.textContent).toContain("Wild Shape - Wolf");
  expect(tokens[1]?.textContent).toContain("Moonbeam");
  fireEvent.click(within(tokens[0]!).getByRole("button", { name: "Turn back" }));
  expect(box.querySelectorAll(".ui-token")).toHaveLength(1);
  await waitFor(() => expect(document.activeElement).toBe(within(box).getByRole("button", { name: "Add condition" })));
});

test("an end of the form without Turn back of the token leaves the focus", async () => {
  await monsters;
  const sheetFor = (character: SavedCharacter) => <CharacterSheet sheet={sheetInForm(sheetOf(character))} play={playMocks()} />;
  const { rerender } = render(sheetFor(inForm(druid(), "wolf")));
  rerender(sheetFor(druid()));
  expect(document.activeElement).toBe(document.body);
});

test("the Spellcasting box says that the druid cannot cast before level 18, and the slots still work", async () => {
  const sheet = await renderSheet(() => inForm(druid(), "wolf"));
  const box = screen.getByRole("group", { name: "Spellcasting" });
  expect(within(box).getByText("No casting in this form")).toBeTruthy();
  expect(sheet.form?.noCasting).toBe("You cannot cast spells in Wild Shape before druid level 18.");
  cleanup();
  await renderSheet(() => inForm(druid(18), "wolf"));
  expect(screen.queryByText("No casting in this form")).toBeNull();
});

test("the senses of the form that are not darkvision have a row", async () => {
  await renderSheet(() => inForm(druid(8), "giant-bat"));
  expect(screen.getByText("Blindsight").closest("div")?.textContent).toContain("60 ft.");
});

test("on a phone the token and the normal hit points are on the Stats tab", async () => {
  asPhone();
  await renderSheet(() => inForm(druid(), "wolf"), { onTurnBack: () => {} });
  expect(screen.getByText("Normal HP")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Turn back" })).toBeTruthy();
});
