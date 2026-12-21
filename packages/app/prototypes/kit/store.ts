import { type PrototypeDefinition, THEME_LABEL, type Theme, type Variant, type VariantState, type View } from "./types.ts";

/** The state of each variant, by variant id. */
export type States = Record<string, VariantState>;

/**
 * The state of all the variants of a prototype. Each variant keeps its own state, so a switch to another variant
 * and back keeps what the viewer did.
 */
export class ProtoStore {
  private states: States;
  private readonly listeners = new Set<() => void>();

  constructor(states: States = {}) {
    this.states = states;
  }

  /** The state of one variant. The same object until the next change of that variant. */
  get(variant: string): VariantState {
    return this.states[variant] ?? EMPTY;
  }

  set(variant: string, key: string, value: unknown) {
    this.states = { ...this.states, [variant]: { ...this.get(variant), [key]: value } };
    this.emit();
  }

  /** Replaces the state of one variant, for example with a named start state, or `{}` to start again. */
  replace(variant: string, state: VariantState) {
    this.states = { ...this.states, [variant]: state };
    this.emit();
  }

  all(): States {
    return this.states;
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }
}

const EMPTY: VariantState = Object.freeze({});

/** Each variant of a definition, in the order of the bar. */
export function allVariants(definition: PrototypeDefinition): Variant[] {
  return definition.groups.flatMap((group) => group.variants);
}

/**
 * Reads a hash such as "#place-a" or "#place-a--open". The Artifact passes only a plain name, so a named start state
 * follows the variant id after two hyphens. An unknown variant gives the first variant, and an unknown state gives none.
 */
export function parseHash(hash: string, variants: Variant[]): { variant: Variant; state?: string } {
  const [id, state] = hash.replace(/^#/, "").split("--");
  const variant = variants.find((each) => each.id === id) ?? variants[0]!;
  return variant.id === id && state && variant.states?.[state] ? { variant, state } : { variant };
}

/** The hash of a variant, with a named start state if one is given. */
export function hashOf(variant: string, state?: string) {
  return state ? `#${variant}--${state}` : `#${variant}`;
}

/** Problems in a definition that would break the bar or the links. The page shows them in place of the prototype. */
export function definitionProblems(definition: PrototypeDefinition): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const variant of allVariants(definition)) {
    if (!/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/.test(variant.id)) problems.push(`The variant id "${variant.id}" must be letters and digits with single hyphens.`);
    if (seen.has(variant.id)) problems.push(`Two variants have the id "${variant.id}".`);
    seen.add(variant.id);
  }
  if (seen.size === 0) problems.push("The prototype has no variant.");
  for (const round of definition.rounds ?? []) {
    for (const question of round.questions) {
      const linked = [question.variants ?? [], question.options, question.texts ?? []]
        .flat()
        .flatMap((each) => (typeof each === "string" ? [each] : each.variant ? [each.variant] : []));
      for (const id of linked) if (!seen.has(id)) problems.push(`Round "${round.id}", question "${question.id}": no variant has the id "${id}".`);
    }
  }
  return problems;
}

/** The most bytes of an Artifact comment, less a margin (the limit is 4 KiB). */
export const NOTE_BYTES = 3800;

/** The text of a note on a variant: what the viewer wrote, then where they were and the state of the variant. */
export function noteText(input: { definition: PrototypeDefinition; variant: Variant; theme: Theme; view: View; state: VariantState; note: string }): string {
  const { definition, variant, theme, view, state, note } = input;
  const changed = Object.keys(state).length > 0;
  const lines = [
    note.trim(),
    "",
    `Prototype: ${definition.title} (${definition.ticket})`,
    `Variant: ${variant.label} (#${variant.id}), ${THEME_LABEL[theme]}, ${view === "phone" ? "Phone view (390px)" : "Desktop"}`,
    changed ? `State:\n${JSON.stringify(state, null, 1)}` : "State: the start state (nothing changed).",
  ];
  return cutBytes(lines.join("\n"), NOTE_BYTES);
}

/** Cuts a text to `max` bytes of UTF-8, with " ..." at the end when it is cut. */
export function cutBytes(text: string, max: number) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= max) return text;
  return `${new TextDecoder().decode(bytes.slice(0, max - 4)).replace(/\uFFFD+$/, "")} ...`;
}
