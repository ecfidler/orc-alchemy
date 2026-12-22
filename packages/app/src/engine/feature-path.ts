// The option path of a feature (features-and-traits.md, "The option path"; ORC-466). The engine writes the path of
// the option that gave a feature in the field `option-path`. This module is the only code that reads it: it gives
// the Feature source, the id, the level and, for a pick, the selection of the feature.
import type { AvailableSelection, Built2014, Feature } from "@pubdoor/dmv";
import { itemIdentity, MAGIC_LISTS } from "../items/identity.ts";
import { selectionLevel } from "../resources/srd-resources.ts";
import type { FeatureSource, SheetFeatureGroup } from "./feature-identity.ts";
import { keyToName } from "./sheet-text.ts";

/**
 * What the path of a feature needs from the evaluation. Without it, no feature is a subclass feature, and a selection
 * name comes from its key.
 */
export interface PathContext {
  /** The class levels of the built character: the subclass of each class. */
  levels?: Built2014["levels"];
  /** The selections of the evaluation: the name of the selection of a pick. */
  selections?: readonly AvailableSelection[];
}

/** The selection of a pick: a class feature whose path ends with a selection key and an option key. */
export interface FeaturePick {
  /** The selection key, for example "eldritch-invocations". */
  key: string;
  /** The selection name from the selections of the evaluation, for example "Eldritch Invocations". */
  name: string;
  /** The key of the option that the player picked, for example "agonizing-blast". */
  option: string;
}

/** What the path of a feature gives. */
export interface FeaturePath {
  source: FeatureSource;
  id: string;
  /** The level of the class that gives a class feature, or null for a feature of another kind and when no rule gives one. */
  level: number | null;
  /** The selection, for a pick. */
  pick?: FeaturePick;
}

const LEVEL_KEY = /^level-(\d+)$/;

/** The parts of the path of a class feature after the class: the level of the last `levels, level-N` pair, the subclass, and the final pair when it is a pick. */
function classParts(path: readonly string[], subclass: string | undefined) {
  let level: number | undefined;
  let inSubclass = false;
  let pick: [string, string] | undefined;
  for (let i = 2; i + 1 < path.length; i += 2) {
    const [key, option] = [path[i], path[i + 1]];
    const levelMatch = key === "levels" ? LEVEL_KEY.exec(option) : null;
    pick = undefined;
    if (levelMatch) level = Number(levelMatch[1]);
    else if (!inSubclass && subclass !== undefined && option === subclass) inSubclass = true;
    else pick = [key, option];
  }
  return { level, subclass: inSubclass ? subclass : undefined, pick };
}

/** The Feature source that the first keys of a path give (features-and-traits.md, "The Feature source"). */
export function featureSource(path: readonly string[] | undefined, context: PathContext = {}): FeatureSource {
  const [first, key] = path ?? [];
  if (first === "class" && key) {
    const { subclass } = classParts(path ?? [], context.levels?.[key]?.subclass);
    return subclass ? { kind: "class", key, subclass } : { kind: "class", key };
  }
  if (first === "feats" && key) return { kind: "feat", key };
  if (first === "race") return { kind: "race" };
  if (first === "background") return { kind: "background" };
  const list = MAGIC_LISTS.find((name) => name === first);
  if (list && key) return { kind: "item", key: itemIdentity(list, key) };
  return { kind: "other" };
}

/**
 * The id of a feature (features-and-traits.md, "The id of a feature"): `class/<class key>/<name>`,
 * `feat/<feat key>/<name>`, `race/<name>`, `background/<name>` or `other/<name>`. `name` is the full name that the
 * engine gives. A feature of an item keeps the form `other/<name>`, so that its spent count and its closed state in a
 * record stay valid (ORC-562). Its place stays only in a user tab, because an app tab has its own order
 * (`orders[tab.id]`). The 2024 mapping makes its ids with this function too.
 */
export function featureId(source: FeatureSource, name: string): string {
  switch (source.kind) {
    case "class":
      return `class/${source.key}/${name}`;
    case "feat":
      return `feat/${source.key}/${name}`;
    case "item":
      return `other/${name}`;
    default:
      return `${source.kind}/${name}`;
  }
}

const samePath = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((key, i) => key === b[i]);

/** The name of the selection at `path` in the selections of the evaluation, or the selection key as words. */
function selectionName(path: readonly string[], context: PathContext): string {
  const selection = context.selections?.find((s) => samePath(s.actualPath, path) || samePath(s.path, path));
  return selection?.name ?? keyToName(path[path.length - 1]);
}

/**
 * The Feature source, the id, the level and the pick of a feature, from its option path. `name` is the name of the
 * feature on the sheet. The level is the first that these rules give (features-and-traits.md, "The level of a
 * feature"): the `level` of the feature, the level of the selection of a pick in the SRD data, the last `level-N` key
 * of the path, and level 1 for a feature on the class option. Only a feature of the kind "class" has a level and can
 * be a pick.
 */
export function readFeaturePath(feature: Pick<Feature, "option-path" | "level">, name: string, context: PathContext = {}): FeaturePath {
  const path = feature["option-path"];
  const source = featureSource(path, context);
  const id = featureId(source, name);
  if (source.kind !== "class" || !path) return { source, id, level: null };
  const parts = classParts(path, source.subclass);
  const pick = parts.pick && { key: parts.pick[0], name: selectionName(path.slice(0, -1), context), option: parts.pick[1] };
  const level =
    (typeof feature.level === "number" ? feature.level : undefined) ??
    (pick && selectionLevel(source.key, pick.key, source.subclass)) ??
    parts.level ??
    (path.length === 2 ? 1 : null);
  return pick ? { source, id, level, pick } : { source, id, level };
}

/** The pick group of a pick (features-and-traits.md, "Groups"): `pick/<class key>/<selection key>`, with the selection name as its heading. */
export function pickGroup(classKey: string, pick: FeaturePick): SheetFeatureGroup {
  return { kind: "pick", id: `pick/${classKey}/${pick.key}`, key: pick.key, name: pick.name };
}
