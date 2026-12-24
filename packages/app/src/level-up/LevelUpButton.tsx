// The Level up button (ORC-600, docs/design/level-up.md), which opens the popup: the one of the sheet's action row, and
// the base of the one of a class block of the builder (ORC-601).
import { type ButtonProps, ReasonButton } from "@orc-alchemy/ui";
import { useLayoutEffect, useRef, useState } from "react";
import { usePendingMutation } from "../components/use-mutation.ts";
import { defaultClass, levelUpRefusal } from "../engine/class-block.ts";
import { characterContent } from "../engine/custom.ts";
import { engine } from "../engine/engine.ts";
import { type LevelUpPageId, levelUpState } from "../engine/level-up.ts";
import type { Sheet } from "../engine/sheet.ts";
import { useBuilderCharacterStore } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { LevelUpPopup, type LevelUpPopupProps } from "./LevelUpPopup.tsx";
import type { LevelUpOpening } from "./run.ts";

export interface LevelUpButtonProps extends Pick<LevelUpPopupProps, "onEnd">, Pick<ButtonProps, "icon" | "className" | "aria-label"> {
  /** The class that gets the level; null with none, and then `reason` is set. */
  classKey: string | null;
  /** The page that shows first. */
  page: LevelUpPageId;
  /** Why the character cannot get a level (levelUpRefusal): it disables the button, and shows in its tooltip (ORC-602). */
  reason: string | null;
  /** Runs when the popup opens: the toast hides the text of the last action, so it does not cover the popup. */
  onOpen?: () => void;
  /** Gets true while the popup is open, and must not change between renders: the note of the last level hides then (useLevelUpNote). */
  onCover: (covered: boolean) => void;
}

/** The id of the button while its popup is on its way. */
const OPEN = "open";

/**
 * The Level up button of the open character, with its popup. The button gets the focus when the popup closes, and
 * `onEnd` saves the character with the level as one change. The popup builds its draft before it shows, which takes more
 * than a second on a slow phone, so the button is busy until then (ORC-611).
 */
export function LevelUpButton({ classKey, page, reason, onOpen, onCover, onEnd, ...look }: LevelUpButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  const [opening, setOpening] = useState<LevelUpOpening | null>(null);
  const isOpen = opening !== null;
  // Not in the handlers of the popup, because the popup also goes with its page or its step.
  useLayoutEffect(() => {
    if (!isOpen) return;
    onCover(true);
    return () => onCover(false);
  }, [isOpen, onCover]);
  const character = useBuilderCharacterStore();
  const { pending, whileBusy } = usePendingMutation();
  const open = () => {
    const { entity, custom } = character.getState();
    if (classKey === null || entity === null) return;
    onOpen?.();
    const content = characterContent(useHomebrew.getState().content, custom);
    setOpening({ before: levelUpState(engine(), entity, content), custom, content, classKey, page });
  };
  return (
    <>
      <ReasonButton {...look} ref={button} reason={reason} aria-busy={pending.has(OPEN) || undefined} onClick={() => whileBusy(OPEN, open)}>
        Level up
      </ReasonButton>
      {opening && <LevelUpPopup opening={opening} button={button} onClose={() => setOpening(null)} onEnd={onEnd} />}
    </>
  );
}

/** The button of the sheet: for the class with the highest level, on the page Class. */
export function SheetLevelUpButton({
  sheet,
  ...handlers
}: { sheet: Pick<Sheet, "classes" | "totalLevel"> } & Pick<LevelUpButtonProps, "onOpen" | "onCover" | "onEnd">) {
  const classKey = defaultClass(sheet.classes);
  return <LevelUpButton classKey={classKey} page="class" reason={levelUpRefusal(sheet.totalLevel, classKey)} icon="up" {...handlers} />;
}
