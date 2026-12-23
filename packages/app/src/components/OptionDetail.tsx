// The detail of an option of the Background and Race steps (ORC-347, ORC-348, docs/design/character-builder.md "The
// list and the panel"), as the detail panel, the modal of a narrow page and the About modal show it: the name, the pack, the
// description, the facts in a definition list, and the feature. The rules of what it shows are in
// engine/origin-detail.ts. The detail of a class and of a subclass, which has the same parts, is in ClassDetail.tsx.

import type { ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useLoaded } from "../compendium/entry-parts.tsx";
import { blocksText, loadSrdText, srdTraitTexts } from "../compendium/srd-text.ts";
import { templateShape } from "../engine/builder.ts";
import { BACKGROUND_TYPE, SUBRACE_TYPE, tag, untag } from "../engine/content.ts";
import { CUSTOM_PACK, optionOrigin, packItemByOptionKey } from "../engine/custom.ts";
import { RACE_TYPE } from "../engine/custom-origin.ts";
import type { ContentType } from "../engine/engine.ts";
import {
  backgroundDetail,
  nameLookup,
  type OptionDetail,
  plainRecord,
  raceDetail,
  type SubraceRecordOf,
  type SubraceRow,
  srdBackgrounds,
  srdItemNames,
  srdRaces,
  subraceDetail,
  type TraitTextOf,
} from "../engine/origin-detail.ts";
import { proficiencyNames } from "../engine/proficiencies.ts";
import { raceDetailGives } from "../engine/race-gives.ts";
import { soleSubrace, templateRace } from "../engine/race-step.ts";
import { useBuilderCharacter, useBuiltCharacter } from "../state/builder-character.tsx";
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

/** The SRD lists that the panel reads, once they load: the SRD backgrounds and races, and the names of the items. */
type Lists = { backgrounds: Record<string, unknown>[]; races: Record<string, unknown>[]; items: Map<string, string> };
let loaded: Lists | null = null;

/** The SRD lists, once they load (null before). They load once for the app. */
function useSrdLists(): Lists | null {
  const [lists, setLists] = useState(loaded);
  useEffect(() => {
    if (lists !== null) return;
    let live = true;
    Promise.all([srdBackgrounds(), srdRaces(), srdItemNames()])
      .then(([backgrounds, races, items]) => {
        loaded = { backgrounds, races, items };
        if (live) setLists(loaded);
      })
      // Offline, a pack option still shows its text, with the names of the keys.
      .catch(() => live && setLists({ backgrounds: [], races: [], items: new Map() }));
    return () => {
      live = false;
    };
  }, [lists]);
  return lists;
}

/**
 * The plain record of the option of the content type with the key: its item in a pack or in the character's custom
 * content, or else its record in the SRD list. Undefined for a key with no record, such as the engine's "Custom" option.
 */
export function useRecord(contentType: ContentType, key: string, srd?: Record<string, unknown>[]): Record<string, unknown> | undefined {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const origin = optionOrigin(homebrew, custom, contentType, key);
  return origin.from === "built-in" ? srd?.find((r) => r.key === key) : (plainRecord(origin.item) as Record<string, unknown>);
}

/**
 * The detail of the background with the key: from its item in a pack or in the character's custom content, or from
 * the SRD list. Null while the SRD lists load, and for a key with no record, such as the engine's "Custom" option.
 */
export function useBackgroundDetail(key: string): OptionDetail | null {
  const { content } = useBuiltCharacter();
  const lists = useSrdLists();
  const names = useMemo(() => proficiencyNames(templateShape(content)), [content]);
  const record = useRecord(BACKGROUND_TYPE, key, lists?.backgrounds);
  if (lists === null) return null;
  return record ? backgroundDetail(record, nameLookup(names, lists.items)) : null;
}

/** The function that gives the record of a pack subrace by its option key (raceDetail, subraceDetail), without the Transit marks. */
function useSubraceRecordOf(raceKey: string): SubraceRecordOf {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  // The engine's race list has no traits for most SRD subraces: the SRD text of the Compendium has them.
  const { value: srdText } = useLoaded("races", () => loadSrdText("races"));
  return (subrace, name) => {
    const item = packItemByOptionKey(homebrew, SUBRACE_TYPE, subrace, (i) => untag(i[tag("race")]) === raceKey);
    if (item) return plainRecord(item) as Record<string, unknown>;
    const srd = srdText?.find((race) => race.key === raceKey)?.subraces.find((s) => s.name === name);
    return srd && { traits: srd.traits.map((trait) => ({ name: trait.name, description: blocksText(trait.text) })) };
  };
}

/**
 * The detail of the race with the key (ORC-348, ORC-355): from its record, as useBackgroundDetail finds it, its option
 * of the template, which has its choices and its subraces, and what the engine gives the race (raceDetailGives, made
 * once for each race and content). The subrace table reads a pack subrace from its pack (ORC-435). Null while the SRD
 * lists load, and for a key with no record.
 */
export function useRaceDetail(key: string): OptionDetail | null {
  const { content } = useBuiltCharacter();
  const lists = useSrdLists();
  const option = useMemo(() => templateRace(key, content), [content, key]);
  const names = useMemo(() => proficiencyNames(templateShape(content)), [content]);
  const record = useRecord(RACE_TYPE, key, lists?.races);
  const subraceRecordOf = useSubraceRecordOf(key);
  const srdText = useSrdTraitText(key, soleSubrace(option)?.name);
  const hasRecord = record !== undefined;
  const gives = useMemo(() => (hasRecord ? raceDetailGives(key, content) : undefined), [hasRecord, key, content]);
  // The panel waits for the SRD text too, so that the text of a trait does not change under the player's eyes.
  if (lists === null || srdText === null) return null;
  return record ? raceDetail(record, option, { engine: gives, nameOf: nameLookup(names, lists.items), subraceRecordOf, srdText }) : null;
}

/**
 * The SRD text of the Compendium for the traits of a built-in race and its one subrace (ORC-503), by the name of the
 * trait, with Darkvision from the darkvision fact. `subrace` is the name of the one subrace of the race. null while the text of a built-in race loads; undefined for a pack
 * race, for a race that the SRD text does not have, and when the text cannot load (offline): then the traits keep the
 * text of the record and of the engine.
 */
function useSrdTraitText(key: string, subrace: string | undefined): TraitTextOf | null | undefined {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const builtIn = optionOrigin(homebrew, custom, RACE_TYPE, key).from === "built-in";
  const { value: srdText, failed } = useLoaded(builtIn ? "races" : undefined, () => loadSrdText("races"));
  const waiting = builtIn && srdText === undefined && !failed;
  return useMemo(() => {
    if (waiting) return null;
    const race = builtIn ? srdText?.find((r) => r.key === key) : undefined;
    if (race === undefined) return undefined;
    return srdTraitTexts(race, subrace);
  }, [waiting, builtIn, srdText, key, subrace]);
}

/**
 * The full text of the subrace with the key of the race with the key (ORC-435, subraceDetail). Null while the SRD lists
 * load, and for a race with no record or a key that is not one of its subraces.
 */
export function useSubraceDetail(raceKey: string, subraceKey: string): OptionDetail | null {
  const { content } = useBuiltCharacter();
  const lists = useSrdLists();
  const option = useMemo(() => templateRace(raceKey, content), [content, raceKey]);
  const record = useRecord(RACE_TYPE, raceKey, lists?.races);
  const subraceRecordOf = useSubraceRecordOf(raceKey);
  if (lists === null || record === undefined) return null;
  return subraceDetail(option, record, subraceKey, subraceRecordOf);
}

/**
 * The detail of an option: its name as a heading (in the panel only: the title of a modal names it), the pack as
 * "From {pack}", the description, the facts as a definition list, and the traits, each with its name in bold. The
 * children show after them, such as the second paragraph of the Custom Origin row. `icon` shows at the left of the
 * description, such as the icon of a class.
 */
export function OptionDetailView({
  name,
  pack,
  detail,
  place,
  icon,
  children,
}: {
  name: string;
  pack?: string;
  detail: OptionDetail | null;
  place: ListPanelPlace;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-2.5">
      {(place === "panel" || pack) && (
        <div>
          {place === "panel" && <h4 className="text-[24px] leading-tight font-semibold">{name}</h4>}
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
  return <OptionDetailView name={name} pack={pack} detail={useBackgroundDetail(optionKey)} place={place} />;
}

/**
 * The full text of the picked subrace, below the Subrace cards of the race block (ORC-435): the detail of the subrace
 * without its name, which its card shows. Nothing while the SRD lists load, or for a subrace with nothing to show.
 */
export function SubraceText({ raceKey, subraceKey }: { raceKey: string; subraceKey: string }) {
  const detail = useSubraceDetail(raceKey, subraceKey);
  if (detail === null || (detail.description === "" && detail.facts.length === 0 && detail.traits.length === 0)) return null;
  return (
    <div data-subrace-text="" className="pt-1">
      <OptionDetailView name="" detail={detail} place="modal" />
    </div>
  );
}

/** The detail of the race option with the key and the name (ORC-348). */
export function RaceDetail({ optionKey, name, pack, place }: DetailProps) {
  return <OptionDetailView name={name} pack={pack} detail={useRaceDetail(optionKey)} place={place} />;
}
