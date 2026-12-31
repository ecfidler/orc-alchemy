// The rules that read the highest challenge rating of Wild Shape from the text of a circle feature
// (docs/design/homebrew-forms.md, "Rules for the Wild Shape limits"; ORC-658). suggested-wild-shape.ts uses them, with the
// rule for the other forms. A limit is one or more steps: a rating from a druid level, or a share of the druid level.
import { isLevel, type LevelStep, MAX_LEVEL } from "../../resources/amount.ts";
import { each, LEVEL, matchOf, numberOf, type ReadText, SEVERAL, type Span, type TextMatch } from "./suggestion-text.ts";

/** A sentence of a feature in lower case. The part after "rather than" or "instead of" is blank: it says what does not happen. */
export interface Sentence {
  span: Span;
  lower: string;
}

/** The clause after "rather than" or "instead of", up to the comma that starts the next clause. */
const NOT_THIS =
  /\b(?:rather than|instead of)\b(?!\s+one(?:\s+use)?\s+to\b)(?:(?!,\s*(?:you|your|it|its|the|this|that|each|to|transform|turn|change|assume|take|become|expend|spend)\b)[^.])*/g;

/**
 * The sentences of the text. A sentence that ends inside a bracket, as at "(you ignore the Max. CR column)", goes on to
 * the sentence that closes it.
 */
export function wholeSentences(t: ReadText): ReadText {
  const spans: Span[] = [];
  let depth = 0;
  for (const span of t.sentenceSpans) {
    const last = spans.at(-1);
    if (depth > 0 && last) last.end = span.end;
    else spans.push({ ...span });
    const text = t.lower.slice(span.start, span.end);
    // A line break ends a bracket that the text does not close.
    depth = t.lower[span.end] === "\n" ? 0 : Math.max(0, depth + text.split("(").length - text.split(")").length);
  }
  return { ...t, sentenceSpans: spans };
}

export const sentencesOf = (t: ReadText): Sentence[] =>
  t.sentenceSpans.map((span) => ({ span, lower: t.lower.slice(span.start, span.end).replace(NOT_THIS, (part) => " ".repeat(part.length)) }));

/** A druid level: "6th level" or "level 6". The level of a spell slot is not one, nor is the level where an effect ends. */
export const AT_LEVEL = String.raw`(?<!\b(?:until|before)\s(?:you\sreach\s)?)(?:${LEVEL}|\blevel\s+(\d+)\b)(?![\s-]+(?:spell|slot))`;

/** Each druid level that a text names, with its place. */
export const levelsIn = (lower: string): { level: number; span: Span }[] =>
  each(lower, AT_LEVEL)
    .map(({ m, span }) => ({ level: Number(m[1] ?? m[2]), span }))
    .filter(({ level }) => isLevel(level));

/** Not the druid, or a form that nobody takes: "the target becomes", "can't transform into". */
const NOT_BEFORE = String.raw`(?<!\b(?:can't|cannot|can\s+not|never|without|creature|target|ally|allies|others?|them)\s+(?:(?:to|can|may)\s+)?)`;
/** "transform into", "turning yourself into". */
const TURN_INTO = String.raw`(?:transform|turn|chang|shift|shapeshift|morph|polymorph)(?:e|ing|ed)?(?:\s+(?:yourself|your\s+body))?\s+into`;
/** "assume the shape of", "take on the form of". */
const TAKE_FORM = String.raw`(?:assum|tak|adopt)(?:e|ing)?(?:\s+on)?\s+(?:the\s+|a\s+|an\s+)?(?:forms?|shapes?)\s+of`;
/** "become a", "becoming one of". */
const BECOME = String.raw`becom(?:e|ing)(?=\s+(?:a|an|the|one\s+of|any|either|your\s+choice)\b)`;
/** The words of a druid who takes a form, before the name of the form. */
export const TRANSFORM = String.raw`${NOT_BEFORE}\b(?:${TURN_INTO}|${TAKE_FORM}|${BECOME}|wild\s+shape\s+into)\b`;

const CR = String.raw`(?:challenge\s+ratings?|cr)`;
const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "⅛": 0.125, half: 0.5, third: 1 / 3, quarter: 0.25, fourth: 0.25, eighth: 0.125 };
const SHARE = "half|third|quarter|fourth|eighth";
const DRUID_LEVEL = String.raw`your\s+(?:druid\s+level|level\s+in\s+this\s+class)`;
const ROUNDED = String.raw`(?:,?\s*\(?\s*round(?:ed|ing)?\s+(?:up|down)\b\)?)?`;
/** A rating: "1/4", "2", "one", or a share of the druid level, such as "your druid level divided by 3, rounded down" or "one-third of your druid level". */
const SHARES = [
  String.raw`${DRUID_LEVEL}(?:\s+divided\s+by\s+|\s*/\s*)(?:${SEVERAL})\b${ROUNDED}`,
  String.raw`(?:(?:one|a)[\s-]+)?(?:${SHARE})\s+(?:of\s+)?${DRUID_LEVEL}\b${ROUNDED}`,
  String.raw`${DRUID_LEVEL}\b(?!\s+(?:minus|plus|times|multiplied)\b|\s*[-+×*])`,
];
const NUMBERS = [
  "[½¼⅛]",
  String.raw`1\s*/\s*[248]\b`,
  String.raw`one[\s-]+(?:half|quarter|fourth|eighth)\b`,
  String.raw`(?:${SEVERAL}|one)\b(?!\s*/|\.\d|\s+(?:half|third|quarter|fourth|eighth)s?\b)`,
];
const rating = `(?<rating>${[...SHARES, ...NUMBERS].join("|")})`;

/** The phrases that give a limit in full. */
const LIMITS = [
  // "a challenge rating as high as 1", "a CR of at most 1"
  String.raw`\b${CR}\s+(?:of\s+|is\s+|can\s+be\s+|that\s+is\s+)?(?:as\s+high\s+as|(?:of\s+)?up\s+to|of\s+at\s+most|at\s+most|no\s+(?:higher|greater|more)\s+than|(?:that\s+)?(?:doesn't|does\s+not|not)\s+exceed(?:ing)?|(?:less|lower)\s+than\s+or\s+equal\s+to|equal\s+to\s+or\s+(?:less|lower)\s+than)\s+${rating}`,
  // "CR 1 or lower", "a challenge rating of 1 or less"
  String.raw`\b${CR}\s+(?:of\s+|is\s+)?(?:equal\s+to\s+)?${rating},?\s+or\s+(?:lower|less|below|under)\b`,
  // "up to CR 1", "as high as a challenge rating of 1"
  String.raw`\b(?:up\s+to|as\s+high\s+as|no\s+higher\s+than)\s+(?:a\s+)?${CR}\s+(?:of\s+)?${rating}`,
  // "the maximum challenge rating of the beast is 1", "your max CR increases to 2"
  String.raw`\b(?:max(?:imum)?\.?|highest)\s+(?:(?:wild|beast)\s+shape\s+)?${CR}\b[^.;]{0,80}?\b(?:is|are|becomes?|of|equals?|equal\s+to|(?:increases?|rises?|changes?)\s+to)\s+(?:now\s+|instead\s+)?(?:equal\s+to\s+)?${rating}`,
  // "the challenge rating of your Wild Shape is 1", "the CR limit for Wild Shape becomes 2"
  String.raw`\b${CR}(?:\s+(?:limit|maximum))?\s+(?:for|of)\s+(?:your\s+|the\s+)?(?:wild|beast)\s+shapes?\b[^.;]{0,60}?\b(?:is|becomes?|equals?|(?:increases?|rises?|changes?)\s+to)\s+(?:now\s+)?(?:equal\s+to\s+)?${rating}`,
  // "CR 1 at 2nd level", "a challenge rating of 2 starting at 6th level"
  String.raw`\b${CR}\s+(?:of\s+)?${rating}(?=,?\s+(?:(?:starting|beginning)\s+)?(?:at|from)\s+(?:${LEVEL}|level\s+\d))`,
];

/** After a share of the druid level: "(minimum of 1)", "minimum CR of 1". */
const MINIMUM = new RegExp(String.raw`^[\s,(]*(?:(?:with|to|and)\s+)?(?:a\s+)?minimum\s+(?:${CR}\s+)?(?:of\s+)?(${NUMBERS.join("|")})`);

const IS = String.raw`(?:'s|\s+(?:(?:then|now|also|instead)\s+)?(?:is|becomes?|equals?|(?:increases?|rises?|improves?|changes?|goes\s+up)\s+to))\s+(?:(?:now|instead)\s+)?(?:equal\s+to\s+)?(?:a\s+)?(?:${CR}\s+(?:of\s+)?)?`;
/** After the rating of a sentence that goes on: no noun, so that "this increases to 2 uses" is not a limit. */
const NO_NOUN = String.raw`(?=\s*(?:[.,;:()!?]|$|(?:at|when|from|and|or|starting|beginning|once|if|as|in|for|while|with|instead|upon)\b))`;
/** A sentence that goes on with the limit right before it: "it is …", "this increases to …". A third of the druid level or less can have a sentence between. */
const GOES_ON = String.raw`\b(?:it|this|that|(?:the|your|this|that)\s+(?:(?:maximum|highest)\s+)?(?:limit|maximum|number|value))${IS}${rating}${NO_NOUN}`;
/** The same with the name of the rating, which can have a sentence between: "the rating becomes 2". */
const NAMED_GOES_ON = String.raw`\b(?:the|your|this|that)\s+(?:(?:maximum|highest)\s+)?(?:${CR}|rating)(?:\s+limit)?${IS}${rating}${NO_NOUN}`;
/** One more rating in the same sentence: ", and 3 at 9th level". */
const ONE_MORE = String.raw`(?:[,;]|\b(?:and|or|then))\s+(?:(?:and|or|then|to|${CR}|of)\s+)*${rating}(?=,?\s+(?:at|from|when|once|starting|beginning)\b)`;

/** The words that say what the druid does: "you can charm", "to calm". A word that says nothing of it, such as "can" or "magically", is left out. */
const DOES = String.raw`(?<!\b(?:that|which|whom)\s+)\b(?:you|to)\s+(?:(?:can|may|could|might|must|also|now|instead|still|only|always|then|[a-z]+ly)\s+)*([a-z]+)`;
const TAKES_FORM = /^(?:transform|chang|assum|tak|adopt|becom|shapeshift|morph|polymorph|choos|pick|select|wild)(?:e|es|ing|ed)?$/;
const SAYS_NOTHING =
  /^(?:a|an|the|your|its|this|that|any|each|it|beasts?|creatures?|forms?|have|has|see|saw|seen|know|are|gain|and|or|one|use|expend|spend|cr|challenge)$/;
/** What a feature does to a beast that is not the druid. */
const TO_OTHERS =
  /\b(?:foe|enem|ally|allies|charm|summon|calm|conjur|befriend|tame|taming|command|banish|frighten|compel|soothe|companion|(?:other|nearby|hostile|friendly)\s+(?:beast|creature))|,\s*(?:beasts|creatures|all|a\s+beast|a\s+creature)\b/g;
const HIGHEST = /as\s+high\s+as|max|highest/;
const CHOOSE = /\b(?:choose|pick|select)\b/;
/** The rating of Wild Shape itself: "the maximum challenge rating of your Wild Shape is". What the sentence says before it does not matter. */
const OF_WILD_SHAPE =
  /\b(?:ratings?|cr)(?:\s+(?:limit|maximum))?\s+(?:for|of)\s+(?:your\s+|the\s+)?(?:wild|beast)\s+shapes?(?:\s+(?:forms?|now|instead|is|becomes?|equals?|equal|increases?|rises?|changes?|to))*\s*$/;
/** The form directly before the rating: "Wild Shape forms can have a challenge rating of", with no other thing between that can have the rating. */
const SHAPE =
  /\b(?:wild\s+shape|beast\s+shape|forms?|shapes?)(?:\s+(?:can|may|must|now|also|options?|includes?|has|have|with|is|are|be|of|a|an|the|to|into|beasts?|challenge|ratings?|cr))*\s*$/;

/** A sentence about the thing of the sentence before it: "It has a challenge rating as high as 1". */
const IT = /^\W*(?:it|its|they|their)\b/;

/** True when the last words of the text that say what happens are of a druid who takes a form, false when they are of another thing, and undefined with no such words. */
function doesTo(before: string): boolean | undefined {
  // The words of a transformation are last here, so they win over the verb at the same place.
  const words = [
    ...[...before.matchAll(TO_OTHERS)].map((m) => ({ at: m.index, ok: false })),
    ...each(before, DOES).flatMap(({ m, span }) => (SAYS_NOTHING.test(m[1]) ? [] : [{ at: span.end - m[1].length, ok: TAKES_FORM.test(m[1]) }])),
    ...each(before, TRANSFORM).map(({ span }) => ({ at: span.start, ok: true })),
  ];
  return words.sort((a, b) => a.at - b.at).at(-1)?.ok;
}

/**
 * True when the challenge rating at the place `at` of the sentence is that of a form of the druid. The last words before
 * it that say what happens decide: "you can transform into a beast of", and not "you can calm a beast of". With no such
 * words, the sentence before it decides for "it", or else the sentence names the highest rating, or the form.
 */
function isOfForm(lower: string, at: number, previous: string): boolean {
  const before = lower.slice(0, at);
  if (OF_WILD_SHAPE.test(before)) return true;
  const last = doesTo(before) ?? (IT.test(before) ? doesTo(previous) : undefined);
  return last ?? (HIGHEST.test(before) || CHOOSE.test(before) || SHAPE.test(before));
}

/** The rating at each druid level: a number, or a share of the level. */
type RatingAt = (level: number) => number;

/** The number that the words divide the druid level by, 1 for the level itself. */
function divisorOf(words: string): number {
  const by = new RegExp(String.raw`(?:divided\s+by|/)\s*(${SEVERAL})`).exec(words);
  const share = new RegExp(String.raw`\b(${SHARE})\b`).exec(words);
  return by ? numberOf(by[1]) : share ? Math.round(1 / FRACTIONS[share[1]]) : 1;
}

/** The rating of the words. `after` is the text after them, which can have the lowest rating of a share. */
function ratingOf(words: string, after = ""): RatingAt {
  if (!/\blevel\b/.test(words)) {
    const slash = /^1\s*\/\s*([248])$/.exec(words);
    const share = /^one[\s-]+(\w+)$/.exec(words);
    const n = slash ? 1 / Number(slash[1]) : (FRACTIONS[words] ?? (share ? FRACTIONS[share[1]] : numberOf(words)));
    return () => n;
  }
  const divisor = divisorOf(words);
  const round = /\bup\b/.test(words) ? Math.ceil : Math.floor;
  const minimum = MINIMUM.exec(after);
  const lowest = minimum ? ratingOf(minimum[1])(1) : 0;
  return divisor > 0 ? (level) => Math.max(lowest, round(level / divisor)) : () => 0;
}

/** A rating of the text with its place in the sentence. */
interface Hit {
  span: Span;
  /** The place of the rating itself. */
  at: number;
  /** True for a third of the druid level or less, which is a rating and hardly another amount. */
  share: boolean;
  rating: RatingAt;
}

const hits = (lower: string, pattern: string): Hit[] =>
  each(lower, pattern).map(({ m, span }) => {
    const words = m.groups?.rating ?? "";
    return {
      span,
      at: span.start + m[0].lastIndexOf(words),
      share: /\blevel\b/.test(words) && divisorOf(words) >= 3,
      rating: ratingOf(words, lower.slice(span.end)),
    };
  });

/** Where the last limit before a sentence is: right before it, further away, or further away with another amount between, which "it" can then be. */
type Before = "none" | "near" | "far" | "other";
/** An amount that is not a challenge rating. */
const OTHER_AMOUNT = /\b(?:hit\s+points?|damage|bonus(?!\s+action)|ac|armor\s+class|speed|feet|\d*d\d+)\b/;

function beforeOf(sentences: readonly Sentence[], last: number, n: number): Before {
  if (last === -1) return "none";
  if (last === n - 1) return "near";
  return sentences.slice(last + 1, n + 1).some(({ lower }) => OTHER_AMOUNT.test(lower)) ? "other" : "far";
}

/** The ratings of a sentence, in their order. `before` says how a limit before the sentence can go on in it. */
function hitsOf({ lower }: Sentence, about: boolean, before: Before, previous: string): Hit[] {
  const first = about ? LIMITS.flatMap((pattern) => hits(lower, pattern)).filter(({ at }) => isOfForm(lower, at, previous)) : [];
  const start = Math.min(...first.map(({ span }) => span.end));
  const goesOn = [
    ...hits(lower, NAMED_GOES_ON).filter(({ span }) => before !== "none" || span.start >= start),
    ...hits(lower, GOES_ON).filter(({ span, share }) => before === "near" || (before === "far" && share) || span.start >= start),
  ];
  const from = Math.min(start, ...goesOn.map(({ span }) => span.end));
  const all = [...first, ...goesOn, ...hits(lower, ONE_MORE).filter(({ span }) => span.start >= from)];
  // Two patterns can read one rating: the first one that starts wins.
  const kept: Hit[] = [];
  for (const hit of all.sort((a, b) => a.span.start - b.span.start || b.span.end - a.span.end))
    if (hit.span.start >= (kept.at(-1)?.span.end ?? 0)) kept.push(hit);
  return kept;
}

const AFTER = new RegExp(
  String.raw`^\)?,?\s*(?:(?:starting|beginning)\s+)?(?:at|from|when\s+you\s+(?:reach|are)|once\s+you\s+(?:reach|are)|as\s+of|upon\s+reaching)\s+(?:the\s+|druid\s+)?${AT_LEVEL}`,
);

/**
 * The level of each rating of a sentence: the level right after it ("2 at 6th level"), else the last one before it ("At
 * 6th level, it is 2"). Undefined for a rating with no level.
 */
function levelsOfHits(lower: string, found: readonly Hit[]): (number | undefined)[] {
  let start = 0;
  return found.map(({ span }, i) => {
    const next = lower.slice(span.end, found[i + 1]?.span.start);
    const after = AFTER.exec(next);
    const level = after ? Number(after[1] ?? after[2]) : levelsIn(lower.slice(start, span.start)).at(-1)?.level;
    start = span.end + (after?.[0].length ?? 0);
    return level ?? (i === 0 ? levelsIn(next)[0]?.level : undefined);
  });
}

/** The steps of the ratings from their levels: one step for each level where the rating changes. A share below 1 gives none. */
function stepsOf(found: readonly { from: number; rating: RatingAt }[], isRating: (value: number) => boolean): LevelStep<number>[] {
  const ordered = [...found].sort((a, b) => a.from - b.from);
  const steps: LevelStep<number>[] = [];
  for (let level = 1; level <= MAX_LEVEL; level++) {
    const value = ordered
      .filter(({ from }) => from <= level)
      .at(-1)
      ?.rating(level);
    if (value !== undefined && isRating(value) && value > 0 && value !== steps.at(-1)?.value) steps.push({ from: level, value });
  }
  return steps;
}

/**
 * The limit that the text of a feature gives, with the phrase in each of its sentences, or no steps. `about` says for a
 * sentence whether it can be about Wild Shape. A rating with no druid level has the level of the feature, only when it is
 * the first one of its sentence and gives the limit in full.
 */
export function readLimit(
  t: ReadText,
  sentences: readonly Sentence[],
  about: (sentence: Sentence) => boolean,
  featureLevel: number,
  isRating: (value: number) => boolean,
): { steps: LevelStep<number>[]; matches: TextMatch[] } {
  const found: { from: number; rating: RatingAt }[] = [];
  const matches: TextMatch[] = [];
  let last = -1;
  sentences.forEach((sentence, n) => {
    const hitsHere = hitsOf(sentence, about(sentence), beforeOf(sentences, last, n), sentences[n - 1]?.lower ?? "");
    const levels = levelsOfHits(sentence.lower, hitsHere);
    const goesOn = last !== -1;
    const used = hitsHere.flatMap(({ span, rating }, i) => {
      const from = levels[i] ?? (i === 0 && !goesOn ? featureLevel : undefined);
      return from === undefined ? [] : [{ from, rating, span }];
    });
    if (used.length === 0) return;
    last = n;
    found.push(...used);
    const { start } = sentence.span;
    matches.push(matchOf(t.text, t.sentenceSpans, { start: start + used[0].span.start, end: start + used[used.length - 1].span.end }));
  });
  const steps = stepsOf(found, isRating);
  return { steps, matches: steps.length > 0 ? matches : [] };
}
