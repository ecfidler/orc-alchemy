// The entry text reader (ORC-392, docs/design/compendium.md "A block" and "A marked link"): it draws a list of blocks
// of the SRD texts. It is the only code that draws the marks. A marked link opens the entry of the item that a
// character gets for its key. A mark with no such item shows its text as plain text.

import { Table } from "@orc-alchemy/ui";
import { createContext, Fragment, type ReactNode, useContext, useId } from "react";
import { Link } from "react-router";
import { useItemPartLevel } from "../components/item-headings.ts";
import { type CompendiumIndex, type CompendiumItem, INVOCATIONS_CLASS, TYPES, type TypeWord } from "./index.ts";
import { entryPath } from "./list.ts";
import { type Block, leadText, MARKED_LINK } from "./markdown-blocks.ts";

/** The id of the Pact Boon feature on the entry of the Warlock. A mark of a pact boon opens the entry at it. */
export const PACT_BOON_ID = "pact-boon";

/** A marked link, `[[<type word>:<key>|<text>]]`, or italic text, `_<text>_`. */
const MARK = new RegExp(`${MARKED_LINK.source}|_(.+?)_`, "g");

const isTypeWord = (word: string): word is TypeWord => TYPES.some((type) => type.word === word);

/**
 * The address of a pact boon, which has no entry: the Pact Boon feature of a Warlock entry that shows it (ORC-398). Only
 * the SRD Warlock shows an SRD boon. Each Warlock entry shows the pack boons, so a pack boon opens the Warlock that a
 * character gets: a pack Warlock, else the SRD Warlock. My Content uses it with an index of the packs only (ORC-400).
 */
export function boonPath(index: CompendiumIndex, boon: CompendiumItem): string {
  const srdWarlock = { type: "classes", source: "SRD", key: INVOCATIONS_CLASS.key } as const;
  const warlock = (boon.source === "SRD" ? undefined : index.itemFor("classes", INVOCATIONS_CLASS.key)) ?? srdWarlock;
  return `${entryPath(warlock)}#${PACT_BOON_ID}`;
}

/** The address that the name of an item opens: its entry, or boonPath for a pact boon. */
export const itemPath = (index: CompendiumIndex, item: CompendiumItem) => (item.type === "boons" ? boonPath(index, item) : entryPath(item));

/**
 * The address that a marked link opens, or undefined when no item has the key, or with no index. A mark of a pact boon
 * opens boonPath. A mark of a magic item has the key of its name.
 */
function linkTo(index: CompendiumIndex | undefined, word: string, key: string): string | undefined {
  if (index === undefined || !isTypeWord(word)) return undefined;
  if (word === "boons") {
    const boon = index.itemFor("boons", key);
    return boon && boonPath(index, boon);
  }
  const item = index.itemFor(word, key);
  return item && entryPath(item);
}

/** The address of the entry of a gear item, for the contents of a pack in the item view; undefined for an item with no entry. */
export const gearLink = (index: CompendiumIndex | undefined, key: string) => linkTo(index, "gear", key);

/** Draws the plain text of an entry text, between its marks: as it is, or on the character sheet with the damage types in color (ORC-649). */
export const DrawText = createContext<(text: string) => ReactNode>((text) => text);

/** A string with its marks: italic text, and each marked link as a link or as plain text. */
export function Marked({ text, index }: { text: string; index?: CompendiumIndex }) {
  const draw = useContext(DrawText);
  const parts: ReactNode[] = [];
  let at = 0;
  for (const match of text.matchAll(MARK)) {
    const [whole, word, key, linkText, italic] = match;
    parts.push(draw(text.slice(at, match.index)));
    if (italic !== undefined) {
      parts.push(
        <i key={match.index}>
          <Marked text={italic} index={index} />
        </i>,
      );
    } else {
      const to = linkTo(index, word, key);
      const shown = <Marked text={linkText} index={index} />;
      parts.push(
        to === undefined ? (
          <Fragment key={match.index}>{shown}</Fragment>
        ) : (
          <Link key={match.index} to={to} className="underline">
            {shown}
          </Link>
        ),
      );
    }
    at = match.index + whole.length;
  }
  parts.push(draw(text.slice(at)));
  return <>{parts}</>;
}

/** One block. `headingId` is the id of a small heading, and `labelId` names a table: the id of the heading before it. */
function BlockView({
  block,
  index,
  headingId,
  labelId,
  headingLevel,
}: {
  block: Block;
  index?: CompendiumIndex;
  headingId: string;
  labelId?: string;
  headingLevel?: 3 | 4 | 5 | 6;
}) {
  const partLevel = useItemPartLevel() ?? 4;
  const Heading = `h${headingLevel ?? partLevel}` as const;
  if (typeof block === "string") {
    return (
      <p>
        <Marked text={block} index={index} />
      </p>
    );
  }
  if ("lead" in block) {
    return (
      <p>
        <b className="font-semibold">{leadText(block.lead)}</b> <Marked text={block.text} index={index} />
      </p>
    );
  }
  if ("list" in block) {
    return (
      <ul className="list-disc pl-[1.1em]">
        {block.list.map((item, i) => (
          <li key={i}>
            <Marked text={item} index={index} />
          </li>
        ))}
      </ul>
    );
  }
  if ("heading" in block) {
    return (
      <Heading id={headingId} className="font-semibold">
        <Marked text={block.heading} index={index} />
      </Heading>
    );
  }
  const { columns, rows } = block.table;
  const name = labelId === undefined ? { "aria-label": columns.join(", ") } : { "aria-labelledby": labelId };
  return (
    <Table
      {...name}
      columns={columns.map((heading, i) => ({ key: String(i), heading, cell: (row: { cells: string[] }) => <Marked text={row.cells[i]} index={index} /> }))}
      rows={rows.map((cells, i) => ({ cells, key: String(i) }))}
      rowKey={(row) => row.key}
    />
  );
}

/**
 * The blocks of a text of an SRD item, in order. A table after a small heading has the heading as its name; another
 * table has the names of its columns. Without `index`, as in the builder (ORC-435), each mark of a link is plain text.
 * `headingLevel` is the level of the small headings; without it, the level comes from the Inventory (useItemPartLevel),
 * or is 4.
 */
export function EntryText({ blocks, index, headingLevel }: { blocks: readonly Block[]; index?: CompendiumIndex; headingLevel?: 3 | 4 | 5 | 6 }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-[0.55em]">
      {blocks.map((block, i) => {
        const before = blocks[i - 1];
        const labelId = typeof before === "object" && "heading" in before ? `${id}-${i - 1}` : undefined;
        return <BlockView key={i} block={block} index={index} headingId={`${id}-${i}`} labelId={labelId} headingLevel={headingLevel} />;
      })}
    </div>
  );
}
