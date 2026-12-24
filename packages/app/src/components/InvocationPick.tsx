// The eldritch invocations with the text of each one (ORC-606, docs/design/level-up.md "Spells" and "The text of an
// option"): the names of the picks, and a button that opens a wide dialog with the list, the prerequisite and the text.
// The page Spells of the Level up popup has it, and the builder can show it too (ORC-594).
import { Button, Dialog, type ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { useLoaded } from "../compendium/entry-parts.tsx";
import { INVOCATION_TYPE, invocationText, loadInvocationTexts } from "../compendium/option-text.ts";
import type { SrdInvocation } from "../compendium/srd-text.ts";
import type { BuilderOption, BuilderSelection } from "../engine/builder.ts";
import { INVOCATIONS_KEY } from "../engine/class-choices.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { useSectionName } from "./builder-context.tsx";
import { OptionDetailView, useOptionPack } from "./OptionDetail.tsx";
import { OptionTextPick, TextView } from "./OptionTextPick.tsx";
import { SelectionControl } from "./SelectionControl.tsx";
import { SelectionSection } from "./SelectionSection.tsx";
import { CountTitle } from "./selection-heading.tsx";

/** True for the invocations of the warlock. */
export const isInvocations = (selection: Pick<BuilderSelection, "key">) => selection.key === INVOCATIONS_KEY;

/** The texts of the SRD invocations: undefined while they load, and `failed` when they cannot load. */
export const useInvocationTexts = () => useLoaded("invocations", loadInvocationTexts);

/** The parts of a list of invocations with their texts: `noun`, `packOf` and `detail` of an OptionTextList. */
export function useInvocationList(srd: SrdInvocation[]) {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const packOf = useOptionPack(INVOCATION_TYPE);
  const detail = (option: BuilderOption, place: ListPanelPlace) => {
    const found = invocationText({ homebrew, custom }, srd, option.key);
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

/** The section of the invocations. When the text file cannot load, it has the control of the builder. */
export function InvocationPick({ selection, addText, locked }: InvocationPickProps) {
  const { value: srd = [], failed } = useInvocationTexts();
  // The control of the builder takes no locks, so a locked option is not in it.
  const unlocked = () => ({ ...selection, options: selection.options.filter(({ key }) => !locked?.has(key)) });
  return (
    <SelectionSection selection={selection}>
      {failed ? <SelectionControl selection={unlocked()} /> : <NamesAndList selection={selection} addText={addText} locked={locked} srd={srd} />}
    </SelectionSection>
  );
}

/**
 * The names of the picks, with the space of one line before the first pick, and the button with its dialog. While
 * the texts load, the list in the dialog has the names.
 */
function NamesAndList({ selection, addText, locked, srd }: InvocationPickProps & { srd: SrdInvocation[] }) {
  const [open, setOpen] = useState(false);
  const add = useRef<HTMLButtonElement>(null);
  const name = useSectionName(selection);
  const picks = selection.options.filter((option) => option.selected);
  return (
    <>
      <ul aria-label={`Chosen: ${name}`} className="min-h-6 text-sm leading-6">
        {picks.length === 0 && <li className="text-ink-muted">None</li>}
        {picks.map((option, i) => (
          <li key={option.key} className="inline">
            {option.name}
            {i < picks.length - 1 && <span aria-hidden="true">, </span>}
          </li>
        ))}
      </ul>
      <Button ref={add} icon="sparkles" aria-haspopup="dialog" aria-label={`${addText}: ${name}`} onClick={() => setOpen(true)}>
        {addText}
      </Button>
      <InvocationDialog open={open} onOpenChange={setOpen} title={name} left={selection.remaining} finalFocus={add}>
        <InvocationList selection={selection} locked={locked} srd={srd} />
      </InvocationDialog>
    </>
  );
}

function InvocationList({ srd, ...pick }: Pick<InvocationPickProps, "selection" | "locked"> & { srd: SrdInvocation[] }) {
  return <OptionTextPick {...pick} {...useInvocationList(srd)} />;
}
