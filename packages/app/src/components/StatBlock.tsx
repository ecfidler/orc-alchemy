// The stat block of a creature (docs/design/wild-shape.md "The stat block", docs/design/theme.md "The stat block"): in
// the popup of the forms, in the tab of a form and in the Compendium. It draws neither the name nor the line with the
// size, the type and the alignment (kindLine): each place has lines of its own between them and the block.
import { Fragment, type ReactNode, useContext, useMemo } from "react";
import { DrawText, EntryText, Marked } from "../compendium/EntryText.tsx";
import { type Block, isMarkdown, leadText, markdownBlocks } from "../compendium/markdown-blocks.ts";
import type { MonsterRecord2014 } from "../engine/engine-2014.ts";
import { abilityTexts, defenseFacts, entryName, otherFacts, type StatBlockEntry, type StatBlockFact } from "../engine/stat-block.ts";
import { abbr } from "./sheet-parts.tsx";

/** The fixed parts of an attack, which the SRD prints in italics. As the one group of a split, they are the odd parts. */
const ATTACK = /((?:Melee or Ranged|Melee|Ranged) (?:Weapon|Spell) Attack:|\bHit:)/;

/** A plain text with the fixed parts of an attack in italics. `draw` draws the rest of it. */
const attackText = (draw: (text: string) => ReactNode) => (text: string) =>
  text.split(ATTACK).map((part, i) => (i % 2 === 1 ? <i key={i}>{part}</i> : <Fragment key={i}>{draw(part)}</Fragment>));

/** The first block of a text, on the line of the name; undefined for a block that starts under the name, such as a list. */
function firstLine(block: Block | undefined, marked: boolean, draw: (text: string) => ReactNode): ReactNode {
  if (typeof block === "string") return marked ? <Marked text={block} /> : draw(block);
  if (block === undefined || !("lead" in block)) return undefined;
  return (
    <>
      <b className="font-semibold">{leadText(block.lead)}</b> <Marked text={block.text} />
    </>
  );
}

/** A text of the block: its paragraphs, lists and tables. `name` runs in at the start of the first paragraph. */
function BlockText({ text, name }: { text: string; name?: string }) {
  const draw = useContext(DrawText);
  const marked = isMarkdown(text);
  const blocks: Block[] = marked ? markdownBlocks(text) : text.split("\n").filter((line) => line.trim() !== "");
  const first = firstLine(blocks[0], marked, draw);
  const others = first === undefined ? blocks : blocks.slice(1);
  return (
    <div className="flex flex-col gap-1 [text-wrap:pretty]">
      {(name !== undefined || first !== undefined) && (
        <p>
          {name !== undefined && <b className="font-semibold italic">{name}</b>} {first}
        </p>
      )}
      {marked && others.length > 0 ? (
        <EntryText blocks={others} headingLevel={5} />
      ) : (
        others.map((line, i) => <p key={i}>{typeof line === "string" && draw(line)}</p>)
      )}
    </div>
  );
}

const Entries = ({ entries }: { entries: readonly StatBlockEntry[] }) => (
  <div className="flex flex-col gap-2">
    {entries.map((entry, i) => (
      <BlockText key={i} name={entryName(entry)} text={entry.description} />
    ))}
  </div>
);

/** A part with a heading, or nothing without entries. The heading is one level under the name of the creature, an h3. */
function Part({ title, text, entries }: { title: string; text?: string; entries?: readonly StatBlockEntry[] }) {
  if (!entries?.length) return null;
  return (
    <section className="flex flex-col gap-2.5">
      <h4 className="border-b border-ink text-[22px] leading-[1.25]">{title}</h4>
      {text && <BlockText text={text} />}
      <Entries entries={entries} />
    </section>
  );
}

const Facts = ({ facts }: { facts: readonly StatBlockFact[] }) => (
  <div className="flex flex-col gap-1 py-2.5">
    {facts.map(([label, value]) => (
      <p key={label}>
        <b className="font-semibold">{label}</b> {value}
      </p>
    ))}
  </div>
);

/** The scores in one row. The scores that the creature has share the width. */
const Abilities = ({ scores }: { scores: ReturnType<typeof abilityTexts> }) => (
  <dl className="grid auto-cols-fr grid-flow-col py-2 text-center">
    {scores.map(([ability, text]) => (
      <div key={ability}>
        <dt className="font-semibold">{abbr(ability)}</dt>
        <dd className="tabular-nums max-[600px]:text-[15px]">{text}</dd>
      </div>
    ))}
  </dl>
);

/** The groups of lines, with a rule over the first one, between two and under the last one. A creature can miss each group. */
function Groups({ monster, inTab }: { monster: MonsterRecord2014; inTab: boolean }) {
  const defenses = inTab ? [] : defenseFacts(monster);
  const scores = inTab ? [] : abilityTexts(monster);
  const others = otherFacts(monster);
  const groups: ReactNode[] = [];
  if (defenses.length > 0) groups.push(<Facts key="defenses" facts={defenses} />);
  if (scores.length > 0) groups.push(<Abilities key="abilities" scores={scores} />);
  if (others.length > 0) groups.push(<Facts key="others" facts={others} />);
  return groups.length === 0 ? null : <div className="divide-y-[1.5px] divide-ink border-y-[1.5px] border-ink">{groups}</div>;
}

/**
 * The stat block. `place` changes what it shows: the Compendium has the legendary actions, which a form cannot use, and
 * the tab of a form starts at the saving throws, because the sheet has the numbers before them. The caller leaves out
 * the trait Spellcasting of a Shapechange form. It needs the engine loaded.
 */
export function StatBlock({ monster, place = "popup" }: { monster: MonsterRecord2014; place?: "popup" | "tab" | "compendium" }) {
  const { traits, actions, reactions, legendaryActions, description } = monster;
  // The marks of a text come first, so an attack that a pack has in italics keeps its marks.
  const draw = useContext(DrawText);
  const drawAttacks = useMemo(() => attackText(draw), [draw]);
  return (
    <div className="flex flex-col gap-3.5 text-[16px] leading-[1.45]">
      <Groups monster={monster} inTab={place === "tab"} />
      <DrawText.Provider value={drawAttacks}>
        <div className="flex max-w-[62ch] flex-col gap-5">
          {traits && <Entries entries={traits} />}
          <Part title="Actions" entries={actions} />
          <Part title="Reactions" entries={reactions} />
          {place === "compendium" && <Part title="Legendary actions" text={legendaryActions?.description} entries={legendaryActions?.actions} />}
          {description && (
            <div className="border-t border-rule pt-3 text-ink-muted italic">
              <BlockText text={description} />
            </div>
          )}
        </div>
      </DrawText.Provider>
    </div>
  );
}
