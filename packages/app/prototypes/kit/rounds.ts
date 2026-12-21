import { cutBytes, NOTE_BYTES } from "./store.ts";

/**
 * The decision round of a prototype (ORC-549): the same shapes as the Decision Rounds page
 * (.claude/skills/decision-rounds/SKILL.md), plus links from an option or a question to the variants.
 */

export type RoundOption = {
  key: string;
  label: string;
  detail?: string;
  /** The variant that shows this option. The panel gives a link to it. */
  variant?: string;
};

export type RoundQuestion = {
  id: string;
  title: string;
  body?: string;
  /** Two to four choices. An empty list makes an open question: the answer is the note. */
  options: RoundOption[];
  recommended?: string;
  why?: string;
  /** The variants that the question is about, for a question whose options are not variants. */
  variants?: string[];
  /** Claude's reading of the answer, after the round is sent. */
  outcome?: string;
};

export type Round = {
  id: string;
  title: string;
  ticket?: string;
  date?: string;
  /** The date as a number. The round with the largest order shows first. */
  order?: number;
  background?: string[];
  questions: RoundQuestion[];
};

/** The answer to one question: the key of an option or "other", and a note. */
export type Answer = { choice?: string; note?: string; byDefault?: boolean };

/** The document `answers/<round id>`, as the round page writes it. */
export type RoundAnswers = {
  answers: Record<string, Answer>;
  submitted: boolean;
  submittedAt: string | null;
  notifiedAt: string | null;
};

export const NO_ANSWERS: RoundAnswers = { answers: {}, submitted: false, submittedAt: null, notifiedAt: null };

/** The key of the choice "Something else", which the panel adds to each question with options. */
export const OTHER = "other";

export function isAnswered(answer: Answer | undefined): boolean {
  return !!(answer && (answer.choice || answer.note?.trim()));
}

function hasRecommendation(question: RoundQuestion) {
  return question.options.some((option) => option.key === question.recommended);
}

/** How many questions have an answer, and how many open questions still need their note. */
export function counts(round: Round, answers: RoundAnswers) {
  let done = 0;
  let open = 0;
  for (const question of round.questions) {
    if (isAnswered(answers.answers[question.id])) done++;
    else if (!hasRecommendation(question)) open++;
  }
  return { done, total: round.questions.length, open };
}

/** The answers to send: a question with no answer takes its recommendation, marked `byDefault`. */
export function withDefaults(round: Round, answers: RoundAnswers): Record<string, Answer> {
  const result: Record<string, Answer> = { ...answers.answers };
  for (const question of round.questions) {
    if (!isAnswered(result[question.id]) && hasRecommendation(question)) {
      result[question.id] = { ...result[question.id], choice: question.recommended!, byDefault: true };
    }
  }
  return result;
}

/** The text of the comment that tells the thread the round is answered (the round page's summary), cut to fit a comment. */
export function summaryText(round: Round, answers: Record<string, Answer>): string {
  const lines = round.questions.map((question, index) => {
    const answer = answers[question.id] ?? {};
    const option = question.options.find((each) => each.key === answer.choice);
    let line = `Q${index + 1} ${question.title}: ${option ? option.label : answer.choice === OTHER ? "Something else" : "(no answer)"}`;
    if (answer.choice && answer.choice === question.recommended) line += answer.byDefault ? " (recommendation, by default)" : " (recommendation)";
    if (answer.note?.trim()) line += `\n   Note: ${answer.note.trim()}`;
    return line;
  });
  return cutBytes(`Round ${round.id} is answered.\n${round.title}\n${lines.join("\n")}`, NOTE_BYTES);
}

/** The rounds newest first, by `order`, then by id. */
export function sortRounds(rounds: Round[]): Round[] {
  return [...rounds].sort((a, b) => (b.order ?? 0) - (a.order ?? 0) || b.id.localeCompare(a.id));
}

/**
 * The rounds of the page: those of the definition, and those that the thread wrote to the database. A round in the
 * database replaces a round of the definition with the same id.
 */
export function mergeRounds(fromDefinition: Round[], fromDatabase: Round[]): Round[] {
  const byId = new Map(fromDefinition.map((round) => [round.id, round]));
  for (const round of fromDatabase) byId.set(round.id, round);
  return sortRounds([...byId.values()]);
}

/** A round document from the database, read with care: the thread wrote it, and a field can be missing. */
export function readRound(id: string, data: unknown): Round | null {
  if (typeof data !== "object" || data === null) return null;
  const value = data as Partial<Round>;
  if (!Array.isArray(value.questions)) return null;
  const questions = value.questions
    .filter((question): question is RoundQuestion => typeof question?.id === "string" && typeof question.title === "string")
    .map((question) => ({ ...question, options: Array.isArray(question.options) ? question.options : [] }));
  return {
    id,
    title: typeof value.title === "string" ? value.title : id,
    questions,
    ...(typeof value.ticket === "string" && { ticket: value.ticket }),
    ...(typeof value.date === "string" && { date: value.date }),
    ...(typeof value.order === "number" && { order: value.order }),
    ...(Array.isArray(value.background) && { background: value.background.filter((line) => typeof line === "string") }),
  };
}

/** An answers document from the database or the browser storage. */
export function readAnswers(data: unknown): RoundAnswers {
  if (typeof data !== "object" || data === null) return NO_ANSWERS;
  const value = data as Partial<RoundAnswers>;
  return {
    answers: typeof value.answers === "object" && value.answers !== null ? structuredClone(value.answers) : {},
    submitted: value.submitted === true,
    submittedAt: typeof value.submittedAt === "string" ? value.submittedAt : null,
    notifiedAt: typeof value.notifiedAt === "string" ? value.notifiedAt : null,
  };
}
