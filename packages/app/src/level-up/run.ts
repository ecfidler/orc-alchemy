// One run of the Level up popup (ORC-600, docs/design/level-up.md): the class that gets the level, the character before
// it, and the draft with the level in it. The rules of the draft are in engine/level-up.ts; this module joins them to
// the stores of the app.
import type { StoreApi } from "zustand";
import { type BuilderStep, builderSteps, DESCRIPTION_STEP, EQUIPMENT_STEP, remainingByStep, type StepName, templateShape } from "../engine/builder.ts";
import { MAX_CHARACTER_LEVEL } from "../engine/class-block.ts";
import { type Content, engine, type StrictEntity } from "../engine/engine.ts";
import { type LevelUpPageId, type LevelUpState, type Replacement, startLevelUp } from "../engine/level-up.ts";
import type { Sheet } from "../engine/sheet.ts";
import { type BuilderCharacter, createDraft } from "../state/builder-character.tsx";

/** What the popup opens with. It is taken one time, at the open, and does not change while the popup is open. */
export interface LevelUpOpening {
  /** The open character before the level. */
  before: LevelUpState;
  /** Its custom content, and the content that it builds against (characterContent). */
  custom: object | undefined;
  content: Content;
  /** The class that gets the level, and the page that shows first. */
  classKey: string;
  page: LevelUpPageId;
}

/** The part of the popup that starts again when the class changes. */
export interface LevelUpRun {
  classKey: string;
  /** The draft: only in memory, so a reload or a move to another page drops it. */
  draft: StoreApi<BuilderCharacter>;
  /** The replacements of a spell or an invocation. No page makes one yet. */
  replacements: Replacement[];
}

/**
 * The pages that have a UI. The popup leaves the others out of its rail, and the Summary names them as plain text. Each
 * ticket that builds a page adds it here, and the last one deletes this list.
 */
export const BUILT_PAGES: readonly LevelUpPageId[] = ["class", "hit-points", "summary"];

/** The class that the popup opens with on the sheet: the one with the highest level, or the first of equals; null with none. */
export function defaultClass(classes: Pick<Sheet["classes"][number], "key" | "level">[]): string | null {
  // A class of a pack that is not loaded has the level 0: the app cannot raise it.
  const [highest] = classes.filter(({ level }) => level > 0).sort((a, b) => b.level - a.level);
  return highest?.key ?? null;
}

/**
 * Why the character cannot get a level, as the tooltip of the disabled Level up button; null when it can. `classKey` is
 * the class that would get the level, null with none (defaultClass).
 */
export function levelUpRefusal(totalLevel: number, classKey: string | null): string | null {
  if (totalLevel >= MAX_CHARACTER_LEVEL) return `You cannot level up: level ${MAX_CHARACTER_LEVEL} is the highest level.`;
  return classKey === null ? "You cannot level up: choose a class in the character builder first." : null;
}

/** The opening of the popup for a character: one evaluate. */
export function levelUpOpening(
  { entity, custom }: { entity: StrictEntity; custom: object | undefined },
  content: Content,
  classKey: string,
  page: LevelUpPageId,
): LevelUpOpening {
  const { built, selections } = engine().evaluate(entity, content);
  return { before: { entity, built, steps: builderSteps(selections, templateShape(content)) }, custom, content, classKey, page };
}

/** A new run for the class: a new draft, with the custom content of the character and no picks. */
export const startRun = ({ before, custom, content }: LevelUpOpening, classKey: string): LevelUpRun => ({
  classKey,
  draft: createDraft(startLevelUp(engine(), before, classKey, content), custom),
  replacements: [],
});

/**
 * The first builder step with a choice that the character had open before the level; null with none. The starting
 * equipment and the fields of the description do not count (spec, "Choices that are left").
 */
export function firstOpenStep(before: BuilderStep[]): StepName | null {
  const counts = remainingByStep(before);
  const step = before.find(({ name }, i) => counts[i].toDo > 0 && name !== EQUIPMENT_STEP && name !== DESCRIPTION_STEP);
  return step?.name ?? null;
}
