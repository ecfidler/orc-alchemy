// The box "Features & traits" of the character sheet (ORC-472, docs/design/features-and-traits.md "The tabs" and
// "Groups"): the tab row at the top, then the panel of the open tab. The All tab has the five sections by type; a tab
// other than All has the resource groups, the pick groups and the plain entries of features/tabs.ts, with type marks.
import { FramedBox, GroupPart, ResourceGroup, ResourceOption, TabRow, tabRowOpenId, UseBubble } from "@orc-alchemy/ui";
import { useId, useMemo, useRef, useState } from "react";
import type { Edition } from "../engine/edition.ts";
import type { Sheet, SheetFeature, SheetPlay } from "../engine/sheet.ts";
import { recoveryTag } from "../engine/sheet-features.ts";
import { type AppTab, allSections, appTabs, shortName, type TabItem } from "../features/tabs.ts";
import { storedFeaturesTab, storeFeaturesTab } from "../state/features-tab.ts";
import { bubbleUses, EntrySection, Features, typeMark } from "./EntrySection.tsx";
import { type Costs, optionCost, ResourceSection, resourceBubbleProps } from "./ResourceEntries.tsx";

/** The name of the box. It is also the name of its tab list. */
const BOX = "Features & traits";

type OnUses = SheetPlay["onUses"];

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
 */
export function FeaturesBox({ sheet, edition, characterId, play }: { sheet: Sheet; edition: Edition; characterId?: string; play?: SheetPlay }) {
  const all = useMemo(() => allSections(sheet), [sheet]);
  const tabs = useMemo(() => appTabs(sheet, edition), [sheet, edition]);
  const [chosen, setChosen] = useState(() => (characterId === undefined ? undefined : storedFeaturesTab(characterId)) ?? "all");
  const open: AppTab = tabs.find((tab) => tab.id === chosen) ?? tabs[0];
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const costs: Costs = { resources: sheet.resources, slots: sheet.spellcasting, onCost: play?.onCost };
  const onUses = play?.onUses;

  const change = (id: string) => {
    setChosen(id);
    if (characterId !== undefined) storeFeaturesTab(characterId, id);
    // A change of the tab puts the list at its start: the top of the list, and the tab row in view.
    if (panel.current) panel.current.scrollTop = 0;
    if (row.current && row.current.getBoundingClientRect().top < 0) row.current.scrollIntoView?.({ block: "nearest" });
  };

  return (
    <FramedBox label={BOX}>
      <div ref={row} className="grid gap-2.5">
        <TabRow label={BOX} tabs={tabs} value={open.id} onChange={change} panelId={panelId} />
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a tab panel takes the focus after its tab, as the ARIA tabs pattern says. */}
        <div ref={panel} id={panelId} role="tabpanel" tabIndex={0} aria-labelledby={tabRowOpenId(panelId)} className="min-w-0">
          {open.id === "all" ? (
            <div className="grid gap-4">
              {all.resources.length > 0 && <ResourceSection entries={all.resources} onUses={onUses} />}
              {all.sections.map(
                ([section, items]) => items.length > 0 && <EntrySection key={section} section={section} items={items} onUses={onUses} {...costs} />,
              )}
            </div>
          ) : (
            <div className="grid gap-2.5 text-[14.5px]">
              {open.items.map((item) => (
                <Item key={item.kind === "entry" ? item.feature.id : item.id} item={item} onUses={onUses} costs={costs} />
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
 * name of the selection, then its picks. A plain entry: its full name and its type mark.
 */
function Item({ item, onUses, costs }: { item: TabItem; onUses?: OnUses; costs: Costs }) {
  if (item.kind === "entry") return <Features items={[item.feature]} onUses={onUses} marks form="tab" {...costs} />;
  if (item.kind === "pick") {
    return (
      <GroupPart heading={item.name}>
        {item.options.map((option) => (
          <GroupOption key={option.id} feature={option} group={item.name} onUses={onUses} costs={costs} />
        ))}
      </GroupPart>
    );
  }
  const group = item.entry.resource.name;
  return (
    <ResourceGroup
      {...resourceBubbleProps(item.entry, onUses)}
      options={item.options.map((option) => <GroupOption key={option.id} feature={option} group={group} onUses={onUses} costs={costs} />)}
    />
  );
}

/**
 * An option of a group: its short name, its type mark, its text and its cost button in the form of a class tab. An
 * option with uses of its own keeps its own bubble, with its circles after the name and the cost button under its tag.
 */
function GroupOption({ feature, group, onUses, costs }: { feature: SheetFeature; group: string; onUses?: OnUses; costs: Costs }) {
  const name = shortName(feature.name, group);
  const mark = typeMark(feature.type);
  const cost = optionCost(feature, costs, "tab") ?? undefined;
  if (feature.uses) {
    return (
      <UseBubble title={name} mark={mark} tag={recoveryTag(feature.uses)} action={cost} {...bubbleUses(feature.id, feature.uses, onUses)}>
        {feature.text}
      </UseBubble>
    );
  }
  return (
    <ResourceOption name={name} mark={mark} cost={cost}>
      {feature.text}
    </ResourceOption>
  );
}
