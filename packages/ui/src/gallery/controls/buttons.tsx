// The button sections of the gallery (ORC-417): Button, ReasonButton, useTooltip, ButtonLink, XButton, Toggle, ToggleGroup and SplitButton.
import { useState } from "react";
import { Button, ButtonLink, XButton } from "../../Button.tsx";
import { ReasonButton } from "../../ReasonButton.tsx";
import { SplitButton, type SplitButtonItem } from "../../SplitButton.tsx";
import { Toggle, ToggleGroup } from "../../Toggle.tsx";
import { useTooltip } from "../../Tooltip.tsx";
import { Example, Examples, type GallerySection, Said, useFakeBusy } from "../parts.tsx";

function Buttons() {
  const [said, setSaid] = useState("Click a button.");
  const [current, setCurrent] = useState("Pears");
  const [busy, startBusy] = useFakeBusy(() => setSaid("Saved."));
  const save = () => {
    startBusy();
    setSaid("Saving…");
  };
  const click = (text: string) => () => setSaid(`You clicked "${text}".`);
  return (
    <>
      <Examples>
        <Example label="Ghost (default)">
          <Button onClick={click("Ghost")}>Ghost</Button>
        </Example>
        <Example label="Solid">
          <Button variant="solid" onClick={click("Solid")}>
            Solid
          </Button>
        </Example>
        <Example label="Link">
          <Button variant="link" onClick={click("Link")}>
            Link
          </Button>
        </Example>
        <Example label="Plain">
          <Button variant="plain" onClick={click("Plain")}>
            A name in a list
          </Button>
        </Example>
        <Example label="Bare, drawn by its classes">
          <Button variant="bare" className="border border-dashed border-rule-strong px-3 py-1" onClick={click("Bare")}>
            Bare
          </Button>
        </Example>
      </Examples>
      <div className="mt-5">
        <Examples>
          <Example label="Small">
            <Button size="small" onClick={click("Small")}>
              Small
            </Button>
          </Example>
          <Example label="Normal">
            <Button onClick={click("Normal")}>Normal</Button>
          </Example>
          <Example label="Large">
            <Button size="large" variant="solid" onClick={click("Large")}>
              Large
            </Button>
          </Example>
          <Example label="With an icon">
            <Button icon="download" onClick={click("Download")}>
              Download
            </Button>
          </Example>
          <Example label="Icon alone">
            <Button icon="trash" aria-label="Delete the basket" onClick={click("Delete the basket")} />
          </Example>
          <Example label="Disabled">
            <Button disabled>Disabled</Button>
          </Example>
          <Example label="Solid, disabled">
            <Button variant="solid" disabled>
              Disabled
            </Button>
          </Example>
          <Example label="aria-busy">
            <Button variant="solid" icon="save" aria-busy={busy || undefined} disabled={busy} onClick={save}>
              Save
            </Button>
          </Example>
        </Examples>
      </div>
      <div className="mt-5">
        <Examples stack>
          <Example label="aria-current: the current one shows as solid">
            <div className="flex flex-wrap gap-2">
              {["Apples", "Pears", "Plums"].map((fruit) => (
                <Button key={fruit} aria-current={current === fruit ? "true" : undefined} onClick={() => setCurrent(fruit)}>
                  {fruit}
                </Button>
              ))}
            </div>
          </Example>
          <Example label="Wide">
            <Button wide icon="plus" onClick={click("Add a row")}>
              Add a row
            </Button>
          </Example>
        </Examples>
      </div>
      <Said>{said}</Said>
    </>
  );
}

function ButtonLinks() {
  return (
    <Examples>
      <Example label="Ghost (default)">
        <ButtonLink render={<a href="#button-link" />}>Open the list</ButtonLink>
      </Example>
      <Example label="Solid, with an icon">
        <ButtonLink variant="solid" icon="external" render={<a href="#button-link" />}>
          Open the map
        </ButtonLink>
      </Example>
      <Example label="Small">
        <ButtonLink size="small" render={<a href="#button-link" />}>
          Small
        </ButtonLink>
      </Example>
      <Example label="Large">
        {/* The link is inline, so a flex row gives the large size its full height. */}
        <div className="flex">
          <ButtonLink size="large" render={<a href="#button-link" />}>
            Large
          </ButtonLink>
        </div>
      </Example>
    </Examples>
  );
}

const TOOLS = ["Hammer", "Saw", "Chisel"];

function XButtons() {
  const [tools, setTools] = useState(TOOLS);
  const [busy, startBusy] = useFakeBusy();
  return (
    <Examples>
      <Example label="Normal: removes a row">
        <ul className="min-w-40">
          {tools.map((tool) => (
            <li key={tool} className="flex items-center justify-between gap-3 border-b border-rule py-1">
              {tool}
              <XButton aria-label={`Remove ${tool}`} onClick={() => setTools(tools.filter((t) => t !== tool))} />
            </li>
          ))}
          {tools.length === 0 && <li className="py-1 text-sm text-ink-muted">No tools.</li>}
        </ul>
        {tools.length < TOOLS.length && (
          <Button variant="link" className="mt-1" onClick={() => setTools(TOOLS)}>
            Put the tools back
          </Button>
        )}
      </Example>
      <Example label="Small">
        <XButton size="small" aria-label="Remove the note" />
      </Example>
      <Example label="With the pixel icon, as on a toast">
        <XButton icon aria-label="Remove the message" />
      </Example>
      <Example label="Disabled">
        <XButton aria-label="Remove the lock" disabled />
      </Example>
      <Example label="Busy: click it">
        <XButton aria-label="Remove the file" busy={busy} onClick={startBusy} />
      </Example>
    </Examples>
  );
}

const COLORS = [
  ["red", "Red"],
  ["green", "Green"],
  ["blue", "Blue"],
] as const;

function Toggles() {
  const [bold, setBold] = useState(false);
  const [pin, setPin] = useState(true);
  const [bare, setBare] = useState(false);
  const [one, setOne] = useState<string[]>(["green"]);
  const [some, setSome] = useState<string[]>(["red", "blue"]);
  // The group's value holds the pressed toggles; each toggle adds or removes its own value.
  const press = (values: string[], set: (next: string[]) => void, multiple: boolean) => (value: string) => (pressed: boolean) =>
    set(pressed ? (multiple ? [...values, value] : [value]) : values.filter((v) => v !== value));
  const pressOne = press(one, setOne, false);
  const pressSome = press(some, setSome, true);
  return (
    <Examples>
      <Example label="Toggle alone">
        <Toggle pressed={bold} onPressedChange={setBold}>
          {bold ? "Bold is on" : "Bold is off"}
        </Toggle>
      </Example>
      <Example label="Pressed at first">
        <Toggle pressed={pin} onPressedChange={setPin}>
          Pin
        </Toggle>
      </Example>
      <Example label="Disabled">
        <Toggle disabled>Disabled</Toggle>
      </Example>
      <Example label="Bare, drawn by its classes">
        <Toggle
          variant="bare"
          pressed={bare}
          onPressedChange={setBare}
          className="border border-rule px-2 py-1 data-[pressed]:bg-ink data-[pressed]:text-paper"
        >
          Bare
        </Toggle>
      </Example>
      <Example label="Group: one pressed">
        <ToggleGroup aria-label="Color" value={one} className="flex flex-wrap gap-2">
          {COLORS.map(([value, text]) => (
            <Toggle key={value} value={value} onPressedChange={pressOne(value)}>
              {text}
            </Toggle>
          ))}
        </ToggleGroup>
      </Example>
      <Example label="Group: multiple">
        <ToggleGroup aria-label="Colors" multiple value={some} className="flex flex-wrap gap-2">
          {COLORS.map(([value, text]) => (
            <Toggle key={value} value={value} onPressedChange={pressSome(value)}>
              {text}
            </Toggle>
          ))}
        </ToggleGroup>
      </Example>
      <Example label="Group: disabled">
        <ToggleGroup aria-label="Colors, locked" disabled value={["red"]} className="flex flex-wrap gap-2">
          {COLORS.map(([value, text]) => (
            <Toggle key={value} value={value}>
              {text}
            </Toggle>
          ))}
        </ToggleGroup>
      </Example>
    </Examples>
  );
}

const SHIP_ITEMS: SplitButtonItem<string>[] = [
  { value: "train", label: "By train", detail: "+2 days", aside: "3 left" },
  { value: "boat", label: "By boat", detail: "+9 days", aside: "1 left" },
  { value: "air", label: "By air", detail: "+1 day", aside: "none left", disabled: true },
];

function SplitButtons() {
  const [said, setSaid] = useState("Click a part.");
  const send = () => setSaid("Sent by road.");
  const pick = (value: string) => setSaid(`Sent: ${SHIP_ITEMS.find((item) => item.value === value)?.label ?? value}.`);
  return (
    <>
      <Examples>
        <Example label="Solid (default), with a menu">
          <SplitButton aria-label="Send the crate" menuLabel="Other ways to send" items={SHIP_ITEMS} onPick={pick} onClick={send}>
            Send by road
          </SplitButton>
        </Example>
        <Example label="Ghost, small, with an icon">
          <SplitButton
            variant="ghost"
            size="small"
            icon="arrow"
            menuLabel="Other ways to send"
            items={SHIP_ITEMS.map(({ value, label }) => ({ value, label }))}
            onPick={pick}
            onClick={send}
          >
            Send
          </SplitButton>
        </Example>
        <Example label="Large, with a menu note">
          <SplitButton size="large" menuLabel="Other ways to send" items={SHIP_ITEMS} menuNote="Prices change each week." onPick={pick} onClick={send}>
            Send by road
          </SplitButton>
        </Example>
        <Example label="Main part disabled">
          <SplitButton disabled menuLabel="Other ways to send" items={SHIP_ITEMS} onPick={pick} onClick={send}>
            Send by road
          </SplitButton>
        </Example>
        <Example label="Menu disabled">
          <SplitButton menuDisabled menuLabel="Other ways to send" items={SHIP_ITEMS} onPick={pick} onClick={send}>
            Send by road
          </SplitButton>
        </Example>
        <Example label="Empty list: a plain button">
          <SplitButton menuLabel="Other ways to send" items={[]} onClick={send}>
            Send by road
          </SplitButton>
        </Example>
      </Examples>
      <Said>{said}</Said>
    </>
  );
}

/** A shelf for three baskets: the button that adds one is disabled with a reason while the shelf is full. */
function ReasonButtons() {
  const [baskets, setBaskets] = useState(3);
  return (
    <>
      <Examples>
        <Example label="Disabled when the shelf is full">
          <ReasonButton
            icon="up"
            reason={baskets === 3 ? "You cannot add a basket: the shelf has space for 3 baskets." : null}
            onClick={() => setBaskets((n) => n + 1)}
          >
            Add a basket
          </ReasonButton>
        </Example>
        <Example label="Makes a place">
          <Button disabled={baskets === 0} onClick={() => setBaskets((n) => n - 1)}>
            Take a basket away
          </Button>
        </Example>
      </Examples>
      <Said>{`Baskets on the shelf: ${baskets}`}</Said>
    </>
  );
}

/** Two controls with a tooltip: one shows it on a tap too, and one keeps its click. */
function Tooltips() {
  const [count, setCount] = useState(0);
  const price = useTooltip({ content: "The price before the sale: 12", align: "center", hidesOnScroll: true });
  const adds = useTooltip({ content: "Adds one pear", press: "hide" });
  return (
    <>
      <Examples>
        <Example label="A number: point at it, or tap it">
          <Button variant="bare" {...price.trigger}>
            9
          </Button>
          {price.tooltip}
        </Example>
        <Example label="A button that keeps its click: a press hides the tooltip">
          <Button {...adds.trigger} onClick={() => setCount((n) => n + 1)}>
            Add
          </Button>
          {adds.tooltip}
        </Example>
      </Examples>
      <Said>{`Pears: ${count}`}</Said>
    </>
  );
}

export const BUTTON_SECTIONS: readonly GallerySection[] = [
  { id: "button", title: "Button", shows: ["Button"], Body: Buttons },
  { id: "reason-button", title: "Reason button", shows: ["ReasonButton"], Body: ReasonButtons },
  { id: "tooltip", title: "Tooltip", shows: [], Body: Tooltips },
  { id: "button-link", title: "Button link", shows: ["ButtonLink"], Body: ButtonLinks },
  { id: "x-button", title: "X button", shows: ["XButton"], Body: XButtons },
  { id: "toggle", title: "Toggle and toggle group", shows: ["Toggle", "ToggleGroup"], Body: Toggles },
  { id: "split-button", title: "Split button", shows: ["SplitButton"], Body: SplitButtons },
];
