// Fills the open selections of an entity at random, as the builder's random
// character button does (the 2014 `autofill` of `@pubdoor/dmv`,
// docs/plan/02-engine-library.md).

import { type ActiveSelection, actualPath, availableSelections, build, canChoose, countRemaining } from "./build.ts";
import { chosenPaths, flattenOptions, optionsAt, pathKey, type StrictEntity } from "./entity.ts";
import { select, setOptionValue } from "./mutations.ts";
import type { Option, Template } from "./template.ts";

export interface AutofillOptions {
  /** A 32-bit integer. The same seed and the same entity give the same result. */
  seed: number;
  /** The most entities to build before autofill stops. The default is 10,000. */
  maxSteps?: number;
}

/** How often a search can meet a selection with no option to choose before it stops. */
const MAX_DEAD_ENDS = 100;

/** A small seeded generator of numbers from 0 up to 1 (mulberry32). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A copy of `items` in a random order (Fisher-Yates). */
export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Completes each open selection of the entity: each offered selection that
 * still needs a choice. It works depth first, one choice at a time, in the
 * order of the offered selections, and picks among the options that the
 * character can choose.
 *
 * When a choice leaves an open selection with no option to choose, autofill
 * goes back and tries another option. When that does not help, for example with
 * two feats to choose and one feat in the content, that selection stays open and
 * the others fill. Autofill never removes or changes a choice that the entity
 * already has. When `maxSteps` runs out, it returns the fill that got furthest.
 */
export function autofill<S, E extends StrictEntity<NoInfer<S>>>(template: Template<S>, entity: E, options: AutofillOptions): E {
  const maxSteps = options.maxSteps ?? 10_000;
  const keep = chosenPaths(flattenOptions(entity));
  /** The selections, by path key, that stay open while they have no option to choose. */
  const givenUp = new Set<string>();
  let steps = 0;
  let furthest = { entity, open: Number.POSITIVE_INFINITY };

  /** The options that autofill can try in an open selection: those that need a value, and those that the character can choose. */
  const candidatesOf = (current: E, selection: ActiveSelection<S>, built: S): Option<S>[] => {
    const chosen = optionsAt(current, actualPath(selection));
    const chosenKeys = new Set(chosen.map((o) => o.key));
    // With requireValue, a chosen option without a value still needs one, and giving it one changes no choice.
    const needsValue = selection.requireValue ? selection.options.filter((o) => chosen.some((c) => c.key === o.key && c.value === undefined)) : [];
    // A sequential selection takes its options in order, so only the next one is a candidate.
    const unchosen = selection.options.filter((o) => !chosenKeys.has(o.key));
    return [...needsValue, ...(selection.sequential ? unchosen.slice(0, 1) : unchosen).filter((o) => canChoose(o, built))];
  };
  const openSelections = (current: E, built: S) => availableSelections(current, built, template).filter((s) => countRemaining(current, s) > 0);

  /** The entity with one more choice, or undefined for an option that needs a value and gives none at random. */
  const withOption = (current: E, selection: ActiveSelection<S>, option: Option<S>, random: () => number): E | undefined => {
    const path = actualPath(selection);
    const value = selection.requireValue ? option.autofillValue?.(random) : undefined;
    if (selection.requireValue && value === undefined) return undefined;
    const isChosen = optionsAt(current, path).some((o) => o.key === option.key);
    return isChosen ? setOptionValue(current, [...path, option.key], value) : select(template, current, path, option.key, value, keep);
  };

  /** One search. It counts how often each selection had no option to choose, and it stops after MAX_DEAD_ENDS of them. */
  const search = (): { filled: E | null; deadEnds: Map<string, number> } => {
    const random = seededRandom(options.seed);
    const deadEnds = new Map<string, number>();
    let left = MAX_DEAD_ENDS;

    const fill = (current: E): E | null => {
      steps += 1;
      const built = build(current, template);
      const open = openSelections(current, built);
      if (open.length < furthest.open) furthest = { entity: current, open: open.length };
      const selection = open.find((s) => !givenUp.has(pathKey(actualPath(s))) || candidatesOf(current, s, built).length > 0);
      if (!selection) return current;

      const path = actualPath(selection);
      const chosenKeys = new Set(optionsAt(current, path).map((o) => o.key));
      const candidates = candidatesOf(current, selection, built);
      if (candidates.length === 0) {
        deadEnds.set(pathKey(path), (deadEnds.get(pathKey(path)) ?? 0) + 1);
        left -= 1;
        return null;
      }
      const needsValue = candidates.filter((o) => chosenKeys.has(o.key));
      const unchosen = candidates.filter((o) => !chosenKeys.has(o.key));

      for (const option of [...needsValue, ...shuffled(unchosen, random)]) {
        if (steps >= maxSteps || left <= 0) return null;
        const next = withOption(current, selection, option, random);
        const done = next && fill(next);
        if (done) return done;
      }
      return null;
    };

    return { filled: fill(entity), deadEnds };
  };

  while (steps < maxSteps) {
    const { filled, deadEnds } = search();
    if (filled) return filled;
    // The selection that stopped the search most often stays open, so that the others fill.
    const [worst] = [...deadEnds].sort(([, a], [, b]) => b - a);
    if (!worst) break;
    givenUp.add(worst[0]);
  }
  return furthest.entity;
}
