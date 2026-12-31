// Wild Shape as a source of a form (docs/design/wild-shape.md "The limits of a druid", "The cost" and "The start of a
// form"): its limits by druid level, its uses, and the change of a Transform with its note and its undo.
import type { Character2014 } from "../engine/character-2014.ts";
import { concentrationEnded } from "../engine/conditions.ts";
import { engine2014, type MonsterRecord2014 } from "../engine/engine-2014.ts";
import { sentences, transformedText } from "../engine/form-end.ts";
import type { PlayAction } from "../engine/play-change.ts";
import { isGiven } from "../engine/stat-block.ts";
import { UNLIMITED } from "../resources/amount.ts";
import { challengeLine, type FormCost, type FormSource, flies, isPastChallenge, swims, type Transform } from "./source.ts";

/** The id of the resource Wild Shape, and of its count. */
export const WILD_SHAPE_ID = "resource/druid/wild-shape";

const NAME = "Wild Shape";
/** The value of the fact "Limit" at the levels with no limit of speed. */
const NO_LIMIT = "None";
const SWIM_LEVEL = 4;
const FLY_LEVEL = 8;
const MAX_LEVEL = 20;

/** The Wild Shape of a character: the druid level, which alone counts, the uses, and the values of the facts of the resource by label. */
export interface WildShape {
  level: number;
  uses: { left: number; max: number } | typeof UNLIMITED;
  facts: Readonly<Record<string, string>>;
}

/** The Wild Shape of a character; null for a character without it. */
export function wildShapeOf({ built, play }: Character2014): WildShape | null {
  const resource = built.resources.find(({ id }) => id === WILD_SHAPE_ID);
  if (!resource) return null;
  const { id, max, facts } = resource;
  return {
    level: built.classLevels.druid ?? 0,
    uses: max === UNLIMITED ? UNLIMITED : { left: engine2014().usesLeft(play, { id, amount: max }), max },
    facts: Object.fromEntries(facts.map(({ label, value }) => [label, value])),
  };
}

/** The highest challenge rating of a druid level, as the number of the fact "Max CR". */
const maxChallenge = (level: number) => (level >= 8 ? 1 : level >= 4 ? 1 / 2 : 1 / 4);

const speedLine = (speed: string, level: number) => `You do not meet the requirements for ${speed} speed. Allowed from druid level ${level}.`;

function unmetAt(level: number, creature: MonsterRecord2014): string[] {
  const max = maxChallenge(level);
  return [
    ...(isPastChallenge(creature, max) ? [challengeLine(creature, max)] : []),
    ...(level < FLY_LEVEL && flies(creature) ? [speedLine("flying", FLY_LEVEL)] : []),
    ...(level < SWIM_LEVEL && swims(creature) ? [speedLine("swimming", SWIM_LEVEL)] : []),
  ];
}

function costOf(uses: WildShape["uses"]): FormCost {
  if (uses === UNLIMITED) return { line: `Your uses of ${NAME} are unlimited.`, refusal: null };
  const { left, max } = uses;
  return {
    line: `Spends ${NAME} (${left} of ${max} left).`,
    refusal: left === 0 ? `No uses of ${NAME} left. They come back after a short or long rest.` : null,
  };
}

/** Wild Shape as the popup takes it. */
export const wildShapeSource = ({ level, uses, facts }: WildShape): FormSource => ({
  title: NAME,
  line: [`Druid ${level}`, ...(facts.Limit && facts.Limit !== NO_LIMIT ? [facts.Limit] : [])].join(" · "),
  boxes: [
    ["Uses", uses === UNLIMITED ? "Unlimited" : `${uses.left}/${uses.max}`],
    ...["Max CR", "Duration"].flatMap((label) => (facts[label] ? [[label, facts[label]] as const] : [])),
  ],
  // The type of a creature whose pack gives none is a value that the converter filled in.
  gives: (creature) => isGiven(creature, "type") && creature.type === "beast",
  unmet: (creature) => unmetAt(level, creature),
  allowedLater: (creature) => unmetAt(MAX_LEVEL, creature).length === 0,
  cost: costOf(uses),
});

/**
 * A Transform with Wild Shape: one use spent, and the form with full hit points, also in place of a form that is on. The
 * concentration that carried that form ends. It changes nothing for a character with no use left or with no Wild Shape.
 */
export const wildShapeChange =
  ({ creature, unmerged }: Transform): PlayAction =>
  (play, character) => {
    const { spendUses, startForm, usesLeft } = engine2014();
    const max = character.built.resources.find(({ id }) => id === WILD_SHAPE_ID)?.max;
    if (max === undefined) return { play, status: "" };
    const count = max === UNLIMITED ? null : { id: WILD_SHAPE_ID, amount: max };
    const paid = count ? spendUses(play, count) : play;
    if (paid === null) return { play, status: "" };
    const next = startForm(paid, { source: "wild-shape", creature, unmerged });
    return {
      play: next,
      status: sentences(transformedText({ creature }), count ? `${NAME} −1 (${usesLeft(paid, count)} left).` : "") + concentrationEnded(play, next, character),
      undo: { text: `${NAME} undone.`, play },
    };
  };
