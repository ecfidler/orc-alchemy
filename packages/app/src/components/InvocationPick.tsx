// The eldritch invocations with the text of each one (ORC-606, docs/design/level-up.md "Spells" and "The text of an
// option"): the names of the picks, and a button that opens a wide dialog with the list, the prerequisite and the text.
// The page Spells of the Level up popup has it, and the Spells step of the builder (ORC-594).
import { Button, Dialog, type ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { INVOCATION_TYPE, invocationText } from "../compendium/option-text.ts";
import type { BuilderOption, BuilderSelection } from "../engine/builder.ts";
import { INVOCATIONS_KEY } from "../engine/class-choices.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { useSectionName } from "./builder-context.tsx";
import { OptionDetailView, useOptionPack } from "./OptionDetail.tsx";
import { OptionTextPick, TextView } from "./OptionTextPick.tsx";
import { SelectionSection } from "./SelectionSection.tsx";
import { CountTitle } from "./selection-heading.tsx";

/** True for the invocations of the warlock. */
export const isInvocations = (selection: Pick<BuilderSelection, "key">) => selection.key === INVOCATIONS_KEY;

/** The parts of a list of invocations with their texts: `noun`, `packOf` and `detail` of an OptionTextList. */
export function useInvocationList() {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const packOf = useOptionPack(INVOCATION_TYPE);
  const detail = (option: BuilderOption, place: ListPanelPlace) => {
    const found = invocationText({ homebrew, custom }, option.key);
    return (
      <OptionDetailView name={option.name} pack={packOf(option.key)} detail={null} place={place}>
        {found?.prerequisite && (
          <dl className="flex flex-wrap items-baseline gap-x-2.5">
            <dt className="font-sans text-[11px] tracking-[0.06em] text-ink-muted uppercase">Prerequisite</dt>
            <dd>
              <TextView text={found.prerequisite} />
            </dd>
          </dl>
        )}
        {found?.text && <TextView text={found.text} />}
      </OptionDetailView>
    );
  };
  return { noun: "invocations", packOf, detail };
}

interface InvocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** The number of invocations left to pick, as the left mark at the right of the title. Not set: no mark. */
  left?: number;
  finalFocus: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** The wide dialog of a list of invocations. Done, the X and Escape close it. */
export function InvocationDialog({ open, onOpenChange, title, left, finalFocus, children }: InvocationDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      footer={false}
      title={title}
      header={<CountTitle title={title} left={left} />}
      finalFocus={finalFocus}
    >
      {children}
      <div className="flex justify-end pt-3">
        <Button variant="solid" icon="check" onClick={() => onOpenChange(false)}>
          Done
        </Button>
      </div>
    </Dialog>
  );
}

interface InvocationPickProps {
  selection: BuilderSelection;
  /** The text of the button that opens the dialog. */
  addText: string;
  /** The reasons that come before those of the builder, by option key. */
  locked?: ReadonlyMap<string, string>;
}

/** The section of the invocations: the names of the picks, and the button with its dialog. */
export function InvocationPick({ selection, addText, locked }: InvocationPickProps) {
  return (
    <SelectionSection selection={selection}>
      <NamesAndList selection={selection} addText={addText} locked={locked} />
    </SelectionSection>
  );
}

const NAMES_CLASSES = "min-h-6 text-sm leading-6 [grid-area:1/1]";

/**
 * The names of the picks and the button with its dialog. A hidden copy of the longest names, as many as the most picks,
 * keeps their space, so a pick does not move the button and the page below it, as for the spells (Spells.tsx).
 */
function NamesAndList({ selection, addText, locked }: InvocationPickProps) {
  const [open, setOpen] = useState(false);
  const add = useRef<HTMLButtonElement>(null);
  const name = useSectionName(selection);
  const picks = selection.options.filter((option) => option.selected);
  const names = selection.options.map((option) => option.name).sort((a, b) => b.length - a.length);
  const reserved = names.slice(0, selection.max ?? picks.length);
  return (
    <>
      <div className="grid">
        <ul aria-label={`Chosen: ${name}`} className={NAMES_CLASSES}>
          {picks.length === 0 && <li className="text-ink-muted">None</li>}
          {picks.map((option, i) => (
            <li key={option.key} className="inline">
              {option.name}
              {i < picks.length - 1 && <span aria-hidden="true">, </span>}
            </li>
          ))}
        </ul>
        <div aria-hidden="true" className={`invisible ${NAMES_CLASSES}`}>
          {reserved.join(", ")}
        </div>
      </div>
      <Button ref={add} icon="sparkles" aria-haspopup="dialog" aria-label={`${addText}: ${name}`} onClick={() => setOpen(true)}>
        {addText}
      </Button>
      <InvocationDialog open={open} onOpenChange={setOpen} title={name} left={selection.remaining} finalFocus={add}>
        <InvocationList selection={selection} locked={locked} />
      </InvocationDialog>
    </>
  );
}

function InvocationList(pick: Pick<InvocationPickProps, "selection" | "locked">) {
  return <OptionTextPick {...pick} {...useInvocationList()} />;
}
