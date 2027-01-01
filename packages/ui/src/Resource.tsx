// The resource control (ORC-469, docs/design/features-and-traits.md "The resource control"): a resource group, its options and their cost buttons.
import { Menu as BaseMenu } from "@base-ui/react/menu";
import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { NoteSpace, selectOnFocus } from "./AmountField.tsx";
import { Button } from "./Button.tsx";
import { type ClosesProps, ClosingName } from "./ChevronButton.tsx";
import type { PixelIconName } from "./Icon.tsx";
import { NumberField } from "./NumberField.tsx";
import { ReasonButton } from "./ReasonButton.tsx";
import { SmallPopup } from "./SmallPopup.tsx";
import { ItemsMenu, type SplitButtonItem } from "./SplitButton.tsx";
import { isAllSpent, UseBubble, type UseBubbleProps } from "./UseBubble.tsx";

export type ResourceGroupProps = UseBubbleProps & {
  /** The options of the resource, below the bubble: ResourceOption elements, or a UseBubble for an option with free uses. */
  options: ReactNode;
  /**
   * Sticks the bubble to the top of the box that scrolls the group, on the fill of the box, while the options move
   * below it. The box sets the fill as `--ui-sticky-fill` (the raised paper by default).
   */
  sticky?: boolean;
};

/**
 * A resource and its options: a UseBubble with the props of the resource,
 * then the options below it on a blue line at the left. When the resource
 * has no use left, the bubble and the line are dashed; the text of the
 * options stays in ink. With `onOpenChange` the bubble has its chevron, and a
 * closed group (`open` false) shows the closed bubble and no options.
 */
export function ResourceGroup({ options, sticky = false, ...bubble }: ResourceGroupProps) {
  const open = bubble.open ?? true;
  return (
    <div className="ui-resource-group" data-spent={isAllSpent(bubble) ? "" : undefined}>
      <div className={sticky ? "ui-resource-group-head ui-sticky" : "ui-resource-group-head"}>
        <UseBubble {...bubble} />
      </div>
      {open && <div className="ui-resource-options">{options}</div>}
    </div>
  );
}

export type ResourceOptionProps = Omit<ClosesProps, "onOpenPopup"> & {
  /** The short name of the option, in bold. */
  name: string;
  /** The mark of its type after the name, for example a LetterMark. */
  mark?: ReactNode;
  /** The text of the option. */
  children?: ReactNode;
  /** Its CostButton, at the right. An option with no cost has none. */
  cost?: ReactNode;
};

/**
 * An option of a resource group. It reads as a normal entry: the name, the mark, the text, and the cost button at the
 * right. With `onOpenChange` the name has its chevron, and a closed option (`open` false) is one line: the name, the
 * mark and the cost button.
 */
export function ResourceOption({ name, mark, children, cost, open = true, onOpenChange }: ResourceOptionProps) {
  return (
    <div className="ui-resource-option" data-closes={onOpenChange ? "" : undefined} data-closed={open ? undefined : ""}>
      <div className="ui-resource-option-text">
        <span className="ui-resource-option-head">
          <ClosingName name={name} open={open} onOpenChange={onOpenChange}>
            <b className="ui-resource-option-name">{name}</b>
          </ClosingName>
          {mark !== undefined && <span className="ui-use-bubble-mark">{mark}</span>}
        </span>
        {open && children !== undefined && <div className="ui-closes-text">{children}</div>}
      </div>
      {cost}
    </div>
  );
}

/** The name of a unit, for one and for more: { one: "point", many: "points" }. */
export type CostUnit = { one: string; many: string };

const USE: CostUnit = { one: "use", many: "uses" };

/** The text of the note when the field of a chosen cost has no number of 1 or more. */
const CHOSEN_NOTE = "Type a number of 1 or more.";

export type CostButtonProps = {
  /** The name of the option. The accessible name of the button starts with it: "{name}: spend 1 point, 5 left". */
  name: string;
  /** The units that one click spends, or "choose" for a cost that the player chooses in a popup. */
  cost: number | "choose";
  /** The count of the resource that is left, or "unlimited". */
  left: number | "unlimited";
  /** The unit, "use" and "uses" by default. */
  unit?: CostUnit;
  /** Gets the amount to spend: the cost, or the number of the popup. An Unlimited resource gets it too. */
  onSpend: (amount: number) => void;
  /**
   * For a fixed cost with one more rule than its count: why it cannot act now, as a full sentence, or null (ORC-666). The
   * reason shows in a tooltip, as with a ReasonButton. Undefined for a cost with no such rule.
   */
  reason?: string | null;
  /**
   * For a fixed cost whose click opens a dialog and spends nothing yet: what the user does there, such as "choose a
   * color" (ORC-660). The accessible name is then "{name}: choose a color, 2 points, 5 left". The visible text stays.
   */
  opens?: string;
};

/**
 * The button of an option that spends from its resource. A fixed cost shows
 * "{cost} {unit}" and one click spends it. A chosen cost shows "Spend {units}…", and
 * a click opens a SmallPopup with a number field (1 at first, from 1 to the
 * count left) and Spend. When the resource has less than the cost, the
 * button is disabled and keeps its place.
 */
export function CostButton({ name, cost, left, unit = USE, onSpend, reason: rule, opens }: CostButtonProps) {
  const disabled = cost !== "choose" && left !== "unlimited" && left < cost;
  const reason = useNotEnough(disabled, unit);
  if (cost === "choose") return <ChosenCost name={name} left={left} unit={unit} onSpend={onSpend} />;
  const text = `${cost} ${cost === 1 ? unit.one : unit.many}`;
  const label = `${name}: ${opens === undefined ? "spend " : `${opens}, `}${text}${leftText(left)}`;
  const popup = opens === undefined ? undefined : "dialog";
  if (rule !== undefined) {
    return (
      <ReasonButton
        className="ui-cost-button ui-tap-area"
        aria-label={label}
        aria-haspopup={popup}
        reason={rule ?? (disabled ? `${notEnoughText(unit)}.` : null)}
        onClick={() => onSpend(cost)}
      >
        {text}
      </ReasonButton>
    );
  }
  return (
    <>
      <Button
        className="ui-cost-button ui-tap-area"
        aria-label={label}
        aria-haspopup={popup}
        aria-describedby={reason.describedBy}
        disabled={disabled}
        focusableWhenDisabled
        onClick={() => onSpend(cost)}
      >
        {text}
      </Button>
      {reason.node}
    </>
  );
}

/** The end of the name of a cost button (ORC-481): the count that is left, ", 5 left". An Unlimited resource has none. */
const leftText = (left: number | "unlimited") => (left === "unlimited" ? "" : `, ${left} left`);

const notEnoughText = (unit: CostUnit) => `Not enough ${unit.many}`;

/**
 * The description of a disabled cost button (ORC-481): the reason, "Not enough points", which does not show. Gives the
 * `aria-describedby` of the button and the node of the reason; both are undefined when the button is not disabled.
 */
function useNotEnough(disabled: boolean, unit: CostUnit) {
  const id = useId();
  if (!disabled) return { describedBy: undefined, node: undefined };
  return {
    describedBy: id,
    node: (
      <span id={id} hidden>
        {notEnoughText(unit)}
      </span>
    ),
  };
}

function ChosenCost({ name, left, unit, onSpend }: { name: string; left: number | "unlimited"; unit: CostUnit; onSpend: (amount: number) => void }) {
  const [open, setOpen] = useState(false);
  const max = left === "unlimited" ? undefined : left;
  const disabled = max !== undefined && max < 1;
  const reason = useNotEnough(disabled, unit);
  return (
    <>
      <SmallPopup
        open={open}
        onOpenChange={setOpen}
        title={`${name}: ${unit.many} to spend`}
        trigger={
          <Button
            className="ui-cost-button ui-tap-area"
            aria-label={`${name}: spend ${unit.many}${leftText(left)}`}
            aria-describedby={reason.describedBy}
            disabled={disabled}
            focusableWhenDisabled
          >
            {`Spend ${unit.many}…`}
          </Button>
        }
      >
        <ChosenForm
          max={max}
          unit={unit}
          onSpend={(amount) => {
            onSpend(amount);
            setOpen(false);
          }}
        />
      </SmallPopup>
      {reason.node}
    </>
  );
}

export type CostMenuProps<T> = {
  /** The name of the option. The accessible name of the button is "{name}: {label}", with the label in lower case. */
  name: string;
  /** The text of the button. It is also the title and the name of the menu. */
  label: string;
  /** A pixel icon before the text, as on Button. */
  icon?: PixelIconName;
  /** The items of the menu, as on SplitButton: the label, an optional detail, the aside and `disabled`. */
  items: readonly SplitButtonItem<T>[];
  /** Gets the value of the item the user picks. The menu then closes. */
  onPick: (value: T) => void;
  /** Disables the button. It keeps its place, the focus and its place in the Tab order (aria-disabled). */
  disabled?: boolean;
};

/**
 * A cost button that opens a menu of the things it can spend, for example the levels of a pool, each with the count
 * left. It has the look of CostButton, and its menu is the menu of SplitButton: it opens under the button, at its
 * end. A pick calls `onPick` and closes the menu. It is not a split button: it has no default item.
 */
export function CostMenu<T>({ name, label, icon, items, onPick, disabled = false }: CostMenuProps<T>) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Menu.Trigger has no focusableWhenDisabled: its `disabled` drops the focus when the last use is spent. Thus a
  // disabled CostMenu is aria-disabled, with the disabled look, and the guard keeps its menu closed.
  const off = disabled ? { "aria-disabled": true, "data-disabled": "" } : {};
  return (
    <BaseMenu.Root open={open && !disabled} onOpenChange={(next) => setOpen(next && !disabled)}>
      <BaseMenu.Trigger
        render={<Button ref={button} icon={icon} className="ui-cost-button ui-tap-area" aria-label={`${name}: ${label.toLowerCase()}`} {...off} />}
      >
        {label}
      </BaseMenu.Trigger>
      <ItemsMenu menuLabel={label} items={items} onPick={onPick} anchor={button} align="end" />
    </BaseMenu.Root>
  );
}

/** The form of a chosen cost: the number field and Spend. Enter spends too. A number above the count left spends the count left. */
function ChosenForm({ max, unit, onSpend }: { max: number | undefined; unit: CostUnit; onSpend: (amount: number) => void }) {
  const [value, setValue] = useState<number | null>(1);
  const [missing, setMissing] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value === null || value < 1) setMissing(true);
    else onSpend(max === undefined ? value : Math.min(value, max));
  };
  return (
    // noValidate: a number above the count left spends the count left, so the form needs no check of the browser.
    <form noValidate onSubmit={submit}>
      <div className="ui-cost-form" onFocus={selectOnFocus}>
        <NumberField
          value={value}
          onValueChange={(next) => {
            setValue(next);
            setMissing(false);
          }}
          min={1}
          max={max}
          aria-label={`${unit.many[0]?.toUpperCase() ?? ""}${unit.many.slice(1)} to spend`}
          className="ui-cost-amount"
        />
        <Button type="submit">Spend</Button>
      </div>
      <NoteSpace note={missing ? CHOSEN_NOTE : null} />
    </form>
  );
}
