// The rows of the page Review abilities: Magic items (ORC-569, docs/design/homebrew-forms.md, "Review abilities: Magic
// items"): each homebrew magic item that has no uses and is not consumable, and whose text gives suggested uses or a
// hint. The items are in no pack, so the rows of the Review uses page (review-uses.ts) do not have them. A pure model:
// the page shows the rows, and the store saves the items (useHomebrew loadMagicItems).
import { MAGIC_ITEM_NAMESPACE, tag } from "@orc-alchemy/engine/2014/stored";
import { magicItemName } from "../../engine/content.ts";
import { engine2014, type StoredMap } from "../../engine/engine-2014.ts";
import { homebrewConsumable, homebrewUses, withHomebrewUses } from "../../items/homebrew-uses.ts";
import { readUsesDraft, type UsesDraft, type UsesProblems, usesDraft } from "../../items/uses-form.ts";
import type { MagicItemRecord } from "../../storage/packs.ts";
import { type ItemRecord, problemText, withValues } from "./fields.tsx";
import { type ItemHint, type ItemSuggestion, readItemText } from "./item-suggestion.ts";

/** One magic item with no uses whose text gives suggested uses or a hint. */
export interface AbilityRow {
  /** The key of the item. The skipped rows (state/skipped-uses.ts) use it. */
  id: string;
  name: string;
  reading: ItemSuggestion | ItemHint;
}

/** What the user set in a row: checked or not, and the fields as typed. */
export interface AbilityDraft {
  checked: boolean;
  uses: UsesDraft;
}

/** The link of the page. */
export const REVIEW_ABILITIES_PATH = "/content/review-abilities";

const cache = new WeakMap<object, AbilityRow | null>();

function rowOf({ id, item }: MagicItemRecord): AbilityRow | null {
  const uses = homebrewUses(item);
  if (uses?.amount !== undefined || uses?.options?.length || homebrewConsumable(item)) return null;
  const text = (item as ItemRecord)[tag(`${MAGIC_ITEM_NAMESPACE}description`)];
  const reading = typeof text === "string" ? readItemText(text) : null;
  return reading && { id, name: magicItemName(item).trim() || id || "Unnamed magic item", reading };
}

/** The rows of the stored magic items, on or off, in their order in My Content. The row of an item object is worked out once. */
export function abilityRows(records: readonly MagicItemRecord[]): AbilityRow[] {
  return records.flatMap((record) => {
    let row = cache.get(record.item);
    if (row === undefined) {
      row = rowOf(record);
      cache.set(record.item, row);
    }
    return row ?? [];
  });
}

/** True when the row has a suggestion: after Save, an unchecked row with a suggestion is skipped. */
export const suggests = (row: AbilityRow) => row.reading.kind === "suggestion";

/** The rows that the line of My Content and of the import counts: with a suggestion, and not skipped. */
export const countedRows = (records: readonly MagicItemRecord[], skipped: readonly string[]) =>
  abilityRows(records).filter((row) => suggests(row) && !skipped.includes(row.id));

/** A row starts with the fields of its suggestion, and checked when it is not skipped. A hint row starts empty and unchecked. */
export const startAbility = ({ reading }: AbilityRow, skipped: boolean): AbilityDraft =>
  reading.kind === "suggestion" ? { checked: !skipped, uses: reading.draft } : { checked: false, uses: usesDraft(undefined, false) };

/** True when the fields have something to store: an amount, an option that is not empty, or Consumable. */
export const isFilled = ({ amount, options, consumable }: UsesDraft) =>
  consumable || amount.trim() !== "" || options.some((option) => option.name.trim() !== "" || option.amount.trim() !== "");

/** True when Save writes the row. */
export const isSaved = ({ checked, uses }: AbilityDraft) => checked && isFilled(uses);

/** The problems of the rows that Save writes, by the id of the row. A row with no problem has no entry. */
export function abilityProblems(entries: readonly { row: AbilityRow; draft: AbilityDraft }[]): Map<string, UsesProblems> {
  const problems = entries.map(({ row, draft }) => [row.id, readUsesDraft(draft.uses).problems] as const);
  return new Map(problems.filter(([, found]) => Object.keys(found).length > 0));
}

/**
 * The magic items as stored now, with the uses and Consumable of their rows, checked by the validator as the form of a
 * magic item does. Throws when an item of a row is no longer stored, or is not valid.
 */
export function abilityItems(records: readonly MagicItemRecord[], entries: readonly { row: AbilityRow; draft: AbilityDraft }[]): StoredMap[] {
  return entries.map(({ row, draft }) => {
    const record = records.find(({ id }) => id === row.id);
    if (record === undefined) throw new Error(`${row.name} is no longer in My Content. Nothing was saved. Reload the page.`);
    const { uses, consumable } = readUsesDraft(draft.uses);
    const { ok, problems, item } = engine2014().validate.magicItem(withHomebrewUses(record.item as ItemRecord, uses, consumable));
    if (!ok)
      throw new Error(
        `${row.name}: ${withValues(problems, item)
          .map((problem) => problemText(problem.path.join(" "), problem))
          .join(" ")}`,
      );
    return item;
  });
}
