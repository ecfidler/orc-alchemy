import { Button, type Confirm, Photo, PixelIcon, Sticker, Tape, tapeStyle, useConfirm } from "@orc-alchemy/ui";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { removeCharacter } from "../state/character.ts";
import type { CharacterSummary } from "../storage/characters.ts";
import { raceAndClasses, summaryStyle, useCreateCharacter, useSummaries } from "./character-hooks.ts";
import { ExportCharacter, ExportEverything, ExportMessageLine } from "./Export.tsx";

/** The name that a character with no name shows: in the list, on the sheet, and in the tab title (ORC-512). */
export const UNNAMED = "Unnamed character";

/**
 * The actions of the Characters page, in one row that wraps: New character, Random character, the link to Import,
 * and "Export all characters and homebrew" with its note (ORC-484).
 */
export function CharacterActions() {
  const { create, error } = useCreateCharacter();
  return (
    <>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <Button icon="plus" onClick={() => create(false)}>
          New character
        </Button>
        <Button icon="dice" onClick={() => create(true)}>
          Random character
        </Button>
        <Link to="/import" className="underline">
          <PixelIcon name="import" />
          Import homebrew and characters
        </Link>
        <ExportEverything />
      </div>
      {error && (
        <p role="alert" className="mt-2">
          {error}
        </p>
      )}
    </>
  );
}

/** The character list, sorted by the name that each row shows. */
export function CharacterList() {
  const { summaries, error, retry } = useSummaries();
  // Keeps keyboard focus in the list when a deleted row goes.
  const listRef = useRef<HTMLDivElement>(null);
  const sorted = summaries && [...summaries].sort((a, b) => (a.name ?? UNNAMED).localeCompare(b.name ?? UNNAMED));
  const [confirm, confirmDialog] = useConfirm();

  return (
    <div ref={listRef} tabIndex={-1} className="outline-none">
      {confirmDialog}
      {error !== null ? (
        <>
          <p role="alert">{error}</p>
          <Button onClick={retry} variant="link">
            Try again
          </Button>
        </>
      ) : sorted === null ? (
        <p role="status">Loading characters…</p>
      ) : sorted.length === 0 ? (
        <p>No characters yet. Make a new character, or import a character file.</p>
      ) : (
        <ul aria-label="Characters" className="border-t-[1.5px] border-rule-strong">
          {sorted.map((summary) => (
            <CharacterRow key={summary.id} summary={summary} confirm={confirm} onDeleted={() => listRef.current?.focus()} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** The turn of the sticker of a row, in degrees: left or right by the length of the name, so the stickers do not stand in line. */
const stickerTurn = (name: string) => (name.length % 2 ? 5 : -6);

function CharacterRow({ summary, confirm, onDeleted }: { summary: CharacterSummary; confirm: Confirm; onDeleted: () => void }) {
  const name = summary.name ?? UNNAMED;
  const details = raceAndClasses(summary);
  const [error, setError] = useState<string | null>(null);
  // Why an export failed shows on a line under the row, as on the sheet, so the buttons keep their place.
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const { pattern, color, icon } = summaryStyle(summary);
  const sticker = <Sticker icon={icon} color={color} turn={stickerTurn(name)} />;

  async function onDelete() {
    if (!(await confirm(`Delete ${name}? This cannot be undone.`, "Delete"))) return;
    setError(null);
    try {
      await removeCharacter(summary.id);
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <li
      aria-label={name}
      style={tapeStyle(pattern, color)}
      className="relative flex flex-wrap items-center gap-x-3.5 gap-y-1 border-b border-rule bg-paper-raised py-2.5 pr-3 pl-[30px] max-[374.98px]:gap-x-2 max-[374.98px]:pr-1"
    >
      {/* This tape stays when the user turns the tape of the sheet off in Preferences (notebook.md, "The Characters page"). */}
      <Tape side />
      {/* The place keeps its size, so nothing moves when an image loads or fails. */}
      <div className={`grid w-[66px] shrink-0 place-items-center ${summary.portrait ? "h-[73px]" : ""}`}>
        {summary.portrait ? <Photo image={summary.portrait} size="small" fallback={sticker} /> : sticker}
      </div>
      {/* min-w-0 and the wrap rule keep a long name with no space inside the row, so the page does not scroll sideways. */}
      <div className="grid min-w-0 flex-1 gap-0.5 [overflow-wrap:anywhere]">
        <Link to={`/sheet/${summary.id}`} className="justify-self-start text-[19px] leading-[1.3] font-medium underline">
          {name}
        </Link>
        {details && <p className="text-[14.5px] text-ink-muted">{details}</p>}
      </div>
      {/* On a phone the two actions stand one over the other, so the name has the width. */}
      <div className="flex gap-x-4 gap-y-1 max-[600px]:flex-col max-[600px]:items-start">
        <ExportCharacter
          id={summary.id}
          label={
            <>
              Export <span className="sr-only">{name}</span>
            </>
          }
          onMessage={setExportMessage}
        />
        <Button icon="trash" onClick={onDelete} variant="link">
          Delete <span className="sr-only">{name}</span>
        </Button>
      </div>
      {error && (
        <p role="alert" className="basis-full">
          {error}
        </p>
      )}
      <ExportMessageLine message={exportMessage} className="basis-full" />
    </li>
  );
}
