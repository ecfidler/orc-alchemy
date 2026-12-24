// The form of a custom item (ORC-559, docs/design/inventory.md "The custom item" and "Add an item"): "Custom item" adds
// one from the list to add from, and "Change Shrine water" changes one from Edit of the item panel. It shows in the
// panel of the Inventory popup. A save with a problem does not save, and the field lists its problem.
//
// The uses fields and Consumable are the fields of the uses form (ItemUsesForm.tsx, ORC-560).
import { AMOUNT_NOTE, Button, Field, FieldLabel, Label, NumberField, Radio, RadioGroup, selectOnFocus, TextArea, TextInput } from "@orc-alchemy/ui";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { type CustomFields, NAME_PROBLEM } from "../items/item-adds.ts";
import { isQuantity } from "../items/item-changes.ts";
import { readUsesDraft, type UsesProblems, usesDraft } from "../items/uses-form.ts";
import { PANEL_HEADING_CLASS } from "./InventoryItemPanel.tsx";
import { ItemUsesFields } from "./ItemUsesForm.tsx";
import { useItemHeadingLevel } from "./item-headings.ts";

/** The title of the form that adds a custom item. */
export const CUSTOM_ITEM = "Custom item";

/** The title of the form that changes a custom item: "Change Shrine water". */
export const changeTitle = (name: string) => `Change ${name}`;

/** The fields of a new custom item: Gear, the quantity 1. */
export const newCustomFields = (name = ""): CustomFields => ({ name, type: "gear", quantity: 1 });

/** The text of an optional amount in the field. */
const amountText = (value: number | undefined) => (value === undefined ? "" : String(value));

/** An optional amount from its text: undefined for no text, null for a text that is not a number of 0 or more. */
function readAmount(text: string): number | undefined | null {
  if (text.trim() === "") return undefined;
  const value = Number(text.trim());
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export interface CustomItemFormProps {
  title: string;
  /** The values of the fields at the open. */
  start: CustomFields;
  /** The text of the solid button: "Add to the inventory" or "Save". */
  submit: string;
  onSubmit: (fields: CustomFields) => void;
  onCancel: () => void;
}

/** The form. Its heading gets the focus at the open, as the heading of the panel. */
export function CustomItemForm({ title, start, submit, onSubmit, onCancel }: CustomItemFormProps) {
  const headingId = useId();
  const Heading = `h${useItemHeadingLevel()}` as const;
  const typeId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const [name, setName] = useState(start.name);
  const [type, setType] = useState(start.type);
  const [quantity, setQuantity] = useState<number | null>(start.quantity);
  const [weight, setWeight] = useState(amountText(start.weight));
  const [cost, setCost] = useState(amountText(start.cost));
  const [notes, setNotes] = useState(start.notes ?? "");
  const [uses, setUses] = useState(() => usesDraft(start.uses, start.consumable ?? false));
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [usesProblems, setUsesProblems] = useState<UsesProblems>({});
  const errors = (field: string) => (problems[field] ? [problems[field]] : []);

  const save = (event: FormEvent) => {
    event.preventDefault();
    const [weightOf, costOf] = [readAmount(weight), readAmount(cost)];
    const found: Record<string, string> = {
      ...(name.trim() === "" && { name: NAME_PROBLEM }),
      ...(!isQuantity(quantity) && { quantity: AMOUNT_NOTE }),
      ...(weightOf === null && { weight: AMOUNT_NOTE }),
      ...(costOf === null && { cost: AMOUNT_NOTE }),
    };
    const read = readUsesDraft(uses);
    setProblems(found);
    setUsesProblems(read.problems);
    if (Object.keys(found).length > 0 || Object.keys(read.problems).length > 0 || !isQuantity(quantity) || weightOf === null || costOf === null) return;
    onSubmit({
      name: name.trim(),
      type,
      quantity,
      weight: weightOf,
      cost: costOf,
      notes: notes.trim() === "" ? undefined : notes,
      uses: read.uses,
      consumable: read.consumable,
    });
  };

  return (
    <form aria-labelledby={headingId} onSubmit={save} noValidate className="grid gap-3">
      <Heading ref={heading} id={headingId} tabIndex={-1} className={PANEL_HEADING_CLASS}>
        {title}
      </Heading>
      <Field label="Name" errors={errors("name")}>
        <FieldLabel label="Name">
          <TextInput width="full" value={name} onValueChange={setName} className="max-[719px]:min-h-10" />
        </FieldLabel>
      </Field>
      <div className="grid gap-1">
        <span id={typeId}>
          <Label>Type</Label>
        </span>
        <RadioGroup aria-labelledby={typeId} value={type} onValueChange={(value) => setType(value === "treasure" ? "treasure" : "gear")} className="flex gap-5">
          <Radio value="gear" label="Gear" className="max-[719px]:min-h-10" />
          <Radio value="treasure" label="Treasure" className="max-[719px]:min-h-10" />
        </RadioGroup>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        <Field label="Quantity" errors={errors("quantity")}>
          <FieldLabel label="Quantity">
            <span onFocus={selectOnFocus}>
              <NumberField min={0} value={quantity} onValueChange={setQuantity} className="w-16 text-center max-[719px]:min-h-10" />
            </span>
          </FieldLabel>
        </Field>
        <Field label="Weight of one" errors={errors("weight")}>
          <FieldLabel label="Weight of one, lb.">
            <TextInput width="short" value={weight} onValueChange={setWeight} className="max-[719px]:min-h-10" />
          </FieldLabel>
        </Field>
        <Field label="Cost" errors={errors("cost")}>
          <FieldLabel label="Cost, gp">
            <TextInput width="short" value={cost} onValueChange={setCost} className="max-[719px]:min-h-10" />
          </FieldLabel>
        </Field>
      </div>
      <FieldLabel label="Notes">
        <TextArea rows={3} value={notes} onValueChange={setNotes} />
      </FieldLabel>
      <ItemUsesFields name={name.trim() || title} value={uses} onChange={setUses} problems={usesProblems} />
      <div className="mt-2 flex flex-wrap gap-3">
        <Button type="submit" variant="solid" className="max-[719px]:min-h-10">
          {submit}
        </Button>
        <Button variant="ghost" className="max-[719px]:min-h-10" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
