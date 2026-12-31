// Wild Shape as a source of a form (docs/design/wild-shape.md "The limits of a druid", "The cost" and "The start of a
// form"): its limits by druid level and by the circle (circle.ts), its uses, and the change of a Transform
// with its note and its undo.
import type { Character2014 } from "../engine/character-2014.ts";
import { concentrationEnded } from "../engine/conditions.ts";
import { engine2014, type MonsterRecord2014 } from "../engine/engine-2014.ts";
import { sentences, transformedText } from "../engine/form-end.ts";
import type { PlayAction } from "../engine/play-change.ts";
import { MAX_LEVEL, UNLIMITED } from "../resources/amount.ts";
import { type Circle, circleOf, MAX_CR, maxChallenge, WILD_SHAPE_ID, wildShapeFacts } from "./circle.ts";
import type { CircleForm } from "./circle-limits.ts";
import { type CircleSource, challengeLine, type FormCost, type FormSource, flies, isBeast, isPastChallenge, swims, type Transform } from "./source.ts";

const NAME = "Wild Shape";
/** The value of the fact "Limit" at the levels with no limit of speed. */
const NO_LIMIT = "None";
const SWIM_LEVEL = 4;
const FLY_LEVEL = 8;

/** The Wild Shape of a character: the druid level, which alone counts, the uses, and the values of the facts of the resource by label. */
export interface WildShape {
  level: number;
  uses: { left: number; max: number } | typeof UNLIMITED;
  facts: Readonly<Record<string, string>>;
  /** The circle, when it has Wild Shape limits. */
  circle: Circle | null;
}

/** The Wild Shape of a character; null for a character without it. */
export function wildShapeOf(character: Character2014): WildShape | null {
  const { built, play } = character;
  const resource = built.resources.find(({ id }) => id === WILD_SHAPE_ID);
  if (!resource) return null;
  const { id, max, facts } = resource;
  const level = built.classLevels.druid ?? 0;
  const circle = circleOf(character);
  return {
    level,
    circle,
    uses: max === UNLIMITED ? UNLIMITED : { left: engine2014().usesLeft(play, { id, amount: max }), max },
    facts: Object.fromEntries(wildShapeFacts(facts, level, circle).map(({ label, value }) => [label, value])),
  };
}

const speedLine = (speed: string, level: number) => `You do not meet the requirements for ${speed} speed. Allowed from druid level ${level}.`;

type Limits = Pick<WildShape, "level" | "circle">;

/** The limits for each beast that a creature is past. */
function unmetByBeast({ level, circle }: Limits, creature: MonsterRecord2014): string[] {
  const max = maxChallenge(level, circle);
  return [
    ...(isPastChallenge(creature, max) ? [challengeLine(creature, max)] : []),
    ...(level < FLY_LEVEL && flies(creature) ? [speedLine("flying", FLY_LEVEL)] : []),
    ...(level < SWIM_LEVEL && swims(creature) ? [speedLine("swimming", SWIM_LEVEL)] : []),
  ];
}

/**
 * The row of the circle that applies to a creature, or undefined when none does. Below the level of its row, a beast that
 * the normal rules allow at a level before the row is a form as each other beast, also while its own level is not reached,
 * and a creature that is not in the content is no form.
 */
function circleFormOf({ level, circle }: Limits, key: string, creature: MonsterRecord2014 | undefined): CircleForm | undefined {
  const form = circle?.otherForms.find((other) => other.key === key);
  if (!form || form.from <= level) return form;
  const isNormal = !creature || (isBeast(creature) && [level, form.from - 1].some((at) => unmetByBeast({ level: at, circle }, creature).length === 0));
  return isNormal ? undefined : form;
}

function unmetAt(limits: Limits, creature: MonsterRecord2014): string[] {
  const form = circleFormOf(limits, creature.key, creature);
  if (!form) return unmetByBeast(limits, creature);
  return form.from <= limits.level ? [] : [`From ${limits.circle?.name}, at druid level ${form.from}.`];
}

/** The uses that a form costs. */
const usesOf = (limits: Limits, key: string, creature: MonsterRecord2014 | undefined) => circleFormOf(limits, key, creature)?.uses ?? 1;

const circleSource = (circle: Circle, level: number): CircleSource => ({
  name: circle.name,
  line: `From ${circle.name}. You do not need to have seen it.`,
  forms: circle.otherForms,
  statusOf: (key, creature) => {
    const form = circleFormOf({ level, circle }, key, creature);
    return form ? (form.from <= level ? "now" : "later") : null;
  },
});

function costOf(uses: WildShape["uses"], needed: number): FormCost {
  if (uses === UNLIMITED) return { line: `Your uses of ${NAME} are unlimited.`, refusal: null };
  const { left, max } = uses;
  return {
    line: `Spends ${needed === 1 ? NAME : `${needed} uses of ${NAME}`} (${left} of ${max} left).`,
    refusal:
      left === 0
        ? `No uses of ${NAME} left. They come back after a short or long rest.`
        : left < needed
          ? `This form requires ${needed} uses of ${NAME}. You have ${left} left.`
          : null,
  };
}

/** Wild Shape as the popup takes it. */
export const wildShapeSource = ({ level, uses, facts, circle }: WildShape): FormSource => ({
  title: NAME,
  line: [`Druid ${level}`, ...(facts.Limit && facts.Limit !== NO_LIMIT ? [facts.Limit] : [])].join(" · "),
  boxes: [
    ["Uses", uses === UNLIMITED ? "Unlimited" : `${uses.left}/${uses.max}`],
    ...[MAX_CR, "Duration"].flatMap((label) => (facts[label] ? [[label, facts[label]] as const] : [])),
  ],
  gives: (creature) => isBeast(creature) || (circle?.otherForms.some(({ key }) => key === creature.key) ?? false),
  unmet: (creature) => unmetAt({ level, circle }, creature),
  allowedLater: (creature) => unmetAt({ level: MAX_LEVEL, circle }, creature).length === 0,
  cost: (key, creature) => costOf(uses, usesOf({ level, circle }, key, creature)),
  usesSeen: true,
  ...(circle && { circle: circleSource(circle, level) }),
  manyTypes: false,
  keepsItems: true,
  formOf: (creature) => creature,
});

/**
 * A Transform with Wild Shape: its uses spent, one but for some forms of a circle, and the form with full hit points, also
 * in place of a form that is on. The concentration that carried that form ends. It changes nothing for a character with too
 * few uses left or with no Wild Shape.
 */
export const wildShapeChange =
  ({ creature, unmerged }: Transform): PlayAction =>
  (play, character) => {
    const { spendUses, startForm, usesLeft } = engine2014();
    const wildShape = wildShapeOf(character);
    if (!wildShape) return { play, status: "" };
    const { uses } = wildShape;
    const count = uses === UNLIMITED ? null : { id: WILD_SHAPE_ID, amount: uses.max };
    const needed = usesOf(wildShape, creature.key, creature);
    const paid = count ? spendUses(play, count, needed) : play;
    if (paid === null) return { play, status: "" };
    const next = startForm(paid, { source: "wild-shape", creature, unmerged });
    return {
      play: next,
      status:
        sentences(transformedText({ creature }), count ? `${NAME} −${needed} (${usesLeft(paid, count)} left).` : "") +
        concentrationEnded(play, next, character),
      undo: { text: `${NAME} undone.`, play },
    };
  };
