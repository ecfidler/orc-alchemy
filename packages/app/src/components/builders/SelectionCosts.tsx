// The cost of the picks of a selection in the class form and the subclass form (homebrew-forms.md, "The cost of the
// picks of a selection"; ORC-478), as in row 5 of the prototype "Resource section of the class forms", variant C: one
// amount for all the picks, and a different amount for some options. Each selection that the Selections rows give
// gets a block below the rows. The block has a Resource select, one Amount for all the picks, and a link that opens
// the list of the options of the selection, where an option shows "As the others" until the user gives it its own
// amount. The blocks write :orc-alchemy.content/pick-costs of the item (cost-form.ts).
import { Button, Fieldset, Label, Select } from "@orc-alchemy/ui";
import { useId, useState } from "react";
import {
  AS_THE_OTHERS,
  COST_AMOUNTS,
  type CostAmount,
  type CostResource,
  itemSelections,
  optionCountText,
  PICK_AMOUNTS,
  type PickCostValue,
  pickCost,
  resourceOptions,
  type SelectionInfo,
  withPickCost,
} from "./cost-form.ts";
import { FieldRow, type ItemRecord, SelectField } from "./fields.tsx";

/** The text of the link of the list: what it does, and how many options have their own amount. */
function listLinkText(open: boolean, changed: number): string {
  if (open) return "Hide the options";
  if (changed === 0) return "Give some options their own amount";
  return `${changed} ${changed === 1 ? "option has its" : "options have their"} own amount. Show the options`;
}

/**
 * The block of one selection. name is the name of the selection; options are its options, from the loaded packs. With
 * disabled, the controls of the block take no input.
 */
export function SelectionCost({
  name,
  options,
  value,
  resources,
  onChange,
  disabled,
}: {
  name: string;
  options: SelectionInfo["options"];
  value: PickCostValue | undefined;
  resources: readonly CostResource[];
  onChange: (value: PickCostValue | undefined) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const changed = value ? Object.keys(value.picks).length : 0;
  const setPick = (pick: string, amount: unknown) => {
    if (!value) return;
    const { [pick]: _old, ...picks } = value.picks;
    onChange({ ...value, picks: amount === AS_THE_OTHERS ? picks : { ...picks, [pick]: amount as Exclude<CostAmount, "free"> } });
  };
  return (
    <Fieldset legend={`The picks of ${name}`} look="block" action={<Label>{optionCountText(options.length)}</Label>}>
      <FieldRow look="tight">
        <SelectField
          label="Resource"
          name={`${name} picks resource`}
          value={value?.resource ?? null}
          options={resourceOptions(resources, value?.resource)}
          placeholder="No cost"
          disabled={disabled}
          onSelect={(resource) =>
            onChange(resource === undefined ? undefined : { resource: String(resource), amount: value?.amount ?? 1, picks: value?.picks ?? {} })
          }
        />
        {value && (
          <SelectField
            label="Amount"
            name={`${name} picks amount`}
            value={value.amount}
            options={COST_AMOUNTS}
            disabled={disabled}
            onSelect={(amount) => onChange({ ...value, amount: amount as CostAmount })}
          />
        )}
      </FieldRow>
      {value && options.length > 0 && (
        <div className="grid justify-items-start gap-2">
          <Button variant="link" disabled={disabled} aria-expanded={open} aria-controls={open ? listId : undefined} onClick={() => setOpen(!open)}>
            {listLinkText(open, changed)}
          </Button>
          {open && (
            <ul id={listId} aria-label={`The options of ${name}`} className="grid w-full gap-x-[18px] gap-y-[6px] sm:grid-cols-2">
              {options.map((option) => (
                <li key={option.name} className="flex items-center justify-between gap-[10px]">
                  <span>{option.name}</span>
                  <Select
                    aria-label={`${option.name} amount`}
                    value={value.picks[option.name] ?? AS_THE_OTHERS}
                    options={PICK_AMOUNTS}
                    disabled={disabled}
                    onValueChange={(amount) => setPick(option.name, amount)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {!value && <p className="font-sans text-[13px] text-ink-muted">The picks spend nothing. On the sheet they are a group of their own.</p>}
    </Fieldset>
  );
}

/**
 * The cost blocks of the Selections section: one for each selection that the rows of the item give. selections are
 * the selections of the loaded packs, by key; resources is the Resource list of the form.
 */
export function SelectionCosts({
  item,
  onChange,
  resources,
  selections,
}: {
  item: ItemRecord;
  onChange: (item: ItemRecord) => void;
  resources: readonly CostResource[];
  selections: Readonly<Record<string, SelectionInfo>>;
}) {
  const keys = itemSelections(item);
  if (keys.length === 0) return null;
  return (
    <div className="grid gap-[14px]">
      {keys.map((key) => (
        <SelectionCost
          key={key}
          name={selections[key]?.name ?? key}
          options={selections[key]?.options ?? []}
          value={pickCost(item, key)}
          resources={resources}
          onChange={(value) => onChange(withPickCost(item, key, value))}
        />
      ))}
    </div>
  );
}
