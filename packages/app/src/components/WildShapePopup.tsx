// The popup of Wild Shape on the sheet page (ORC-657, docs/design/wild-shape.md "The Transform button of Wild Shape"):
// what FormPopup.tsx gets from the open character, and the sheet changes of a check and of Transform. The monsters load at
// the first open, and not with the sheet.
import type { AccentColor } from "@orc-alchemy/ui";
import { useMemo, useRef, useState } from "react";
import { type Character2014, characterOf } from "../engine/character-2014.ts";
import type { PlayUndo } from "../engine/play-change.ts";
import { type SeenForm, seenForms, setSeenForm } from "../forms/seen-forms.ts";
import type { Transform } from "../forms/source.ts";
import { type WildShape, wildShapeChange, wildShapeOf, wildShapeSource } from "../forms/wild-shape.ts";
import type { Inventory } from "../items/inventory.ts";
import { useCharacter, useCharacterContent } from "../state/character.ts";
import { changePlay } from "../state/sheet-change.ts";
import { useMonsters } from "../state/use-monsters.ts";
import { FormPopup } from "./FormPopup.tsx";
import { openTabElement } from "./form-tab.ts";

export interface WildShapePopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accent?: AccentColor;
  inventory: Inventory | null;
  /** Shows the text of a change in the toast of the page, with its undo; "" takes the text of the last change away. */
  say: (text: string, parts?: { undo?: PlayUndo }) => void;
  /** A form starts: the sheet opens its tab, which then gets the focus. */
  onStart: () => void;
}

/** The popup. A character without Wild Shape has none. */
export function WildShapePopup(props: WildShapePopupProps) {
  const entity = useCharacter((state) => state.entity);
  const play = useCharacter((state) => state.play);
  const content = useCharacterContent();
  const character = useMemo(() => (entity === null ? null : characterOf({ entity, ...(play && { play }) }, content)), [entity, play, content]);
  const wildShape = character && wildShapeOf(character);
  return wildShape ? <Popup character={character} wildShape={wildShape} {...props} /> : null;
}

function Popup({
  character,
  wildShape,
  open,
  onOpenChange,
  accent,
  inventory,
  say,
  onStart,
}: WildShapePopupProps & { character: Character2014; wildShape: WildShape }) {
  // The creatures stay after the first open, so the popup keeps its list while it closes, and shows it at once at the next open.
  const [wanted, setWanted] = useState(open);
  if (open && !wanted) setWanted(true);
  const monsters = useMonsters(wanted);
  const { form, currentHp } = character.play;
  const onSeen = (creature: SeenForm, seen: boolean) => {
    useCharacter.getState().sheetChange(({ entity }) => ({ entity: setSeenForm(entity, creature, seen) }));
    // A check is the next action, so it takes the Undo of the last one away.
    say("");
  };
  const started = useRef(false);
  const finalFocus = () => {
    const target = started.current ? openTabElement() : null;
    started.current = false;
    return target;
  };
  const onTransform = (transform: Transform) => {
    const { status, undo } = changePlay(wildShapeChange(transform));
    say(status, { undo });
    started.current = true;
    onStart();
    onOpenChange(false);
  };
  return (
    <FormPopup
      open={open}
      onOpenChange={onOpenChange}
      source={wildShapeSource(wildShape)}
      accent={accent}
      monsters={monsters}
      seen={seenForms(character.entity)}
      onSeen={onSeen}
      current={form?.creature.key}
      atZero={!form && currentHp === 0}
      items={(inventory?.items ?? []).filter(({ equipped }) => equipped)}
      onTransform={onTransform}
      finalFocus={finalFocus}
    />
  );
}
