// The section "Interactivity" of the magic item form (ORC-568, docs/design/homebrew-forms.md "The Uses section of the
// magic item form"): the fields of the uses form of the Inventory (ItemUsesForm.tsx), the yellow suggestion lines below
// the Uses field, and the preview. The fields as typed are in the record of the form (item-uses-record.ts).

import { MAGIC_ITEM_NAMESPACE, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { Fieldset, NoteLine } from "@orc-alchemy/ui";
import { useMemo, useState } from "react";
import { magicItemName } from "../../engine/content.ts";
import type { UsesDraft } from "../../items/uses-form.ts";
import { ItemUsesFields } from "../ItemUsesForm.tsx";
import { type FormProps, Help } from "./fields.tsx";
import { isConsumableType, readItemText } from "./item-suggestion.ts";
import { ItemUsesPreview } from "./item-uses-preview.tsx";
import { usesDraftOf, usesFieldProblems, withUsesDraft } from "./item-uses-record.ts";
import { SuggestionLine } from "./SuggestionLines.tsx";

/** The name of the section. */
const INTERACTIVITY = "Interactivity";
const HELP = "A character with this item gains this ability on the sheet. It can be modified by hand in their inventory.";

/** The yellow lines of an item with no uses: what its description says, and Consumable for a potion or a scroll. */
function ItemSuggestionLines({ description, type, draft, onUse }: { description: string; type: string; draft: UsesDraft; onUse: (draft: UsesDraft) => void }) {
  const reading = useMemo(() => readItemText(description), [description]);
  if (draft.amount.trim() !== "" || draft.options.length > 0) return null;
  const consumable = isConsumableType(type) && !draft.consumable;
  if (reading === null && !consumable) return null;
  return (
    <div className="grid gap-[6px]">
      {reading?.kind === "suggestion" && (
        <SuggestionLine
          quote={reading.quote}
          text={`Suggested: ${reading.text}.`}
          onUse={() => onUse({ ...reading.draft, consumable: draft.consumable })}
          buttonName={`Use this: ${reading.text}`}
        />
      )}
      {reading?.kind === "hint" && (
        <SuggestionLine quote={reading.quote} text="The text may describe interactivity, but gives no clear amount. Set it by hand." />
      )}
      {consumable && (
        <NoteLine action={{ label: "Use this", name: "Use this: Consumable", onClick: () => onUse({ ...draft, consumable: true }) }}>
          Potions and scrolls are consumable. Suggested: Consumable.
        </NoteLine>
      )}
    </div>
  );
}

/** The section, always the last one of the form. One section serves each base item of the magic item. */
export function ItemUsesSection({ record, onChange, problems }: FormProps) {
  const draft = usesDraftOf(record);
  const change = (next: UsesDraft) => onChange(withUsesDraft(record, next));
  // "Use this" replaces the options, so the note of a removed option goes: its Undo would add to the suggested ones.
  const [used, setUsed] = useState(0);
  return (
    <Fieldset legend={INTERACTIVITY} look="section">
      <Help>{HELP}</Help>
      <ItemUsesFields
        key={used}
        name={INTERACTIVITY}
        value={draft}
        onChange={change}
        problems={usesFieldProblems(problems)}
        underUses={
          <ItemSuggestionLines
            description={String(record[tag(`${MAGIC_ITEM_NAMESPACE}description`)] ?? "")}
            type={untag(record[tag(`${MAGIC_ITEM_NAMESPACE}type`)])}
            draft={draft}
            onUse={(next) => {
              setUsed(used + 1);
              change(next);
            }}
          />
        }
      />
      <ItemUsesPreview key={JSON.stringify(draft)} name={magicItemName(record)} draft={draft} />
    </Fieldset>
  );
}
