// What the pages of the Level up popup show (docs/design/level-up.md, "The pages"), from the character before the level
// and the draft of the run.
import { useMemo } from "react";
import {
  type LevelUpChoice,
  type LevelUpHitPoints,
  type LevelUpPage,
  type LevelUpPageId,
  type LevelUpState,
  levelUpChoices,
  levelUpClass,
  levelUpHitPoints,
  levelUpPages,
  levelUpState,
  type Replacement,
} from "../engine/level-up.ts";
import { type ReplacementList, replacementLists } from "../engine/level-up-replacement.ts";
import { useBuilderCharacter, useBuilderContent } from "../state/builder-character.tsx";
import type { LevelUpRun } from "./run.ts";

export interface LevelUpFrame {
  before: LevelUpState;
  /** The draft as it is now. */
  after: LevelUpState;
  classKey: string;
  className: string;
  subclassKey: string | undefined;
  /** The new level of the class. */
  level: number;
  /** True when the character did not have the class before the level. */
  isNew: boolean;
  choices: LevelUpChoice[];
  hitPoints: LevelUpHitPoints;
  /** The replacements of the run, and the lists in which the level can replace a pick. */
  replacements: Replacement[];
  replacementLists: ReplacementList[];
  /** Each page with something to do. */
  pages: LevelUpPage[];
}

/** The frame of the run; `classPage` is true when the page Class shows. Call it under the BuilderCharacterProvider of its draft. */
export function useLevelUpFrame(before: LevelUpState, { classKey, replacements }: LevelUpRun, classPage: boolean): LevelUpFrame {
  const entity = useBuilderCharacter((character) => character.entity)!;
  const play = useBuilderCharacter((character) => character.play)!;
  const content = useBuilderContent();
  const after = useMemo(() => levelUpState({ entity, play }, content), [entity, play, content]);
  return useMemo(() => {
    const choices = levelUpChoices(before.steps, after.steps, replacements);
    const hitPoints = levelUpHitPoints(before, after, classKey);
    const lists = replacementLists(before.steps, after.steps, classKey, replacements);
    const also: LevelUpPageId[] = [];
    if (classPage) also.push("class");
    if (lists.length > 0) also.push("spells");
    return {
      before,
      after,
      ...levelUpClass(before, after, classKey),
      choices,
      hitPoints,
      replacements,
      replacementLists: lists,
      pages: levelUpPages(choices, hitPoints, also),
    };
  }, [before, classKey, replacements, classPage, after]);
}
