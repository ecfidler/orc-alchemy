// The Equipment box of the character sheet (ORC-561, docs/design/inventory.md "The Equipment box"): the group Equipped
// first, one line for each item of the Inventory with its count or its Use button, the list that scrolls with the Gold
// box, and the footer with "+ Add item", the weight line and the link "Inventory". The box has the doors of the
// Inventory popup (ORC-556): the link "Inventory", the name of each line, "+ Add item", the weight line and the Gold box.
import { AddChip, Button, FramedBox, Label, UseCount } from "@orc-alchemy/ui";
import { useId } from "react";
import type { Sheet, SheetItem } from "../engine/sheet.ts";
import { COIN_GP } from "../engine/srd51-items.ts";
import { type Inventory, type InventoryItem, isCoin } from "../items/inventory.ts";
import { spentOf, unitOf } from "../items/item-uses.ts";
import { weightLineText } from "../items/weight.ts";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { UseButton } from "./InventoryItemUses.tsx";
import { NameWithQuantity } from "./NameWithQuantity.tsx";

/** The texts of the box. */
export const EQUIPPED = "Equipped";
export const ADD_ITEM = "Add item";
export const WEIGHT = "Weight";

/** The most circles of a count in a line of the box. A count of more uses shows its number in a pill (inventory.md "A line of the box"). */
export const BOX_CIRCLES = 4;

/** All coins as gold pieces, to two decimals. */
const goldOf = (treasure: SheetItem[]) => Math.round(treasure.reduce((gp, item) => gp + (COIN_GP[item.key] ?? 0) * item.quantity, 0) * 100) / 100;

/** A line of the box: an item of the Inventory, or with no Inventory (the builder preview, the 2024 sheet) an item of the sheet. */
interface BoxLine {
  key: string;
  name: string;
  quantity: number;
  equipped: boolean;
  /** The item of the Inventory, for its door, its count and its Use button. */
  item?: InventoryItem;
}

/** The lines from the Inventory, in the order of the items (inventory.md "The order of the items"). The coins are the Gold box. */
const inventoryLines = (inventory: Inventory): BoxLine[] =>
  inventory.items
    .filter((item) => !isCoin(item))
    .map((item) => ({ key: item.identity, name: item.name, quantity: item.quantity, equipped: item.equipped, item }));

/**
 * The lines from the items of the sheet, when there is no Inventory: the equipped items first, then the others, each
 * part in the order of the lists. An armor or a shield is equipped when the row that the Armor Class box shows has it.
 */
function sheetLines(equipment: Sheet["equipment"], armorClassOptions: Sheet["armorClassOptions"]): BoxLine[] {
  const shown = armorClassOptions.find((option) => option.shown);
  const inAc = new Set([shown?.armor?.key, shown?.shield?.key].filter((key) => key !== undefined));
  const from = (list: string, items: SheetItem[], equipped: (item: SheetItem) => boolean) =>
    items.map((item) => ({ key: `${list}:${item.key}`, name: item.name, quantity: item.quantity, equipped: equipped(item) }));
  const lines = [
    ...from("weapons", equipment.weapons, (item) => item.equipped),
    ...from("armor", equipment.armor, (item) => inAc.has(item.key)),
    ...from("magic-items", equipment.magicItems, (item) => item.equipped),
    ...from("gear", equipment.other, (item) => item.equipped),
    ...from(
      "treasure",
      equipment.treasure.filter((item) => !Object.hasOwn(COIN_GP, item.key)),
      () => false,
    ),
  ];
  return [...lines.filter((line) => line.equipped), ...lines.filter((line) => !line.equipped)];
}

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
 * balance of the sheet chooses (ORC-498). `controls` holds the handlers of the counts and of the Use buttons; without
 * them, as on a read-only sheet, the counts show and take no clicks.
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
  /** The Inventory of the character. With it and `onOpenInventory`, the box has the doors of the popup. */
  inventory?: Inventory | null;
  /** Opens the Inventory popup with the item of the identity in the panel, or with the list when it is undefined. */
  onOpenInventory?: (at: string | undefined) => void;
  /** Opens the Inventory popup in the list to add from. Without it, the box has no "+ Add item". */
  onOpenAdd?: () => void;
  controls?: Pick<ItemControls, "onUses" | "onUseItem">;
}) {
  const lines = inventory ? inventoryLines(inventory) : sheetLines(equipment, armorClassOptions);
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
    <FramedBox label="Equipment">
      {/*
        The list scrolls in the box with the Gold box; the footer stays in view. The height is 20 lines of 28px and the
        label Equipped, in one column and in two. On a phone the page scrolls, and the box shows all lines.
      */}
      <div data-equipment-scroll="" className="max-h-[calc(20*1.75rem+1.5rem)] overflow-y-auto max-[719px]:max-h-none">
        <EquipmentList gold={gold} lines={lines} columns={columns} doors={doors} controls={controls} />
      </div>
      {inventory && <Footer inventory={inventory} doors={doors} />}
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
/** The hover ring of a box that opens something, in place of the focus outline, as on the boxes of the sheet. */
const RING = "touch-mark cursor-pointer outline-none hover:shadow-[inset_0_0_0_2px_var(--ink)] focus-visible:shadow-[inset_0_0_0_2px_var(--ink)]";

/**
 * The list: the Gold box in the top-right corner, and the lines with the group Equipped first. In one column, the
 * lines wrap beside the Gold box, then run the full width under it. In two columns, the lines go down the first
 * column, then down the second column under the Gold box (ORC-498), so the group Equipped is at the top of the first
 * column. The DOM order is the same in the two layouts: the Gold box, then the lines in their order.
 */
function EquipmentList({
  gold,
  lines,
  columns,
  doors,
  controls,
}: {
  gold: number;
  lines: BoxLine[];
  columns: 1 | 2;
  doors?: Doors;
  controls: Pick<ItemControls, "onUses" | "onUseItem">;
}) {
  const id = useId();
  const classes = LAYOUT_CLASSES[columns];
  const split = columns === 2 ? firstColumnCount(lines.length) : lines.length;
  const equipped = lines.filter((line) => line.equipped).length;
  const goldText = gold.toLocaleString("en-US");
  // In the button, the name of the button reads the value; out of it, the group of the value has the label as its name.
  const goldValue = (
    <>
      <span role={doors ? undefined : "group"} aria-labelledby={doors ? undefined : id} className="text-[22px] leading-[1.15] tabular-nums">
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
      {doors ? (
        // The coin popup is ORC-564. Until it is there, the Gold box opens the Inventory popup with the first item.
        <Button variant="bare" aria-label={`Gold, ${goldText}`} className={`${GOLD_BOX} ${RING} ${classes.gold}`} onClick={() => doors.open()}>
          {goldValue}
        </Button>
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
 * last line of the group Equipped has the ink rule under it. On a phone, a line is 40px high.
 */
function Line({
  line,
  lastEquipped,
  doors,
  controls,
}: {
  line: BoxLine;
  lastEquipped: boolean;
  doors?: Doors;
  controls: Pick<ItemControls, "onUses" | "onUseItem">;
}) {
  const { item } = line;
  const { onUses, onUseItem } = controls;
  const count = item?.count;
  return (
    <li
      data-equipment-line={line.key}
      // The right padding holds the tap area of the last circle, 24px around a 15px circle, so the list does not scroll sideways.
      className={`flex min-h-7 items-center justify-between gap-x-2 py-0.5 pr-[5px] max-[719px]:min-h-10 ${lastEquipped ? "border-b-[1.5px] border-ink" : "border-b border-rule"}`}
    >
      <span className="min-w-0 wrap-anywhere">
        {item && doors ? (
          <Button variant="plain" className="ui-touch-underline text-left whitespace-normal" aria-haspopup="dialog" onClick={() => doors.open(item.identity)}>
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

/**
 * The footer: "+ Add item", the dashed button of "+ Add condition" with the full width of its row; the weight line,
 * with the mark before the numbers; and the link "Inventory". It stays in view while the list scrolls.
 */
function Footer({ inventory, doors }: { inventory: Inventory; doors?: Doors }) {
  const { total, capacity, mark } = inventory.weight;
  const weight = (
    <>
      <span className="font-semibold">{WEIGHT}</span>
      <span className="flex items-baseline gap-1.5 whitespace-nowrap">
        {mark && <span className="text-[10.5px] font-semibold tracking-[0.06em] text-danger uppercase">{mark}</span>}
        <span className="tabular-nums">{weightLineText(total, capacity)}</span>
      </span>
    </>
  );
  return (
    <div data-equipment-footer="" className="mt-1.5 grid gap-1.5 font-sans text-[13px]">
      {doors?.add && <AddChip label={ADD_ITEM} className="w-full text-left max-[719px]:min-h-10" onClick={doors.add} />}
      {/* In a narrow column, the link goes on the next line, at the right. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        {doors ? (
          // The weight popup is ORC-564. Until it is there, the weight line opens the Inventory popup with the first item.
          <Button variant="plain" className="flex min-w-0 gap-x-2 text-left max-[719px]:min-h-10" onClick={() => doors.open()}>
            {weight}
          </Button>
        ) : (
          <span className="flex gap-x-2">{weight}</span>
        )}
        {doors && (
          <Button variant="link" className="ml-auto max-[719px]:min-h-10" onClick={() => doors.open()}>
            Inventory
          </Button>
        )}
      </div>
    </div>
  );
}
