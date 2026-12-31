// The gallery sections of the paper patterns (ORC-417): labels and rules, boxes, the shaded panel, circles and
// the current / max pair.
import { useId, useState } from "react";
import { Button } from "../../Button.tsx";
import { type CircleColor, CurrentMax, FramedBox, Label, SectionRule, ShadedPanel, SlotCircles, SmallBox, StatBox } from "../../Paper.tsx";
import { Tape } from "../../Tape.tsx";
import { ACCENT_COLORS, type AccentColor, TAPE_PATTERNS, type TapePattern, tapeStyle } from "../../tape-style.ts";
import { Example, Examples, type GallerySection } from "../parts.tsx";

const CIRCLE_COLORS: readonly CircleColor[] = ["ink", "success", "caution", "info"];

function LabelAndRule() {
  return (
    <Examples stack>
      <Example label="Label">
        <Label>Opening hours</Label>
      </Example>
      <Example label="Section rule, level 3">
        <SectionRule level={3}>Tools and parts</SectionRule>
      </Example>
      <Example label="Section rule, level 4">
        <SectionRule level={4}>Small parts</SectionRule>
      </Example>
    </Examples>
  );
}

function FramedBoxes() {
  const [count, setCount] = useState(7);
  const heightId = useId();
  return (
    <Examples>
      <Example label="A value and its label">
        <FramedBox label="Boxes" className="w-36 text-center">
          <p className="text-2xl">12</p>
        </FramedBox>
      </Example>
      <Example label="With an action in the label row">
        <FramedBox
          label="Crates"
          className="w-44 text-center"
          action={
            <Button variant="bare" size="small" aria-label="Add a crate" onClick={() => setCount((n) => Math.min(n + 1, 20))}>
              +
            </Button>
          }
        >
          <p className="text-2xl">
            <CurrentMax current={count} max={20} reserve={20} />
          </p>
        </FramedBox>
      </Example>
      <Example label="labelId: the caller names one value">
        <FramedBox label="Height" labelId={heightId} className="w-36 text-center">
          <p role="group" aria-labelledby={heightId} className="text-2xl">
            1.8 m
          </p>
        </FramedBox>
      </Example>
    </Examples>
  );
}

function CurrentMaxExamples() {
  const [current, setCurrent] = useState(9);
  return (
    <Examples>
      <Example label="Current and max">
        <p className="text-2xl">
          <CurrentMax current={14} max={30} />
        </p>
      </Example>
      <Example label="Width kept with reserve">
        <p className="text-2xl">
          <CurrentMax current={current} max={100} reserve={100} />
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="small" onClick={() => setCurrent((n) => Math.max(0, n - 7))}>
            Less
          </Button>
          <Button size="small" onClick={() => setCurrent((n) => Math.min(100, n + 7))}>
            More
          </Button>
        </div>
      </Example>
    </Examples>
  );
}

function Boxes() {
  const [small, setSmall] = useState(false);
  const [stat, setStat] = useState(true);
  return (
    <Examples stack>
      <Example label="SmallBox and StatBox in a ShadedPanel">
        <ShadedPanel className="flex flex-wrap gap-3 p-3">
          <SmallBox label="Shelf" value="4" />
          <SmallBox label="Pegs" value="16" />
          <StatBox label="Speed" value="+3" oval="16" />
          <StatBox label="SPD" name="Speed of the belt" value="-1" oval="8" />
        </ShadedPanel>
      </Example>
      <Example label="Cut out: in a ui-cut-out part">
        <div className="ui-cut-out flex flex-wrap items-start gap-3">
          <FramedBox label="Boxes" className="w-36 text-center">
            <p className="text-2xl">12</p>
          </FramedBox>
          <SmallBox label="Shelf" value="4" />
          <StatBox label="Speed" value="+3" oval="16" />
        </div>
      </Example>
      <Example label="Toggles: not pressed and pressed">
        {/* A box that is a toggle fills its cell, so each one gets a cell with a width. */}
        <div className="flex flex-wrap items-start gap-3">
          <div className="w-44">
            <SmallBox label="Spare" value={small ? "Yes" : "No"} toggle={{ pressed: small, onPressedChange: setSmall }} />
          </div>
          <div className="w-20">
            <StatBox label="Load" value="+2" oval="14" toggle={{ "aria-label": "Load: show more", pressed: stat, onPressedChange: setStat }} />
          </div>
        </div>
      </Example>
    </Examples>
  );
}

function SlotCircleExamples() {
  const [marked, setMarked] = useState(2);
  const [slashed, setSlashed] = useState(1);
  return (
    <Examples>
      {CIRCLE_COLORS.map((color) => (
        <Example key={color} label={`Color ${color}, 2 of 4 marked`}>
          <SlotCircles label={`Jars, ${color}`} count={4} marked={2} color={color} />
        </Example>
      ))}
      <Example label="None marked">
        <SlotCircles label="Empty jars" count={4} />
      </Example>
      <Example label="All marked">
        <SlotCircles label="Full jars" count={4} marked={4} />
      </Example>
      <Example label="Small">
        <SlotCircles label="Small jars" count={6} marked={3} size="small" />
      </Example>
      <Example label="Diamonds">
        <SlotCircles label="Gems" count={3} marked={1} shape="diamond" color="info" />
      </Example>
      <Example label="Slash mark">
        <SlotCircles label="Used tickets" count={4} marked={2} mark="slash" />
      </Example>
      <Example label="Vertical">
        <SlotCircles label="Floors" count={3} marked={1} orientation="vertical" />
      </Example>
      <Example label="Changes: click or arrow keys">
        <SlotCircles label="Cups" count={5} marked={marked} color="success" onChange={setMarked} />
      </Example>
      <Example label="Changes, with a slash and own value text">
        <SlotCircles
          label="Tickets"
          count={4}
          marked={slashed}
          mark="slash"
          color="info"
          onChange={setSlashed}
          valueText={(n, count) => `${n} of ${count} used`}
        />
      </Example>
      <Example label="A copy that takes clicks only">
        <SlotCircles label="Cups" count={5} marked={marked} color="success" onChange={setMarked} copy />
      </Example>
    </Examples>
  );
}

/** Each pattern on a box, each one in another accent color. */
function TapeExamples() {
  const colors = Object.keys(ACCENT_COLORS) as AccentColor[];
  return (
    <Examples>
      {(Object.keys(TAPE_PATTERNS) as TapePattern[]).map((pattern, i) => (
        <Example key={pattern} label={`${TAPE_PATTERNS[pattern]}, ${ACCENT_COLORS[colors[i]].name}`} className="ui-cut-out">
          <div style={tapeStyle(pattern, colors[i])}>
            <FramedBox label="Boxes" className="mt-3 w-36 text-center">
              <Tape turn={i % 2 ? 1.5 : -1.5} />
              <p className="text-2xl">12</p>
            </FramedBox>
          </div>
        </Example>
      ))}
    </Examples>
  );
}

export const PAPER_SECTIONS: readonly GallerySection[] = [
  { id: "label-and-rule", title: "Label and section rule", shows: ["Label", "SectionRule"], Body: LabelAndRule },
  { id: "framed-box", title: "Framed box", shows: ["FramedBox"], Body: FramedBoxes },
  { id: "current-max", title: "Current and max", shows: ["CurrentMax"], Body: CurrentMaxExamples },
  { id: "boxes", title: "Small box, stat box and shaded panel", shows: ["SmallBox", "StatBox", "ShadedPanel"], Body: Boxes },
  { id: "tape", title: "Washi tape", shows: ["Tape"], Body: TapeExamples },
  { id: "slot-circles", title: "Slot circles", shows: ["SlotCircles"], Body: SlotCircleExamples },
];
