// The box "Features & traits" of the character sheet (ORC-472, docs/design/features-and-traits.md "The tabs" and
// "Groups"): the tab row at the top, then the panel of the open tab. The All tab has the five sections by type; a tab
// other than All has the resource groups, the pick groups and the plain entries of features/tabs.ts, with type marks.
// Each entry, group and option closes (ORC-473, "Closed entries"), and on a wide sheet the list scrolls between the tab
// row and the footer ("The box"). The tabs have the order of the organization of the character, and the Organize mode
// moves their items and options (ORC-474, "The Organize mode").
import { Button, FramedBox, GroupPart, ResourceGroup, ResourceOption, TabRow, tabRowOpenId, UseBubble } from "@orc-alchemy/ui";
import { useId, useMemo, useRef, useState } from "react";
import type { Edition } from "../engine/edition.ts";
import type { Organization } from "../engine/organization.ts";
import type { Sheet, SheetFeature, SheetPlay } from "../engine/sheet.ts";
import { recoveryTag } from "../engine/sheet-features.ts";
import { allRowIds, type Closer, openProps, useClosed } from "../features/closing.ts";
import { organizedTab } from "../features/organize.ts";
import { type AppTab, allSections, appTabs, shortName, type TabItem } from "../features/tabs.ts";
import { storedFeaturesTab, storeFeaturesTab } from "../state/features-tab.ts";
import { bubbleUses, EntrySection, Features, typeMark } from "./EntrySection.tsx";
import { OrganizeList, organizeHint, useOrganizeMode } from "./OrganizeList.tsx";
import { type Costs, optionCost, ResourceSection, resourceBubbleProps } from "./ResourceEntries.tsx";

/** The name of the box. It is also the name of its tab list. */
const BOX = "Features & traits";

type OnUses = SheetPlay["onUses"];

/** The organization of a character with no change: the layout of the app. */
const APP_LAYOUT: Organization = {};

/** What an item of a tab needs: the spent uses, the cost buttons, the open state and the stuck headings. */
type ItemProps = { onUses?: OnUses; costs: Costs; closer: Closer; sticky: boolean };

/** True when the box has something to show: a resource or an entry. A sheet with neither has no box. */
export function hasFeatures(sheet: Sheet): boolean {
  const { resources, sections } = allSections(sheet);
  return resources.length > 0 || sections.some(([, items]) => items.length > 0);
}

/**
 * The box "Features & traits". `characterId`: the id of the stored character. With it, the open tab is kept in
 * localStorage by the id (state/features-tab.ts), and the sheet opens on it again; a stored tab that does not show
 * opens All. Without it, as in the builder preview and the 2024 sheet, the open tab is in React state only. A click on
 * a tab does not change the character record. `edition`: a 2024 sheet has the tab Species, and no group. With
 * `play`, the use bubbles change the spent uses and the options have their cost buttons.
 *
 * The closed entries (ORC-473): with `play.onClosed`, the closed ids are in the record (`play.closed`), and the footer
 * has Close all and Open all. Without it, the chevrons change the view only, and the box has no footer. `scrolls`: the
 * box is at most the height of the window (400px at the least), the list scrolls between the tab row and the footer,
 * and the heading of a group or a section sticks at the top of the list. The phone layout leaves it out.
 *
 * The organization (ORC-474): with `play.onOrganization`, the footer has Organize at its start. It starts the Organize
 * mode, which is in React state only: a status line under the tab row, short rows that move (OrganizeList.tsx), and
 * Done at the end of the footer. Each move writes `play.organization` at once.
 */
export function FeaturesBox({
  sheet,
  edition,
  characterId,
  play,
  scrolls = false,
}: {
  sheet: Sheet;
  edition: Edition;
  characterId?: string;
  play?: SheetPlay;
  scrolls?: boolean;
}) {
  const all = useMemo(() => allSections(sheet), [sheet]);
  // An app tab with a saved order shows it, in play and in the Organize mode (ORC-474); the All tab keeps the app order.
  const organization = play?.organization ?? APP_LAYOUT;
  const tabs = useMemo(() => appTabs(sheet, edition).map((tab) => organizedTab(tab, organization)), [sheet, edition, organization]);
  const [chosen, setChosen] = useState(() => (characterId === undefined ? undefined : storedFeaturesTab(characterId)) ?? "all");
  const open: AppTab = tabs.find((tab) => tab.id === chosen) ?? tabs[0];
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const costs: Costs = { resources: sheet.resources, slots: sheet.spellcasting, onCost: play?.onCost };
  const onUses = play?.onUses;

  // The closed ids: in the record with play.onClosed, else in React state.
  const { closer, ids: closedList, write: writeClosed } = useClosed(play);
  const save = play?.onClosed;
  const closeAll = () => writeClosed([...new Set([...closedList, ...allRowIds(all, tabs)])]);

  // The Organize mode (ORC-474): local, not saved, so the sheet always opens in play. `said` is the text of the last move.
  const { organizing, said, setSaid, toggle, organizeButton, doneButton } = useOrganizeMode();
  const onOrganization = play?.onOrganization;
  const footer = organizing ? (
    <span className="flex gap-3 font-sans text-[11px] font-medium">
      <Button ref={doneButton} variant="solid" size="small" onClick={toggle}>
        Done
      </Button>
    </span>
  ) : (
    save && (
      <span className="flex gap-3 font-sans text-[11px] font-medium">
        <Button variant="link" onClick={closeAll}>
          Close all
        </Button>
        <Button variant="link" onClick={() => writeClosed([])}>
          Open all
        </Button>
      </span>
    )
  );
  // The start of the footer: Organize in play. In the mode it has room for the controls of the tabs (ORC-475).
  const lead =
    onOrganization && !organizing ? (
      <span className="flex gap-3 font-sans text-[11px] font-medium">
        <Button ref={organizeButton} variant="link" onClick={toggle}>
          Organize
        </Button>
      </span>
    ) : undefined;

  const change = (id: string) => {
    setChosen(id);
    setSaid("");
    if (characterId !== undefined) storeFeaturesTab(characterId, id);
    // A change of the tab puts the list at its start: the top of the list, and the tab row in view.
    if (panel.current) panel.current.scrollTop = 0;
    if (row.current && row.current.getBoundingClientRect().top < 0) row.current.scrollIntoView?.({ block: "nearest" });
  };

  return (
    <FramedBox label={BOX} action={footer || undefined} lead={lead} className={scrolls ? "flex max-h-[max(100dvh,400px)] flex-col gap-1.5" : undefined}>
      <div ref={row} className={scrolls ? "flex min-h-0 flex-col gap-2.5" : "grid gap-2.5"}>
        <TabRow label={BOX} tabs={tabs} value={open.id} onChange={change} panelId={panelId} />
        {organizing && (
          <p role="status" className="m-0 flex min-h-9 items-center rounded bg-panel px-2 py-1 font-sans text-[12.5px] leading-snug">
            {said || organizeHint(open)}
          </p>
        )}
        <div
          ref={panel}
          id={panelId}
          role="tabpanel"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a tab panel takes the focus after its tab, as the ARIA tabs pattern says.
          tabIndex={0}
          aria-labelledby={tabRowOpenId(panelId)}
          className={scrolls ? "-mx-1 min-h-0 min-w-0 overflow-y-auto px-1 pb-0.5" : "min-w-0"}
        >
          {organizing && onOrganization ? (
            // In the mode the All tab has no rows: the status line says that it keeps the order of the app.
            open.id !== "all" && <OrganizeList tab={open} organization={organization} onChange={onOrganization} onSaid={setSaid} />
          ) : open.id === "all" ? (
            <div className="grid gap-4">
              {all.resources.length > 0 && <ResourceSection entries={all.resources} onUses={onUses} closer={closer} sticky={scrolls} />}
              {all.sections.map(
                ([section, items]) =>
                  items.length > 0 && (
                    <EntrySection key={section} section={section} items={items} onUses={onUses} closer={closer} sticky={scrolls} {...costs} />
                  ),
              )}
            </div>
          ) : (
            <div className="grid gap-2.5 text-[14.5px]">
              {open.items.map((item) => (
                <Item key={item.kind === "entry" ? item.feature.id : item.id} item={item} onUses={onUses} costs={costs} closer={closer} sticky={scrolls} />
              ))}
            </div>
          )}
        </div>
      </div>
    </FramedBox>
  );
}

/**
 * An item of a tab other than All. A resource group: the bubble of the count, then its options. A pick group: the
 * name of the selection, then its picks. A plain entry: its full name and its type mark. A group closes by its id, and
 * its heading sticks with `sticky`.
 */
function Item({ item, ...props }: { item: TabItem } & ItemProps) {
  const { onUses, costs, closer, sticky } = props;
  if (item.kind === "entry") return <Features items={[item.feature]} onUses={onUses} marks form="tab" closer={closer} {...costs} />;
  if (item.kind === "pick") {
    return (
      <GroupPart heading={item.name} sticky={sticky} {...openProps(closer, item.id)}>
        {item.options.map((option) => (
          <GroupOption key={option.id} feature={option} group={item.name} {...props} />
        ))}
      </GroupPart>
    );
  }
  const group = item.entry.resource.name;
  return (
    <ResourceGroup
      {...resourceBubbleProps(item.entry, onUses)}
      {...openProps(closer, item.id)}
      sticky={sticky}
      options={item.options.map((option) => <GroupOption key={option.id} feature={option} group={group} {...props} />)}
    />
  );
}

/**
 * An option of a group: its short name, its type mark, its text and its cost button in the form of a class tab. An
 * option with uses of its own keeps its own bubble, with its circles after the name and the cost button under its tag.
 * It closes by its id to one line.
 */
function GroupOption({ feature, group, onUses, costs, closer }: { feature: SheetFeature; group: string } & ItemProps) {
  const name = shortName(feature.name, group);
  const mark = typeMark(feature.type);
  const cost = optionCost(feature, costs, "tab") ?? undefined;
  const closing = openProps(closer, feature.id);
  if (feature.uses) {
    return (
      <UseBubble title={name} mark={mark} tag={recoveryTag(feature.uses)} action={cost} {...bubbleUses(feature.id, feature.uses, onUses)} {...closing}>
        {feature.text}
      </UseBubble>
    );
  }
  return (
    <ResourceOption name={name} mark={mark} cost={cost} {...closing}>
      {feature.text}
    </ResourceOption>
  );
}
