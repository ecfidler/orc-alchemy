import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { iconRows, PIXEL_ICON_NAMES } from "./Icon.tsx";
import { Sticker } from "./Sticker.tsx";
import { ACCENT_COLORS } from "./tape-style.ts";

afterEach(cleanup);

const draw = (sticker: React.ReactElement) => render(sticker).container.querySelector("svg")!;

test("a sticker is decoration, with the sticker color and the outline of its accent color", () => {
  const svg = draw(<Sticker icon="paw" color="pink" size={72} turn={7} className="absolute" />);
  expect([svg.getAttribute("aria-hidden"), svg.getAttribute("width"), svg.getAttribute("height"), svg.style.rotate, svg.getAttribute("class")]).toEqual([
    "true",
    "72",
    "72",
    "7deg",
    "ui-sticker absolute",
  ]);
  expect(svg.style.getPropertyValue("--sticker")).toBe(ACCENT_COLORS.pink.sticker);
  expect(svg.style.getPropertyValue("--sticker-outline")).toBe(ACCENT_COLORS.pink.outline);
});

test("the outline and the white edge fill the holes of the icon, and the icon keeps them", () => {
  // Rows 3 to 6 of the magnifying glass have the hole of its lens, from pixel 3 to pixel 8.
  const row = 6;
  expect(iconRows("magnifier")[row]).toBe(".##......##.....");
  const svg = draw(<Sticker icon="magnifier" color="gray" />);
  const [paper, outline] = svg.querySelectorAll("path");
  expect(outline.getAttribute("d")).toContain(`M1 ${row}h10v1h-10z`);
  expect(paper.getAttribute("d")).toBe(outline.getAttribute("d"));
  expect(svg.querySelector(".ui-sticker-shape")!.getAttribute("d")).toContain(`M1 ${row}h2v1h-2zM9 ${row}h2v1h-2z`);
});

test("each icon has 16 rows of 16 pixels", () => {
  const wrong = PIXEL_ICON_NAMES.filter((name) => iconRows(name).length !== 16 || iconRows(name).some((row) => !/^[#+o.]{16}$/.test(row)));
  expect(wrong).toEqual([]);
});
