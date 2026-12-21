// The Equipment box of the character sheet: the Gold box, and the gear lines. With the Inventory, the box has the doors
// of the Inventory popup (ORC-556): the link "Inventory" in its footer, and the name of each line as a button. ORC-561
// rebuilds the box.
import { Button, FramedBox, Label } from "@orc-alchemy/ui";
import { useId } from "react";
import type { Sheet, SheetItem } from "../engine/sheet.ts";
import { COIN_GP } from "../engine/srd51-items.ts";
import type { ItemType } from "../items/identity.ts";
import type { Inventory } from "../items/inventory.ts";

/** All coins as gold pieces, to two decimals. */
const goldOf = (treasure: SheetItem[]) => Math.round(treasure.reduce((gp, item) => gp + (COIN_GP[item.key] ?? 0) * item.quantity, 0) * 100) / 100;

/**
 * The Equipment box of the sheet: all coins as gold in the Gold box, and the other items as gear lines. Only the equipped
 * armor and shield of the row that the Armor Class box shows have the note "(equipped)": they change a value of the sheet.
 * An armor or a shield is equipped when it is in the worn pair (items/equipped.ts isEquipped, ORC-557), not by the
 * stored flag of the old app. The worn armor has no note when the shown row is a different pair. A weapon has no note:
 * the Attacks table lists only the equipped weapons. `columns` is the number of columns of the gear lines, which the
 * column balance of the sheet chooses (ORC-498).
 */
export function SheetEquipment({
  equipment,
  armorClassOptions,
  columns,
  inventory,
  onOpenInventory,
}: {
  equipment: Sheet["equipment"];
  armorClassOptions: Sheet["armorClassOptions"];
  columns: 1 | 2;
  /** The Inventory of the character. With it and `onOpenInventory`, the box has the doors of the popup. */
  inventory?: Inventory | null;
  /** Opens the Inventory popup with the item of the identity in the panel, or with the list when it is undefined. */
  onOpenInventory?: (at: string | undefined) => void;
}) {
  const typed = (type: ItemType, items: SheetItem[]) => items.map((item) => ({ ...item, type }));
  const gear = [
    ...typed("weapon", equipment.weapons),
    ...typed("armor", equipment.armor),
    ...typed("magic-item", equipment.magicItems),
    ...typed("gear", equipment.other),
    ...typed(
      "treasure",
      equipment.treasure.filter((item) => !Object.hasOwn(COIN_GP, item.key)),
    ),
  ];
  const shown = armorClassOptions.find((option) => option.shown);
  const inAc = new Set([shown?.armor?.key, shown?.shield?.key].filter((key) => key !== undefined));
  const doors =
    inventory && onOpenInventory
      ? {
          // The first item of the Inventory, in the order of the popup; with no item, the popup opens with the list.
          openAll: () => onOpenInventory(inventory.items[0]?.identity),
          identityOf: (line: GearLine) => inventory.items.find((item) => item.type === line.type && item.lineKey === line.key)?.identity,
          open: onOpenInventory,
        }
      : undefined;
  return <Equipment gold={goldOf(equipment.treasure)} gear={gear} inAc={inAc} columns={columns} doors={doors} />;
}

/** A gear line, with the item type of its list, so that a door finds its item in the Inventory. */
type GearLine = SheetItem & { type: ItemType };

/** The doors of the Inventory popup in the box. */
interface Doors {
  openAll: () => void;
  identityOf: (line: GearLine) => string | undefined;
  open: (at: string) => void;
}

/** The number of gear lines in the first column of the two-column list. The Gold box tops the second column and is about two lines tall. */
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

/**
 * Equipment: the Gold box in the top-right corner. In one column, the gear lines wrap beside it, then run the full
 * width under it. In two columns, the lines go down the first column, then down the second column under the Gold box
 * (ORC-498). The DOM order is the same in the two layouts: the Gold box, then the lines in their order.
 */
function Equipment({ gold, gear, inAc, columns, doors }: { gold: number; gear: GearLine[]; inAc: Set<string>; columns: 1 | 2; doors?: Doors }) {
  const id = useId();
  const classes = LAYOUT_CLASSES[columns];
  const split = columns === 2 ? firstColumnCount(gear.length) : gear.length;
  const line = (item: GearLine) => {
    // The name of a line opens the popup with its item. On a screen with no hover it has a dotted line under it.
    const identity = doors?.identityOf(item);
    return (
      <p key={`${item.type}:${item.key}`} className="flow-root border-b border-rule py-0.5 wrap-anywhere">
        {/* The count follows the name, "Torch ×10", so the names line up (ORC-485). A quantity of 1 has no count. */}
        {identity === undefined ? (
          item.name
        ) : (
          <Button variant="plain" className="touch-underline text-left whitespace-normal max-[719px]:min-h-10" onClick={() => doors?.open(identity)}>
            {item.name}
          </Button>
        )}
        {item.quantity !== 1 && <span className="tabular-nums"> ×{item.quantity}</span>}
        {item.equipped && inAc.has(item.key) && <span className="text-xs text-ink-muted"> (equipped)</span>}
      </p>
    );
  };
  return (
    <FramedBox label="Equipment">
      <div data-equipment-list={columns} className={`text-[14.5px] ${classes.list}`}>
        <div className={`mb-1.5 grid min-w-16 rounded-md border-[1.5px] border-rule-strong px-2.5 pt-1 pb-[3px] text-center ${classes.gold}`}>
          <span role="group" aria-labelledby={id} className="text-[22px] leading-[1.15] tabular-nums">
            {gold.toLocaleString("en-US")}
          </span>
          <Label id={id}>Gold</Label>
        </div>
        <div data-equipment-column="1" className={classes.first}>
          {gear.slice(0, split).map(line)}
        </div>
        <div data-equipment-column="2" className={classes.second}>
          {gear.slice(split).map(line)}
        </div>
      </div>
      {doors && (
        // The footer of the box: the link "Inventory" opens the popup with the first item in the panel.
        <div className="mt-1.5 flex justify-end font-sans text-[13px]">
          <Button variant="link" className="max-[719px]:min-h-10" onClick={doors.openAll}>
            Inventory
          </Button>
        </div>
      )}
    </FramedBox>
  );
}
