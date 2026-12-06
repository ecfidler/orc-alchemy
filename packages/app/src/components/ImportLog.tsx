import { Button, ButtonLink } from "@orc-alchemy/ui";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { type LastImport, useHomebrew } from "../state/homebrew.ts";
import { skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { reviewUsesPath, suggestedChanges, suggestedRows, usesCount } from "./builders/review-uses.ts";
import { ReviewUsesLink } from "./ReviewUses.tsx";

/** One automatic fix from the importer's log, as the engine gives it. Keywords are "ns/name" strings. */
interface Change {
  type?: string;
  path?: unknown;
  field?: unknown;
  from?: unknown;
  to?: unknown;
  description?: string;
  /** key-renamed and removed-unknown-weapon: the pack of the item. */
  pack?: unknown;
  /** removed-unknown-weapon: the name of the race (ORC-310). */
  name?: unknown;
  /** removed-unknown-weapon: the weapon key that the app removed from the choice of the race. */
  weapon?: unknown;
  details?: {
    key?: unknown;
    "content-type"?: unknown;
    plugin?: unknown;
    changes?: { fields?: unknown[]; "traits-fixed"?: number; "options-fixed"?: number };
  }[];
}

/** The change types the old panel shows to the user, by section. Any other type goes under Advanced details. */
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
    types: ["string-fix", "text-normalization", "renamed-plugin-key", "normalized-ability-key", "defaulted-choose", "removed-unknown-weapon"],
    title: (changes) => `Data cleanup (${changes.length})`,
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
          Fixed empty option-pack at <Code>{show(path)}</Code>
        </>
      );
    case "removed-nil":
      return (
        <>
          Removed nil <Code>{bare(field)}</Code> at <Code>{show(path)}</Code>
        </>
      );
    case "replaced-nil":
      return (
        <>
          Replaced <Code>{bare(field)} nil</Code> with <Code>{show(to)}</Code>
        </>
      );
    case "preserved-nil":
      return (
        <>
          Kept <Code>{bare(field)}</Code> nil at <Code>{show(path)}</Code>
        </>
      );
    case "string-fix":
      return <>{description}</>;
    case "removed-nil-key":
      return (
        <>
          Removed nil key at <Code>{show(path)}</Code>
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
    case "removed-unknown-weapon":
      return (
        <>
          Removed the unknown weapon <Code>{show(change.weapon)}</Code> from the weapon proficiency choice of {show(change.name)} in {show(change.pack)}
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
      return <>{JSON.stringify(change)}</>;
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

const NO_PACKS: string[] = [];

/** "1 feature has", "3 features have". */
const featuresHave = (n: number) => `${n} ${n === 1 ? "feature has" : "features have"}`;

/**
 * The suggested uses of the packs of the file (docs/design/homebrew-forms.md, "Suggested uses", "After an import",
 * ORC-424). While some features have a suggestion, a note offers to add them all in one step, with a link to review
 * them first and a button that hides the note. The add writes each suggestion to its feature, as Save on the Review
 * uses page writes a checked row, and then a line says how many features got uses. Below is "N features may have
 * uses" for each pack that still has such features, with a link to its Review uses page. The count is of the stored
 * pack, without its skipped rows. With more than one pack, each line names its pack.
 */
function SuggestedUses({ result }: { result: LastImport }) {
  const packs = result.packs ?? NO_PACKS;
  const stored = useHomebrew((state) => state.packs);
  const skipped = useSkippedUses();
  const [hidden, setHidden] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A new import starts the note again, also when its file has the name of the last one.
  const [seen, setSeen] = useState(result);
  if (result !== seen) {
    setSeen(result);
    setHidden(false);
    setAdded(null);
    setError(null);
  }
  const found = packs.flatMap((id) => {
    const pack = stored.find((p) => p.id === id);
    if (pack === undefined) return [];
    const skippedRows = skippedOf(skipped, id);
    const n = usesCount(pack.plugin, skippedRows);
    return n > 0 ? [{ id, n, rows: suggestedRows(pack.plugin, skippedRows) }] : [];
  });
  const suggested = found.reduce((sum, { rows }) => sum + rows.length, 0);
  const total = found.reduce((sum, { n }) => sum + n, 0);

  async function add() {
    setError(null);
    setAdding(true);
    let done = 0;
    try {
      for (const { id, rows } of found) {
        if (rows.length === 0) continue;
        // The pack as stored now.
        const plugin = useHomebrew.getState().packs.find((p) => p.id === id)?.plugin;
        if (plugin === undefined) throw new Error(`No pack named ${id}`);
        await useHomebrew.getState().saveItems(id, suggestedChanges(plugin, rows));
        done += rows.length;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      // After a failure, the line counts the features of the packs that were saved before it.
      if (done > 0) setAdded((before) => (before ?? 0) + done);
      setAdding(false);
    }
  }

  if (found.length === 0 && added === null) return null;
  return (
    <>
      {suggested > 0 && !hidden && (
        <section aria-label="Add the suggested uses" className="border border-rule-strong bg-panel p-3">
          <h4 className="font-bold">{featuresHave(suggested)} suggested uses</h4>
          <p className="text-[15px]">
            {suggested === 1 ? "Its text names" : "The text of each one names"} a number of uses, for example “once per long rest”. With uses, a feature gets
            its use bubbles on the sheet.
            {total > suggested && ` ${total - suggested} more ${total - suggested === 1 ? "feature needs" : "features need"} a look by hand.`}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button variant="solid" icon="check" onClick={() => void add()} disabled={adding}>
              {suggested === 1 ? "Add the suggested uses" : `Add the ${suggested} suggested uses`}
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
      {added !== null && <p role="status">Added uses to {added === 1 ? "1 feature" : `${added} features`}.</p>}
      {found.length > 0 && (
        <ul aria-label="Suggested uses">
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

/**
 * The log of one homebrew import, in the sections of the old app's import
 * log panel: errors, skipped items, the automatic fixes by kind, and the
 * other changes under Advanced details, closed. It also lists the key
 * conflicts the import found, and the backgrounds in the loaded packs whose
 * key is not the key of their name. Under the notice, it offers to add the
 * suggested uses of the packs of the file, and says how many features of each
 * pack may have uses.
 */
export function ImportLog({ result }: { result: LastImport }) {
  const { log, conflicts, skipped, fileName, backgroundKeyWarnings = [] } = result;
  const changes = log.changes as Change[];
  const advanced = changes.filter((c) => !USER_TYPES.has(c.type ?? ""));
  // A parse error's line and hint, when the engine has them, are in log.message, which shows above.
  const errors = log.errors;
  const clean = errors.length === 0 && skipped.length === 0 && changes.length === 0 && conflicts.length === 0 && backgroundKeyWarnings.length === 0;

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
        <Section title={`Advanced details (${advanced.length})`} open={false}>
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
      {clean && <p>No issues found. The import completed cleanly.</p>}
    </section>
  );
}
