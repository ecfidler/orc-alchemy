// The Organize mode of the box "Features & traits" (ORC-474, docs/design/features-and-traits.md "The Organize mode"
// and "A move"): each tab item is one short row with a grip, its name and two arrows, and a group shows its options as
// short rows below it, also when it is closed in play. Each move saves at once, and the status line says what it did.
import { Button, MoveList, type MoveListItem, type MoveListMove } from "@orc-alchemy/ui";
import { useEffect, useRef, useState } from "react";
import type { Organization } from "../engine/organization.ts";
import type { SheetFeature } from "../engine/sheet.ts";
import { moveOption, moveTabItem, tabItemId } from "../features/organize.ts";
import { itemName, shortName, type TabItem } from "../features/tabs.ts";
import { moveInUserTab, removeCopy, type SheetTab } from "../features/user-tabs.ts";
import { typeMark } from "./EntrySection.tsx";
import { MOVE_ROW_NAME, NoEntries } from "./FeaturesParts.tsx";

/**
 * The state of the Organize mode of a box: on or off, in React state only, so the sheet always opens in play. `said`:
 * the text of the last change for the status line. `toggle` starts and ends the mode, and the focus goes to the button
 * that does the opposite: Done after Organize, Organize after Done.
 */
export function useOrganizeMode() {
  const [organizing, setOrganizing] = useState(false);
  const [said, setSaid] = useState("");
  const organizeButton = useRef<HTMLButtonElement>(null);
  const doneButton = useRef<HTMLButtonElement>(null);
  const toggled = useRef(false);
  useEffect(() => {
    if (!toggled.current) return;
    toggled.current = false;
    (organizing ? doneButton : organizeButton).current?.focus();
  }, [organizing]);
  const toggle = () => {
    toggled.current = true;
    setOrganizing((on) => !on);
    setSaid("");
  };
  return { organizing, said, setSaid, toggle, organizeButton, doneButton };
}

/** The text of the status line when a tab opens in the mode (the table of "The Organize mode"). */
export function organizeHint(tab: SheetTab): string {
  if (tab.id === "all") return "The All tab keeps the order of the app. Open a different tab to change its order.";
  if (tab.user) return `Your tab ${tab.label}. Add entries, move them, or remove them.`;
  return `The tab ${tab.label}. Drag a row, or use the arrows.`;
}

/** The text of a move: "Turn Undead moved up: place 2 of 7." after an arrow, "Turn Undead moved: place 2 of 7." after a drag. */
export function movedText(name: string, { by, from, to }: MoveListMove, count: number): string {
  const way = by === "arrow" ? (to < from ? " up" : " down") : "";
  return `${name} moved${way}: place ${to + 1} of ${count}.`;
}

/** The name in a short row, in bold, and the type mark of a feature. */
function RowName({ name, feature }: { name: string; feature?: SheetFeature }) {
  return (
    <>
      <span className={`truncate ${MOVE_ROW_NAME}`}>{name}</span>
      {feature && typeMark(feature.type)}
    </>
  );
}

/**
 * The short rows of a tab other than All, in the order of the organization (features/organize.ts). `onChange` gets the
 * new organization after each move, and `onSaid` the text of the move for the status line. A row of a user tab
 * (ORC-475) also has Remove, which asks no question; the focus then goes to the Remove of the row in its place.
 */
export function OrganizeList({
  tab,
  organization,
  onChange,
  onSaid,
}: {
  tab: SheetTab;
  organization: Organization;
  onChange: (next: Organization) => void;
  onSaid: (text: string) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [focusAt, setFocusAt] = useState<number | null>(null);
  useEffect(() => {
    if (focusAt === null) return;
    setFocusAt(null);
    const removes = list.current?.querySelectorAll<HTMLButtonElement>("[data-remove]") ?? [];
    removes[Math.min(focusAt, removes.length - 1)]?.focus();
  }, [focusAt]);
  const ids = tab.items.map(tabItemId);
  const remove = (item: TabItem, index: number) => {
    onChange(removeCopy(organization, tab.id, tabItemId(item)));
    onSaid(`${itemName(item)} removed from ${tab.label}. It stays in its other tabs.`);
    setFocusAt(index);
  };
  const options = (item: TabItem) => {
    if (item.kind === "entry") return undefined;
    const group = itemName(item);
    const shown = item.options.map((option) => option.id);
    const rows: MoveListItem[] = item.options.map((option) => {
      const name = shortName(option.name, group);
      return { id: option.id, name, content: <RowName name={name} feature={option} /> };
    });
    const onMove = (move: MoveListMove) => {
      onChange(moveOption(organization, item.id, shown, move.from, move.to));
      onSaid(movedText(rows[move.from].name, move, rows.length));
    };
    return rows.length > 0 ? <MoveList label={group} items={rows} onMove={onMove} /> : undefined;
  };
  const rows: MoveListItem[] = tab.items.map((item, index) => ({
    id: tabItemId(item),
    name: itemName(item),
    content: (
      <>
        <RowName name={itemName(item)} feature={item.kind === "entry" ? item.feature : undefined} />
        {tab.user && (
          <Button size="small" data-remove="" aria-label={`Remove ${itemName(item)}`} className="ml-auto shrink-0" onClick={() => remove(item, index)}>
            Remove
          </Button>
        )}
      </>
    ),
    below: options(item),
  }));
  const onMove = (move: MoveListMove) => {
    onChange(tab.user ? moveInUserTab(organization, tab.id, ids, move.from, move.to) : moveTabItem(organization, tab.id, ids, move.from, move.to));
    onSaid(movedText(rows[move.from].name, move, rows.length));
  };
  if (rows.length === 0) return <NoEntries />;
  return (
    <div ref={list}>
      <MoveList label={tab.label} items={rows} onMove={onMove} />
    </div>
  );
}
