// The Equipment box of the character sheet (ORC-561, docs/design/inventory.md "The Equipment box"): the group Equipped
// first, one line for each item of the Inventory with its count or its Use button, the list that scrolls with the Gold
// box, the footer with "+ Add item" and the weight line, and the link "Inventory" in the label row. The box has the doors of the
// Inventory popup (ORC-556): the link "Inventory", the name of each line and "+ Add item". The Gold box opens the coin
// popup and the weight line the weight popup (ORC-564).
import { AddChip, Button, FramedBox, Label, UseCount } from "@orc-alchemy/ui";
import { useId } from "react";
import type { Sheet, SheetItem } from "../engine/sheet.ts";
import { COIN_GP } from "../engine/srd51-items.ts";
import type { Coins } from "../engine/weight-rules.ts";
import type { Inventory, InventoryItem } from "../items/inventory.ts";
import { spentOf, unitOf } from "../items/item-uses.ts";
import { weightLineText } from "../items/weight.ts";
import { CoinPopup } from "./CoinPopup.tsx";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { UseButton } from "./InventoryItemUses.tsx";
import { NameWithQuantity } from "./NameWithQuantity.tsx";
import { BOX_RING } from "./sheet-parts.tsx";
import { WEIGHT, WeightMarkText, WeightPopup, weightName } from "./WeightPopup.tsx";

/** The texts of the box. */
export const EQUIPPED = "Equipped";
export const ADD_ITEM = "Add item";

/** The most circles of a count in a line of the box. A count of more uses shows its number in a pill (inventory.md "A line of the box"). */
export const BOX_CIRCLES = 4;

/** All coins as gold pieces, to two decimals. */
const goldOf = (treasure: SheetItem[]) => Math.round(treasure.reduce((gp, item) => gp + (COIN_GP[item.key] ?? 0) * item.quantity, 0) * 100) / 100;

/** What a line of the box shows: an item of the Inventory, or with no Inventory (the 2024 sheet) an item of the sheet. */
interface BoxLine {
  key: string;
  name: string;
  quantity: number;
  equipped: boolean;
  /** The item of the Inventory, for its door, its count and its Use button. */
  item?: InventoryItem;
}

/** The lines from the Inventory, in the order of the items (inventory.md "The order of the items"). */
const inventoryLines = (inventory: Inventory): BoxLine[] =>
  inventory.items.map((item) => ({ key: item.identity, name: item.name, quantity: item.quantity, equipped: item.equipped, item }));

/**
 * The lines from the items of the sheet, when there is no Inventory: the equipped items first, then the others, each
 * part in the order of the lists. An armor or a shield is equipped when the row that the Armor Class box shows has it.
 * `loading`: the Inventory comes later and has no equipped gear, thus gear with the flag is not equipped here too, and
 * the lines keep their places when it comes.
 */
function sheetLines(equipment: Sheet["equipment"], armorClassOptions: Sheet["armorClassOptions"], loading: boolean): BoxLine[] {
  const shown = armorClassOptions.find((option) => option.shown);
  const inAc = new Set([shown?.armor?.key, shown?.shield?.key].filter((key) => key !== undefined));
  const from = (list: string, items: SheetItem[], equipped: (item: SheetItem) => boolean) =>
    items.map((item) => ({ key: `${list}:${item.key}`, name: item.name, quantity: item.quantity, equipped: equipped(item) }));
  const lines = [
    ...from("weapons", equipment.weapons, (item) => item.equipped),
    ...from("armor", equipment.armor, (item) => inAc.has(item.key)),
    ...from("magic-items", equipment.magicItems, (item) => item.equipped),
    ...from("gear", equipment.other, (item) => item.equipped && !loading),
    ...from(
      "treasure",
      equipment.treasure.filter((item) => !Object.hasOwn(COIN_GP, item.key)),
      () => false,
    ),
  ];
  return [...lines.filter((line) => line.equipped), ...lines.filter((line) => !line.equipped)];
}

/** The handlers of the box. */
type BoxControls = Pick<ItemControls, "onUses" | "onUseItem" | "onCoin">;

/** The doors of the Inventory popup in the box. */
interface Doors {
  /** Opens the popup with the item of the identity in the panel, or with the first item when it is undefined. */
  open: (at?: string) => void;
  /** Opens the popup in the list to add from; undefined on a sheet that cannot add. */
  add?: () => void;
}

/**
 * The Equipment box of the sheet. With the Inventory, the lines follow the Inventory, so a change of the quantity or a
 * remove of an item of a starting pick shows at once. `columns` is the number of columns of the lines, which the column
 * balance of the sheet chooses (ORC-498). `controls` holds the handlers of the counts, of the Use buttons and of the
 * coins; without them, as on a read-only sheet, the counts show and take no clicks, and the Gold box is not a button.
 */
export function SheetEquipment({
  equipment,
  armorClassOptions,
  columns,
  inventory,
  onOpenInventory,
  onOpenAdd,
  controls = {},
}: {
  equipment: Sheet["equipment"];
  armorClassOptions: Sheet["armorClassOptions"];
  columns: 1 | 2;
  /**
   * The Inventory of the character. With it and `onOpenInventory`, the box has the doors of the popup. Null while its data
   * loads: the box shows its lines with no control, and keeps the space of the footer. Undefined for a sheet with none.
   */
  inventory?: Inventory | null;
  /** Opens the Inventory popup with the item of the identity in the panel, or with the list when it is undefined. */
  onOpenInventory?: (at: string | undefined) => void;
  /** Opens the Inventory popup in the list to add from. Without it, the box has no "+ Add item". */
  onOpenAdd?: () => void;
  controls?: BoxControls;
}) {
  const lines = inventory ? inventoryLines(inventory) : sheetLines(equipment, armorClassOptions, inventory === null);
  const gold = inventory ? inventory.gold : goldOf(equipment.treasure);
  const doors: Doors | undefined =
    inventory && onOpenInventory
      ? {
          // The first item of the Inventory, in the order of the popup; with no item, the popup opens with the list.
          open: (at) => onOpenInventory(at ?? inventory.items[0]?.identity),
          add: onOpenAdd,
        }
      : undefined;
  return (
    <FramedBox label="Equipment" action={doors && <InventoryLink onClick={() => doors.open()} />}>
      {/*
        The list scrolls in the box with the Gold box; the footer stays in view. The height is 20 lines of 28px and the
        label Equipped, in one column and in two. On a phone the page scrolls, and the box shows all lines.
      */}
      <div data-equipment-scroll="" className="max-h-[calc(20*1.75rem+1.5rem)] overflow-y-auto max-[719px]:max-h-none">
        <EquipmentList gold={gold} coins={inventory?.coins} lines={lines} columns={columns} doors={doors} controls={controls} />
      </div>
      {inventory && <Footer inventory={inventory} onAdd={doors?.add} />}
      {inventory === null && <FooterSpace canAdd={onOpenAdd !== undefined} />}
    </FramedBox>
  );
}

/** The number of lines in the first column of the two-column list. The Gold box tops the second column and is about two lines tall. */
const firstColumnCount = (lines: number) => Math.min(lines, Math.ceil((lines + 2) / 2));

/** The classes of the list, the Gold box and the two line columns for each number of columns. */
const LAYOUT_CLASSES = {
  1: { list: "flow-root", gold: "float-right ml-3", first: undefined, second: undefined },
  2: {
    list: "grid grid-cols-2 grid-rows-[auto_1fr] gap-x-3",
    gold: "col-start-2 row-start-1 justify-self-end",
    first: "col-start-1 row-span-2 row-start-1",
    second: "col-start-2 row-start-2",
  },
} as const;

/** The box around the Gold value. */
const GOLD_BOX = "mb-1.5 grid min-w-16 rounded-md border-[1.5px] border-rule-strong px-2.5 pt-1 pb-[3px] text-center";

/**
 * The list: the Gold box in the top-right corner, and the lines with the group Equipped first. In one column, the
 * lines wrap beside the Gold box, then run the full width under it. In two columns, the lines go down the first
 * column, then down the second column under the Gold box (ORC-498), so the group Equipped is at the top of the first
 * column. The DOM order is the same in the two layouts: the Gold box, then the lines in their order.
 */
function EquipmentList({
  gold,
  coins,
  lines,
  columns,
  doors,
  controls,
}: {
  gold: number;
  /** The counts for the coin popup; undefined with no Inventory. */
  coins?: Coins;
  lines: BoxLine[];
  columns: 1 | 2;
  doors?: Doors;
  controls: BoxControls;
}) {
  const id = useId();
  const classes = LAYOUT_CLASSES[columns];
  const split = columns === 2 ? firstColumnCount(lines.length) : lines.length;
  const equipped = lines.filter((line) => line.equipped).length;
  const goldText = gold.toLocaleString("en-US");
  const { onCoin } = controls;
  const opensCoins = coins !== undefined && onCoin !== undefined;
  // In the button, the name of the button reads the value; out of it, the group of the value has the label as its name.
  const goldValue = (
    <>
      <span role={opensCoins ? undefined : "group"} aria-labelledby={opensCoins ? undefined : id} className="text-[22px] leading-[1.15] tabular-nums">
        {goldText}
      </span>
      <Label id={id}>Gold</Label>
    </>
  );
  const line = (boxLine: BoxLine, index: number) => (
    <Line key={boxLine.key} line={boxLine} lastEquipped={index === equipped - 1} doors={doors} controls={controls} />
  );
  return (
    <div data-equipment-list={columns} className={`text-[14.5px] ${classes.list}`}>
      {opensCoins ? (
        <CoinPopup
          coins={coins}
          onCoin={onCoin}
          trigger={
            <Button variant="bare" aria-label={`Gold, ${goldText}`} className={`${GOLD_BOX} ${BOX_RING} ${classes.gold}`}>
              {goldValue}
            </Button>
          }
        />
      ) : (
        <div className={`${GOLD_BOX} ${classes.gold}`}>{goldValue}</div>
      )}
      <div data-equipment-column="1" className={classes.first}>
        {equipped > 0 && (
          <div data-equipped-label="" className="pt-0.5">
            <Label>{EQUIPPED}</Label>
          </div>
        )}
        <ul>{lines.slice(0, split).map((boxLine, index) => line(boxLine, index))}</ul>
      </div>
      <div data-equipment-column="2" className={classes.second}>
        <ul>{lines.slice(split).map((boxLine, index) => line(boxLine, split + index))}</ul>
      </div>
    </div>
  );
}

/**
 * A line: the name with the quantity, then at the right end the count of the uses or the Use button of a consumable
 * item. The name opens the popup with its item; on a screen with no hover it has the dotted line of a touch mark. The
 * last line of the group Equipped has the ink rule under it. On a phone, a line is 40px high. The preview of the magic
 * item form draws it too (builders/item-uses-preview.tsx, ORC-568).
 */
export function Line({ line, lastEquipped, doors, controls }: { line: BoxLine; lastEquipped: boolean; doors?: Doors; controls: BoxControls }) {
  const { item } = line;
  const { onUses, onUseItem } = controls;
  const count = item?.count;
  return (
    <li
      data-equipment-line={line.key}
      // The right padding holds the tap area of the last circle, 24px around a 15px circle, so the list does not scroll sideways.
      className={`flex min-h-7 items-center justify-between gap-x-2 py-0.5 pr-[5px] max-[719px]:min-h-10 max-[719px]:py-0 ${lastEquipped ? "border-b-[1.5px] border-ink" : "border-b border-rule"}`}
    >
      <span className="min-w-0 wrap-anywhere">
        {item && doors ? (
          <Button
            variant="plain"
            className="ui-touch-underline text-left whitespace-normal max-[719px]:-mb-px max-[719px]:min-h-10"
            aria-haspopup="dialog"
            onClick={() => doors.open(item.identity)}
          >
            <NameWithQuantity item={line} />
          </Button>
        ) : (
          <NameWithQuantity item={line} />
        )}
      </span>
      {count && (
        <UseCount
          title={line.name}
          uses={count.count}
          spent={spentOf(count)}
          unit={unitOf(count.unit).many}
          maxCircles={BOX_CIRCLES}
          onSpentChange={onUses && ((spent) => onUses(count.id, spent))}
        />
      )}
      {item?.consumable && onUseItem && <UseButton item={item} onUseItem={onUseItem} small />}
    </li>
  );
}

const FOOTER = "mt-1.5 grid gap-1.5 font-sans text-[13px]";

/** The space of the footer while the Inventory loads, so that the parts below the box do not move when it comes (ORC-570). */
function FooterSpace({ canAdd }: { canAdd: boolean }) {
  return (
    <div aria-hidden="true" className={`invisible ${FOOTER}`}>
      {canAdd && <AddChip label={ADD_ITEM} className="w-full text-left max-[719px]:min-h-10" />}
      <div className="flex items-center max-[719px]:min-h-10">{WEIGHT}</div>
    </div>
  );
}

/**
 * The link "Inventory", at the end of the label row, where Features & traits has its links. It has a place of its own,
 * thus the mark of the weight has the full width of the weight line and the box keeps its height (ORC-570).
 */
const InventoryLink = ({ onClick }: { onClick: () => void }) => (
  <Button variant="link" className="ui-tap-area -my-1 block font-sans text-[13px] leading-none [--ui-tap-inset:-14px_-6px]" onClick={onClick}>
    Inventory
  </Button>
);

/**
 * The footer: "+ Add item", the dashed button of "+ Add condition" with the full width of its row, and the weight line,
 * one line with the mark before the numbers. It stays in view while the list scrolls.
 */
function Footer({ inventory, onAdd }: { inventory: Inventory; onAdd?: () => void }) {
  const { total, capacity, mark } = inventory.weight;
  return (
    <div data-equipment-footer="" className={FOOTER}>
      {onAdd && <AddChip label={ADD_ITEM} className="w-full text-left max-[719px]:min-h-10" onClick={onAdd} />}
      <WeightPopup
        weight={inventory.weight}
        trigger={
          <Button
            variant="plain"
            aria-label={weightName(inventory.weight)}
            className="flex gap-x-2 justify-self-start text-left whitespace-nowrap max-[719px]:min-h-10"
          >
            <span className="font-semibold">{WEIGHT}</span>
            <span className="flex items-baseline gap-1.5">
              {mark && <WeightMarkText>{mark}</WeightMarkText>}
              <span className="tabular-nums">{weightLineText(total, capacity)}</span>
            </span>
          </Button>
        }
      />
    </div>
  );
}
