// What the pages of the Level up popup show (docs/design/level-up.md, "The pages"), from the character before the level
// and the draft of the run.
import { useMemo } from "react";
import { useBuilderSteps } from "../engine/builder.ts";
import { type Engine, useEvaluation } from "../engine/engine.ts";
import {
  type LevelUpChoice,
  type LevelUpHitPoints,
  type LevelUpPage,
  type LevelUpState,
  levelUpChoices,
  levelUpHitPoints,
  levelUpPages,
} from "../engine/level-up.ts";
import { useBuilderCharacter, useBuilderContent } from "../state/builder-character.tsx";
import type { LevelUpRun } from "./run.ts";

export interface LevelUpFrame {
  before: LevelUpState;
  /** The draft as it is now. */
  after: LevelUpState;
  classKey: string;
  className: string;
  /** The new level of the class. */
  level: number;
  /** True when the character did not have the class before the level. */
  isNew: boolean;
  choices: LevelUpChoice[];
  hitPoints: LevelUpHitPoints;
  /** Each page with something to do, also one that has no UI yet (BUILT_PAGES). */
  pages: LevelUpPage[];
}

/** The frame of the run; `classPage` is true when the page Class shows. Call it under the BuilderCharacterProvider of its draft. */
export function useLevelUpFrame(before: LevelUpState, { classKey, replacements }: LevelUpRun, classPage: boolean): LevelUpFrame {
  const entity = useBuilderCharacter((character) => character.entity)!;
  const content = useBuilderContent();
  const { built, selections } = useEvaluation(entity, content) as ReturnType<Engine["evaluate"]>;
  const steps = useBuilderSteps(selections, content);
  return useMemo(() => {
    const after: LevelUpState = { entity, built, steps };
    const choices = levelUpChoices(before.steps, steps, replacements);
    const hitPoints = levelUpHitPoints(before, after, classKey);
    const levels = built.levels[classKey];
    return {
      before,
      after,
      classKey,
      className: levels["class-name"],
      level: levels["class-level"],
      isNew: before.built.levels[classKey] === undefined,
      choices,
      hitPoints,
      pages: levelUpPages(choices, hitPoints, classPage ? ["class"] : []),
    };
  }, [before, classKey, replacements, classPage, entity, built, steps]);
}
