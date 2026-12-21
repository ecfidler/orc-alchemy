import { describe, expect, it } from "vitest";
import { definitionProblems, hashOf, noteText, ProtoStore, parseHash } from "./store.ts";
import type { PrototypeDefinition, Variant } from "./types.ts";

const today: Variant = { id: "today", label: "Today", today: true, render: () => null };
const dialog: Variant = { id: "dialog", label: "B: in a dialog", states: { open: { dialog: true } }, render: () => null };
const definition: PrototypeDefinition = {
  ticket: "ORC-548",
  title: "Sample",
  question: "Where?",
  slug: "sample",
  groups: [{ label: "Place", variants: [today, dialog] }],
};

describe("ProtoStore", () => {
  it("keeps the state of each variant apart and tells each change", () => {
    const store = new ProtoStore();
    let changes = 0;
    store.subscribe(() => changes++);
    store.set("dialog", "draft", "Rope");
    store.set("today", "draft", "Torch");
    expect(store.get("dialog")).toEqual({ draft: "Rope" });
    expect(store.get("today")).toEqual({ draft: "Torch" });
    store.replace("dialog", {});
    expect(store.get("dialog")).toEqual({});
    expect(changes).toBe(3);
  });

  it("gives the same object until the variant changes", () => {
    const store = new ProtoStore({ today: { items: [] } });
    const before = store.get("today");
    store.set("dialog", "open", true);
    expect(store.get("today")).toBe(before);
    expect(store.get("missing")).toBe(store.get("other"));
  });
});

describe("parseHash", () => {
  const variants = [today, dialog];

  it("reads a variant and a named start state", () => {
    expect(parseHash("#dialog--open", variants)).toEqual({ variant: dialog, state: "open" });
    expect(parseHash(hashOf("dialog", "open"), variants)).toEqual({ variant: dialog, state: "open" });
  });

  it("gives the first variant for an unknown or empty hash, and no state for an unknown state", () => {
    expect(parseHash("", variants)).toEqual({ variant: today });
    expect(parseHash("#gone--open", variants)).toEqual({ variant: today });
    expect(parseHash("#dialog--closed", variants)).toEqual({ variant: dialog });
  });
});

describe("definitionProblems", () => {
  it("finds an id that the hash cannot carry and a repeated id", () => {
    const bad: PrototypeDefinition = { ...definition, groups: [{ label: "x", variants: [{ ...today, id: "a b" }, today, today] }] };
    expect(definitionProblems(bad)).toEqual(['The variant id "a b" must be letters and digits with single hyphens.', 'Two variants have the id "today".']);
    expect(definitionProblems({ ...definition, groups: [] })).toEqual(["The prototype has no variant."]);
    expect(definitionProblems(definition)).toEqual([]);
  });

  it("finds a round link to a variant that is not there", () => {
    const question = { id: "q1", title: "Where?", options: [{ key: "a", label: "A", variant: "top" }], variants: ["dialog"] };
    const linked: PrototypeDefinition = { ...definition, rounds: [{ id: "r1", title: "Round", questions: [question] }] };
    expect(definitionProblems(linked)).toEqual(['Round "r1", question "q1": no variant has the id "top".']);
  });
});

describe("noteText", () => {
  it("puts the note first, then the variant and its state", () => {
    const text = noteText({ definition, variant: dialog, theme: "light", view: "desktop", state: { dialog: true }, note: " Too far down. " });
    expect(text).toBe('Too far down.\n\nPrototype: Sample (ORC-548)\nVariant: B: in a dialog (#dialog), Light, Desktop\nState:\n{\n "dialog": true\n}');
  });

  it("names the start state when nothing changed, and cuts a long state to fit a comment", () => {
    expect(noteText({ definition, variant: today, theme: "dark", view: "phone", state: {}, note: "Hi" })).toContain(
      "State: the start state (nothing changed).",
    );
    const long = noteText({ definition, variant: today, theme: "dark", view: "desktop", state: { text: "é".repeat(5000) }, note: "Hi" });
    expect(new TextEncoder().encode(long).length).toBeLessThanOrEqual(3800);
    expect(long.endsWith(" ...")).toBe(true);
  });
});
