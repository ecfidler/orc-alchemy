// The gallery section of the rows that move (ORC-474): a MoveList with arrows and a drag, a row with a list of its own
// parts, and a list of one row, with both arrows disabled.
import { type ReactNode, useState } from "react";
import { LetterMark } from "../../LetterMark.tsx";
import { MoveList, type MoveListMove } from "../../MoveList.tsx";
import { Example, Examples, type GallerySection, Said } from "../parts.tsx";

/** The list after a move. */
function moved<T>(list: readonly T[], { from, to }: MoveListMove): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** The text of a move, as an app shows it in its status line. */
const said = (name: string, move: MoveListMove, count: number) =>
  `${name} moved${move.by === "arrow" ? (move.to < move.from ? " up" : " down") : ""}: place ${move.to + 1} of ${count}.`;

const name = (text: string, mark?: ReactNode) => (
  <>
    <span className="truncate font-semibold">{text}</span>
    {mark}
  </>
);

function StepList() {
  const [steps, setSteps] = useState(["Boil the water", "Warm the pot", "Steep the leaves", "Pour"]);
  const [status, setStatus] = useState("Drag a row, or use the arrows.");
  return (
    <>
      <MoveList
        label="Steps"
        items={steps.map((step) => ({ id: step, name: step, content: name(step) }))}
        onMove={(move) => {
          setSteps((now) => moved(now, move));
          setStatus(said(move.id, move, steps.length));
        }}
      />
      <Said>{status}</Said>
    </>
  );
}

function GroupList() {
  const [rows, setRows] = useState(["Ways to serve", "Clean the pot"]);
  const [serve, setServe] = useState(["Over ice", "With honey", "With lemon"]);
  const [status, setStatus] = useState("");
  const parts = (
    <MoveList
      label="Ways to serve"
      items={serve.map((way) => ({ id: way, name: way, content: name(way, way === "Over ice" ? <LetterMark letter="Q" label="Quick" /> : undefined) }))}
      onMove={(move) => {
        setServe((now) => moved(now, move));
        setStatus(said(move.id, move, serve.length));
      }}
    />
  );
  return (
    <>
      <MoveList
        label="Tea"
        items={rows.map((row) => ({ id: row, name: row, content: name(row), below: row === "Ways to serve" ? parts : undefined }))}
        onMove={(move) => {
          setRows((now) => moved(now, move));
          setStatus(said(move.id, move, rows.length));
        }}
      />
      <Said>{status}</Said>
    </>
  );
}

function MoveListExamples() {
  return (
    <Examples>
      <Example label="Arrows and a drag by the grip; Escape puts the row back" className="w-full max-w-[420px]">
        <StepList />
      </Example>
      <Example label="A row with its own parts below it" className="w-full max-w-[420px]">
        <GroupList />
      </Example>
      <Example label="One row: both arrows are disabled" className="w-full max-w-[420px]">
        <MoveList label="One step" items={[{ id: "only", name: "Pour", content: name("Pour") }]} onMove={() => {}} />
      </Example>
    </Examples>
  );
}

export const MOVE_SECTIONS: readonly GallerySection[] = [{ id: "move-list", title: "Move list", shows: ["MoveList"], Body: MoveListExamples }];
