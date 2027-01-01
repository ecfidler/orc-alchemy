// My Content (ORC-72, ORC-73, ORC-423): the stored packs in a table, each with what it holds and a link to its page
// (PackPage.tsx); the .orcbrew export of all of them; and the stored custom magic items (ORC-77).
import { Button, ButtonLink, Checkbox, Menu, SectionRule, Table } from "@orc-alchemy/ui";
import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { entryPath } from "../compendium/list.ts";
import { allPackItems, magicItemName, packContents } from "../engine/content.ts";
import { capitalized } from "../engine/sheet-text.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { packOn } from "../state/item-on.ts";
import { skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { type MagicItemRecord, type PackRecord, packName } from "../storage/packs.ts";
import { reviewUsesPath, usesCount } from "./builders/review-uses.ts";
import { useCreatureNames } from "./builders/use-creature-names.ts";
import { needsCreatures } from "./builders/wild-shape-pack.ts";
import {
  ASIDE,
  type AskDelete,
  EditLink,
  OrcbrewExport,
  PageStatus,
  PrettyBox,
  type Report,
  SavedToast,
  useActions,
  useRestoredPacks,
} from "./content-parts.tsx";
import { BUILDERS, magicItemEditPath, packPath } from "./HomebrewBuilder.tsx";
import { usePhoneTaps } from "./phone-taps.ts";
import { ReviewAbilitiesLine } from "./ReviewAbilities.tsx";

/** The items of the New content menu: the name of each form, and the name of one item of its type. */
const NEW_ITEMS = Object.entries(BUILDERS).map(([name, { one }]) => [name, capitalized(one)] as const);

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
  usePhoneTaps("my-content");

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
      <PageStatus error={error} restored={restored} />
      {quarantined.length > 0 && (
        <section aria-label="Unreadable homebrew packs" className="mt-6">
          <SectionRule>Packs that could not be read</SectionRule>
          {/* A long stored name with no space wraps, so the page does not scroll sideways. */}
          <ul className="ui-tap-links mt-2 max-w-[720px] space-y-2 [overflow-wrap:anywhere]">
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
      {restored && empty && (
        <p className="mt-6 max-w-[720px]">There is no homebrew in this browser. Import an .orcbrew file, or make an item with New content.</p>
      )}
      <SavedToast />
    </>
  );
}

/**
 * The table of the stored packs: the name, which opens the page of the pack, what the pack holds, the number of its
 * items, the link to its Review interactivity page when some of its features may have interactivity, and its In
 * characters box.
 */
function Packs({ packs, report }: { packs: PackRecord[]; report: Report }) {
  const skipped = useSkippedUses();
  const { creatures, ready } = useCreatureNames(useMemo(() => packs.map((pack) => pack.plugin), [packs]));
  return (
    <section aria-labelledby="my-content-packs" className="mt-6">
      <SectionRule id="my-content-packs">Packs</SectionRule>
      <Table
        aria-labelledby="my-content-packs"
        className="mt-3"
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
                {pack.displayName !== undefined && <div className={ASIDE}>Imported as: {pack.id}</div>}
              </>
            ),
          },
          { key: "content", heading: "Content", cell: (pack) => packContents(pack.id, pack.plugin), hideNarrow: true },
          { key: "items", heading: "Entries", cell: (pack) => allPackItems(pack.id, pack.plugin).length, align: "end", fit: true },
          {
            key: "uses",
            heading: "Interactivity",
            fit: true,
            cell: (pack) => {
              // The count of a pack with a circle waits for the creatures. Its text keeps the width of the column.
              if (!ready && needsCreatures(pack.plugin))
                return (
                  <span aria-hidden="true" className="invisible">
                    Review 1 feature
                  </span>
                );
              const count = usesCount(pack.plugin, skippedOf(skipped, pack.id), creatures);
              return (
                count > 0 && (
                  <Link
                    to={reviewUsesPath(pack.id)}
                    aria-label={`Review ${count} ${count === 1 ? "feature" : "features"} in ${packName(pack)}`}
                    className="underline"
                  >
                    Review {count} {count === 1 ? "feature" : "features"}
                  </Link>
                )
              );
            },
          },
          {
            key: "on",
            heading: "In characters",
            fit: true,
            cell: (pack) => (
              <Checkbox
                aria-label={`${packName(pack)} in characters`}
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

/** The stored magic items in a table, each with its On box, Edit and Delete. The name of an item that is on is a link to its Compendium entry. */
function MagicItems({ items, report, askDelete }: { items: MagicItemRecord[]; report: Report; askDelete: AskDelete }) {
  const named = items.map((record) => ({ ...record, name: magicItemName(record.item) || record.id }));
  return (
    <section aria-labelledby="my-content-magic-items" className="mt-8">
      <SectionRule id="my-content-magic-items">Magic items</SectionRule>
      <p className="mt-2 max-w-[720px] text-[15px] text-ink-muted">
        Magic items come from a Dungeon Master's Vault export (dmv-export.json) or from the magic item form. .orcbrew files cannot hold them.
      </p>
      <ReviewAbilitiesLine className="mt-2 max-w-[720px]" />
      <Table
        aria-labelledby="my-content-magic-items"
        className="mt-3"
        rows={named}
        rowKey={({ id }) => id}
        columns={[
          {
            key: "name",
            heading: "Name",
            // The Compendium has no entry for an item with no name, whose key is empty.
            cell: ({ id, name, enabled }) =>
              enabled && id !== "" ? (
                <Link to={entryPath({ type: "magic-items", source: "Homebrew", key: id })} className="underline">
                  {name}
                </Link>
              ) : (
                name
              ),
          },
          {
            key: "on",
            heading: "In characters",
            fit: true,
            cell: ({ id, name, enabled }) => (
              <Checkbox aria-label={name} checked={enabled} onCheckedChange={(on) => report(useHomebrew.getState().setMagicItemEnabled(id, on))} />
            ),
          },
          {
            key: "edit",
            heading: <span className="sr-only">Edit</span>,
            fit: true,
            cell: ({ id, name }) => <EditLink to={magicItemEditPath(id)} name={name} />,
          },
          {
            key: "delete",
            heading: <span className="sr-only">Delete</span>,
            fit: true,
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
