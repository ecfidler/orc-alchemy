// PROTOTYPE (ORC-640), throwaway: a copy of src/components/RestButton.tsx with the parts for a form.
// The Rest button of the action row (ORC-318, ORC-319,
// docs/design/sheet-interactivity.md "The Rest button"): a menu of the rests,
// and the dialog of each. The dialogs are in ShortRestDialog.tsx and
// LongRestDialog.tsx; the rules are in engine/rest.ts. The sheet page
// applies a rest as one sheet change.
import { Menu } from "@orc-alchemy/ui";
import { type ReactNode, useRef, useState } from "react";
import type { RestDialogProps } from "../../../src/components/RestDialog.tsx";
import { ShortRestDialog } from "../../../src/components/ShortRestDialog.tsx";
import type { RestKind } from "../../../src/engine/engine-2014.ts";
import { dawnRest, REST_NAMES, type RestAction, restKinds } from "../../../src/engine/rest.ts";
import type { Sheet } from "../../../src/engine/sheet.ts";
import { DawnDialog, LongRestDialog } from "./LongRestDialog.tsx";

export interface RestButtonProps {
  sheet: Sheet;
  /** Applies a rest that the user finished, as one sheet change. */
  onRest: (action: RestAction) => void;
  /** A pick in the menu opens a dialog: the toast hides the text of the last action, so it does not cover Finish (ORC-486). */
  onOpen?: () => void;
  /** Shows a refusal of a dialog in the toast, for example a roll that is not valid (ORC-486). */
  onRefusal?: (text: string) => void;
  /** The random source of Roll for me. Math.random by default. */
  random?: () => number;
}

/** The dialog of each entry of the menu. */
const DIALOGS: Record<RestKind, (props: RestDialogProps & { random?: () => number; onRefusal: (text: string) => void }) => ReactNode> = {
  short: ShortRestDialog,
  long: LongRestDialog,
  dawn: DawnDialog,
};

/**
 * The Rest button of the action row, with the moon icon: a menu of the
 * rests (Dawn recharge only with Dawn uses), and the dialog of each. Dawn recharge stays in
 * the menu, disabled, with the note "nothing to recharge" when no Dawn use is
 * spent (ORC-486). At the close of a dialog, the focus goes back to the
 * button.
 */
export function RestButton({ sheet, onRest, onOpen, onRefusal, random }: RestButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<RestKind | null>(null);
  // The last entry picked: its dialog stays mounted while it closes.
  const [kind, setKind] = useState<RestKind | null>(null);
  // Each open mounts the dialog again, so it starts with no picks and reads the sheet of now.
  const [opens, setOpens] = useState(0);
  const RestKindDialog = kind && DIALOGS[kind];
  const dawnSpent = dawnRest(sheet).uses.some((use) => use.spent > 0);
  return (
    <>
      <Menu
        label="Rest"
        icon="moon"
        size="normal"
        buttonRef={button}
        items={restKinds(sheet).map((entry) => [entry, REST_NAMES[entry], entry === "dawn" && !dawnSpent ? "nothing to recharge" : undefined] as const)}
        disabledValues={dawnSpent ? undefined : (["dawn"] as RestKind[])}
        onPick={(entry) => {
          onOpen?.();
          setOpens((n) => n + 1);
          setKind(entry);
          setOpen(entry);
        }}
      />
      {RestKindDialog && (
        <RestKindDialog
          key={opens}
          open={open !== null}
          sheet={sheet}
          onCancel={() => setOpen(null)}
          onFinish={(action) => {
            setOpen(null);
            onRest(action);
          }}
          finalFocus={button}
          random={random}
          onRefusal={onRefusal ?? (() => {})}
        />
      )}
    </>
  );
}
