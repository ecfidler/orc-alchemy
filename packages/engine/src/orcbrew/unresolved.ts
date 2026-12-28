// The keys of an imported character that no content has. Port of
// reconcileMissingContent in facade.cljs of the fork, without its
// suggestions.
// Spec: docs/design/dmv-compatibility.md ("Old characters", R8).

import { flattenOptions, pathKey } from "../core/entity.ts";
import { type Entity2014, ITEM_LISTS_2014 } from "../rules2014/built.ts";
import type { Evaluation2014 } from "../rules2014/evaluate.ts";

/** What a missing key names. "option" is a choice that is not content, such as a skill. */
export type UnresolvedKind = "race" | "subrace" | "background" | "class" | "subclass" | "feat" | "item" | "option";

/** A key of the character that no content has. */
export interface UnresolvedKey {
  kind: UnresolvedKind;
  key: string;
  /** Selection key, option key, and so on. The worn, wielded and attuned items have a path that starts with "values". */
  path: string[];
}

const ITEM_LISTS: ReadonlySet<string> = new Set(ITEM_LISTS_2014);

/** The subclass selections of the old content. They name a subclass whose class is missing. */
const SUBCLASS_SELECTIONS: ReadonlySet<string> = new Set([
  "martial-archetype",
  "roguish-archetype",
  "sorcerous-origin",
  "otherworldly-patron",
  "arcane-tradition",
  "bardic-college",
  "divine-domain",
  "druid-circle",
  "monastic-tradition",
  "sacred-oath",
  "ranger-archetype",
  "primal-path",
  "artificer-specialist",
  "artificer-specialization",
  "blood-hunter-order",
]);

function kindOf(path: readonly string[], isSubclass: (selectionPath: readonly string[]) => boolean): UnresolvedKind {
  const [root] = path;
  const selectionKey = path.at(-2) as string;
  if (root === "values") return "item";
  if (path.length === 2 && (root === "race" || root === "background" || root === "class")) return root;
  if (path.length === 2 && ITEM_LISTS.has(root)) return "item";
  if (path.length === 4 && root === "race" && selectionKey === "subrace") return "subrace";
  if (root === "class" && (SUBCLASS_SELECTIONS.has(selectionKey) || isSubclass(path.slice(0, -1)))) return "subclass";
  return selectionKey === "feats" ? "feat" : "option";
}

const startsWith = (path: readonly string[], prefix: readonly string[]) => path.length > prefix.length && prefix.every((key, i) => key === path[i]);

/**
 * The keys that no content has, in the order of the entity. Below an option
 * that is missing, only content is reported: a race, a class and the like,
 * and not the level or the skill, which come back with their parent.
 */
export function unresolvedOf(entity: Entity2014, { problems, selections }: Pick<Evaluation2014, "problems" | "selections">): UnresolvedKey[] {
  const missing = problems.filter(({ kind }) => kind === "unknown-choice").map(({ path }) => path);
  const missingKeys = new Set(missing.map(pathKey));
  const subclassPaths = new Set(selections.filter(({ tags }) => tags.includes("subclass")).map(({ actualPath }) => pathKey(actualPath)));
  const isSubclass = (path: readonly string[]) => subclassPaths.has(pathKey(path));

  const found = new Map<string, UnresolvedKey>();
  const add = (path: string[], below = false) => {
    const kind = kindOf(path, isSubclass);
    if (!below || kind !== "option") found.set(pathKey(path), { kind, key: path.at(-1) as string, path });
  };
  for (const { path } of flattenOptions(entity)) {
    if (missingKeys.has(pathKey(path))) add(path);
    else if (missing.some((prefix) => startsWith(path, prefix))) add(path, true);
  }
  const items = new Set([...found.values()].filter(({ kind }) => kind === "item").map(({ key }) => key));
  for (const path of missing) if (path[0] === "values" && !items.has(path.at(-1) as string)) add(path);
  return [...found.values()];
}
