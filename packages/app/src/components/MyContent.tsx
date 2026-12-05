// My Content (ORC-72, ORC-73, ORC-423): the stored packs in a table, each with what it holds and a link to its page
// (PackPage.tsx); the .orcbrew export of all of them; and the stored custom magic items (ORC-77).
import { Button, ButtonLink, Checkbox, Menu, PixelIcon, Table, useConfirm } from "@orc-alchemy/ui";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { create } from "zustand";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { allPackItems, magicItemName, packContents } from "../engine/content.ts";
import { loadEngine } from "../engine/engine.ts";
import { exportOrcbrew, type PackProblems } from "../engine/orcbrew-export.ts";
import { orcbrewHomebrew, packOn, restorePacks, useHomebrew } from "../state/homebrew.ts";
import { skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { type MagicItemRecord, type PackRecord, packName } from "../storage/packs.ts";
import { reviewUsesPath, usesCount } from "./builders/review-uses.ts";
import { downloadText } from "./Export.tsx";
import { BUILDERS, packPath } from "./HomebrewBuilder.tsx";

export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
export type Report = (action: Promise<void>) => void;
export type AskDelete = (question: string, action: () => Promise<void>) => () => Promise<void>;

/**
 * The error of the last action of a page, with `report`, which shows the error if an action fails, and `askDelete`,
 * which makes a Delete click handler: it asks the question, and on yes runs and reports the action.
 */
export function useActions() {
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const report: Report = (action) => {
    setError(null);
    action.catch((e) => setError(message(e)));
  };
  const askDelete: AskDelete = (question, action) => async () => {
    if (await confirm(question, "Delete")) report(action());
  };
  return { error, setError, report, askDelete, confirmDialog };
}

/** Reads the stored homebrew once. `restored` is true when the read ends, also when it fails; onError gets the message then. */
export function useRestoredPacks(onError: (text: string) => void): boolean {
  const [restored, setRestored] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the read runs once, when the page opens.
  useEffect(() => {
    restorePacks()
      .catch((e) => onError(`The stored homebrew could not be read from this browser: ${message(e)}`))
      .finally(() => setRestored(true));
  }, []);
  return restored;
}

/** The old per-pack export pretty-printed. My Content and the page of a pack share the choice while the app is open. */
const usePretty = create<{ pretty: boolean }>(() => ({ pretty: true }));

/** The box of the pretty-print choice of the exports. */
export function PrettyBox() {
  const pretty = usePretty((state) => state.pretty);
  return <Checkbox label="Pretty-print exported files" checked={pretty} onCheckedChange={(next) => usePretty.setState({ pretty: next })} />;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** The items of the New content menu: the name of each form, and the name of one item of its type. */
const NEW_ITEMS = Object.entries(BUILDERS).map(([name, { one }]) => [name, capital(one)] as const);

/** The muted small text under a name or next to a field, for example the stored name of a pack. */
export const ASIDE = "font-sans text-[12.5px] text-ink-muted";

/**
 * The page: the New content menu, the link to the Import page, Export all and the pretty-print choice; the records
 * that could not be read; the table of the stored packs; and the magic items. A pack or item turned off is left out of
 * every character's build; Delete removes it from this browser.
 */
export function MyContent() {
  const packs = useHomebrew((state) => state.packs);
  const magicItems = useHomebrew((state) => state.magicItems);
  const quarantined = useHomebrew((state) => state.quarantined);
  const navigate = useNavigate();
  const { error, setError, report, askDelete, confirmDialog } = useActions();
  const restored = useRestoredPacks(setError);
  const empty = packs.length === 0 && quarantined.length === 0 && magicItems.length === 0;

  return (
    <>
      {confirmDialog}
      <h1 className={PAGE_TITLE}>My Content</h1>
      <p className="mt-1 max-w-[720px] text-ink-muted">Your homebrew packs and magic items. A pack or an item that is off is left out of each character.</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Menu label="New content" icon="plus" size="normal" items={NEW_ITEMS} onPick={(name) => navigate(`/content/new/${name}`)} />
        <ButtonLink icon="import" render={<Link to="/import" />}>
          Import a file
        </ButtonLink>
        {packs.length > 0 && (
          <>
            <OrcbrewExport label="Export all" />
            <PrettyBox />
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-4">
          {error}
        </p>
      )}
      {!restored && (
        <p role="status" className="mt-4">
          Reading the stored homebrew…
        </p>
      )}
      {quarantined.length > 0 && (
        <section aria-label="Unreadable homebrew packs" className="mt-6 space-y-1">
          <h2 className="text-lg font-bold">Packs that could not be read</h2>
          <ul>
            {quarantined.map(({ id, reason }) => (
              <li key={id}>
                The stored pack {id} could not be read, so it is not used. It is kept in this browser as it is. {reason}{" "}
                <Button
                  icon="trash"
                  onClick={askDelete(`Delete the unreadable pack ${id}?`, () => useHomebrew.getState().removeQuarantined(id))}
                  variant="link"
                >
                  Delete {id}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {packs.length > 0 && <Packs packs={packs} report={report} />}
      {magicItems.length > 0 && <MagicItems items={magicItems} report={report} askDelete={askDelete} />}
      {restored && empty && <p className="mt-6">There is no homebrew in this browser. Import an .orcbrew file, or make an item with New content.</p>}
    </>
  );
}

/**
 * The table of the stored packs: the name, which opens the page of the pack, what the pack holds, the number of its
 * items, the link to its Review uses page when some of its features may have uses, and its On box.
 */
function Packs({ packs, report }: { packs: PackRecord[]; report: Report }) {
  const skipped = useSkippedUses();
  return (
    <section aria-labelledby="my-content-packs" className="mt-6">
      <h2 id="my-content-packs" className="text-lg font-bold">
        Packs
      </h2>
      <Table
        aria-labelledby="my-content-packs"
        className="mt-2 max-w-[960px]"
        rows={packs}
        rowKey={(pack) => pack.id}
        columns={[
          {
            key: "pack",
            heading: "Pack",
            cell: (pack) => (
              <>
                <Link to={packPath(pack.id)} className="underline">
                  {packName(pack)}
                </Link>
                {pack.displayName !== undefined && <div className={ASIDE}>Stored name: {pack.id}</div>}
              </>
            ),
          },
          { key: "content", heading: "Content", cell: (pack) => packContents(pack.id, pack.plugin), hideNarrow: true },
          { key: "items", heading: "Items", cell: (pack) => allPackItems(pack.id, pack.plugin).length, align: "end" },
          {
            key: "uses",
            heading: "Uses",
            nowrap: true,
            cell: (pack) => {
              const count = usesCount(pack.plugin, skippedOf(skipped, pack.id));
              return (
                count > 0 && (
                  <Link to={reviewUsesPath(pack.id)} aria-label={`Review uses in ${pack.id}`} className="underline">
                    Review {count}
                  </Link>
                )
              );
            },
          },
          {
            key: "on",
            heading: "On",
            cell: (pack) => (
              <Checkbox
                aria-label={`${packName(pack)} on`}
                checked={packOn(pack)}
                onCheckedChange={(on) => report(useHomebrew.getState().setPackEnabled(pack.id, on))}
              />
            ),
          },
        ]}
      />
    </section>
  );
}

/** The stored magic items in a table, each with its On box, Edit and Delete. */
function MagicItems({ items, report, askDelete }: { items: MagicItemRecord[]; report: Report; askDelete: AskDelete }) {
  const named = items.map((record) => ({ ...record, name: magicItemName(record.item) || record.id }));
  return (
    <section aria-labelledby="my-content-magic-items" className="mt-8">
      <h2 id="my-content-magic-items" className="text-lg font-bold">
        Magic items
      </h2>
      <p className="max-w-[720px] text-[15px] text-ink-muted">
        Magic items come from a dmv-export bundle or the magic item form. They are not in .orcbrew files, because the old app has no magic-item homebrew.
      </p>
      <Table
        aria-labelledby="my-content-magic-items"
        className="mt-2 max-w-[960px]"
        rows={named}
        rowKey={({ id }) => id}
        columns={[
          { key: "name", heading: "Name", cell: ({ name }) => name },
          {
            key: "on",
            heading: "On",
            cell: ({ id, name, enabled }) => (
              <Checkbox aria-label={name} checked={enabled} onCheckedChange={(on) => report(useHomebrew.getState().setMagicItemEnabled(id, on))} />
            ),
          },
          {
            key: "edit",
            heading: <span className="sr-only">Edit</span>,
            nowrap: true,
            cell: ({ id, name }) => <EditLink to={`/content/edit/magicItem/${encodeURIComponent(id)}`} name={name} />,
          },
          {
            key: "delete",
            heading: <span className="sr-only">Delete</span>,
            nowrap: true,
            cell: ({ id, name }) => (
              <Button
                aria-label={`Delete ${name}`}
                onClick={askDelete(`Delete the magic item ${name} from this browser?`, () => useHomebrew.getState().removeMagicItem(id))}
                variant="link"
                icon="trash"
              >
                Delete
              </Button>
            ),
          },
        ]}
      />
    </section>
  );
}

/** The Edit link of a row of a table, named "Edit <name>". With state, the form knows the page that it opened from. */
export function EditLink({ to, name, state }: { to: string; name: string; state?: object }) {
  return (
    <Link to={to} state={state} aria-label={`Edit ${name}`} className="underline">
      <PixelIcon name="pencil" />
      Edit
    </Link>
  );
}

/**
 * Exports one pack as <pack>.orcbrew, or all packs as all-content.orcbrew,
 * with each disabled pack or item marked as the old app marks it. When
 * the old app would refuse the file, lists why and offers Export anyway.
 */
export function OrcbrewExport({ label, pack }: { label: string; pack?: string }) {
  const pretty = usePretty((state) => state.pretty);
  const [invalid, setInvalid] = useState<PackProblems[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(anyway: boolean) {
    setError(null);
    setInvalid(null);
    try {
      await loadEngine();
      const result = exportOrcbrew(orcbrewHomebrew(), { pack, pretty, anyway });
      if ("invalid" in result) setInvalid(result.invalid);
      else downloadText(result.fileName, result.text, "application/edn");
    } catch (e) {
      setError(message(e));
    }
  }

  return (
    <div>
      <Button icon="download" onClick={() => run(false)}>
        {label}
      </Button>
      {error && <p role="alert">{error}</p>}
      {invalid && (
        <div role="alert" aria-label={`Export problems${pack ? ` in ${pack}` : ""}`} className="mt-1">
          <p>The old app would refuse this file:</p>
          <ul className="ml-4 list-disc">
            {invalid.flatMap(({ pack: name, problems }) => problems.map((problem, i) => <li key={`${name}-${i}`}>{`${name}: ${problem}`}</li>))}
          </ul>
          <Button icon="download" onClick={() => run(true)}>
            Export anyway
          </Button>{" "}
          <span>It fills placeholders for the missing fields and repairs the items, as the old app did.</span>
        </div>
      )}
    </div>
  );
}
