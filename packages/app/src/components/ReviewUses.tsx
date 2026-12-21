// The Review uses page (ORC-207, docs/design/homebrew-forms.md, "Suggested
// uses", "Review uses page"): the features of one stored pack that have no
// uses and whose text gives suggested uses or a hint, each in a row with
// the uses control of the forms. Save writes the checked rows to the stored
// pack, as the forms write them, and skips the unchecked rows that have a
// suggestion. Nothing is stored before Save, so a changed page asks before
// the user leaves it (ORC-214). The rows have no preview, so a pack with
// hundreds of rows stays quick. The page has the frame of a homebrew form
// (ORC-491): the Back button, the page title, and the bar with Save at the
// foot of the window. What a Save did shows in the status toast.
import { Button, Checkbox, Toast } from "@orc-alchemy/ui";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import type { Choice } from "../engine/builder-choices.ts";
import { sameRecord } from "../engine/content.ts";
import { AMOUNT_KEY } from "../resources/pack-keys.ts";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { replaceSkipped, skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { Card, SelectField, WithChoices } from "./builders/fields.tsx";
import {
  hasSuggestion,
  levelName,
  type PageDraft,
  type PageRow,
  pageChanges,
  pageRows,
  type RowChoice,
  reviewUsesPath,
  rowsToSave,
  shiftSkipped,
  startDraft,
  type UsesRow,
  usesCountText,
} from "./builders/review-uses.ts";
import { UsesControl } from "./builders/UsesControl.tsx";
import { BackToMyContent, MyContentNotFound, PackNotFound } from "./content-parts.tsx";
import { useLeaveGuard } from "./leave-guard.tsx";
import { usePageTitle } from "./page-title.ts";
import { usePhoneTaps } from "./phone-taps.ts";
import { Quotes, ReviewResourceRow, ROW_TAG } from "./ReviewResourceRow.tsx";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The words of the review link: "Review it" or "Review them". The name of a link that names its pack starts with them. */
const reviewText = (count: number) => (count === 1 ? "Review it" : "Review them");

/**
 * "N features may have interactivity to set up. Review them", with the link
 * to the pack's page, for the import log and My Content. With namePack, the
 * link is named "Review them in <pack>", for a page that shows more
 * than one pack.
 */
export function ReviewUsesLink({ pack, count, namePack = false }: { pack: string; count: number; namePack?: boolean }) {
  return (
    <>
      {usesCountText(count)}.{" "}
      <Link to={reviewUsesPath(pack)} aria-label={namePack ? `${reviewText(count)} in ${pack}` : undefined} className="underline">
        {reviewText(count)}
      </Link>
    </>
  );
}

/** The route's page: the rows of the pack :pack, once the stored packs are read. */
export function ReviewUses() {
  const { pack = "" } = useParams();
  const record = useHomebrew((state) => state.packs.find((p) => p.id === pack));
  const [restore, setRestore] = useState<{ done: boolean; error: string | null }>({ done: false, error: null });

  useEffect(() => {
    restorePacks().then(
      () => setRestore({ done: true, error: null }),
      (e) => setRestore({ done: true, error: `The stored homebrew could not be read from this browser: ${message(e)}` }),
    );
  }, []);

  // The page has the phone taps and the bar of the forms (index.css).
  usePhoneTaps("forms");

  if (restore.error !== null)
    return (
      <p role="alert" className="text-danger">
        {restore.error}
      </p>
    );
  if (!restore.done) return <p role="status">Reading the stored homebrew…</p>;
  if (record === undefined) return <PackNotFound pack={pack} />;
  return <Review pack={pack} plugin={record.plugin} />;
}

function Review({ pack, plugin }: { pack: string; plugin: object }) {
  const rows = pageRows(plugin);
  const skipped = useSkippedUses((state) => skippedOf(state, pack));
  const [showSkipped, setShowSkipped] = useState(false);
  // A new round of rows after each Save, so the rows that stay start again from the stored pack.
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState("");
  const skippedCount = rows.filter((row) => skipped.includes(row.id)).length;
  const shown = showSkipped ? rows : rows.filter((row) => !skipped.includes(row.id));

  const noRows = shown.length === 0 && skippedCount === 0;
  // The page title, also of the frame of a pack with no rows. It is the tab title too (ORC-512).
  const title = `Review interactivity: ${pack}`;
  usePageTitle(title);

  return (
    <>
      {noRows ? (
        // A pack with no rows has the frame of the Not found page: there is nothing to save.
        <MyContentNotFound heading={title}>
          <p>No feature in this pack needs interactivity.</p>
        </MyContentNotFound>
      ) : (
        <>
          <BackToMyContent />
          <h1 className={`mt-5 [overflow-wrap:anywhere] ${PAGE_TITLE}`}>{title}</h1>
          <p className="mt-3">
            These features have no interactivity yet, but their text may describe some, such as uses per rest or a resource. Check the rows to save, and change
            a suggestion where it is not right. Save writes the checked rows to the pack. An unchecked row with a suggestion is then skipped in this browser.
          </p>
          <WithChoices>
            {({ classes }) => (
              <Rows
                key={round}
                classes={classes}
                pack={pack}
                plugin={plugin}
                rows={shown}
                skipped={skipped}
                showSkipped={showSkipped}
                onShowSkipped={setShowSkipped}
                skippedCount={skippedCount}
                onSaved={(text) => {
                  setStatus(text);
                  setRound((n) => n + 1);
                }}
              />
            )}
          </WithChoices>
        </>
      )}
      {/* What the last Save did comes and goes, so it is in the toast and moves no row (page-rules.md). The toast is
          outside the two frames: it stays mounted when the last Save leaves no row, so a screen reader hears it. */}
      <Toast status={status} statusKey={round} />
    </>
  );
}

/**
 * The toolbar, the rows by item, and Save. The user's changes to a row stay
 * while Show skipped hides and shows rows. classes is the class list of the
 * forms, which names the class of a subclass feature.
 */
function Rows({
  classes,
  pack,
  plugin,
  rows,
  skipped,
  showSkipped,
  onShowSkipped,
  skippedCount,
  onSaved,
}: {
  classes: Choice[];
  pack: string;
  plugin: object;
  rows: PageRow[];
  skipped: string[];
  showSkipped: boolean;
  onShowSkipped: (show: boolean) => void;
  skippedCount: number;
  onSaved: (status: string) => void;
}) {
  const starts = useMemo(() => new Map(rows.map((row) => [row.id, startDraft(row, skipped.includes(row.id))])), [rows, skipped]);
  const [drafts, setDrafts] = useState<Record<string, PageDraft>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draftOf = (row: PageRow) => drafts[row.id] ?? starts.get(row.id)!;
  const byId = (id: string) => (starts.has(id) ? (drafts[id] ?? starts.get(id)) : undefined);
  // The rows that Save writes: checked, with something to store, and with the row of their new resource.
  const savedRows = rowsToSave(rows, byId);
  const saved = new Set(savedRows.map(({ row }) => row.id));
  // An option row waits for the row of its new resource: why, while that row stores nothing.
  const needsOf = (row: PageRow) => {
    if (row.kind === "uses" || row.kind === "resource" || row.needs === undefined) return undefined;
    const resource = rows.find((r) => r.id === row.needs);
    if (resource && saved.has(resource.id)) return undefined;
    return resource
      ? `This row needs the resource of the row “${resource.featureName}”. Check that row first.`
      : "This row needs the resource of a skipped row. Turn on Show skipped, and check that row first.";
  };
  const checkedRows = rows.filter((row) => draftOf(row).checked && needsOf(row) === undefined);
  const allChecked = rows.length > 0 && rows.every((row) => draftOf(row).checked);
  // The box of all the rows is mixed when some rows are checked, as the box in the On heading of the page of a pack.
  const someChecked = !allChecked && rows.some((row) => draftOf(row).checked);
  // Changed when a shown row is not as it started. Show skipped is not a change, and a Save starts the rows again.
  const changed = rows.some((row) => drafts[row.id] !== undefined && !sameRecord(drafts[row.id], starts.get(row.id)));
  const guard = useLeaveGuard(changed, "The interactivity on this page has changes that are not saved. Leave anyway?");

  const change = useCallback(
    (id: string, next: (draft: PageDraft) => PageDraft) => setDrafts((all) => ({ ...all, [id]: next(all[id] ?? starts.get(id)!) })),
    [starts],
  );
  const checkAll = (checked: boolean) =>
    setDrafts((all) => Object.fromEntries(rows.map((row) => [row.id, { ...(all[row.id] ?? starts.get(row.id)!), checked }])));

  async function save() {
    setError(null);
    setSaving(true);
    try {
      // The items as stored now, each with the drafts of its saved rows.
      const stored = useHomebrew.getState().packs.find((p) => p.id === pack)?.plugin ?? plugin;
      const changes = pageChanges(stored, savedRows);
      if (changes.length > 0) await useHomebrew.getState().saveItems(pack, changes);
      // The ids to skip are of the rows before the write: the skipped rows before, without the saved rows, and the
      // unchecked rows with a suggestion. Then the ids of the features that moved down get their new index.
      const skip = rows.filter((row) => hasSuggestion(row) && !saved.has(row.id)).map((row) => row.id);
      const before = skippedOf(useSkippedUses.getState(), pack).filter((id) => !saved.has(id));
      const merged = [...new Set([...before, ...skip])];
      replaceSkipped(
        pack,
        shiftSkipped(
          merged,
          savedRows.map(({ row }) => row),
        ),
      );
      onSaved(`Saved ${rowsText(saved.size)}. Skipped ${skip.length}.`);
    } catch (e) {
      setError(message(e));
      setSaving(false);
    }
  }

  // The rows of one item go together, under its name.
  const items: PageRow[][] = [];
  for (const row of rows) {
    const last = items.at(-1);
    if (last && last[0].contentType === row.contentType && last[0].key === row.key) last.push(row);
    else items.push([row]);
  }

  return (
    <>
      {guard.dialog}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-b-[1.5px] border-rule-strong pb-2">
        <Checkbox label="All rows" checked={allChecked} mixed={someChecked} onCheckedChange={checkAll} disabled={rows.length === 0} />
        <Checkbox label={`Show skipped (${skippedCount})`} name="Show skipped" checked={showSkipped} onCheckedChange={onShowSkipped} />
      </div>
      {rows.length === 0 && <p className="mt-4">Every row is skipped. Turn on Show skipped to see them.</p>}
      <div className="mt-4 space-y-6">
        {items.map((itemRows) => {
          const { one, itemName, contentType, key } = itemRows[0];
          return (
            <section key={`${contentType}/${key}`} aria-label={`${itemName} (${one})`} className="space-y-[10px]">
              <h2 className="text-lg font-bold">
                {itemName} <span className="font-sans text-sm font-normal text-ink-muted">{one}</span>
              </h2>
              {itemRows.map((row) => {
                const draft = draftOf(row);
                if (row.kind === "uses" && draft.kind === "uses")
                  return <Row key={row.id} row={row} levelName={levelName(row, classes)} draft={draft} skipped={skipped.includes(row.id)} onChange={change} />;
                if (row.kind === "uses" || draft.kind === "uses") return null;
                return <ReviewResourceRow key={row.id} row={row} draft={draft} skipped={skipped.includes(row.id)} needs={needsOf(row)} onChange={change} />;
              })}
            </section>
          );
        })}
      </div>
      {/* The bar stays at the foot of the window, as the bar of a homebrew form, so Save is in reach from each row of a
          long page (index.css). The count of the checked rows is beside Save. A save that fails says why in the bar. */}
      <div data-form-bar="" className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="solid" icon="check" onClick={() => void save()} disabled={saving}>
          Save {rowsText(saved.size)}
        </Button>
        <span className="font-sans text-[13.5px] text-ink-muted" aria-live="polite">
          {checkedRows.length} of {rows.length} checked
        </span>
        {error && (
          <p role="alert" className="min-w-0 basis-full text-danger sm:basis-auto">
            {error}
          </p>
        )}
      </div>
    </>
  );
}

/** The draft of a row of plain uses. */
type UsesDraft = Extract<PageDraft, { kind: "uses" }>;

/** "1 row", "6 rows". */
const rowsText = (n: number) => `${n} ${n === 1 ? "row" : "rows"}`;

/**
 * One feature: its checkbox, the text that it matched with the phrases
 * marked, the type and the uses control. Uses filled in the control check
 * the row; None unchecks it.
 */
const Row = memo(function Row({
  row,
  levelName,
  draft,
  skipped,
  onChange,
}: {
  row: UsesRow;
  levelName: string | null;
  draft: UsesDraft;
  skipped: boolean;
  onChange: (id: string, next: (draft: PageDraft) => PageDraft) => void;
}) {
  const { id, name, uses, type } = row;
  const feature = { ...row.feature, "~:frequency": draft.choice.frequency, [AMOUNT_KEY]: draft.choice.amount };
  const set = (next: (d: UsesDraft) => UsesDraft) => onChange(id, (d) => (d.kind === "uses" ? next(d) : d));
  const setType = (value: unknown) => set((d) => ({ ...d, choice: { ...d.choice, type: value } }));
  const setUses = (frequency: RowChoice["frequency"], amount: RowChoice["amount"]) =>
    set((d) => ({ checked: frequency !== undefined, kind: "uses", choice: { ...d.choice, frequency, amount } }));
  return (
    <Card
      top={
        <>
          <Checkbox
            label={<span className="font-bold">{row.featureName}</span>}
            name={name}
            checked={draft.checked}
            onCheckedChange={(checked) => set((d) => ({ ...d, checked }))}
          />
          {skipped && <span className={ROW_TAG}>Skipped</span>}
          {uses.kind === "hint" && <span className={ROW_TAG}>No suggestion</span>}
        </>
      }
    >
      <Quotes text={String(row.feature["~:description"])} matches={type ? [uses.match, type.suggestion.match] : [uses.match]} />
      {uses.kind === "hint" && <p className="text-[14.5px] text-ink-muted">The text may describe interactivity, but gives no clear amount. Set it by hand.</p>}
      {type && (
        <div className="flex">
          <SelectField label="Type" name={`${name} type`} value={draft.choice.type ?? ""} options={row.types} onSelect={setType} />
        </div>
      )}
      <UsesControl name={name} feature={feature} onChange={setUses} levelName={levelName} preview={false} />
    </Card>
  );
});
