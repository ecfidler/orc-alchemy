// The detail of an option of the Background and Race steps (ORC-347, ORC-348, docs/design/character-builder.md "The
// list and the panel"), as the detail panel, the modal of a narrow page and the About modal show it: the name, the pack, the
// description, the facts in a definition list, and the feature. The rules of what it shows are in
// engine/origin-detail.ts. The detail of a class and of a subclass, which has the same parts, is in ClassDetail.tsx.

import type { ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, useMemo } from "react";
import { optionsOf } from "../engine/character-2014.ts";
import { CUSTOM_PACK, optionOrigin } from "../engine/custom.ts";
import type { ContentType, StoredMap } from "../engine/engine-2014.ts";
import { backgroundDetail, type OptionDetail, plainRecord, raceDetail, type SubraceRow, subraceDetail } from "../engine/origin-detail.ts";
import { useBuilderCharacter, useBuilderContent } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";

/**
 * The function that gives the pack of an option of the content type by its key: the name of its content pack, the
 * name of the character's custom content for a copy, or undefined for an SRD option.
 */
export function useOptionPack(contentType: ContentType): (key: string) => string | undefined {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  return (key) => {
    const origin = optionOrigin(homebrew, custom, contentType, key);
    return origin.from === "pack" ? origin.pack : origin.from === "custom" ? CUSTOM_PACK : undefined;
  };
}

/**
 * The record of a pack option or of the character's custom copy with the key, as it is stored, without its Transit marks.
 * Undefined for an SRD option.
 */
export function useRecord(contentType: ContentType, key: string): StoredMap | undefined {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const origin = optionOrigin(homebrew, custom, contentType, key);
  return origin.from === "built-in" ? undefined : (plainRecord(origin.item) as StoredMap);
}

/**
 * The detail of an option: its name as a heading (in the panel only: the title of a modal names it), the pack as
 * "From {pack}", the description, the facts as a definition list, and the traits, each with its name in bold. The
 * children show after them, such as the text of a feat. `icon` shows at the left of the
 * description, such as the icon of a class. `headingLevel` is the level of the name.
 */
export function OptionDetailView({
  name,
  pack,
  detail,
  place,
  icon,
  headingLevel = 4,
  children,
}: {
  name: string;
  pack?: string;
  detail: OptionDetail | null;
  place: ListPanelPlace;
  icon?: ReactNode;
  headingLevel?: 4 | 6;
  children?: ReactNode;
}) {
  const Name = `h${headingLevel}` as const;
  return (
    <div className="space-y-2.5">
      {(place === "panel" || pack) && (
        <div>
          {place === "panel" && <Name className="text-[24px] leading-tight font-semibold">{name}</Name>}
          {pack && <p className="mt-0.5 font-sans text-[12px] text-ink-muted">From {pack}</p>}
        </div>
      )}
      {icon ? (
        <div className="flex items-center gap-2.5">
          {icon}
          {detail?.description && <p className="text-[16px]">{detail.description}</p>}
        </div>
      ) : (
        detail?.description && <p className="text-[16px]">{detail.description}</p>
      )}
      {detail && detail.facts.length > 0 && (
        <dl className="grid grid-cols-[104px_minmax(0,1fr)] gap-x-2.5 gap-y-0.5 text-[15px]">
          {detail.facts.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="pt-1 font-sans text-[11px] tracking-[0.06em] text-ink-muted uppercase">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {detail?.subraces && <SubraceTable rows={detail.subraces} />}
      {detail && detail.traits.length > 0 && (
        <ul className="border-b border-rule">
          {detail.traits.map(({ name: trait, text }, i) => (
            <li key={`${i}:${trait}`} className="border-t border-rule py-1.5 text-[15.5px]">
              <b className="font-sans text-[13.5px] font-bold">{trait}.</b> {text}
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}

/**
 * The subrace table of a race with more than one subrace (ORC-435): the title "Subraces", and the column headings
 * "Subrace", "Ability scores" and "Traits". A column that no row has a value for does not show, as for the SRD Human,
 * whose subraces give nothing of their own. A cell with nothing to show has a dash.
 */
function SubraceTable({ rows }: { rows: SubraceRow[] }) {
  const columns = (
    [
      ["Ability scores", (row: SubraceRow) => row.abilities],
      ["Traits", (row: SubraceRow) => row.traits],
    ] as const
  ).filter(([, of]) => rows.some((row) => of(row).length > 0));
  return (
    <table className="w-full border-collapse text-left">
      <caption className="pb-1 text-left font-sans text-[11px] tracking-[0.06em] text-ink-muted uppercase">Subraces</caption>
      <thead>
        <tr className="font-sans text-[12.5px] font-bold">
          <th scope="col" className="pr-2.5 pb-1 font-bold">
            Subrace
          </th>
          {columns.map(([heading]) => (
            <th key={heading} scope="col" className="pr-2.5 pb-1 font-bold last:pr-0">
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-t border-rule align-top text-[15px]">
            <th scope="row" className="py-1 pr-2.5 font-sans text-[13.5px] font-bold">
              {row.name}
            </th>
            {columns.map(([heading, of]) => (
              <td key={heading} className="py-1 pr-2.5 last:pr-0">
                {of(row).length > 0 ? of(row).join(", ") : "—"}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What the detail of an option of a main pick takes: the key and the name of the option, its pack, and the place. */
export interface DetailProps {
  optionKey: string;
  name: string;
  pack?: string;
  place: ListPanelPlace;
}

/** The detail of the background option with the key and the name. */
export function BackgroundDetail({ optionKey, name, pack, place }: DetailProps) {
  const content = useBuilderContent();
  const detail = useMemo(() => backgroundDetail(optionKey, optionsOf(content)), [optionKey, content]);
  return <OptionDetailView name={name} pack={pack} detail={detail} place={place} />;
}

/**
 * The full text of the picked subrace, below the Subrace cards of the race block (ORC-435): the detail of the subrace
 * without its name, which its card shows. Nothing for a subrace with nothing to show.
 */
export function SubraceText({ raceKey, subraceKey }: { raceKey: string; subraceKey: string }) {
  const content = useBuilderContent();
  const detail = useMemo(() => subraceDetail(raceKey, subraceKey, optionsOf(content)), [raceKey, subraceKey, content]);
  if (detail === null || (detail.description === "" && detail.facts.length === 0 && detail.traits.length === 0)) return null;
  return (
    <div data-subrace-text="" className="pt-1">
      <OptionDetailView name="" detail={detail} place="modal" />
    </div>
  );
}

/** The detail of the race option with the key and the name (ORC-348). */
export function RaceDetail({ optionKey, name, pack, place }: DetailProps) {
  const content = useBuilderContent();
  const detail = useMemo(() => raceDetail(optionKey, optionsOf(content)), [optionKey, content]);
  return <OptionDetailView name={name} pack={pack} detail={detail} place={place} />;
}
