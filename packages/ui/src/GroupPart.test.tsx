import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { GroupPart } from "./GroupPart.tsx";
import { LetterMark } from "./LetterMark.tsx";

afterEach(cleanup);

test("a group part is a group named by its heading, with its children", () => {
  render(
    <GroupPart heading="Ways to brew">
      <p>Steep</p>
      <p>Pour</p>
    </GroupPart>,
  );
  const group = screen.getByRole("group", { name: "Ways to brew" });
  expect(group.textContent).toBe("Ways to brewSteepPour");
});

test("a letter mark reads as its label, not its letters, and shows the label on hover", () => {
  render(
    <p>
      Whistle <LetterMark letter="QS" label="Quick step" />
    </p>,
  );
  const mark = screen.getByRole("img", { name: "Quick step" });
  expect(mark.title).toBe("Quick step");
  expect(mark.textContent).toBe("QS");
});
