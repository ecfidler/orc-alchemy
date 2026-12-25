// The pick of an option moves to a copy of it, as Customize makes one
// (docs/design/2014-engine.md § Custom Origin and editable built-in records).

import { activeSelections, actualPath } from "../core/build.ts";
import {
  chosenPaths,
  flattenOptions,
  type Path,
  pathKey,
  picksUnder,
  remapOption,
  removedPicks,
  removeOption,
  type StrictEntity,
  startsWithPath,
  topPicks,
} from "../core/entity.ts";
import { cascadeCleanup, cleanupStart } from "../core/mutations.ts";
import type { Template } from "../core/template.ts";
import type { Built2014, Entity2014 } from "./built.ts";
import { type MutationOptions2014, prepareBuild2014 } from "./evaluate.ts";
import { ID_KIND } from "./id-kinds.ts";
import { ITEM_LISTS_2014 } from "./item-types.ts";
import { contentFor2014, templateFor2014 } from "./options.ts";
import { moveCopiedEquipment2014 } from "./starting-equipment.ts";

export interface CopiedPick2014 {
  /** The entity with the copy chosen, and without the picks in `removed`. */
  entity: Entity2014;
  /** The path of each pick that went, in the entity before the change. A pick under one of them is not listed. */
  removed: string[][];
}

type Prepared = { template: Template<Built2014>; buildEntity: StrictEntity<Built2014> };

/** The picks under `path`, below it, that the template does not offer there. */
function unofferedPicks({ template, buildEntity }: Prepared, path: Path): Path[] {
  const offered = new Set(
    activeSelections(template, chosenPaths(flattenOptions(buildEntity)))
      .filter((selection) => startsWithPath(actualPath(selection), path))
      .flatMap((selection) => selection.options.map((option) => pathKey([...actualPath(selection), option.key]))),
  );
  return picksUnder(buildEntity, path).flatMap((pick) => (pick.path.length > path.length && !offered.has(pathKey(pick.path)) ? [pick.path] : []));
}

/** The starts of the ids of a record's features and counts, by the selection that picks it. Each has the key of the record after it. */
const ID_KINDS: Readonly<Record<string, readonly string[]>> = {
  race: [ID_KIND.race, ID_KIND.subrace, ID_KIND.innate, ID_KIND.attack],
  background: [ID_KIND.background, ID_KIND.innate, ID_KIND.attack],
  feats: [ID_KIND.feat, ID_KIND.innate, ID_KIND.attack],
};

/**
 * The id that a feature, a count of spent uses or an entry of the option at `path` has when the copy with the key takes
 * its place: `race/elf/trance` is `race/elf-custom/trance`. Another id stays.
 */
export function copiedId2014(path: Path, copyKey: string): (id: string) => string {
  const kinds = ID_KINDS[path.at(-2) ?? ""] ?? [];
  return (id) => {
    const [kind, owner, ...rest] = id.split("/");
    return kinds.includes(kind) && owner === path.at(-1) ? [kind, copyKey, ...rest].join("/") : id;
  };
}

const isItem = ([list]: Path) => (ITEM_LISTS_2014 as readonly string[]).includes(list);

/**
 * Gives the chosen option at `path` the key of its copy. The picks under it stay. A pick that the copy does not offer
 * goes, and so does a pick of a shared pool, such as the languages, that has no place left. A pick that was not offered
 * before the copy stays. For a background whose copy
 * gives other items or coins, the starting equipment is that of the copy. `before` are the options of the content
 * without the copy, and `after` those with it. The same key is for a copy that changed.
 */
export function pickCopy2014(entity: Entity2014, path: Path, copyKey: string, before: MutationOptions2014, after: MutationOptions2014): CopiedPick2014 {
  const at = path.length - 1;
  const copyPath = [...path.slice(0, at), copyKey];
  const renamed = (from: Path, to: Path) => (pick: Path) => (startsWithPath(pick, from) ? [...to, ...pick.slice(from.length)] : [...pick]);
  const toCopy = renamed(path, copyPath);
  const old = prepareBuild2014(entity, contentFor2014(before), templateFor2014(before));
  const remapped = remapOption(entity, path.slice(0, at), path[at], copyKey);
  const content = contentFor2014(after);
  const { buildEntity, template } = prepareBuild2014(remapped, content, templateFor2014(after));
  const wereUnoffered = new Set(unofferedPicks(old, path).map((pick) => pathKey(toCopy(pick))));
  const offered = unofferedPicks({ template, buildEntity }, copyPath)
    .filter((pick) => !wereUnoffered.has(pathKey(pick)))
    .reduce((next, pick) => removeOption(next, pick.slice(0, -1), pick.at(-1) ?? ""), buildEntity);
  const cleaned = cascadeCleanup(template, cleanupStart(old.template, old.buildEntity, { renamed: { entity: remapped, path: toCopy } }), offered, copyPath);
  const next = moveCopiedEquipment2014({ entity, content: contentFor2014(before) }, { entity: { ...remapped, selections: cleaned.selections }, content });

  const lost = removedPicks(remapped, cleaned).filter((pick) => !isItem(pick));
  return { entity: next, removed: topPicks(lost).map(renamed(copyPath, path)) };
}
