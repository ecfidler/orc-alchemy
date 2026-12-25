// Suggested uses (ORC-206, ORC-479, docs/design/homebrew-forms.md, "Suggested uses"):
// the app reads the text of a feature and suggests uses and a type. Fixed
// text rules do this in the browser. There is no AI model. This module
// reads only text, and knows nothing of the stored :frequency: uses.ts
// turns a suggestion into the frequency that the uses control writes. The
// form shows a suggestion on a line under the uses control
// (SuggestionLines.tsx). The Review uses page (ORC-207) uses the matched
// sentence and the place of the phrase to mark it. The rules for a resource
// and an option are in suggested-pool.ts and suggested-resources.ts.
import { untag } from "@orc-alchemy/engine/2014/stored";
import type { Ability } from "../../engine/sheet.ts";
import type { LevelStep } from "../../resources/amount.ts";
import { readPool } from "./suggested-pool.ts";
import {
  ABILITY_WORDS,
  ANY_REST,
  COUNT,
  countOf,
  each,
  join,
  levelIn,
  literal,
  matchOf,
  NUMBER,
  numberOf,
  type ReadText,
  readText,
  restNear,
  restUnit,
  type Span,
  type SuggestedUnit,
  sentenceAt,
  type TextMatch,
} from "./suggestion-text.ts";

/** The amount of suggested uses: a fixed number, the proficiency bonus, or an ability modifier with a minimum of 1. */
export type SuggestedAmount = { kind: "fixed"; n: number } | { kind: "prof" } | { kind: "ability"; ability: Ability };

export interface SuggestedUses {
  /** For a count by level, the engine amount of the table: its first value. */
  amount: SuggestedAmount;
  unit: SuggestedUnit;
  /** A count that grows by level: the amount By level, a table whose first step is the level of the feature (1 when it is not known). */
  steps?: LevelStep<number>[];
}

/** The text gives uses that the rules read clearly. */
export interface UsesSuggestion {
  kind: "suggestion";
  uses: SuggestedUses;
  match: TextMatch;
}

/**
 * The text names uses, but gives no clear amount. "conflict": two rules
 * give different uses, or one rule gives two counts. "unclear": the text has
 * an amount that the rules do not read, such as a level or a "+ 1", or only
 * a phrase such as "regain all expended uses".
 */
export interface UsesHint {
  kind: "hint";
  reason: "conflict" | "unclear";
  match: TextMatch;
}

/** A feature type, as the type select stores it without the "~:". */
export type SuggestedType = "action" | "b-action" | "reaction";

export interface TypeSuggestion {
  type: SuggestedType;
  match: TextMatch;
}

/** What the text of a feature gives. */
export interface TextReading {
  uses: UsesSuggestion | UsesHint | null;
  type: TypeSuggestion | null;
}

/** What the reader knows of the feature besides its text: its name, for "your <name> feature" and the name as the thing, and its level, for the first step of a count by level. */
export interface FeatureContext {
  name?: string;
  level?: number;
  /** True for a feature of a class or a subclass, which can store a resource (features-and-traits.md, "A resource in a pack"): a text that reads as a pool then gives no plain use and no type. */
  resources?: boolean;
}

/** The thing a phrase uses: "it", "this feature", "your channel divinity", or the name of the feature. A word of the thing is not "on", "against" or "upon": that is a limit for one target. */
const thingOf = (name: string | undefined) => {
  const own = name?.trim() ? `|${literal(name)}` : "";
  return String.raw`(?:it|them|this|that|one${own}|(?:this|that|the|your)\s+[a-z'-]+(?:\s+(?!(?:on|against|upon)\b)[a-z'-]+){0,3}?)`;
};

/** The one who finishes the rest: "you", "they", or the third person, "the bard". */
const WHO = String.raw`(?:you|they|he|she|it|the\s+[a-z'-]+)`;

/** One reading of one rule: uses, or null for a part of the text that names an amount the rules do not read. */
interface RuleMatch {
  rule: string;
  uses: SuggestedUses | null;
  phrase: Span;
}
/** A rule match that the rules read. */
type ReadMatch = RuleMatch & { uses: SuggestedUses };

const fixedUses = (n: number, unit: SuggestedUnit): SuggestedUses => ({ amount: { kind: "fixed", n }, unit });

/** Whether the match names a different feature: "your <name> feature" with a name that is not the name of this feature. */
function namesOther(phrase: string, name: string | undefined): boolean {
  const other = /\byour\s+([a-z' -]+?)\s+feature\b/.exec(phrase);
  return other !== null && name !== undefined && other[1].replace(/\s+/g, " ") !== name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * "can't use it again until you finish a long rest", with the verbs create, enter, capture and "be remade", and the
 * third person. Also "you must finish a short rest before you can use it again" and "to use this feature again, you
 * must finish a rest". A bare rest is a short rest.
 */
function againMatches({ lower }: ReadText, name: string | undefined): RuleMatch[] {
  const found: RuleMatch[] = [];
  const thing = thingOf(name);
  const again = String.raw`(?:(?:use|do|create|enter|capture)\s+(?:${thing}|so)\s+again|be\s+remade(?:\s+again)?)`;
  const finish = String.raw`(?:finish|finishes|complete|completes)\s+an?\s+${ANY_REST}`;
  const againPatterns = [
    String.raw`\b(?:can't|cannot|can\s+not)\s+${again}\s+until\s+${WHO}\s+${finish}`,
    String.raw`\bmust\s+${finish}\s+before\s+${WHO}\s+can\s+${again}`,
    String.raw`\bto\s+use\s+${thing}\s+again,?\s+you\s+must\s+${finish}`,
  ];
  for (const pattern of againPatterns)
    for (const { m, span } of each(lower, pattern)) {
      if (namesOther(m[0], name)) continue;
      if (found.some((f) => f.rule === "again" && f.phrase.start < span.end && span.start < f.phrase.end)) continue;
      found.push({ rule: "again", uses: fixedUses(1, restUnit(m[1])), phrase: span });
    }
  return found;
}

/**
 * "a number of times equal to your proficiency bonus" or "… your Wisdom modifier", then a rest. Any other amount is not read:
 * a "+ n" or a "- n" in the rest of the sentence, outside parentheses such as "(a minimum of once)", is not read.
 */
function timesMatches(t: ReadText): RuleMatch[] {
  const { lower, sentenceSpans } = t;
  const found: RuleMatch[] = [];
  for (const { span } of each(lower, String.raw`\ba\s+number\s+of\s+times\s+equal\s+to\b`)) {
    const read = /^\s+your\s+(?:(proficiency\s+bonus)|(strength|dexterity|constitution|intelligence|wisdom|charisma)\s+modifier)\b/.exec(lower.slice(span.end));
    const baseEnd = span.end + (read?.[0].length ?? 0);
    const sentenceEnd = sentenceSpans[sentenceAt(sentenceSpans, span.start)].end;
    const sum = /(?:\+|\bplus\b|\s-\s*\d|\bminus\b|^\s*times\b|^\s*×)/.test(lower.slice(baseEnd, sentenceEnd).replace(/\([^)]*\)/g, ""));
    const rest = read && !sum ? restNear(t, span.start) : undefined;
    if (!read || !rest) {
      found.push({ rule: "times", uses: null, phrase: { start: span.start, end: baseEnd } });
      continue;
    }
    const amount: SuggestedAmount = read[1] ? { kind: "prof" } : { kind: "ability", ability: ABILITY_WORDS[read[2]] };
    found.push({ rule: "times", uses: { amount, unit: rest.unit }, phrase: join({ start: span.start, end: baseEnd }, rest.span) });
  }
  return found;
}

/** "once / twice / n times per day", and "use it once / twice / three times", then a rest. A count for each turn, round or day is not the second rule. */
function countMatches(t: ReadText, name: string | undefined): RuleMatch[] {
  const found: RuleMatch[] = [];
  for (const { m, span } of each(t.lower, String.raw`\b${COUNT}\s+(?:per|a|each)\s+day\b`))
    found.push({ rule: "day", uses: fixedUses(countOf(m[1]), "day"), phrase: span });
  for (const { m, span } of each(
    t.lower,
    String.raw`\buse\s+${thingOf(name)}\s+${COUNT}\b(?!\s+(?:(?:per|a|each|on|in)\s+(?:[a-z']+\s+){0,3}?(?:turns?|rounds?|day)\b))`,
  )) {
    if (namesOther(m[0], name)) continue;
    const rest = restNear(t, span.start);
    found.push({ rule: "count", uses: rest ? fixedUses(countOf(m[1]), rest.unit) : null, phrase: rest ? join(span, rest.span) : span });
  }
  return found;
}

/** "cast it once without a spell slot", then "regain the ability" on a rest in the same or the next sentence; and "you have n uses of this ability", then a rest. */
function castAndHaveMatches(t: ReadText): RuleMatch[] {
  const { lower, sentenceSpans } = t;
  const found: RuleMatch[] = [];
  for (const { m, span } of each(lower, String.raw`\bcast\s+(?:[a-z'-]+\s+){1,4}?${COUNT}\s+without\s+(?:expending\s+|using\s+)?a\s+spell\s+slot\b`)) {
    const i = sentenceAt(sentenceSpans, span.start);
    const regain = each(lower, String.raw`\bregains?\s+the\s+ability\b`).find(({ span: r }) => [i, i + 1].includes(sentenceAt(sentenceSpans, r.start)));
    const rest = regain && restNear(t, regain.span.start);
    if (rest) found.push({ rule: "cast", uses: fixedUses(countOf(m[1]), rest.unit), phrase: join(span, rest.span) });
  }

  for (const { m, span } of each(lower, String.raw`\byou\s+have\s+(${NUMBER})\s+uses?\s+of\s+(?:this|that|the)\s+(?:ability|feature|trait)\b`)) {
    const rest = restNear(t, span.start);
    found.push({ rule: "have", uses: rest ? fixedUses(numberOf(m[1]), rest.unit) : null, phrase: rest ? join(span, rest.span) : span });
  }
  return found;
}

/** The rules of the table and the more shapes of a plain use. Each gives the uses that it reads, or an amount it does not read. */
const ruleMatches = (t: ReadText, { name }: FeatureContext): RuleMatch[] => [
  ...againMatches(t, name),
  ...timesMatches(t),
  ...countMatches(t, name),
  ...castAndHaveMatches(t),
];

/** Text that names uses with no amount: "regain all expended uses", or "per day" with no count. */
const HINTS = [
  String.raw`\b(?:regain|regains|recover|recovers)\s+(?:(?:all|any|one|its|your|of|the)\s+)*(?:expended\s+|spent\s+)?uses\b`,
  String.raw`\bexpended\s+uses\b`,
  String.raw`\b(?:per|each)\s+day\b`,
];

const usesKey = (uses: SuggestedUses) => JSON.stringify(uses);

/**
 * A count that grows by level: the matches have one unit and fixed amounts, and each match after the first names a
 * level in its sentence, each a higher one. The first step is the level of the feature.
 */
function byLevel(t: ReadText, read: ReadMatch[], level: number): SuggestedUses | undefined {
  const [first, ...later] = read;
  if (read.some((f) => f.uses.amount.kind !== "fixed" || f.uses.unit !== first.uses.unit || f.uses.steps)) return undefined;
  const steps: LevelStep<number>[] = [{ from: level, value: (first.uses.amount as { n: number }).n }];
  for (const f of later) {
    const from = levelIn(t, f.phrase.start);
    if (from === undefined || from <= steps[steps.length - 1].from) return undefined;
    steps.push({ from, value: (f.uses.amount as { n: number }).n });
  }
  const engine = steps.find((s) => s.value > 0)?.value ?? 1;
  return { amount: { kind: "fixed", n: engine }, unit: first.uses.unit, steps };
}

/** The uses that the text gives: a suggestion, a hint, or null for none. */
function readUses(t: ReadText, context: FeatureContext): UsesSuggestion | UsesHint | null {
  const { text, lower, sentenceSpans } = t;
  const at = (phrase: Span) => matchOf(text, sentenceSpans, phrase);
  const found = ruleMatches(t, context).sort((a, b) => a.phrase.start - b.phrase.start);
  const read = found.filter((f): f is ReadMatch => f.uses !== null);
  const unread = found.find((f) => f.uses === null);
  const results = new Set(read.map((f) => usesKey(f.uses)));
  if (results.size > 1) {
    const table = unread ? undefined : byLevel(t, read, context.level ?? 1);
    return table ? { kind: "suggestion", uses: table, match: at(read[0].phrase) } : { kind: "hint", reason: "conflict", match: at(read[0].phrase) };
  }
  // Two matches of one rule are two counts, also with the same uses.
  const twice = read.find((f, i) => read.some((g, j) => j > i && g.rule === f.rule));
  if (twice) return { kind: "hint", reason: "conflict", match: at(twice.phrase) };
  if (unread) return { kind: "hint", reason: "unclear", match: at(unread.phrase) };
  if (read.length > 0) return { kind: "suggestion", uses: read[0].uses, match: at(read[0].phrase) };
  const hint = HINTS.flatMap((pattern) => each(lower, pattern)).sort((a, b) => a.span.start - b.span.start)[0];
  return hint ? { kind: "hint", reason: "unclear", match: at(hint.span) } : null;
}

/** A type phrase before "Surge" is not a type: "use your Action Surge". */
const NOT_SURGE = String.raw`(?!\s+surge\b)`;
/** The phrases that suggest each type. "Using your action" counts as "use your action". */
const TYPES: [SuggestedType, string][] = [
  ["action", String.raw`\b(?:as\s+an\s+action|(?:use|using)\s+(?:your|an)\s+action)\b${NOT_SURGE}`],
  ["b-action", String.raw`\b(?:as\s+a\s+bonus\s+action|(?:use|using)\s+(?:your|a)\s+bonus\s+action)\b${NOT_SURGE}`],
  ["reaction", String.raw`\b(?:(?:use|using)\s+your\s+reaction|as\s+a\s+reaction)\b${NOT_SURGE}`],
];
/**
 * The words that name a type with no phrase around them: "or a bonus
 * action", "its reaction". They do not suggest a type, but they count as a
 * second type in a sentence that has a type phrase. A bare "action" does not
 * count, because "bonus action" and "the Dash action" hold it.
 */
const NAMED_TYPES: [SuggestedType, string][] = [
  ["b-action", String.raw`\bbonus\s+actions?\b${NOT_SURGE}`],
  ["reaction", String.raw`\breactions?\b`],
];

/** The type that the text gives, or null when it names no type or two types. */
function readType({ text, lower, sentenceSpans }: ReadText): TypeSuggestion | null {
  const found = TYPES.flatMap(([type, pattern]) => each(lower, pattern).map(({ span }) => ({ type, span }))).sort((a, b) => a.span.start - b.span.start);
  const typed = new Set(found.map((f) => sentenceAt(sentenceSpans, f.span.start)));
  const named = NAMED_TYPES.filter(([, pattern]) => each(lower, pattern).some(({ span }) => typed.has(sentenceAt(sentenceSpans, span.start)))).map(
    ([type]) => type,
  );
  if (found.length === 0 || new Set([...found.map((f) => f.type), ...named]).size !== 1) return null;
  return { type: found[0].type, match: matchOf(text, sentenceSpans, found[0].span) };
}

/**
 * What the text of a feature gives: suggested uses or a hint, and a
 * suggested type. Null when it gives none of them. In a class or subclass
 * (context.resources), a text that reads as a pool gives a resource
 * (suggested-resources.ts): an inner "can't … again" sentence then gives no
 * plain use, and the feature gets no type. Other items cannot store a
 * resource, so their pool text keeps its plain use and type.
 */
export function readFeatureText(text: string, context: FeatureContext = {}): TextReading | null {
  const t = readText(text);
  if (t.sentenceSpans.length === 0 || (context.resources === true && readPool(t) !== null)) return null;
  const uses = readUses(t, context);
  const type = readType(t);
  return uses === null && type === null ? null : { uses, type };
}

/** Whether a stored type is Other: no type, "" (the monster's Other) or :other. */
const isOtherType = (type: unknown) => untag(type) === "" || untag(type) === "other";

/**
 * The option of a type select that a suggested type fills: only when the
 * stored type is Other and the select's options have the type. The form
 * shows its type line for it, and the Review uses page its Type select.
 * Undefined otherwise.
 */
export function suggestedTypeOption<T extends readonly [unknown, string]>(type: TypeSuggestion | null, stored: unknown, options: readonly T[]): T | undefined {
  if (type === null || !isOtherType(stored)) return undefined;
  return options.find(([value]) => typeof value === "string" && untag(value) === type.type);
}
