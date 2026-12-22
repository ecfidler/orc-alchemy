// The gallery sections of the notes (ORC-417): AlertNote, StuckNote, NoteLine, UseBubble and UseCount (ORC-561).
import { useState } from "react";
import { AlertNote, AlertNotes } from "../../AlertNote.tsx";
import { Button } from "../../Button.tsx";
import { NoteLine } from "../../NoteLine.tsx";
import { StuckNote } from "../../StuckNote.tsx";
import { UseBubble, UseCount } from "../../UseBubble.tsx";
import { Example, Examples, type GallerySection } from "../parts.tsx";

function AlertNoteExamples() {
  const [info, setInfo] = useState(true);
  return (
    <Examples stack>
      <Example label="The tones act (Action needed), failed and info (Note), in AlertNotes">
        <AlertNotes>
          <AlertNote tone="act">
            Two colors are not picked yet.{" "}
            <a href="#alert-note" className="underline">
              Pick them
            </a>
          </AlertNote>
          <AlertNote tone="failed">The file did not save. Try again.</AlertNote>
          {info && (
            <AlertNote tone="info" onDismiss={() => setInfo(false)}>
              The shop closes at 5 today.
            </AlertNote>
          )}
        </AlertNotes>
        {!info && (
          <Button size="small" className="mt-2" onClick={() => setInfo(true)}>
            Show the info note again
          </Button>
        )}
      </Example>
    </Examples>
  );
}

function StuckNoteExamples() {
  const [shown, setShown] = useState(true);
  return (
    <Examples>
      <Example label="A note on a box">
        <StuckNote note="Pick a color">
          <div className="w-40 border border-rule-strong p-3">
            <p className="text-sm text-ink-muted">Color</p>
            <p className="text-center text-xl">?</p>
          </div>
        </StuckNote>
      </Example>
      <Example label="A note with an action, that comes and goes">
        <StuckNote
          note={
            shown && (
              <>
                Saved 2 days ago.{" "}
                <button type="button" className="underline" onClick={() => setShown(false)}>
                  Hide
                </button>
              </>
            )
          }
        >
          <div className="w-48 border border-rule-strong p-3">
            <p className="text-sm text-ink-muted">Last save</p>
            <p className="text-center">Tuesday</p>
          </div>
        </StuckNote>
        {!shown && (
          <Button size="small" className="mt-2" onClick={() => setShown(true)}>
            Show the note
          </Button>
        )}
      </Example>
      <Example label="No note">
        <StuckNote note={null}>
          <div className="w-40 border border-rule-strong p-3">
            <p className="text-sm text-ink-muted">Size</p>
            <p className="text-center text-xl">12</p>
          </div>
        </StuckNote>
      </Example>
    </Examples>
  );
}

function NoteLineExamples() {
  const [taken, setTaken] = useState(false);
  return (
    <Examples stack>
      <Example label="Text only">
        <NoteLine>Most people pick blue for this box.</NoteLine>
      </Example>
      <Example label="With an action">
        {taken ? (
          <p className="text-sm text-ink-muted">The box is blue now.</p>
        ) : (
          <NoteLine action={{ label: "Use it", name: "Use the color blue", onClick: () => setTaken(true) }}>The color blue fits this box.</NoteLine>
        )}
      </Example>
    </Examples>
  );
}

function UseBubbleExamples() {
  const [lamp, setLamp] = useState(1);
  const [water, setWater] = useState(3);
  const [salt, setSalt] = useState(12);
  const [lantern, setLantern] = useState(4);
  return (
    <Examples>
      <Example label="Circles that change" className="w-full max-w-xs">
        <UseBubble title="Lamp oil" tag="Each night" uses={3} spent={lamp} onSpentChange={setLamp}>
          One use keeps the lamp lit for a night.
        </UseBubble>
      </Example>
      <Example label="A pool that changes" className="w-full max-w-xs">
        <UseBubble title="Water" tag="Each week" pool={20} spent={water} onSpentChange={setWater}>
          Liters left in the tank.
        </UseBubble>
      </Example>
      <Example label="A pool with none left: the minus is disabled and keeps the focus" className="w-full max-w-xs">
        <UseBubble title="Salt" pool={12} unit="Spoons" spent={salt} onSpentChange={setSalt} />
      </Example>
      <Example label="In a very narrow box, the tag is below the count" className="w-full max-w-[200px]">
        <UseBubble title="Lantern" tag="Each night at sunset" uses={5} spent={lantern} onSpentChange={setLantern} />
      </Example>
      <Example label="All spent, read only" className="w-full max-w-xs">
        <UseBubble title="Tickets" tag="Each month" uses={2} spent={2}>
          The tickets come back on the first day.
        </UseBubble>
      </Example>
      <Example label="A pool, read only" className="w-full max-w-xs">
        <UseBubble title="Paint" pool={8} spent={5} />
      </Example>
      <Example label="Text only" className="w-full max-w-xs">
        <UseBubble title="Spare key">Under the blue pot.</UseBubble>
      </Example>
    </Examples>
  );
}

/** The count of a line: circles up to the limit, else the number in a pill; a low limit, such as 4, fits a narrow line. */
function UseCountExamples() {
  const [candle, setCandle] = useState(0);
  const [coffee, setCoffee] = useState(0);
  const [stamps, setStamps] = useState(1);
  return (
    <Examples>
      <Example label="Circles that change" className="w-full max-w-xs">
        <UseCount title="Candle" uses={1} spent={candle} onSpentChange={setCandle} />
      </Example>
      <Example label="At most 4 circles: 4 uses" className="w-full max-w-xs">
        <UseCount title="Stamps" uses={4} maxCircles={4} spent={stamps} onSpentChange={setStamps} />
      </Example>
      <Example label="At most 4 circles: 7 uses show the number" className="w-full max-w-xs">
        <UseCount title="Coffee" uses={7} maxCircles={4} unit="cups" spent={coffee} onSpentChange={setCoffee} />
      </Example>
      <Example label="All spent, read only" className="w-full max-w-xs">
        <UseCount title="Tickets" uses={10} spent={10} unit="tickets" />
      </Example>
    </Examples>
  );
}

export const NOTE_SECTIONS: readonly GallerySection[] = [
  { id: "alert-note", title: "Alert note", shows: ["AlertNote", "AlertNotes"], Body: AlertNoteExamples },
  { id: "stuck-note", title: "Stuck note", shows: ["StuckNote"], Body: StuckNoteExamples },
  { id: "note-line", title: "Note line", shows: ["NoteLine"], Body: NoteLineExamples },
  { id: "use-bubble", title: "Use bubble", shows: ["UseBubble"], Body: UseBubbleExamples },
  { id: "use-count", title: "Use count", shows: ["UseCount"], Body: UseCountExamples },
];
