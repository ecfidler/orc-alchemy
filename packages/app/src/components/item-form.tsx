// The button of an item option that gives a form at once (ORC-666, docs/design/wild-shape.md "The Cloak of the Bat"), and
// what a click does on the sheet page. The button is in Features & traits and in the Inventory popup.
import { CostButton } from "@orc-alchemy/ui";
import { useEffect, useRef, useState } from "react";
import { loadMonsters } from "../engine/monsters.ts";
import { type ItemFormOption, type ItemFormPlay, itemFormCast, itemFormChange } from "../forms/item-forms.ts";
import { type ItemCount, unitOf } from "../items/item-uses.ts";
import { useCharacter, useMarkName } from "../state/character.ts";
import { changePlay } from "../state/sheet-change.ts";
import { useCastQuestion } from "./cast-question.tsx";
import { openTabElement } from "./form-tab.ts";
import type { SheetFormPopupProps } from "./SheetFormPopup.tsx";

/** The cost button of the option. It asks first when it ends another concentration. */
export function ItemFormButton({ name, option, count, play }: { name: string; option: ItemFormOption; count: ItemCount; play: ItemFormPlay }) {
  const { cast, dialog } = useCastQuestion({
    concentration: play.concentration,
    concentrationName: useMarkName(play.concentration ?? ""),
    onCast: () => play.onStart(option),
  });
  return (
    <>
      <CostButton name={name} cost={option.cost} left={count.left} unit={unitOf(count.unit)} reason={play.refusal} onSpend={() => cast(itemFormCast(option))} />
      {dialog}
    </>
  );
}

/**
 * The handler of the button. The file of the monsters loads at the first click. The form opens its tab, which gets the
 * focus, because the button can go with the tab that it is in.
 */
export function useItemForm({
  say,
  refuse,
  onStart,
}: Pick<SheetFormPopupProps, "say" | "onStart"> & { refuse: (text: string) => void }): ItemFormPlay["onStart"] {
  const [starts, setStarts] = useState(0);
  const focused = useRef(0);
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);
  useEffect(() => {
    if (focused.current === starts) return;
    focused.current = starts;
    openTabElement()?.focus();
  }, [starts]);
  return async (option) => {
    const { id, play } = useCharacter.getState();
    try {
      await loadMonsters();
    } catch {
      return refuse("The creatures could not load. Try again.");
    }
    // The button checked the hit points, the form and the concentration of the click. When the play state changed during the
    // load, or the page went, the click is too late.
    const now = useCharacter.getState();
    if (!shown.current || now.id !== id || now.play !== play) return;
    const { status, undo } = changePlay(itemFormChange(option));
    if (status === "") return;
    say(status, { undo });
    onStart();
    setStarts((n) => n + 1);
  };
}
