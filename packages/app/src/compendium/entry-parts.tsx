// The parts that the entries of more than one type use (docs/design/compendium.md "The entry frame" and "The text of
// an entry"): a part with a heading, the text of a pack, a relation of the data, and the load of an SRD text file.

import { ButtonLink, SectionRule } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { editPath, type FromEntry } from "../components/HomebrewBuilder.tsx";
import { Fact } from "../components/SpellView.tsx";
import { isMap } from "../engine/content.ts";
import { descriptionParts } from "../engine/spell-text.ts";
import { PACT_BOON_ID } from "./EntryText.tsx";
import { type CompendiumIndex, type CompendiumItem, TYPES, type TypeWord } from "./index.ts";
import { entryPath } from "./list.ts";

/**
 * What `load` gives once it resolves, or nothing while it loads, after a load that fails, or with no id. `id` names
 * what loads: a new id starts a new load.
 */
export function useLoaded<T>(id: string | undefined, load: () => Promise<T>): { value?: T; failed?: boolean } {
  const [state, setState] = useState<{ id?: string; value?: T; failed?: boolean }>({});
  const loader = useRef(load);
  loader.current = load;
  useEffect(() => {
    if (id === undefined) return;
    let current = true;
    loader.current().then(
      (value) => current && setState({ id, value }),
      () => current && setState({ id, failed: true }),
    );
    return () => {
      current = false;
    };
  }, [id]);
  return state.id === id ? state : {};
}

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

/**
 * The Edit button of a pack item: it opens the homebrew form of the item, which returns to this entry (ORC-400). A pact
 * boon has no entry: its form returns to the Pact Boon feature of the Warlock entry that shows it.
 */
export function EditButton({ item }: { item: CompendiumItem }) {
  const { pathname } = useLocation();
  if (item.source === "SRD" || item.packKey === undefined) return null;
  const to = editPath(TYPES.find((t) => t.word === item.type)!.contentType, item.source.pack, item.packKey);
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

/** A part of an entry, with its name as a heading. The id is the place that a link on the page opens. */
export function Part({ heading, id, children }: { heading: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-6 scroll-mt-4">
      <SectionRule>{heading}</SectionRule>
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
