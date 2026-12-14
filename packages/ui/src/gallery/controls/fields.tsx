// The field sections of the gallery (ORC-417): Field and its parts, TextInput, TextArea, NumberField, AmountField, NoteSpace and FileField.
import { useState } from "react";
import { AmountField, NoteSpace, useAmount } from "../../AmountField.tsx";
import { Button } from "../../Button.tsx";
import { Field, FieldErrors, FieldLabel, Fieldset, SectionHeadings } from "../../Field.tsx";
import { FileField } from "../../FileField.tsx";
import { NumberField } from "../../NumberField.tsx";
import { TextArea, TextInput } from "../../TextInput.tsx";
import { Example, Examples, type GallerySection, Said } from "../parts.tsx";

function Fields() {
  const [city, setCity] = useState("");
  const [street, setStreet] = useState("Long Street");
  const [town, setTown] = useState("Porto");
  const [opens, setOpens] = useState("18:00");
  const [closes, setCloses] = useState("09:00");
  const [blocks, setBlocks] = useState([1]);
  const cityErrors = city.trim() === "" ? ["Type the name of a city."] : [];
  // A text compare is correct for times in the form 00:00.
  const hourErrors = opens >= closes ? ["The shop closes before it opens."] : [];
  return (
    <Examples stack>
      <Example label="Field with a label: clear the text for an error and the danger border, type to remove them">
        <Field label="City" errors={cityErrors}>
          <FieldLabel label="City">
            <TextInput value={city} onValueChange={setCity} />
          </FieldLabel>
        </Field>
      </Example>
      <Example label="Field with no errors">
        <Field label="Street" errors={[]}>
          <FieldLabel label="Street">
            <TextInput value={street} onValueChange={setStreet} />
          </FieldLabel>
        </Field>
      </Example>
      <Example label="Field errors alone: the errors of a whole form">
        <FieldErrors label="Order" errors={["The order has no items.", "The date is in the past."]} />
      </Example>
      <Example label="Fieldset, plain">
        <Fieldset legend="Delivery">
          <FieldLabel label="Town">
            <TextInput value={town} onValueChange={setTown} width="short" />
          </FieldLabel>
        </Fieldset>
      </Example>
      <Example label="Fieldset with errors: make the times correct to remove them">
        <Fieldset legend="Opening hours" errors={hourErrors}>
          <div className="flex flex-wrap gap-3">
            <FieldLabel label="Opens">
              <TextInput value={opens} onValueChange={setOpens} width="short" />
            </FieldLabel>
            <FieldLabel label="Closes">
              <TextInput value={closes} onValueChange={setCloses} width="short" />
            </FieldLabel>
          </div>
        </Fieldset>
      </Example>
      <Example label="Fieldset as a section, with blocks that have an action">
        <Fieldset legend="Parts" look="section">
          {blocks.length === 0 && <p className="text-sm text-ink-muted">No parts.</p>}
          {blocks.map((n) => (
            <Fieldset
              key={n}
              legend={`Part ${n}`}
              name={`Part ${n}, added by you`}
              look="block"
              action={
                <Button variant="link" aria-label={`Remove part ${n}`} onClick={() => setBlocks(blocks.filter((b) => b !== n))}>
                  Remove
                </Button>
              }
            >
              <p className="text-sm text-ink-muted">The controls of the part go here.</p>
            </Fieldset>
          ))}
          <Button size="small" icon="plus" className="mt-2" onClick={() => setBlocks([...blocks, Math.max(0, ...blocks) + 1])}>
            Add a part
          </Button>
        </Fieldset>
      </Example>
      <Example label="Section fieldsets in SectionHeadings: each title is also a heading of level 2">
        <SectionHeadings level={2}>
          <Fieldset legend="Basics" look="section">
            <p className="text-sm text-ink-muted">The look is the same. A screen reader finds the section in its list of headings.</p>
          </Fieldset>
        </SectionHeadings>
      </Example>
    </Examples>
  );
}

function TextInputs() {
  const [normal, setNormal] = useState("Rotterdam");
  const [short, setShort] = useState("NL");
  const [full, setFull] = useState("A long line of text that takes the full width of its column");
  const [note, setNote] = useState("Leave the box at the door.\nRing the bell twice.");
  const [second, setSecond] = useState("");
  return (
    <Examples stack>
      <Example label="Normal width (default)">
        <FieldLabel label="City">
          <TextInput value={normal} onValueChange={setNormal} />
        </FieldLabel>
      </Example>
      <Example label="Short">
        <FieldLabel label="Code">
          <TextInput value={short} onValueChange={setShort} width="short" />
        </FieldLabel>
      </Example>
      <Example label="Full width, named by aria-label">
        <TextInput aria-label="Description" value={full} onValueChange={setFull} width="full" />
      </Example>
      <Example label="Text area">
        <FieldLabel label="Note">
          <TextArea value={note} onValueChange={setNote} rows={3} />
        </FieldLabel>
      </Example>
      <Example label="Text area, empty">
        <TextArea aria-label="Second note" value={second} onValueChange={setSecond} rows={2} />
      </Example>
    </Examples>
  );
}

function NumberFields() {
  const [plain, setPlain] = useState<number | null>(1000);
  const [empty, setEmpty] = useState<number | null>(null);
  const [step, setStep] = useState<number | null>(5);
  const [committed, setCommitted] = useState<number | null>(5);
  return (
    <Examples>
      <Example label="A number">
        <FieldLabel label="Count">
          <NumberField value={plain} onValueChange={setPlain} className="w-24" />
        </FieldLabel>
      </Example>
      <Example label="Empty">
        <FieldLabel label="Weight">
          <NumberField value={empty} onValueChange={setEmpty} className="w-24" />
        </FieldLabel>
      </Example>
      <Example label="From 0 to 10, committed">
        <FieldLabel label="Crates">
          <NumberField value={step} onValueChange={setStep} onValueCommitted={setCommitted} stepFromValue min={0} max={10} className="w-24" />
        </FieldLabel>
        <p className="mt-1 text-sm text-ink-muted">Committed: {committed ?? "none"}</p>
      </Example>
      <Example label="Disabled">
        <NumberField aria-label="Locked count" value={12} onValueChange={() => {}} disabled className="w-24" />
      </Example>
    </Examples>
  );
}

function AmountFields() {
  const amount = useAmount();
  const hidden = useAmount(3);
  const [stock, setStock] = useState(0);
  const [note, setNote] = useState<string | null>("The shop is closed today.");
  return (
    <Examples>
      <Example label="With a label: add with no number for the note">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            amount.submit((n) => setStock(stock + n));
          }}
        >
          <AmountField amount={amount} label="Apples" max={99} className="w-20" />
          <Button type="submit" variant="solid" size="small">
            Add
          </Button>
        </form>
        <NoteSpace note={amount.note} />
        <p className="text-sm text-ink-muted">In stock: {stock}</p>
      </Example>
      <Example label="Label hidden, a number at first">
        <AmountField amount={hidden} label="Pears" showLabel={false} className="w-20" />
      </Example>
      <Example label="Note space, with and without a note">
        <Button size="small" onClick={() => setNote(note === null ? "The shop is closed today." : null)}>
          {note === null ? "Show the note" : "Hide the note"}
        </Button>
        <div className="border-b border-rule">
          <NoteSpace note={note} />
        </div>
      </Example>
    </Examples>
  );
}

function FileFields() {
  const [said, setSaid] = useState("");
  // The slow field reads for 1200 ms, so its busy state shows.
  async function slow(file: File) {
    await new Promise((done) => setTimeout(done, 1200));
    setSaid(`Read ${file.name}.`);
  }
  return (
    <>
      <Examples stack>
        <Example label="With a hint: choose a file, or drop one on the box">
          <FileField label="Load a price list" accept=".csv" hint="A .csv file from the shop." onFile={(file) => setSaid(`Got ${file.name}.`)} />
        </Example>
        <Example label="Slow: busy while it reads the file">
          <FileField label="Load a slow file" onFile={slow} />
        </Example>
        <Example label="Disabled">
          <FileField label="Load a locked file" hint="The shop is closed today." onFile={() => {}} disabled />
        </Example>
      </Examples>
      <Said>{said}</Said>
    </>
  );
}

export const FIELD_SECTIONS: readonly GallerySection[] = [
  { id: "field", title: "Field and fieldset", shows: ["Field", "FieldErrors", "FieldLabel", "Fieldset", "SectionHeadings"], Body: Fields },
  { id: "text-input", title: "Text input and text area", shows: ["TextInput", "TextArea"], Body: TextInputs },
  { id: "number-field", title: "Number field", shows: ["NumberField"], Body: NumberFields },
  { id: "amount-field", title: "Amount field and note space", shows: ["AmountField", "NoteSpace"], Body: AmountFields },
  { id: "file-field", title: "File field", shows: ["FileField"], Body: FileFields },
];
