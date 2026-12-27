// What a spell gives at a higher level. The content has the rule as a text.
// The engine reads one amount from a text that says "for each slot level
// above", and gives the text for other words. It does not guess.
// Spec: docs/design/2014-engine.md ("Spell casting, preparation, and
// upcasting").

/** The amount that each slot level above `above` adds: dice, or a count with a unit. `above` is null when the text names no level. */
export type HigherAmount = { above: number | null } & (
  | { kind: "dice"; count: number; die: number }
  /** `one` is the unit of a count of 1, such as "dart", and `many` the unit of another count. */
  | { kind: "count"; count: number; one: string; many: string }
);

export type HigherLevels = { kind: "amount"; amount: HigherAmount } | { kind: "text"; text: string } | { kind: "none" };

/** The parts of a spell record that hold the rule. A homebrew spell can have it at the end of its description. */
export interface HigherLevelsText {
  description?: string;
  higherLevels?: string;
}

const NUMBER_WORDS: Readonly<Record<string, number>> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const NUMBER = `(\\d+|${Object.keys(NUMBER_WORDS).join("|")})`;
const numberOf = (text: string) => NUMBER_WORDS[text.toLowerCase()] ?? Number(text);

/** The words of both editions, with the base level: "for each slot level above 2nd", "for each spell slot level above 2". */
const FOR_EACH = /for (?:each|every) (?:spell )?slot level above(?: (\d+))?/i;
/** Dice, such as "1d6". */
const DICE = /\b(\d+)d(\d+)\b/g;
/** A count of things: "one more dart", "two additional undead creatures", "5 additional temporary hit points". */
const COUNT = new RegExp(`\\b${NUMBER} (?:additional|more) ([a-z][a-z ]*?)(?=,| for (?:each|every)|\\.|$)`, "gi");
/** A number after "by": "by 5 feet", "by an additional 5", "by 1". Not dice. */
const BY = new RegExp(`\\bby (?:an additional )?${NUMBER}(?!d\\d)(?: (feet|foot|hours?|minutes?|days?|miles?))?(?= for (?:each|every)|,|\\.|$)`, "gi");
/** The unit of a number after "by" that has none, from the words before it. */
const SUBJECT_UNITS: readonly (readonly [RegExp, string, string])[] = [
  [/\b(?:hit points?|healing)\b/i, "hit point", "hit points"],
  [/\bchallenge rating\b/i, "challenge rating", "challenge rating"],
];
/** The most words of a unit. A longer phrase keeps its first word: "bolt leaps from…" gives "bolt". */
const MAX_UNIT_WORDS = 3;

const plural = (unit: string) => (/\bfoot$/.test(unit) ? unit.replace(/foot$/, "feet") : /(?:s|\bfeet)$/.test(unit) ? unit : `${unit}s`);
const singular = (unit: string) => (/\bfeet$/.test(unit) ? unit.replace(/feet$/, "foot") : unit.replace(/s$/, ""));

/** The one amount of the sentence that says "for each slot level above". Null when it has none, more than one, or one with no known unit. */
function readHigherAmount(text: string): HigherAmount | null {
  const sentence = text.split(/(?<=\.)\s+/).find((part) => FOR_EACH.test(part));
  if (sentence === undefined) return null;
  const level = FOR_EACH.exec(sentence)?.[1];
  const above = level === undefined ? null : Number(level);
  const count = (number: string, unit: string): HigherAmount => ({ kind: "count", count: numberOf(number), one: singular(unit), many: plural(unit), above });
  // The words before "or higher," name the slot, and those after it say what grows.
  const body = sentence.replace(/^.*?\bor higher(?: level)?,\s*/i, "");
  const [found, ...others] = [
    ...[...body.matchAll(DICE)].map((match) => ({ kind: "dice" as const, match })),
    ...[...body.matchAll(COUNT)].map((match) => ({ kind: "count" as const, match })),
    ...[...body.matchAll(BY)].map((match) => ({ kind: "by" as const, match })),
  ];
  if (!found || others.length > 0) return null;
  const [, number = "", rest = ""] = found.match;
  if (found.kind === "dice") return { kind: "dice", count: Number(number), die: Number(rest), above };
  if (found.kind === "count") {
    const words = rest.trim().toLowerCase().split(/\s+/);
    return count(number, (words.length > MAX_UNIT_WORDS ? words.slice(0, 1) : words).join(" "));
  }
  if (rest) return count(number, rest.toLowerCase());
  const [, one, many] = SUBJECT_UNITS.find(([words]) => words.test(body.slice(0, found.match.index))) ?? [];
  return one && many ? { kind: "count", count: numberOf(number), one, many, above } : null;
}

/**
 * The headings of the higher-level text in a description: "At Higher Levels" of a homebrew spell, on a line of its own or
 * after a sentence, and "Using a Higher-Level Spell Slot" of some SRD 5.2.1 spells.
 */
const HEADING = /\nAt Higher Levels\. |(?<=[.!?]) At Higher Levels\. |\n {4}At Higher Levels: |\s+Using a Higher-Level Spell Slot\.\s+/;

/** The description without its higher-level part, and the text of that part. */
function textParts({ description = "", higherLevels }: HigherLevelsText): { base: string; higher: string } {
  const heading = HEADING.exec(description);
  if (higherLevels || !heading) return { base: description, higher: higherLevels ?? "" };
  return { base: description.slice(0, heading.index), higher: description.slice(heading.index + heading[0].length) };
}

/** What a spell gives at a higher level: an amount for each slot level, the text, or nothing. */
export function higherLevels(spell: HigherLevelsText): HigherLevels {
  const text = textParts(spell).higher.trim();
  if (text === "") return { kind: "none" };
  const amount = readHigherAmount(text);
  return amount ? { kind: "amount", amount } : { kind: "text", text };
}

/** What a spell gives when it is cast at a level. */
export type Upcast =
  | {
      kind: "dice";
      /** The dice that the slot level adds, 0 at the level of the spell. */
      added: number;
      die: number;
      /** All the dice, such as "10d6". Null when the description has no one number of dice of this size. */
      total: string | null;
    }
  | { kind: "count"; added: number; unit: string }
  | { kind: "text"; text: string }
  | { kind: "none" };

/** The dice of one size in the description of a spell, or null with none or with two different numbers. */
function baseDice(description: string, die: number): number | null {
  const counts = new Set([...description.matchAll(DICE)].filter(([, , size]) => Number(size) === die).map(([, count]) => Number(count)));
  const [count, ...others] = counts;
  return count === undefined || others.length > 0 ? null : count;
}

/** What a spell gives when it is cast at `castLevel`. */
export function upcast(spell: HigherLevelsText & { level: number }, castLevel: number): Upcast {
  const higher = higherLevels(spell);
  if (higher.kind !== "amount") return higher;
  const { amount } = higher;
  const added = amount.count * Math.max(0, castLevel - (amount.above ?? spell.level));
  if (amount.kind === "count") return { kind: "count", added, unit: added === 1 ? amount.one : amount.many };
  const base = baseDice(textParts(spell).base, amount.die);
  return { kind: "dice", added, die: amount.die, total: base === null ? null : `${base + added}d${amount.die}` };
}
