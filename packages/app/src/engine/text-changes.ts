// The words that change between two texts of a feature (ORC-597, docs/design/level-up.md "Features that scale"). It
// compares whole words and has no table of amounts, so it works for each text, also of homebrew.

/**
 * A part of the new text: the same words, or a change. A change has the old words, the new words, or both, with no space
 * at its ends. Only an old word in the place of punctuation keeps the space before it: "gnoll and" → "gnoll,".
 */
export type TextPiece = { kind: "same"; text: string } | { kind: "change"; old: string | null; new: string | null };

/** An old word and the new word in its place. */
export type WordSwap = readonly [old: string, new: string];

/** A word with its quotes and brackets, and the punctuation after it, so that "2d6." to "3d6." changes only "2d6". */
const WORD = /^(["'“‘([]*)(.*?)([)\]"'”’.,;:!?]*)$/su;

/** The words, the spaces and the punctuation of a text. Joined, they are the text. */
const tokensOf = (text: string): string[] =>
  text.split(/(\s+)/).flatMap((part) => {
    const [, before = "", word = "", after = ""] = WORD.exec(part) ?? [undefined, "", part, ""];
    return [before, word, after].filter((token) => token !== "");
  });

/** The number of tokens at the start of both lists that are the same. */
function sameStart(a: readonly string[], b: readonly string[]): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

/** A run of tokens that are the same in both texts, or of the old and the new tokens between two of these. */
type Run = { same: string } | { old: string; new: string };

/**
 * The runs of two token lists, by the common subsequence with the most characters, spaces apart. So an item of a list stays when the
 * "and" before it moves: "gnoll and troglodyte" → "gnoll, troglodyte, and giant" keeps "troglodyte".
 */
function runsOf(a: readonly string[], b: readonly string[]): Run[] {
  // length[i][j]: the characters in the common subsequence of a from i and b from j.
  const length = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  const at = (i: number, j: number) => length[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) length[i]![j] = a[i] === b[j] ? at(i + 1, j + 1) + a[i]!.trim().length : Math.max(at(i + 1, j), at(i, j + 1));
  const runs: Run[] = [];
  let [i, j] = [0, 0];
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      runs.push({ same: a[i++]! });
      j++;
    } else if (j >= b.length || (i < a.length && at(i + 1, j) >= at(i, j + 1))) runs.push({ old: a[i++]!, new: "" });
    else runs.push({ old: "", new: b[j++]! });
  }
  return joined(runs);
}

/** The runs with their neighbors of the same kind joined. A space between two changes is part of the change: "a roll" → "no die" is one change. */
function joined(runs: readonly Run[]): Run[] {
  const out: Run[] = [];
  runs.forEach((run, i) => {
    const last = out.at(-1);
    const next = runs[i + 1];
    const between = "same" in run && run.same.trim() === "" && next !== undefined && "old" in next;
    if (last && "old" in last && ("old" in run || between)) {
      last.old += "old" in run ? run.old : run.same;
      last.new += "old" in run ? run.new : run.same;
    } else if (last && "same" in last && "same" in run) last.same += run.same;
    else out.push({ ...run });
  });
  return out;
}

/** Adds text that did not change, or nothing for an empty text. */
function pushSame(pieces: TextPiece[], text: string) {
  const last = pieces.at(-1);
  if (text === "") return;
  if (last?.kind === "same") last.text += text;
  else pieces.push({ kind: "same", text });
}

const startSpace = (text: string) => /^\s*/.exec(text)?.[0] ?? "";
const endSpace = (text: string) => /\s*$/.exec(text)?.[0] ?? "";

/** Adds a change, with its outer spaces as text that did not change. A change that is `listed` adds only its new word, as such text. */
function pushChange(pieces: TextPiece[], run: { old: string; new: string }, listed: WordSwap | undefined) {
  const [old, now] = [run.old.trim(), run.new.trim()];
  const spaced = run.new === "" ? run.old : run.new;
  const isListed = listed !== undefined && old === listed[0] && now === listed[1];
  pushSame(pieces, startSpace(spaced) + (isListed ? now : ""));
  if (!isListed && (old !== "" || now !== "")) {
    // The space before the old word, when the new text has none there.
    const lostSpace = startSpace(spaced) === "" ? startSpace(run.old) : "";
    pieces.push({ kind: "change", old: old === "" ? null : lostSpace + old, new: now || null });
  }
  if (spaced.trim() !== "") pushSame(pieces, endSpace(spaced));
}

/**
 * The new text in pieces, with the old words where they were. `listed` is a swap that the Summary shows in another
 * place, such as the count of a feature: its new word is then text that did not change.
 */
export function textChanges(before: string, after: string, listed?: WordSwap): TextPiece[] {
  const a = tokensOf(before);
  const b = tokensOf(after);
  // Most texts change in one or two words, so only the part between the same start and the same end is compared.
  const start = sameStart(a, b);
  const end = sameStart(a.slice(start).reverse(), b.slice(start).reverse());
  const pieces: TextPiece[] = [];
  pushSame(pieces, b.slice(0, start).join(""));
  for (const run of runsOf(a.slice(start, a.length - end), b.slice(start, b.length - end))) {
    if ("same" in run) pushSame(pieces, run.same);
    else pushChange(pieces, run, listed);
  }
  pushSame(pieces, b.slice(b.length - end).join(""));
  return pieces;
}
