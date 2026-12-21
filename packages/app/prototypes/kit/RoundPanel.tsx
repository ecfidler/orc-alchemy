import { type CSSProperties, type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import { type Edge, usePanelSize } from "./panelSize.ts";
import { type Answer, counts, isAnswered, NO_ANSWERS, OTHER, type RoundQuestion } from "./rounds.ts";
import type { AnswerState, SendResult, useRounds } from "./useRounds.ts";

const SEND_TEXT: Record<SendResult | "sending", string> = {
  sending: "Sending...",
  sent: "Sent. The thread has your answers.",
  copied: "Saved, but this page cannot tell the thread. The summary is on the clipboard: paste it in the thread, or say \u201canswered\u201d there.",
  failed: "Saved, but this page cannot tell the thread. Say \u201canswered\u201d in the thread.",
  "not-saved": "Could not save the answers. They are still on this page: try again.",
};

type Rounds = ReturnType<typeof useRounds>;
type SetAnswer = Rounds["setAnswer"];

/** What a link to a variant needs. */
type VariantLinks = {
  /** The variant on the stage, so that its links show as current. */
  current: string;
  /** The label of each variant, by id. */
  labels: Record<string, string>;
  show: (variant: string) => void;
};

type Props = Pick<Rounds, "rounds" | "answers" | "setAnswer" | "send" | "notify" | "saveFailed"> & {
  links: VariantLinks;
  /** False shows only the head of the panel. */
  expanded: boolean;
  onToggle: () => void;
};

/**
 * The decision round of the prototype, in a panel that floats over the page (ORC-549): the same questions, answers and
 * Send as the Decision Rounds page, and a link from an option or a question to the variant that shows it. The panel
 * collapses to its head, and the viewer can make it larger.
 */
export function RoundPanel({ rounds, answers, setAnswer, send, notify, saveFailed, links, expanded, onToggle }: Props) {
  const unsent = rounds.filter((round) => !answers[round.id]?.submitted);
  const [picked, setPicked] = useState<string | null>(null);
  const round = rounds.find((each) => each.id === picked) ?? unsent[0] ?? rounds[0];
  const [status, setStatus] = useState<SendResult | "sending" | null>(null);
  const panel = useRef<HTMLElement>(null);
  const { size, large, toggleLarge, startDrag } = usePanelSize();
  if (!round) return null;

  const state: AnswerState = answers[round.id] ?? { ...NO_ANSWERS, loaded: false };
  const locked = !state.loaded || state.submitted;
  const { done, total, open } = counts(round, state);

  const run = async (action: Rounds["send"]) => {
    // Keeps this round on the panel after the send, when the next unsent round would take its place.
    setPicked(round.id);
    setStatus("sending");
    setStatus(await action(round, panel.current ?? document.body));
  };

  const style = { "--proto-round-w": `${size.width}px`, ...(size.height !== null && { "--proto-round-h": `${size.height}px` }) } as CSSProperties;

  return (
    <aside
      className="proto-round"
      ref={panel}
      aria-label="Questions"
      data-expanded={expanded ? "" : undefined}
      data-sized={size.height !== null ? "" : undefined}
      style={style}
    >
      {expanded && <Grips startDrag={startDrag} />}
      <PanelHead
        expanded={expanded}
        onToggle={onToggle}
        count={`${done}/${total}${state.submitted ? " sent" : ""}`}
        ticket={round.ticket}
        large={large}
        toggleLarge={toggleLarge}
      />
      {expanded && (
        <div className="proto-round-body">
          {rounds.length > 1 && (
            <label className="proto-round-pick">
              Round{" "}
              <select
                value={round.id}
                onChange={(event) => {
                  setPicked(event.target.value);
                  setStatus(null);
                }}
              >
                {rounds.map((each) => (
                  <option key={each.id} value={each.id}>
                    {each.title} ({answers[each.id]?.submitted ? "sent" : "open"})
                  </option>
                ))}
              </select>
            </label>
          )}
          <h2 className="proto-round-title">{round.title}</h2>
          {round.background && round.background.length > 0 && (
            <details className="proto-round-background">
              <summary>Background</summary>
              {round.background.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </details>
          )}
          {state.failed && <p className="proto-round-note">Could not read the saved answers. Reload the page to try again.</p>}
          {!state.loaded && !state.failed && <p className="proto-round-note">Loading the saved answers...</p>}
          {state.submitted && (
            <div className="proto-round-note">
              <p>You sent this round. The answers below are the record.</p>
              {!state.notifiedAt && status !== "sending" && (
                <p>
                  The thread was not told.{" "}
                  <button type="button" className="proto-variant-link" onClick={() => run(notify)}>
                    Tell the thread
                  </button>
                </p>
              )}
            </div>
          )}
          <ol className="proto-questions">
            {round.questions.map((question, index) => (
              <QuestionView
                key={question.id}
                round={round.id}
                index={index}
                question={question}
                answer={state.answers[question.id]}
                locked={locked}
                links={links}
                setAnswer={setAnswer}
              />
            ))}
          </ol>
          {!state.submitted && (
            <div className="proto-round-foot">
              <p>
                {done} of {total} answered.{" "}
                {open > 0 ? `${open} open ${open === 1 ? "question needs" : "questions need"} a note.` : "A question with no answer takes the recommendation."}
              </p>
              <button type="button" className="proto-button solid" disabled={locked || open > 0 || status === "sending"} onClick={() => run(send)}>
                Send answers
              </button>
            </div>
          )}
          {(status || saveFailed) && (
            <p className="proto-round-status" role="status">
              {status ? SEND_TEXT[status] : "Could not save the last change. It is still on this page."}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

/** The grips that set the size of the panel: its left edge, its top edge and the corner between them. */
function Grips({ startDrag }: { startDrag: (edge: Edge, event: ReactPointerEvent<HTMLElement>) => void }) {
  return (
    <>
      {(["left", "top", "corner"] as const).map((edge) => (
        <div key={edge} className={`proto-round-grip ${edge}`} aria-hidden="true" onPointerDown={(event) => startDrag(edge, event)} />
      ))}
    </>
  );
}

type HeadProps = { expanded: boolean; onToggle: () => void; count: string; ticket: string | undefined; large: boolean; toggleLarge: () => void };

/** The head of the panel: a click expands or collapses the panel. "Larger" makes it as large as the window. */
function PanelHead({ expanded, onToggle, count, ticket, large, toggleLarge }: HeadProps) {
  return (
    <div className="proto-round-head">
      <button type="button" className="proto-round-toggle" aria-expanded={expanded} onClick={onToggle}>
        <span aria-hidden="true">{expanded ? "\u25be" : "\u25b4"}</span> <b>Questions</b> <span className="proto-round-count">{count}</span>
        {ticket && <span className="proto-round-count">{ticket}</span>}
      </button>
      {expanded && (
        <button type="button" className="proto-round-large" aria-pressed={large} onClick={toggleLarge}>
          {large ? "Smaller" : "Larger"}
        </button>
      )}
    </div>
  );
}

type QuestionProps = {
  round: string;
  index: number;
  question: RoundQuestion;
  answer: Answer | undefined;
  locked: boolean;
  links: VariantLinks;
  setAnswer: SetAnswer;
};

function QuestionView({ round, index, question, answer, locked, links, setAnswer }: QuestionProps) {
  const name = `proto-${round}-${question.id}`;
  const choices = question.options.length > 0 ? [...question.options, { key: OTHER, label: "Something else", detail: "Say what in the note." }] : [];
  const choose = (key: string) => setAnswer(round, question.id, { choice: key });
  return (
    <li className="proto-question" data-answered={isAnswered(answer) ? "" : undefined}>
      <h3>
        <span>{index + 1}.</span> {question.title}
      </h3>
      {question.body && <p>{question.body}</p>}
      {question.variants && question.variants.length > 0 && (
        <p className="proto-about">
          See:{" "}
          {question.variants.map((variant) => (
            <VariantLink key={variant} variant={variant} links={links} />
          ))}
        </p>
      )}
      {choices.length > 0 && (
        <div className="proto-options" role="radiogroup" aria-label={question.title}>
          {choices.map((option) => (
            <div key={option.key} className="proto-option" data-chosen={answer?.choice === option.key ? "" : undefined}>
              <label>
                <input type="radio" name={name} checked={answer?.choice === option.key} disabled={locked} onChange={() => choose(option.key)} />
                <span>
                  <b>{option.label}</b>
                  {option.key === question.recommended && <em className="proto-rec">Recommended</em>}
                  {option.detail && <small>{option.detail}</small>}
                </span>
              </label>
              {"variant" in option && option.variant && <VariantLink variant={option.variant} links={links} />}
            </div>
          ))}
        </div>
      )}
      {question.why && <p className="proto-why">Why the recommendation: {question.why}</p>}
      <label className="proto-question-note">
        {choices.length > 0 ? "Note (optional)" : "Your answer"}
        <textarea rows={2} value={answer?.note ?? ""} disabled={locked} onChange={(event) => setAnswer(round, question.id, { note: event.target.value })} />
      </label>
      {question.outcome && <p className="proto-outcome">Recorded: {question.outcome}</p>}
    </li>
  );
}

function VariantLink({ variant, links: { current, labels, show } }: { variant: string; links: VariantLinks }) {
  const label = labels[variant];
  if (!label) return null;
  return (
    <button type="button" className="proto-variant-link" aria-current={variant === current ? "true" : undefined} onClick={() => show(variant)}>
      {variant === current ? `Showing ${label}` : `Show ${label}`}
    </button>
  );
}
