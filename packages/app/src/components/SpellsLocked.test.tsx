import { notBusy } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { loadEngine } from "../engine/engine.ts";
import { loadSpellContent } from "../engine/spells.ts";
import { caster, known, open } from "./spells-step-testing.tsx";

// This test is in its own file because a vi.mock applies to the whole file. No SRD spell option has a prerequisite, so
// the mock gives a spell a reason: the popup then shows it as a spell that the character cannot take (ORC-357).
const REASON = "Requires Wizard level 5";
vi.mock("./SelectionControl.tsx", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./SelectionControl.tsx")>();
  return {
    ...actual,
    useUnavailable: (selection: Parameters<typeof actual.useUnavailable>[0]) => {
      const reasons = actual.useUnavailable(selection);
      return selection.key === "wizard-cantrips-known" ? new Map([...reasons, ["fire-bolt", REASON]]) : reasons;
    },
  };
});

beforeAll(async () => {
  await loadEngine();
  await loadSpellContent();
});
afterEach(cleanup);

test("a spell that the character cannot take has the lock, a dimmed name and its reason; its spell view says Not available.", async () => {
  open("spells-locked", caster("wizard"));
  fireEvent.click(screen.getByRole("button", { name: "Add spells: Wizard Cantrips Known" }));
  const popup = within(screen.getByRole("dialog", { name: "Wizard Cantrips Known" }));
  const row = popup.getByRole("button", { name: "Fire Bolt, not available" });
  // No box: the lock is in its place, and the row is described by the reason.
  expect(popup.queryByRole("checkbox", { name: "Chosen: Fire Bolt" })).toBeNull();
  const item = row.closest("li")!;
  expect(item.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
  expect(document.getElementById(row.getAttribute("aria-describedby")!)!.textContent).toBe(REASON);
  expect(row.querySelector(".text-ink-muted")?.textContent).toContain("Fire Bolt");
  // Space on the row changes nothing.
  fireEvent.keyDown(row, { key: " " });
  fireEvent.keyUp(row, { key: " " });
  await notBusy();
  expect(known(0)).toBe(0);
  // The spell view has the lock line in the place of the box line.
  fireEvent.click(row);
  const view = within(popup.getByRole("region", { name: "Fire Bolt" }));
  expect(view.getByText(`Not available. ${REASON}`)).toBeTruthy();
  expect(view.queryByRole("checkbox")).toBeNull();
  // Another spell keeps its box.
  expect(popup.getByRole("checkbox", { name: "Chosen: Acid Splash" })).toBeTruthy();
});
