import { Button, Fieldset, Radio, RadioGroup, StuckNote } from "@orc-alchemy/ui";
import { useState } from "react";
import { engine2014, type Homebrew, type KeyConflict, type Resolution } from "../engine/engine-2014.ts";
import { type PendingImport, useHomebrew } from "../state/homebrew.ts";

/** The words for one choice on one conflict. */
function choiceLabel(conflict: KeyConflict, choice: Resolution, homebrew: Homebrew): string {
  if (conflict.type === "external") {
    switch (choice) {
      case "rename":
        return `Rename the imported one to ${conflict["suggested-new-key"]}`;
      case "skip":
        return `Skip it: keep the one from ${conflict["existing-source"]}`;
      case "replace":
        return `Replace the one from ${conflict["existing-source"]} with the imported one`;
    }
  }
  const { others, kept } = engine2014().internalCopies(conflict, homebrew);
  if (choice === "rename") return `Rename ${others.map((o) => `the one in ${o.source} to ${o.newKey}`).join(", ")}`;
  return `Skip: keep only the one in ${kept}`;
}

/** The conflict as the old modal describes it, with each copy that is off marked: an off copy does not keep the key. */
function ConflictText({ conflict, homebrew }: { conflict: KeyConflict; homebrew: Homebrew }) {
  if (conflict.type === "external") {
    return (
      <p>
        Imported: {String(conflict["import-name"] ?? "")} from {conflict["import-source"]}. Already in the app: {String(conflict["existing-name"] ?? "")} from{" "}
        {conflict["existing-source"]}.
      </p>
    );
  }
  const copy = (s: { source: string; name: unknown }) =>
    `${s.name ? `${s.name} in ${s.source}` : s.source}${engine2014().copyOn(conflict, s.source, homebrew) ? "" : " (disabled)"}`;
  return <p>In more than one pack of the file: {engine2014().conflictSources(conflict).map(copy).join("; ")}.</p>;
}

/**
 * The conflict step of an .orcbrew import (the old conflict resolution
 * modal): a choice for each key conflict, Rename all and Skip all, and the
 * buttons to apply the choices and import, or to cancel the import. Nothing
 * of the file is stored before Apply.
 */
export function ConflictResolution({ pending }: { pending: PendingImport }) {
  const { conflicts, fileName } = pending.result;
  const [choices, setChoices] = useState<Record<string, Resolution>>({});
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const toChoose = engine2014().conflictsToChoose(conflicts, pending.homebrew);
  const decided = toChoose.filter((c) => choices[c.id] !== undefined).length;
  const ready = decided === toChoose.length;

  const chooseAll = (choice: "rename" | "skip") => setChoices(Object.fromEntries(toChoose.map((c) => [c.id, choice])));

  async function apply() {
    setError(null);
    setApplying(true);
    try {
      await useHomebrew.getState().resolveConflicts(choices);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setApplying(false);
    }
  }

  const section = (
    <section aria-label="Resolve key conflicts" className="space-y-2 border border-rule-strong px-2 pb-2">
      <h3 className="font-bold">Key conflicts in {fileName}</h3>
      <p>
        {conflicts.length} {conflicts.length === 1 ? "key is" : "keys are"} used by more than one item. Choose what to do with each before the file is imported.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => chooseAll("rename")}>Rename all</Button>
        <Button onClick={() => chooseAll("skip")}>Skip all</Button>
      </div>
      <ul className="space-y-2">
        {conflicts.map((conflict) => (
          <li key={conflict.id}>
            <Fieldset legend={`${conflict["content-type-name"]}: ${conflict.key}`} className="border-l-4 border-rule-strong pl-2">
              <ConflictText conflict={conflict} homebrew={pending.homebrew} />
              {engine2014().settledBy(conflict, conflicts, pending.homebrew) ? (
                <p>The choice for {conflict.key} in more than one pack of the file settles this one: it renames or removes this copy.</p>
              ) : (
                <RadioGroup
                  aria-label={`Choice for ${conflict.key}`}
                  value={choices[conflict.id]}
                  onValueChange={(choice) => setChoices((current) => ({ ...current, [conflict.id]: choice as Resolution }))}
                >
                  {engine2014()
                    .resolutionsFor(conflict)
                    .map((choice) => (
                      <Radio key={choice} value={choice} label={choiceLabel(conflict, choice, pending.homebrew)} className="flex" />
                    ))}
                </RadioGroup>
              )}
            </Fieldset>
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button icon={ready ? "check" : undefined} disabled={!ready || applying} onClick={apply}>
          {!ready ? `Choose for each conflict (${decided} of ${toChoose.length})` : "Apply and import"}
        </Button>
        <Button icon="x" onClick={() => useHomebrew.getState().cancelImport()} variant="link">
          Cancel import
        </Button>
      </div>
    </section>
  );
  // The user must choose before the import goes on.
  const note = !ready && (
    <>
      <b>Choose for each conflict</b> ({decided} of {toChoose.length}) before import.
    </>
  );
  return <StuckNote note={note}>{section}</StuckNote>;
}
