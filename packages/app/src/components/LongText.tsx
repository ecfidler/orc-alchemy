// A text that is cut when it is long, with its button "Show all" (docs/design/level-up.md "New features",
// docs/design/features-and-traits.md "The text of a feature"): a feature of the sheet, and a new feature of the Summary
// of a level up.
import { Button } from "@orc-alchemy/ui";
import { type ReactNode, useContext, useMemo, useState } from "react";
import { DrawText, EntryText } from "../compendium/EntryText.tsx";
import { type Block, blocksText, isMarkdown, markdownBlocks } from "../compendium/markdown-blocks.ts";
import { damageWords } from "./DamageWords.tsx";

/** A text with more characters than this is cut. The headings and the tables of its blocks count too. */
const LONG = 460;
/** The cut is at the last space before this character: about four lines. */
const CUT = 380;

/** The characters of the headings and the tables, which blocksText leaves out. */
const hiddenLength = (blocks: readonly Block[]) =>
  blocks.reduce((sum, block) => {
    if (typeof block !== "object") return sum;
    if ("heading" in block) return sum + block.heading.length;
    return "table" in block ? sum + blocksText([block.table.columns, ...block.table.rows].flat()).length : sum;
  }, 0);

/** The start of a long text as one plain text, or null for a text that is not long. */
function cutText(text: string | readonly Block[]): string | null {
  const plain = typeof text === "string" ? text : blocksText(text);
  if (plain.length + (typeof text === "string" ? 0 : hiddenLength(text)) <= LONG) return null;
  if (plain.length <= CUT) return `${plain.replace(/[.,;:]$/, "")}…`;
  const space = plain.lastIndexOf(" ", CUT - 1);
  return `${plain.slice(0, space < 0 ? CUT : space).replace(/[.,;:]$/, "")}…`;
}

/** The text of the thing with the name: `text` decides if it is cut, and `children` is the full text as it shows. */
export function LongText({ name, text, children }: { name: string; text: string | readonly Block[]; children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const draw = useContext(DrawText);
  const cut = useMemo(() => cutText(text), [text]);
  if (cut === null) return children;
  return (
    <>
      {isOpen ? children : <p className="whitespace-pre-line">{draw(cut)}</p>}
      <Button
        variant="link"
        aria-expanded={isOpen}
        aria-label={`${isOpen ? "Show less" : "Show all"} of ${name}`}
        onClick={() => setOpen(!isOpen)}
        className="font-sans text-[13.5px] max-[719px]:min-h-10"
      >
        {isOpen ? "Show less" : "Show all"}
      </Button>
    </>
  );
}

/**
 * The text of a feature, a resource or an item of the sheet. Markdown shows as the blocks of the Compendium, and each mark
 * of a link as plain text. Another text shows as it is, with its line breaks. The damage types are in color (ORC-649).
 */
export function SheetText({ name, text }: { name: string; text: string }) {
  const blocks = useMemo(() => (isMarkdown(text) ? markdownBlocks(text) : null), [text]);
  return (
    <DrawText.Provider value={damageWords}>
      <LongText name={name} text={blocks ?? text}>
        {blocks ? <EntryText blocks={blocks} headingLevel={4} /> : <span className="whitespace-pre-line">{damageWords(text)}</span>}
      </LongText>
    </DrawText.Provider>
  );
}
