// One run of the Level up popup (ORC-600, docs/design/level-up.md): the class that gets the level, the character before
// it, and the draft with the level in it. The rules of the draft are in engine/level-up.ts; this module joins them to
// the stores of the app.
import type { StoreApi } from "zustand";
import { type Content, engine } from "../engine/engine.ts";
import { type LevelUpPageId, type LevelUpState, type Replacement, startLevelUp } from "../engine/level-up.ts";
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
export const BUILT_PAGES: readonly LevelUpPageId[] = ["class", "hit-points", "class-choices", "improvement", "proficiencies", "summary"];

/** A new run for the class: a new draft, with the custom content of the character and no picks. */
export const startRun = ({ before, custom, content }: LevelUpOpening, classKey: string): LevelUpRun => ({
  classKey,
  draft: createDraft(startLevelUp(engine(), before, classKey, content), custom),
  replacements: [],
});
