// What a source of a form gives and limits (docs/design/wild-shape.md "Which forms a source gives"), as the popup and its
// list take it. Each source makes its value in a file of its own, so the popup has no rule of a source.
import type { SlotChoices } from "../engine/cast.ts";
import type { MonsterRecord2014 } from "../engine/engine-2014.ts";
import { challengeLabel, isGiven } from "../engine/stat-block.ts";
import type { SeenForm } from "./seen-forms.ts";

/** What a form costs. */
export interface FormCost {
  /** The line beside Transform: "Spends Wild Shape (2 of 2 left)." */
  line: string;
  /** Why the character cannot pay it now, in place of the line; null when it can. */
  refusal: string | null;
  /** For a form from an own cast with a spell slot, what Cast can spend: Transform then has its menu. */
  slots?: SlotChoices;
}

/** The creatures that a druid circle adds to Wild Shape, which the player does not check as seen. */
export interface CircleSource {
  /** The name of the circle: the heading of its group. */
  name: string;
  /** The line of the panel for a form that the character can take now. */
  line: string;
  /** Each creature that the circle adds. */
  forms: readonly SeenForm[];
  /**
   * "now" for a form of the circle whose level is reached, and "later" for one of a higher level. Null for each other
   * creature, and below its level also for a form that the normal rules give now or that the content does not have.
   */
  statusOf: (key: string, creature: MonsterRecord2014 | undefined) => "now" | "later" | null;
}

/** A source of a form: Wild Shape, or a spell. */
export interface FormSource {
  /** The title of the popup. */
  title: string;
  /** The line under the title, which says what sets the limit: "Druid 5 · No flying speed". */
  line: string;
  /** The boxes of the header: a label and its value. */
  boxes: readonly (readonly [label: string, value: string])[];
  /** True when the source gives a creature of this kind, also one past the limits. */
  gives: (creature: MonsterRecord2014) => boolean;
  /** The limits that a creature is past: one sentence for each. They do not stop Transform. */
  unmet: (creature: MonsterRecord2014) => string[];
  /** True when the limits of the highest level allow the creature. The list leaves out the others. */
  allowedLater: (creature: MonsterRecord2014) => boolean;
  /** The cost of a form. The creature is undefined when the content does not have it. */
  cost: (key: string, creature: MonsterRecord2014 | undefined) => FormCost;
  /** True for Wild Shape and Shapechange: the list has the seen forms, and the popup has the check mode. */
  usesSeen: boolean;
  /** The other forms of a druid circle. */
  circle?: CircleSource;
  /** True for a source that gives more than beasts: the list has the menu of the creature types, and its headings close. */
  manyTypes: boolean;
  /** True for a form that can wear items. In the other forms each item merges. */
  keepsItems: boolean;
  /** The stat block of a creature as its form has it. */
  formOf: (creature: MonsterRecord2014) => MonsterRecord2014;
}

const speeds = (word: string) => {
  const pattern = new RegExp(`\\b${word}`, "i");
  return ({ speed }: Pick<MonsterRecord2014, "speed">) => pattern.test(speed);
};
/** How a creature moves, by its text of the speed. */
export const climbs = speeds("climb");
export const flies = speeds("fly");
export const swims = speeds("swim");

/** True for a beast. The type of a creature whose pack gives none is a value that the converter filled in, so it counts as no type. */
export const isBeast = (creature: MonsterRecord2014) => isGiven(creature, "type") && creature.type === "beast";

/** True when the challenge rating of a creature is above `max`. A creature with no challenge rating is not past a limit. */
export const isPastChallenge = (creature: MonsterRecord2014, max: number) => isGiven(creature, "challenge") && creature.challenge > max;

/** The line of a challenge rating above the highest one. */
export const challengeLine = ({ challenge }: MonsterRecord2014, max: number) =>
  `You do not meet the requirements for CR ${challengeLabel(challenge)}. Your highest is CR ${challengeLabel(max)}.`;

/** A Transform: the creature, and the identities of the items that do not merge into the form. */
export interface Transform {
  creature: MonsterRecord2014;
  unmerged: readonly string[];
}

/** What the popup knows of the form that the user selected. */
export interface FormChoice {
  atZero: boolean;
  cost: FormCost;
  /** False for a creature that the content does not have. */
  inContent: boolean;
  /** False for a form that the user must check as seen first. A source with no seen list has none. */
  seen: boolean;
}

/** Why a character with no hit points cannot transform. */
export const AT_ZERO = "You cannot transform at 0 hit points.";

/** Why Transform is disabled, or null (wild-shape.md "Why Transform is disabled"). The first reason that applies counts. */
export function transformRefusal({ atZero, cost, inContent, seen }: FormChoice): string | null {
  if (atZero) return AT_ZERO;
  if (cost.refusal !== null) return cost.refusal;
  if (!inContent) return "This creature is not in your content.";
  return seen ? null : "Check this form as seen first.";
}
