// The read-only character sheet: layout F of the theme spec (docs/design/theme.md,
// "Character sheet"), two columns that become one in a narrow container. Under 720px
// the sections go in tabs ("Small screens and motion").
// Each value is a group named by its label, so a screen reader and a test find it by its label.
import { FramedBox, Label, PixelIcon, type Tab, Tabs, tapeStyle } from "@orc-alchemy/ui";
import { Fragment, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { acRowName } from "../engine/ac-pick.ts";
import type { Edition } from "../engine/edition.ts";
import type { OpenSpells, Sheet, SpendSlots } from "../engine/sheet.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { bonusStr } from "../engine/sheet-text.ts";
import type { Inventory } from "../items/inventory.ts";
import { AbilitiesBlock, useAbilityHighlight } from "./AbilitiesBlock.tsx";
import { AttacksBox } from "./AttacksBox.tsx";
import { damageType } from "./DamageWords.tsx";
import { FeaturesBox, hasFeatures } from "./FeaturesBox.tsx";
import { FEATURES_FLAG, openTabElement, STATS_FLAG, useFormTab } from "./form-tab.ts";
import { InventoryPopup } from "./InventoryPopup.tsx";
import { SheetEquipment } from "./SheetEquipment.tsx";
import { SheetHeader } from "./SheetHeader.tsx";
import { SpellcastingBox } from "./SpellcastingBox.tsx";
import { StatusToast } from "./StatusToast.tsx";
import { useBalancedColumns } from "./sheet-columns.ts";
import { FieldList, Table, Tag, Td } from "./sheet-parts.tsx";
import { VitalsPanel } from "./VitalsPanel.tsx";

const paragraphs = (text: string) => text.split("\n").map((line, i) => <p key={i}>{line}</p>);

/**
 * `preview`: the builder's preview leaves out what only matters in play (temporary hit points, death saves).
 * `onSpendSlots`: the user changes the spent slots of a level, or the pact slots, to `spent` (ORC-282, ORC-283).
 * Without it, the slot circles and diamonds show the spent slots and cannot change, as in the builder preview.
 * `onOpenSpells`: the user opens the Spells panel, at the top of its list, or at a spell (ORC-285). With it, the
 * Spellcasting section has an "All spells" button and each spell name is a button. Without it, as in the builder
 * preview, there is no button and the names are plain text.
 * `play`: the play controls (docs/design/sheet-interactivity.md): the handlers that change the play state, one for each
 * control, and the text of the status toast. With it, the Hit points box has its two buttons and popups, the Hit dice
 * box is a button with its popup, the sheet has the status toast at the top of the screen with the concentration
 * note (ORC-326), the Conditions and statuses box has its X buttons and its Add condition menu, the Armor Class box opens the menu
 * of the AC pick, and the use bubbles of
 * "Features & traits" change the spent uses, and the cost buttons of the resource options spend (ORC-469). Without it, as in the builder preview and the
 * 2024 sheet, the sheet shows the play state and nothing changes it. A later ticket adds its control as a handler of
 * SheetPlay, not as a new prop.
 * `characterId`: the id of the stored character. The box "Features & traits" keeps its open tab in localStorage by it
 * (ORC-472). Without it, as in the builder preview and the 2024 sheet, the open tab is not kept.
 * `edition`: the rules of the character, "2014" by default. A 2024 sheet has the tab Species and no group.
 * `inventory`: the Inventory of the character (ORC-556). With it, the Equipment box has the doors of the Inventory
 * popup, and the sheet holds the popup. Without it, as in the 2024 sheet, the box has no door.
 */
export function CharacterSheet({
  sheet,
  preview = false,
  onSpendSlots,
  onOpenSpells,
  play,
  characterId,
  edition = "2014",
  inventory,
}: {
  sheet: Sheet;
  preview?: boolean;
  onSpendSlots?: SpendSlots;
  onOpenSpells?: OpenSpells;
  play?: SheetPlay;
  characterId?: string;
  edition?: Edition;
  inventory?: Inventory | null;
}) {
  const { spellcasting, equipment, details } = sheet;
  const article = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // The first render guesses from the window: the sheet is never wider than the window, so a window under 720px gives
  // a narrow sheet, and a phone does not render layout F (and fit the name in it) first (ORC-485). The builder preview
  // can be hidden, so it starts wide as before. jsdom has a window of 1024px, so a test starts wide.
  const [narrow, setNarrow] = useState(() => !preview && window.innerWidth < 720);
  // Measured before paint, so a phone never shows layout F first. A narrow sheet goes in tabs, but the builder
  // preview keeps one long column. A width of 0 is a sheet that is not laid out (hidden, or in jsdom); it is not narrow.
  useLayoutEffect(() => {
    const element = article.current;
    if (!element) return;
    const measure = () => setNarrow(element.clientWidth > 0 && element.clientWidth < 720);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  // The Inventory popup: open or not, and the item that it opened with. The item stays while the popup closes, so the
  // popup does not change during its close. The button "Open" of a toast gives a new `openKey`, which shows the item in
  // the open popup too (ORC-559).
  // "+ Add item" of the box opens the popup in the list to add from (ORC-561).
  const [inventoryOpen, setInventoryOpen] = useState<{ open: boolean; at?: string; openKey?: number; adding?: boolean; toForm?: boolean }>({ open: false });
  // A form that starts in the popup closes it, and the tab of the form gets the focus (ORC-666).
  const [formStarts, setFormStarts] = useState(play?.formStarts);
  if (formStarts !== play?.formStarts) {
    setFormStarts(play?.formStarts);
    if (inventoryOpen.open) setInventoryOpen({ ...inventoryOpen, open: false, toForm: true });
  }
  const formTab = useFormTab(characterId, play?.formStarts);
  const equipped = inventory?.items.filter((item) => item.equipped) ?? [];
  const tabbed = narrow && !preview;
  const highlight = useAbilityHighlight();
  const defenses: [string, string[]][] = [
    ["Resistances", sheet.resistances],
    ["Immunities", sheet.immunities],
    ["Condition Immunities", sheet.conditionImmunities],
    ["Vulnerabilities", sheet.vulnerabilities],
  ];
  const proficiencies: [string, string[]][] = [
    ["Languages", sheet.languages],
    ["Tools", sheet.tools.map((tool) => `${tool.name} (${bonusStr(tool.bonus)})`)],
    ["Weapons", sheet.weaponProficiencies],
    ["Armor", sheet.armorProficiencies],
    ["Darkvision", sheet.darkvision > 0 ? [`${sheet.darkvision} ft.`] : []],
    // The other senses of a form (ORC-659).
    ...(sheet.form?.senses ?? []),
  ];
  // Ability scores, saves, skills and passive perception: the left column of layout F, and part of the Stats tab.
  // On a narrow sheet the ability boxes go in three columns above the saves and skills.
  const abilitiesSection = <AbilitiesBlock sheet={sheet} play={play} highlight={highlight} />;
  const vitalsSection = <VitalsPanel sheet={sheet} preview={preview} narrow={narrow} play={play} onOpenForm={formTab.show} />;
  const attacksSection = <AttacksBox sheet={sheet} onFormUses={play?.onFormUses} />;
  // The box "Features & traits" with its tabs (ORC-472). A new character id is a new box, so it reads its open tab. In
  // layout F its list scrolls in the height of the window (ORC-473); a narrow sheet keeps the full list (ORC-481).
  // The name of an item row opens the Inventory with the item (ORC-562).
  const featuresSection = hasFeatures(sheet) && (
    <FeaturesBox
      key={characterId}
      sheet={sheet}
      edition={edition}
      characterId={characterId}
      play={play}
      scrolls={!narrow}
      onOpenItem={inventory ? (at) => setInventoryOpen({ open: true, at }) : undefined}
      formTab={{ ...formTab, items: equipped }}
    />
  );
  const proficienciesSection = proficiencies.some(([, values]) => values.length > 0) && (
    <FramedBox label="Other proficiencies & languages">
      <FieldList fields={proficiencies} />
    </FramedBox>
  );
  const defensesSection = defenses.some(([, values]) => values.length > 0) && (
    <FramedBox label="Defenses">
      <FieldList fields={defenses} draw={damageType} />
    </FramedBox>
  );
  const armorOptionsSection = sheet.armorClassOptions.length > 0 && (
    <FramedBox
      label="AC by armor"
      // The key of the mark, at the end of the label row (ORC-485). The mark has the same text as its name.
      action={
        <span aria-hidden>
          <Label>
            <PixelIcon name="check" className="inline-block size-[13px] align-[-2px]" /> In the Armor Class box
          </Label>
        </span>
      }
    >
      {/* The row whose AC the Armor Class box shows has a check mark and bold text, and the worn pair has the tag "worn" (ORC-325).
          The column of the mark and the width of the bold text are kept, so a pick moves no text. */}
      <Table
        caption="Armor class options"
        headers={[
          <span key="shows" className="sr-only">
            Shows
          </span>,
          "Armor",
          "AC",
        ]}
      >
        {sheet.armorClassOptions.map((option, i) => (
          <tr key={i} data-ac-shown={option.shown ? "" : undefined} className={option.shown ? "font-semibold" : undefined}>
            <Td className="w-6 text-center">
              {option.shown && (
                <span
                  role="img"
                  aria-label="Shows in the Armor Class box"
                  className="inline-flex size-[15px] items-center justify-center align-middle leading-none"
                >
                  <PixelIcon name="check" className="size-[13px]" />
                </span>
              )}
            </Td>
            <Td>
              <BoldSpace>{acRowName(option)}</BoldSpace>
              {/* The space is not bold either, so the tag stays in its place. */}
              {option.worn && (
                <span className="font-normal">
                  {" "}
                  <Tag>worn</Tag>
                </span>
              )}
            </Td>
            <Td>
              <BoldSpace>{option.ac}</BoldSpace>
            </Td>
          </tr>
        ))}
      </Table>
    </FramedBox>
  );
  const notesSection = details.notes !== null && (
    <FramedBox label="Notes">
      <div className="grid gap-1 text-[14.5px]">{paragraphs(details.notes)}</div>
    </FramedBox>
  );
  const spellcastingSection = spellcasting && (
    <SpellcastingBox
      spellcasting={spellcasting}
      classes={sheet.classes}
      narrow={narrow}
      noCasting={sheet.form?.noCasting != null}
      onSpendSlots={onSpendSlots}
      onOpenSpells={onOpenSpells}
    />
  );
  // The parts that can move under the right column when it is shorter (ORC-498), in their order; the last one moves
  // first. On the sheet, the character id, the levels, the column width, the fonts ready and the set of movable parts
  // decide again; a play change does not. In the builder preview each edit decides again. See useBalancedColumns.
  const movable = [
    proficienciesSection && <Fragment key="proficiencies">{proficienciesSection}</Fragment>,
    defensesSection && <Fragment key="defenses">{defensesSection}</Fragment>,
    armorOptionsSection && <Fragment key="armor">{armorOptionsSection}</Fragment>,
  ].filter((part) => part !== false);
  const movableKeys = movable.map((part) => String(part.key));
  const leftColumn = useRef<HTMLDivElement>(null);
  const rightColumn = useRef<HTMLDivElement>(null);
  const layoutKey = preview ? sheet : `${characterId}|${sheet.classes.map((sheetClass) => sheetClass.level).join(",")}`;
  const { moved, equipmentColumns } = useBalancedColumns(leftColumn, rightColumn, movableKeys, layoutKey, !narrow);
  // The balance also chooses one or two columns for the Equipment list. The phone tabs and the narrow preview keep one.
  const statusItem = play?.statusItem;
  const openStatusItem = statusItem ? () => setInventoryOpen((last) => ({ open: true, at: statusItem, openKey: (last.openKey ?? 0) + 1 })) : undefined;
  const canAdd = play?.onAddItem !== undefined || play?.onAddCustom !== undefined;
  const equipmentSection = (
    <SheetEquipment
      equipment={equipment}
      armorClassOptions={sheet.armorClassOptions}
      columns={equipmentColumns}
      inventory={inventory}
      onOpenInventory={(at) => setInventoryOpen({ open: true, at })}
      onOpenAdd={canAdd ? () => setInventoryOpen({ open: true, adding: true }) : undefined}
      controls={play}
    />
  );

  // The phone layout (ORC-173): under 720px the sections go in tabs, without the empty ones.
  const tabs: Tab[] = [
    {
      value: STATS_FLAG,
      label: "Stats",
      color: "yellow",
      content: (
        <div className="grid grid-cols-1 gap-3">
          {vitalsSection}
          {attacksSection}
          {abilitiesSection}
        </div>
      ),
    },
    { value: "spells", label: "Spells", color: "blue", content: spellcastingSection },
    { value: FEATURES_FLAG, label: "Features", color: "green", content: featuresSection },
    {
      value: "more",
      label: "Gear & notes",
      color: "orange",
      content: (
        <div className="grid grid-cols-1 gap-3">
          {equipmentSection}
          {proficienciesSection}
          {defensesSection}
          {armorOptionsSection}
          {notesSection}
        </div>
      ),
    },
  ];

  return (
    <article ref={article} style={tapeStyle(sheet.style.pattern, sheet.style.color)} className="ui-cut-out @container grid max-w-[960px] gap-4">
      <SheetHeader sheet={sheet} heading={heading} />

      {tabbed ? (
        <Tabs label="Sheet sections" tabs={tabs.filter((tab) => tab.content)} value={formTab.flag} onValueChange={formTab.setFlag} />
      ) : (
        // Each grid names its columns, with a least width of 0: a column with no name grows to its widest part, and the page
        // then scrolls sideways (ORC-669).
        <div className="grid grid-cols-1 items-start gap-4 @min-[720px]:grid-cols-[minmax(320px,1fr)_minmax(0,2fr)]">
          {/* A moved part is after Notes in the DOM, so the reading and Tab order is the order that shows. */}
          <div ref={leftColumn} data-sheet-column="left" className="grid min-w-0 grid-cols-1 content-start gap-3">
            {abilitiesSection}
            {equipmentSection}
            {movable.slice(0, movable.length - moved)}
          </div>

          <div ref={rightColumn} data-sheet-column="right" className="grid min-w-0 grid-cols-1 content-start gap-3">
            {vitalsSection}
            {attacksSection}
            {spellcastingSection}
            {featuresSection}
            {notesSection}
            {movable.slice(movable.length - moved)}
          </div>
        </div>
      )}
      {/* The status toast takes no space in the sheet: it is at the top of the screen (ORC-326, ORC-578). A read-only sheet has none. */}
      {play && <StatusToast play={play} heading={heading} onOpen={openStatusItem} />}
      {inventory && (
        <InventoryPopup
          open={inventoryOpen.open}
          onOpenChange={(open) => setInventoryOpen((current) => ({ ...current, open }))}
          inventory={inventory}
          accent={sheet.style.color}
          at={inventoryOpen.at}
          openKey={inventoryOpen.openKey}
          adding={inventoryOpen.adding}
          finalFocus={inventoryOpen.toForm ? openTabElement : undefined}
          controls={play}
        />
      )}
    </article>
  );
}

/**
 * Text that keeps the width of its bold form, so that it moves nothing when it becomes bold. A hidden bold copy under
 * it gives the width.
 */
function BoldSpace({ children }: { children: ReactNode }) {
  return (
    <span className="inline-grid">
      <span className="[grid-area:1/1]">{children}</span>
      <span aria-hidden className="invisible h-0 font-semibold [grid-area:1/1]">
        {children}
      </span>
    </span>
  );
}
