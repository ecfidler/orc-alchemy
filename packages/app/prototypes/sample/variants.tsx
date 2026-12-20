import { AddButton, Button, Dialog, TextInput, XButton } from "@orc-alchemy/ui";
import { useProtoState } from "../kit/index.ts";

/** Sample data: SRD 5.1 adventuring gear. */
const START = ["Backpack", "Bedroll", "Rations (1 day)", "Tinderbox", "Waterskin"];

function useGear() {
  const [items, setItems] = useProtoState("items", START);
  const add = (name: string) => name.trim() && setItems((list) => [...list, name.trim()]);
  const remove = (index: number) => setItems((list) => list.filter((_, at) => at !== index));
  return { items, add, remove };
}

function GearList({ items, remove, columns = false }: { items: string[]; remove: (index: number) => void; columns?: boolean }) {
  return (
    <ul className={columns ? "grid grid-cols-2 gap-x-6 max-md:grid-cols-1" : "grid"}>
      {items.map((item, index) => (
        <li key={`${item}-${index}`} className="flex min-h-10 items-center justify-between gap-3 border-rule border-b">
          <span>{item}</span>
          <XButton aria-label={`Remove ${item}`} onClick={() => remove(index)} />
        </li>
      ))}
    </ul>
  );
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto grid max-w-3xl gap-4 px-8 py-6 max-md:px-4">
      <h1 className="font-semibold text-[30px] leading-tight">Equipment</h1>
      {children}
    </main>
  );
}

export function Today() {
  const { items, add, remove } = useGear();
  const [draft, setDraft] = useProtoState("draft", "");
  return (
    <Page>
      <GearList items={items} remove={remove} />
      <div className="flex flex-wrap items-center gap-2">
        <TextInput value={draft} onValueChange={setDraft} aria-label="New item" />
        <Button
          onClick={() => {
            add(draft);
            setDraft("");
          }}
        >
          Add
        </Button>
      </div>
    </Page>
  );
}

export function AddOnTop() {
  const { items, add, remove } = useGear();
  const [draft, setDraft] = useProtoState("draft", "");
  return (
    <Page>
      <div className="flex flex-wrap items-center gap-2">
        <TextInput value={draft} onValueChange={setDraft} aria-label="New item" />
        <Button
          variant="solid"
          icon="plus"
          onClick={() => {
            add(draft);
            setDraft("");
          }}
        >
          Add
        </Button>
      </div>
      <GearList items={items} remove={remove} columns />
    </Page>
  );
}

export function AddInDialog() {
  const { items, add, remove } = useGear();
  const [open, setOpen] = useProtoState("dialog", false);
  const [draft, setDraft] = useProtoState("draft", "");
  return (
    <Page>
      <GearList items={items} remove={remove} />
      <AddButton label="Add an item" onClick={() => setOpen(true)} aria-haspopup="dialog" />
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Add an item"
        size="narrow"
        actions={
          <Button
            variant="solid"
            onClick={() => {
              add(draft);
              setDraft("");
              setOpen(false);
            }}
          >
            Add
          </Button>
        }
      >
        <TextInput value={draft} onValueChange={setDraft} aria-label="Name" width="full" />
      </Dialog>
    </Page>
  );
}
