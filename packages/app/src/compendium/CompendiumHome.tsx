// The first page of the Compendium (ORC-391, docs/design/compendium.md "The first page" and "The credit line").

import { Fragment } from "react";
import { Link } from "react-router";
import { useIndex } from "./Compendium.tsx";
import { PAGE_TITLE } from "./entry-parts.tsx";
import { CARD_TYPES } from "./index.ts";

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

/**
 * `/compendium`: the types that have a card, in the order of CARD_TYPES, with the counts of each, then the credit line of the
 * SRD. A card is one link with the name of the type as its text. The counts have their place before the index is there,
 * so the page does not move when they come.
 */
export function CompendiumHome() {
  const index = useIndex();
  return (
    <>
      <h1 className={PAGE_TITLE}>Compendium</h1>
      <div className="mt-4 @container">
        <ul aria-label="Types" className="grid grid-cols-1 gap-3 @min-[480px]:grid-cols-2 @min-[720px]:grid-cols-3">
          {CARD_TYPES.map((type) => {
            const counts = index?.counts(type.word);
            return (
              <li
                key={type.word}
                className="relative grid gap-1 border border-rule-strong bg-paper-raised px-4 pt-3 pb-3.5 hover:bg-panel has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-info"
              >
                <h2 className="text-[19px] leading-tight font-[560]">
                  {/* The link covers the card, so a click anywhere on it opens the list; its text is the name alone. */}
                  <Link
                    to={`/compendium/${type.word}`}
                    className="text-ink no-underline after:absolute after:inset-0 hover:underline focus-visible:outline-none"
                  >
                    {type.name}
                  </Link>
                </h2>
                <p className="flex h-6 gap-4 text-[15px] text-ink-muted">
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
      </div>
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
