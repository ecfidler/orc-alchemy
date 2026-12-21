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

/** One text that the owner approves, changes or removes, in a texts question. */
export type RoundText = {
  id: string;
  /** Where the user reads the text, for example "Help line under the Uses rule". */
  where?: string;
  text: string;
  /** The variant that shows the text. */
  variant?: string;
};

export type RoundQuestion = {
  id: string;
  title: string;
  body?: string;
  /** Two to four choices. An empty list makes an open question: the answer is the note. */
  options: RoundOption[];
  /**
   * The texts to approve, one row each (ORC-550). A question with texts has no options: each text is approved,
   * changed or removed, and a text with no answer is approved by default.
   */
  texts?: RoundText[];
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

/** The answer to one text of a texts question: the new text goes with "change". */
export type TextAnswer = { choice: "approve" | "change" | "remove"; text?: string; byDefault?: boolean };

/** The answer to one question: the key of an option or "other", and a note. A texts question has `texts`. */
export type Answer = { choice?: string; note?: string; byDefault?: boolean; texts?: Record<string, TextAnswer> };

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

/** A question whose answer is a choice for each of its texts. */
export type TextsQuestion = RoundQuestion & { texts: RoundText[] };

/** True when a text has an answer: a change needs its new text. */
function textDone(answer: TextAnswer | undefined): boolean {
  return !!answer?.choice && (answer.choice !== "change" || !!answer.text?.trim());
}

/** True when a texts question has a change with no new text: it cannot take the default, so Send waits for it. */
function emptyChange(question: RoundQuestion, answer: Answer | undefined): boolean {
  return isTexts(question) && question.texts.some((text) => answer?.texts?.[text.id]?.choice === "change" && !textDone(answer.texts[text.id]));
}

/** True for a question whose answer is a choice for each of its texts. */
export function isTexts(question: RoundQuestion): question is TextsQuestion {
  return Array.isArray(question.texts) && question.texts.length > 0;
}

/** True when the question has an answer: a choice or a note, or for a texts question a choice for each text. */
export function isAnswered(question: RoundQuestion, answer: Answer | undefined): boolean {
  if (!answer) return false;
  if (isTexts(question)) return question.texts.every((text) => textDone(answer.texts?.[text.id]));
  return !!(answer.choice || answer.note?.trim());
}

/** True when a question with no answer takes a default: its recommendation, or "approve" for each text. */
function hasRecommendation(question: RoundQuestion) {
  return isTexts(question) || question.options.some((option) => option.key === question.recommended);
}

/** How many questions have an answer, and how many still need an answer from the owner before Send. */
export function counts(round: Round, answers: RoundAnswers) {
  let done = 0;
  let open = 0;
  for (const question of round.questions) {
    const answer = answers.answers[question.id];
    if (isAnswered(question, answer)) done++;
    else if (!hasRecommendation(question) || emptyChange(question, answer)) open++;
  }
  return { done, total: round.questions.length, open };
}

/** The answers to send: a question with no answer takes its recommendation, marked `byDefault`. */
export function withDefaults(round: Round, answers: RoundAnswers): Record<string, Answer> {
  const result: Record<string, Answer> = { ...answers.answers };
  for (const question of round.questions) {
    const answer = result[question.id];
    if (isAnswered(question, answer) || !hasRecommendation(question)) continue;
    if (isTexts(question)) {
      const texts = { ...answer?.texts };
      for (const text of question.texts) texts[text.id] ??= { choice: "approve", byDefault: true };
      result[question.id] = { ...answer, texts };
    } else {
      result[question.id] = { ...answer, choice: question.recommended!, byDefault: true };
    }
  }
  return result;
}

/** The answer line of a texts question: the counts, then one line for each text that is changed or removed. */
function textsLine(question: TextsQuestion, answer: Answer): string {
  const all = question.texts.map((text) => ({ text, answer: answer.texts?.[text.id] }));
  const approved = all.filter((each) => each.answer?.choice === "approve");
  const byDefault = approved.filter((each) => each.answer?.byDefault).length;
  const changed = all.filter((each) => each.answer?.choice === "change");
  const removed = all.filter((each) => each.answer?.choice === "remove");
  const open = all.length - approved.length - changed.length - removed.length;
  const parts = [
    `${approved.length} approved${byDefault ? ` (${byDefault} by default)` : ""}`,
    ...(changed.length ? [`${changed.length} changed`] : []),
    ...(removed.length ? [`${removed.length} removed`] : []),
    ...(open ? [`${open} with no answer`] : []),
  ];
  const name = (text: RoundText) => text.where ?? text.id;
  const details = [
    ...changed.map((each) => `\n   Changed, ${name(each.text)}: "${each.answer?.text?.trim() ?? ""}"`),
    ...removed.map((each) => `\n   Removed, ${name(each.text)}: "${each.text.text}"`),
  ];
  return `${parts.join(", ")}${details.join("")}`;
}

/** The text of the comment that tells the thread the round is answered (the round page's summary), cut to fit a comment. */
export function summaryText(round: Round, answers: Record<string, Answer>): string {
  const lines = round.questions.map((question, index) => {
    const answer = answers[question.id] ?? {};
    let line = `Q${index + 1} ${question.title}: `;
    if (isTexts(question)) {
      line += textsLine(question, answer);
    } else {
      const option = question.options.find((each) => each.key === answer.choice);
      line += option ? option.label : answer.choice === OTHER ? "Something else" : "(no answer)";
      if (answer.choice && answer.choice === question.recommended) line += answer.byDefault ? " (recommendation, by default)" : " (recommendation)";
    }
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
    .map((question) => {
      const texts = Array.isArray(question.texts) ? question.texts.filter((text) => typeof text?.id === "string" && typeof text.text === "string") : [];
      const { texts: _texts, ...rest } = question;
      return { ...rest, options: Array.isArray(question.options) ? question.options : [], ...(texts.length > 0 && { texts }) };
    });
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
