// The page Review abilities: Magic items (ORC-569, docs/design/homebrew-forms.md, "Review abilities: Magic items"): the
// homebrew magic items that have no uses and whose text gives suggested uses or a hint, each in a row with the uses
// fields of the magic item form. It has the rules and the frame of the Review uses page of a pack (ReviewUses.tsx):
// Save writes the checked rows and skips the unchecked rows that have a suggestion, and nothing is stored before Save.
import { Checkbox, Toast } from "@orc-alchemy/ui";
import { memo, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { plural } from "../compendium/list.ts";
import { sameRecord } from "../engine/content.ts";
import type { UsesProblems } from "../items/uses-form.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { replaceSkippedItems, useSkippedItems } from "../state/skipped-uses.ts";
import { goToFirstProblem } from "./builders/checked-form.tsx";
import { Card, useAfterRender } from "./builders/fields.tsx";
import {
  type AbilityDraft,
  type AbilityRow,
  abilityItems,
  abilityProblems,
  abilityRows,
  countedRows,
  isFilled,
  isSaved,
  REVIEW_ABILITIES_PATH,
  startAbility,
  suggests,
} from "./builders/review-abilities.ts";
import { MyContentNotFound, useRestoredPacks } from "./content-parts.tsx";
import { ItemUsesFields } from "./ItemUsesForm.tsx";
import { useLeaveGuard } from "./leave-guard.tsx";
import { usePageTitle } from "./page-title.ts";
import { usePhoneTaps } from "./phone-taps.ts";
import { Quotes, ROW_TAG } from "./ReviewResourceRow.tsx";
import { ReviewBar, ReviewHeader, ReviewToolbar, rowsText } from "./review-page.tsx";
import { useReviewRows } from "./review-rows.ts";

/** The page title. It is the tab title too. */
const TITLE = "Review abilities: Magic items";

/**
 * The line "N magic items may have active abilities to track during play. Review them", with the link to the page, for
 * My Content and the import result. The number is of all the magic items with a suggestion that are not skipped, as the
 * page lists them. With 0 there is no line. With `among`, the line shows only when one of the counted items has one of
 * these keys: the items of an imported file.
 */
export function ReviewAbilitiesLine({ among, className }: { among?: readonly string[]; className?: string }) {
  const magicItems = useHomebrew((state) => state.magicItems);
  const skipped = useSkippedItems();
  const counted = countedRows(magicItems, skipped);
  if (counted.length === 0 || (among && !counted.some((row) => among.includes(row.id)))) return null;
  return (
    <p className={`ui-tap-links ${className ?? ""}`}>
      {plural(counted.length, "magic item", "magic items")} may have active abilities to track during play.{" "}
      <Link to={REVIEW_ABILITIES_PATH} className="underline">
        {counted.length === 1 ? "Review it" : "Review them"}
      </Link>
    </p>
  );
}

/** The route's page, once the stored magic items are read. */
export function ReviewAbilities() {
  const [error, setError] = useState<string | null>(null);
  const restored = useRestoredPacks(setError);
  usePageTitle(TITLE);
  // The page has the phone taps and the bar of the forms (index.css).
  usePhoneTaps("forms");

  if (error !== null)
    return (
      <p role="alert" className="text-danger">
        {error}
      </p>
    );
  if (!restored) return <p role="status">Reading the stored homebrew…</p>;
  return <Review />;
}

function Review() {
  const magicItems = useHomebrew((state) => state.magicItems);
  const skipped = useSkippedItems();
  const [showSkipped, setShowSkipped] = useState(false);
  // A new round of rows after each Save, so the rows that stay start again from the stored items.
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState("");
  const rows = useMemo(() => abilityRows(magicItems), [magicItems]);
  const shown = useMemo(() => (showSkipped ? rows : rows.filter((row) => !skipped.includes(row.id))), [rows, skipped, showSkipped]);

  return (
    <>
      {rows.length === 0 ? (
        // With no rows, the page has the frame of the Not found page: there is nothing to save.
        <MyContentNotFound heading={TITLE}>
          <p>No magic item has abilities to be reviewed.</p>
        </MyContentNotFound>
      ) : (
        <>
          <ReviewHeader title={TITLE} />
          <p className="mt-3">The text of these magic items may give abilities. Check the abilities in each row, then save. Nothing changes until you save.</p>
          <Rows
            key={round}
            rows={shown}
            skipped={skipped}
            skippedCount={rows.filter((row) => skipped.includes(row.id)).length}
            showSkipped={showSkipped}
            onShowSkipped={setShowSkipped}
            onSaved={(text) => {
              setStatus(text);
              setRound((n) => n + 1);
            }}
          />
        </>
      )}
      {/* Outside the two frames, so it stays mounted when the last Save leaves no row, and a screen reader hears it. */}
      <Toast status={status} statusKey={round} />
    </>
  );
}

/** The toolbar, the rows, and Save. The user's changes to a row stay while Show skipped hides and shows rows. */
function Rows({
  rows,
  skipped,
  skippedCount,
  showSkipped,
  onShowSkipped,
  onSaved,
}: {
  rows: AbilityRow[];
  skipped: string[];
  skippedCount: number;
  showSkipped: boolean;
  onShowSkipped: (show: boolean) => void;
  onSaved: (status: string) => void;
}) {
  const { starts, drafts, draftOf, allChecked, someChecked, change, checkAll, saving, error, clearError, save } = useReviewRows(rows, skipped, startAbility);
  // Changed when a shown row is not as it started. Show skipped is not a change, and a Save starts the rows again.
  const changed = rows.some((row) => drafts[row.id] !== undefined && !sameRecord(drafts[row.id], starts.get(row.id)));
  const guard = useLeaveGuard(changed, "The abilities on this page have changes that are not saved. Leave anyway?");
  // The problems that the last try to save found, by row. A problem shows until its field is correct.
  const [found, setFound] = useState<ReadonlyMap<string, UsesProblems>>(new Map());
  const list = useRef<HTMLDivElement>(null);
  const afterRender = useAfterRender();
  // The rows that Save writes: checked, with something to store.
  const saved = rows.map((row) => ({ row, draft: draftOf(row) })).filter(({ draft }) => isSaved(draft));
  const problems = abilityProblems(saved);
  const checked = rows.filter((row) => draftOf(row).checked).length;

  /** Writes the saved rows, and skips the unchecked rows with a suggestion. */
  async function write() {
    // The items as stored now, in one write.
    const homebrew = useHomebrew.getState();
    if (saved.length > 0) await homebrew.loadMagicItems(abilityItems(homebrew.magicItems, saved));
    const savedIds = saved.map(({ row }) => row.id);
    const skip = rows.filter((row) => suggests(row) && !savedIds.includes(row.id)).map((row) => row.id);
    replaceSkippedItems([...new Set([...useSkippedItems.getState().filter((id) => !savedIds.includes(id)), ...skip])]);
    onSaved(`Saved ${rowsText(saved.length)}. Skipped ${skip.length}.`);
  }
  function saveRows() {
    clearError();
    setFound(problems);
    if (problems.size > 0) {
      afterRender(() => goToFirstProblem(list.current));
      return;
    }
    void save(write);
  }

  return (
    <>
      {guard.dialog}
      <ReviewToolbar
        rows={rows.length}
        allChecked={allChecked}
        someChecked={someChecked}
        onCheckAll={checkAll}
        skipped={skippedCount}
        showSkipped={showSkipped}
        onShowSkipped={onShowSkipped}
      />
      <div ref={list} className="mt-4">
        {rows.map((row) => (
          <section key={row.id} aria-label={row.name} className="[&+&]:mt-[10px]">
            <Row
              row={row}
              draft={draftOf(row)}
              skipped={skipped.includes(row.id)}
              problems={stillWrong(found.get(row.id), problems.get(row.id))}
              onChange={change}
            />
          </section>
        ))}
      </div>
      <ReviewBar saved={saved.length} checked={checked} rows={rows.length} saving={saving} error={error} onSave={saveRows} />
    </>
  );
}

const NO_PROBLEMS: UsesProblems = {};

/** The problems that a try to save found and that the fields still have. */
function stillWrong(found: UsesProblems | undefined, now: UsesProblems | undefined): UsesProblems {
  if (found === undefined || now === undefined) return NO_PROBLEMS;
  return Object.fromEntries(Object.entries(now).filter(([field]) => field in found));
}

/**
 * One magic item: its checkbox, the sentences that the rules matched with the phrases marked, and the uses fields. A
 * change of the fields checks the row, and fields with nothing to store uncheck it.
 */
const Row = memo(function Row({
  row,
  draft,
  skipped,
  problems,
  onChange,
}: {
  row: AbilityRow;
  draft: AbilityDraft;
  skipped: boolean;
  problems: UsesProblems;
  onChange: (id: string, next: (draft: AbilityDraft) => AbilityDraft) => void;
}) {
  const { id, name, reading } = row;
  const hint = reading.kind === "hint";
  return (
    <Card
      top={
        <>
          <Checkbox
            label={<span className="font-bold">{name}</span>}
            name={name}
            checked={draft.checked}
            onCheckedChange={(checked) => onChange(id, (d) => ({ ...d, checked }))}
          />
          {skipped && <span className={ROW_TAG}>Skipped</span>}
          {hint && <span className={ROW_TAG}>No suggestion</span>}
        </>
      }
    >
      <Quotes text={reading.description} matches={reading.matches} />
      {hint && <p className="text-[14.5px] text-ink-muted">The text may describe abilities, but gives no clear amount. Set them by hand.</p>}
      <ItemUsesFields name={name} nameAll value={draft.uses} onChange={(uses) => onChange(id, () => ({ checked: isFilled(uses), uses }))} problems={problems} />
    </Card>
  );
});
