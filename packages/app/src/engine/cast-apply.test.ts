import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { clericPaladin, paladin5, paladinWarlock, sheetOf as resourceSheet } from "../resources/test-characters.ts";
import type { CastAction } from "./cast.ts";
import { applyCast, applyCastUndo, applySlotCost } from "./cast-apply.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { concentration, setConcentration, setFeatureUsesSpent } from "./play.ts";
import { toSheet } from "./sheet.ts";
import { featureUses } from "./sheet-features.ts";
import { setSpentSlots, slotLayout } from "./spells.ts";
import { setSpentCounts, spentCounts } from "./spent.ts";

beforeAll(() => loadEngine());

const read = (file: string): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, file), "utf8"));
/** Wizard 3 / warlock 2: 4 1st-level and 2 2nd-level slots, and 2 pact slots of the 1st level. */
const wizardWarlock = () => read("../../e2e/wizard-3-warlock-2.strict.json");
/** Warlock 20: 4 pact slots of the 5th level, Mystic Arcanum with 4 uses, and Thief of Five Fates (Bane) and Sign of Ill Omen (Bestow Curse). */
const warlock = () => read("../../e2e/warlock-20.strict.json");

const built = (entity: StrictEntity) => engine().evaluate(entity).built;
const sheetOf = (entity: StrictEntity) => toSheet(built(entity), entity);
const cast = (entity: StrictEntity, action: CastAction) => applyCast(engine(), entity, sheetOf(entity), action);
const spend = (entity: StrictEntity, group: number | "pact", n: number) => setSpentSlots(engine(), entity, slotLayout(built(entity)), group, n);

const missile = (group: number | "pact"): CastAction => ({ kind: "slot", key: "magic-missile", name: "Magic Missile", level: 1, group, concentration: false });

test("a cast spends one slot of its group and writes the whole record as one value", () => {
  const start = spend(wizardWarlock(), 1, 1);
  const result = cast(start, missile(1));
  expect(result.status).toBe("Cast Magic Missile. 1st-level slots −1 (2 left).");
  expect(result.entity).toEqual(spend(start, 1, 2));
});

test("a cast at a higher level spends that level, and a pact cast spends a pact slot, apart from the other slots of its level", () => {
  const start = wizardWarlock();
  const higher = cast(start, missile(2));
  expect(higher.status).toBe("Cast Magic Missile at 2nd level. 2nd-level slots −1 (1 left).");
  expect(higher.entity).toEqual(spend(start, 2, 1));
  const pact = cast(start, missile("pact"));
  expect(pact.status).toBe("Cast Magic Missile. Pact slots −1 (1 left).");
  expect(pact.entity).toEqual(spend(start, "pact", 1));
  expect(sheetOf(pact.entity).spellcasting?.slots.find((s) => s.level === 1)?.spent).toBe(0);
});

test("a cast with no slot left in its group, or with a group that cannot cast the spell, changes nothing", () => {
  const start = spend(wizardWarlock(), 2, 2);
  expect(cast(start, missile(2))).toEqual({ entity: start, status: "" });
  expect(cast(start, missile(5))).toEqual({ entity: start, status: "" });
  // The pact slots are of the 1st level, so they cannot cast a 2nd-level spell.
  const hold: CastAction = { kind: "slot", key: "hold-person", name: "Hold Person", level: 2, group: "pact", concentration: true };
  expect(cast(start, hold)).toEqual({ entity: start, status: "" });
});

test("a spell that needs concentration sets the mark with the slot, in one record; it replaces the mark of another spell", () => {
  const e = engine();
  const start = setConcentration(e, wizardWarlock(), "hold-person");
  const action: CastAction = { kind: "slot", key: "invisibility", name: "Invisibility", level: 2, group: 2, concentration: true };
  const result = cast(start, action);
  expect(result.status).toBe("Cast Invisibility. 2nd-level slots −1 (1 left).");
  expect(result.entity).toEqual(setConcentration(e, spend(start, 2, 1), "invisibility"));
  expect(concentration(result.entity)).toBe("invisibility");
});

test("the Concentrate button only sets the mark", () => {
  const e = engine();
  const start = wizardWarlock();
  const result = cast(start, { kind: "concentrate", key: "guidance", name: "Guidance" });
  expect(result).toEqual({
    entity: setConcentration(e, start, "guidance"),
    status: "Concentrating on Guidance.",
    undo: { name: "Guidance", concentrate: true, slot: null, use: null, concentration: null },
  });
});

// A spell with its own uses (ORC-321).

const LONG_REST = "orcpub.dnd.e5.units/long-rest";
const ARCANUM = "class/warlock/Mystic Arcanum";
const FATES_NAME = "Eldritch Invocation: Thief of Five Fates";
const FATES = `class/warlock/${FATES_NAME}`;
const suggestion: CastAction = {
  kind: "uses",
  key: "mass-suggestion",
  name: "Mass Suggestion",
  level: 6,
  feature: ARCANUM,
  label: "Mystic Arcanum",
  pact: false,
  concentration: false,
};
const bane: CastAction = { kind: "uses", key: "bane", name: "Bane", level: 1, feature: FATES, label: "Thief of Five Fates", pact: true, concentration: true };
/** The spent count that the use bubble of the sheet shows for a feature. */
const bubble = (entity: StrictEntity, name: string) => featureUses(sheetOf(entity)).find((uses) => uses.name === name)?.spent;
/** The entity with these spent counts by id (spent.ts). */
const withSpent = (entity: StrictEntity, ...counts: [id: string, spent: number][]) => setSpentCounts(engine(), entity, new Map(counts));

test("a Mystic Arcanum spell spends one use, which the use bubble of the sheet shows; a second cast of the same spell spends one more", () => {
  const start = warlock();
  const once = cast(start, suggestion);
  expect(once.status).toBe("Cast Mass Suggestion. Mystic Arcanum −1 (3 left).");
  expect(once.entity).toEqual(withSpent(start, [ARCANUM, 1]));
  expect(bubble(once.entity, "Mystic Arcanum")).toBe(1);
  // No slot is spent.
  expect(sheetOf(once.entity).spellcasting?.pact?.spent).toBe(0);
  const twice = cast(once.entity, suggestion);
  expect(twice.status).toBe("Cast Mass Suggestion. Mystic Arcanum −1 (2 left).");
  expect(bubble(twice.entity, "Mystic Arcanum")).toBe(2);
});

test("an invocation spell spends the use of its invocation and a pact slot, and sets the concentration mark, in one record", () => {
  const e = engine();
  const start = warlock();
  const result = cast(start, bane);
  expect(result.status).toBe("Cast Bane at 5th level. Thief of Five Fates −1 (0 left), Pact slots −1 (3 left).");
  const expected = setConcentration(e, spend(withSpent(start, [FATES, 1]), "pact", 1), "bane");
  expect(result.entity).toEqual(expected);
  expect(bubble(result.entity, FATES_NAME)).toBe(1);
  expect(sheetOf(result.entity).spellcasting?.pact?.spent).toBe(1);
});

test("a cast in a record saved before ORC-467 reads the old count and moves the record to the counts by id", () => {
  const e = engine();
  const old = setFeatureUsesSpent(e, warlock(), LONG_REST, "Mystic Arcanum", 2);
  const result = cast(old, suggestion);
  expect(result.status).toBe("Cast Mass Suggestion. Mystic Arcanum −1 (1 left).");
  expect(result.entity).toEqual(withSpent(warlock(), [ARCANUM, 3]));
});

test("a cast with no use left, with no pact slot left, or with a feature that the sheet does not have changes nothing", () => {
  const spentUse = withSpent(warlock(), [FATES, 1]);
  expect(cast(spentUse, bane)).toEqual({ entity: spentUse, status: "" });
  const allArcanum = withSpent(warlock(), [ARCANUM, 4]);
  expect(cast(allArcanum, suggestion)).toEqual({ entity: allArcanum, status: "" });
  // No pact slot left: the use is not spent either.
  const noSlot = spend(warlock(), "pact", 4);
  expect(cast(noSlot, bane)).toEqual({ entity: noSlot, status: "" });
  const start = warlock();
  expect(cast(start, { ...suggestion, feature: "class/warlock/Fey Step" })).toEqual({ entity: start, status: "" });
});

// A slot cost (ORC-470, features-and-traits.md "A slot cost"): the slot write of a cast, with its own status text.

const smite = (entity: StrictEntity, slot: number | "pact") => applySlotCost(engine(), entity, resourceSheet(entity), { name: "Divine Smite", slot });

test("a slot cost spends one slot of the level with the write of a cast, and says what is left", () => {
  const start = paladin5();
  const result = smite(start, 2);
  expect(result.status).toBe("Divine Smite: 2nd-level slot spent, 1 left.");
  expect(result.entity).toEqual(spend(start, 2, 1));
  expect(resourceSheet(result.entity).spellcasting?.slots).toEqual([
    { level: 1, count: 4, spent: 0 },
    { level: 2, count: 2, spent: 1 },
  ]);
  // It sets no concentration mark. With no slot of the level left, it changes nothing.
  expect(concentration(result.entity)).toBeNull();
  const none = smite(spend(start, 2, 2), 2);
  expect(none).toEqual({ entity: spend(start, 2, 2), status: "" });
});

test("a slot cost with a pact slot spends a pact slot apart from the other slots", () => {
  const start = paladinWarlock();
  const result = smite(start, "pact");
  expect(result.status).toBe("Divine Smite: pact slot (3rd) spent, 1 left.");
  expect(result.entity).toEqual(spend(start, "pact", 1));
  // A character with no slots of a level has no slot of it to spend.
  expect(smite(start, 3)).toEqual({ entity: start, status: "" });
});

test("the first write of a cast with a use moves the old count of a resource to its shared id (ORC-469)", () => {
  const old = setFeatureUsesSpent(engine(), clericPaladin(), "orcpub.dnd.e5.units/rest", "Channel Divinity", 1);
  const sheet = resourceSheet(old);
  const action: CastAction = {
    kind: "uses",
    key: "detect-evil-and-good",
    name: "Divine Sense",
    level: 1,
    feature: "class/paladin/Divine Sense",
    label: "Divine Sense",
    pact: false,
    concentration: false,
  };
  const { entity } = applyCast(engine(), old, sheet, action);
  expect(Object.fromEntries(spentCounts(entity))).toEqual({ "shared/channel-divinity": 1, "class/paladin/Divine Sense": 1 });
});

// The Undo button of the toast of a cast (ORC-502): it writes back what the cast changed, as one sheet change.

/** Casts, then undoes the cast on the record after it: the record and the status text after the undo. */
function castAndUndo(start: StrictEntity, action: CastAction) {
  const result = cast(start, action);
  expect(result.undo).toBeDefined();
  if (!result.undo) throw new Error("no undo");
  return applyCastUndo(engine(), result.entity, sheetOf(result.entity), result.undo);
}

test("the undo of a cast with a slot gives back the slot of its group, an other slot or a pact slot", () => {
  const start = spend(spend(wizardWarlock(), 1, 1), "pact", 1);
  expect(castAndUndo(start, missile(1))).toEqual({ entity: spend(start, 1, 1), status: "Cast of Magic Missile undone." });
  expect(castAndUndo(start, missile(2))).toEqual({ entity: spend(start, 2, 0), status: "Cast of Magic Missile undone." });
  expect(castAndUndo(start, missile("pact"))).toEqual({ entity: spend(start, "pact", 1), status: "Cast of Magic Missile undone." });
});

test("the undo of a cast with a use gives back the use, and with an invocation spell also the pact slot and the old mark", () => {
  const e = engine();
  const start = withSpent(warlock(), [ARCANUM, 1]);
  expect(castAndUndo(start, suggestion)).toEqual({ entity: withSpent(warlock(), [ARCANUM, 1]), status: "Cast of Mass Suggestion undone." });
  const marked = setConcentration(e, spend(withSpent(warlock(), [FATES, 0]), "pact", 2), "hex");
  expect(castAndUndo(marked, bane)).toEqual({
    entity: setConcentration(e, spend(withSpent(warlock(), [FATES, 0]), "pact", 2), "hex"),
    status: "Cast of Bane undone.",
  });
});

test("the undo of the Concentrate button sets the old mark again, or no mark", () => {
  const e = engine();
  const guidance: CastAction = { kind: "concentrate", key: "guidance", name: "Guidance" };
  expect(castAndUndo(setConcentration(e, wizardWarlock(), "bless"), guidance)).toEqual({
    entity: setConcentration(e, wizardWarlock(), "bless"),
    status: "Concentration on Guidance undone.",
  });
  expect(castAndUndo(wizardWarlock(), guidance)).toEqual({ entity: setConcentration(e, wizardWarlock(), null), status: "Concentration on Guidance undone." });
});

test("the undo of a cast that ended another concentration gives back the slot and the old mark; a cast without concentration keeps the mark", () => {
  const e = engine();
  const start = setConcentration(e, wizardWarlock(), "hold-person");
  const invisibility: CastAction = { kind: "slot", key: "invisibility", name: "Invisibility", level: 2, group: 2, concentration: true };
  const undone = castAndUndo(start, invisibility);
  expect(undone).toEqual({ entity: spend(start, 2, 0), status: "Cast of Invisibility undone." });
  expect(concentration(undone.entity)).toBe("hold-person");
  // Magic Missile needs no concentration, so its cast and its undo do not touch the mark.
  expect(cast(start, missile(1)).undo).toEqual({ name: "Magic Missile", concentrate: false, slot: { group: 1, spent: 0 }, use: null });
});
