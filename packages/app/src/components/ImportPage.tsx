import { Button, Checkbox, FieldLabel, FileField, TextArea } from "@orc-alchemy/ui";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { magicItemKey } from "../engine/content.ts";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import { isBundleText, readBundleHomebrew, readBundleMagicItems, readCharacterFile } from "../engine/import.ts";
import type { UnresolvedChoice } from "../engine/unresolved.ts";
import { addCharacter, checkStoredCharacter, remapStoredCharacter } from "../state/character.ts";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { packOn } from "../state/item-on.ts";
import { ConflictResolution } from "./ConflictResolution.tsx";
import { ImportLog } from "./ImportLog.tsx";
import { ReviewAbilitiesLine } from "./ReviewAbilities.tsx";
import { UnresolvedContent } from "./UnresolvedContent.tsx";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A chosen file's name and text. */
interface ChosenFile {
  name: string;
  text: string;
}

/** The name and the text of a chosen file. */
const textOf = async (file: File): Promise<ChosenFile> => ({ name: file.name, text: await file.text() });

/** A step of the page: a rule above it, and space between its parts. The guide to moving from Dungeon Master's Vault uses it too. */
export const STEP = "mt-8 space-y-3 border-t border-rule pt-6";
/** The title of a step or of the result, one size under the page title. */
export const STEP_TITLE = "text-[21px] leading-[1.25] font-[560]";
/** The title of a step, with its number muted. */
export function StepTitle({ number, children }: { number: number; children: string }) {
  return (
    <h2 className={STEP_TITLE}>
      <span className="text-ink-muted tabular-nums">{number}.</span> {children}
    </h2>
  );
}

/** An error under a step. */
const ErrorLine = ({ text }: { text: string }) => (
  <p role="alert" className="text-danger">
    {text}
  </p>
);

/**
 * The Import page: homebrew first, then characters, as the old app's content
 * must load before the characters that use it. Each section loads the
 * engine on demand.
 */
export function ImportPage() {
  return (
    <>
      <h1 className={PAGE_TITLE}>Import</h1>
      <p className="mt-1 text-ink-muted">Import your homebrew first, then your characters, so the characters find the content they use.</p>
      <p className="mt-3">
        Coming from Dungeon Master's Vault? Follow the{" "}
        <Link to="/import/dmv" className="underline underline-offset-2">
          guide to moving from Dungeon Master's Vault
        </Link>
        .
      </p>
      <HomebrewImport />
      <CharacterImport />
    </>
  );
}

/**
 * Step 1: loads .orcbrew files, progressive by default or strict on request,
 * asks for a choice on each key conflict before a file is stored, and shows
 * the last import's log. Lists the stored packs, which My Content manages,
 * and warns about stored records that could not be read.
 */
function HomebrewImport() {
  const packs = useHomebrew((state) => state.packs);
  const quarantined = useHomebrew((state) => state.quarantined);
  const lastImport = useHomebrew((state) => state.lastImport);
  const pending = useHomebrew((state) => state.pending);
  const [strict, setStrict] = useState(false);
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    restorePacks()
      .catch((e) => setError(`The stored homebrew could not be read from this browser: ${message(e)}`))
      .finally(() => setRestored(true));
  }, []);

  async function onFile(chosen: File) {
    setError(null);
    try {
      const file = await textOf(chosen);
      await loadEngine2014();
      await useHomebrew.getState().load(file.name, file.text, { strict });
    } catch (e) {
      setError(message(e));
    }
  }

  return (
    <section aria-label="Homebrew" className={STEP}>
      <StepTitle number={1}>Homebrew</StepTitle>
      <FileField
        label="Load homebrew file"
        accept=".orcbrew"
        hint="An .orcbrew file, such as all-content.orcbrew from My Content in Dungeon Master's Vault."
        onFile={onFile}
      />
      <Checkbox label="Import nothing from the file if one item is invalid" checked={strict} onCheckedChange={setStrict} className="flex" />
      {error && <ErrorLine text={error} />}
      {pending && <ConflictResolution key={pending.id} pending={pending} />}
      {lastImport && <ImportLog result={lastImport} />}
      {!restored && (
        <p role="status" className="text-ink-muted">
          Reading the stored homebrew…
        </p>
      )}
      {quarantined.length > 0 && (
        <div role="alert" aria-label="Unreadable homebrew packs" className="text-danger">
          <ul>
            {quarantined.map(({ id, reason }) => (
              <li key={id}>
                The homebrew pack {id} could not be read, so it is not used. It is kept in this browser as it is. {reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {packs.length > 0 && (
        <>
          <p className="pt-2">
            These homebrew packs are loaded. To enable or disable packs or items, export them, or delete them, use{" "}
            <Link to="/content" className="underline underline-offset-2">
              My Content
            </Link>
            .
          </p>
          <ul aria-label="Homebrew packs" className="ml-5 list-disc marker:text-ink-muted">
            {packs.map((pack) => (
              <li key={pack.id} aria-label={pack.id}>
                {pack.id}
                {!packOn(pack) && " (disabled)"}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** The character steps of the page: 2, a bundle, or 3, one character. */
type Step = "bundle" | "character";
/** Where an error shows: under a step, or under Check again. */
type ErrorPlace = Step | "checked";

interface Imported {
  characters: { id: string; name: string | null; unresolved: UnresolvedChoice[] }[];
  failures: string[];
  /** How many homebrew packs of the bundle were loaded. */
  packs: number;
  /** The keys of the bundle's magic items that were stored. */
  magicItems: string[];
}

/**
 * Steps 2 and 3: a dmv-export bundle, or one character as a file saved from
 * the old app, a dmv-character file, or the text of the old app's public
 * character URL pasted in. Each step refuses the other step's files. A
 * bundle's packs and magic items are loaded first, so its characters resolve
 * against them; a magic item that is not valid is skipped and listed.
 * Each character is stored and checked against the loaded packs. One
 * character opens its sheet; a bundle, or one character with keys that do
 * not resolve, lists its characters to open, with their unresolved keys and
 * any that failed. An unresolved key can be remapped to a suggestion. It
 * can also be checked again after its pack is loaded in step 1. The import
 * never waits for either.
 */
function CharacterImport() {
  const navigate = useNavigate();
  const [pasted, setPasted] = useState("");
  const [pasting, setPasting] = useState(false);
  const [error, setError] = useState<{ step: ErrorPlace; text: string } | null>(null);
  const [imported, setImported] = useState<Imported | null>(null);

  /** Imports the text that read gives; the file name is for the import log. */
  async function importText(step: Step, read: () => Promise<ChosenFile>) {
    setError(null);
    setImported(null);
    try {
      const { name, text } = await read();
      if (step === "bundle" && !isBundleText(text)) {
        throw new Error("This is not a dmv-export.json file. To import one character, use step 3.");
      }
      if (step === "character" && isBundleText(text)) {
        throw new Error("This is a dmv-export.json file. Import it in step 2.");
      }
      await loadEngine2014();
      await restorePacks(); // so each summary builds with the stored packs
      const bundle = readBundleHomebrew(text);
      if (bundle !== null) await useHomebrew.getState().loadBundle(bundle, name);
      const magic = readBundleMagicItems(text);
      if (magic !== null) await useHomebrew.getState().loadMagicItems(magic.items);
      const file = readCharacterFile(text, useHomebrew.getState().content);
      const characters = await Promise.all(
        file.characters.map(async (c) => ({
          id: await addCharacter(c, c.legacyId),
          name: c.name,
          unresolved: c.unresolved,
        })),
      );
      const failures = [...(magic?.failures.map((f) => `Magic item skipped: ${f}`) ?? []), ...file.failures];
      if (bundle === null && magic === null && characters.length === 1 && failures.length === 0 && characters[0].unresolved.length === 0) {
        navigate(`/sheet/${characters[0].id}`);
      } else {
        setImported({
          characters,
          failures,
          packs: (bundle && useHomebrew.getState().lastImport?.packs.length) ?? 0,
          magicItems: magic?.items.map(magicItemKey) ?? [],
        });
      }
    } catch (e) {
      setError({ step, text: message(e) });
    }
  }

  /** Puts a character's new unresolved keys in the list. */
  const setUnresolved = (id: string, unresolved: UnresolvedChoice[]) =>
    setImported((current) => current && { ...current, characters: current.characters.map((c) => (c.id === id ? { ...c, unresolved } : c)) });

  async function checkAgain() {
    if (imported === null) return;
    setError(null);
    const failed: string[] = [];
    for (const { id, name } of imported.characters) {
      try {
        const unresolved = await checkStoredCharacter(id);
        if (unresolved !== null) setUnresolved(id, unresolved);
      } catch (e) {
        failed.push(`${name ?? "Unnamed character"}: ${message(e)}`);
      }
    }
    // One failed check does not stop the others; each is named.
    if (failed.length > 0) setError({ step: "checked", text: `Could not check again. ${failed.join(" ")}` });
  }

  const errorFor = (step: ErrorPlace) => error?.step === step && <ErrorLine text={error.text} />;

  return (
    <>
      <section aria-label="All characters (dmv-export.json)" className={STEP}>
        <StepTitle number={2}>All characters (dmv-export.json)</StepTitle>
        <FileField
          label="Import dmv-export.json"
          accept=".json,application/json"
          hint={
            <>
              The dmv-export.json file from the{" "}
              <Link to="/import/dmv" className="underline underline-offset-2">
                exporter bookmarklet
              </Link>
              , or from Export all characters and homebrew in this app. It can hold homebrew and magic items too.
            </>
          }
          onFile={(file) => importText("bundle", () => textOf(file))}
        />
        {errorFor("bundle")}
      </section>
      <section aria-label="One character" className={STEP}>
        <StepTitle number={3}>One character</StepTitle>
        <FileField
          label="Import character file"
          hint="A character file. The public character link of Dungeon Master's Vault downloads a character file with no extension."
          onFile={(file) => importText("character", () => textOf(file))}
        />
        <p
          aria-hidden="true"
          className="flex items-center gap-3 font-sans text-[12px] tracking-[0.08em] text-ink-muted uppercase before:flex-1 before:border-t before:border-rule after:flex-1 after:border-t after:border-rule"
        >
          or
        </p>
        <FieldLabel label="Paste the text of a character file">
          <TextArea value={pasted} onValueChange={setPasted} rows={4} className="font-mono text-xs" />
        </FieldLabel>
        <Button
          icon="import"
          disabled={pasted.trim() === "" || pasting}
          aria-busy={pasting || undefined}
          onClick={async () => {
            setPasting(true);
            await importText("character", async () => ({ name: "pasted text", text: pasted }));
            setPasting(false);
          }}
        >
          Import pasted character
        </Button>
        {errorFor("character")}
      </section>
      {imported && (
        <section aria-label="Imported characters" className={STEP}>
          <h2 className={STEP_TITLE}>
            Imported {imported.characters.length} {imported.characters.length === 1 ? "character" : "characters"}
          </h2>
          {imported.packs > 0 && (
            <p className="text-ink-muted">
              Loaded {imported.packs} homebrew {imported.packs === 1 ? "pack" : "packs"}
            </p>
          )}
          {imported.magicItems.length > 0 && (
            <>
              <p className="text-ink-muted">
                Loaded {imported.magicItems.length} magic {imported.magicItems.length === 1 ? "item" : "items"}
              </p>
              <ReviewAbilitiesLine among={imported.magicItems} />
            </>
          )}
          <ul className="space-y-2">
            {imported.characters.map((character) => (
              <li key={character.id}>
                <Button onClick={() => navigate(`/sheet/${character.id}`)} variant="link">
                  {character.name ?? "Unnamed character"}
                </Button>
                <div className="ml-4">
                  <UnresolvedContent
                    characterName={character.name ?? "Unnamed character"}
                    unresolved={character.unresolved}
                    onRemap={async ({ path }, to) => setUnresolved(character.id, await remapStoredCharacter(character.id, path, to))}
                  />
                </div>
              </li>
            ))}
          </ul>
          {imported.characters.some((c) => c.unresolved.length > 0) && (
            <div className="space-y-1">
              <p>Missing a homebrew pack? Load it in step 1, then check again.</p>
              <Button onClick={checkAgain}>Check again</Button>
              {errorFor("checked")}
            </div>
          )}
          {imported.failures.length > 0 && (
            <ul role="alert" className="text-danger">
              {imported.failures.map((failure, i) => (
                <li key={i}>{failure}</li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
