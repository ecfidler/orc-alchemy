import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SheetLineText } from "./SheetLine.tsx";

afterEach(cleanup);

test("the line keeps the space of its longest text while it is empty, and the text does not change the space (ORC-638)", () => {
  const reserve = "On the sheet: a long text";
  const { container, rerender } = render(<SheetLineText id="line" line={{ text: undefined, reserve }} />);
  const line = container.querySelector("#line");
  // The invisible copy of the longest text comes from this attribute. It is no text of the page.
  expect([line?.textContent, line?.getAttribute("data-reserve")]).toEqual(["", reserve]);
  rerender(<SheetLineText id="line" line={{ text: "On the sheet: 40 ft.", reserve }} />);
  expect(screen.getByText("On the sheet: 40 ft.").parentElement).toBe(line);
  expect(line?.getAttribute("data-reserve")).toBe(reserve);
});
