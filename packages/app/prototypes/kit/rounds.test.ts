import { describe, expect, it } from "vitest";
import { counts, mergeRounds, NO_ANSWERS, type Round, readAnswers, readRound, summaryText, withDefaults } from "./rounds.ts";

const round: Round = {
  id: "r1",
  title: "The Add button",
  questions: [
    {
      id: "q1",
      title: "Where?",
      options: [
        { key: "a", label: "On top", variant: "top" },
        { key: "b", label: "In a dialog", variant: "dialog" },
      ],
      recommended: "a",
    },
    { id: "q2", title: "What text?", options: [] },
  ],
};

describe("counts", () => {
  it("counts the answers and the open questions that need a note", () => {
    expect(counts(round, NO_ANSWERS)).toEqual({ done: 0, total: 2, open: 1 });
    const answered = { ...NO_ANSWERS, answers: { q1: { choice: "b" }, q2: { note: "  Name  " } } };
    expect(counts(round, answered)).toEqual({ done: 2, total: 2, open: 0 });
    expect(counts(round, { ...NO_ANSWERS, answers: { q2: { note: "   " } } })).toEqual({ done: 0, total: 2, open: 1 });
  });
});

describe("withDefaults", () => {
  it("gives a question with no answer its recommendation, and keeps a note", () => {
    expect(withDefaults(round, { ...NO_ANSWERS, answers: { q2: { note: "Name" } } })).toEqual({
      q1: { choice: "a", byDefault: true },
      q2: { note: "Name" },
    });
    expect(withDefaults(round, { ...NO_ANSWERS, answers: { q1: { choice: "b" } } }).q1).toEqual({ choice: "b" });
  });
});

describe("summaryText", () => {
  it("writes the line that the decision-rounds skill reads, with the notes", () => {
    const text = summaryText(round, { q1: { choice: "a", byDefault: true }, q2: { choice: "other", note: "Item name" } });
    expect(text).toBe(
      "Round r1 is answered.\nThe Add button\nQ1 Where?: On top (recommendation, by default)\nQ2 What text?: Something else\n   Note: Item name",
    );
  });
});

describe("summaryText of a long round", () => {
  it("cuts the summary to fit a comment, and keeps the first line", () => {
    const text = summaryText(round, { q2: { note: "é".repeat(5000) } });
    expect(new TextEncoder().encode(text).length).toBeLessThanOrEqual(3800);
    expect(text.startsWith("Round r1 is answered.\n")).toBe(true);
  });
});

describe("mergeRounds", () => {
  it("lets a database round replace a definition round with the same id, newest first", () => {
    const fromDatabase: Round = { ...round, title: "From the thread", order: 2 };
    const other: Round = { id: "r0", title: "Older", order: 1, questions: [] };
    expect(mergeRounds([round, other], [fromDatabase]).map((each) => each.title)).toEqual(["From the thread", "Older"]);
  });
});

describe("readRound", () => {
  it("keeps the questions it can show and drops what is not the right shape", () => {
    const data = { title: 4, questions: [{ id: "q1", title: "Where?" }, { title: "No id" }, null], background: ["Line", 3] };
    expect(readRound("r9", data)).toEqual({ id: "r9", title: "r9", questions: [{ id: "q1", title: "Where?", options: [] }], background: ["Line"] });
    expect(readRound("r9", { questions: "none" })).toBeNull();
    expect(readRound("r9", null)).toBeNull();
  });
});

describe("readAnswers", () => {
  it("reads a stored document and fills what is missing", () => {
    expect(readAnswers({ answers: { q1: { choice: "a" } }, submitted: true, submittedAt: "2026-12-21T00:00:00Z" })).toEqual({
      answers: { q1: { choice: "a" } },
      submitted: true,
      submittedAt: "2026-12-21T00:00:00Z",
      notifiedAt: null,
    });
    expect(readAnswers("text")).toEqual(NO_ANSWERS);
  });
});

describe("a texts question", () => {
  const texts: Round = {
    id: "r2",
    title: "Texts",
    questions: [
      {
        id: "q1",
        title: "The new texts",
        options: [],
        texts: [
          { id: "help", where: "Help line", text: "Old help." },
          { id: "title", where: "Page title", text: "Review uses" },
          { id: "hint", text: "A hint." },
        ],
      },
    ],
  };

  it("is answered when each text has a choice, and needs no note", () => {
    const some = { ...NO_ANSWERS, answers: { q1: { texts: { help: { choice: "approve" as const } } } } };
    expect(counts(texts, some)).toEqual({ done: 0, total: 1, open: 0 });
    const all = {
      ...NO_ANSWERS,
      answers: { q1: { texts: { help: { choice: "approve" as const }, title: { choice: "remove" as const }, hint: { choice: "approve" as const } } } },
    };
    expect(counts(texts, all)).toEqual({ done: 1, total: 1, open: 0 });
  });

  it("approves each text with no answer on Send", () => {
    const sent = withDefaults(texts, { ...NO_ANSWERS, answers: { q1: { texts: { help: { choice: "change", text: "New help." } } } } });
    expect(sent.q1?.texts).toEqual({
      help: { choice: "change", text: "New help." },
      title: { choice: "approve", byDefault: true },
      hint: { choice: "approve", byDefault: true },
    });
  });

  it("writes the counts, then each changed and removed text", () => {
    const answers = {
      q1: {
        texts: {
          help: { choice: "change" as const, text: " New help. " },
          title: { choice: "remove" as const },
          hint: { choice: "approve" as const, byDefault: true },
        },
      },
    };
    expect(summaryText(texts, answers)).toBe(
      'Round r2 is answered.\nTexts\nQ1 The new texts: 1 approved (1 by default), 1 changed, 1 removed\n   Changed, Help line: "New help."\n   Removed, Page title: "Review uses"',
    );
  });

  it("keeps only the texts it can show", () => {
    const read = readRound("r2", { questions: [{ id: "q1", title: "T", texts: [{ id: "a", text: "A" }, { id: "b" }, "c"] }] });
    expect(read?.questions[0]?.texts).toEqual([{ id: "a", text: "A" }]);
  });
});

describe("a texts question with an empty change", () => {
  it("needs the new text before Send", () => {
    const round: Round = { id: "r3", title: "T", questions: [{ id: "q1", title: "Texts", options: [], texts: [{ id: "a", text: "A" }] }] };
    const empty = { ...NO_ANSWERS, answers: { q1: { texts: { a: { choice: "change" as const, text: "  " } } } } };
    expect(counts(round, empty)).toEqual({ done: 0, total: 1, open: 1 });
    const written = { ...NO_ANSWERS, answers: { q1: { texts: { a: { choice: "change" as const, text: "B" } } } } };
    expect(counts(round, written)).toEqual({ done: 1, total: 1, open: 0 });
  });
});
