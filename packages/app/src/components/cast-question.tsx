// What the Cast control of a spell (CastControl.tsx) and the button Transform of a spell cast on yourself (FormBar.tsx,
// ORC-665) share: the menu "Cast at a higher level", and the question before a cast ends another concentration
// (docs/design/sheet-interactivity.md "Casting a spell").
import { Button, Dialog } from "@orc-alchemy/ui";
import { type ReactNode, useState } from "react";
import { asksFirst, type CastAction, concentrationQuestion, type SlotChoices } from "../engine/cast.ts";

/** The props of the menu of a SplitButton that casts with a slot. */
export const higherLevelMenu = ({ menu, menuText, none }: SlotChoices) => ({
  menuLabel: "Cast at a higher level",
  items: menu?.map((entry) => ({
    value: entry.group,
    label: entry.label,
    detail: entry.amount || undefined,
    aside: entry.leftText,
    disabled: entry.left === 0,
  })),
  menuDisabled: none,
  menuNote: menuText && (
    <>
      <b className="font-semibold">At Higher Levels.</b> {menuText}
    </>
  ),
});

export interface CastQuestionProps {
  /** The spell key of the concentration mark, or null. */
  concentration: string | null;
  /** The name that shows for the spell of the mark. */
  concentrationName: string | null;
  /** Makes the cast, at once or after the answer. */
  onCast: (action: CastAction) => void;
}

/** A cast that asks first when it ends the concentration on another spell. The owner renders `dialog`. */
export function useCastQuestion({ concentration, concentrationName, onCast }: CastQuestionProps): { cast: (action: CastAction) => void; dialog: ReactNode } {
  const [ask, setAsk] = useState<CastAction | null>(null);
  // The question stays while the dialog closes, so its text does not go blank.
  const [question, setQuestion] = useState({ title: "", text: "", action: "" });
  const cast = (action: CastAction) => {
    if (!asksFirst(action, concentration)) return onCast(action);
    setQuestion(concentrationQuestion(action, concentrationName ?? ""));
    setAsk(action);
  };
  const dialog = (
    <Dialog
      open={ask !== null}
      onOpenChange={(open) => open || setAsk(null)}
      size="narrow"
      title={question.title}
      // Cancel has the focus at the open, as in an AlertDialog, so an Enter by habit does not end the concentration
      // (ORC-487).
      initialFocus="cancel"
      actions={
        <Button
          variant="solid"
          icon="check"
          onClick={() => {
            if (ask) onCast(ask);
            setAsk(null);
          }}
        >
          {question.action}
        </Button>
      }
    >
      <p className="max-w-[46ch]">{question.text}</p>
    </Dialog>
  );
  return { cast, dialog };
}
