// The suggested uses of a magic item, from its description (ORC-568, docs/design/homebrew-forms.md "Suggested uses" and
// "The Uses section of the magic item form"). The rules are readItemUses of the port; this module gives the sentences
// that say it, the uses fields of the suggestion, and its words. A pure model: the form draws the yellow lines, and the
// page Review abilities can draw a row (ORC-569).
import { plural } from "../../compendium/list.ts";
import { emphasisMarks, type ItemUsesReading, readItemUses } from "../../engine/item-uses-text.ts";
import type { ItemUses } from "../../items/facts.ts";
import { type UsesDraft, usesDraft } from "../../items/uses-form.ts";
import { matchOf, type Span, sentences, type TextMatch } from "./suggestion-text.ts";

/** Where the text says it. */
interface ItemTextQuote {
  /** The description without its marks (plainText). The matches point into it. */
  description: string;
  /** Each phrase with its sentence, in the order of the text. */
  matches: TextMatch[];
  /** The sentences of the phrases, joined with " … " when they are apart. */
  quote: string;
}

export interface ItemSuggestion extends ItemTextQuote {
  kind: "suggestion";
  /** The fields of the suggestion. Consumable is off: the text rules do not read it. */
  draft: UsesDraft;
  /** The words after "Suggested:": "7 charges, dawn, regains 1d6 + 1, 2 options". */
  text: string;
}

/** The text names charges or uses, and gives no clear amount. */
export interface ItemHint extends ItemTextQuote {
  kind: "hint";
}

/** The sentence spans, with those that only space parts as one span. */
function joinedSpans(text: string, spans: Span[]): Span[] {
  const joined: Span[] = [];
  for (const span of spans) {
    const last = joined.at(-1);
    if (last && (span.start <= last.end || text.slice(last.end, span.start).trim() === "")) last.end = Math.max(last.end, span.end);
    else joined.push({ ...span });
  }
  return joined;
}

/** A link of Markdown, `[<text>](<address>)`, with its text as the group. */
const MARKDOWN_LINK = /\[([^[\]]+)\]\([^()\s]*\)/g;

/**
 * The text without the marks of emphasis and of links, and `placeOf`: the place in it of a place in the text as given.
 * The marks come from the whole text, because a sentence can hold only one mark of a pair.
 */
function plainText(text: string): { plain: string; placeOf: (at: number) => number } {
  const hidden = new Set<number>();
  const hide = (start: number, end: number) => {
    for (let i = start; i < end; i++) hidden.add(i);
  };
  for (const { start, end } of emphasisMarks(text)) hide(start, end);
  for (const link of text.matchAll(MARKDOWN_LINK)) {
    // "[" before the text, and "](" with the address and ")" after it.
    hide(link.index, link.index + 1);
    hide(link.index + 1 + link[1].length, link.index + link[0].length);
  }
  let plain = "";
  const places: number[] = [];
  for (let i = 0; i < text.length; i++) {
    places.push(plain.length);
    if (!hidden.has(i)) plain += text[i];
  }
  return { plain, placeOf: (at) => places[at] ?? plain.length };
}

type SuggestedUses = Extract<ItemUsesReading, { kind: "suggestion" }>["uses"];

/** The suggested uses in the shape of the app. The unit "use" is the default, thus it is no name. */
const appUses = ({ unit, options, ...uses }: SuggestedUses): ItemUses => ({
  ...uses,
  ...(unit !== "use" && { unit }),
  ...(options && { options: options.map(({ name, cost }) => ({ name, cost: cost === "chosen" ? "choice" : cost })) }),
});

const RECHARGE_WORDS: Record<string, string> = { "short-rest": "short rest", "long-rest": "long rest" };
const counted = (n: number, one: string) => plural(n, one, `${one}s`);

/** The words of the suggestion. No recharge, and all uses that come back, have no words. */
const suggestedWords = ({ unit, amount, recharge, recover, options }: SuggestedUses): string =>
  [
    counted(amount, unit),
    ...(recharge === "none" ? [] : [RECHARGE_WORDS[recharge] ?? recharge]),
    ...(recover === "all" ? [] : [`regains ${recover}`]),
    ...(options ? [counted(options.length, "option")] : []),
  ].join(", ");

/** What the description of a magic item says about its uses; null for a text that says nothing about them. */
export function readItemText(text: string): ItemSuggestion | ItemHint | null {
  const reading = readItemUses(text);
  if (reading === null) return null;
  // The rules read the marks, as in a list of options, and the user reads the text without them.
  const { plain, placeOf } = plainText(text);
  const sentenceSpans = sentences(plain);
  const matches = reading.spans.map(({ start, end }) => matchOf(plain, sentenceSpans, { start: placeOf(start), end: placeOf(end) }));
  const quote = joinedSpans(
    plain,
    matches.map((match) => match.sentence),
  )
    .map(({ start, end }) => plain.slice(start, end).replace(/\s+/g, " "))
    .join(" … ");
  if (reading.kind === "hint") return { kind: "hint", description: plain, matches, quote };
  return { kind: "suggestion", description: plain, matches, quote, draft: usesDraft(appUses(reading.uses), false), text: suggestedWords(reading.uses) };
}

/** True for a type that one use takes away: a potion or a scroll. */
export const isConsumableType = (type: string): boolean => type === "potion" || type === "scroll";
