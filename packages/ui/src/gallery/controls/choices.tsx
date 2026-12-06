// The choice sections of the gallery (ORC-417): Checkbox, Radio, RadioGroup, SegmentedToggle and NumberToggle.
import { useId, useState } from "react";
import { Checkbox } from "../../Checkbox.tsx";
import { NumberToggle } from "../../NumberToggle.tsx";
import { Radio, RadioGroup } from "../../Radio.tsx";
import { SegmentedToggle } from "../../SegmentedToggle.tsx";
import { Token, Tokens } from "../../Token.tsx";
import { Example, Examples, type GallerySection } from "../parts.tsx";

function Checkboxes() {
  const [ripe, setRipe] = useState(false);
  const [washed, setWashed] = useState(true);
  const [row, setRow] = useState(false);
  const reasonId = useId();
  return (
    <Examples>
      <Example label="With a label">
        <Checkbox label="Ripe only" checked={ripe} onCheckedChange={setRipe} />
      </Example>
      <Example label="Checked at first">
        <Checkbox label="Washed" checked={washed} onCheckedChange={setWashed} />
      </Example>
      <Example label="No visible label">
        <table className="font-sans text-sm">
          <tbody>
            <tr>
              <td className="pr-3">
                <Checkbox aria-label="Pick Lisbon" checked={row} onCheckedChange={setRow} />
              </td>
              <td>Lisbon</td>
            </tr>
          </tbody>
        </table>
      </Example>
      <Example label="Mixed: some of a group are checked">
        <Checkbox label="All fruit in the basket" checked={false} mixed onCheckedChange={() => {}} />
      </Example>
      <Example label="Busy: the change is on its way">
        <Checkbox label="In the basket" checked={false} onCheckedChange={() => {}} busy />
      </Example>
      <Example label="Disabled">
        <Checkbox label="Sold out" checked={false} onCheckedChange={() => {}} disabled />
      </Example>
      <Example label="Disabled, checked, with a reason">
        <Checkbox label="Organic" checked onCheckedChange={() => {}} disabled aria-describedby={reasonId} />
        <p id={reasonId} className="mt-1 text-sm text-ink-muted">
          The farm sets this.
        </p>
      </Example>
    </Examples>
  );
}

function Radios() {
  const [city, setCity] = useState<string | undefined>(undefined);
  const [size, setSize] = useState<string | undefined>("medium");
  const headingId = useId();
  return (
    <Examples>
      <Example label="None chosen at first">
        <RadioGroup aria-label="City" value={city} onValueChange={setCity} className="flex flex-col gap-1">
          <Radio value="oslo" label="Oslo" />
          <Radio value="lima" label="Lima" />
          <Radio value="kyoto" label="Kyoto" />
        </RadioGroup>
        <p className="mt-1 text-sm text-ink-muted">{city === undefined ? "No city yet." : `City: ${city}.`}</p>
      </Example>
      <Example label="In a row, named by a heading">
        <p id={headingId} className="mb-1 font-sans text-sm font-semibold">
          Box size
        </p>
        <RadioGroup aria-labelledby={headingId} value={size} onValueChange={setSize} className="flex flex-wrap gap-x-4 gap-y-1">
          <Radio value="small" label="Small" />
          <Radio value="medium" label="Medium" />
          <Radio value="large" label="Large" />
        </RadioGroup>
      </Example>
    </Examples>
  );
}

const SHAPES = [
  ["none", "None"],
  ["round", "Round"],
  ["square", "Square"],
] as const;

const TRIPS = [
  ["walk", "On foot"],
  ["bike", "By bicycle"],
  ["bus", "By bus"],
  ["train", "By train"],
] as const;

function SegmentedToggles() {
  const [shape, setShape] = useState<string>("round");
  const [small, setSmall] = useState<string>("none");
  const [trip, setTrip] = useState<string | null>(null);
  return (
    <Examples>
      <Example label="Normal">
        <SegmentedToggle aria-label="Shape" value={shape} options={SHAPES} onValueChange={setShape} />
      </Example>
      <Example label="Small">
        <SegmentedToggle aria-label="Shape, small" size="small" value={small} options={SHAPES} onValueChange={setSmall} />
      </Example>
      <Example label="None pressed at first, fill: a grid that wraps" className="w-full max-w-xl">
        <SegmentedToggle aria-label="Trip" fill value={trip} options={TRIPS} onValueChange={setTrip} className="grid-cols-2 sm:grid-cols-4" />
      </Example>
    </Examples>
  );
}

function NumberToggles() {
  const [count, setCount] = useState<number | null>(null);
  const [rows, setRows] = useState<number | null>(2);
  const [boxes, setBoxes] = useState<number | null>(1);
  const labelId = useId();
  return (
    <Examples>
      <Example label="With None">
        <NumberToggle aria-label="Extra bags" value={count} values={[null, 1, 2, 3]} onValueChange={setCount} />
      </Example>
      <Example label="Without None, named by a label">
        <p id={labelId} className="mb-1 font-sans text-sm font-semibold">
          Rows
        </p>
        <NumberToggle aria-labelledby={labelId} value={rows} values={[1, 2, 3, 4, 5]} onValueChange={setRows} />
      </Example>
      <Example label="Small, in a token">
        <Tokens>
          <Token label="Lemons" groupName="Lemons">
            <NumberToggle aria-label="Boxes of lemons" size="small" value={boxes} values={[1, 2, 3]} onValueChange={setBoxes} />
          </Token>
        </Tokens>
      </Example>
    </Examples>
  );
}

export const CHOICE_SECTIONS: readonly GallerySection[] = [
  { id: "checkbox", title: "Checkbox", shows: ["Checkbox"], Body: Checkboxes },
  { id: "radio", title: "Radio group", shows: ["Radio", "RadioGroup"], Body: Radios },
  { id: "segmented-toggle", title: "Segmented toggle", shows: ["SegmentedToggle"], Body: SegmentedToggles },
  { id: "number-toggle", title: "Number toggle", shows: ["NumberToggle"], Body: NumberToggles },
];
