// The controls of the tabs in the Organize mode of the box "Features & traits" (ORC-475,
// docs/design/features-and-traits.md "A user tab", "A tab name" and "Reset"): the plus at the end of the tab row and
// its New tab dialog, Add entries of a user tab, Edit tabs and Reset in the footer, and their dialogs. Each change saves
// at once as one sheet change, and the status line of the box says what it did.
import { AlertDialog, Button, Checkbox, Dialog, Fieldset } from "@orc-alchemy/ui";
import { type ReactNode, useRef, useState } from "react";
import type { Organization } from "../engine/organization.ts";
import { tabItemId } from "../features/organize.ts";
import { itemName } from "../features/tabs.ts";
import {
  addUserTab,
  deleteUserTab,
  entryCount,
  hasOrganization,
  resetLines,
  type SheetTab,
  setTabHidden,
  takenNames,
  toggleCopy,
} from "../features/user-tabs.ts";
import { EditTabsDialog, type ShownDialog } from "./EditTabsDialog.tsx";
import { FooterLinks } from "./FeaturesParts.tsx";
import { TabNameField, useTabName } from "./TabNameField.tsx";

/** The New tab dialog of the plus: one field and the button "Add the tab". */
function NewTabDialog({ open, onClose, back, taken, onAdd }: ShownDialog & { taken: readonly string[]; onAdd: (name: string) => void }) {
  const name = useTabName(taken, onAdd);
  return (
    <Dialog
      open={open}
      finalFocus={back}
      size="narrow"
      title="New tab"
      onOpenChange={(next) => !next && onClose()}
      actions={
        <Button variant="solid" icon="plus" onClick={name.give}>
          Add the tab
        </Button>
      }
    >
      <TabNameField label="The name of the new tab" value={name.value} onChange={name.change} problem={name.problem} onEnter={name.give} />
    </Dialog>
  );
}

/** "with its 3 options", for a group in Add entries. */
const optionsText = (count: number) => `with its ${count} ${count === 1 ? "option" : "options"}`;

/**
 * The Add entries dialog of a user tab: each tab item of the character by app tab, also of a hidden tab, with a
 * checkbox. A change of a box saves at once. A line above the list counts the entries of the tab.
 */
function AddEntriesDialog({
  open,
  onClose,
  back,
  tab,
  appTabs,
  onToggle,
}: ShownDialog & {
  tab: SheetTab;
  appTabs: readonly SheetTab[];
  onToggle: (itemId: string) => void;
}) {
  const inTab = new Set(tab.items.map(tabItemId));
  return (
    <Dialog
      open={open}
      finalFocus={back}
      size="narrow"
      title={`Add entries to ${tab.label}`}
      onOpenChange={(next) => !next && onClose()}
      footer={false}
      actions={
        <Button variant="solid" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="grid gap-4">
        <p role="status" className="m-0 font-sans text-[12.5px] text-ink-muted">
          {entryCount(tab.items.length)} in this tab
        </p>
        {appTabs.map((app) => (
          <Fieldset key={app.id} legend={app.hidden ? `${app.label} (hidden tab)` : app.label}>
            <div className="grid gap-1.5">
              {app.items.map((item) => {
                const id = tabItemId(item);
                const options = item.kind === "entry" ? 0 : item.options.length;
                const label = (
                  <>
                    {itemName(item)}
                    {options > 0 && " "}
                    {options > 0 && <span className="text-ink-muted">{optionsText(options)}</span>}
                  </>
                );
                return <Checkbox key={id} label={label} checked={inTab.has(id)} onCheckedChange={() => onToggle(id)} />;
              })}
            </div>
          </Fieldset>
        ))}
      </div>
    </Dialog>
  );
}

/** The Reset dialog: the lines of the organization that go, and that closed entries and spent uses stay. */
function ResetDialog({ open, back, lines, onAnswer }: Omit<ShownDialog, "onClose"> & { lines: readonly string[]; onAnswer: (yes: boolean) => void }) {
  return (
    <AlertDialog open={open} finalFocus={back} message="Reset Features & traits?" action="Reset" onAnswer={onAnswer}>
      <p className="m-0">This removes the organization of this character:</p>
      {lines.length > 0 && (
        <ul className="m-0 grid gap-1 pl-5">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <p className="m-0">Closed entries and spent uses stay as they are.</p>
    </AlertDialog>
  );
}

/** The dialog of the tabs that is open, or null. */
type DialogName = "new" | "add" | "edit" | "reset" | null;

/** What the box gives the controls of the tabs. `openTab` opens a tab as a click on it does. */
export interface TabControlsProps {
  tabs: readonly SheetTab[];
  open: SheetTab;
  organization: Organization;
  onOrganization?: (next: Organization) => void;
  organizing: boolean;
  said: string;
  setSaid: (text: string) => void;
  openTab: (id: string) => void;
}

/** The parts of the controls of the tabs: each is undefined when it does not show. */
export interface TabControls {
  /** The plus at the end of the tab row: only in the Organize mode. */
  plus?: ReactNode;
  /** Add entries, for the status line, when a user tab is open in the mode. */
  addEntries?: ReactNode;
  /** Edit tabs and Reset, for the start of the footer in the mode. */
  lead?: ReactNode;
  /** The dialogs. */
  dialogs?: ReactNode;
}

/** The controls of the tabs of the box, with their dialogs. Without `onOrganization` the box has none. */
export function useTabControls({ tabs, open, organization, onOrganization, organizing, said, setSaid, openTab }: TabControlsProps): TabControls {
  const [dialog, setDialog] = useState<DialogName>(null);
  // Each open of a dialog with a field starts it empty.
  const [opens, setOpens] = useState(0);
  const back = useRef<HTMLElement | null>(null);
  if (!onOrganization || !organizing) return {};
  const write = onOrganization;
  const show = (which: DialogName) => (event: { currentTarget: HTMLElement }) => {
    back.current = event.currentTarget;
    setDialog(which);
    setOpens((n) => n + 1);
  };
  const close = () => setDialog(null);
  const shown = (which: DialogName): ShownDialog => ({ open: dialog === which, onClose: close, back });
  const appTabs = tabs.filter((tab) => tab.id !== "all" && !tab.user);

  const addTab = (name: string) => {
    const next = addUserTab(organization, name);
    write(next.organization);
    openTab(next.id);
    setSaid(`The tab ${name} is new. It has no entries.`);
  };
  const hide = (tab: SheetTab, hidden: boolean) => {
    write(setTabHidden(organization, tab.id, hidden));
    if (hidden && open.id === tab.id) openTab("all");
    setSaid(hidden ? `The tab ${tab.label} is hidden. Its entries stay in the All tab.` : `The tab ${tab.label} shows again.`);
  };
  const remove = (tab: SheetTab) => {
    write(deleteUserTab(organization, tab.id));
    if (open.id === tab.id) openTab("all");
    setSaid(`The tab ${tab.label} is deleted.`);
  };
  const reset = (yes: boolean) => {
    close();
    if (!yes) return;
    write({});
    if (open.user) openTab("all");
    setSaid("Features & traits has the layout of the app again.");
  };

  const plus = <Button variant="bare" icon="plus" aria-label="New tab" title="New tab" onClick={show("new")} />;
  const addEntries = open.user && (
    <Button size="small" icon="plus" onClick={show("add")} className="shrink-0">
      Add entries
    </Button>
  );
  const lead = (
    <FooterLinks>
      <Button variant="link" onClick={show("edit")}>
        Edit tabs
      </Button>
      <Button variant="link" disabled={!hasOrganization(organization)} focusableWhenDisabled onClick={show("reset")}>
        Reset
      </Button>
    </FooterLinks>
  );
  const dialogs = (
    <>
      <NewTabDialog
        key={`new-${opens}`}
        {...shown("new")}
        taken={takenNames(tabs)}
        onAdd={(name) => {
          close();
          addTab(name);
        }}
      />
      {open.user && <AddEntriesDialog {...shown("add")} tab={open} appTabs={appTabs} onToggle={(id) => write(toggleCopy(organization, open.id, id))} />}
      <EditTabsDialog
        key={`edit-${opens}`}
        {...shown("edit")}
        tabs={tabs}
        organization={organization}
        onChange={write}
        said={said}
        setSaid={setSaid}
        onAdd={addTab}
        onHide={hide}
        onDelete={remove}
      />
      <ResetDialog open={dialog === "reset"} back={back} lines={resetLines(organization, tabs)} onAnswer={reset} />
    </>
  );
  return { plus, addEntries: addEntries || undefined, lead, dialogs };
}
