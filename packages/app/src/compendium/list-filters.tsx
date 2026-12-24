// The controls that the filter rows of more than one list use (docs/design/compendium.md "The filters" and "The item
// types"): a row of chips, a menu of checkboxes, and a filter with the values Any, Yes and No.

import { Label, Menu, Radio, RadioGroup, Toggle, ToggleGroup } from "@orc-alchemy/ui";
import { useId, useLayoutEffect, useRef } from "react";

/** A value added to a list of values, or taken out of it. */
export const toggled = (values: readonly string[], value: string) => (values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);

/**
 * A filter of a filter row with some values of a list: a menu of checkboxes with the count of its values in its label,
 * such as "Class (2 set)". `className` gives a width that the count does not change, so that the row keeps its place.
 */
export function FilterMenu({
  name,
  items,
  values,
  onValuesChange,
  className,
}: {
  name: string;
  items: [value: string, label: string][];
  values: readonly string[];
  onValuesChange: (values: readonly string[]) => void;
  className: string;
}) {
  return (
    <Menu
      label={values.length === 0 ? name : `${name} (${values.length} set)`}
      title={name}
      items={items}
      checkedValues={values}
      onPick={(value) => onValuesChange(toggled(values, value))}
      size="normal"
      // The down mark of a select, so the fixed width does not read as an empty box (ORC-414).
      downMark
      className={className}
    />
  );
}

/**
 * A filter as a row of chips; more than one can be on. In a narrow page the chips are one row that
 * scrolls sideways (ORC-409); its padding keeps the focus ring in the box. When the row opens, the line scrolls so that
 * the first picked chip shows at its right edge (ORC-416). The line scrolls only then. A click does not scroll it, and
 * the page does not scroll. The fonts can change the width of the chips, so the line measures again when they load.
 */
export function ChipFilter({
  name,
  items,
  values,
  onValuesChange,
}: {
  name: string;
  items: readonly (readonly [value: string, label: string])[];
  values: readonly string[];
  onValuesChange: (values: readonly string[]) => void;
}) {
  const id = useId();
  const chips = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const chip = chips.current?.querySelector<HTMLElement>("[data-pressed]");
    const line = chip?.parentElement;
    if (!chip || !line) return;
    const show = () => {
      const past = chip.getBoundingClientRect().right - line.getBoundingClientRect().right;
      if (past > 0) line.scrollLeft += past + Number.parseFloat(getComputedStyle(line).paddingRight);
    };
    show();
    document.fonts?.ready.then(show);
  }, []);
  return (
    <div ref={chips} className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-wrap">
      <span id={id}>
        <Label>{name}</Label>
      </span>
      <ToggleGroup aria-labelledby={id} multiple value={values} className="-m-1 flex min-w-0 gap-1 overflow-x-auto p-1 sm:flex-wrap sm:overflow-visible">
        {items.map(([value, label]) => (
          <Toggle key={value} value={value} onPressedChange={() => onValuesChange(toggled(values, value))} className="min-w-11 shrink-0">
            {label}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  );
}

/**
 * A filter with the values Any (""), Yes and No, as a group of radios under its name, or with `inline`, as in a filter
 * row, beside its name.
 */
export function YesNo({
  name,
  value,
  onValueChange,
  inline = false,
}: {
  name: string;
  value: string;
  onValueChange: (value: string) => void;
  inline?: boolean;
}) {
  const id = useId();
  return (
    <div className={inline ? "flex items-center gap-2" : "flex flex-col gap-1"}>
      <span id={id}>
        <Label>{name}</Label>
      </span>
      <RadioGroup
        aria-labelledby={id}
        value={value === "" ? "any" : value}
        onValueChange={(next) => onValueChange(next === "any" ? "" : next)}
        className={inline ? "flex gap-3" : "flex gap-4"}
      >
        <Radio value="any" label="Any" />
        <Radio value="yes" label="Yes" />
        <Radio value="no" label="No" />
      </RadioGroup>
    </div>
  );
}
