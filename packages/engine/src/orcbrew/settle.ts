// The settlement of the key conflicts that parseOrcbrew reports: the choice
// of the user for each one, applied to the homebrew before it is stored.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of
// packages/app/src/engine/conflicts.ts.

import { disabledInFile, itemAt, withoutItem } from "./content.ts";
import { type KeyRename, renameKey } from "./rename.ts";
import { type Homebrew, storedText, tag } from "./stored.ts";
import type { ConflictSource, KeyConflict } from "./types.ts";

/**
 * What to do with one conflict. An external conflict takes all three
 * choices, and an internal one takes rename and skip.
 * - rename: the imported item gets its suggested key. For an internal
 *   conflict, each copy but the kept one gets its suggested key (see
 *   internalCopies).
 * - skip: the imported item is not imported. For an internal conflict, only
 *   the kept copy stays.
 * - replace: the imported item replaces the loaded one.
 */
export type Resolution = "rename" | "skip" | "replace";

/** One key that a rename changed, as the import log lists it. */
export type AppliedRename = KeyRename;

type InternalKeyConflict = Extract<KeyConflict, { type: "internal" }>;

/** The choices that a conflict of this type offers. */
export const resolutionsFor = (conflict: KeyConflict): Resolution[] => (conflict.type === "external" ? ["rename", "skip", "replace"] : ["rename", "skip"]);

/** For an internal conflict: the packs that share the key, each with the name of its item. [] for an external one. */
export const conflictSources = (conflict: KeyConflict): ConflictSource[] => (conflict.type === "internal" ? conflict.sources : []);

const copyIn = (homebrew: Homebrew, pack: string, conflict: KeyConflict) =>
  itemAt(homebrew[storedText(pack)] ?? {}, tag(conflict["content-type"]), tag(conflict.key));

/** True if the copy of the conflict in the pack is on: its pack and the item do not carry :disabled?, the flag of the old app. */
export const copyOn = (conflict: KeyConflict, source: string, homebrew: Homebrew): boolean =>
  !disabledInFile(homebrew[storedText(source)]) && !disabledInFile(copyIn(homebrew, source, conflict));

/**
 * For an internal conflict: the packs whose copies a choice changes, each
 * with its suggested key, and the pack whose copy keeps the key. The copy
 * that keeps it is the one the old app uses: the last copy that is on (see
 * copyOn). If every copy is off, the last copy keeps the key.
 */
export function internalCopies(conflict: InternalKeyConflict, homebrew: Homebrew): { others: { source: string; newKey: string }[]; kept: string } {
  const sources = conflict.sources.map(({ source }) => source);
  const lastOn = sources.findLastIndex((source) => copyOn(conflict, source, homebrew));
  const keptIndex = lastOn === -1 ? sources.length - 1 : lastOn;
  const others = sources.flatMap((source, i) => {
    if (i === keptIndex) return [];
    const newKey = conflict["suggested-renames"].find((rename) => rename.source === source)?.["new-key"];
    if (newKey === undefined) throw new Error(`The conflict on ${conflict.key} has no suggested key for ${source}`);
    return [{ source, newKey }];
  });
  return { others, kept: sources[keptIndex] ?? "" };
}

/**
 * The internal conflict whose choice settles an external one, or undefined.
 * A key can have both kinds, for example in a file with more than one pack
 * that is loaded a second time. Both choices on an internal conflict rename
 * or remove each copy but the kept one, so an external conflict on one of
 * those copies has nothing left to choose.
 */
export function settledBy(conflict: KeyConflict, conflicts: readonly KeyConflict[], homebrew: Homebrew): InternalKeyConflict | undefined {
  if (conflict.type !== "external") return undefined;
  return conflicts.find(
    (c): c is InternalKeyConflict =>
      c.type === "internal" &&
      c["content-type"] === conflict["content-type"] &&
      c.key === conflict.key &&
      internalCopies(c, homebrew).others.some(({ source }) => source === conflict["import-source"]),
  );
}

/** The conflicts that need a choice: all but the ones that settledBy settles. */
export const conflictsToChoose = (conflicts: readonly KeyConflict[], homebrew: Homebrew): KeyConflict[] =>
  conflicts.filter((conflict) => settledBy(conflict, conflicts, homebrew) === undefined);

function withoutCopy(homebrew: Homebrew, pack: string, conflict: KeyConflict): Homebrew {
  const name = storedText(pack);
  const plugin = homebrew[name];
  if (plugin === undefined) return homebrew;
  const rest = withoutItem(plugin, tag(conflict["content-type"]), tag(conflict.key));
  return rest === plugin ? homebrew : { ...homebrew, [name]: rest };
}

function renamedAll(homebrew: Homebrew, renames: AppliedRename[]): Homebrew {
  if (renames.length === 0) return homebrew;
  try {
    return renameKey(homebrew, renames);
  } catch (error) {
    throw new Error(`The keys could not be renamed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Applies a choice, by the id of the conflict, to each conflict that needs
 * one. Returns the new homebrew and the renames. All of the renames go in
 * one pass of renameKey, after the items that a choice removes. Throws when
 * a conflict that needs a choice has none, or has one that its type does
 * not offer, and when a rename fails.
 */
export function applyResolutions(
  homebrew: Homebrew,
  conflicts: readonly KeyConflict[],
  choices: Readonly<Record<string, Resolution>>,
): { homebrew: Homebrew; renames: AppliedRename[] } {
  const chosen = conflictsToChoose(conflicts, homebrew).map((conflict) => {
    const choice = choices[conflict.id];
    if (choice === undefined || !resolutionsFor(conflict).includes(choice)) throw new Error(`The conflict on ${conflict.key} has no valid choice`);
    return { conflict, choice };
  });

  let result = homebrew;
  const renames: AppliedRename[] = [];
  const renamed = new Set<string>();
  const placeOf = (conflict: KeyConflict, pack: string) => JSON.stringify([pack, conflict["content-type"], conflict.key]);
  const rename = (conflict: KeyConflict, pack: string, to: string) => {
    renames.push({ pack, contentType: conflict["content-type"], from: conflict.key, to });
    renamed.add(placeOf(conflict, pack));
  };

  for (const { conflict, choice } of chosen) {
    if (conflict.type === "external") {
      const imported = conflict["import-source"];
      // Two external conflicts can share one imported copy. After the first renames or skips it, the second has nothing to do.
      if (copyIn(result, imported, conflict) === undefined || renamed.has(placeOf(conflict, imported))) continue;
      if (choice === "rename") rename(conflict, imported, conflict["suggested-new-key"]);
      else result = withoutCopy(result, choice === "skip" ? imported : conflict["existing-source"], conflict);
    } else {
      // From the homebrew as parsed: a choice before this one does not change which copy keeps this key.
      for (const { source, newKey } of internalCopies(conflict, homebrew).others) {
        if (choice === "rename") rename(conflict, source, newKey);
        else result = withoutCopy(result, source, conflict);
      }
    }
  }
  return { homebrew: renamedAll(result, renames), renames };
}
