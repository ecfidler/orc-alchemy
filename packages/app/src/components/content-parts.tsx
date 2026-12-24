// The parts that My Content, the page of a pack and the Review uses page share (ORC-423, ORC-491): the actions of a
// page with their error, the read of the stored homebrew, the Back button, the page for a thing that is not there, the
// pretty-print choice, the Edit link of a table row, and the .orcbrew export.
import { Button, ButtonLink, Checkbox, PixelIcon, Toast, useConfirm } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router";
import { create } from "zustand";
import { loadEngine } from "../engine/engine.ts";
import { exportOrcbrew, type PackProblems } from "../engine/orcbrew-export.ts";
import { useFlashStatus } from "../state/flash.ts";
import { orcbrewHomebrew, restorePacks } from "../state/homebrew.ts";
import { downloadText } from "./Export.tsx";
import { NotFound } from "./NotFound.tsx";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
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

const BACK = "Back to My Content";

/** The Back button above the title of a page under My Content. */
export function BackToMyContent() {
  return (
    <ButtonLink icon="left" render={<Link to="/content" />}>
      {BACK}
    </ButtonLink>
  );
}

/** The frame of the Not found page (theme.md "Not found page") with the Back button to My Content. */
export function MyContentNotFound({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <NotFound heading={heading} to="/content" back={BACK}>
      {children}
    </NotFound>
  );
}

/** The page for a pack that is not stored (ORC-491). The page of a pack and the Review uses page show it. */
export function PackNotFound({ pack }: { pack: string }) {
  return (
    <MyContentNotFound heading={`There is no pack ${pack}`}>
      <p>The pack was possibly deleted from this browser.</p>
    </MyContentNotFound>
  );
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
  return <Checkbox label="Readable layout in exported files" checked={pretty} onCheckedChange={(next) => usePretty.setState({ pretty: next })} />;
}

/** The error of the page, and the wait line while the stored homebrew is read. */
export function PageStatus({ error, restored }: { error: string | null; restored: boolean }) {
  return (
    <>
      {error && (
        <p role="alert" className="mt-4 max-w-[720px] text-danger">
          {error}
        </p>
      )}
      {!restored && (
        <p role="status" className="mt-4">
          Reading the stored homebrew…
        </p>
      )}
    </>
  );
}

/** The status toast of a page that a homebrew form goes back to: it says what the save did (ORC-489). */
export function SavedToast() {
  const status = useFlashStatus();
  return <Toast status={status.text} statusKey={status.key} />;
}

/** The muted small text under a name or next to a field, for example the stored name of a pack. */
export const ASIDE = "font-sans text-[12.5px] text-ink-muted";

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
 * The button is a part of the action row of its page. The problems and an
 * error are on a line of their own after the row, so the controls of the
 * row keep their places (ORC-491).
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
    <>
      <Button icon="download" onClick={() => run(false)}>
        {label}
      </Button>
      {error && (
        <p role="alert" className="order-last max-w-[720px] basis-full text-danger">
          {error}
        </p>
      )}
      {invalid && (
        <div role="alert" aria-label={`Export problems${pack ? ` in ${pack}` : ""}`} className="order-last max-w-[720px] basis-full [overflow-wrap:anywhere]">
          <p>Dungeon Master's Vault would refuse this file:</p>
          <ul className="ml-5 list-disc">
            {invalid.flatMap(({ pack: name, problems }) => problems.map((problem, i) => <li key={`${name}-${i}`}>{`${name}: ${problem}`}</li>))}
          </ul>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Button icon="download" onClick={() => run(true)}>
              Export anyway
            </Button>
            <span className="text-[15px] text-ink-muted">
              It fills in the missing fields with placeholders and repairs the items, so Dungeon Master's Vault accepts the file.
            </span>
          </div>
        </div>
      )}
    </>
  );
}
