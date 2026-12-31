import { isStoredMap, itemAt } from "@orc-alchemy/engine/2014/stored";
import { Button, ButtonLink } from "@orc-alchemy/ui";
import { Fragment, type ReactNode, useMemo, useState } from "react";
import { Link } from "react-router";
import type { StoredPlugin } from "../engine/engine-2014.ts";
import { type ItemChange, type LastImport, useHomebrew } from "../state/homebrew.ts";
import { replaceSkipped, skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { countFeatures, pageRows, reviewUsesPath, type SuggestedOffer, shiftSkipped, suggestedOffer, usesCount } from "./builders/review-uses.ts";
import { useCreatureNames } from "./builders/use-creature-names.ts";
import { ReviewUsesLink } from "./ReviewUses.tsx";

/** One automatic fix from the importer's log, as the engine gives it. Keywords are "ns/name" strings. */
interface Change {
  type?: string;
  path?: unknown;
  field?: unknown;
  from?: unknown;
  to?: unknown;
  description?: string;
  /** key-renamed: the pack of the item. */
  pack?: unknown;
  details?: {
    key?: unknown;
    "content-type"?: unknown;
    plugin?: unknown;
    changes?: { fields?: unknown[]; "traits-fixed"?: number; "options-fixed"?: number };
  }[];
}

/** The change types the old panel shows to the user, by section. Any other type goes under Other automatic fixes. */
const SECTIONS: { types: string[]; title: (changes: Change[]) => string }[] = [
  { types: ["key-renamed"], title: (changes) => `Key renames (${changes.length})` },
  {
    types: ["filled-required-fields"],
    title: (changes) => {
      const items = changes.reduce((n, c) => n + (c.details?.length ?? 0), 0);
      return items > 0 ? `Field fixes (${items} items)` : `Field fixes (${changes.length})`;
    },
  },
  {
    types: ["string-fix", "text-normalization", "renamed-plugin-key", "normalized-ability-key", "defaulted-choose"],
    title: (changes) => `Text and key fixes (${changes.length})`,
  },
];
const USER_TYPES = new Set(SECTIONS.flatMap((s) => s.types));

/** A value as the old panel printed it: strings as they are, other values as data. */
const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));
/** The name part of an "ns/name" keyword string. */
const bare = (value: unknown) => show(value).replace(/^.*\//, "");

/** A key, a path, a file name or an address, as data. */
export function Code({ children }: { children: ReactNode }) {
  return <code className="bg-panel px-1 text-[0.9em]">{children}</code>;
}

/** One change, worded as the old import log words it (views/import_log.cljs, format-change-item). */
function ChangeText({ change }: { change: Change }) {
  const { type, path, field, from, to, description } = change;
  switch (type) {
    case "renamed-plugin-key":
      return (
        <>
          Renamed empty pack name <Code>{show(from)}</Code> to <Code>{show(to)}</Code>
        </>
      );
    case "fixed-option-pack":
      return (
        <>
          Fixed empty pack name at <Code>{show(path)}</Code>
        </>
      );
    case "removed-nil":
      return (
        <>
          Removed empty <Code>{bare(field)}</Code> at <Code>{show(path)}</Code>
        </>
      );
    case "replaced-nil":
      return (
        <>
          Replaced empty <Code>{bare(field)}</Code> with <Code>{show(to)}</Code>
        </>
      );
    case "preserved-nil":
      return (
        <>
          Kept <Code>{bare(field)}</Code> empty at <Code>{show(path)}</Code>
        </>
      );
    case "string-fix":
      return <>{description}</>;
    case "removed-nil-key":
      return (
        <>
          Removed empty key at <Code>{show(path)}</Code>
        </>
      );
    case "text-normalization":
      return <>{description ?? "Normalized Unicode characters to ASCII"}</>;
    case "filled-required-fields":
      return (
        <>
          {description ?? "Filled missing required fields with placeholders"}
          {change.details && change.details.length > 0 && (
            <ul className="ml-6 list-disc">
              {change.details.map(({ key, "content-type": contentType, plugin, changes }, i) => {
                const parts = [
                  changes?.fields?.length ? `filled ${changes.fields.map(bare).join(", ")}` : null,
                  changes?.["traits-fixed"] ? `${changes["traits-fixed"]} trait(s) named` : null,
                  changes?.["options-fixed"] ? `${changes["options-fixed"]} option(s) filled` : null,
                ].filter((p) => p !== null);
                return (
                  <li key={i}>
                    <Code>{bare(key)}</Code>
                    {contentType !== undefined && ` (${bare(contentType)})`}
                    {plugin !== undefined && ` in ${show(plugin)}`}
                    {parts.length > 0 && `: ${parts.join("; ")}`}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      );
    case "normalized-ability-key":
      return (
        <>
          Rewrote ability key <Code>{show(from)}</Code> to <Code>{show(to)}</Code> at <Code>{show(path)}</Code>
        </>
      );
    case "defaulted-choose":
      return (
        <>
          Set skill choice to <Code>{show(to)}</Code> at <Code>{show(path)}</Code>
        </>
      );
    case "key-renamed":
      return (
        <>
          Renamed key <Code>{show(from)}</Code> to <Code>{show(to)}</Code>
          {change.pack !== undefined && ` in ${show(change.pack)}`}
        </>
      );
    default:
      // A change type with no text of its own shows its data, under the title "Other automatic fixes".
      return <Code>{JSON.stringify(change)}</Code>;
  }
}

function ChangeList({ changes }: { changes: Change[] }) {
  return (
    <ul className="ml-6 list-disc">
      {changes.map((change, i) => (
        <li key={i}>
          <ChangeText change={change} />
        </li>
      ))}
    </ul>
  );
}

/** A log section. A warning, which needs nothing from the user, has its title in the warning color, not a stuck note. */
function Section({ title, open = true, warning = false, children }: { title: string; open?: boolean; warning?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="border-l-4 border-rule-strong pl-2">
      <summary className={`cursor-pointer font-bold${warning ? " text-warning" : ""}`}>{title}</summary>
      {children}
    </details>
  );
}

/** "1 feature has", "3 features have". */
const featuresHave = (n: number) => `${n} ${n === 1 ? "feature has" : "features have"}`;

/**
 * The kinds of the suggestions, when one is a resource, an option or the Wild Shape limits of a circle: "3 get a use bubble. 2 are a resource, and 4 are
 * an option of a resource. 1 sets the Wild Shape limits of a circle." A kind with no rows is left out. With only plain
 * uses, null.
 */
function kindsText({ uses, resources, options, wildShape }: Omit<SuggestedOffer["counts"], "features">): string | null {
  if (resources === 0 && options === 0 && wildShape === 0) return null;
  const bubbles = uses > 0 ? `${uses} ${uses === 1 ? "gets" : "get"} a use bubble. ` : "";
  const parts = [
    resources > 0 && `${resources} ${resources === 1 ? "is" : "are"} a resource`,
    options > 0 && `${options} ${options === 1 ? "is" : "are"} an option of a resource`,
  ].filter((part) => part !== false);
  const limits = wildShape > 0 ? `${wildShape} ${wildShape === 1 ? "sets" : "set"} the Wild Shape limits of a circle.` : "";
  return `${bubbles}${parts.length > 0 ? `${parts.join(", and ")}. ` : ""}${limits}`.trimEnd();
}

/** The items of the changes as they are in plugin before the add, so that Undo can store them again. */
const itemsBefore = (plugin: StoredPlugin, changes: readonly ItemChange[]): ItemChange[] =>
  changes.map(({ contentType, key }) => {
    const item = itemAt(plugin, contentType, key);
    if (!isStoredMap(item)) throw new Error(`No item ${key} in the pack`);
    return { contentType, key, item };
  });

/** What Undo writes back for one pack: the items that the add changed, as they were before it, and the skipped rows before it. */
interface PackUndo {
  id: string;
  items: ItemChange[];
  skipped: string[];
}

/**
 * The suggested uses of the packs of the file (docs/design/homebrew-forms.md, "Suggested uses", "After an import",
 * ORC-424). While some features have a suggestion, a note offers to add them all in one step, with a link to review
 * them first and a button that hides the note. The add writes each suggestion to its feature, as Save on the Review
 * uses page writes a checked row, and then a line says how many features got uses. Below is "N features may have
 * uses" for each pack that still has such features, with a link to its Review interactivity page. The count is of the stored
 * pack, without its skipped rows. With more than one pack, each line names its pack.
 */
function SuggestedUses({ result }: { result: LastImport }) {
  const { packs } = result;
  const stored = useHomebrew((state) => state.packs);
  const skipped = useSkippedUses();
  const [hidden, setHidden] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<number | null>(null);
  // The items of each pack that the add changed, as they were before it. Only in this state: Undo goes when the page goes.
  // The skipped rows of each pack before the add, too: the add moves features down, and with them the ids of the skipped rows.
  const [undo, setUndo] = useState<PackUndo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A new import starts the note again, also when its file has the name of the last one.
  const [seen, setSeen] = useState(result);
  if (result !== seen) {
    setSeen(result);
    setHidden(false);
    setAdded(null);
    setUndo(null);
    setError(null);
  }
  const plugins = useMemo(() => stored.filter((p) => packs.includes(p.id)).map((p) => p.plugin), [packs, stored]);
  // The offer waits for the creatures, so that it writes the other forms of a circle too.
  const { creatures, ready } = useCreatureNames(plugins);
  const found = useMemo(
    () =>
      (ready ? packs : []).flatMap((id) => {
        const pack = stored.find((p) => p.id === id);
        if (pack === undefined) return [];
        const skippedRows = skippedOf(skipped, id);
        const n = usesCount(pack.plugin, skippedRows, creatures);
        if (n === 0) return [];
        // The rows of a feature that are not skipped: all but the selection rows.
        const features = countFeatures(pageRows(pack.plugin, creatures).filter((row) => !skippedRows.includes(row.id)));
        return [{ id, n, features, offer: suggestedOffer(pack.plugin, skippedRows, creatures) }];
      }),
    [packs, stored, skipped, creatures, ready],
  );
  // The offer counts the features, not the selection rows, and shows while it writes a feature. A pack with only
  // selection rows has no offer: its line below links to its Review interactivity page.
  const suggested = found.reduce((sum, { offer }) => sum + offer.counts.features, 0);
  const offered = suggested > 0;
  // The rows of a feature that the offer does not write: the hints, and the rows whose resource row is skipped. As the
  // offer, this counts features: a selection row is not one of them.
  const byHand = found.reduce((sum, { features, offer }) => sum + features - offer.counts.features, 0);
  const counts = found.reduce(
    (sum, { offer: { counts } }) => ({
      uses: sum.uses + counts.uses,
      resources: sum.resources + counts.resources,
      options: sum.options + counts.options,
      wildShape: sum.wildShape + counts.wildShape,
    }),
    { uses: 0, resources: 0, options: 0, wildShape: 0 },
  );
  const kinds = kindsText(counts);
  const onlyWildShape = counts.uses + counts.resources + counts.options === 0;

  async function add() {
    setError(null);
    setAdding(true);
    let done = 0;
    const before: PackUndo[] = [];
    try {
      for (const { id, offer } of found) {
        if (offer.rows.length === 0) continue;
        // The pack as stored now.
        const plugin = useHomebrew.getState().packs.find((p) => p.id === id)?.plugin;
        if (plugin === undefined) throw new Error(`No pack named ${id}`);
        const skippedRows = skippedOf(useSkippedUses.getState(), id);
        const { rows, changes, counts } = suggestedOffer(plugin, skippedRows, creatures);
        const items = itemsBefore(plugin, changes);
        await useHomebrew.getState().saveItems(id, changes);
        replaceSkipped(id, shiftSkipped(skippedRows, rows));
        before.push({ id, items, skipped: skippedRows });
        done += counts.features;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      // After a failure, the line counts the features of the packs that were saved before it, and Undo writes them back.
      if (done > 0) {
        setAdded((count) => (count ?? 0) + done);
        setUndo((earlier) => [...(earlier ?? []), ...before]);
      }
      setAdding(false);
    }
  }

  /** Stores the items of each pack as they were before the add, the last pack first. Then the offer shows again. */
  async function undoAdd() {
    if (undo === null) return;
    setError(null);
    setAdding(true);
    try {
      for (const { id, items, skipped: ids } of [...undo].reverse()) {
        await useHomebrew.getState().saveItems(id, items);
        replaceSkipped(id, ids);
      }
      setAdded(null);
      setUndo(null);
      setHidden(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAdding(false);
    }
  }

  if (found.length === 0 && added === null) return null;
  return (
    <>
      {offered && !hidden && (
        <section aria-label="Add the suggested interactivity" className="border border-rule-strong bg-panel p-3">
          <h4 className="font-bold">{featuresHave(suggested)} suggested interactivity</h4>
          <p className="text-[15px]">
            {suggested === 1 ? "Its text" : "The text of each one"}{" "}
            {onlyWildShape
              ? "says which forms Wild Shape gives."
              : "names a number of uses, for example “once per long rest”. With interactivity, a feature has clickable usage trackers on the sheet."}
            {kinds !== null && ` ${kinds}`}
            {byHand > 0 && ` Set ${byHand} other ${byHand === 1 ? "feature" : "features"} by hand on the Review page.`}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button variant="solid" icon="check" onClick={() => void add()} disabled={adding}>
              {suggested === 1 ? "Add interactivity to the feature" : `Add interactivity to the ${suggested} features`}
            </Button>
            {found.length === 1 && (
              <ButtonLink render={<Link to={reviewUsesPath(found[0].id)} />}>{suggested === 1 ? "Review it first" : "Review each one first"}</ButtonLink>
            )}
            <Button variant="link" onClick={() => setHidden(true)}>
              Not now
            </Button>
          </div>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {added !== null && (
        <p className="flex flex-wrap items-baseline gap-x-4">
          <span role="status">Added interactivity to {added === 1 ? "1 feature" : `${added} features`}.</span>
          {undo !== null && (
            <Button variant="link" onClick={() => void undoAdd()} disabled={adding}>
              Undo
            </Button>
          )}
        </p>
      )}
      {found.length > 0 && (
        <ul aria-label="Suggested interactivity">
          {found.map(({ id, n }) => (
            <li key={id}>
              {packs.length > 1 && `${id}: `}
              <ReviewUsesLink pack={id} count={n} namePack={packs.length > 1} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The content that is not loaded, by the item that names it: each key one time. */
function missingByItem(issues: LastImport["issues"]) {
  const items = new Map<string, { pack: string; name: string; references: string[] }>();
  for (const { pack, contentType, key, name, reference } of issues) {
    const id = JSON.stringify([pack, contentType, key]);
    const item = items.get(id) ?? { pack, name, references: [] };
    if (!item.references.includes(reference)) item.references.push(reference);
    items.set(id, item);
  }
  return [...items.values()];
}

/**
 * The log of one homebrew import, in the sections of the old app's import
 * log panel: errors, skipped items, the automatic fixes by kind, and the
 * other changes under Other automatic fixes, closed. It also lists the key
 * conflicts the import found, the backgrounds in the loaded packs whose
 * key is not the key of their name, and the content that the packs of the
 * file name and that is not loaded. Under the notice, it offers to add the
 * suggested uses of the packs of the file, and says how many features of each
 * pack may have uses.
 */
export function ImportLog({ result }: { result: LastImport }) {
  const { log, conflicts, skipped, fileName, backgroundKeyWarnings, issues } = result;
  const changes = log.changes as Change[];
  const missing = missingByItem(issues);
  const advanced = changes.filter((c) => !USER_TYPES.has(c.type ?? ""));
  // A parse error's line and hint, when the engine has them, are in log.message, which shows above.
  const errors = log.errors;
  const clean =
    errors.length === 0 && skipped.length === 0 && changes.length === 0 && conflicts.length === 0 && backgroundKeyWarnings.length === 0 && issues.length === 0;

  return (
    <section aria-label="Import log" className="space-y-2 border border-rule-strong p-2">
      <h3 className="font-bold">Import log: {fileName}</h3>
      <p role="status" className="whitespace-pre-line">
        {log.message}
      </p>
      <SuggestedUses result={result} />
      {errors.length > 0 && (
        <Section title={`Errors (${errors.length})`}>
          <ul className="ml-6 list-disc">
            {errors.map((error, i) => (
              <li key={i} className="whitespace-pre-wrap">
                {error}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {skipped.length > 0 && (
        <Section title={`Skipped items (${skipped.length})`}>
          <ul className="ml-6 list-disc">
            {skipped.map(({ key, errors }, i) => (
              <li key={i} className="whitespace-pre-wrap">
                <Code>{bare(key)}</Code>: {show(errors)}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {SECTIONS.map(({ types, title }) => {
        const items = changes.filter((c) => types.includes(c.type ?? ""));
        if (items.length === 0) return null;
        return (
          <Section key={types[0]} title={title(items)}>
            <ChangeList changes={items} />
          </Section>
        );
      })}
      {advanced.length > 0 && (
        <Section title={`Other automatic fixes (${advanced.length})`} open={false}>
          <ChangeList changes={advanced} />
        </Section>
      )}
      {conflicts.length > 0 && (
        <Section title={`Key conflicts (${conflicts.length})`} warning>
          <p>More than one item uses each of these keys. The packs were loaded as they are.</p>
          <ul className="ml-6 list-disc">
            {conflicts.map((c) => (
              <li key={c.id}>
                {c["content-type-name"]} <Code>{c.key}</Code>:{" "}
                {c.type === "internal"
                  ? "used by more than one pack in this file"
                  : `${c["import-name"] ?? c.key} from ${c["import-source"]} has the key of ${c["existing-name"] ?? c.key} from ${c["existing-source"]}`}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {backgroundKeyWarnings.length > 0 && (
        <Section title={`Background keys (${backgroundKeyWarnings.length})`} warning>
          <p>These backgrounds are in the loaded packs. A character always gets a background by the key of its name, not by the stored key.</p>
          <ul className="ml-6 list-disc">
            {backgroundKeyWarnings.map(({ pack, name, key, nameKey }, i) => (
              <li key={i}>
                {name} in {pack} has the key <Code>{key}</Code>. A character gets it by the key <Code>{nameKey}</Code>.
              </li>
            ))}
          </ul>
        </Section>
      )}
      {issues.length > 0 && (
        <Section title={`Missing content (${missing.length} ${missing.length === 1 ? "item" : "items"})`} warning>
          <p>These items use content that is not loaded. To add it, load the homebrew that has it.</p>
          <ul className="ml-6 list-disc">
            {missing.map(({ pack, name, references }, i) => (
              <li key={i}>
                {name} in {pack}:{" "}
                {references.map((key, n) => (
                  <Fragment key={key}>
                    {n > 0 && ", "}
                    <Code>{key}</Code>
                  </Fragment>
                ))}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {clean && <p>No issues found. The import completed cleanly.</p>}
    </section>
  );
}
