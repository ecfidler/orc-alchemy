// PROTOTYPE (ORC-590), throwaway: the rules of one level up, on the real engine. The draft is a whole character; the
// saved character changes only at the end (ORC-586). New picks come from a comparison of the builder steps before and
// after, because a pick has no level stamp (ORC-582).
import { type BuilderOption, type BuilderSelection, type BuilderStep, remainingOf, type StepName, treeNodes } from "../../src/engine/builder.ts";
import { raiseLevel } from "../../src/engine/class-block.ts";
import { averageHitPoints, storedHitPoints } from "../../src/engine/classes.ts";
import type { Built2014, Engine, StrictEntity } from "../../src/engine/engine.ts";
import { addAClass } from "../../src/engine/new-character.ts";
import { currentHitPoints, setCurrentHitPoints } from "../../src/engine/play.ts";
import { setSpentSlots, slotLayout, spentSlotGroups } from "../../src/engine/spells.ts";
import { classesOf } from "../../src/engine/strict.ts";

export type PageId = "class" | "hit-points" | "choices" | "improvement" | "proficiencies" | "spells" | "changes";

/** One spell or invocation that goes, and one that comes (ORC-588). Nothing changes until both are chosen. */
export type Replacement = { old: string | null; next: string | null };

export const pathKey = (path: readonly string[]) => path.join("/");
export const hitPointsPath = (classKey: string, level: number) => ["class", classKey, "levels", `level-${level}`, "hit-points"];
export const levelOf = (built: Built2014, classKey: string) => (built.levels?.[classKey]?.["class-level"] as number | undefined) ?? 0;

/**
 * The draft with one more level of the class, or with the new class at level 1. The new level starts with the average
 * when each earlier level has it, or when there is none; else with no hit points (ORC-587).
 */
export function draftFor(e: Engine, saved: StrictEntity, built: Built2014, classKey: string): StrictEntity {
  const isNew = !classesOf(saved).includes(classKey);
  const from = isNew ? 0 : levelOf(built, classKey);
  const next = isNew ? addAClass(e, saved, classKey) : raiseLevel(e, saved, classKey, from, from + 1, "by-level");
  const earlier = Array.from({ length: from }, (_, i) => storedHitPoints(saved, hitPointsPath(classKey, i + 1))).filter((stored) => stored !== null);
  if (earlier.some((stored) => stored?.method !== "average")) return next;
  const die = (built.levels?.[classKey]?.["hit-die"] as number | undefined) ?? (e.evaluate(next).built.levels?.[classKey]?.["hit-die"] as number);
  return e.setField(next, [...hitPointsPath(classKey, from + 1), "average"], averageHitPoints(die)) as StrictEntity;
}

/** The character as it is after the end: the current hit points rise with the maximum, and a spent pact slot stays spent. */
export function finished(e: Engine, saved: StrictEntity, before: Built2014, draft: StrictEntity, after: Built2014): StrictEntity {
  let next = draft;
  const from = before["max-hit-points"] as number;
  const to = after["max-hit-points"] as number;
  const now = currentHitPoints(saved, from);
  if (now !== null && now > 0) next = setCurrentHitPoints(e, next, Math.min(to, now + Math.max(0, to - from))) as StrictEntity;
  const spent = spentSlotGroups(saved, slotLayout(before));
  const layout = slotLayout(after);
  if (spent.pact && layout.pact) next = setSpentSlots(e, next, layout, "pact", spent.pact.spent) as StrictEntity;
  return next;
}

/** The selection with only what the level adds. */
export interface NewPick {
  selection: BuilderSelection;
  /** The picks from before this level: the character has them, so the lists lock them. */
  had: string[];
  step: StepName;
}

const SKIP = new Set(["levels", "hit-points"]);

/** The picks of the first list less one of each of the second. */
export function without(list: readonly string[], less: readonly string[]): string[] {
  const left = [...less];
  return list.filter((key) => {
    const at = left.indexOf(key);
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
}

/** Each pick that the level adds, with only its new part: "Choose 1" for a bard who learns a fifth spell. */
export function newPicks(before: BuilderStep[], after: BuilderStep[], replaced: Record<string, Replacement>): NewPick[] {
  const old = new Map(before.flatMap((step) => treeNodes(step.selections, { picked: true })).map((node) => [pathKey(node.actualPath), node]));
  const seen = new Set<BuilderSelection>();
  return after.flatMap((step) => {
    if (step.name === "Equipment" || step.name === "Description" || step.name === "Name") return [];
    return treeNodes(step.selections, { picked: true, seen }).flatMap((node): NewPick[] => {
      if (SKIP.has(node.key) || (node.actualPath.length === 1 && ["class", "race", "background", "ability-scores"].includes(node.key))) return [];
      const was = old.get(pathKey(node.actualPath));
      if (was === undefined) return [{ selection: node, had: [], step: step.name }];
      if (node.max === null || node.max - (was.max ?? 0) <= 0) return [];
      const added = node.max - (was.max ?? 0);
      const swap = replaced[pathKey(node.actualPath)];
      const had = swap?.old && swap.next ? [...without(was.selected, [swap.old]), swap.next] : was.selected;
      const selected = without(node.selected, had);
      return [{ selection: narrowed(node, selected, had, added), had, step: step.name }];
    });
  });
}

/** The selection with only the new picks. A pick of a control writes to the same path, so it works as in the builder. */
function narrowed(node: BuilderSelection, selected: string[], had: string[], added: number): BuilderSelection {
  const options: BuilderOption[] = node.options
    .filter((o) => !had.includes(o.key) || selected.includes(o.key))
    .map((o) => ({ ...o, selected: selected.includes(o.key) }));
  return { ...node, min: added, max: added, remaining: remainingOf(added, added, selected.length), selected, options };
}

/** A list that lets the player replace one known pick at this level (SRD 5.1, ORC-588). */
export interface Replaceable {
  path: string[];
  kind: "spell" | "invocation";
  /** All the options of the list, and the picks of before this level. */
  node: BuilderSelection;
  known: string[];
}

const SPELL_FROM: Record<string, number> = { bard: 2, sorcerer: 2, warlock: 2, ranger: 3 };

export function replaceables(before: BuilderStep[], after: BuilderStep[], classKey: string, level: number): Replaceable[] {
  const old = new Map(before.flatMap((step) => treeNodes(step.selections, { picked: true })).map((node) => [pathKey(node.actualPath), node]));
  const nodes = after.filter((step) => step.name === "Spells").flatMap((step) => treeNodes(step.selections, { picked: true }));
  const find = (key: string) => nodes.find((node) => pathKey(node.actualPath) === `class/${classKey}/${key}`);
  const list: Replaceable[] = [];
  const add = (kind: Replaceable["kind"], key: string) => {
    const node = find(key);
    const known = node && old.get(pathKey(node.actualPath))?.selected;
    if (node && known && known.length > 0) list.push({ path: node.actualPath, kind, node, known });
  };
  if (level >= (SPELL_FROM[classKey] ?? 99)) add("spell", `${classKey}-spells-known`);
  if (classKey === "warlock" && level >= 3) add("invocation", "eldritch-invocations");
  return list;
}

const isImprovement = ({ selection: { actualPath }, step }: NewPick) => actualPath.includes("asi-or-feat") || step === "Feats";

/** The page of a new pick. */
export function pageOf(pick: NewPick): PageId {
  if (isImprovement(pick)) return "improvement";
  if (pick.step === "Spells") return "spells";
  if (pick.step === "Proficiencies") return "proficiencies";
  return "choices";
}

export const PAGE_NAMES: Record<PageId, string> = {
  class: "Class",
  "hit-points": "Hit points",
  choices: "Class choices",
  improvement: "Improvement or feat",
  proficiencies: "Proficiencies",
  spells: "Spells",
  changes: "Changes",
};

/** The pages that show: only those with something to do, and the changes at the end (ORC-586). */
export function pagesOf(picks: NewPick[], replace: Replaceable[], withClass: boolean, hasClass: boolean): PageId[] {
  const has = (id: PageId) => picks.some((pick) => pageOf(pick) === id);
  const pages: PageId[] = withClass ? ["class"] : [];
  if (!hasClass) return pages;
  pages.push("hit-points");
  if (has("choices")) pages.push("choices");
  if (has("improvement")) pages.push("improvement");
  if (has("proficiencies")) pages.push("proficiencies");
  if (has("spells") || replace.length > 0) pages.push("spells");
  pages.push("changes");
  return pages;
}
