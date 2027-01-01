// The suggested Wild Shape limits of a druid circle (ORC-658; docs/design/homebrew-forms.md, "Rules for the Wild Shape
// limits"). Each feature of the subclass item is read by itself: the highest challenge rating (wild-shape-limit-text.ts)
// and the other forms, which are names of creatures of the content after "transform into". The same rules find
// the features that give the limit and each other form, and withFormSources writes their names in the item at the save. The
// subclass form, the Review interactivity page and the import log show and write the suggestions (wild-shape-form.ts).
import { tag, untag } from "@orc-alchemy/engine/2014/stored";
import { srdCatalogs } from "../../engine/catalogs.ts";
import { maps, plainText, trimmedString } from "../../engine/content.ts";
import type { StoredMap } from "../../engine/engine-2014.ts";
import type { CreatureName } from "../../engine/monsters.ts";
import { type CircleForm, DRUID, readCircleLimits, withCircleLimits } from "../../forms/circle-limits.ts";
import { isLevel, type LevelStep } from "../../resources/amount.ts";
import { WILD_SHAPE_KEY } from "../../resources/pack-keys.ts";
import { each, lowerSameLength, matchOf, NUMBER, numberOf, type ReadText, readText, SEVERAL, type TextMatch } from "./suggestion-text.ts";
import { levelsIn, readLimit, type Sentence, sentencesOf, TRANSFORM, wholeSentences } from "./wild-shape-limit-text.ts";

/** The level of the druid that gives the subclass. */
export const CIRCLE_LEVEL = 2;

/** A feature whose text gives a limit or other forms. */
export interface WildShapeSuggestion {
  /** The index of the feature in :traits. */
  feature: number;
  name: string;
  /** Each sentence that gives a part of it, in the order of the text, with its phrase. */
  matches: TextMatch[];
  limits: LevelStep<number>[];
  otherForms: CircleForm[];
}

/** The text of a feature as the rules read it. */
interface FeatureText {
  name: string;
  level: number;
  read: ReadText;
  sentences: Sentence[];
  /** True for a sentence that can be about Wild Shape. */
  about: (sentence: Sentence) => boolean;
}

const WILD_SHAPE = /\bwild[\s-]+shap(?:e|es|ed|ing)\b|\bbeast\s+shapes?\b/;

function textOfFeature(trait: StoredMap): FeatureText {
  const read = wholeSentences(readText(plainText(trait[tag("description")]) ?? ""));
  const name = plainText(trait[tag("name")]) ?? "";
  const level = trait[tag("level")];
  const isWildShape = WILD_SHAPE.test(read.lower) || WILD_SHAPE.test(lowerSameLength(name));
  return {
    name,
    level: isLevel(level) ? level : CIRCLE_LEVEL,
    read,
    sentences: sentencesOf(read),
    // With no Wild Shape in the feature, only a transformation into a beast is about it.
    about: ({ lower }) => isWildShape || (/\bbeasts?\b/.test(lower) && each(lower, TRANSFORM).length > 0),
  };
}

const isRating = (value: number) => srdCatalogs().challengeRatings.some((r) => r.value === value);
const limitOf = ({ read, sentences, about, level }: FeatureText) => readLimit(read, sentences, about, level, isRating);

/** A part of a sentence after the words of a transformation, where the names of the forms are. */
interface FormPart {
  sentence: Sentence;
  /** The place of the words of the transformation, and the text after them, in the sentence. */
  at: number;
  from: number;
  text: string;
}

/** Where the names of the forms end: the words of what the druid then does or gets, and of examples. */
const NAMES_END = /\b(?:such\s+as|for\s+example|including|you|your(?!\s+choice)|gain(?:ing|s)?|like|as\s+if|against|while|until|whose|with)\b/;

/** The words right before a transformation that give it to the druid: "you can", "expend two uses to". */
const GRANT = /\b(?:you|to|and|or|your\s+(?:wild|beast)\s+shape)\s+(?:(?:can|may|could|also|now|instead|either|then|[a-z]+ly)\s+)*$/;
/** The same with an aside between commas: "you can, as an action,", "you can expend two uses of Wild Shape," before "transforming into". */
const GRANT_ASIDE = /^(.*\byou\s+(?:can|may)\b)(.*),\s*$/s;
/** The start of a condition ("when", "while") or of what somebody else does, up to the end of the text. */
const NOT_THE_DRUID =
  /^.*\b(?:when|whenever|while(?=\s+(?:you|your|it|the|an?)\b)|if|once(?!\s+(?:per|each|every|on|during|a\s+(?:day|turn|round|rest))\b)|after|before|until|unless|creatures?|targets?|ally|allies|foes?|others?|another(?!\s+use))\b(.*)$/s;

/** True when a transformation after this text is one that the druid gets, and not a condition or a transformation of somebody else. */
function isGranted(before: string): boolean {
  // Without the comma at the end, the pattern would try each "you can" of a long text.
  const aside = /,\s*$/.test(before) ? GRANT_ASIDE.exec(before) : null;
  if (aside) return isGranted(`${aside[1]} `) && !NOT_THE_DRUID.test(aside[2]);
  if (!GRANT.test(before)) return false;
  const clause = before.slice(Math.max(...[",", ";", ":"].map((mark) => before.lastIndexOf(mark))) + 1);
  const rest = NOT_THE_DRUID.exec(clause)?.[1];
  // "When you use Wild Shape you can" ends the condition; "when you can" does not.
  return rest === undefined || /^\s+\S+\s+\S.*\byou\s+(?:can|may)\b/s.test(rest);
}

const formParts = ({ sentences, about }: FeatureText): FormPart[] =>
  sentences.filter(about).flatMap((sentence) => {
    const phrases = each(sentence.lower, TRANSFORM);
    return phrases.flatMap(({ span }, i) => {
      if (!isGranted(sentence.lower.slice(0, span.start))) return [];
      const text = sentence.lower.slice(span.end, phrases[i + 1]?.span.start);
      const end = NAMES_END.exec(text)?.index;
      return { sentence, at: span.start, from: span.end, text: text.slice(0, end) };
    });
  });

/** The creatures by the words of their names in lower case, and the number of words of the longest name. */
interface NameIndex {
  byWords: Map<string, CreatureName>;
  longest: number;
}

const wordsOf = (lower: string) => [...lower.matchAll(/[\p{L}\p{N}'’]+/gu)].map((m) => ({ word: m[0], start: m.index, end: m.index + m[0].length }));

const indexes = new WeakMap<readonly CreatureName[], NameIndex>();
/** The index of a list of creatures, made one time for each list. The first creature of a name wins. "Beast" alone is a type and not a name. */
function indexOf(creatures: readonly CreatureName[]): NameIndex {
  const known = indexes.get(creatures);
  if (known) return known;
  const index: NameIndex = { byWords: new Map(), longest: 0 };
  for (const creature of creatures) {
    const words = wordsOf(lowerSameLength(creature.name)).map(({ word }) => word);
    const name = words.join(" ");
    if (name === "" || name === "beast" || index.byWords.has(name)) continue;
    index.byWords.set(name, creature);
    index.longest = Math.max(index.longest, words.length);
  }
  indexes.set(creatures, index);
  return index;
}

/** The words that can be before a name in a list of forms: "a Large", "one of the following". With another word, as in "a giant elk", the name is a part of a longer one. */
const BEFORE_NAME =
  /(?:^|[,;:()—–]|\b(?:or|and)\b)\s*(?:(?:an?|the|any|one|two|three|either|both|of|your|choice|following|forms?|shapes?|tiny|small|medium|large|huge|gargantuan)\s+)*$/;
/** What can be after a name: the end, the next name, or how the druid takes the form. "A shadow of the storm" and "an eagle carries" are not forms. */
const AFTER_NAME =
  /^\s*(?:$|[.,;:!?()—–]|(?:of\s+your\s+choice|that|which|even|or|and|at|by|for|from|in|on|using|when|whenever|once|if|as|without|during|instead|twice)\b)/;

/** The creatures that a list of forms names, in its order: whole words, the longest name first, with an "s" at the end or not. */
function namedIn(text: string, { byWords, longest }: NameIndex): { creature: CreatureName; start: number; end: number }[] {
  const words = wordsOf(text);
  const found: { creature: CreatureName; start: number; end: number }[] = [];
  for (let i = 0; i < words.length; i++) {
    // A name does not go on after a comma.
    let n = 1;
    while (n < longest && i + n < words.length && /^[\s()/-]+$/.test(text.slice(words[i + n - 1].end, words[i + n].start))) n++;
    for (; n > 0; n--) {
      const name = words
        .slice(i, i + n)
        .map(({ word }) => word)
        .join(" ");
      const creature = byWords.get(name) ?? (name.endsWith("s") ? byWords.get(name.slice(0, -1)) : undefined);
      if (!creature) continue;
      const end = words[i + n - 1].end;
      if (BEFORE_NAME.test(text.slice(0, words[i].start)) && AFTER_NAME.test(text.slice(end))) found.push({ creature, start: words[i].start, end });
      i += n - 1;
      break;
    }
  }
  return found;
}

const USES = [
  String.raw`\b(?:expend|spend)(?:s|ing)?\s+(${NUMBER}|both)\s+(?:of\s+)?(?:your\s+)?(?:(?:wild|beast)\s+shape\s+)?uses?\b`,
  String.raw`(?<!\bregain(?:s|ing)?\s+)\b(${SEVERAL}|both)\s+uses\s+of\s+(?:your\s+|the\s+|this\s+)?(?:wild\s+shape|beast\s+shape|feature)`,
];
/** The number of uses that a sentence names, or 1. */
function usesIn(lower: string): number {
  for (const pattern of USES) {
    const words = each(lower, pattern)[0]?.m[1] ?? "";
    const uses = words === "both" ? 2 : numberOf(words);
    if (uses >= 1) return uses;
  }
  return 1;
}

/** The other forms that the text of a feature names, one for each creature. */
function readForms(feature: FeatureText, creatures: readonly CreatureName[]): { forms: CircleForm[]; matches: TextMatch[] } {
  const forms = new Map<string, CircleForm>();
  const matches: TextMatch[] = [];
  if (creatures.length === 0) return { forms: [], matches };
  for (const { sentence, at, from, text } of formParts(feature)) {
    const named = namedIn(text, indexOf(creatures)).filter(({ creature }) => !forms.has(creature.key));
    if (named.length === 0) continue;
    const { lower, span } = sentence;
    const level = (levelsIn(lower.slice(0, at)).at(-1) ?? levelsIn(lower.slice(from))[0])?.level ?? feature.level;
    const uses = usesIn(lower);
    for (const { creature } of named) forms.set(creature.key, { ...creature, from: level, uses });
    matches.push(matchOf(feature.read.text, feature.read.sentenceSpans, { start: span.start + at, end: span.start + from + named[named.length - 1].end }));
  }
  return { forms: [...forms.values()], matches };
}

const isDruid = (item: StoredMap) => untag(item[tag("class")]) === DRUID;
const hasPart = (item: StoredMap) => item[WILD_SHAPE_KEY] !== undefined;

/** The suggestions of the features of a subclass item, also with a stored part: the form keeps the lines of its other features after "Use this". */
export function readWildShape(item: StoredMap, creatures: readonly CreatureName[]): WildShapeSuggestion[] {
  return maps(item[tag("traits")]).flatMap((trait, feature) => {
    const text = textOfFeature(trait);
    const limit = limitOf(text);
    const { forms, matches } = readForms(text, creatures);
    if (limit.steps.length === 0 && forms.length === 0) return [];
    const all = [...limit.matches, ...matches].sort((a, b) => a.phrase.start - b.phrase.start);
    return [{ feature, name: trimmedString(text.name), matches: all, limits: limit.steps, otherForms: forms }];
  });
}

/** The suggested Wild Shape limits of a subclass item: none for a class other than the druid, and none with a stored part. */
export const suggestWildShape = (item: StoredMap, creatures: readonly CreatureName[]): WildShapeSuggestion[] =>
  isDruid(item) && !hasPart(item) ? readWildShape(item, creatures) : [];

/** The words of a transformation that are not the name of a creature: "transform into a beast" names none. */
const NO_NAME = /\b(?:an?|the|any|one|of|or|and|beasts?|creatures?|forms?|shapes?|that|which|kind|type|new|different|another|your|choice)\b/g;

/** True when suggestWildShape can find other forms in the item: the creatures of the content are then necessary. */
export const canNameForms = (item: StoredMap): boolean =>
  isDruid(item) &&
  !hasPart(item) &&
  maps(item[tag("traits")]).some((trait) => formParts(textOfFeature(trait)).some(({ text }) => /\p{L}/u.test(text.replace(NO_NAME, ""))));

/**
 * The item to save, with the names of the features that give its Wild Shape limits (homebrew-forms.md, "Wild Shape
 * limits"): a feature gives the limit when its text gives one and the part has a limit, and it gives a row of Other forms
 * when its text names the creature of the row. An item with no part, and one of another class, stays as it is.
 */
export function withFormSources(item: StoredMap): StoredMap {
  const part = isDruid(item) ? readCircleLimits(item) : undefined;
  if (!part) return item;
  const texts = maps(item[tag("traits")])
    .map(textOfFeature)
    .filter(({ name }) => name.trim() !== "");
  const features = part.limits.length === 0 ? [] : [...new Set(texts.filter((text) => limitOf(text).steps.length > 0).map(({ name }) => name))];
  const names: CreatureName[] = part.otherForms.map(({ key, name }) => ({ key, name }));
  const named = texts.map((text) => ({ name: text.name, keys: readForms(text, names).forms.map(({ key }) => key) }));
  const otherForms = part.otherForms.map(({ feature: _old, ...row }) => {
    const feature = named.find(({ keys }) => keys.includes(row.key))?.name;
    return feature === undefined ? row : { ...row, feature };
  });
  return withCircleLimits(item, { limits: part.limits, otherForms, features });
}
