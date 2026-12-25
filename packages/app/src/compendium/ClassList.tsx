// The class list (ORC-397, docs/design/compendium.md "The class list"): a grid of cards in the list frame.

import { tag } from "@orc-alchemy/engine/2014/stored";
import { PixelIcon } from "@orc-alchemy/ui";
import { Link, useLocation } from "react-router";
import { classIcon } from "../components/class-icons.ts";
import { SRD_CLASS_DESCRIPTIONS } from "../engine/class-detail.ts";
import type { FromList } from "./Entry.tsx";
import type { CompendiumIndex, CompendiumItem, CompendiumType } from "./index.ts";
import { ListFrame } from "./ListFrame.tsx";
import { entryPath, itemId, sortItems, sourceName } from "./list.ts";

const BY_NAME = { column: "name", reverse: false };

/** The sentence of a card: the sentence of the builder for an SRD class, and the first sentence of the `help` of a pack class. */
function sentenceOf(item: CompendiumItem): string | undefined {
  if (item.source === "SRD") return SRD_CLASS_DESCRIPTIONS[item.key];
  const help = item.record?.[tag("help")];
  return typeof help === "string" ? (/^.*?[.!?](?=\s|$)/s.exec(help.trim())?.[0] ?? help.trim()) : undefined;
}

/**
 * `/compendium/classes`: a card for each class, in the order of the names, with the SRD class first for one name. A
 * card shows the class icon, the name, one sentence and the source, and the whole card is a link to the entry. A pack
 * class has no icon and can have no sentence: the places stay, so the names are in a line and the card keeps its
 * height. The cards are in one column in a narrow box.
 */
export function ClassList({ type, index }: { type: CompendiumType; index: CompendiumIndex | undefined }) {
  const { pathname, search } = useLocation();
  const from: FromList = { list: pathname + search };
  return (
    <ListFrame type={type} index={index}>
      {(rows) => (
        <div className="@container">
          <ul aria-label={type.name} className="grid grid-cols-1 gap-3 @min-[560px]:grid-cols-2 @min-[840px]:grid-cols-3">
            {sortItems(rows, BY_NAME, (item) => item.name).map((item) => {
              const icon = item.source === "SRD" ? classIcon(item.key) : undefined;
              return (
                <li
                  key={itemId(item)}
                  className="relative grid grid-cols-[32px_1fr] gap-x-3 border border-rule-strong bg-paper-raised px-4 pt-3 pb-3.5 hover:bg-panel has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-info"
                >
                  {icon ? <PixelIcon name={icon} className="me-0 size-8" /> : <span />}
                  <div className="grid min-w-0 gap-1">
                    <h2 className="text-[19px] leading-tight font-[560]">
                      {/* The link covers the card, so a click anywhere on it opens the entry; its text is the name alone. */}
                      <Link
                        to={entryPath(item)}
                        state={from}
                        className="text-ink no-underline after:absolute after:inset-0 hover:underline focus-visible:outline-none"
                      >
                        {item.name}
                      </Link>
                    </h2>
                    <p className="min-h-[2lh] text-[15px]">{sentenceOf(item)}</p>
                    <p className="font-sans text-[12.5px] text-ink-muted">{sourceName(item.source)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </ListFrame>
  );
}
