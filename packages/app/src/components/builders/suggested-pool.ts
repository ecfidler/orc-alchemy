// The pool rule of suggested uses (ORC-479; docs/design/homebrew-forms.md, "Rules for a resource and an option"): a
// count with a unit is a resource. The rule reads "you have a pool of", "you have n <unit>" and "you have a number
// of <unit> equal to …", then the count, the unit name, the die, the steps of the count and of the die by level, and
// the rest. It also reads a change of the die or of the count in a different feature: "your <unit> become d10s",
// "you gain one more <unit>". The user fills in what the rules cannot read. A class or subclass feature that reads as
// a pool gets no plain use and no type (suggested-uses.ts).
import type { LevelStep, ResourceAmount, Rest } from "../../resources/amount.ts";
import type { ResourceUnit } from "../../resources/srd-resources.ts";
import { plural } from "./resource-form.ts";
import {
  ABILITY_WORDS,
  each,
  LEVEL,
  levelIn,
  literal,
  matchOf,
  NUMBER,
  numberOf,
  REST,
  type ReadText,
  restUnit,
  SEVERAL,
  type TextMatch,
} from "./suggestion-text.ts";

/** What the text of a pool gives. A part that the rules cannot read is absent. */
export interface PoolReading {
  unit: ResourceUnit;
  /** The count. A count by level is a table whose first step is from `level`. */
  amount?: ResourceAmount;
  /** The die size from each level, for example d6 from the level of the feature and d8 from level 5. */
  die?: LevelStep<number>[];
  /** The rest of the first rest rule, which gives back all. */
  rest?: Rest;
  /** The sentence of the pool, with the phrase from "you have" to the unit. */
  match: TextMatch;
}

/**
 * The last word of a unit. A unit with "hit", "temporary" or "uses" in any of its words, such as "extra hit points" or
 * "more hit dice", is not a unit of a pool. "More", "additional" and "extra" are a change of a count (readCountChange).
 */
const UNIT_WORD = "(?:points?|dice|die|charges?|tokens?)";
const UNIT = String.raw`((?:(?!(?:hit|temporary|uses?|more|additional|extra)\b)[a-z'-]+\s+){0,2}?${UNIT_WORD})\b`;
const HAVE = String.raw`\byou\s+(?:have|gain|get)\s+`;

/** The patterns of a pool: the count, then the unit. */
const POOL_PATTERNS = [
  String.raw`${HAVE}a\s+pool\s+of\s+(?:(${NUMBER})\s+)?${UNIT}`,
  String.raw`${HAVE}a\s+number\s+of\s+()${UNIT}\s+equal\s+to\b`,
  String.raw`${HAVE}(${SEVERAL})\s+${UNIT}`,
];

/** The names of a unit as alternatives of a regular expression, in the order given. */
const unitWords = (...names: string[]) => names.map(literal).join("|");

/** The name of one unit from the name of more than one: "dice" is "die", "points" is "point". */
function singular(many: string): string {
  if (/(^|\s)dice$/.test(many)) return `${many.slice(0, -4)}die`;
  if (/ies$/.test(many)) return `${many.slice(0, -3)}y`;
  return many.replace(/s$/, "");
}

/** The two unit names from the unit as the text has it, singular or plural. */
const unitOf = (words: string): ResourceUnit => {
  const one = singular(words.replace(/\s+/g, " "));
  return { one, many: plural(one) };
};

const TIMES: Record<string, number> = { twice: 2, "two times": 2, "three times": 3, "four times": 4 };

/** The amount after "equal to": the proficiency bonus, an ability modifier or a level, times a word, plus a number. Undefined for an amount that the rules do not read. */
function equalTo(after: string): ResourceAmount | undefined {
  const m =
    /^\s+(?:(twice|two\s+times|three\s+times|four\s+times)\s+)?your\s+(?:(proficiency\s+bonus)|(strength|dexterity|constitution|intelligence|wisdom|charisma)\s+modifier|(?:[a-z]+\s+)?(level))\b/.exec(
      after,
    );
  if (!m) return undefined;
  const rest = after.slice(m[0].length).split(/[.;]/)[0];
  const bare = rest.replace(/\([^)]*\)/g, "");
  const plus = /^\s*(?:\+|plus)\s*(\d+|one|two|three|four|five)\b/.exec(bare);
  if (!plus && /^\s*(?:\+|plus|-|minus|×|times)/.test(bare)) return undefined;
  const adjust = plus ? { plus: numberOf(plus[1]) } : {};
  const times = m[1] ? TIMES[m[1].replace(/\s+/g, " ")] : undefined;
  if (m[3])
    return times
      ? undefined
      : { kind: "ability", ability: ABILITY_WORDS[m[3]], ...adjust, ...(/\(\s*(?:a\s+)?minimum\s+of\s+(?:1|one|once)/.test(rest) ? { min: 1 } : {}) };
  const kind = m[2] ? "proficiency" : "level";
  return { kind, ...(times ? { times } : {}), ...adjust };
}

/** The die steps of the text: "d6" in the sentence of the pool or the next one, then "d8 at 5th level" or a sentence with one level and one die. */
function dieSteps(t: ReadText, poolSentence: number, level: number): LevelStep<number>[] | undefined {
  const near = [t.sentenceSpans[poolSentence], t.sentenceSpans[poolSentence + 1]].filter((s) => s !== undefined);
  let first: number | undefined;
  for (const s of near) {
    const m = /\bd(\d+)s?\b/.exec(t.lower.slice(s.start, s.end));
    if (m && !new RegExp(LEVEL).test(t.lower.slice(s.start, s.end))) {
      first = Number(m[1]);
      break;
    }
  }
  if (first === undefined) return undefined;
  const steps: LevelStep<number>[] = [{ from: level, value: first }];
  for (const { m } of each(t.lower, String.raw`\bd(\d+)s?\s+(?:at|when\s+you\s+reach|starting\s+at|from)\s+(\d+)(?:st|nd|rd|th)\b`))
    steps.push({ from: Number(m[2]), value: Number(m[1]) });
  if (steps.length === 1)
    for (const s of t.sentenceSpans) {
      const lower = t.lower.slice(s.start, s.end);
      const levels = [...lower.matchAll(new RegExp(LEVEL, "g"))];
      const dice = [...lower.matchAll(/\bd(\d+)s?\b/g)];
      if (levels.length === 1 && dice.length === 1) steps.push({ from: Number(levels[0][1]), value: Number(dice[0][1]) });
    }
  return sortSteps(steps);
}

/** The steps by level, with one step for each level: a later step for the same level wins. */
export const sortSteps = <T>(steps: LevelStep<T>[]): LevelStep<T>[] => [
  ...new Map([...steps].sort((a, b) => a.from - b.from).map((s) => [s.from, s] as const)).values(),
];

/** The count steps of the text: a sentence with a level and "have n <unit>", or "increases to n". */
function countSteps(t: ReadText, unit: ResourceUnit, poolSentence: number): LevelStep<number>[] {
  const units = unitWords(unit.one, unit.many);
  const steps: LevelStep<number>[] = [];
  t.sentenceSpans.forEach((s, i) => {
    if (i === poolSentence) return;
    const lower = t.lower.slice(s.start, s.end);
    const level = new RegExp(LEVEL).exec(lower);
    const count = new RegExp(String.raw`\b(?:(?:have|has|gain)\s+(${NUMBER})\s+(?:${units})\b|increases?\s+to\s+(${NUMBER})\b)`).exec(lower);
    if (level && count) steps.push({ from: Number(level[1]), value: numberOf(count[1] ?? count[2]) });
  });
  return steps;
}

/** The rest of the pool: the first sentence that says "regain" or "recover" with a rest, and not "again". Else a rest in the sentence of the pool. */
function poolRest(t: ReadText, poolSentence: number): Rest | undefined {
  const restIn = (lower: string): Rest | undefined => {
    if (/\bat\s+dawn\b/.test(lower)) return "dawn";
    const m = new RegExp(REST).exec(lower);
    return m ? (restUnit(m[1]) === "long-rest" ? "long" : "short") : undefined;
  };
  const texts = t.sentenceSpans.map((s) => t.lower.slice(s.start, s.end)).filter((lower) => !/\bagain\b/.test(lower));
  for (const lower of texts) if (/\b(?:regain|recover)s?\b/.test(lower) && restIn(lower)) return restIn(lower);
  const pool = t.lower.slice(t.sentenceSpans[poolSentence].start, t.sentenceSpans[poolSentence].end);
  return /\bagain\b/.test(pool) ? undefined : restIn(pool);
}

/** The pool that the text gives, or null. `level` is the level of the feature: the first step of a table and of the die. */
export function readPool(t: ReadText, level = 1): PoolReading | null {
  const found = POOL_PATTERNS.flatMap((pattern) => each(t.lower, pattern)).sort((a, b) => a.span.start - b.span.start)[0];
  if (!found) return null;
  const { m, span } = found;
  const unit = unitOf(m[2]);
  const poolSentence = t.sentenceSpans.findIndex((s) => span.start < s.end);
  let amount: ResourceAmount | undefined = m[1] ? { kind: "number", value: numberOf(m[1]) } : undefined;
  if (!amount) {
    const after = /\bequal\s+to$/.test(m[0]) ? [""] : /^[^.]*?\bequal\s+to\b/.exec(t.lower.slice(span.end));
    if (after) amount = equalTo(t.lower.slice(span.end + after[0].length));
  }
  if (amount?.kind === "number") {
    const steps = countSteps(t, unit, poolSentence);
    if (steps.length > 0) amount = { kind: "table", steps: sortSteps([{ from: level, value: amount.value }, ...steps]) };
  }
  const die = dieSteps(t, poolSentence, level);
  const rest = poolRest(t, poolSentence);
  return {
    unit,
    ...(amount ? { amount } : {}),
    ...(die ? { die } : {}),
    ...(rest ? { rest } : {}),
    match: matchOf(t.text, t.sentenceSpans, span),
  };
}

/** A change of the die in a different feature: "your <unit> become d10s", "your <unit> die becomes a d10". The die and the match, or null. */
export function readDieChange(t: ReadText, unit: ResourceUnit): { die: number; match: TextMatch } | null {
  const words = unitWords(unit.many, unit.one);
  const m = new RegExp(
    String.raw`\byour\s+(?:${words})(?:\s+(?:die|dice))?\s+(?:become|becomes|change\s+to|changes\s+to|turn\s+into|increases?\s+to)\s+(?:an?\s+)?d(\d+)s?\b`,
  ).exec(t.lower);
  return m ? { die: Number(m[1]), match: matchOf(t.text, t.sentenceSpans, { start: m.index, end: m.index + m[0].length }) } : null;
}

/** A change of the count in a different feature: a new count ("to") or more of the unit ("more"), from the level in its sentence if it has one. */
export interface CountChange {
  to?: number;
  more?: number;
  level?: number;
  match: TextMatch;
}

/**
 * A change of the count in a different feature: "you gain one more <unit>", "you gain 2 additional <unit>",
 * "your <unit> increase to 6", "the number of <unit> you have increases to 6" or "you have 6 <unit>". The unit name
 * must be the same as the unit of the pool. Null when the text has none.
 */
export function readCountChange(t: ReadText, unit: ResourceUnit): CountChange | null {
  const words = unitWords(unit.many, unit.one);
  const patterns: [string, "to" | "more"][] = [
    [String.raw`\byou\s+(?:gain|get|have)\s+(${NUMBER})\s+(?:more|additional|extra)\s+(?:${words})\b`, "more"],
    [String.raw`\b(?:your|the\s+number\s+of)\s+(?:${words})(?:\s+you\s+have)?\s+increases?\s+to\s+(${NUMBER})\b`, "to"],
    [String.raw`\byou\s+(?:now\s+)?have\s+(${SEVERAL})\s+(?:${words})\b`, "to"],
  ];
  for (const [pattern, kind] of patterns) {
    const m = new RegExp(pattern).exec(t.lower);
    if (!m) continue;
    const level = levelIn(t, m.index);
    return {
      [kind]: numberOf(m[1]),
      ...(level === undefined ? {} : { level }),
      match: matchOf(t.text, t.sentenceSpans, { start: m.index, end: m.index + m[0].length }),
    };
  }
  return null;
}

type TableSteps = Extract<ResourceAmount, { kind: "table" }>["steps"];

/**
 * The count with the changes of the other features as steps by level: "to" sets the count from its level, "more"
 * adds to the count at its level. A change at or below the level of the pool is not used. Undefined when the count is
 * not a number or a table, or when no change is used.
 */
export function withCountChanges(
  amount: ResourceAmount | undefined,
  level: number,
  changes: { from: number; change: CountChange }[],
): ResourceAmount | undefined {
  if (amount?.kind !== "number" && amount?.kind !== "table") return undefined;
  let steps: TableSteps = amount.kind === "number" ? [{ from: level, value: amount.value }] : amount.steps;
  const used = changes.filter((c) => c.from > level).sort((a, b) => a.from - b.from);
  if (used.length === 0) return undefined;
  for (const { from, change } of used) {
    const before = steps.filter((s) => s.from <= from).at(-1)?.value ?? 0;
    const value = change.to ?? (typeof before === "number" ? before + (change.more ?? 0) : before);
    steps = sortSteps([...steps, { from, value }]);
  }
  return { kind: "table", steps };
}
