// The gallery sections of the paper patterns (ORC-417): labels and rules, boxes, the shaded panel, circles and
// the current / max pair.
import { useId, useState } from "react";
import { Button } from "../../Button.tsx";
import { type CircleColor, CurrentMax, FramedBox, Label, SectionRule, ShadedPanel, SlotCircles, SmallBox, StatBox } from "../../Paper.tsx";
import { Photo } from "../../Photo.tsx";
import { Tape } from "../../Tape.tsx";
import { ACCENT_COLORS, type AccentColor, accentStyle, TAPE_PATTERNS, type TapePattern, tapeStyle } from "../../tape-style.ts";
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
  const [crossed, setCrossed] = useState(1);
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
      <Example label="Scribble mark, in ink and in an accent color">
        <div className="flex flex-wrap gap-6">
          <SlotCircles label="Used tickets" count={4} marked={2} mark="scribble" />
          <span style={accentStyle("orange")}>
            <SlotCircles label="Used orange tickets" count={4} marked={2} mark="scribble" />
          </span>
          <span style={accentStyle("teal")}>
            <SlotCircles label="Used gems" count={4} marked={3} mark="scribble" shape="diamond" />
          </span>
        </div>
      </Example>
      <Example label="Vertical">
        <SlotCircles label="Floors" count={3} marked={1} orientation="vertical" />
      </Example>
      <Example label="Changes: click or arrow keys">
        <SlotCircles label="Cups" count={5} marked={marked} color="success" onChange={setMarked} />
      </Example>
      <Example label="Changes, with a scribble and own value text">
        <SlotCircles
          label="Tickets"
          count={4}
          marked={crossed}
          mark="scribble"
          color="info"
          onChange={setCrossed}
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
      <Example label="Down the edge of a row">
        <div style={tapeStyle("leaves", "green")} className="relative w-52 border border-rule bg-paper-raised py-5 pl-8">
          <Tape side />A row of a list
        </div>
      </Example>
      <Example label="Flat, for a picture of the tape">
        <div style={tapeStyle("waves", "teal")}>
          <Tape flat width={68} />
        </div>
      </Example>
    </Examples>
  );
}

const LANDSCAPE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><path fill="#a9d6f3" d="M0 0h16v9H0z"/><path fill="#f1dca2" d="M11 1h2v2h-2z"/><path fill="#4f9a50" d="M0 6l5-3 4 3 3-1 4 2v2H0z"/></svg>',
)}`;

/** An instant photo with its tape, and one with no tape and no caption. */
function PhotoExamples() {
  return (
    <Examples>
      <Example label="With tape and a caption">
        <Photo image={LANDSCAPE} caption="The hills" taped style={tapeStyle("waves", "teal")} />
      </Example>
      <Example label="No tape, no caption">
        <Photo image={LANDSCAPE} />
      </Example>
      <Example label="Small">
        <Photo image={LANDSCAPE} size="small" />
      </Example>
    </Examples>
  );
}

/** The highlighter behind a text and a muted text, in each accent color. */
function HighlighterExamples() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 bg-paper-raised p-3">
      {(Object.keys(ACCENT_COLORS) as AccentColor[]).map((color) => (
        <li key={color} style={accentStyle(color)}>
          <span className="ui-highlighter inline-block">
            {ACCENT_COLORS[color].name} <span className="text-ink-muted">and muted</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export const PAPER_SECTIONS: readonly GallerySection[] = [
  { id: "label-and-rule", title: "Label and section rule", shows: ["Label", "SectionRule"], Body: LabelAndRule },
  { id: "framed-box", title: "Framed box", shows: ["FramedBox"], Body: FramedBoxes },
  { id: "current-max", title: "Current and max", shows: ["CurrentMax"], Body: CurrentMaxExamples },
  { id: "boxes", title: "Small box, stat box and shaded panel", shows: ["SmallBox", "StatBox", "ShadedPanel"], Body: Boxes },
  { id: "tape", title: "Washi tape", shows: ["Tape"], Body: TapeExamples },
  { id: "photo", title: "Photo", shows: ["Photo"], Body: PhotoExamples },
  { id: "highlighter", title: "Highlighter", shows: [], Body: HighlighterExamples },
  { id: "slot-circles", title: "Slot circles", shows: ["SlotCircles"], Body: SlotCircleExamples },
];
