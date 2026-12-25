import { Button, type ButtonVariant } from "@orc-alchemy/ui";
import { type ReactNode, useState } from "react";
import { loadEngine } from "../engine/engine.ts";
import { characterFile, exportBundle } from "../engine/import.ts";
import { exportOrcbrew } from "../engine/orcbrew-export.ts";
import { flushAutosave, recordToExport } from "../state/character.ts";
import { bundleHomebrew, orcbrewHomebrew, restorePacks, useHomebrew } from "../state/homebrew.ts";
import { getCharacter, listCharacters } from "../storage/characters.ts";

/**
 * Downloads a stored character as a dmv-character file, after saving any
 * pending changes, with its custom content. Why an export failed shows
 * under the button, or, with onMessage, where the caller puts it
 * (ExportMessageLine), so a row of buttons keeps its line. Loads the
 * engine on demand.
 */
export function ExportCharacter({
  id,
  label = "Export this character",
  variant,
  onMessage,
}: {
  id: string;
  label?: ReactNode;
  variant?: ButtonVariant;
  onMessage?: (message: string | null) => void;
}) {
  return (
    <ExportButton
      label={label}
      variant={variant}
      onMessage={onMessage}
      onExport={async () => {
        await Promise.all([loadEngine(), flushAutosave(), restorePacks()]);
        const record = await getCharacter(id);
        if (record === undefined) throw new Error("The character is no longer stored");
        download(`${fileName(record.name)}.json`, characterFile(recordToExport(record)));
        return null;
      }}
    />
  );
}

/**
 * Downloads every stored character, pack and magic item as a dmv-export
 * bundle, and the packs as all-content.orcbrew for the old app. The packs go in as stored,
 * disabled ones too: the bundle keeps their flags, and the .orcbrew file
 * marks them with the old app's :disabled? flag. Magic items go in as item
 * maps without their flags, so a browser that has none of them loads each one
 * enabled. A pack that fails validateForExport stops the .orcbrew file, not
 * the bundle. Quarantined records are left out, with a notice. Each
 * character goes in with its custom content. The .orcbrew file has packs
 * only, never custom content. Loads the engine on demand.
 */
async function exportEverything(): Promise<string | null> {
  await Promise.all([loadEngine(), flushAutosave(), restorePacks()]);
  const records = await listCharacters();
  const packs = bundleHomebrew();
  const hasPacks = Object.keys(packs.homebrew).length > 0;
  const magicItems = useHomebrew.getState().magicItems.map((r) => r.item);
  if (records.length === 0 && !hasPacks && magicItems.length === 0) throw new Error("There are no characters or homebrew to export");
  download("dmv-export.json", exportBundle(records.map(recordToExport), window.location.origin, packs, magicItems));
  const notices: string[] = [];
  const { quarantined } = useHomebrew.getState();
  if (quarantined.length > 0) {
    notices.push(`These homebrew packs could not be read and are not in the export: ${quarantined.map((q) => q.id).join(", ")}.`);
  }
  if (hasPacks) {
    const orcbrew = exportOrcbrew(orcbrewHomebrew(), { pretty: true });
    if ("invalid" in orcbrew) {
      const names = orcbrew.invalid.map((p) => p.pack).join(", ");
      notices.push(`all-content.orcbrew was not written: Dungeon Master's Vault would refuse ${names}. To see why, or to export anyway, use My Content.`);
    } else downloadText(orcbrew.fileName, orcbrew.text, "application/edn");
  }
  return notices.join(" ") || null;
}

/**
 * The "Export all characters and homebrew" button with its note on the .orcbrew file, as parts of a row that wraps (ORC-484): the note
 * and a message of the export each take a line of their own under the row. exportEverything says what it writes.
 */
export function ExportEverything() {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <>
      <ExportButton label="Export all characters and homebrew" onExport={exportEverything} onMessage={setMessage} />
      <p className="max-w-[720px] basis-full text-[15px] leading-[1.45] text-ink-muted">
        With homebrew, Export all characters and homebrew also writes all-content.orcbrew for Dungeon Master's Vault. That file has no magic items, because
        Dungeon Master's Vault does not support them.
      </p>
      <ExportMessageLine message={message} className="basis-full" />
    </>
  );
}

/**
 * "Export all characters and homebrew" as the action of an alert note: a link button with no icon, as the other actions of the notes.
 * Why the export failed, or its notice, goes to the caller, which shows it in the note.
 */
export function ExportEverythingAction({ label, onMessage }: { label: ReactNode; onMessage: (message: string | null) => void }) {
  return <ExportButton label={label} icon={false} onExport={exportEverything} onMessage={onMessage} />;
}

/** Why an export failed, or the notice of a partial export, as an alert line in its own block. Nothing without a message. */
export function ExportMessageLine({ message, className = "" }: { message: string | null; className?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className={className}>
      {message}
    </p>
  );
}

/** onExport returns a notice to show when the export is only partly done. With onMessage, the button gives its message to the caller and does not show it. */
function ExportButton({
  label,
  variant = "link",
  icon = true,
  onExport,
  onMessage,
}: {
  label: ReactNode;
  variant?: ButtonVariant;
  /** False for no download icon before the label. */
  icon?: boolean;
  onExport: () => Promise<string | null>;
  onMessage?: (message: string | null) => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const show = (next: string | null) => (onMessage ?? setMessage)(next);
  async function onClick() {
    show(null);
    try {
      show(await onExport());
    } catch (e) {
      show(e instanceof Error ? e.message : String(e));
    }
  }
  if (onMessage) {
    return (
      <Button icon={icon ? "download" : undefined} onClick={onClick} variant={variant}>
        {label}
      </Button>
    );
  }
  return (
    <div className="space-y-1">
      <Button icon={icon ? "download" : undefined} onClick={onClick} variant={variant}>
        {label}
      </Button>
      <ExportMessageLine message={message} />
    </div>
  );
}

function download(name: string, data: unknown) {
  downloadText(name, JSON.stringify(data, null, 2), "application/json");
}

/** Downloads text as a file. */
export function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers read the blob after click() returns, so keep it a while.
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
}

/** The browser replaces any characters a file system refuses. */
const fileName = (name: string | null) => name?.trim() || "character";
