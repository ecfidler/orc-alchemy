import { useCallback, useEffect, useRef, useState } from "react";
import { type Db, loadDb, sendNote } from "./host.ts";
import { type Answer, mergeRounds, NO_ANSWERS, type Round, type RoundAnswers, readAnswers, readRound, summaryText, withDefaults } from "./rounds.ts";

/**
 * The state of the answers of one round: `loaded` is false until the stored answers are read. `failed` is true when
 * the database could not give them: the round then stays locked, so that a save does not write over them.
 */
export type AnswerState = RoundAnswers & { loaded: boolean; failed?: boolean };

export type SendResult = "sent" | "copied" | "failed" | "not-saved";

const localKey = (slug: string, round: string) => `prototype:${slug}:answers:${round}`;

function readLocal(slug: string, round: string): RoundAnswers {
  try {
    return readAnswers(JSON.parse(localStorage.getItem(localKey(slug, round)) ?? "null"));
  } catch {
    return NO_ANSWERS;
  }
}

function writeLocal(slug: string, round: string, answers: RoundAnswers) {
  try {
    localStorage.setItem(localKey(slug, round), JSON.stringify(answers));
  } catch {
    // No storage in this frame: the database, or this page until a reload, keeps the answers.
  }
}

/**
 * The rounds of a prototype and their answers. The rounds come from the definition and, in an Artifact, from its
 * database (collection `rounds`), live. The answers go to `answers/<round id>` in the database, as on the Decision
 * Rounds page, and to the browser storage of this viewer.
 */
export function useRounds(slug: string, fromDefinition: Round[]) {
  // `ready` turns true when the database answered or is not there. The answers are read only then, from the right place.
  const [{ ready, db }, setSource] = useState<{ ready: boolean; db: Db | null }>({ ready: false, db: null });
  const [fromDatabase, setFromDatabase] = useState<Round[]>([]);
  const [answers, setAnswers] = useState<Record<string, AnswerState>>({});
  const [saveFailed, setSaveFailed] = useState(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const writes = useRef(Promise.resolve());
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  /** Sets the answers of one round, in the ref at once (for the writes) and in the state. */
  const put = useCallback((roundId: string, state: AnswerState) => {
    answersRef.current = { ...answersRef.current, [roundId]: state };
    setAnswers(answersRef.current);
  }, []);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let live = true;
    // The viewer can take a long time to say that there is no database. After 10 s the page uses the browser storage.
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000));
    Promise.race([loadDb(), timeout]).then((found) => {
      if (!live) return;
      setSource({ ready: true, db: found });
      if (!found) return;
      stop = found.collection("rounds").onSnapshot(
        (snap) => setFromDatabase(snap.docs.map((doc) => readRound(doc.id, doc.data())).filter((round): round is Round => round !== null)),
        () => setFromDatabase([]),
      );
    });
    return () => {
      live = false;
      stop?.();
    };
  }, []);

  const rounds = mergeRounds(fromDefinition, fromDatabase);
  const roundIds = rounds.map((round) => round.id).join("\n");

  // Reads the stored answers of each round one time: from the database when there is one, else the browser storage.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `roundIds` stands for the list of rounds.
  useEffect(() => {
    if (!ready) return;
    for (const round of rounds) {
      if (answersRef.current[round.id]) continue;
      put(round.id, { ...readLocal(slug, round.id), loaded: !db });
      if (!db) continue;
      db.doc(`answers/${round.id}`)
        .get()
        .then(
          (snap) => put(round.id, { ...(snap.exists ? readAnswers(snap.data()) : readLocal(slug, round.id)), loaded: true }),
          () => put(round.id, { ...NO_ANSWERS, loaded: false, failed: true }),
        );
    }
  }, [ready, db, slug, roundIds, put]);

  /** Writes the answers of one round, one write at a time, in order. Resolves false when the database refused it. */
  const save = useCallback(
    (roundId: string): Promise<boolean> => {
      const state = answersRef.current[roundId];
      if (!state) return Promise.resolve(false);
      const { loaded: _loaded, ...stored } = state;
      writeLocal(slug, roundId, stored);
      if (!db) return Promise.resolve(true);
      const result = writes.current.then(() =>
        db
          .doc(`answers/${roundId}`)
          .set(stored)
          .then(
            () => true,
            () => false,
          ),
      );
      writes.current = result.then((saved) => setSaveFailed(!saved));
      return result;
    },
    [db, slug],
  );

  const setAnswer = useCallback(
    (roundId: string, questionId: string, change: Answer) => {
      setAnswers((all) => {
        const state = all[roundId];
        if (!state?.loaded || state.submitted) return all;
        const { byDefault: _byDefault, ...previous } = state.answers[questionId] ?? {};
        const next = { ...all, [roundId]: { ...state, answers: { ...state.answers, [questionId]: { ...previous, ...change } } } };
        answersRef.current = next;
        return next;
      });
      clearTimeout(timers.current[roundId]);
      timers.current[roundId] = setTimeout(() => save(roundId), 600);
    },
    [save],
  );

  /** Tells the thread that the round is answered, with a comment. Records the time when the comment went. */
  const notify = useCallback(
    async (round: Round, anchor: Element): Promise<SendResult> => {
      const state = answersRef.current[round.id];
      if (!state?.submitted) return "not-saved";
      const result = await sendNote(summaryText(round, state.answers), anchor);
      if (result === "sent") {
        put(round.id, { ...state, notifiedAt: new Date().toISOString() });
        await save(round.id);
      }
      return result;
    },
    [put, save],
  );

  /** Sends a round: each question with no answer takes its recommendation, then a comment tells the thread. */
  const send = useCallback(
    async (round: Round, anchor: Element): Promise<SendResult> => {
      const state = answersRef.current[round.id];
      if (!state?.loaded) return "not-saved";
      clearTimeout(timers.current[round.id]);
      put(round.id, { ...state, answers: withDefaults(round, state), submitted: true, submittedAt: new Date().toISOString() });
      if (!(await save(round.id))) {
        put(round.id, state);
        return "not-saved";
      }
      return notify(round, anchor);
    },
    [put, save, notify],
  );

  const firstOpen = rounds.find((round) => (answers[round.id]?.loaded || answers[round.id]?.failed) && !answers[round.id]?.submitted);

  return { rounds, answers, firstOpen, setAnswer, send, notify, saveFailed };
}
