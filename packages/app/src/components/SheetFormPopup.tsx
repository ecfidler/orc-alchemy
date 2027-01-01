// The popup that picks a form on the sheet page (ORC-657, ORC-665, docs/design/wild-shape.md "Where a form starts"): what
// FormPopup.tsx gets from the open character for each way to a form (forms/form-ways.ts), and the sheet changes of a check
// and of Transform. The monsters load at the first open, and not with the sheet.
import type { AccentColor } from "@orc-alchemy/ui";
import { useMemo, useRef, useState } from "react";
import type { CastAction } from "../engine/cast.ts";
import { type Character2014, characterOf } from "../engine/character-2014.ts";
import type { PlayUndo } from "../engine/play-change.ts";
import type { Sheet } from "../engine/sheet.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { type FormWay, openWay } from "../forms/form-ways.ts";
import { type SeenForm, seenForms, setSeenForm } from "../forms/seen-forms.ts";
import type { Transform } from "../forms/source.ts";
import { RECEIVED_SPELLS, type ReceivedSpell } from "../forms/spell-forms.ts";
import type { Inventory } from "../items/inventory.ts";
import { useCharacter, useCharacterContent, useMarkName } from "../state/character.ts";
import { changePlay } from "../state/sheet-change.ts";
import { useMonsters } from "../state/use-monsters.ts";
import { useCastQuestion } from "./cast-question.tsx";
import { FormPopup } from "./FormPopup.tsx";
import { openTabElement } from "./form-tab.ts";

/** The state of the popup on the sheet page, and what opens it. */
export interface SheetFormState {
  /** The way of the last open. It stays while the popup closes, so the popup does not change then. */
  way: FormWay;
  open: boolean;
  openForm: (way: FormWay) => void;
  /** The user closes the popup, or the Spells panel that opened it. */
  onClose: () => void;
  /** A form starts: the popup closes, and the sheet opens the tab of the form. */
  onStart: () => void;
  /** Counts the starts, for `SheetPlay.formStarts`. */
  starts: number;
  /** Gives the element that gets the focus when a popup closes: the tab of a form that starts, or null for the control that opened the popup. */
  finalFocus: () => HTMLElement | null;
}

export function useSheetForm(): SheetFormState {
  const [{ way, open }, setPopup] = useState<{ way: FormWay; open: boolean }>({ way: { kind: "wild-shape" }, open: false });
  const [starts, setStarts] = useState(0);
  const started = useRef(false);
  const onClose = () => {
    started.current = false;
    setPopup((last) => ({ ...last, open: false }));
  };
  return {
    way,
    open,
    openForm: (next) => setPopup({ way: next, open: true }),
    onClose,
    onStart: () => {
      onClose();
      started.current = true;
      setStarts((n) => n + 1);
    },
    starts,
    finalFocus: () => (started.current ? openTabElement() : null),
  };
}

export interface SheetFormPopupProps extends Pick<SheetFormState, "way" | "open" | "onClose" | "onStart" | "finalFocus"> {
  accent?: AccentColor;
  classes: Sheet["classes"];
  inventory: Inventory | null;
  /** Shows the text of a change in the toast of the page, with its undo; "" takes the text of the last change away. */
  say: (text: string, parts?: { undo?: PlayUndo }) => void;
}

/** The popup. A character that does not have the way, such as one without Wild Shape, has none. */
export function SheetFormPopup(props: SheetFormPopupProps) {
  const entity = useCharacter((state) => state.entity);
  const play = useCharacter((state) => state.play);
  const content = useCharacterContent();
  const character = useMemo(() => (entity === null ? null : characterOf({ entity, ...(play && { play }) }, content)), [entity, play, content]);
  return character && <Popup character={character} {...props} />;
}

const SPELL_OPTIONS = RECEIVED_SPELLS.map((key) => [key, keyToName(key)] as const);

function Popup({ character, way, open, onClose, onStart, finalFocus, accent, classes, inventory, say }: SheetFormPopupProps & { character: Character2014 }) {
  // The creatures stay after the first open, so the popup keeps its list while it closes, and shows it at once at the next open.
  const [wanted, setWanted] = useState(open);
  if (open && !wanted) setWanted(true);
  const monsters = useMonsters(wanted);
  const [{ received, of }, setReceived] = useState<{ received: ReceivedSpell; of: FormWay }>({ received: "polymorph", of: way });
  // Each open starts at the first spell.
  if (of !== way) setReceived({ received: "polymorph", of: way });
  const picked = useMemo(() => openWay(way, { character, classes, received }), [way, character, classes, received]);
  const { form, currentHp, concentration } = character.play;
  // The Transform that waits for the answer of the question.
  const waiting = useRef<Transform | null>(null);
  const start = (transform: Transform, cast: CastAction | null) => {
    if (!picked) return;
    const { status, undo } = changePlay(picked.change(transform, cast));
    say(status, { undo });
    // A change that did not apply, for example a slot that another tab spent, starts no form.
    if (status === "") onClose();
    else onStart();
  };
  const { cast, dialog } = useCastQuestion({
    concentration,
    concentrationName: useMarkName(concentration ?? ""),
    onCast: (action) => waiting.current && start(waiting.current, action),
  });
  if (!picked) return null;
  const onSeen = (creature: SeenForm, seen: boolean) => {
    useCharacter.getState().sheetChange(({ entity }) => ({ entity: setSeenForm(entity, creature, seen) }));
    // A check is the next action, so it takes the Undo of the last one away.
    say("");
  };
  return (
    <FormPopup
      open={open}
      onOpenChange={(next) => next || onClose()}
      source={picked.source}
      accent={accent}
      monsters={monsters}
      seen={seenForms(character.entity)}
      onSeen={onSeen}
      current={form?.creature.key}
      openAt={way.kind === "wild-shape" ? way.creature : undefined}
      atZero={!form && currentHp === 0}
      items={(inventory?.items ?? []).filter(({ equipped }) => equipped)}
      onTransform={(transform, slot) => {
        const action = picked.castWith(slot);
        waiting.current = transform;
        if (action) cast(action);
        else start(transform, null);
      }}
      finalFocus={finalFocus}
      which={
        way.kind === "received"
          ? { value: received, options: SPELL_OPTIONS, onChange: (next) => setReceived({ received: next as ReceivedSpell, of: way }) }
          : undefined
      }
    >
      {dialog}
    </FormPopup>
  );
}
