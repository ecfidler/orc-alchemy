// The Level up button of the sheet's action row (ORC-600, docs/design/level-up.md, "On the sheet"), and the hook that
// opens the popup from a button, also from a class block of the builder (ORC-601).
import { ReasonButton } from "@orc-alchemy/ui";
import { type RefObject, useRef, useState } from "react";
import { characterContent } from "../engine/custom.ts";
import type { LevelUpPageId } from "../engine/level-up.ts";
import type { Sheet } from "../engine/sheet.ts";
import { useBuilderCharacterStore } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { LevelUpPopup, type LevelUpPopupProps } from "./LevelUpPopup.tsx";
import { defaultClass, type LevelUpOpening, levelUpOpening, levelUpRefusal } from "./run.ts";

/**
 * The Level up popup of the open character, as [open, popup]. Render `popup` beside the button. `open` takes the class
 * that gets the level and the page that shows first. `button` gets the focus when the popup closes, and `onEnd` saves
 * the character with the level as one change.
 */
export function useLevelUpPopup({ characterId, button, onEnd }: Pick<LevelUpPopupProps, "characterId" | "onEnd"> & { button: RefObject<HTMLElement | null> }) {
  const [opening, setOpening] = useState<LevelUpOpening | null>(null);
  const character = useBuilderCharacterStore();
  const open = (classKey: string, page: LevelUpPageId) => {
    const { entity, custom } = character.getState();
    if (entity === null) return;
    setOpening(levelUpOpening({ entity, custom }, characterContent(useHomebrew.getState().content, custom), classKey, page));
  };
  const popup = opening && <LevelUpPopup opening={opening} characterId={characterId} button={button} onClose={() => setOpening(null)} onEnd={onEnd} />;
  return [open, popup] as const;
}

export interface LevelUpButtonProps extends Pick<LevelUpPopupProps, "characterId" | "onEnd"> {
  sheet: Pick<Sheet, "classes" | "totalLevel">;
  /** Runs when the popup opens: the toast hides the text of the last action, so it does not cover the popup. */
  onOpen?: () => void;
}

/** The button of the sheet. For a character with no class, and at level 20, it is disabled and its tooltip gives the reason (ORC-602). */
export function LevelUpButton({ sheet, characterId, onOpen, onEnd }: LevelUpButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, popup] = useLevelUpPopup({ characterId, button, onEnd });
  const classKey = defaultClass(sheet.classes);
  return (
    <>
      <ReasonButton
        ref={button}
        icon="up"
        reason={levelUpRefusal(sheet.totalLevel, classKey)}
        onClick={() => {
          if (classKey === null) return;
          onOpen?.();
          open(classKey, "class");
        }}
      >
        Level up
      </ReasonButton>
      {popup}
    </>
  );
}
