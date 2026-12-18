import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { editor, type ItemRecord, NOT_IN_CONTENT } from "./fields.tsx";
import { MapPicker, withOthers } from "./picker-fields.tsx";

afterEach(cleanup);

const ITEMS = [{ key: "wizard", name: "Wizard" }];

test("a stored key that no item has gets the title of the key and the note, and keeps its key (ORC-512)", () => {
  expect(withOthers(ITEMS, ["wizard", "shape-water", "shape-water"])).toEqual([
    { key: "wizard", name: "Wizard" },
    { key: "shape-water", name: "Shape Water", note: NOT_IN_CONTENT },
  ]);
});

test("the token of a stored key that no item has shows the title of the key, then the note", () => {
  const record: ItemRecord = { "~:spell-lists": { "~:wizard": true, "~:shape-water": true } };
  render(<MapPicker edit={editor(record, () => {})} path={["spell-lists"]} items={ITEMS} picker={{ add: "Add a class", others: true }} />);
  // The user sees the two titles in order, and the note once, after the title of the stored key.
  const wizard = screen.getByText("Wizard");
  const title = screen.getByText("Shape Water");
  const [note] = screen.getAllByText(NOT_IN_CONTENT);
  expect(screen.getAllByText(NOT_IN_CONTENT)).toHaveLength(1);
  expect(wizard.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(title.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // The X of each token has the title of its key in its name.
  expect(screen.getAllByRole("button", { name: /^Remove / })).toEqual([
    screen.getByRole("button", { name: "Remove Wizard" }),
    screen.getByRole("button", { name: "Remove Shape Water" }),
  ]);
});
