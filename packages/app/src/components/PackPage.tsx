// The page of one stored pack (ORC-423), from the packs table of My Content: its On box, its export, its Display
// name field (ORC-412), Delete, the link to its Review uses page, and its items in one table. A content type that the
// pack does not hold is not on the page. The name of an item that the Compendium shows is a link to its entry (ORC-400).
import { Button, ButtonLink, Checkbox, Label, Table, TextInput } from "@orc-alchemy/ui";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { itemPath } from "../compendium/EntryText.tsx";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { makeIndex, type SrdContent, TYPES } from "../compendium/index.ts";
import { allPackItems, packContents, tag } from "../engine/content.ts";
import { capitalized } from "../engine/sheet-text.ts";
import { itemOn, packOn, useHomebrew } from "../state/homebrew.ts";
import { skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { displayNameOf, type PackRecord, packName } from "../storage/packs.ts";
import { usesCount } from "./builders/review-uses.ts";
import { ASIDE, type AskDelete, EditLink, OrcbrewExport, PageStatus, PrettyBox, type Report, useActions, useRestoredPacks } from "./content-parts.tsx";
import { editPath, type FromPack } from "./HomebrewBuilder.tsx";
import { ReviewUsesLink } from "./ReviewUses.tsx";
import { useDraft } from "./use-draft.ts";

/** The SRD content with no items: the page links only pack items, so it loads no SRD file. */
const NO_SRD: SrdContent = {
  index: { classes: [], subclasses: [], races: [], subraces: [], backgrounds: [], feats: [], invocations: [], boons: [] },
  spellClasses: {},
  spells: [],
};

/**
 * The address of the Compendium entry of each item of the pack, by its content type and its key in the pack, each on
 * a line of its own. The index leaves out a pack that is off and an item that is off, so these have no address. A pact
 * boon has the address of the Pact Boon feature of the Warlock that a character gets (spec "My Content").
 */
function entryLinks(homebrew: Record<string, object> | undefined, pack: string): Map<string, string> {
  const index = makeIndex(NO_SRD, homebrew);
  const links = new Map<string, string>();
  for (const { word, contentType } of TYPES)
    for (const item of index.items(word))
      if (item.source !== "SRD" && item.source.pack === pack) links.set(`${contentType}\n${item.packKey}`, itemPath(index, item));
  return links;
}

function BackButton() {
  return (
    <ButtonLink icon="left" render={<Link to="/content" />}>
      Back to My Content
    </ButtonLink>
  );
}

/** The route's page: the pack :pack, once the stored packs are read. */
export function PackPage() {
  const { pack = "" } = useParams();
  const record = useHomebrew((state) => state.packs.find((p) => p.id === pack));
  const actions = useActions();
  const restored = useRestoredPacks(actions.setError);

  // While Delete the pack runs, the pack leaves the store before My Content opens. The page shows nothing then.
  const [deleting, setDeleting] = useState(false);

  if (record !== undefined) return <Pack pack={record} actions={actions} onDeleting={setDeleting} />;
  if (deleting) return null;
  return (
    <>
      <BackButton />
      <PageStatus error={actions.error} restored={restored} />
      {restored && actions.error === null && (
        <>
          <h1 className={`mt-4 ${PAGE_TITLE}`}>There is no pack {pack}</h1>
          <p className="mt-1">The pack was possibly deleted from this browser.</p>
        </>
      )}
    </>
  );
}

function Pack({ pack, actions, onDeleting }: { pack: PackRecord; actions: ReturnType<typeof useActions>; onDeleting: (deleting: boolean) => void }) {
  const { id, plugin } = pack;
  const { error, report, askDelete, confirmDialog } = actions;
  const navigate = useNavigate();
  const name = packName(pack);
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
  const uses = usesCount(
    plugin,
    useSkippedUses((state) => skippedOf(state, id)),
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
      <BackButton />
      <h1 className={`mt-4 ${PAGE_TITLE}`}>{name}</h1>
      <p className="mt-1 text-[15px] text-ink-muted">{packContents(id, plugin)}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Checkbox label="On" name={`${name} on`} checked={packOn(pack)} onCheckedChange={(on) => report(useHomebrew.getState().setPackEnabled(id, on))} />
        <OrcbrewExport label="Export" pack={id} />
        <PrettyBox />
        <Button icon="trash" onClick={remove} variant="link">
          Delete the pack
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Label>Display name</Label>
        <TextInput
          aria-label={`Display name of ${id}`}
          value={draft.text}
          onValueChange={draft.setText}
          onBlur={draft.commit}
          onKeyDown={(event) => event.key === "Enter" && draft.commit()}
        />
        {pack.displayName !== undefined && <span className={ASIDE}>Stored name: {id}</span>}
      </div>
      {error && (
        <p role="alert" className="mt-4">
          {error}
        </p>
      )}
      {uses > 0 && (
        <p className="mt-4">
          <ReviewUsesLink pack={id} count={uses} />
        </p>
      )}
      <Items pack={pack} links={links} report={report} askDelete={askDelete} />
    </>
  );
}

/**
 * The items of the pack in one table, in the order of the content types: the name, the type, the On box, Edit for a
 * type with a form, and Delete. A name with an address in links is a link to its entry.
 */
function Items({ pack, links, report, askDelete }: { pack: PackRecord; links: Map<string, string>; report: Report; askDelete: AskDelete }) {
  const { id, plugin } = pack;
  const items = allPackItems(id, plugin);
  if (items.length === 0) return <p className="mt-6 text-ink-muted">This pack has no items.</p>;
  const from: FromPack = { pack: id };
  return (
    <Table
      aria-label={`Items of ${id}`}
      className="mt-6 max-w-[960px]"
      rows={items}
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
        { key: "type", heading: "Type", nowrap: true, hideNarrow: true, cell: ({ one }) => capitalized(one) },
        {
          key: "on",
          heading: "On",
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
          nowrap: true,
          cell: ({ type, key, name }) => {
            const edit = editPath(type, id, key);
            return edit && <EditLink to={edit} name={name} state={from} />;
          },
        },
        {
          key: "delete",
          heading: <span className="sr-only">Delete</span>,
          nowrap: true,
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
  );
}
