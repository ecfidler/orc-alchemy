// The Equipment box of the character sheet: the Gold box, and the gear lines.
import { FramedBox, Label } from "@orc-alchemy/ui";
import { useId } from "react";
import type { Sheet, SheetItem } from "../engine/sheet.ts";

/** Each coin's value in gold pieces: 10 cp = 1 sp, 10 sp = 1 gp, 2 ep = 1 gp, 1 pp = 10 gp. */
const COIN_GP: Record<string, number> = { cp: 0.01, sp: 0.1, ep: 0.5, gp: 1, pp: 10 };

/** All coins as gold pieces, to two decimals. */
const goldOf = (treasure: SheetItem[]) => Math.round(treasure.reduce((gp, item) => gp + (COIN_GP[item.key] ?? 0) * item.quantity, 0) * 100) / 100;

/**
 * The Equipment box of the sheet: all coins as gold in the Gold box, and the other items as gear lines. Only the equipped
 * armor and shield of the row that the Armor Class box shows have the note "(equipped)": they change a value of the sheet.
 * An item that is not equipped has no note, also when an AC pick shows its row: it changes no value now. The worn
 * armor has no note when the shown row is a different pair. The equipped flag of a weapon changes nothing, as each
 * carried weapon has a row in Attacks (ORC-485). `columns` is the number of columns of the gear lines, which the column
 * balance of the sheet chooses (ORC-498).
 */
export function SheetEquipment({
  equipment,
  armorClassOptions,
  columns,
}: {
  equipment: Sheet["equipment"];
  armorClassOptions: Sheet["armorClassOptions"];
  columns: 1 | 2;
}) {
  const gear = [
    ...equipment.weapons,
    ...equipment.armor,
    ...equipment.magicItems,
    ...equipment.other,
    ...equipment.treasure.filter((item) => !Object.hasOwn(COIN_GP, item.key)),
  ];
  const shown = armorClassOptions.find((option) => option.shown);
  const inAc = new Set([shown?.armor?.key, shown?.shield?.key].filter((key) => key !== undefined));
  return <Equipment gold={goldOf(equipment.treasure)} gear={gear} inAc={inAc} columns={columns} />;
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
function Equipment({ gold, gear, inAc, columns }: { gold: number; gear: SheetItem[]; inAc: Set<string>; columns: 1 | 2 }) {
  const id = useId();
  const classes = LAYOUT_CLASSES[columns];
  const split = columns === 2 ? firstColumnCount(gear.length) : gear.length;
  const line = (item: SheetItem) => (
    <p key={item.key} className="flow-root border-b border-rule py-0.5 wrap-anywhere">
      {/* The count follows the name, "Torch ×10", so the names line up (ORC-485). A quantity of 1 has no count. */}
      {item.name}
      {item.quantity !== 1 && <span className="tabular-nums"> ×{item.quantity}</span>}
      {item.equipped && inAc.has(item.key) && <span className="text-xs text-ink-muted"> (equipped)</span>}
    </p>
  );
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
    </FramedBox>
  );
}
