import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { deathSaveRules } from "../engine/conditions.ts";
import { loadEngine } from "../engine/engine.ts";
import type { DeathSaves } from "../engine/engine-2014.ts";
import { DeathSavesBox } from "./DeathSavesBox.tsx";

beforeAll(() => loadEngine());
afterEach(cleanup);

/** The box with its own state, as the sheet page gives it, and a spy on each change. */
function Changing({ start, onChange }: { start: DeathSaves; onChange: (saves: DeathSaves) => void }) {
  const [saves, setSaves] = useState(start);
  return (
    <DeathSavesBox
      saves={saves}
      onChange={(next) => {
        onChange(next);
        setSaves(next);
      }}
    />
  );
}

const box = () => screen.getByRole("group", { name: /^Death saves/ });
const successes = () => screen.getByRole("slider", { name: "Death save successes" });
const failures = () => screen.getByRole("slider", { name: "Death save failures" });
const dead = () => screen.getByRole("button", { name: "Dead" });

test("without onChange the box shows the counts and takes no clicks, as before", () => {
  render(<DeathSavesBox saves={{ successes: 3, failures: 2 }} />);
  expect(screen.getByRole("img", { name: "Successes: 3 of 3" })).toBeTruthy();
  expect(screen.getByRole("img", { name: "Failures: 2 of 3" })).toBeTruthy();
  expect(screen.queryByRole("slider")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByText("Dead")).toBeNull();
});

test("without onChange, three failures or exhaustion level 6 show the text Dead in the place of the failure circles, as the play sheet", () => {
  for (const props of [{ saves: { successes: 0, failures: 3 } }, { saves: { successes: 1, failures: 1 }, deadOfExhaustion: true }]) {
    render(<DeathSavesBox {...props} />);
    expect(document.querySelector("[data-dead-text]")?.textContent).toBe("Dead");
    expect(screen.queryByRole("img", { name: /^Failures/ })).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    cleanup();
  }
});

test("each group is a slider with its state; a click and the arrow keys change it by one", () => {
  const onChange = vi.fn();
  render(<Changing start={{ successes: 0, failures: 2 }} onChange={onChange} />);
  expect(box()).toBeTruthy();
  expect(successes().getAttribute("aria-valuetext")).toBe("0 of 3");
  expect(failures().getAttribute("aria-valuetext")).toBe("2 of 3");
  expect(successes().tabIndex).toBe(0);
  fireEvent.click(successes().children[2]!);
  fireEvent.keyDown(successes(), { key: "ArrowUp" });
  fireEvent.keyDown(failures(), { key: "ArrowLeft" });
  fireEvent.keyDown(failures(), { key: "ArrowDown" });
  fireEvent.keyDown(failures(), { key: "ArrowDown" });
  expect(onChange.mock.calls).toEqual([
    [{ successes: 1, failures: 2 }],
    [{ successes: 2, failures: 2 }],
    [{ successes: 2, failures: 1 }],
    [{ successes: 2, failures: 0 }],
  ]);
});

test("three successes show the tag Stable, which is in the name of the box", () => {
  const { rerender } = render(<DeathSavesBox saves={{ successes: 2, failures: 1 }} onChange={() => {}} />);
  expect(box().getAttribute("aria-labelledby")).not.toContain(" ");
  // The tag keeps its space and is hidden.
  expect(screen.getByText("Stable").getAttribute("aria-hidden")).toBe("true");
  expect(screen.getByText("Stable").className).toContain("invisible");
  rerender(<DeathSavesBox saves={{ successes: 3, failures: 1 }} onChange={() => {}} />);
  expect(screen.getByText("Stable").className).not.toContain("invisible");
  expect(screen.getByRole("group", { name: "Death saves Stable" })).toBeTruthy();
});

test("three failures show the button Dead in the place of the failure circles; its popup gives the cause and clears one failure (ORC-486)", async () => {
  const onChange = vi.fn();
  render(<Changing start={{ successes: 3, failures: 2 }} onChange={onChange} />);
  expect(screen.queryByRole("button", { name: "Dead" })).toBeNull();
  fireEvent.keyDown(failures(), { key: "ArrowRight" });
  // Dead, and no Stable tag beside the label.
  expect(screen.getByRole("group", { name: "Death saves Dead" })).toBeTruthy();
  expect(screen.getByText("Stable").className).toContain("invisible");
  expect(screen.queryByRole("slider", { name: "Death save failures" })).toBeNull();
  expect(dead().tabIndex).toBe(0);
  expect(dead().getAttribute("aria-describedby")).toBeTruthy();
  expect(document.getElementById(dead().getAttribute("aria-describedby")!)!.textContent).toBe("Death save failures, 3 of 3.");
  fireEvent.click(dead());
  const popup = await screen.findByRole("dialog", { name: "Dead" });
  expect(within(popup).getByText("Three failed death saves.")).toBeTruthy();
  // The click opens the popup and changes nothing.
  expect(onChange.mock.calls.at(-1)).toEqual([{ successes: 3, failures: 3 }]);
  fireEvent.click(within(popup).getByRole("button", { name: "Undo one failure" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(failures().getAttribute("aria-valuetext")).toBe("2 of 3");
  expect(screen.queryByRole("button", { name: "Dead" })).toBeNull();
  expect(onChange.mock.calls.at(-1)).toEqual([{ successes: 3, failures: 2 }]);
});

test("Left and Down on the Dead button clear one failure; Right and Up do nothing", () => {
  const onChange = vi.fn();
  render(<DeathSavesBox saves={{ successes: 0, failures: 3 }} onChange={onChange} />);
  fireEvent.keyDown(dead(), { key: "ArrowRight" });
  fireEvent.keyDown(dead(), { key: "ArrowUp" });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.keyDown(dead(), { key: "ArrowLeft" });
  fireEvent.keyDown(dead(), { key: "ArrowDown" });
  expect(onChange.mock.calls).toEqual([[{ successes: 0, failures: 2 }], [{ successes: 0, failures: 2 }]]);
});

test("the focus goes with the failures: from the circles to Dead, and back, also from Undo one failure", async () => {
  render(<Changing start={{ successes: 0, failures: 2 }} onChange={() => {}} />);
  failures().focus();
  fireEvent.keyDown(failures(), { key: "ArrowRight" });
  expect(document.activeElement).toBe(dead());
  fireEvent.keyDown(dead(), { key: "ArrowLeft" });
  expect(document.activeElement).toBe(failures());
  fireEvent.keyDown(failures(), { key: "ArrowRight" });
  fireEvent.click(dead());
  const popup = await screen.findByRole("dialog", { name: "Dead" });
  fireEvent.click(within(popup).getByRole("button", { name: "Undo one failure" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(failures()));
});

test("a change from outside the box does not take the focus", () => {
  const { rerender } = render(<DeathSavesBox saves={{ successes: 0, failures: 0 }} onChange={() => {}} />);
  successes().focus();
  rerender(<DeathSavesBox saves={{ successes: 0, failures: 3 }} onChange={() => {}} />);
  expect(document.activeElement).toBe(successes());
});

test("at exhaustion level 6 the button Dead takes the place of the failure circles; its popup gives the cause and has no undo; the counts stay (ORC-486)", async () => {
  const onChange = vi.fn();
  render(<DeathSavesBox saves={{ successes: 1, failures: 1 }} deadOfExhaustion onChange={onChange} />);
  expect(screen.getByRole("group", { name: "Death saves Dead" })).toBeTruthy();
  expect(screen.queryByRole("slider", { name: "Death save failures" })).toBeNull();
  const label = document.querySelector<HTMLElement>("[data-dead-text]")!;
  expect(label.textContent).toBe("Dead");
  expect(dead().getAttribute("aria-describedby")).toBeNull();
  fireEvent.keyDown(dead(), { key: "ArrowLeft" });
  fireEvent.click(label);
  const popup = await screen.findByRole("dialog", { name: "Dead" });
  expect(popup.textContent).toContain("Exhaustion level 6. Lower the level in Conditions and statuses to bring the character back.");
  expect(within(popup).queryByRole("button")).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
  // The successes can still change.
  expect(screen.getByRole("slider", { name: "Death save successes" }).getAttribute("aria-valuetext")).toBe("1 of 3");
});

test("with three failures and exhaustion level 6, the popup gives the exhaustion as the cause, with no undo", async () => {
  render(<DeathSavesBox saves={{ successes: 0, failures: 3 }} deadOfExhaustion onChange={() => {}} />);
  expect(screen.getByRole("group", { name: "Death saves Dead" })).toBeTruthy();
  fireEvent.click(dead());
  const popup = await screen.findByRole("dialog", { name: "Dead" });
  expect(popup.textContent).toContain("Exhaustion level 6.");
  expect(within(popup).queryByRole("button", { name: "Undo one failure" })).toBeNull();
});

test("the words Death saves of the label open the rules (ORC-486)", async () => {
  render(<DeathSavesBox saves={{ successes: 0, failures: 0 }} onChange={() => {}} />);
  const words = screen.getByRole("button", { name: "Death saves" });
  expect(words.className).toContain("ui-touch-underline");
  fireEvent.click(words);
  const popup = await screen.findByRole("dialog", { name: "Death saves" });
  expect(
    within(popup)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(deathSaveRules());
});

test("the tag Stable is green and the label Dead is red: the tokens --success and --danger, with the paper color for the text", () => {
  const { rerender } = render(<DeathSavesBox saves={{ successes: 3, failures: 0 }} onChange={() => {}} />);
  const stable = screen.getByText("Stable");
  expect(stable.className.split(" ")).toEqual(expect.arrayContaining(["bg-success", "text-paper"]));
  expect(stable.className).not.toContain("danger");
  rerender(<DeathSavesBox saves={{ successes: 0, failures: 3 }} onChange={() => {}} />);
  const label = dead().firstElementChild!;
  expect(label.textContent).toBe("Dead");
  expect(label.className.split(" ")).toEqual(expect.arrayContaining(["bg-danger", "text-paper"]));
  // The Dead text at exhaustion level 6, and on a read-only box, is red too.
  rerender(<DeathSavesBox saves={{ successes: 0, failures: 0 }} deadOfExhaustion onChange={() => {}} />);
  expect(document.querySelector("[data-dead-text]")!.className.split(" ")).toEqual(expect.arrayContaining(["bg-danger", "text-paper"]));
  rerender(<DeathSavesBox saves={{ successes: 0, failures: 3 }} />);
  expect(document.querySelector("[data-dead-text]")!.className.split(" ")).toEqual(expect.arrayContaining(["bg-danger", "text-paper"]));
});
