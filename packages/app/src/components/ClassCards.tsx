// The class cards and the modal of a class (ORC-349, ORC-351, docs/design/character-builder.md "The class cards" and
// "A second class"): the cards of the first class, of Change, of "Add a class" and of Multiclass in the Level up popup
// (ORC-601), and the modal that a card or About opens.
import { Button, Dialog, type ListPanelItem, PixelIcon } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useId, useMemo, useRef, useState } from "react";
import type { BuilderOption } from "../engine/builder.ts";
import { type ClassNeeds, needsReason, needsText, unavailableClasses } from "../engine/class-block.ts";
import { CLASS_TYPE } from "../engine/class-detail.ts";
import { splitPack } from "../engine/content.ts";
import { type Content, engine, type StrictEntity } from "../engine/engine.ts";
import { ClassDetail } from "./ClassDetail.tsx";
import { classIcon } from "./class-icons.ts";
import { ChooseAction } from "./MainPick.tsx";
import { useOptionPack } from "./OptionDetail.tsx";

interface ClassCardsProps {
  options: BuilderOption[];
  /** The classes that the character cannot take, by key, with what each needs (unavailableClasses). */
  needs?: Map<string, ClassNeeds>;
  /** The class whose pick is on its way: its card is busy. */
  pending?: ReadonlySet<string>;
  /** The button of the modal of a card that makes the pick, with the function that closes the modal. */
  action: (option: BuilderOption, close: () => void) => ReactNode;
  /** The element that gets the focus after the action closed the modal. Without it, and after another close, it is the card. */
  focusAfterAction?: RefObject<HTMLElement | null>;
}

/**
 * The class cards (spec, "The class cards"): 6 in a row, and 3 in a row when the part is narrower than 560px. A card
 * shows the class icon at 32px and the name; a class with no icon shows the name only, at the same size. A click on a
 * card opens the class in a modal, with the action. The modal gives the focus back to its card when it closes, or after
 * the action to `focusAfterAction` when that is set. A class
 * in `needs` cannot be taken: its card is dimmed, with what it needs below the name ("Needs Str 13"), and its card is a
 * little higher for two lines of that text (ORC-351). A long name, such as a homebrew class with the name of its pack,
 * makes its card higher, and the cards of its row get the same height. The pack of a pack class is small under its
 * name (ORC-429).
 */
export function ClassCards({ options, action, needs, pending, focusAfterAction }: ClassCardsProps) {
  const id = useId();
  const splitClass = useSplitClassName();
  const [shown, setShown] = useState<BuilderOption | null>(null);
  const [open, setOpen] = useState(false);
  const acted = useRef(false);
  return (
    <div className="@container/classes">
      <ul aria-label="Classes" className="grid grid-cols-3 gap-2 @min-[560px]/classes:grid-cols-6">
        {options.map((option) => {
          const icon = classIcon(option.key);
          const need = needs?.get(option.key);
          const needId = `${id}-${option.key}`;
          const busy = pending?.has(option.key) ?? false;
          const { name, pack } = splitClass(option.name, option.key);
          return (
            <li key={option.key}>
              <Button
                variant="bare"
                data-class-card=""
                data-unavailable={need === undefined ? undefined : ""}
                aria-haspopup="dialog"
                // The full name, with the pack: "Rune Knight (Class Pack)".
                aria-label={option.name}
                aria-describedby={need === undefined ? undefined : needId}
                aria-busy={busy || undefined}
                onClick={() => {
                  acted.current = false;
                  setShown(option);
                  setOpen(true);
                }}
                className={`grid h-full w-full place-items-center gap-0.5 border border-rule-strong px-1 pt-2 pb-1.5 text-center font-sans text-[13.5px] leading-tight font-semibold ${busy ? "bg-ink text-paper" : "bg-paper-raised hover:bg-panel"} ${needs ? "min-h-[106px] grid-rows-[36px_auto_26px]" : "min-h-[92px] grid-rows-[36px_auto_14px]"}`}
              >
                {icon ? <PixelIcon name={icon} className={`me-0 size-8 ${need === undefined ? "" : "opacity-40"}`} /> : <span />}
                <span className={`grid max-w-full min-w-0 gap-0.5 text-balance [overflow-wrap:anywhere] ${need === undefined ? "" : "opacity-40"}`}>
                  <span data-class-name="">{name}</span>
                  {pack && <small className={`text-[10.5px] leading-[1.2] font-medium ${busy ? "" : "text-ink-muted"}`}>{pack}</small>}
                </span>
                <small id={needId} className="self-start text-[10.5px] leading-[1.15] font-medium text-ink-muted">
                  {need === undefined ? "" : needsText(need)}
                </small>
              </Button>
            </li>
          );
        })}
      </ul>
      {shown && (
        <ClassModal
          option={shown}
          open={open}
          onOpenChange={setOpen}
          action={action(shown, () => {
            acted.current = true;
            setOpen(false);
          })}
          finalFocus={() => (acted.current ? (focusAfterAction?.current ?? null) : null)}
        />
      )}
    </div>
  );
}

interface OtherClassCardsProps extends Pick<ClassCardsProps, "options" | "pending" | "focusAfterAction"> {
  /** The character that gets the class, and what it builds against: they tell which classes it cannot take. */
  entity: StrictEntity;
  content: Content;
  /** The verb of the button of the modal: "Add {class}" or "Choose {class}". */
  verb: "Add" | "Choose";
  /** Gets the class key after the modal closes. */
  onChoose: (key: string) => void;
}

/**
 * The class cards of the classes that the character does not have, for "Add a class" and for Multiclass of the Level up
 * popup. A class that the character cannot take is dimmed and shows what it needs, and its modal has the reason beside a
 * disabled button.
 */
export function OtherClassCards({ options, pending, focusAfterAction, entity, content, verb, onChoose }: OtherClassCardsProps) {
  const id = useId();
  const splitClass = useSplitClassName();
  const needs = useMemo(() => unavailableClasses(engine(), entity, content, options), [entity, content, options]);
  return (
    <ClassCards
      options={options}
      needs={needs}
      pending={pending}
      focusAfterAction={focusAfterAction}
      action={(option, close) => {
        const need = needs.get(option.key);
        // The name without its pack: "Add Artificer (Alternate)" (ORC-488).
        const { name } = splitClass(option.name, option.key);
        const item: ListPanelItem<string> = { value: option.key, label: name, ...(need !== undefined && { unavailable: needsReason(need) }) };
        return (
          <ChooseAction
            item={item}
            verb={verb}
            reasonId={`${id}-reason`}
            pickedText={null}
            onChoose={(key) => {
              close();
              onChoose(key);
            }}
          />
        );
      }}
    />
  );
}

/**
 * The name of a class option without its pack, and the pack: a pack class shows its pack once, as small text under
 * its name (ORC-488). The name is the full name for an SRD class.
 */
export function useClassName(option: BuilderOption): { name: string; pack?: string } {
  return useSplitClassName()(option.name, option.key);
}

/** Splits a class name, by the class key, into the name without its pack and the pack (useClassName). */
export function useSplitClassName(): (name: string, key: string) => { name: string; pack?: string } {
  const packOf = useOptionPack(CLASS_TYPE);
  return (name, key) => splitPack(name, packOf(key));
}

/** The name of a class option without its pack (useClassName), as text, for a button such as "Choose Fighter". */
export function ClassName({ option }: { option: BuilderOption }) {
  return useClassName(option).name;
}

/**
 * The modal of a class: the detail of the class (ClassDetail), which scrolls, and, when it has one, the action in a
 * row at the bottom right that stays in view (ORC-367), such as "Choose Fighter". About opens it with no action.
 */
export function ClassModal({
  option,
  open,
  onOpenChange,
  action,
  finalFocus,
}: {
  option: BuilderOption;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action?: ReactNode;
  finalFocus?: () => HTMLElement | null;
}) {
  const { name, pack } = useClassName(option);
  return (
    // The title is the name without its pack: "From {pack}" is under it (ORC-488).
    <Dialog open={open} onOpenChange={onOpenChange} title={name} size="narrow" footer={false} actions={action} finalFocus={finalFocus}>
      {/* The features table shows a moment after the modal opens. On a wide page the detail has the height of the
      window from the open, so the table does not move the action row (ORC-488, spec "No layout shift"). The extra
      space is under the detail. On a phone the modal fills the screen already. */}
      <div className="min-[601px]:min-h-[calc(100dvh-200px)]">
        <ClassDetail optionKey={option.key} name={option.name} pack={pack} />
      </div>
    </Dialog>
  );
}
