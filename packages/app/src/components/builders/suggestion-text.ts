// The text helpers of the suggestion rules (ORC-206, ORC-479; docs/design/homebrew-forms.md, "Suggested uses"):
// the sentences of a text, the match of a phrase, counts, rests and levels. The plain-use rules (suggested-uses.ts),
// the pool rule (suggested-pool.ts) and the option rules (suggested-resources.ts) use them.
import type { Ability } from "../../engine/sheet.ts";

/** A part of the text: from start up to, but not including, end. */
export interface Span {
  start: number;
  end: number;
}

/** Where the text says it: the sentence (one or two sentences), its text, and the phrase to mark in it. Both spans count from the start of the whole text. */
export interface TextMatch {
  sentence: Span;
  /** The text of the sentence, as the user wrote it. */
  quote: string;
  /** From the first word of the phrase to its last word. A phrase in two sentences covers the end of the first and the start of the second. */
  phrase: Span;
}

/** The unit of suggested uses, by its name: a rest or a day. "Short or long rest" is a short rest. */
export type SuggestedUnit = "short-rest" | "long-rest" | "day";

/**
 * The text in lower case, with ’ as '. Each character stays one character,
 * so a place in it is the same place in the text.
 */
export const lowerSameLength = (text: string) => text.replace(/[A-Z]/g, (c) => c.toLowerCase()).replace(/[‘’]/g, "'");

/**
 * The sentences of the text: each ends at ".", "!", "?" or a line break. A line break before a word in lower case
 * does not end a sentence: the reader joins the lines. Space around a sentence is not a part of it.
 */
export function sentences(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(/(?:[^.!?\n]|\n(?=[ \t]*[a-z]))+[.!?]*/g)) {
    const lead = m[0].length - m[0].trimStart().length;
    const start = m.index + lead;
    const end = m.index + m[0].trimEnd().length;
    if (end > start) spans.push({ start, end });
  }
  return spans;
}

/** The index of the sentence that has the place. */
export const sentenceAt = (sentenceSpans: Span[], at: number) => {
  const i = sentenceSpans.findIndex((s) => at < s.end);
  return i === -1 ? sentenceSpans.length - 1 : i;
};

/** The match of the phrase in its sentence, or in the two sentences from first to last. */
export function matchOf(text: string, sentenceSpans: Span[], phrase: Span): TextMatch {
  const first = sentenceSpans[sentenceAt(sentenceSpans, phrase.start)];
  const last = sentenceSpans[sentenceAt(sentenceSpans, Math.max(phrase.start, phrase.end - 1))];
  const sentence = { start: first.start, end: last.end };
  return { sentence, quote: text.slice(sentence.start, sentence.end), phrase };
}

/** The phrase from the first span to the last. */
export const join = (a: Span, b: Span): Span => ({ start: Math.min(a.start, b.start), end: Math.max(a.end, b.end) });

/** Each match of a global regex, with its span. */
export const each = (lower: string, pattern: string) =>
  [...lower.matchAll(new RegExp(pattern, "g"))].map((m) => ({ m, span: { start: m.index, end: m.index + m[0].length } }));

/** A text with its lower-case copy and its sentences, as each rule reads it. */
export interface ReadText {
  text: string;
  lower: string;
  sentenceSpans: Span[];
}

export const readText = (text: string): ReadText => ({ text, lower: lowerSameLength(text), sentenceSpans: sentences(text) });

/** The text of the sentence that has the place, in lower case. */
export const sentenceText = (t: ReadText, at: number) => {
  const s = t.sentenceSpans[sentenceAt(t.sentenceSpans, at)];
  return { span: s, lower: t.lower.slice(s.start, s.end) };
};

const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
/** The number words from `min` up to ten, as alternatives of a regular expression. */
const wordsFrom = (min: number) =>
  Object.entries(NUMBER_WORDS)
    .filter(([, n]) => n >= min)
    .map(([word]) => word)
    .join("|");
/** A number as digits or as a word up to ten. "a" and "an" are 1. */
export const NUMBER = String.raw`(?:\d+|${wordsFrom(1)})`;
/** A number of more than one: digits, or a word from two to ten. */
export const SEVERAL = String.raw`(?:\d+|${wordsFrom(2)})`;
export const numberOf = (word: string) => NUMBER_WORDS[word] ?? Number(word);

/** The ability of each ability name. */
export const ABILITY_WORDS: Record<string, Ability> = {
  strength: "str",
  dexterity: "dex",
  constitution: "con",
  intelligence: "int",
  wisdom: "wis",
  charisma: "cha",
};

const COUNT_WORDS: Record<string, number> = { once: 1, twice: 2, thrice: 3 };
/** A count: once, twice, thrice, or "n times" with n as a word or a number. */
export const COUNT = String.raw`(once|twice|thrice|${SEVERAL}\s+times)`;
export const countOf = (count: string) => {
  const first = count.split(/\s+/)[0];
  return COUNT_WORDS[first] ?? numberOf(first);
};

/** A rest that a rule reads: "short or long rest" (in either order), "short rest" or "long rest". A number before it ("1d4 long rests") is not a rest of a use. */
export const REST = String.raw`(?<!\d\s+)\b(short\s+or\s+long|long\s+or\s+short|short|long)\s+rests?\b`;
/** A rest with no "short" or "long" ("a rest", "between rests"). It is a short rest. "The rest of" is not a rest. */
const BARE_REST = String.raw`\b(?:a|an|each|per|every|between|your)\s+rests?\b(?!\s+of\b)`;
/** A rest of either kind, for a rule that names the rest after a fixed phrase ("finish a rest"). */
export const ANY_REST = String.raw`(?:(short\s+or\s+long|long\s+or\s+short|short|long)\s+)?rests?\b(?!\s+of\b)`;
export const restUnit = (kind: string | undefined): SuggestedUnit => (kind?.startsWith("long") && !kind.includes("short") ? "long-rest" : "short-rest");

/**
 * The rest after a phrase: the first rest in the sentence of the place, else in the next sentence. A named rest wins
 * over a bare one. The rest can come before the place in its sentence ("When you finish a long rest, you can use it
 * twice"). `skip` leaves out a sentence, such as an inner "again" sentence.
 */
export function restNear(t: ReadText, at: number, skip: (sentence: string) => boolean = () => false): { unit: SuggestedUnit; span: Span } | undefined {
  const i = sentenceAt(t.sentenceSpans, at);
  const near = [t.sentenceSpans[i], t.sentenceSpans[i + 1]].filter((s) => s !== undefined && !skip(t.lower.slice(s.start, s.end)));
  for (const pattern of [REST, BARE_REST])
    for (const s of near) {
      const m = new RegExp(pattern).exec(t.lower.slice(s.start, s.end));
      if (m) return { unit: restUnit(m[1]), span: { start: s.start + m.index, end: s.start + m.index + m[0].length } };
    }
  return undefined;
}

/** A level phrase: "10th level", "at 3rd level". */
export const LEVEL = String.raw`\b(\d+)(?:st|nd|rd|th)[\s-]+level\b`;

/** The level that the sentence of the place names, or undefined. */
export function levelIn(t: ReadText, at: number): number | undefined {
  const m = new RegExp(LEVEL).exec(sentenceText(t, at).lower);
  return m ? Number(m[1]) : undefined;
}

/** The text in a regular expression, with each special character escaped and each run of space as \s+. */
export const literal = (text: string) =>
  lowerSameLength(text.trim())
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, String.raw`\s+`);
