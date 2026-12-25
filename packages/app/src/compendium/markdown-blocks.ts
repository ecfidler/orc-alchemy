// The blocks of a text (docs/design/compendium.md "The SRD text in the app"): the block type, the marks in its strings,
// the parts of a text by their names, and the Markdown of the 2014 engine as blocks (ORC-543,
// docs/design/features-and-traits.md "The text of a feature"): paragraphs, `###` headings, lists, tables and paragraphs
// with a bold lead. EntryText.tsx draws the blocks and the marks.
import type { ProseBlock2014 } from "../engine/engine-2014.ts";

/**
 * A marked link, `[[<type word>:<key>|<text>]]`, with the three as its groups. The entry text reader draws the marks,
 * and the tests of the marks find them with this pattern also.
 */
export const MARKED_LINK = /\[\[([^:|\]]+):([^|\]]+)\|(.+?)\]\]/g;

/**
 * One block of a text: a paragraph, a paragraph with a bold lead, a list, a table or a small heading. A string can hold
 * the marks `_italic_` and `[[<type word>:<key>|<text>]]`. Only the entry text reader (EntryText.tsx) draws the marks.
 */
export type Block = ProseBlock2014;

/** A lead ends with a period, unless it has its own end mark, such as "Hit Dice:" or "Spell save DC =". */
export const leadText = (lead: string) => (/[.:!?=]$/.test(lead) ? lead : `${lead}.`);

/** A string of a block without its marks: the text of each marked link, and italic text as plain text. */
export const unmarked = (text: string) => text.replace(MARKED_LINK, "$3").replace(/_(.+?)_/g, "$1");

/**
 * The blocks as one plain text, for a place that draws no blocks, such as the traits of an SRD subrace in the builder
 * (ORC-435): each paragraph, a lead with its text, and the items of a list, without the marks. A table and a heading
 * are left out.
 */
export function blocksText(blocks: readonly Block[]): string {
  return blocks
    .flatMap((block) => {
      if (typeof block === "string") return [unmarked(block)];
      if ("lead" in block) return [`${unmarked(leadText(block.lead))} ${unmarked(block.text)}`];
      if ("list" in block) return block.list.map(unmarked);
      return [];
    })
    .join(" ");
}

/** A name to look up. The engine, a record and the SRD text can differ in the apostrophe, the hyphen, and the period after a lead. */
export const plainName = (name: string) => name.replace(/\.$/, "").replaceAll("\u2019", "'").replaceAll("-", " ").toLowerCase();

/** The name of an SRD feature or trait as an entry draws it, "Land’s Stride": some records have a straight apostrophe. */
export const drawnName = (name: string) => name.replaceAll("'", "\u2019");

/** The name in a small heading. */
export const headingOf = (block: Block) => (typeof block === "object" && "heading" in block ? block.heading : undefined);

/** Where a part of a text is: its first block, and the block after its last one. */
export interface PartRange {
  from: number;
  to: number;
}

/** The part of the text under the name: from the block that `startOf` gives the name for, to the next one that it gives a name for. */
export function partRange(text: readonly Block[], name: string, startOf: (block: Block) => string | undefined): PartRange | undefined {
  const from = text.findIndex((block) => plainName(startOf(block) ?? "") === plainName(name));
  if (from < 0) return undefined;
  const next = text.findIndex((block, i) => i > from && startOf(block) !== undefined);
  return { from, to: next < 0 ? text.length : next };
}

/**
 * True for a text with a mark of this Markdown or a blank line. Another text, such as most texts of a pack, shows as it
 * is, so an underscore in a word, a "#" or a "|" of a sentence is not a mark.
 */
const MARKDOWN = /\n\s*\n|^#{1,6} |^\*\*.+?\*\*|^[-*] |^\|.*\|\s*$|\[\[[^:|\]]+:[^|\]]+\|.+?\]\]|(?<!\w)_[^_\n]+_(?!\w)/m;

export const isMarkdown = (text: string): boolean => MARKDOWN.test(text);

const HEADING = /^#{1,6} +(.+)$/;
const ITEM = /^[-*] +(.+)$/;
const LEAD = /^\*\*(.+?)\*\*\s*(.*)$/s;
/** The line under the heading row of a table: only dashes, colons and bars. */
const TABLE_RULE = /^\|(\s*:?-+:?\s*\|)+$/;

/** The cells of a table row. The bar in a mark, `[[spells:light|light]]`, is not the end of a cell. */
const cellsOf = (line: string) =>
  line
    .slice(1, -1)
    .split(/\|(?![^[]*\]\])/)
    .map((cell) => cell.trim());

const isRow = (line: string) => line.length > 1 && line.startsWith("|") && line.endsWith("|");

/** A run of table rows as a table. A cell that a short row does not have is empty. */
function tableOf(lines: readonly string[]): Block {
  const [columns = [], ...rows] = lines.filter((line) => !TABLE_RULE.test(line)).map(cellsOf);
  return { table: { columns, rows: rows.map((row) => columns.map((_, i) => row[i] ?? "")) } };
}

function paragraphOf(text: string): Block {
  const [, lead, rest = ""] = LEAD.exec(text) ?? [];
  return lead === undefined ? text : { lead, text: rest };
}

/** The kind of a line. The lines of one kind next to each other are one block, but each heading is a block. */
const kindOf = (line: string) => (HEADING.test(line) ? "heading" : ITEM.test(line) ? "list" : isRow(line) ? "table" : line === "" ? "blank" : "text");

function blockOf(kind: ReturnType<typeof kindOf>, lines: readonly string[]): Block[] {
  switch (kind) {
    case "blank":
      return [];
    case "heading":
      return lines.map((line) => ({ heading: line.replace(HEADING, "$1") }));
    case "list":
      return [{ list: lines.map((line) => line.replace(ITEM, "$1")) }];
    case "table":
      return [tableOf(lines)];
    case "text":
      // A line break in a paragraph starts a new one, as in the other plain texts of the app.
      return lines.map(paragraphOf);
  }
}

/** The blocks of a Markdown text, in order. */
export function markdownBlocks(text: string): Block[] {
  const runs: { kind: ReturnType<typeof kindOf>; lines: string[] }[] = [];
  for (const line of text.split("\n").map((l) => l.trim())) {
    const kind = kindOf(line);
    const last = runs.at(-1);
    if (last?.kind === kind) last.lines.push(line);
    else runs.push({ kind, lines: [line] });
  }
  return runs.flatMap(({ kind, lines }) => blockOf(kind, lines));
}
