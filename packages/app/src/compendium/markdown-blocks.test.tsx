import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, test } from "vitest";
import type { StoredMap } from "../engine/engine-2014.ts";
import { EntryText } from "./EntryText.tsx";
import { isMarkdown, markdownBlocks } from "./markdown-blocks.ts";

afterEach(cleanup);

test("paragraphs, headings, lists, tables and leads are blocks", () => {
  const text = [
    "First paragraph.",
    "",
    "Second one:",
    "- One",
    "- Two",
    "",
    "### Ki Save",
    "",
    "**Ki save DC =** 8 + your proficiency bonus",
    "**Range.** 30 feet",
    "",
    "| Level | Spells |",
    "| --- | :---: |",
    "| 3rd | _[[spells:hold-person|hold person]]_, [[spells:web|web]] |",
    "| 5th |",
  ].join("\n");
  expect(markdownBlocks(text)).toEqual([
    "First paragraph.",
    "Second one:",
    { list: ["One", "Two"] },
    { heading: "Ki Save" },
    { lead: "Ki save DC =", text: "8 + your proficiency bonus" },
    { lead: "Range.", text: "30 feet" },
    {
      table: {
        columns: ["Level", "Spells"],
        rows: [
          ["3rd", "_[[spells:hold-person|hold person]]_, [[spells:web|web]]"],
          ["5th", ""],
        ],
      },
    },
  ]);
});

test("a text with no mark of Markdown is plain, also with line breaks and with the characters of the marks in its words", () => {
  for (const text of ["", "You gain a +2 bonus.", "One line\nand the next", "Use snake_case_words", "Pick #1 or a | b", "2 * 3 - 1", "Roll [[1d20]]"])
    expect(isMarkdown(text), text).toBe(false);
  for (const text of ["a\n\nb", "### A", "**Lead.** b", "- a", "| a | b |", "Cast [[spells:web|web]]", "Cast _web_ now"])
    expect(isMarkdown(text), text).toBe(true);
});

/** Each text of the features of the 2014 content, with its record. */
function featureTexts(): [name: string, text: string][] {
  const content = JSON.parse(readFileSync(join(import.meta.dirname, "../../../engine/content/srd51.json"), "utf8")) as StoredMap;
  const found: [string, string][] = [];
  const walk = (value: unknown, path: string) => {
    if (Array.isArray(value)) for (const item of value) walk(item, path);
    else if (value !== null && typeof value === "object") {
      const { name = "", text } = value as { name?: string; text?: unknown };
      if (typeof text === "string") found.push([`${path}/${name}`, text]);
      for (const [key, part] of Object.entries(value)) if (key !== "blocks") walk(part, `${path}/${name}`);
    }
  };
  for (const list of ["classes", "subclasses", "races", "subraces", "backgrounds", "feats"]) walk(content[list], list);
  return found;
}

describe("the texts of srd51.json", () => {
  const texts = featureTexts();

  test("each feature text is drawn with no mark of Markdown left", () => {
    expect(texts.length).toBeGreaterThan(250);
    const left = texts.flatMap(([name, text]) => {
      const { container, unmount } = render(<MemoryRouter>{isMarkdown(text) ? <EntryText blocks={markdownBlocks(text)} /> : text}</MemoryRouter>);
      const drawn = container.textContent ?? "";
      unmount();
      return /[#|]|\*\*|\[\[|\]\]|(?<!\w)_|_(?!\w)|^- /m.test(drawn) ? [`${name}: ${drawn.slice(0, 80)}`] : [];
    });
    expect(left).toEqual([]);
  });

  test("each word of a text is in its blocks", () => {
    const words = (text: string) => text.replace(/\[\[[^|\]]+\|/g, "").match(/[\p{L}\d]+/gu) ?? [];
    const strings = (value: unknown): string[] =>
      typeof value === "string" ? [value] : value !== null && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
    for (const [name, text] of texts) expect(strings(markdownBlocks(text)).flatMap(words), name).toEqual(words(text));
  });
});
