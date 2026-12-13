// The resource control (ORC-469, docs/design/features-and-traits.md "The resource control"): a resource group, its options and their cost buttons.
import { type FormEvent, type ReactNode, useState } from "react";
import { NoteSpace, selectOnFocus } from "./AmountField.tsx";
import { Button } from "./Button.tsx";
import { NumberField } from "./NumberField.tsx";
import { SmallPopup } from "./SmallPopup.tsx";
import { isAllSpent, UseBubble, type UseBubbleProps } from "./UseBubble.tsx";

export type ResourceGroupProps = UseBubbleProps & {
  /** The options of the resource, below the bubble: ResourceOption elements, or a UseBubble for an option with free uses. */
  options: ReactNode;
};

/**
 * A resource and its options: a UseBubble with the props of the resource,
 * then the options below it on a blue line at the left. When the resource
 * has no use left, the bubble and the line are dashed; the text of the
 * options stays in ink.
 */
export function ResourceGroup({ options, ...bubble }: ResourceGroupProps) {
  return (
    <div className="ui-resource-group" data-spent={isAllSpent(bubble) ? "" : undefined}>
      <UseBubble {...bubble} />
      <div className="ui-resource-options">{options}</div>
    </div>
  );
}

export type ResourceOptionProps = {
  /** The short name of the option, in bold. */
  name: string;
  /** The mark of its type after the name, for example "Bonus action". */
  mark?: ReactNode;
  /** The text of the option. */
  children?: ReactNode;
  /** Its CostButton, at the right. An option with no cost has none. */
  cost?: ReactNode;
};

/** An option of a resource group. It reads as a normal entry: the name, the mark, the text, and the cost button at the right. */
export function ResourceOption({ name, mark, children, cost }: ResourceOptionProps) {
  return (
    <div className="ui-resource-option">
      <div className="ui-resource-option-text">
        <span className="ui-resource-option-head">
          <b className="ui-resource-option-name">{name}</b>
          {mark !== undefined && <span className="ui-use-bubble-mark">{mark}</span>}
        </span>
        {children !== undefined && <span>{children}</span>}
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
  /** The name of the option. The accessible name of the button starts with it: "{name}: spend 1 point". */
  name: string;
  /** The units that one click spends, or "choose" for a cost that the player chooses in a popup. */
  cost: number | "choose";
  /** The count of the resource that is left, or "unlimited". */
  left: number | "unlimited";
  /** The unit, "use" and "uses" by default. */
  unit?: CostUnit;
  /** The text of the button in place of "{cost} {unit}" (or "Spend…" for a chosen cost). */
  label?: string;
  /** Gets the amount to spend: the cost, or the number of the popup. An Unlimited resource gets it too. */
  onSpend: (amount: number) => void;
};

/**
 * The button of an option that spends from its resource. A fixed cost shows
 * "{cost} {unit}" and one click spends it. A chosen cost shows "Spend…", and
 * a click opens a SmallPopup with a number field (1 at first, from 1 to the
 * count left) and Spend. When the resource has less than the cost, the
 * button is disabled and keeps its place.
 */
export function CostButton({ name, cost, left, unit = USE, label, onSpend }: CostButtonProps) {
  const unlimited = left === "unlimited";
  if (cost === "choose") return <ChosenCost name={name} left={left} unit={unit} label={label} onSpend={onSpend} />;
  const text = label ?? `${cost} ${cost === 1 ? unit.one : unit.many}`;
  return (
    <Button
      className="ui-cost-button"
      aria-label={`${name}: spend ${text}`}
      disabled={!unlimited && left < cost}
      focusableWhenDisabled
      onClick={() => onSpend(cost)}
    >
      {text}
    </Button>
  );
}

function ChosenCost({
  name,
  left,
  unit,
  label,
  onSpend,
}: {
  name: string;
  left: number | "unlimited";
  unit: CostUnit;
  label?: string;
  onSpend: (amount: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const max = left === "unlimited" ? undefined : left;
  return (
    <SmallPopup
      open={open}
      onOpenChange={setOpen}
      title={`${name}: ${unit.many} to spend`}
      trigger={
        <Button className="ui-cost-button" aria-label={`${name}: spend ${unit.many}`} disabled={max !== undefined && max < 1} focusableWhenDisabled>
          {label ?? "Spend…"}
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
