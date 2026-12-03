// My Content (ORC-72, ORC-73), as the old app's My Content page
// (views.cljs my-content): the stored packs, each with its content lists, and
// the .orcbrew export of one pack or of all of them; and the stored custom
// magic items (ORC-77). The name of an item that the Compendium shows is a link to its entry (ORC-400).
import { Button, Checkbox, Label, PixelIcon, TextInput, useConfirm } from "@orc-alchemy/ui";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { boonPath } from "../compendium/EntryText.tsx";
import { makeIndex, type SrdContent, TYPES } from "../compendium/index.ts";
import { entryPath } from "../compendium/list.ts";
import { CONTENT_TYPES, magicItemName, packItems, tag } from "../engine/content.ts";
import { loadEngine } from "../engine/engine.ts";
import { exportOrcbrew, type PackProblems } from "../engine/orcbrew-export.ts";
import { itemOn, orcbrewHomebrew, packOn, restorePacks, useHomebrew } from "../state/homebrew.ts";
import { skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { type MagicItemRecord, type PackRecord, packName } from "../storage/packs.ts";
import { usesCount } from "./builders/review-uses.ts";
import { downloadText } from "./Export.tsx";
import { BUILDERS, editPath } from "./HomebrewBuilder.tsx";
import { ReviewUsesLink } from "./ReviewUses.tsx";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
type Report = (action: Promise<void>) => void;
type AskDelete = (question: string, action: () => Promise<void>) => () => Promise<void>;

/** The SRD content with no items: My Content links only pack items, so it loads no SRD file. */
const NO_SRD: SrdContent = {
  index: { classes: [], subclasses: [], races: [], subraces: [], backgrounds: [], feats: [], invocations: [], boons: [] },
  spellClasses: {},
  spells: [],
};

/**
 * The address of the Compendium entry of each pack item, by its content type, its pack and its key in the pack, each on
 * a line of its own, as a pack name can hold a space. The
 * index leaves out a pack that is off and an item that is off, so these have no address. A pact boon has the address of
 * the Pact Boon feature of the Warlock that a character gets (spec "My Content").
 */
function entryLinks(homebrew: Record<string, object> | undefined): Map<string, string> {
  const index = makeIndex(NO_SRD, homebrew);
  const links = new Map<string, string>();
  for (const { word, contentType } of TYPES)
    for (const item of index.items(word))
      if (item.source !== "SRD") links.set(`${contentType}\n${item.source.pack}\n${item.packKey}`, word === "boons" ? boonPath(index, item) : entryPath(item));
  return links;
}

/**
 * The page: Export all and the pretty-print choice, the records that could
 * not be read, each stored pack, and the magic items. A pack or item turned
 * off is left out of every character's build; Delete removes it from this
 * browser.
 */
export function MyContent() {
  const packs = useHomebrew((state) => state.packs);
  const magicItems = useHomebrew((state) => state.magicItems);
  const quarantined = useHomebrew((state) => state.quarantined);
  const homebrew = useHomebrew((state) => state.homebrew);
  const links = useMemo(() => entryLinks(homebrew), [homebrew]);
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The old per-pack export pretty-printed.
  const [pretty, setPretty] = useState(true);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    restorePacks()
      .catch((e) => setError(`The stored homebrew could not be read from this browser: ${message(e)}`))
      .finally(() => setRestored(true));
  }, []);

  /** Shows the error if the action fails. */
  function report(action: Promise<void>) {
    setError(null);
    action.catch((e) => setError(message(e)));
  }
  /** A Delete click handler: asks the question, and on yes runs and reports the action. */
  const askDelete: AskDelete = (question, action) => async () => {
    if (await confirm(question, "Delete")) report(action());
  };

  return (
    <>
      {confirmDialog}
      <h1 className="text-xl">My Content</h1>
      <p>
        Your homebrew packs. To add one, use the{" "}
        <Link to="/import" className="underline">
          Import page
        </Link>
        .
      </p>
      <p className="flex flex-wrap gap-4">
        {Object.entries(BUILDERS).map(([name, { one }]) => (
          <Link key={name} to={`/content/new/${name}`} className="underline">
            <PixelIcon name="plus" />
            New {one}
          </Link>
        ))}
      </p>
      <p>Magic items come from a dmv-export bundle or the magic item form. They are not in .orcbrew files, because the old app has no magic-item homebrew.</p>
      {error && <p role="alert">{error}</p>}
      {!restored && <p role="status">Reading the stored homebrew…</p>}
      {quarantined.length > 0 && (
        <section aria-label="Unreadable homebrew packs" className="mt-4 space-y-1">
          <h2 className="text-lg">Packs that could not be read</h2>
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
      {packs.length > 0 && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Checkbox label="Pretty-print exported files" checked={pretty} onCheckedChange={setPretty} />
            <OrcbrewExport label="Export all" pretty={pretty} />
          </div>
          <ul className="mt-4 space-y-4">
            {packs.map((pack) => (
              <li key={pack.id}>
                <Pack pack={pack} links={links} pretty={pretty} report={report} askDelete={askDelete} />
              </li>
            ))}
          </ul>
        </>
      )}
      {magicItems.length > 0 && <MagicItems items={magicItems} report={report} askDelete={askDelete} />}
      {restored && packs.length === 0 && quarantined.length === 0 && magicItems.length === 0 && <p className="mt-4">There is no homebrew in this browser.</p>}
    </>
  );
}

/** The stored magic items, each with its enabled checkbox, Edit and Delete. */
function MagicItems({ items, report, askDelete }: { items: MagicItemRecord[]; report: Report; askDelete: AskDelete }) {
  return (
    <section aria-label="Magic items" className="mt-4 border border-rule-strong p-2">
      <h2 className="text-lg font-bold">Magic items</h2>
      <ul className="ml-4">
        {items.map(({ id, enabled, item }) => {
          const name = magicItemName(item) || id;
          return (
            <li key={id} className="flex flex-wrap items-center gap-2">
              <Checkbox label={name} checked={enabled} onCheckedChange={(on) => report(useHomebrew.getState().setMagicItemEnabled(id, on))} />
              <Link to={`/content/edit/magicItem/${encodeURIComponent(id)}`} aria-label={`Edit ${name}`} className="underline">
                <PixelIcon name="pencil" />
                Edit
              </Link>
              <Button
                aria-label={`Delete ${name}`}
                onClick={askDelete(`Delete the magic item ${name} from this browser?`, () => useHomebrew.getState().removeMagicItem(id))}
                variant="link"
                icon="trash"
              >
                Delete
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * One pack: its name, its enabled checkbox, Export and Delete, the Display
 * name field, which writes the name when the user leaves it or presses Enter
 * (ORC-412), the number of its
 * features that may have uses with the Review uses link, and its content
 * lists. An item name with an address in links is a link to its entry.
 */
function Pack({
  pack,
  links,
  pretty,
  report,
  askDelete,
}: {
  pack: PackRecord;
  links: Map<string, string>;
  pretty: boolean;
  report: Report;
  askDelete: AskDelete;
}) {
  const { id, plugin } = pack;
  const name = packName(pack);
  // The text of the Display name field, until the user leaves the field.
  const [typed, setTyped] = useState<string | null>(null);
  const saveName = () => {
    if (typed !== null) report(useHomebrew.getState().setPackDisplayName(id, typed));
    setTyped(null);
  };
  const uses = usesCount(
    plugin,
    useSkippedUses((state) => skippedOf(state, id)),
  );
  return (
    <section aria-label={name} className="border border-rule-strong p-2">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-lg font-bold">{name}</h2>
        <Checkbox label="Enabled" checked={packOn(pack)} onCheckedChange={(on) => report(useHomebrew.getState().setPackEnabled(id, on))} />
        <OrcbrewExport label="Export" pack={id} pretty={pretty} />
        <Button icon="trash" onClick={askDelete(`Delete the pack ${name} from this browser?`, () => useHomebrew.getState().remove(id))} variant="link">
          Delete
        </Button>
      </div>
      <div className="mt-1 ml-4 flex flex-wrap items-center gap-2">
        <Label>Display name</Label>
        <TextInput
          aria-label={`Display name of ${id}`}
          value={typed ?? pack.displayName ?? ""}
          onValueChange={setTyped}
          onBlur={saveName}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        />
        {pack.displayName !== undefined && <span className="font-sans text-[12.5px] text-ink-muted">Stored name: {id}</span>}
      </div>
      {uses > 0 && (
        <p className="ml-4">
          <ReviewUsesLink pack={id} count={uses} namePack />
        </p>
      )}
      {CONTENT_TYPES.map(({ type, one, many }) => {
        const items = packItems(id, plugin, type);
        const taggedType = tag(type);
        return (
          <details key={type} className="ml-4">
            <summary>
              {items.length} {items.length === 1 ? one : many}
            </summary>
            <ul aria-label={`${id} ${many}`} className="ml-4">
              {items.map(({ key, tagged, name }) => {
                const on = itemOn(pack, taggedType, tagged);
                const edit = editPath(type, id, key);
                const entry = links.get(`${type}\n${id}\n${key}`);
                return (
                  <li key={key} className="flex flex-wrap items-center gap-2">
                    {/* One tree for a name with a link and without, so the box keeps its focus when the link comes or goes. */}
                    <Checkbox
                      label={
                        entry === undefined ? (
                          name
                        ) : (
                          <Link to={entry} className="underline">
                            {name}
                          </Link>
                        )
                      }
                      name={name}
                      checked={on}
                      onCheckedChange={(next) => report(useHomebrew.getState().setItemEnabled(id, taggedType, tagged, next))}
                    />
                    {edit && (
                      <Link to={edit} aria-label={`Edit ${name}`} className="underline">
                        <PixelIcon name="pencil" />
                        Edit
                      </Link>
                    )}
                    <Button
                      aria-label={`Delete ${name}`}
                      onClick={askDelete(`Delete ${name} from ${id}?`, () => useHomebrew.getState().removeItem(id, taggedType, tagged))}
                      variant="link"
                      icon="trash"
                    >
                      Delete
                    </Button>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

/**
 * Exports one pack as <pack>.orcbrew, or all packs as all-content.orcbrew,
 * with each disabled pack or item marked as the old app marks it. When
 * the old app would refuse the file, lists why and offers Export anyway.
 */
function OrcbrewExport({ label, pack, pretty }: { label: string; pack?: string; pretty: boolean }) {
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
