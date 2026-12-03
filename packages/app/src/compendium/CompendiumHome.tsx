// The first page of the Compendium (ORC-391, docs/design/compendium.md "The first page", "The search of the first
// page" and "The credit line").

import { FieldLabel, TextInput } from "@orc-alchemy/ui";
import { Fragment } from "react";
import { Link, useSearchParams } from "react-router";
import { useIndex } from "./Compendium.tsx";
import { itemPath } from "./EntryText.tsx";
import { PAGE_TITLE } from "./entry-parts.tsx";
import { CARD_TYPES, type CompendiumIndex, LIST_TYPES } from "./index.ts";
import { useBoxText } from "./ListFrame.tsx";
import { itemId, plural, readAddress, searchNames, sourceName, textPart, writeAddress } from "./list.ts";

const SRD_URL = "https://dnd.wizards.com/resources/systems-reference-document";
const LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/legalcode";

/** The address with a place to break the line after each slash of its path, so a narrow page does not break it in a word (ORC-414). */
const breakable = (url: string) =>
  url.split(/(?<=[^/:]\/)(?=[^/])/).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {part}
    </Fragment>
  ));

/** The part of the address of the first page: the text of the search box. */
const SEARCH_PARTS = { q: textPart };

/** The number of names that a type shows in the results of the search before the link to its list. */
const SHOWN = 8;

/**
 * The results of the search of the first page (ORC-411): a group for each type with a name that has the text. A name
 * is a link to its entry, with its source after it. A pact boon opens the Warlock entry that shows it. A type with a
 * list shows its first SHOWN names, then a link to the list with the text in its name box.
 */
function SearchResults({ index, q }: { index: CompendiumIndex; q: string }) {
  return searchNames(index, q).map(({ type, items }) => {
    const shown = LIST_TYPES.includes(type) ? items.slice(0, SHOWN) : items;
    return (
      <section key={type.word} aria-label={type.name} className="mt-5 max-w-[44rem]">
        <h2 className="flex items-baseline gap-3 text-[19px] leading-tight font-[560]">
          {type.name}
          <span className="text-[15px] font-normal text-ink-muted">{items.length}</span>
        </h2>
        <ul className="mt-1">
          {shown.map((item) => (
            <li key={itemId(item)} className="flex items-baseline justify-between gap-4 border-t border-rule py-1">
              <Link to={itemPath(index, item)} className="underline">
                {item.name}
              </Link>
              <span className="font-sans text-[12.5px] text-ink-muted">{sourceName(item.source)}</span>
            </li>
          ))}
        </ul>
        {shown.length < items.length && (
          <p className="border-t border-rule pt-1">
            <Link to={`/compendium/${type.word}?q=${encodeURIComponent(q.trim())}`} className="underline">
              Show all in the {type.name} list
            </Link>
          </p>
        )}
      </section>
    );
  });
}

/**
 * `/compendium`: the search box, the types that have a card, in the order of CARD_TYPES, with the counts of each, then
 * the credit line of the SRD. A card is a row of a contents page (ORC-410): the name, a dotted leader and the total,
 * with the SRD and homebrew counts below. A card is one link with the name of the type as its text. The counts have
 * their place before the index is there, so the page does not move when they come. While the search box has a text,
 * the count line and the results of the search show in the place of the cards. The text is `q` in the address, as the
 * name box of a list. The count line is on the page at all times, so a screen reader says its first text; it has no
 * height while the box is empty.
 */
export function CompendiumHome() {
  const index = useIndex();
  const [params, setParams] = useSearchParams();
  const { q } = readAddress(SEARCH_PARTS, params);
  const [text, onText] = useBoxText(q, (next) =>
    setParams((current) => writeAddress(SEARCH_PARTS, current, { q: next }), { replace: true, preventScrollReset: true }),
  );
  const searching = q.trim() !== "";
  const total = index && searching ? searchNames(index, q).reduce((sum, group) => sum + group.items.length, 0) : undefined;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h1 className={PAGE_TITLE}>Compendium</h1>
        <FieldLabel label="Search all names" className="w-full min-w-0 sm:w-72 sm:max-w-full">
          <TextInput value={text} onValueChange={onText} width="full" />
        </FieldLabel>
      </div>
      <span aria-live="polite" className={searching ? "mt-4 block h-6 text-[15px] text-ink-muted" : "sr-only"}>
        {total !== undefined && (total === 0 ? `No name has "${q.trim()}".` : plural(total, "name", "names"))}
      </span>
      {searching ? (
        index && <SearchResults index={index} q={q} />
      ) : (
        <ul aria-label="Types" className="mt-5 max-w-[40rem] border-t border-rule-strong">
          {CARD_TYPES.map((type) => {
            const counts = index?.counts(type.word);
            return (
              <li
                key={type.word}
                className="relative border-b border-rule px-1 py-3 hover:bg-panel has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-info"
              >
                <div className="flex items-baseline gap-3">
                  <h2 className="text-[25px] leading-tight font-[560]">
                    {/* The link covers the card, so a click anywhere on it opens the list; its text is the name alone. */}
                    <Link
                      to={`/compendium/${type.word}`}
                      className="text-ink no-underline after:absolute after:inset-0 hover:underline focus-visible:outline-none"
                    >
                      {type.name}
                    </Link>
                  </h2>
                  {/* The leader: the dotted line from the name to the total, as in the contents of a book. */}
                  <span aria-hidden className="mb-1 min-w-6 flex-1 self-end border-b-2 border-dotted border-rule-strong" />
                  <span className="text-[25px] leading-tight tabular-nums">{counts && counts.srd + counts.homebrew}</span>
                </div>
                <p className="mt-0.5 flex h-5 justify-end gap-3 font-sans text-[12.5px] text-ink-muted">
                  {counts && (
                    <>
                      <span>{counts.srd} SRD</span>
                      {/* No "0 homebrew": the count shows only when there is homebrew (ORC-407). The line keeps its height. */}
                      {counts.homebrew > 0 && <span>{counts.homebrew} homebrew</span>}
                    </>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-10 max-w-[80ch] text-sm text-ink-muted [overflow-wrap:anywhere]">
        This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at{" "}
        <a href={SRD_URL} className="underline">
          {breakable(SRD_URL)}
        </a>
        . The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at{" "}
        <a href={LICENSE_URL} className="underline">
          {breakable(LICENSE_URL)}
        </a>
        . Alchemy 5e modified this material: it changed the form of the text.
      </p>
    </>
  );
}
