import { Shell } from "@orc-alchemy/ui";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { TAPE_KEY } from "../state/notebook-preferences.ts";
import { SheetPhoto } from "./SheetPhoto.tsx";
import { sheet } from "./test-sheet.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** The photo in the rail of the shell, after its image loads or fails to load. */
function photoOf(change: { name?: string | null; portrait?: string | null }, image: "load" | "error" = "load") {
  render(
    <Shell width="full" logo={null} nav={null}>
      <SheetPhoto sheet={{ ...sheet, portrait: "https://example.com/portrait.png", ...change }} />
    </Shell>,
  );
  const photo = screen.getByRole("complementary").querySelector("figure");
  if (photo) fireEvent[image](photo.querySelector("img")!);
  return photo;
}

test("a character with an image link has a taped photo in the rail, with the first word of its name", () => {
  const photo = photoOf({ name: " Brannor Ironfist" })!;
  expect(photo.querySelector("img")!.getAttribute("src")).toBe("https://example.com/portrait.png");
  expect(photo.textContent).toBe("Brannor");
  expect(photo.querySelector(".ui-tape")).toBeTruthy();
});

test("a character with no name has no text under the photo, and one with no image link has no photo", () => {
  expect(photoOf({ name: null })!.textContent).toBe("");
  cleanup();
  expect(photoOf({ portrait: null })).toBeNull();
});

test("a link that does not load gives no photo", () => {
  expect(photoOf({})!.hidden).toBe(false);
  cleanup();
  expect(photoOf({}, "error")!.hidden).toBe(true);
});

test("the photo has no tape while the tape is turned off in Preferences", () => {
  localStorage.setItem(TAPE_KEY, "off");
  expect(photoOf({})!.querySelector(".ui-tape")).toBeNull();
});
