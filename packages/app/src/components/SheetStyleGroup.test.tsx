// Sheet style in the Description step (ORC-651, docs/design/notebook.md "Sheet style in the builder").
import "fake-indexeddb/auto";
import { type AccentColor, type TapePattern, tapeStyle } from "@orc-alchemy/ui";
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { characterStyle, styleChoice } from "../engine/sheet-style.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { useCharacter } from "../state/character.ts";
import { TAPE_KEY } from "../state/notebook-preferences.ts";
import { openStep, resetBuilder } from "./test-builder.tsx";

beforeAll(() => loadEngine2014());
afterEach(async () => {
  await resetBuilder();
  localStorage.clear();
});

const druid = () => buildCharacter([["druid", 1]]);

const entity = () => useCharacter.getState().entity!;
const group = () => within(screen.getByRole("group", { name: "Sheet style" }));
const texts = () =>
  group()
    .getAllByRole("button")
    .map((button) => button.textContent);
const sample = () => screen.getByRole("group", { name: "Sheet style" }).querySelector<HTMLElement>("[data-sheet-sample]")!;
const tape = () => sample().style.getPropertyValue("--tape");
const openPicker = async (label: string) => {
  fireEvent.click(group().getByRole("button", { name: new RegExp(`^${label}`) }));
  return within(await screen.findByRole("dialog", { name: label }));
};
async function pick(label: string, option: string) {
  fireEvent.click((await openPicker(label)).getByRole("radio", { name: option }));
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

test("the three buttons say Default with no choice made, and the sample has the style of the class", () => {
  openStep("Description", druid());
  expect(
    group()
      .getAllByRole("button")
      .map((button) =>
        button
          .getAttribute("aria-labelledby")!
          .split(" ")
          .map((id) => document.getElementById(id)!.textContent),
      ),
  ).toEqual([
    ["Tape pattern", "Default"],
    ["Accent color", "Default"],
    ["Sticker icon", "Default"],
  ]);
  expect(sample().querySelector("[data-sticker]")!.getAttribute("data-sticker")).toBe("leaf");
});

test("a pick closes the popup, and shows on the button, in the sample and on the sheet; Default follows the class again", async () => {
  const drawing = (pattern: TapePattern, color: AccentColor) => (tapeStyle(pattern, color) as Record<string, string>)["--tape"];
  openStep("Description", druid());
  const leaves = tape();
  expect(leaves).toBe(drawing("leaves", "green"));
  await pick("Tape pattern", "Stars");
  const stars = tape();
  expect(stars).toBe(drawing("stars", "green"));
  await pick("Accent color", "Pink");
  await pick("Sticker icon", "Paw");
  expect(texts()).toEqual(["Stars", "Pink", "Paw"]);
  expect(tape()).toBe(drawing("stars", "pink"));
  expect(sample().querySelector("[data-sticker]")!.getAttribute("data-sticker")).toBe("paw");
  expect(characterStyle(entity())).toEqual({ pattern: "stars", color: "pink", icon: "paw" });

  await pick("Accent color", "Default");
  expect(texts()).toEqual(["Stars", "Default", "Paw"]);
  expect(styleChoice(entity())).toEqual({ pattern: "stars", icon: "paw" });
  expect(characterStyle(entity()).color).toBe("green");
  expect(tape()).toBe(stars);
  await pick("Tape pattern", "Default");
  expect(tape()).toBe(leaves);
});

test("the patterns and the icons are in the accent color of now, and Default has the picture of the class", async () => {
  openStep("Description", druid());
  await pick("Accent color", "Blue");
  const icons = await openPicker("Sticker icon");
  const stickers = [...icons.getByRole("radiogroup").querySelectorAll<SVGElement>("[data-sticker]")];
  expect(stickers).toHaveLength(80);
  expect(stickers[0].dataset.sticker).toBe("leaf");
  expect(new Set(stickers.map((sticker) => sticker.style.getPropertyValue("--sticker")))).toEqual(new Set(["#8ea2fa"]));
  expect(["Classes", "Major arcana", "Miscellaneous"].map((name) => within(icons.getByRole("group", { name })).getAllByRole("radio").length)).toEqual([
    12, 22, 45,
  ]);
});

test("the sample shows the photo of a character with an image link, and its tape also while the tape is off", async () => {
  localStorage.setItem(TAPE_KEY, "off");
  openStep("Description", druid());
  expect(sample().querySelector("figure")).toBeNull();
  await resetBuilder();
  const { NEW_PLAY, setValue } = engine2014();
  const withPhoto = setValue(setValue(druid().entity, "name", "Mira of the Vale"), "details", {
    imageUrl: "https://example.com/mira.png",
  });
  openStep("Description", { entity: withPhoto, play: NEW_PLAY });
  const figure = sample().querySelector("figure")!;
  fireEvent.load(figure.querySelector("img")!);
  expect(figure.hidden).toBe(false);
  expect(figure.textContent).toBe("Mira");
  expect(sample().querySelectorAll(".ui-tape")).toHaveLength(2);
});
