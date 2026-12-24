// Text-suggestion rules for magic-item uses (ORC-527, ORC-568).
// Inspects an item's SRD or homebrew description and suggests a structured
// ItemUses draft when one of the standard 5e charge or cooldown phrasings matches.
// readItemUses also gives the options with their costs, the places in the text, and
// a hint for a text that names charges or uses with no clear amount.
// The app imports this file by its own subpath, so it has only type imports.

import type { ItemRecharge, ItemRecover } from "../format/srd51-schema.ts";

/** Suggested uses fields extracted from item prose. */
export interface SuggestedItemUses {
  unit: string;
  amount: number;
  recharge: ItemRecharge;
  recover: ItemRecover;
}

/** An option that the text names, with its cost in charges. "chosen" is a cost that the player chooses. */
export interface SuggestedItemOption {
  name: string;
  cost: number | "chosen";
}

/** A part of the original text: from `start` up to, but not including, `end`. */
export interface TextSpan {
  start: number;
  end: number;
}

/**
 * What the text says about the uses: a suggestion, or a hint when the text names charges or uses but gives no clear
 * amount. `spans` are the phrases that say it, in the order of the text.
 */
export type ItemUsesReading =
  | { kind: "suggestion"; uses: SuggestedItemUses & { options?: SuggestedItemOption[] }; spans: TextSpan[] }
  | { kind: "hint"; spans: TextSpan[] };

/** A suggestion with its phrases, which count in the normalized text. Null uses are a hint: the phrases give no clear uses. */
interface Match {
  uses: SuggestedItemUses | null;
  spans: TextSpan[];
}

const NUMBER_WORDS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  fifty: 50,
};

/** The text that the rules read, and where its characters are in the original text. */
interface NormalText {
  normalized: string;
  /** The place in the original text of each character. */
  places: number[];
  /** `normalized` with "•" in place of each space before Markdown emphasis: a name in emphasis starts there, as in a list. */
  listed: string;
}

/**
 * The marks of Markdown emphasis in the text: each whole run of "*" and "_", but not a bullet, the marks in a
 * "snake_case" word, or a run with space on its two sides. The app takes the same marks out of the text that it shows.
 */
export function emphasisMarks(text: string): TextSpan[] {
  const isWord = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}]/u.test(char);
  const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char);
  return [...text.matchAll(/[*_]+/g)].map(spanOf).filter(({ start, end }) => {
    const [before, after] = [text[start - 1], text[end]];
    return !(isWord(before) && isWord(after)) && !(isSpace(before) && isSpace(after));
  });
}

/** The text with straight quotes and hyphens, with single spaces, and without the marks of Markdown emphasis. */
function normalizeText(text: string): NormalText {
  let normalized = "";
  let listed = "";
  const places: number[] = [];
  const marks = new Map(emphasisMarks(text).map(({ start, end }) => [start, end]));
  for (let i = 0; i < text.length; i++) {
    const end = marks.get(i);
    if (end !== undefined) {
      listed = listed.replace(/ $/, "•");
      i = end - 1;
      continue;
    }
    const space = /\s/.test(text[i]);
    // One space for a run of space, and none at the start.
    if (space && (normalized === "" || normalized.endsWith(" "))) continue;
    const char = space ? " " : text[i].replace(/[\u2018\u2019\u02bc]/, "'").replace(/[\u2013\u2014\u2212]/, "-");
    normalized += char;
    listed += char;
    places.push(i);
  }
  return { normalized: normalized.trimEnd(), places, listed };
}

const spanOf = (match: RegExpExecArray): TextSpan => ({ start: match.index, end: match.index + match[0].length });

/** Parse a number word, integer, or dice roll (`1d8 + 1`, `1d4 - 1`), taking the max roll result. */
function parseAmount(token: string): number | null {
  const cleaned = token.trim().toLowerCase();
  const diceMatch = /^(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?$/.exec(cleaned);
  if (diceMatch) {
    const count = Number(diceMatch[1]);
    const sides = Number(diceMatch[2]);
    const sign = diceMatch[3];
    const mod = diceMatch[4] ? Number(diceMatch[4]) : 0;
    const total = count * sides + (sign === "-" ? -mod : mod);
    return total >= 1 ? total : null;
  }
  if (/^\d+$/.test(cleaned)) {
    const n = Number(cleaned);
    return n >= 1 ? n : null;
  }
  return NUMBER_WORDS[cleaned] ?? null;
}

function normalizeRecover(raw: string): ItemRecover {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === "all") return "all";
  if (/^\d+$/.test(cleaned)) return Number(cleaned);
  const word = NUMBER_WORDS[cleaned];
  if (word !== undefined) return word;
  return cleaned.replace(/\s*([+-])\s*/g, " $1 ");
}

const AMOUNT_TOKEN = String.raw`(?:\d+d\d+(?:\s*[+-]\s*\d+)?|\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty)`;

/** An amount of charges. "3 charges left" and "3 charges remaining" are a state of the item, and no amount. */
const CHARGES_RE = new RegExp(String.raw`(?:has|have|starts with|of its)\s+(${AMOUNT_TOKEN})\s+charges\b(?! (?:left|remaining)\b)`, "gi");

/** A rest after "you finish". "a short or long rest" and "a long or short rest" are a short rest (restRecharge). */
const REST = String.raw`a\s+(?<rest>short|long|short\s+or\s+long|long\s+or\s+short)\s+rest`;

/** When the charges come back: at dawn, or at the end of a rest. */
const COMES_BACK = String.raw`(?:(?:daily\s+at|each\s+day\s+at|every\s+day\s+at|at|each|every)\s+dawn|(?:when(?:ever)?|each\s+time)\s+you\s+finish\s+${REST})\b`;

const CHARGES_BACK = String.raw`(?<amount>all|${AMOUNT_TOKEN})\s+(?:of\s+)?(?:(?:its|the)\s+)?(?:expended\s+)?charges?`;

/** The charges that come back: "regains 1d3 charges at dawn", "1d3 charges are regained at dawn", "charges that recharge at dawn" (all). */
const REGAIN_RES = [
  String.raw`\b(?:regain|recover)s?\s+${CHARGES_BACK}\s+${COMES_BACK}`,
  String.raw`\b${CHARGES_BACK}\s+(?:is|are)\s+regained\s+${COMES_BACK}`,
  String.raw`\bcharges\s+that\s+recharge\s+${COMES_BACK}`,
].map((source) => new RegExp(source, "i"));

/**
 * A phrase that says that charges come back, also one that REGAIN_RES do not read. "It doesn't regain charges" is not
 * one, and "regain 2d8 hit points by expending 1 charge" is not one: the charges are not what comes back.
 */
const REGAIN_PHRASE_RE = new RegExp(
  [
    String.raw`(?<!\b(?:not|never|cannot|\w+n't) )\b(?:regain|recover)s? (?:(?!(?:by|for|from|with|when|while|if|after|hit|points?|equal|per)\b)[^\s.!?,;:]+ ){0,6}?(?:charges?|uses)\b`,
    String.raw`\bcharges? (?:is|are) regained\b`,
    String.raw`\bcharges that recharge\b`,
  ].join("|"),
  "gi",
);

/** A time in days before the next use: "can't be used again until 7 days have passed". Without "again" it is the time of an effect. */
const DAYS_PASSED_RE = new RegExp(String.raw`(?<=\bagain\s+)until\s+(${AMOUNT_TOKEN})\s+days?\s+have\s+passed`, "i");

const BEADS_RE = new RegExp(String.raw`has\s+(${AMOUNT_TOKEN})\s+magic\s+beads?\b`, "i");

const ONCE_COUNT_DAWN_RE = new RegExp(String.raw`once\s+(${AMOUNT_TOKEN})\s+[^.]{1,80}can't be used(?:\s+this way)?\s+again\s+until\s+the\s+next\s+dawn`, "i");

const NEXT_DAWN_RE =
  /(?:can't|cannot|shouldn't)\s+(?:be used|use\s+[^.]{1,60})\s*(?:this way\s+)?again\s+until\s+the\s+next\s+dawn|choose a new one after the next dawn/i;

const REST_RE = new RegExp(String.raw`(?:can't|cannot)\s+be\s+used(?:\s+this way)?\s+again\s+until\s+you\s+finish\s+${REST}`, "i");

/** The recharge of a match of REST: a short rest when the text names one, because a long rest then gives the uses back too. */
const restRecharge = (rest: string): ItemRecharge => (/short/i.test(rest) ? "short-rest" : "long-rest");

/**
 * The number of uses in the sentence of a cooldown, before it: "You can use this property three times, and". "3 times
 * your size" and "twice as large" are a measure, and no number of uses.
 */
const TIMES_RE = new RegExp(String.raw`\b(?:used?|cast|activated?)\b[^.!?]*?\b(?:(twice)|(${AMOUNT_TOKEN}) times)\b(?! (?:your|the|its|as|that)\b)`, "i");

/** The place after the last end of a sentence before `at`; 0 for none. */
const sentenceStart = (normalized: string, at: number) => (at <= 0 ? 0 : Math.max(...[".", "!", "?"].map((end) => normalized.lastIndexOf(end, at - 1))) + 1);

/**
 * One use, or the number of uses that the sentence of the cooldown names, with its phrase. When that sentence names
 * none, the sentence before it can: "You can use this property three times. It can't be used again until ...".
 */
function cooldownUses(normalized: string, cooldown: RegExpExecArray, recharge: ItemRecharge): Match {
  let start = sentenceStart(normalized, cooldown.index);
  let times = TIMES_RE.exec(normalized.slice(start, cooldown.index));
  if (times === null && start > 0) {
    const before = sentenceStart(normalized, start - 1);
    times = TIMES_RE.exec(normalized.slice(before, start));
    start = before;
  }
  const amount = times === null ? 1 : times[1] ? 2 : (parseAmount(times[2]) ?? 1);
  const spans = times === null ? [] : [{ start: start + times.index, end: start + times.index + times[0].length }];
  return { uses: { unit: "use", amount, recharge, recover: "all" }, spans: [...spans, spanOf(cooldown)] };
}

function matchCharges(normalized: string): Match | null {
  const found = [...normalized.matchAll(CHARGES_RE)].flatMap((match) => {
    const amount = parseAmount(match[1]);
    return amount === null ? [] : [{ amount, span: spanOf(match) }];
  });
  if (found.length === 0) return null;
  const { amount, span } = found[0];
  // Two different amounts: the text does not say which one is the amount of the item.
  if (found.some((other) => other.amount !== amount)) return { uses: null, spans: found.map((other) => other.span) };

  for (const regainRe of REGAIN_RES) {
    const regain = regainRe.exec(normalized);
    if (!regain) continue;
    const { rest, amount: back = "all" } = regain.groups ?? {};
    const recharge = rest === undefined ? "dawn" : restRecharge(rest);
    return { uses: { unit: "charge", amount, recharge, recover: normalizeRecover(back) }, spans: [span, spanOf(regain)] };
  }

  const daysMatch = DAYS_PASSED_RE.exec(normalized);
  const allMatch = /regains?\s+all\s+its\s+charges/i.exec(normalized);
  const days = daysMatch && parseAmount(daysMatch[1]);
  if (daysMatch && allMatch && days !== null) {
    return {
      uses: { unit: "charge", amount, recharge: `${days} days`, recover: "all" },
      spans: [span, spanOf(daysMatch), spanOf(allMatch)],
    };
  }

  // The charges come back, and the rules do not read when: a suggestion with no recharge is wrong.
  const unread = [...normalized.matchAll(REGAIN_PHRASE_RE)].map(spanOf);
  if (unread.length > 0) return { uses: null, spans: [span, ...unread] };
  return { uses: { unit: "charge", amount, recharge: "none", recover: "all" }, spans: [span] };
}

function matchDaysCooldown(normalized: string): Match | null {
  const daysMatch = DAYS_PASSED_RE.exec(normalized);
  if (!daysMatch) return null;
  const days = parseAmount(daysMatch[1]);
  if (days === null) return null;
  return cooldownUses(normalized, daysMatch, `${days} days`);
}

function matchDawnCooldown(normalized: string): Match | null {
  const dawnMatch = NEXT_DAWN_RE.exec(normalized);
  if (!dawnMatch) return null;
  const beadsMatch = BEADS_RE.exec(normalized);
  if (beadsMatch) {
    const amount = parseAmount(beadsMatch[1]);
    if (amount !== null) return { uses: { unit: "bead", amount, recharge: "dawn", recover: "all" }, spans: [spanOf(beadsMatch), spanOf(dawnMatch)] };
  }
  const countedMatch = ONCE_COUNT_DAWN_RE.exec(normalized);
  if (countedMatch) {
    const amount = parseAmount(countedMatch[1]);
    if (amount !== null) return { uses: { unit: "use", amount, recharge: "dawn", recover: "all" }, spans: [spanOf(countedMatch)] };
  }
  return cooldownUses(normalized, dawnMatch, "dawn");
}

function matchRestCooldown(normalized: string): Match | null {
  const restMatch = REST_RE.exec(normalized);
  if (!restMatch) return null;
  return cooldownUses(normalized, restMatch, restRecharge(restMatch[1]));
}

/** A name of one to seven words, such as "wall of fire" or "enlarge/reduce". */
const OPTION_NAME = `[a-z][a-z'/-]*(?: [a-z'/-]+){0,6}`;

/**
 * A name with its cost in parentheses: "fireball (3 charges)", "fireball (5th-level version, 5 charges)", "cure wounds
 * (1 charge per spell level, up to 4th)". The name starts a list, a part of a list or a sentence, or comes after "cast".
 */
const COST_LIST_RE = new RegExp(
  String.raw`(?<=^|[:,;.)•*] ?|(?:^| )- |\b(?:or|and|cast|casts) )(${OPTION_NAME}) ?\((?:[^()]*?, ?)?(${AMOUNT_TOKEN}) charges?( per [^()]*)?(?:,[^()]*)?\)`,
  "gi",
);

/** "expend 1 or more of its charges to cast the fireball spell": a cost that the player chooses. */
const CHOSEN_COST_RE = new RegExp(
  String.raw`\b(?:expend|spend)(?:s|ing)? (?:1|one) or more (?:of (?:its|your|the [a-z' -]{1,40}) )?charges to cast (?:the )?(${OPTION_NAME}) spell\b`,
  "gi",
);

/** A word that a sentence has and the name of an option has not: with one, the match is not a name. */
const NOT_IN_NAME =
  /\b(?:you|your|it|its|this|that|these|those|which|one|following|can|may|must|has|have|is|are|if|when|while|use|uses|using|action|expend|spend|expending|spending|regain|regains|charges?|spells?|hit|next|levels?)\b/i;

/** The first words of a condition or a cost, such as "on a failed save": a name does not start with one. */
const NOT_NAME_START = /^(?:after|as|at|before|by|during|each|every|for|from|in|on|per|to|until|with)\b/i;

/** The words that a title keeps in lower case, except as its first word: "Wall of Fire", "Create or Destroy Water". */
const SMALL_WORDS = new Set(["a", "an", "and", "by", "for", "from", "in", "of", "on", "or", "the", "to", "with"]);

const titleCase = (name: string) =>
  name
    .split(" ")
    .map((word, i) =>
      i > 0 && SMALL_WORDS.has(word.toLowerCase())
        ? word.toLowerCase()
        : word
            .split("/")
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join("/"),
    )
    .join(" ");

/** The name of an option from the words before its cost; null for words that are not a name. */
function optionName(words: string): string | null {
  const name = words
    .replace(/^.*\bcast(?:s|ing)? /i, "")
    .replace(/^(?:either |or |and )+/i, "")
    .replace(/^(?:the|an?) /i, "");
  return name === "" || NOT_IN_NAME.test(name) || NOT_NAME_START.test(name) ? null : titleCase(name);
}

/** The options that the text names with a cost in charges, in the order of the text. The first option with a name wins. */
function readOptions({ normalized, listed }: NormalText): { options: SuggestedItemOption[]; spans: TextSpan[] } {
  const found: { name: string; cost: SuggestedItemOption["cost"]; span: TextSpan }[] = [];
  for (const match of listed.matchAll(COST_LIST_RE)) {
    const name = optionName(match[1]);
    const cost = match[3] ? "chosen" : parseAmount(match[2]);
    if (name !== null && cost !== null) found.push({ name, cost, span: spanOf(match) });
  }
  for (const match of normalized.matchAll(CHOSEN_COST_RE)) {
    const name = optionName(match[1]);
    if (name !== null) found.push({ name, cost: "chosen", span: spanOf(match) });
  }
  const options = new Map<string, SuggestedItemOption>();
  const spans: TextSpan[] = [];
  for (const { name, cost, span } of found.sort((a, b) => a.span.start - b.span.start)) {
    if (options.has(name.toLowerCase())) continue;
    options.set(name.toLowerCase(), { name, cost });
    spans.push(span);
  }
  return { options: [...options.values()], spans };
}

/**
 * The phrases that name charges or uses as a count: "a number of charges", "regains all expended charges", "expend 1
 * charge". "Charge" as a verb ("you charge 20 feet") or as a plain word ("leads the charge", "free of charge") is not one.
 */
const HINT_RE = new RegExp(
  [
    String.raw`\bnumber of (?:expended |remaining |magical )?(?:charges|uses)\b`,
    String.raw`\bexpended (?:charges?|uses)\b`,
    String.raw`\b(?:regain|recover|restore|expend|spend)(?:s|ing)? (?:(?:up|to|all|any|some|several|its|the|of|one|more|or|remaining|last|a|${AMOUNT_TOKEN}) ){1,5}(?:charges?|uses)\b`,
    String.raw`\b(?:has|have|holds?|contains?) (?:(?:some|several|many|a few|its own|magical) )?charges\b(?! against)`,
    String.raw`\b(?:no|any|its) (?:remaining |more )?charges (?:left|remain|remaining)\b`,
    String.raw`\b(?:remaining charges|out of charges)\b`,
  ].join("|"),
  "gi",
);

/**
 * Reads the uses of an item from its description (ORC-568): the suggestion with its options, or a hint when the text
 * names charges or uses and gives no clear amount; null for a text with neither. The options with a cost belong to a
 * count of charges, thus a suggestion of another unit has none. The spans count in `text` as given.
 */
export function readItemUses(text: string): ItemUsesReading | null {
  const normal = normalizeText(text);
  const { normalized, places } = normal;
  if (!normalized) return null;
  const inText = (spans: TextSpan[]) =>
    spans.map(({ start, end }) => ({ start: places[start], end: places[end - 1] + 1 })).sort((a, b) => a.start - b.start || a.end - b.end);
  const found = readOptions(normal);
  const match = matchCharges(normalized) ?? matchDaysCooldown(normalized) ?? matchDawnCooldown(normalized) ?? matchRestCooldown(normalized);
  if (match === null) {
    const spans = [...found.spans, ...[...normalized.matchAll(HINT_RE)].map(spanOf)];
    return spans.length > 0 ? { kind: "hint", spans: inText(spans) } : null;
  }
  const { uses, spans } = match;
  if (uses === null) return { kind: "hint", spans: inText(spans) };
  if (uses.unit !== "charge" || found.options.length === 0) return { kind: "suggestion", uses, spans: inText(spans) };
  return { kind: "suggestion", uses: { ...uses, options: found.options }, spans: inText([...spans, ...found.spans]) };
}

/**
 * Suggest structured `ItemUses` fields from item description prose (ORC-527), without the options.
 * Returns `null` when the text does not match a supported charge or cooldown pattern.
 */
export function suggestItemUses(text: string): SuggestedItemUses | null {
  const reading = readItemUses(text);
  if (reading?.kind !== "suggestion") return null;
  const { options: _, ...uses } = reading.uses;
  return uses;
}
