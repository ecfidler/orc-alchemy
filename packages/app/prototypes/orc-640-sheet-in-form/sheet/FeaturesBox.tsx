// PROTOTYPE (ORC-640), throwaway: a copy of src/components/FeaturesBox.tsx with the parts for a form.
// The box "Features & traits" of the character sheet (ORC-472, docs/design/features-and-traits.md "The tabs" and
// "Groups"): the tab row at the top, then the panel of the open tab. The All tab has its six sections; a tab other
// than All has the resource groups, the pick groups, the item rows (ItemRows.tsx) and the plain entries of
// features/tabs.ts, with type marks.
// Each entry, group and option closes (ORC-473, "Closed entries"), and on a wide sheet the list scrolls between the tab
// row and the footer ("The box"). The tabs have the order of the organization of the character, and the Organize mode
// moves their items and options (ORC-474, "The Organize mode"). The row has the order, the hidden tabs and the user tabs
// of the organization, and the mode has the controls of the tabs (ORC-475, TabControls.tsx).
import { Button, FactLine, FramedBox, GroupPart, ResourceGroup, ResourceOption, TabRow, tabRowOpenId, UseBubble, useHeightVar } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useId, useMemo, useRef } from "react";
import { bubbleUses, EntrySection, Features, typeMark } from "../../../src/components/EntrySection.tsx";
import { FooterLinks, NoEntries } from "../../../src/components/FeaturesParts.tsx";
import { SheetText } from "../../../src/components/LongText.tsx";
import { OrganizeList, organizeHint, useOrganizeMode } from "../../../src/components/OrganizeList.tsx";
import { type Costs, optionCost, ResourceSection, resourceBubbleProps } from "../../../src/components/ResourceEntries.tsx";
import { useTabControls } from "../../../src/components/TabControls.tsx";
import type { Edition } from "../../../src/engine/edition.ts";
import type { Organization } from "../../../src/engine/organization.ts";
import type { Sheet, SheetFeature } from "../../../src/engine/sheet.ts";
import { recoveryTag } from "../../../src/engine/sheet-features.ts";
import type { SheetPlay } from "../../../src/engine/sheet-play.ts";
import { allRowIds, type Closer, openProps, useClosed } from "../../../src/features/closing.ts";
import { organizedTab } from "../../../src/features/organize.ts";
import { allSections, appTabs, shortName, type TabItem } from "../../../src/features/tabs.ts";
import { orderedTabs, type SheetTab } from "../../../src/features/user-tabs.ts";
import { useStart } from "../../orc-639-wild-shape-popup/start.tsx";
import { FormTab } from "../FormTab.tsx";
import { useForm } from "../view.tsx";
import { type ItemRowControls, ItemRowView, ItemSection } from "./ItemRows.tsx";

/** The name of the box. It is also the name of its tab list. */
const BOX = "Features & traits";

type OnUses = SheetPlay["onUses"];

/**
 * The start of the box on a phone (ORC-481): the headings stick below the flag tabs of the sheet and the tab row, and
 * a change of the tab scrolls the start of the box to below the flag tabs.
 */
const PHONE_TOP = "grid gap-2.5 scroll-mt-[var(--ui-tabs-height,0px)] [--ui-sticky-top:calc(var(--ui-tabs-height,0px)+var(--features-row-height,0px))]";

/** The organization of a character with no change: the layout of the app. */
const APP_LAYOUT: Organization = {};

/** What an item of a tab needs: the spent uses, the cost buttons, the open state and the stuck headings. */
type ItemProps = { onUses?: OnUses; costs: Costs; closer: Closer; sticky?: boolean };

/** True when the box has something to show: a resource, the row of an item, or an entry. A sheet with none has no box. */
export function hasFeatures(sheet: Sheet): boolean {
  const { resources, sections } = allSections(sheet);
  return resources.length > 0 || (sheet.items?.length ?? 0) > 0 || sections.some(([, items]) => items.length > 0);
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
 * and the heading of a group or a section sticks at the top of the list. The phone layout leaves it out (ORC-481): the
 * page scrolls, the tab row sticks below the flag tabs of the sheet (`--ui-tabs-height`), the footer controls are a row
 * below the tab row, and a heading sticks below the two rows.
 *
 * The organization (ORC-474): with `play.onOrganization`, the footer has Organize at its start. It starts the Organize
 * mode, which is in React state only: a status line under the tab row, short rows that move (OrganizeList.tsx), and
 * Done at the end of the footer. Each move writes `play.organization` at once.
 *
 * `onOpenItem`: opens the Inventory with an item (ORC-562). The name of an item row is then a button.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype
export function FeaturesBox({
  sheet,
  edition,
  characterId: _characterId,
  play,
  scrolls = false,
  onOpenItem,
}: {
  sheet: Sheet;
  edition: Edition;
  characterId?: string;
  play?: SheetPlay;
  scrolls?: boolean;
  onOpenItem?: (identity: string) => void;
}) {
  const all = useMemo(() => allSections(sheet), [sheet]);
  // An app tab with a saved order shows it, in play and in the Organize mode (ORC-474); the All tab keeps the app order.
  const organization = play?.organization ?? APP_LAYOUT;
  const tabs = useMemo(() => appTabs(sheet, edition).map((tab) => organizedTab(tab, organization)), [sheet, edition, organization]);
  // The row (ORC-475): the order of the organization, with the user tabs, without the hidden app tabs.
  const ordered = useMemo(() => orderedTabs(tabs, organization), [tabs, organization]);
  const view = useForm();
  const mode = useOrganizeMode();
  // The tab of the form is right after All, also when the user has ordered the tabs. The Organize mode does not have it.
  const formLabel = view && !mode.organizing ? (view.looks.tab === "short" ? view.monster.name : view.name) : null;
  const row = useMemo(() => {
    const plain = ordered.filter((tab) => !tab.hidden);
    return formLabel === null ? plain : [plain[0]!, { id: "form", label: formLabel, items: [] } as SheetTab, ...plain.slice(1)];
  }, [ordered, formLabel]);
  const [chosen, setChosen] = useStart<string>("tab", "all");
  const open: SheetTab = row.find((tab) => tab.id === chosen) ?? row[0];
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const costs: Costs = { resources: sheet.resources, slots: sheet.spellcasting, onCost: play?.onCost };
  const onUses = play?.onUses;
  const itemControls: ItemRowControls = { onUses, onCost: play?.onCost, onUseItem: play?.onUseItem, onOpenItem };

  // The closed ids: in the record with play.onClosed, else in React state.
  const { closer, ids: closedList, write: writeClosed } = useClosed(play);
  const save = play?.onClosed;
  const closeAll = () => writeClosed([...new Set([...closedList, ...allRowIds(all, tabs)])]);

  // The Organize mode (ORC-474): local, not saved, so the sheet always opens in play. `said` is the text of the last move.
  const { organizing, said, setSaid, toggle, organizeButton, doneButton } = mode;
  const onOrganization = play?.onOrganization;
  const footer = organizing ? (
    <FooterLinks>
      <Button ref={doneButton} variant="solid" size="small" onClick={toggle}>
        Done
      </Button>
    </FooterLinks>
  ) : (
    save && (
      <FooterLinks>
        <Button variant="link" onClick={closeAll}>
          Close all
        </Button>
        <Button variant="link" onClick={() => writeClosed([])}>
          Open all
        </Button>
      </FooterLinks>
    )
  );
  const change = (id: string) => {
    setChosen(id);
    setSaid("");
    // A change of the tab puts the list at its start: the top of the list, and the tab row in view.
    if (panel.current) panel.current.scrollTop = 0;
    // On a phone the row sticks below the flag tabs: the scroll margin of the start is their height.
    const start = top.current;
    if (start && start.getBoundingClientRect().top < (Number.parseFloat(getComputedStyle(start).scrollMarginTop) || 0)) {
      start.scrollIntoView?.({ block: "start" });
    }
  };

  // The controls of the tabs in the mode (ORC-475): the plus, Add entries, Edit tabs and Reset, and their dialogs.
  const controls = useTabControls({ tabs: ordered, open, organization, onOrganization, organizing, said, setSaid, openTab: change });
  // The start of the footer: Organize in play, Edit tabs and Reset in the mode.
  const lead =
    onOrganization && !organizing ? (
      <FooterLinks>
        <Button ref={organizeButton} variant="link" onClick={toggle}>
          Organize
        </Button>
      </FooterLinks>
    ) : (
      controls.lead
    );

  // Polymorph, True Polymorph and Animal Shapes: the entries have no effect, and their uses still work.
  const noEffect = view !== null && !view.keeps;
  const muted = noEffect ? "form-muted" : undefined;
  return (
    <BoxFrame
      scrolls={scrolls}
      top={top}
      lead={lead}
      footer={footer || undefined}
      tabRow={
        <TabRow
          className={view?.looks.tab === "full" ? "form-tabs-full" : undefined}
          label={BOX}
          tabs={row}
          value={open.id}
          onChange={change}
          panelId={panelId}
          end={controls.plus}
        />
      }
      dialogs={controls.dialogs}
    >
      {organizing && (
        <div className="flex min-h-9 items-center gap-2 rounded bg-panel px-2 py-1 font-sans text-[12.5px] leading-snug">
          <p role="status" className="m-0 min-w-0 flex-1">
            {said || organizeHint(open)}
          </p>
          {controls.addEntries}
        </div>
      )}
      {/* The left padding holds the part of a lone chevron that is in the margin of its row (ORC-562); the list clips at its edge. */}
      <div
        ref={panel}
        id={panelId}
        role="tabpanel"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a tab panel takes the focus after its tab, as the ARIA tabs pattern says.
        tabIndex={0}
        aria-labelledby={tabRowOpenId(panelId)}
        className={scrolls ? "-mr-1 -ml-2 min-h-0 min-w-0 overflow-y-auto pr-1 pb-0.5 pl-2 outline-offset-0" : "min-w-0"}
      >
        {organizing && onOrganization ? (
          // In the mode the All tab has no rows: the status line says that it keeps the order of the app.
          open.id !== "all" && <OrganizeList tab={open} organization={organization} onChange={onOrganization} onSaid={setSaid} />
        ) : open.id === "form" ? (
          <FormTab />
        ) : open.id === "all" ? (
          <div className="grid gap-4">
            {noEffect && <NoEffect />}
            {all.resources.length > 0 && (
              <div className={muted}>
                <ResourceSection entries={all.resources} onUses={onUses} closer={closer} sticky />
              </div>
            )}
            {all.items.length > 0 && <ItemSection rows={all.items} controls={itemControls} closer={closer} sticky />}
            {all.sections.map(
              ([section, items]) =>
                items.length > 0 && (
                  <div key={section} className={muted}>
                    <EntrySection section={section} items={items} onUses={onUses} closer={closer} sticky {...costs} />
                  </div>
                ),
            )}
          </div>
        ) : open.items.length === 0 ? (
          <NoEntries />
        ) : (
          <div className="grid gap-2.5 text-[14.5px]">
            {noEffect && open.id !== "items" && <NoEffect />}
            {open.items.map((item) =>
              item.kind === "item" ? (
                <ItemRowView key={item.id} row={item} controls={itemControls} closer={closer} sticky />
              ) : (
                <div key={item.kind === "entry" ? item.feature.id : item.id} className={muted}>
                  <Item item={item} onUses={onUses} costs={costs} closer={closer} sticky />
                </div>
              ),
            )}
          </div>
        )}
      </div>
    </BoxFrame>
  );
}

const NoEffect = () => <p className="font-sans text-[13px] font-semibold">Your class features, race traits and feats have no effect in this form.</p>;

/**
 * The frame of the box: the tab row, then the children, with the footer controls. On a wide sheet (`scrolls`) the
 * footer is the label row of the box. On a phone (ORC-481) the tab row sticks below the flag tabs, the footer controls
 * are a row below it, and the label of the box is alone at its foot.
 */
function BoxFrame({ scrolls, ...props }: FrameProps & { scrolls: boolean }) {
  if (!scrolls) return <PhoneFrame {...props} />;
  const { top, lead, footer, tabRow, dialogs, children } = props;
  return (
    <FramedBox label={BOX} action={footer} lead={lead} className="flex max-h-[max(100dvh,400px)] flex-col gap-1.5">
      <div ref={top} className="flex min-h-0 flex-col gap-2.5">
        {tabRow}
        {children}
      </div>
      {dialogs}
    </FramedBox>
  );
}

type FrameProps = {
  top: RefObject<HTMLDivElement>;
  lead: ReactNode;
  footer: ReactNode;
  tabRow: ReactNode;
  dialogs: ReactNode;
  children: ReactNode;
};

/**
 * The frame on a phone. It is a component of its own, so that a change from the wide layout mounts it and the height
 * of the stuck tab row is measured on the new nodes (the builder preview gets narrow after its first render).
 */
function PhoneFrame({ top, lead, footer, tabRow, dialogs, children }: FrameProps) {
  // The height of the stuck tab row, for the headings that stick below it.
  const stuckRow = useRef<HTMLDivElement>(null);
  useHeightVar(stuckRow, top, "--features-row-height");
  return (
    <FramedBox label={BOX} className="isolate">
      <div ref={top} className={PHONE_TOP}>
        <div ref={stuckRow} className="sticky top-[var(--ui-tabs-height,0px)] z-[2] min-w-0 bg-[var(--ui-sticky-fill,var(--paper-raised))]">
          {tabRow}
        </div>
        {/* A link of the row is 44px high for a finger (ui-tap-links). */}
        {(lead || footer) && (
          <div className="ui-tap-links flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {lead || <span />}
            {footer}
          </div>
        )}
        {children}
      </div>
      {dialogs}
    </FramedBox>
  );
}

/**
 * An item of a tab other than All, but for the row of an item of the character (ItemRowView). A resource group: the
 * bubble of the count, then its options. A pick group: the name of the selection, then its picks. A plain entry: its
 * full name and its type mark. A group closes by its id, and its heading sticks with `sticky`.
 */
function Item({ item, ...props }: { item: Exclude<TabItem, { kind: "item" }> } & ItemProps) {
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
 * It closes by its id to one line. The preview of a resource in the forms draws its options with it (ORC-478).
 */
export function GroupOption({ feature, group, onUses, costs, closer }: { feature: SheetFeature; group: string } & ItemProps) {
  const name = shortName(feature.name, group);
  const mark = typeMark(feature.type);
  const cost = optionCost(feature, costs, "tab") ?? undefined;
  const closing = openProps(closer, feature.id);
  if (feature.uses) {
    return (
      <UseBubble
        title={name}
        mark={mark}
        tag={recoveryTag(feature.uses)}
        facts={feature.facts}
        action={cost}
        {...bubbleUses(feature.id, feature.uses, onUses)}
        {...closing}
      >
        <SheetText name={name} text={feature.text} />
      </UseBubble>
    );
  }
  return (
    <ResourceOption name={name} mark={mark} cost={cost} {...closing}>
      <SheetText name={name} text={feature.text} />
      {feature.facts && <FactLine facts={feature.facts} />}
    </ResourceOption>
  );
}
