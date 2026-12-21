import { useRef, useState } from "react";
import { type Answer, counts, isAnswered, NO_ANSWERS, OTHER, type Round, type RoundAnswers, type RoundQuestion } from "./rounds.ts";
import type { SendResult } from "./useRounds.ts";

const SEND_TEXT: Record<SendResult | "sending", string> = {
  sending: "Sending...",
  sent: "Sent. The thread has your answers.",
  copied: "Saved, but this page cannot tell the thread. The summary is on the clipboard: paste it in the thread, or say \u201canswered\u201d there.",
  failed: "Saved, but this page cannot tell the thread. Say \u201canswered\u201d in the thread.",
  "not-saved": "Could not save the answers. They are still on this page: try again.",
};

type Props = {
  rounds: Round[];
  answers: Record<string, (RoundAnswers & { loaded: boolean }) | undefined>;
  setAnswer: (round: string, question: string, change: Answer) => void;
  send: (round: Round, anchor: Element) => Promise<SendResult>;
  saveFailed: boolean;
  /** The variant on the stage, so that its links show as current. */
  current: string;
  /** The label of each variant, by id. */
  labels: Record<string, string>;
  show: (variant: string) => void;
  onClose: () => void;
};

/**
 * The decision round of the prototype beside the variants (ORC-549): the same questions, answers and Send as the
 * Decision Rounds page, and a link from an option or a question to the variant that shows it.
 */
export function RoundPanel({ rounds, answers, setAnswer, send, saveFailed, current, labels, show, onClose }: Props) {
  const unsent = rounds.filter((round) => !answers[round.id]?.submitted);
  const [picked, setPicked] = useState<string | null>(null);
  const round = rounds.find((each) => each.id === picked) ?? unsent[0] ?? rounds[0];
  const [status, setStatus] = useState<SendResult | "sending" | null>(null);
  const panel = useRef<HTMLElement>(null);
  if (!round) return null;

  const state = answers[round.id] ?? { ...NO_ANSWERS, loaded: false };
  const locked = !state.loaded || state.submitted;
  const { done, total, open } = counts(round, state);

  const onSend = async () => {
    setStatus("sending");
    setStatus(await send(round, panel.current ?? document.body));
  };

  return (
    <aside className="proto-round" ref={panel} aria-label="Questions">
      <div className="proto-round-head">
        <p>
          <b>Questions</b> {round.ticket && <span>{round.ticket}</span>}
        </p>
        <button type="button" className="proto-x" aria-label="Close the questions" onClick={onClose}>
          ×
        </button>
      </div>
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
      {!state.loaded && <p className="proto-round-note">Loading the saved answers...</p>}
      {state.submitted && <p className="proto-round-note">You sent this round. The answers below are the record.</p>}
      <ol className="proto-questions">
        {round.questions.map((question, index) => (
          <QuestionView
            key={question.id}
            round={round.id}
            index={index}
            question={question}
            answer={state.answers[question.id]}
            locked={locked}
            current={current}
            labels={labels}
            show={show}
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
          <button type="button" className="proto-button solid" disabled={locked || open > 0 || status === "sending"} onClick={onSend}>
            Send answers
          </button>
        </div>
      )}
      {(status || saveFailed) && (
        <p className="proto-round-status" role="status">
          {status ? SEND_TEXT[status] : "Could not save the last change. It is still on this page."}
        </p>
      )}
    </aside>
  );
}

type QuestionProps = {
  round: string;
  index: number;
  question: RoundQuestion;
  answer: Answer | undefined;
  locked: boolean;
  current: string;
  labels: Record<string, string>;
  show: (variant: string) => void;
  setAnswer: (round: string, question: string, change: Answer) => void;
};

function QuestionView({ round, index, question, answer, locked, current, labels, show, setAnswer }: QuestionProps) {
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
            <VariantLink key={variant} variant={variant} label={labels[variant]} current={current} show={show} />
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
              {"variant" in option && option.variant && <VariantLink variant={option.variant} label={labels[option.variant]} current={current} show={show} />}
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

function VariantLink({ variant, label, current, show }: { variant: string; label: string | undefined; current: string; show: (variant: string) => void }) {
  if (!label) return null;
  return (
    <button type="button" className="proto-variant-link" aria-current={variant === current ? "true" : undefined} onClick={() => show(variant)}>
      {variant === current ? `Showing ${label}` : `Show ${label}`}
    </button>
  );
}
