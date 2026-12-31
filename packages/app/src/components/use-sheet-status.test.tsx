// The status toast of the sheet page, with the note of a form that ended by itself (ORC-663, docs/design/wild-shape.md "A
// form that ends by itself").
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { conditionsChange } from "../engine/conditions.ts";
import { hitPointsChange } from "../engine/hit-points.ts";
import { loadMonsters } from "../engine/monsters.ts";
import type { PlayAction } from "../engine/play-change.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { inForm } from "../engine/test-form.ts";
import { withPlay } from "../engine/test-play.ts";
import { useCharacter } from "../state/character.ts";
import { changePlay } from "../state/sheet-change.ts";
import { StatusToast } from "./StatusToast.tsx";
import { useSheetStatus } from "./use-sheet-status.ts";

beforeAll(() => loadMonsters());
beforeEach(() =>
  useCharacter.getState().load("druid", withPlay(inForm(buildCharacter([["druid", 5]]), "wolf", { currentHp: 1 }), { concentration: "moonbeam" })),
);

function statusHook() {
  const { result } = renderHook(() => useSheetStatus("druid"));
  return {
    toast: () => result.current.play,
    change: (action: PlayAction) => act(() => result.current.tell(changePlay(action))),
    refuse: () => act(() => result.current.refuse("Type a number of 0 or more.")),
    hideText: () => act(() => result.current.hideText()),
  };
}
const NOTE = "10 damage. Wolf at 0 hit points: turned back, and 9 damage to your normal hit points.";

test("the note is beside the concentration note, and a refusal, a rest dialog and the X of the other note leave it", () => {
  const { toast, change, refuse, hideText } = statusHook();
  change(hitPointsChange({ kind: "damage", amount: 10 }));
  expect(toast()).toMatchObject({ status: "", concentrationNote: { spell: "moonbeam", dc: 10 }, formNote: { text: NOTE } });
  refuse();
  hideText();
  act(() => toast().onDismissNote());
  expect(toast().concentrationNote).toBeUndefined();
  expect(toast().formNote?.text).toBe(NOTE);
  act(() => toast().formNote!.onDismiss());
  expect(toast().formNote).toBeNull();
});

test("the next change takes the note away, and its Undo gives the form back", () => {
  const { toast, change } = statusHook();
  change(conditionsChange({ kind: "add", condition: "unconscious" }));
  expect(toast().formNote?.text).toMatch(/^Unconscious added\. .*Turned back from Wolf\.$/);
  act(() => toast().formNote!.onUndo());
  expect(toast()).toMatchObject({ status: "Unconscious removed. Transformed: Wolf.", formNote: null });
  expect(useCharacter.getState().play).toMatchObject({ concentration: "moonbeam", conditions: [], form: { currentHp: 1 } });
  change(hitPointsChange({ kind: "damage", amount: 10 }));
  change(hitPointsChange({ kind: "heal", amount: 1 }));
  expect(toast()).toMatchObject({ status: "1 healed.", formNote: null });
});

test("the note of the ended form is still on the page after 6 seconds, and its Undo gives the form back", () => {
  vi.useFakeTimers();
  try {
    useCharacter.getState().load("druid", inForm(buildCharacter([["druid", 5]]), "wolf"));
    function Page() {
      const { play, tell } = useSheetStatus("druid");
      return (
        <>
          <button type="button" onClick={() => tell(changePlay(conditionsChange({ kind: "add", condition: "unconscious" })))}>
            Add
          </button>
          <StatusToast play={play} heading={{ current: null }} />
        </>
      );
    }
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole("status", { name: "Form note" }).textContent).toBe("Unconscious added. Turned back from Wolf.");
    expect(screen.getByRole("button", { name: "Dismiss the form note" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(useCharacter.getState().play).toMatchObject({ conditions: [], form: { creature: { key: "wolf" } } });
    expect(document.querySelector("[data-toast-status]")!.textContent).toBe("Unconscious removed. Transformed: Wolf.");
    expect(screen.queryByRole("button", { name: "Dismiss the form note" })).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
