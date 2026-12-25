// The Ability scores step (ORC-57): the base scores and how they were set, read from and written to the entity, with the
// rules of the page for point buy and swaps, and the increases of each ability by the kind of their source.
import { CLASS_ORDERS } from "./arrange.ts";
import { levelOfKey, sourcedHeading } from "./builder.ts";
import { type Built2014, type Entity2014, engine2014 } from "./engine-2014.ts";
import type { Ability, Sheet } from "./sheet.ts";
import { ABILITIES } from "./sheet-text.ts";

export type Scores = Record<Ability, number>;

/** The ability-scores option keys: how the base scores were set. */
export type Method = "manual-entry" | "point-buy" | "standard-roll" | "standard-scores";

export const STANDARD_SCORES: Scores = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };

/** The points of point buy, and the cost of each score from 8 to 15. */
const pointBuy = () => ({ points: engine2014().POINT_BUDGET, costs: engine2014().POINT_COSTS });

const scoresOf = (score: (ability: Ability) => number) => Object.fromEntries(ABILITIES.map((ability) => [ability, score(ability)])) as Scores;

/** Point buy starts each score at 8. */
export const POINT_BUY_START: Scores = scoresOf(() => 8);

/** The highest base score that point buy gives. */
export const POINT_BUY_MAX = 15;

/** The method and the base scores of the entity. A score that it does not have is 10, as in the engine. method is null without a method. */
export function baseScores(entity: Entity2014): { method: Method | null; scores: Scores } {
  const [option] = engine2014().optionsAt(entity, ["ability-scores"]);
  const values = (typeof option?.value === "object" ? option.value : {}) as Partial<Scores>;
  return { method: (option?.key as Method | undefined) ?? null, scores: scoresOf((a) => values[a] ?? 10) };
}

/**
 * Sets the method and its base scores. It does not check the scores: the page has the limits of each method, and the
 * scores of an older character can be outside of them, such as a point buy with too many points.
 */
export const setBaseScores = (entity: Entity2014, method: Method, scores: Scores): Entity2014 =>
  engine2014().setChosenOption(entity, ["ability-scores"], { key: method, value: scoresOf((a) => scores[a]) });

/** Point-buy points left of 27; negative for too many, and null when a score is outside 8 to 15, so has no cost. */
export function pointsLeft(scores: Scores): number | null {
  const cost = engine2014().pointCost(scores);
  return cost === null ? null : pointBuy().points - cost;
}

/** Not above 15, nor a total of 20, nor with too few points left. */
export function canIncrease(scores: Scores, ability: Ability, total: number): boolean {
  const left = pointsLeft(scores);
  const score = scores[ability];
  if (left === null || score >= POINT_BUY_MAX || total >= 20) return false;
  const { costs } = pointBuy();
  return costs[score + 1] - costs[score] <= left;
}

/** Not below 8. */
export const canDecrease = (scores: Scores, ability: Ability) => scores[ability] > 8;

/** 4d6 without the lowest die, for each ability. */
export const rollScores = (random?: () => number): Scores => engine2014().rollAbilityScoreSet(random);

/** The two abilities change their scores, for a drag of one score to a different box or two clicks (ORC-345). */
export function swapAbilities(scores: Scores, a: Ability, b: Ability): Scores {
  return { ...scores, [a]: scores[b], [b]: scores[a] };
}

/**
 * The point-buy cost of one point more on the ability, as "next: 2 pt" shows it (ORC-345). null at 15, and for a score
 * outside 8 to 15, which has no cost.
 */
export function nextPointCost(scores: Scores, ability: Ability): number | null {
  const score = scores[ability];
  const { costs } = pointBuy();
  const now = costs[score];
  const next = costs[score + 1];
  return now === undefined || next === undefined ? null : next - now;
}

/**
 * Where an increase of an ability score comes from, in the order that the box shows the tokens (ORC-345). An Improvement
 * is an Ability Score Improvement of a class level, and Class is a feature of a class.
 */
export const INCREASE_SOURCES = ["Race", "Subrace", "Class", "Improvement", "Feat", "Item"] as const;
export type IncreaseSource = (typeof INCREASE_SOURCES)[number];

/** An increase of one ability from one kind of source, for example +2 from the race. A label "more" folds the rest. */
export interface Increase {
  label: IncreaseSource | "more";
  amount: number;
}

const RECORD_SOURCES: Record<string, IncreaseSource> = { races: "Race", subraces: "Subrace", feats: "Feat", classes: "Class", subclasses: "Class" };

function sourceOf({ grant }: Built2014["abilityIncreases"][number]): IncreaseSource {
  if (grant?.choicePath?.includes("ability-score-improvement")) return "Improvement";
  return RECORD_SOURCES[grant?.recordType ?? ""] ?? "Item";
}

/**
 * The increases of each ability by the kind of their source, in the order of INCREASE_SOURCES, without the zeros. An
 * increase counts up to its maximum, so the tokens add up to the total less the base. An item that sets a score to a
 * minimum, such as an Amulet of Health, gives what is left to the total.
 */
export function abilityIncreases({ abilities, baseAbilities, abilityIncreases: increases }: Built2014): Record<Ability, Increase[]> {
  const ordered = increases.toSorted((a, b) => a.max - b.max);
  const of = (ability: Ability): Increase[] => {
    const by = new Map<IncreaseSource, number>();
    let score = baseAbilities[ability];
    const add = (source: IncreaseSource, amount: number) => {
      by.set(source, (by.get(source) ?? 0) + amount);
      score += amount;
    };
    for (const increase of ordered) {
      if (increase.ability !== ability) continue;
      const room = Math.max(0, increase.max - score);
      add(sourceOf(increase), Math.min(increase.amount, room));
    }
    add("Item", abilities[ability] - score);
    return INCREASE_SOURCES.flatMap((label) => (by.get(label) ? [{ label, amount: by.get(label) ?? 0 }] : []));
  };
  return Object.fromEntries(ABILITIES.map((ability) => [ability, of(ability)])) as Record<Ability, Increase[]>;
}

/** The number of tokens that the token area of a box holds: two lines of one token (ORC-345). */
export const INCREASE_ROOM = 2;

/**
 * The tokens that a box shows: all increases when they fit in `room`, or else the first ones and one token "more" with
 * the sum of the rest. The box gives the whole list to a screen reader.
 */
export function foldIncreases(increases: Increase[], room = INCREASE_ROOM): Increase[] {
  if (increases.length <= room) return increases;
  const rest = increases.slice(room - 1).reduce((sum, i) => sum + i.amount, 0);
  return [...increases.slice(0, room - 1), { label: "more", amount: rest }];
}

/**
 * The heading of the section of a choice of increases (ORC-345): the kind of choice and its source. A choice of a class
 * level is "Ability Score Improvement: Fighter 4"; a choice of a race, a subrace or a feat is "Ability Score Increase:
 * Half-Elf". Without a source, the selection's own name.
 */
export function increaseSectionName({ name, sources, actualPath }: { name: string; sources: string[]; actualPath: readonly string[] }): string {
  if (sources.length === 0) return name;
  if (actualPath[0] === "class" && !actualPath.includes("feats")) return sourcedHeading("Ability Score Improvement", sources, levelOfKey(actualPath[3]));
  return sourcedHeading("Ability Score Increase", sources);
}

/**
 * The key ability of the first class of the character, with the name and key of the class (ORC-488): for an SRD class,
 * the first of its order (CLASS_ORDERS), which the "Arrange for {class}" button gives the highest score (ORC-505); for
 * a pack class, its spellcasting ability. Null with no class, or for a pack class with no spellcasting ability.
 */
export function keyAbility(sheet: Sheet | null): { ability: Ability; name: string; key: string } | null {
  const first = sheet?.classes[0];
  if (!first) return null;
  const ability = CLASS_ORDERS[first.key]?.[0] ?? sheet.spellcasting?.casters.find((c) => c.name === first.name)?.ability;
  return ability ? { ability, name: first.name, key: first.key } : null;
}
