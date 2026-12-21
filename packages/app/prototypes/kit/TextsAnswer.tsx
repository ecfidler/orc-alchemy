import type { Answer, RoundText, TextAnswer, TextsQuestion } from "./rounds.ts";
import type { useRounds } from "./useRounds.ts";
import { VariantLink, type VariantLinks } from "./VariantLink.tsx";

const CHOICES: [TextAnswer["choice"], string][] = [
  ["approve", "Approve"],
  ["change", "Change"],
  ["remove", "Remove"],
];

type Props = {
  round: string;
  question: TextsQuestion;
  answer: Answer | undefined;
  locked: boolean;
  links: VariantLinks;
  setAnswer: ReturnType<typeof useRounds>["setAnswer"];
};

/**
 * The answer to a texts question (ORC-550): one row for each text, with Approve, Change or Remove. Change opens the
 * text in a field, so that the owner writes the new text in place. A text with no answer is approved on Send.
 */
export function TextsAnswer({ round, question, answer, locked, links, setAnswer }: Props) {
  const answers = answer?.texts ?? {};
  const put = (texts: Record<string, TextAnswer>) => setAnswer(round, question.id, { texts });
  const set = (text: RoundText, change: TextAnswer) => put({ ...answers, [text.id]: change });
  const rest = question.texts.filter((text) => !answers[text.id]?.choice);

  return (
    <div className="proto-texts">
      <ol className="proto-text-list">
        {question.texts.map((text) => {
          const chosen = answers[text.id];
          const label = text.where ?? text.text;
          return (
            <li key={text.id} className="proto-text" data-choice={chosen?.choice}>
              {(text.where || text.variant) && (
                <p className="proto-text-where">
                  {text.where}
                  {text.variant && <VariantLink variant={text.variant} links={links} />}
                </p>
              )}
              <blockquote className="proto-text-quote">{text.text}</blockquote>
              <div className="proto-text-choices" role="group" aria-label={`Answer for: ${label}`}>
                {CHOICES.map(([choice, name]) => (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={chosen?.choice === choice}
                    disabled={locked}
                    onClick={() => set(text, choice === "change" ? { choice, text: chosen?.text?.trim() ? chosen.text : text.text } : { choice })}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {chosen?.choice === "change" && (
                <label className="proto-question-note">
                  New text
                  <textarea
                    rows={2}
                    value={chosen.text ?? ""}
                    disabled={locked}
                    onChange={(event) => set(text, { choice: "change", text: event.target.value })}
                  />
                </label>
              )}
            </li>
          );
        })}
      </ol>
      {!locked && rest.length > 0 && (
        <button
          type="button"
          className="proto-approve-rest"
          onClick={() => put({ ...answers, ...Object.fromEntries(rest.map((text) => [text.id, { choice: "approve" } as TextAnswer])) })}
        >
          {rest.length === question.texts.length ? "Approve all" : `Approve the other ${rest.length}`}
        </button>
      )}
    </div>
  );
}
