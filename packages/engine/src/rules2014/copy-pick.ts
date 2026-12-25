// The pick of an option moves to a copy of it, as Customize makes one
// (docs/design/2014-engine.md § Custom Origin and editable built-in records).

import { activeSelections, actualPath } from "../core/build.ts";
import { chosenPaths, flattenOptions, type Path, pathKey, picksUnder, remapOption, removeOption, type StrictEntity, startsWithPath } from "../core/entity.ts";
import { cascadeCleanup, collectRefPaths } from "../core/mutations.ts";
import type { Template } from "../core/template.ts";
import type { Built2014, Entity2014 } from "./built.ts";
import { type MutationOptions2014, prepareBuild2014 } from "./evaluate.ts";
import { ITEM_LISTS_2014 } from "./item-types.ts";
import { contentFor2014, templateFor2014 } from "./options.ts";
import { moveCopiedEquipment2014 } from "./starting-equipment.ts";

export interface CopiedPick2014 {
  /** The entity with the copy chosen, and without the picks in `removed`. */
  entity: Entity2014;
  /** The path of each pick that went, in the entity before the change. A pick under one of them is not listed. */
  removed: string[][];
}

/** The entity without the picks under `path` that the template does not offer there. */
function withoutUnoffered(template: Template<Built2014>, entity: StrictEntity<Built2014>, path: Path): StrictEntity<Built2014> {
  const offered = new Set(
    activeSelections(template, chosenPaths(flattenOptions(entity)))
      .filter((selection) => startsWithPath(actualPath(selection), path))
      .flatMap((selection) => selection.options.map((option) => pathKey([...actualPath(selection), option.key]))),
  );
  return picksUnder(entity, path)
    .filter((pick) => pick.path.length > path.length && !offered.has(pathKey(pick.path)))
    .reduce((next, pick) => removeOption(next, pick.path.slice(0, -1), pick.path.at(-1) ?? ""), entity);
}

const isItem = ([list]: Path) => (ITEM_LISTS_2014 as readonly string[]).includes(list);

/**
 * Gives the chosen option at `path` the key of its copy. The picks under it stay. A pick that the copy does not offer
 * goes, and so does a pick of a shared pool, such as the languages, that has no place left. For a background whose copy
 * gives other items or coins, the starting equipment is that of the copy. `before` are the options of the content
 * without the copy, and `after` those with it. The same key is for a copy that changed.
 */
export function pickCopy2014(entity: Entity2014, path: Path, copyKey: string, before: MutationOptions2014, after: MutationOptions2014): CopiedPick2014 {
  const at = path.length - 1;
  const copyPath = [...path.slice(0, at), copyKey];
  const old = prepareBuild2014(entity, contentFor2014(before), templateFor2014(before));
  const remapped = remapOption(entity, path.slice(0, at), path[at], copyKey);
  const content = contentFor2014(after);
  const { buildEntity, template } = prepareBuild2014(remapped, content, templateFor2014(after));
  const offered = withoutUnoffered(template, buildEntity, copyPath);
  const cleaned = cascadeCleanup(template, buildEntity, offered, copyPath, undefined, collectRefPaths(old.template, old.buildEntity));
  const next = moveCopiedEquipment2014({ entity, content: contentFor2014(before) }, { entity: { ...remapped, selections: cleaned.selections }, content });

  const kept = chosenPaths(flattenOptions(cleaned));
  const isLost = (pick: Path) => !isItem(pick) && !kept.has(pathKey(startsWithPath(pick, path) ? [...copyPath, ...pick.slice(copyPath.length)] : pick));
  const lost = flattenOptions(entity).flatMap((pick) => (isLost(pick.path) ? [[...pick.path]] : []));
  return { entity: next, removed: lost.filter((pick) => !lost.some((other) => other.length < pick.length && startsWithPath(pick, other))) };
}
