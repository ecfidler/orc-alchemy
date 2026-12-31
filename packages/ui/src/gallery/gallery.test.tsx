import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import * as ui from "../index.ts";
import { GALLERY_SECTIONS, Gallery } from "./Gallery.tsx";
import { ROLE_TOKENS } from "./theme.tsx";

afterEach(cleanup);

// A component of the package with no section, and the reason.
const NO_SECTION: Record<string, string> = {
  Shell: "The app puts the gallery page in its Shell, so the page shows it.",
  ShellMargin: "It has no look: it puts a part of a page in the rail of the Shell.",
};

// A component is an export with a name in PascalCase. The constants are in capitals, and the hooks and helpers start in lower case.
const components = Object.keys(ui).filter((name) => /^[A-Z][A-Za-z]*[a-z][A-Za-z]*$/.test(name));
const shown = GALLERY_SECTIONS.flatMap((section) => section.shows);

test("each component of the package has a gallery section, or a reason for none", () => {
  expect(components.length).toBeGreaterThan(40);
  expect(components.filter((name) => !shown.includes(name) && !(name in NO_SECTION))).toEqual([]);
});

test("a section names only exports of the package, and no export has both a section and a reason for none", () => {
  expect(shown.filter((name) => !components.includes(name))).toEqual([]);
  expect(Object.keys(NO_SECTION).filter((name) => shown.includes(name) || !components.includes(name))).toEqual([]);
});

test("each section has its own link target", () => {
  const ids = GALLERY_SECTIONS.map((section) => section.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.filter((id) => !/^[a-z][a-z0-9-]*$/.test(id))).toEqual([]);
});

test("the page shows a heading and a link for each section", () => {
  render(<Gallery />);
  // One query for each role: a getByRole for each section takes more than the test timeout on the full page in CI.
  const headings = new Map(screen.getAllByRole("heading", { level: 2 }).map((h) => [h.textContent, h.id]));
  const links = new Map(screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]));
  for (const { id, title } of GALLERY_SECTIONS) {
    expect(headings.get(title)).toBe(id);
    expect(links.get(title)).toBe(`#${id}`);
  }
});

test("the swatches are the role tokens of theme.css", () => {
  const css = readFileSync(join(import.meta.dirname, "../../theme.css"), "utf8");
  expect([...css.matchAll(/^\s*--color-([a-z-]+): var\(--\1\);/gm)].map((match) => match[1])).toEqual([...ROLE_TOKENS]);
});

// The package has no 5e words (docs/design/theme.md, "The shared UI package"), and the sample data of the gallery is no exception.
test("the gallery has no 5e words", () => {
  render(<Gallery />);
  expect(document.body.textContent).not.toMatch(/\b(spells?|wizard|fighter|cleric|warlock|rogue|dwarf|elf|strength|dexterity|hit points?|armor class)\b/i);
});
