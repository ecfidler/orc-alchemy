// The Edit tabs dialog of the box "Features & traits" (ORC-475, docs/design/features-and-traits.md "The Edit tabs
// dialog", "A tab name" and "Keyboard and screen reader"): each tab in the order of the row, with All first and no
// control. An app tab moves and hides, and a hidden tab keeps its place with the label "Hidden" and Show. A user tab
// moves, renames in its row and deletes; the delete of a tab with entries asks first. The field New tab is below the
// list. Each change saves at once. After a delete, the focus goes to the next row.
import { AlertDialog, Button, Dialog, Label, MoveList, type MoveListItem, type MoveListMove } from "@orc-alchemy/ui";
import { type RefObject, useEffect, useRef, useState } from "react";
import type { Organization } from "../engine/organization.ts";
import { entryCount, moveTab, renameUserTab, type SheetTab, takenNames } from "../features/user-tabs.ts";
import { MOVE_ROW_NAME } from "./FeaturesParts.tsx";
import { movedText } from "./OrganizeList.tsx";
import { TabNameField, useTabName } from "./TabNameField.tsx";

/**
 * What each dialog of the tabs takes: its open state, its close, and the control that opened it. At the close the focus
 * goes back to that control, also after a change in the dialog that moved the focus in it.
 */
export type ShownDialog = { open: boolean; onClose: () => void; back: RefObject<HTMLElement | null> };

/** The question of a delete: the tab, its Delete button, and the control of the next row. */
type Asked = { tab: SheetTab; button: HTMLElement; next: HTMLElement | null };

/** A small label after the name of a row, in the label style. */
function RowLabel({ children }: { children: string }) {
  return (
    <span className="shrink-0">
      <Label>{children}</Label>
    </span>
  );
}

/** The field of a user tab in its row, for its new name, with Save and Cancel. Escape in the field cancels. */
function RenameRow({ tab, taken, onSave, onCancel }: { tab: SheetTab; taken: readonly string[]; onSave: (name: string) => void; onCancel: () => void }) {
  const name = useTabName(taken, onSave, tab.label);
  return (
    <div className="flex min-w-0 flex-1 items-start gap-2 pt-1">
      <div className="min-w-0 flex-1">
        <TabNameField
          label={`The name of the tab ${tab.label}`}
          value={name.value}
          onChange={name.change}
          problem={name.problem}
          onEnter={name.give}
          onEscape={onCancel}
          autoFocus
        />
      </div>
      <Button size="small" variant="solid" className="mt-5" onClick={name.give}>
        Save
      </Button>
      <Button size="small" className="mt-5" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}

export interface EditTabsProps extends ShownDialog {
  /** Each tab, in the order of the row, also the hidden tabs (orderedTabs). */
  tabs: readonly SheetTab[];
  organization: Organization;
  onChange: (next: Organization) => void;
  /** The text of the last change, for the status line of the box and of the dialog. */
  said: string;
  setSaid: (text: string) => void;
  onAdd: (name: string) => void;
  onHide: (tab: SheetTab, hidden: boolean) => void;
  onDelete: (tab: SheetTab) => void;
}

/** The Edit tabs dialog. It opens from the footer in the Organize mode. */
export function EditTabsDialog({ open, onClose, back, tabs, organization, onChange, said, setSaid, onAdd, onHide, onDelete }: EditTabsProps) {
  const [renaming, setRenaming] = useState<string | null>(null);
  // The question of a delete. It keeps its text while it closes; `asking` is its open state.
  const [asked, setAsked] = useState<Asked | null>(null);
  const [asking, setAsking] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const backTo = useRef<HTMLElement | null>(null);
  // The Rename buttons by tab id. After Save or Cancel of a rename, the focus goes back to the Rename button of its row.
  const renameButtons = useRef(new Map<string, HTMLButtonElement>());
  const [renamed, setRenamed] = useState<string | null>(null);
  useEffect(() => {
    if (renamed === null) return;
    renameButtons.current.get(renamed)?.focus();
    setRenamed(null);
  }, [renamed]);
  const endRename = (tabId: string) => {
    setRenaming(null);
    setRenamed(tabId);
  };
  const newName = useTabName(takenNames(tabs), (name) => {
    onAdd(name);
    newName.clear();
  });
  const rest = tabs.filter((tab) => tab.id !== "all");
  const shown = rest.map((tab) => tab.id);

  /** The first control of the row after `index`, or of the row before it when it is the last, or the field New tab. */
  const afterDelete = (index: number): HTMLElement | null => {
    const rows = list.current?.querySelectorAll(":scope > ul > li") ?? [];
    const row = rows[index + 1] ?? rows[index - 1];
    return row?.querySelector<HTMLElement>("button:not([disabled])") ?? field.current?.querySelector("input") ?? null;
  };
  // A tab with entries in the record asks first, also with ids that no entry has now. The question gives the focus back to Delete on Cancel, and to the next row after the
  // delete: the answer sets the place before the question closes.
  const remove = (tab: SheetTab, index: number, button: HTMLElement) => {
    const next = afterDelete(index);
    const saved = organization.userTabs?.find((user) => user.id === tab.id)?.items ?? [];
    if (saved.length > 0) {
      setAsked({ tab, button, next });
      setAsking(true);
      return;
    }
    onDelete(tab);
    next?.focus();
  };
  const answer = (yes: boolean) => {
    if (!asked) return;
    backTo.current = yes ? asked.next : asked.button;
    if (yes) onDelete(asked.tab);
    setAsking(false);
  };

  const controls = (tab: SheetTab, index: number) => {
    if (!tab.user) {
      return (
        <Button size="small" className="ml-auto shrink-0" aria-label={`${tab.hidden ? "Show" : "Hide"} ${tab.label}`} onClick={() => onHide(tab, !tab.hidden)}>
          {tab.hidden ? "Show" : "Hide"}
        </Button>
      );
    }
    return (
      <span className="ml-auto flex shrink-0 gap-1.5">
        <Button
          size="small"
          ref={(button) => {
            if (button) renameButtons.current.set(tab.id, button);
            else renameButtons.current.delete(tab.id);
          }}
          aria-label={`Rename ${tab.label}`}
          onClick={() => setRenaming(tab.id)}
        >
          Rename
        </Button>
        <Button size="small" aria-label={`Delete ${tab.label}`} onClick={(event) => remove(tab, index, event.currentTarget)}>
          Delete
        </Button>
      </span>
    );
  };
  const rows: MoveListItem[] = rest.map((tab, index) => ({
    id: tab.id,
    name: tab.label,
    content:
      renaming === tab.id ? (
        <RenameRow
          tab={tab}
          taken={takenNames(tabs, tab.id)}
          onSave={(name) => {
            onChange(renameUserTab(organization, tab.id, name));
            endRename(tab.id);
          }}
          onCancel={() => endRename(tab.id)}
        />
      ) : (
        <>
          <span className={`truncate ${MOVE_ROW_NAME}`}>{tab.label}</span>
          {tab.user && <RowLabel>Your tab</RowLabel>}
          {tab.hidden && <RowLabel>Hidden</RowLabel>}
          {controls(tab, index)}
        </>
      ),
  }));
  const onMove = (move: MoveListMove) => {
    onChange(moveTab(organization, shown, move.from, move.to));
    setSaid(movedText(rows[move.from].name, move, rows.length));
  };

  return (
    <Dialog
      open={open}
      finalFocus={back}
      title="Edit tabs"
      size="narrow"
      onOpenChange={(next) => !next && onClose()}
      footer={false}
      actions={
        <Button variant="solid" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="grid gap-3">
        <p role="status" className="sr-only">
          {said}
        </p>
        <div className="grid gap-1.5">
          {/* pl-7.5 (30px): the name lines up with the names of the move rows, after the 4px padding, the grip and the gap. */}
          <div className="flex min-h-9 items-center gap-2 rounded border border-rule bg-panel py-1 pr-1.5 pl-7.5">
            <span className={MOVE_ROW_NAME}>All</span>
            <span className="ml-auto">
              <RowLabel>Always first</RowLabel>
            </span>
          </div>
          <div ref={list}>
            <MoveList label="Tabs" items={rows} onMove={onMove} />
          </div>
        </div>
        <div ref={field} className="flex items-start gap-2 border-t border-rule pt-3">
          <div className="min-w-0 flex-1">
            <TabNameField label="New tab" value={newName.value} onChange={newName.change} problem={newName.problem} onEnter={newName.give} />
          </div>
          <Button icon="plus" className="mt-5 shrink-0" onClick={newName.give}>
            Add the tab
          </Button>
        </div>
      </div>
      <AlertDialog open={asking} finalFocus={backTo} message={`Delete the tab ${asked?.tab.label ?? ""}?`} action="Delete the tab" onAnswer={answer}>
        <p className="m-0">It has {entryCount(asked?.tab.items.length ?? 0)}. Each entry stays in the All tab and in the tab of its source.</p>
      </AlertDialog>
    </Dialog>
  );
}
