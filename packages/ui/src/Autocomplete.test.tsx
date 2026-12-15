import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import { Autocomplete } from "./Autocomplete.tsx";
import { pickOption } from "./testing/index.ts";

afterEach(cleanup);

function Folder() {
  const [value, setValue] = useState("");
  return (
    <label>
      Folder <Autocomplete value={value} onValueChange={setValue} suggestions={["Archive", "Arcade", "Notes"]} placeholder="Inbox" />
    </label>
  );
}

test("an autocomplete takes any text, and suggests the matching texts", async () => {
  render(<Folder />);
  const field = screen.getByRole("combobox", { name: "Folder" }) as HTMLInputElement;
  expect([field.className, field.placeholder]).toEqual(["ui-combobox", "Inbox"]);
  fireEvent.change(field, { target: { value: "Drafts" } });
  expect(field.value).toBe("Drafts");
  field.focus();
  fireEvent.keyDown(field, { key: "ArrowDown" });
  fireEvent.change(field, { target: { value: "Arc" } });
  await waitFor(() => expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Archive", "Arcade"]));
  fireEvent.keyDown(field, { key: "Escape" });
  await pickOption(field, "Notes");
  expect(field.value).toBe("Notes");
});

test("with openOnClick, a click shows each suggestion when the text is one of them, and typed text filters (ORC-489)", async () => {
  function Pack() {
    const [value, setValue] = useState("Notes");
    return (
      <label>
        Pack <Autocomplete value={value} onValueChange={setValue} suggestions={["Archive", "Arcade", "Notes"]} openOnClick />
      </label>
    );
  }
  render(<Pack />);
  const field = screen.getByRole("combobox", { name: "Pack" }) as HTMLInputElement;
  const options = () => screen.getAllByRole("option").map((o) => o.textContent);
  field.focus();
  fireEvent.pointerDown(field);
  fireEvent.mouseDown(field);
  fireEvent.click(field);
  await waitFor(() => expect(options()).toEqual(["Archive", "Arcade", "Notes"]));
  fireEvent.change(field, { target: { value: "arc" } });
  await waitFor(() => expect(options()).toEqual(["Archive", "Arcade"]));
});
