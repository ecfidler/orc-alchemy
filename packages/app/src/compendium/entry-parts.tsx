// The parts that the entries of more than one type use (docs/design/compendium.md "The entry frame" and "The text of
// an entry"): a part with a heading, the text of a pack, a relation of the data, and the load of an SRD text file.

import { ButtonLink, SectionRule } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { editPath, type FromEntry, magicItemEditPath } from "../components/HomebrewBuilder.tsx";
import { useItemPartLevel } from "../components/item-headings.ts";
import { Fact } from "../components/SpellView.tsx";
import { isMap } from "../engine/content.ts";
import { descriptionParts } from "../engine/spell-text.ts";
import { PACT_BOON_ID } from "./EntryText.tsx";
import { type CompendiumIndex, type CompendiumItem, isPack, TYPES, type TypeWord } from "./index.ts";
import { entryPath } from "./list.ts";

export { useLoaded } from "./use-loaded.ts";

export const LOAD_PROBLEM = <p>The text of this entry could not load. Reload the page to try again.</p>;

/** A relation of the data: a link to the entry of the item that a character gets for the key, or the key as plain text. */
export function Relation({ index, type, itemKey }: { index: CompendiumIndex; type: TypeWord; itemKey: string }) {
  const item = index.itemFor(type, itemKey);
  return item ? (
    <Link to={entryPath(item)} className="underline">
      {item.name}
    </Link>
  ) : (
    itemKey
  );
}

/** The address of the homebrew form of an item; undefined for an SRD item, and for a type with no form. */
function formPath({ source, type, key, packKey }: CompendiumItem): string | undefined {
  if (source === "Homebrew") return magicItemEditPath(key);
  const contentType = TYPES.find((t) => t.word === type)?.contentType;
  return isPack(source) && contentType && packKey !== undefined ? editPath(contentType, source.pack, packKey) : undefined;
}

/**
 * The Edit button of a homebrew item, of a pack or a magic item: it opens the form of the item, which returns to this
 * entry (ORC-400). A pact boon has no entry: its form returns to the Pact Boon feature of the Warlock entry that shows it.
 */
export function EditButton({ item }: { item: CompendiumItem }) {
  const { pathname } = useLocation();
  const to = formPath(item);
  return to === undefined ? null : (
    <ButtonLink icon="pencil" render={<Link to={to} state={{ entry: item.type === "boons" ? `${pathname}#${PACT_BOON_ID}` : pathname } satisfies FromEntry} />}>
      Edit
    </ButtonLink>
  );
}

export type Rec = Record<string, unknown>;

/** A string that is not empty, or undefined. */
export const textOf = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value : undefined);

/** The maps of a record field that is an array, such as `traits`. */
export const mapsOf = (value: unknown): Rec[] => (Array.isArray(value) ? value.filter(isMap) : []);

/**
 * The paragraphs of a pack text, as the reader of spell text makes them. A pack text has no marks and no links.
 * descriptionParts puts the text after "At Higher Levels" apart, without those words, so they come back here and no
 * text is lost.
 */
export function PlainText({ text }: { text: string }) {
  const { paragraphs, higherLevels } = descriptionParts(text);
  return (
    <div className="flex flex-col gap-[0.55em]">
      {paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {higherLevels?.map((p, i) => (
        <p key={`h${i}`}>
          {i === 0 && <b className="font-semibold">At Higher Levels. </b>}
          {p}
        </p>
      ))}
    </div>
  );
}

export const plain = (text: string | undefined) => (text === undefined ? undefined : <PlainText text={text} />);

/** The classes of the h1 of a Compendium page: the page title of theme.md, Newsreader 28px at weight 560 (ORC-407). */
export const PAGE_TITLE = "text-[28px] leading-[1.2] font-[560]";

/** The classes of the name of a feature or a trait in an entry: Newsreader 19px semibold, above the 17px text and below the 20px section title (ORC-439). */
export const ENTRY_HEADING = "text-[19px] leading-[1.3] font-semibold";

/** A part of an entry, with its name as a heading: an h2, or in the Inventory one level under the name of the item. The id is the place that a link on the page opens. */
export function Part({ heading, id, children }: { heading: string; id?: string; children: ReactNode }) {
  const level = useItemPartLevel() ?? 2;
  return (
    <section id={id} className="mt-6 scroll-mt-4">
      <SectionRule level={level}>{heading}</SectionRule>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** A fact: its label, and its value. */
export type FactRow = [label: string, value: ReactNode];

/** The facts, each as a small heading with its value below it. */
export function FactList({ rows }: { rows: FactRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="my-4 flex flex-col gap-3">
      {rows.map(([label, value]) => (
        <Fact key={label} label={label}>
          {value}
        </Fact>
      ))}
    </dl>
  );
}
