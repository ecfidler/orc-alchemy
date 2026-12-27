// The Markdown of the 2014 engine as blocks (ORC-543, docs/design/features-and-traits.md "The text of a feature"):
// paragraphs, `###` headings, lists, tables and paragraphs with a bold lead. EntryText.tsx draws the blocks and the marks
// `_italic_` and `[[<type word>:<key>|<text>]]` in their strings.
import type { Block } from "./srd-text.ts";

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
