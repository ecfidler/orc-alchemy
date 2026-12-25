// Per-option availability and self-describing selection snapshots.
// Computes availability, visibility, structured prerequisite failures,
// and selection metadata in one pass over the offered selections.

import { type ActiveSelection, actualPath, availableSelections, build, countRemaining, failedPrereqs, type SelectionSource, selectedKeys } from "./build.ts";
import { type ChoiceTree, optionsAt, type Path, removeOption, type StrictEntity } from "./entity.ts";
import { compareOptionalNumberAscLast } from "./order.ts";
import type { Option, Prereq, PrereqFailure, SelectionSlot, Template } from "./template.ts";

/** One option in an offered selection, with its availability and failure reasons. */
export interface AvailableOption {
  key: string;
  name: string;
  help?: string;
  order?: number;
  spellLevel?: number;
  available: boolean;
  hidden: boolean;
  /** Set when the option has a prerequisite, met or not. */
  conditional?: true;
  unmetPrereqs: PrereqFailure[];
}

/** One offered selection (or merged ref pool) with full option and source metadata. */
export interface AvailableSelection {
  key: string;
  name: string;
  help?: string;
  order?: number;
  kind: string;
  /** Set when a pick swaps a value: a slot of Custom Origin. */
  slot?: SelectionSlot;
  tags: string[];
  sources: SelectionSource[];
  path: string[];
  actualPath: string[];
  min: number;
  max: number | null;
  remaining: number;
  optionCount: number;
  selected: string[];
  options: AvailableOption[];
  ref?: string[];
  multiselect?: true;
  allowDuplicates?: true;
  sequential?: true;
  requireValue?: true;
}

/** Converts a failed prerequisite into a structured `PrereqFailure`. */
export function describePrereqFailure<S>(prereq: Prereq<S>, built: S): PrereqFailure {
  if (typeof prereq.failure === "function") return prereq.failure(built);
  if (prereq.failure) return { ...prereq.failure, label: prereq.label };
  return { code: "prerequisite", label: prereq.label };
}

function orderOptions<S>(selection: ActiveSelection<S>): readonly Option<S>[] {
  if (selection.ref) return selection.options;
  if (!selection.options.some((o) => o.order !== undefined)) return selection.options;
  return [...selection.options].sort((a, b) => compareOptionalNumberAscLast(a.order, b.order));
}

function clearSelectionAt<E extends ChoiceTree>(entity: E, path: Path, chosenKeys: readonly string[]): E {
  let cleared = entity;
  for (const key of chosenKeys) cleared = removeOption(cleared, path, key);
  return cleared;
}

function describeOption<S>(option: Option<S>, targetBuilt: S, useStillValid: boolean): AvailableOption {
  const failing = useStillValid ? failedPrereqs(option, targetBuilt) : option.prereqs.filter((p) => !p.canChoose(targetBuilt));
  const unmetPrereqs = failing.map((p) => describePrereqFailure(p, targetBuilt));
  return {
    key: option.key,
    name: option.name,
    ...(option.help !== undefined ? { help: option.help } : {}),
    ...(option.order !== undefined ? { order: option.order } : {}),
    ...(option.spellLevel !== undefined ? { spellLevel: option.spellLevel } : {}),
    available: unmetPrereqs.length === 0,
    hidden: failing.some((p) => p.hideIfFail === true),
    ...(option.prereqs.length > 0 ? { conditional: true as const } : {}),
    unmetPrereqs,
  };
}

/**
 * Describes every offered selection of `entity`, including per-option
 * availability, visibility, structured prerequisite failures, and pool sources.
 */
export function describeSelections<S>(entity: StrictEntity<NoInfer<S>>, built: S, template: Template<S>): AvailableSelection[] {
  return availableSelections(entity, built, template).map((selection): AvailableSelection => {
    const path = actualPath(selection);
    const chosen = optionsAt(entity, path).map((o) => o.key);
    const chosenSet = new Set(chosen);
    const singleWithChoice = !selection.multiselect && chosen.length > 0;
    const targetBuilt = singleWithChoice ? build(clearSelectionAt(entity, path, chosen), template) : built;

    const atMax = selection.max !== null && chosen.length >= selection.max;
    const options = orderOptions(selection).map((option) =>
      describeOption(option, targetBuilt, !singleWithChoice && chosenSet.has(option.key) && (!selection.allowDuplicates || atMax)),
    );
    const sources: SelectionSource[] = selection.sources?.length
      ? selection.sources.map((s) => ({ ...s, path: [...s.path] }))
      : [{ path: [...selection.path], name: selection.name, min: selection.min, max: selection.max }];

    return {
      key: selection.key,
      name: selection.name,
      ...(selection.help !== undefined ? { help: selection.help } : {}),
      ...(selection.order !== undefined ? { order: selection.order } : {}),
      kind: selection.kind ?? selection.tags[0] ?? selection.key,
      ...(selection.slot ? { slot: { ...selection.slot } } : {}),
      tags: [...selection.tags],
      sources,
      path: [...selection.path],
      actualPath: [...path],
      min: selection.min,
      max: selection.max,
      remaining: countRemaining(entity, selection),
      optionCount: options.length,
      selected: selectedKeys(entity, selection),
      options,
      ...(selection.ref ? { ref: [...selection.ref] } : {}),
      ...(selection.multiselect ? { multiselect: true as const } : {}),
      ...(selection.allowDuplicates ? { allowDuplicates: true as const } : {}),
      ...(selection.sequential ? { sequential: true as const } : {}),
      ...(selection.requireValue ? { requireValue: true as const } : {}),
    };
  });
}
