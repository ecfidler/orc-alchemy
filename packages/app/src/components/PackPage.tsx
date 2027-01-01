// The page of one stored pack (ORC-423), from the packs table of My Content: its On box, its export, its Display
// name field (ORC-412), Delete, the link to its Review uses page, and its items in one table. A content type that the
// pack does not hold is not on the page. The name of an item that the Compendium shows is a link to its entry (ORC-400).
// The Type filter shows the items of one type, and the box in the On heading turns the shown items on or off (ORC-427).

import { tag } from "@orc-alchemy/engine/2014/stored";
import { Button, Checkbox, FieldLabel, Select, Table, TextInput } from "@orc-alchemy/ui";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { itemPath } from "../compendium/EntryText.tsx";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { isPack, makeIndex, type SrdContent, TYPES } from "../compendium/index.ts";
import { allPackItems, packContents } from "../engine/content.ts";
import type { ContentType, Homebrew } from "../engine/engine-2014.ts";
import { capitalized } from "../engine/sheet-text.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { itemOn, packOn } from "../state/item-on.ts";
import { skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { displayNameOf, type PackRecord, packName } from "../storage/packs.ts";
import { usesCount } from "./builders/review-uses.ts";
import { useCreatureNames } from "./builders/use-creature-names.ts";
import {
  ASIDE,
  type AskDelete,
  BackToMyContent,
  EditLink,
  OrcbrewExport,
  PackNotFound,
  PageStatus,
  PrettyBox,
  type Report,
  SavedToast,
  useActions,
  useRestoredPacks,
} from "./content-parts.tsx";
import { editPath, type FromPack } from "./HomebrewBuilder.tsx";
import { usePageTitle } from "./page-title.ts";
import { usePhoneTaps } from "./phone-taps.ts";
import { ReviewUsesLink } from "./ReviewUses.tsx";
import { useDraft } from "./use-draft.ts";

/** The SRD content with no items: the page links only pack items, so it does not load the engine. */
const NO_SRD: SrdContent = {
  classes: [],
  subclasses: [],
  spells: [],
  races: [],
  subraces: [],
  backgrounds: [],
  feats: [],
  invocations: [],
  boons: [],
  weapons: [],
  armor: [],
  gear: [],
  "magic-items": [],
  monsters: [],
};

/**
 * The address of the Compendium entry of each item of the pack, by its content type and its key in the pack, each on
 * a line of its own. The index leaves out a pack that is off and an item that is off, so these have no address. A pact
 * boon has the address of the Pact Boon feature of the Warlock that a character gets (spec "My Content").
 */
function entryLinks(homebrew: Homebrew | undefined, pack: string): Map<string, string> {
  const index = makeIndex(NO_SRD, homebrew);
  const links = new Map<string, string>();
  for (const { word, contentType } of TYPES)
    for (const item of index.items(word))
      if (isPack(item.source) && item.source.pack === pack) links.set(`${contentType}\n${item.packKey}`, itemPath(index, item));
  return links;
}

/** The route's page: the pack :pack, once the stored packs are read. */
export function PackPage() {
  const { pack = "" } = useParams();
  const record = useHomebrew((state) => state.packs.find((p) => p.id === pack));
  const actions = useActions();
  const restored = useRestoredPacks(actions.setError);
  usePhoneTaps("my-content");

  // While Delete the pack runs, the pack leaves the store before My Content opens. The page shows nothing then.
  const [deleting, setDeleting] = useState(false);

  if (record !== undefined) return <Pack key={record.id} pack={record} actions={actions} onDeleting={setDeleting} />;
  if (deleting) return null;
  if (restored && actions.error === null) return <PackNotFound pack={pack} />;
  return (
    <>
      <BackToMyContent />
      <PageStatus error={actions.error} restored={restored} />
    </>
  );
}

function Pack({ pack, actions, onDeleting }: { pack: PackRecord; actions: ReturnType<typeof useActions>; onDeleting: (deleting: boolean) => void }) {
  const { id, plugin } = pack;
  const { error, report, askDelete, confirmDialog } = actions;
  const navigate = useNavigate();
  const name = packName(pack);
  usePageTitle(name);
  const homebrew = useHomebrew((state) => state.homebrew);
  const links = useMemo(() => entryLinks(homebrew, id), [homebrew, id]);
  const draft = useDraft(
    pack.displayName ?? "",
    (text) => {
      report(useHomebrew.getState().setPackDisplayName(id, text));
      return true;
    },
    (text) => displayNameOf(id, text) ?? "",
  );
  // The count of a pack with a circle waits for the creatures, and its line keeps its space.
  const { creatures, ready } = useCreatureNames(useMemo(() => [plugin], [plugin]));
  const uses = usesCount(
    plugin,
    useSkippedUses((state) => skippedOf(state, id)),
    creatures,
  );
  const remove = askDelete(`Delete the pack ${name} from this browser?`, async () => {
    onDeleting(true);
    try {
      await useHomebrew.getState().remove(id);
      navigate("/content");
    } catch (e) {
      onDeleting(false);
      throw e;
    }
  });

  return (
    <>
      {confirmDialog}
      <BackToMyContent />
      {/* The title is 20px under the button, as in a Compendium entry and on the Not found page. A long name with no
          space wraps. */}
      <h1 className={`mt-5 [overflow-wrap:anywhere] ${PAGE_TITLE}`}>{name}</h1>
      <p className="mt-1 text-[15px] text-ink-muted">{packContents(id, plugin)}</p>
      <div className="ui-tap-links mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Checkbox
          label="In characters"
          name={`${name} in characters`}
          checked={packOn(pack)}
          onCheckedChange={(on) => report(useHomebrew.getState().setPackEnabled(id, on))}
        />
        <OrcbrewExport label="Export" pack={id} />
        <PrettyBox />
        <Button icon="trash" onClick={remove} variant="link">
          Delete the pack
        </Button>
      </div>
      {/* The label is above the field at each width, as in a form. The stored name is next to the field, at its foot. */}
      <div className="mt-4 flex flex-wrap items-end gap-x-3 gap-y-1">
        <FieldLabel label="Display name" className="w-full min-w-0 sm:w-[26rem] sm:max-w-full">
          <TextInput
            aria-label={`Display name of ${id}`}
            value={draft.text}
            onValueChange={draft.setText}
            onBlur={draft.commit}
            onKeyDown={(event) => event.key === "Enter" && draft.commit()}
            className="w-full"
          />
        </FieldLabel>
        {pack.displayName !== undefined && <span className={`pb-[7px] [overflow-wrap:anywhere] ${ASIDE}`}>Imported as: {id}</span>}
      </div>
      {error && (
        <p role="alert" className="mt-4 max-w-[720px] text-danger">
          {error}
        </p>
      )}
      {(uses > 0 || !ready) && (
        <p aria-hidden={ready ? undefined : true} className={`ui-tap-links mt-4 ${ready ? "" : "invisible"}`}>
          <ReviewUsesLink pack={id} count={Math.max(uses, 1)} />
        </p>
      )}
      <Items pack={pack} links={links} report={report} askDelete={askDelete} />
      <SavedToast />
    </>
  );
}

/**
 * The Type filter's options: all the types, then each type that the pack holds, with its count. The items are in the
 * order of the content types, so the options are too.
 */
function typeOptions(items: readonly { type: ContentType; many: string }[]): [ContentType | null, string][] {
  const counts = new Map<ContentType, { many: string; count: number }>();
  for (const { type, many } of items) counts.set(type, { many, count: (counts.get(type)?.count ?? 0) + 1 });
  return [
    [null, `All types (${items.length})`],
    ...[...counts].map(([type, { many, count }]): [ContentType, string] => [type, `${capitalized(many)} (${count})`]),
  ];
}

/**
 * The items of the pack in one table, in the order of the content types: the name, the type, the On box, Edit for a
 * type with a form, and Delete. A name with an address in links is a link to its entry. With two types or more, the
 * Type filter shows the items of one type. The box in the On heading is checked when all the shown items are on,
 * mixed when some are on, and a click turns all the shown items on, or off when all are on, in one write.
 */
function Items({ pack, links, report, askDelete }: { pack: PackRecord; links: Map<string, string>; report: Report; askDelete: AskDelete }) {
  const { id, plugin } = pack;
  const [picked, setPicked] = useState<ContentType | null>(null);
  const items = allPackItems(id, plugin);
  if (items.length === 0) return <p className="mt-6 text-ink-muted">This pack is empty.</p>;
  const options = typeOptions(items);
  // A type whose last item was deleted is no longer an option, so the table shows all the types again.
  const type = options.some(([option]) => option === picked) ? picked : null;
  const shown = type === null ? items : items.filter((item) => item.type === type);
  const onCount = shown.filter(({ type, tagged }) => itemOn(pack, tag(type), tagged)).length;
  const many = type === null ? "entries" : shown[0].many;
  const hasFilter = options.length > 2;
  const setShown = (next: boolean) =>
    report(
      useHomebrew.getState().setItemsEnabled(
        id,
        shown.map(({ type, tagged }) => [tag(type), tagged] as const),
        next,
      ),
    );
  const from: FromPack = { pack: id };
  return (
    <>
      {/* The label is above the filter, as above the filters of a Compendium list. */}
      {hasFilter && (
        <div className="mt-6 flex">
          <FieldLabel label="Type">
            <Select aria-label="Type" value={type} options={options} onValueChange={setPicked} />
          </FieldLabel>
        </div>
      )}
      <Table
        aria-label={`Entries of ${id}`}
        className={hasFilter ? "mt-4" : "mt-6"}
        rows={shown}
        rowKey={({ type, key }) => `${type}/${key}`}
        columns={[
          {
            key: "name",
            heading: "Name",
            cell: ({ type, key, name }) => {
              const entry = links.get(`${type}\n${key}`);
              return entry === undefined ? (
                name
              ) : (
                <Link to={entry} className="underline">
                  {name}
                </Link>
              );
            },
          },
          // The column has the width of the longest type name, "Eldritch invocation", so it keeps its place when the
          // filter changes the rows.
          { key: "type", heading: "Type", nowrap: true, hideNarrow: true, width: "9.5rem", cell: ({ one }) => capitalized(one) },
          {
            key: "on",
            fit: true,
            heading: (
              <Checkbox
                label="In characters"
                name={`All ${many} in characters`}
                checked={onCount === shown.length}
                mixed={onCount > 0 && onCount < shown.length}
                onCheckedChange={setShown}
              />
            ),
            cell: ({ type, tagged, name }) => (
              <Checkbox
                aria-label={name}
                checked={itemOn(pack, tag(type), tagged)}
                onCheckedChange={(next) => report(useHomebrew.getState().setItemEnabled(id, tag(type), tagged, next))}
              />
            ),
          },
          {
            key: "edit",
            heading: <span className="sr-only">Edit</span>,
            fit: true,
            cell: ({ type, key, name }) => {
              const edit = editPath(type, id, key);
              return edit && <EditLink to={edit} name={name} state={from} />;
            },
          },
          {
            key: "delete",
            heading: <span className="sr-only">Delete</span>,
            fit: true,
            cell: ({ type, tagged, name }) => (
              <Button
                aria-label={`Delete ${name}`}
                onClick={askDelete(`Delete ${name} from ${packName(pack)}?`, () => useHomebrew.getState().removeItem(id, tag(type), tagged))}
                variant="link"
                icon="trash"
              >
                Delete
              </Button>
            ),
          },
        ]}
      />
    </>
  );
}
