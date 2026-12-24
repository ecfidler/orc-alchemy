// The parts that the Review uses page of a pack (ReviewUses.tsx) and the page Review abilities: Magic items
// (ReviewAbilities.tsx, ORC-569) share: the Back button with the page title, the row of "All rows" and "Show skipped",
// and the bar with Save at the foot of the window (docs/design/homebrew-forms.md, "Review uses page").
import { Button, Checkbox } from "@orc-alchemy/ui";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { plural } from "../compendium/list.ts";
import { BackToMyContent } from "./content-parts.tsx";

/** "1 row", "6 rows". */
export const rowsText = (n: number) => plural(n, "row", "rows");

/** The Back button, then the page title. */
export function ReviewHeader({ title }: { title: string }) {
  return (
    <>
      <BackToMyContent />
      <h1 className={`mt-5 [overflow-wrap:anywhere] ${PAGE_TITLE}`}>{title}</h1>
    </>
  );
}

/**
 * The two boxes above the rows, on a rule, and the line for a page whose rows are all hidden. `rows` is the number of
 * rows that the page shows, and `skipped` the number of skipped rows, also while they show.
 */
export function ReviewToolbar({
  rows,
  allChecked,
  someChecked,
  onCheckAll,
  skipped,
  showSkipped,
  onShowSkipped,
}: {
  rows: number;
  allChecked: boolean;
  someChecked: boolean;
  onCheckAll: (checked: boolean) => void;
  skipped: number;
  showSkipped: boolean;
  onShowSkipped: (show: boolean) => void;
}) {
  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-b-[1.5px] border-rule-strong pb-2">
        <Checkbox label="All rows" checked={allChecked} mixed={someChecked} onCheckedChange={onCheckAll} disabled={rows === 0} />
        <Checkbox label={`Show skipped (${skipped})`} name="Show skipped" checked={showSkipped} onCheckedChange={onShowSkipped} />
      </div>
      {rows === 0 && <p className="mt-4">Every row is skipped. Turn on Show skipped to see them.</p>}
    </>
  );
}

/**
 * The bar stays at the foot of the window, as the bar of a homebrew form, so Save is in reach from each row of a long
 * page (index.css). The count of the checked rows is beside Save. A save that fails says why in the bar. `saved` is the
 * number of rows that Save writes.
 */
export function ReviewBar({
  saved,
  checked,
  rows,
  saving,
  error,
  onSave,
}: {
  saved: number;
  checked: number;
  rows: number;
  saving: boolean;
  error: string | null;
  onSave: () => void;
}) {
  return (
    <div data-form-bar="" className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button variant="solid" icon="check" onClick={onSave} disabled={saving}>
        Save {rowsText(saved)}
      </Button>
      <span className="font-sans text-[13.5px] text-ink-muted" aria-live="polite">
        {checked} of {rows} checked
      </span>
      {error && (
        <p role="alert" className="min-w-0 basis-full text-danger sm:basis-auto">
          {error}
        </p>
      )}
    </div>
  );
}
