// The gallery sections of the parts that open (ORC-417): Dialog, AlertDialog, ListModal, SmallPopup, SidePanel and Toast.
// Each example has a button that opens its part. The part works and closes as in the app.
import { type ReactNode, useRef, useState } from "react";
import { AlertDialog, useConfirm } from "../../AlertDialog.tsx";
import { Button } from "../../Button.tsx";
import { Dialog } from "../../Dialog.tsx";
import { type ListItem, ListModal } from "../../ListModal.tsx";
import { SidePanel } from "../../SidePanel.tsx";
import { SmallPopup } from "../../SmallPopup.tsx";
import { StepRail } from "../../StepRail.tsx";
import { TextInput } from "../../TextInput.tsx";
import { Toast, type ToastNote, type ToastTone } from "../../Toast.tsx";
import { Example, Examples, type GallerySection, Said } from "../parts.tsx";

/** A button that opens a part, and the part. `part` gets the open state and the function that sets it. */
function Opener({ text, part }: { text: string; part: (open: boolean, setOpen: (open: boolean) => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{text}</Button>
      {part(open, setOpen)}
    </>
  );
}

const CITIES = ["Lisbon", "Oslo", "Lima", "Hanoi", "Accra", "Quito", "Perth", "Riga", "Turin", "Dakar", "Cusco", "Bergen"];

function RenameDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("Notes");
  const [draft, setDraft] = useState(name);
  return (
    <>
      <Button
        onClick={() => {
          setDraft(name);
          setOpen(true);
        }}
      >
        Rename the file
      </Button>
      <Said>The name is {name}.</Said>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Rename the file"
        actions={
          <Button
            variant="solid"
            icon="check"
            onClick={() => {
              setName(draft.trim() || name);
              setOpen(false);
            }}
          >
            Save
          </Button>
        }
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm">Name</span>
          <TextInput value={draft} onValueChange={setDraft} />
        </label>
      </Dialog>
    </>
  );
}

/** The pages of a trip: the last one is longer than the dialog. */
const TRIP = [
  { value: "city", label: "City", left: 1, lines: ["Pick a city."] },
  { value: "train", label: "Train", left: 0, lines: ["The train leaves at noon."] },
  { value: "stops", label: "Stops", left: 2, lines: CITIES.flatMap((city) => [city, `Old ${city}`, `New ${city}`, `North ${city}`, `South ${city}`]) },
];

function StepsDialog() {
  const [page, setPage] = useState("city");
  const lines = TRIP.find(({ value }) => value === page)?.lines ?? [];
  return (
    <Opener
      text="Open a dialog with steps"
      part={(open, setOpen) => (
        <Dialog
          open={open}
          onOpenChange={setOpen}
          footer={false}
          fixedHeight
          title="Plan a trip"
          rail={<StepRail label="Pages" steps={TRIP} current={page} onStepChange={setPage} />}
          actions={
            <Button variant="solid" onClick={() => setOpen(false)}>
              Done
            </Button>
          }
        >
          {lines.map((line) => (
            <p key={line} className="py-1.5">
              {line}
            </p>
          ))}
        </Dialog>
      )}
    />
  );
}

function DialogExamples() {
  return (
    <Examples>
      <Example label="Normal, with Cancel and an action">
        <RenameDialog />
      </Example>
      <Example label="Narrow">
        <Opener
          text="Open a narrow dialog"
          part={(open, setOpen) => (
            <Dialog
              open={open}
              onOpenChange={setOpen}
              size="narrow"
              title="Empty the basket"
              actions={
                <Button variant="solid" onClick={() => setOpen(false)}>
                  Empty it
                </Button>
              }
            >
              <p>The basket has 4 apples and 2 pears. Empty it?</p>
            </Dialog>
          )}
        />
      </Example>
      <Example label="To read: an X and no footer">
        <Opener
          text="Open a dialog to read"
          part={(open, setOpen) => (
            <Dialog open={open} onOpenChange={setOpen} footer={false} title="About the tool">
              {CITIES.map((city) => (
                <p key={city} className="mb-3">
                  The shop in {city} sells the tool. It opens at 9 and closes at 5.
                </p>
              ))}
            </Dialog>
          )}
        />
      </Example>
      <Example label="An X and a footer row of actions">
        <Opener
          text="Open a dialog with actions"
          part={(open, setOpen) => (
            <Dialog
              open={open}
              onOpenChange={setOpen}
              footer={false}
              title="Hammer"
              actions={
                <Button variant="solid" onClick={() => setOpen(false)}>
                  Choose the hammer
                </Button>
              }
            >
              <p>A hammer with a wood handle. It weighs 600 g.</p>
            </Dialog>
          )}
        />
      </Example>
      <Example label="A step rail and a fixed height">
        <StepsDialog />
      </Example>
      <Example label="Wide, with Cancel">
        <Opener
          text="Open a wide dialog"
          part={(open, setOpen) => (
            <Dialog
              open={open}
              onOpenChange={setOpen}
              size="wide"
              title="Compare two cities"
              actions={
                <Button variant="solid" onClick={() => setOpen(false)}>
                  Done
                </Button>
              }
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <p>Lisbon is on the coast. It has seven hills and a long river.</p>
                <p>Oslo is at the end of a fjord. It has a forest at its north edge.</p>
              </div>
            </Dialog>
          )}
        />
      </Example>
      <Example label="Wide and fill, own header, two panes">
        <Opener
          text="Open a wide dialog that fills"
          part={(open, setOpen) => (
            <Dialog
              open={open}
              onOpenChange={setOpen}
              size="wide"
              fill
              footer={false}
              title="Cities"
              header={<p className="text-lg font-medium">Cities, from A to Z</p>}
            >
              <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
                <ul className="min-h-0 flex-1 overflow-y-auto border-b border-rule p-4 sm:border-r sm:border-b-0">
                  {[...CITIES, ...CITIES.map((city) => `New ${city}`)].map((city) => (
                    <li key={city} className="py-1">
                      {city}
                    </li>
                  ))}
                </ul>
                <div className="min-h-0 flex-1 overflow-y-auto p-4">
                  <p>Each pane scrolls apart from the other.</p>
                </div>
              </div>
            </Dialog>
          )}
        />
      </Example>
    </Examples>
  );
}

function ConfirmExample() {
  const [confirm, dialog] = useConfirm();
  const [answer, setAnswer] = useState("No answer yet.");
  return (
    <>
      <Button
        onClick={async () => {
          const yes = await confirm("Paint the fence blue?", "Paint", undefined, { body: <p>The old color goes.</p> });
          setAnswer(yes ? "The answer is yes." : "The answer is no.");
        }}
      >
        Ask with useConfirm
      </Button>
      <Said>{answer}</Said>
      {dialog}
    </>
  );
}

function AlertDialogExamples() {
  const [answer, setAnswer] = useState("No answer yet.");
  return (
    <Examples>
      <Example label="A question with Cancel">
        <Opener
          text="Delete the file"
          part={(open, setOpen) => (
            <AlertDialog
              open={open}
              message="Delete the file? This cannot be undone."
              action="Delete"
              onAnswer={(yes) => {
                setAnswer(yes ? "The file is deleted." : "The file stays.");
                setOpen(false);
              }}
            />
          )}
        />
        <Said>{answer}</Said>
      </Example>
      <Example label="Own cancel text and a body, no icons">
        <Opener
          text="Leave the page"
          part={(open, setOpen) => (
            <AlertDialog open={open} message="Leave the page? The changes are not saved." action="Leave" cancel="Stay" onAnswer={() => setOpen(false)}>
              <ul className="list-disc pl-5">
                <li>The name of the list</li>
                <li>Two new colors</li>
              </ul>
            </AlertDialog>
          )}
        />
      </Example>
      <Example label="A delete with the trash icon on the action">
        <Opener
          text="Delete the note"
          part={(open, setOpen) => (
            <AlertDialog
              open={open}
              message="Delete the note? It has two lines of text."
              action="Delete note"
              actionIcon="trash"
              onAnswer={() => setOpen(false)}
            />
          )}
        />
      </Example>
      <Example label="strong cancel: the button that keeps the work is the solid one">
        <Opener
          text="Leave the form"
          part={(open, setOpen) => (
            <AlertDialog
              open={open}
              message="This form has changes that are not saved. Leave anyway?"
              action="Leave"
              cancel="Stay"
              strong="cancel"
              onAnswer={() => setOpen(false)}
            />
          )}
        />
      </Example>
      <Example label="useConfirm">
        <ConfirmExample />
      </Example>
    </Examples>
  );
}

const FRUITS: ListItem<string>[] = [
  { value: "apple", label: "Apple", example: "Red or green, crisp", group: "Tree fruit" },
  { value: "pear", label: "Pear", example: "Soft and sweet", group: "Tree fruit" },
  { value: "plum", label: "Plum", example: "Small, with a stone", group: "Tree fruit" },
  { value: "grape", label: "Grape", example: "In bunches", group: "Vine fruit" },
  { value: "kiwi", label: "Kiwi", example: "Brown skin, green inside", group: "Vine fruit" },
  { value: "melon", label: "Melon", group: "Vine fruit" },
];

const TOOLS: ListItem<string>[] = [
  { value: "saw", label: "Saw" },
  { value: "drill", label: "Drill", unavailable: "Needs power" },
  { value: "file", label: "File" },
  { value: "plane", label: "Plane", busy: true },
  { value: "lathe", label: "Lathe", unavailable: "In the shop" },
];

function StayOpenModal() {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const left = FRUITS.filter((item) => !picked.includes(item.value));
  return (
    <>
      <Button onClick={() => setOpen(true)}>Add fruit to the basket</Button>
      <Said>{picked.length === 0 ? "The basket is empty." : `The basket has: ${picked.join(", ")}.`}</Said>
      <ListModal
        open={open}
        onOpenChange={setOpen}
        title="Add fruit"
        items={left}
        search
        stayOpen
        picked={picked.length}
        pickedText={(n) => `${n} in the basket`}
        emptyText="All the fruit is in the basket."
        onPick={(value) => setPicked((now) => [...now, value])}
      />
    </>
  );
}

function ListModalExamples() {
  const [fruit, setFruit] = useState("none");
  const [tool, setTool] = useState("none");
  return (
    <Examples>
      <Example label="A pick closes it, with groups">
        <Opener
          text="Pick a fruit"
          part={(open, setOpen) => <ListModal open={open} onOpenChange={setOpen} title="Pick a fruit" items={FRUITS} onPick={setFruit} />}
        />
        <Said>The pick is {fruit}.</Said>
      </Example>
      <Example label="Locked rows, a busy row, Choose mark">
        <Opener
          text="Choose a tool"
          part={(open, setOpen) => <ListModal open={open} onOpenChange={setOpen} title="Choose a tool" mark="Choose" items={TOOLS} onPick={setTool} />}
        />
        <Said>The tool is {tool}.</Said>
      </Example>
      <Example label="Stays open, with search">
        <StayOpenModal />
      </Example>
      <Example label="No rows">
        <Opener
          text="Open an empty list"
          part={(open, setOpen) => (
            <ListModal open={open} onOpenChange={setOpen} title="Add a color" items={[]} emptyText="There are no colors to add." onPick={() => {}} />
          )}
        />
      </Example>
    </Examples>
  );
}

function CountPopup() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(3);
  const [draft, setDraft] = useState("3");
  return (
    <SmallPopup
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(String(count));
        setOpen(next);
      }}
      title="Boxes"
      trigger={<Button>{`Boxes: ${count}`}</Button>}
    >
      <div className="flex flex-wrap items-center gap-2">
        <TextInput aria-label="Number of boxes" width="short" value={draft} onValueChange={setDraft} />
        <Button
          variant="solid"
          onClick={() => {
            const n = Number.parseInt(draft, 10);
            if (Number.isFinite(n)) setCount(n);
            setOpen(false);
          }}
        >
          Set
        </Button>
      </div>
    </SmallPopup>
  );
}

function WidePopup() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  return (
    <div ref={panel} className="max-w-full border border-rule p-2 sm:w-80">
      <div ref={box} className="inline-block">
        <SmallPopup open={open} onOpenChange={setOpen} title="Color" anchor={box} widthOf={panel} trigger={<Button>Color: blue</Button>}>
          <p>The popup is as wide as the panel around the button.</p>
        </SmallPopup>
      </div>
    </div>
  );
}

function SmallPopupExamples() {
  return (
    <Examples>
      <Example label="A field and an action">
        <CountPopup />
      </Example>
      <Example label="The width of a panel">
        <WidePopup />
      </Example>
    </Examples>
  );
}

function SidePanelExample() {
  return (
    <Examples>
      <Example label="A body that scrolls">
        <Opener
          text="Open the side panel"
          part={(open, setOpen) => (
            <SidePanel open={open} onOpenChange={setOpen} title="Cities">
              {CITIES.map((city) => (
                <p key={city} className="mb-3">
                  {city}: the market is open each day from 8 to 6.
                </p>
              ))}
            </SidePanel>
          )}
        />
      </Example>
    </Examples>
  );
}

type ToastState = { status: string; statusKey: number; tone: ToastTone; duration?: number; undo?: boolean };

function ToastExamples() {
  const [state, setState] = useState<ToastState>({ status: "", statusKey: 0, tone: "status" });
  const [note, setNote] = useState<ToastNote | null>(null);
  const [secondNote, setSecondNote] = useState<ToastNote | null>(null);
  const show = (status: string, tone: ToastTone = "status", duration?: number, undo = false) =>
    setState((now) => ({ status, statusKey: now.statusKey + 1, tone, duration, undo }));
  return (
    <Examples>
      <Example label="A status">
        <Button onClick={() => show("The file is saved.")}>Show a status</Button>
      </Example>
      <Example label="An error, red">
        <Button onClick={() => show("The value is from 1 to 20.", "error")}>Show an error</Button>
      </Example>
      <Example label="A short status, 2 seconds">
        <Button onClick={() => show("The color is copied.", "status", 2000)}>Show a short status</Button>
      </Example>
      <Example label="A status with an Undo button">
        <Button onClick={() => show("The row is deleted.", "status", undefined, true)}>Show a status with Undo</Button>
      </Example>
      <Example label="A note with an X, which stays until the X closes it">
        <Button onClick={() => setNote({ text: "The oven is still on.", dismiss: { name: "Dismiss the oven note", onClick: () => setNote(null) } })}>
          Show a note
        </Button>
      </Example>
      <Example label="A note with an action in place of the X">
        <Button onClick={() => setNote({ text: "The oven did not start.", action: { label: "Try again", onClick: () => setNote(null) } })}>
          Show a note with an action
        </Button>
      </Example>
      <Example label="A note with an action and an X">
        <Button
          onClick={() =>
            setNote({
              text: "The oven is now at 200 degrees.",
              action: { label: "Undo", name: "Undo the change of the oven", onClick: () => setNote(null) },
              dismiss: { name: "Dismiss the oven note", onClick: () => setNote(null) },
            })
          }
        >
          Show a note with Undo and an X
        </Button>
      </Example>
      <Example label="A second note, under the first one">
        <Button onClick={() => setSecondNote({ text: "The timer is off.", dismiss: { name: "Dismiss the timer note", onClick: () => setSecondNote(null) } })}>
          Show the second note
        </Button>
      </Example>
      <Toast
        status={state.status}
        statusKey={state.statusKey}
        tone={state.tone}
        duration={state.duration}
        action={state.undo ? { label: "Undo", name: "Undo the delete", onClick: () => show("The row is back.") } : null}
        note={note}
        noteName="Oven note"
        secondNote={secondNote}
        secondNoteName="Timer note"
      />
    </Examples>
  );
}

export const OPEN_SECTIONS: readonly GallerySection[] = [
  { id: "dialog", title: "Dialog", shows: ["Dialog"], Body: DialogExamples },
  { id: "alert-dialog", title: "Alert dialog", shows: ["AlertDialog"], Body: AlertDialogExamples },
  { id: "list-modal", title: "List modal", shows: ["ListModal"], Body: ListModalExamples },
  { id: "small-popup", title: "Small popup", shows: ["SmallPopup"], Body: SmallPopupExamples },
  { id: "side-panel", title: "Side panel", shows: ["SidePanel"], Body: SidePanelExample },
  { id: "toast", title: "Toast", shows: ["Toast"], Body: ToastExamples },
];
