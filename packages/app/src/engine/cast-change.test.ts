import { beforeAll, expect, test } from "vitest";
import { paladin5, paladinWarlock } from "../resources/test-characters.ts";
import { type CastAction, castChange, slotCostChange } from "./cast.ts";
import type { PlayedEntity } from "./character-2014.ts";
import { loadEngine2014 } from "./engine-2014.ts";
import { undoChange } from "./play-change.ts";
import { sheetOf } from "./sheet.ts";
import { allFeatures } from "./sheet-features.ts";
import type { SlotGroup } from "./spells.ts";
import { strictCharacter } from "./test-characters.ts";
import { applied, playOf, spendSlots, withPlay, withSpent } from "./test-play.ts";

beforeAll(() => loadEngine2014());

/** Wizard 3 / warlock 2: 4 1st-level and 2 2nd-level slots, and 2 pact slots of the 1st level. */
const wizardWarlock = () => strictCharacter("wizard-3-warlock-2");
/** Life cleric 9, who knows Guidance. */
const cleric = () => strictCharacter("life-cleric-9");
/** Warlock 20: 4 pact slots of the 5th level, Mystic Arcanum with 4 uses, and Thief of Five Fates (Bane) and Sign of Ill Omen (Bestow Curse). */
const warlock = () => strictCharacter("warlock-20");

const cast = (character: PlayedEntity, action: CastAction) => applied(character, castChange(action));
const spend = (character: PlayedEntity, group: SlotGroup, n: number) => spendSlots(character, [group, n]);
/** The character with this spell as its concentration mark. */
const marked = (character: PlayedEntity, spell: string | null) => withPlay(character, { concentration: spell });

const missile = (group: SlotGroup): CastAction => ({ kind: "slot", key: "magic-missile", name: "Magic Missile", level: 1, group, concentration: false });

test("a cast spends one slot of its group and writes the whole record as one value", () => {
  const start = spend(wizardWarlock(), 1, 1);
  const result = cast(start, missile(1));
  expect(result.status).toBe("Cast Magic Missile. 1st-level slots −1 (2 left).");
  expect(result.character).toEqual(spend(start, 1, 2));
});

test("a cast at a higher level spends that level, and a pact cast spends a pact slot, apart from the other slots of its level", () => {
  const start = wizardWarlock();
  const higher = cast(start, missile(2));
  expect(higher.status).toBe("Cast Magic Missile at 2nd level. 2nd-level slots −1 (1 left).");
  expect(higher.character).toEqual(spend(start, 2, 1));
  const pact = cast(start, missile("pact"));
  expect(pact.status).toBe("Cast Magic Missile. Pact slots −1 (1 left).");
  expect(pact.character).toEqual(spend(start, "pact", 1));
  expect(sheetOf(pact.character).spellcasting?.slots.find((s) => s.level === 1)?.spent).toBe(0);
});

test("a cast with no slot left in its group, or with a group that cannot cast the spell, changes nothing", () => {
  const start = spend(wizardWarlock(), 2, 2);
  expect(cast(start, missile(2))).toEqual({ character: start, status: "" });
  expect(cast(start, missile(5))).toEqual({ character: start, status: "" });
  // The pact slots are of the 1st level, so they cannot cast a 2nd-level spell.
  const web: CastAction = { kind: "slot", key: "web", name: "Web", level: 2, group: "pact", concentration: true };
  expect(cast(start, web)).toEqual({ character: start, status: "" });
  // A spell that the character does not know.
  expect(cast(wizardWarlock(), { ...web, key: "hold-person", group: 2 })).toEqual({ character: wizardWarlock(), status: "" });
});

test("a spell that needs concentration sets the mark with the slot, in one write; it replaces the mark of another spell", () => {
  const start = marked(wizardWarlock(), "hold-person");
  const action: CastAction = { kind: "slot", key: "web", name: "Web", level: 2, group: 2, concentration: true };
  const result = cast(start, action);
  expect(result.status).toBe("Cast Web. 2nd-level slots −1 (1 left).");
  expect(result.character).toEqual(marked(spend(start, 2, 1), "web"));
  expect(result.character.play.concentration).toBe("web");
});

const guidance: CastAction = { kind: "concentrate", key: "guidance", name: "Guidance" };

test("the Concentrate button only sets the mark", () => {
  const start = cleric();
  expect(cast(start, guidance)).toEqual({
    character: marked(start, "guidance"),
    status: "Concentrating on Guidance.",
    undo: { text: "Concentration on Guidance undone.", play: playOf(start) },
  });
});

test("a race spell spends its own use and no slot, also for a caster with slots (ORC-494)", () => {
  const darkness: CastAction = {
    ...suggestion,
    key: "darkness",
    name: "Darkness",
    level: 2,
    feature: "innate/tiefling/darkness",
    label: "Tiefling",
    concentration: true,
  };
  const start = warlock();
  const once = cast(start, darkness);
  expect(once.status).toBe("Cast Darkness. Tiefling −1 (0 left).");
  expect(once.character).toEqual(marked(withSpent(start, ["innate/tiefling/darkness", 1]), "darkness"));
  expect(cast(once.character, darkness)).toEqual({ character: once.character, status: "" });
  // No slot can cast it.
  expect(cast(start, { kind: "slot", key: "darkness", name: "Darkness", level: 2, group: "pact", concentration: true })).toEqual({
    character: start,
    status: "",
  });
});

// A spell with its own uses (ORC-321).

const ARCANUM = "class/warlock/mystic-arcanum-spell-level-6/mass-suggestion";
const FATES = "class/warlock/invocation/thief-of-five-fates";
const suggestion: Extract<CastAction, { kind: "uses" }> = {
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
/** The spent count that the sheet shows for the feature or the spell with this id. */
const spentOn = (character: PlayedEntity, id: string) => {
  const { features, spellcasting } = sheetOf(character);
  const ofSpells = spellcasting?.byLevel.flatMap(({ spells }) => spells.flatMap(({ uses }) => uses ?? [])).find((uses) => uses.id === id);
  return (allFeatures(features).find((feature) => feature.id === id)?.uses ?? ofSpells)?.spent;
};

test("a Mystic Arcanum spell spends its one use, which the sheet shows; a second cast changes nothing", () => {
  const start = warlock();
  const once = cast(start, suggestion);
  expect(once.status).toBe("Cast Mass Suggestion. Mystic Arcanum −1 (0 left).");
  expect(once.character).toEqual(withSpent(start, [ARCANUM, 1]));
  expect(spentOn(once.character, ARCANUM)).toBe(1);
  // No slot is spent.
  expect(sheetOf(once.character).spellcasting?.pact?.spent).toBe(0);
  expect(cast(once.character, suggestion)).toEqual({ character: once.character, status: "" });
});

test("an invocation spell spends the use of its invocation and a pact slot, and sets the concentration mark, in one record", () => {
  const start = warlock();
  const result = cast(start, bane);
  expect(result.status).toBe("Cast Bane at 5th level. Thief of Five Fates −1 (0 left), Pact slots −1 (3 left).");
  const expected = marked(spend(withSpent(start, [FATES, 1]), "pact", 1), "bane");
  expect(result.character).toEqual(expected);
  expect(spentOn(result.character, FATES)).toBe(1);
  expect(sheetOf(result.character).spellcasting?.pact?.spent).toBe(1);
});

test("a cast with no use left, with no pact slot left, or with a feature that the sheet does not have changes nothing", () => {
  const spentUse = withSpent(warlock(), [FATES, 1]);
  expect(cast(spentUse, bane)).toEqual({ character: spentUse, status: "" });
  const allArcanum = withSpent(warlock(), [ARCANUM, 1]);
  expect(cast(allArcanum, suggestion)).toEqual({ character: allArcanum, status: "" });
  // No pact slot left: the use is not spent either.
  const noSlot = spend(warlock(), "pact", 4);
  expect(cast(noSlot, bane)).toEqual({ character: noSlot, status: "" });
  const start = warlock();
  expect(cast(start, { ...suggestion, feature: "class/warlock/fey-step" })).toEqual({ character: start, status: "" });
});

// A slot cost (ORC-470, features-and-traits.md "A slot cost"): the slot write of a cast, with its own status text.

const smite = (character: PlayedEntity, slot: SlotGroup) => applied(character, slotCostChange({ name: "Divine Smite", slot }));

test("a slot cost spends one slot of the level with the write of a cast, and says what is left", () => {
  const start = paladin5();
  const result = smite(start, 2);
  expect(result.status).toBe("Divine Smite: 2nd-level slot spent, 1 left.");
  expect(result.character).toEqual(spend(start, 2, 1));
  expect(sheetOf(result.character).spellcasting?.slots).toEqual([
    { level: 1, count: 4, spent: 0 },
    { level: 2, count: 2, spent: 1 },
  ]);
  // It sets no concentration mark. With no slot of the level left, it changes nothing.
  expect(result.character.play.concentration).toBeNull();
  const none = smite(spend(start, 2, 2), 2);
  expect(none).toEqual({ character: spend(start, 2, 2), status: "" });
});

test("a slot cost with a pact slot spends a pact slot apart from the other slots", () => {
  const start = paladinWarlock();
  const result = smite(start, "pact");
  expect(result.status).toBe("Divine Smite: pact slot (3rd) spent, 1 left.");
  expect(result.character).toEqual(spend(start, "pact", 1));
  // A character with no slots of a level has no slot of it to spend.
  expect(smite(start, 3)).toEqual({ character: start, status: "" });
});

// The Undo button of the toast of a cast (ORC-502): it writes back what the cast changed, as one sheet change.

/** Casts, then undoes the cast on the record after it: the record and the status text after the undo. */
function castAndUndo(start: PlayedEntity, action: CastAction) {
  const result = cast(start, action);
  expect(result.undo).toBeDefined();
  if (!result.undo) throw new Error("no undo");
  return applied(result.character, undoChange(result.undo));
}

test("the undo of a cast with a slot gives back the slot of its group, an other slot or a pact slot", () => {
  const start = spend(spend(wizardWarlock(), 1, 1), "pact", 1);
  expect(castAndUndo(start, missile(1))).toEqual({ character: spend(start, 1, 1), status: "Cast of Magic Missile undone." });
  expect(castAndUndo(start, missile(2))).toEqual({ character: spend(start, 2, 0), status: "Cast of Magic Missile undone." });
  expect(castAndUndo(start, missile("pact"))).toEqual({ character: spend(start, "pact", 1), status: "Cast of Magic Missile undone." });
});

test("the undo of a cast with a use gives back the use, and with an invocation spell also the pact slot and the old mark", () => {
  expect(castAndUndo(warlock(), suggestion)).toEqual({ character: warlock(), status: "Cast of Mass Suggestion undone." });
  const hexed = marked(spend(withSpent(warlock(), [FATES, 0]), "pact", 2), "hex");
  expect(castAndUndo(hexed, bane)).toEqual({
    character: marked(spend(withSpent(warlock(), [FATES, 0]), "pact", 2), "hex"),
    status: "Cast of Bane undone.",
  });
});

test("the undo of the Concentrate button sets the old mark again, or no mark", () => {
  expect(castAndUndo(marked(cleric(), "bless"), guidance)).toEqual({
    character: marked(cleric(), "bless"),
    status: "Concentration on Guidance undone.",
  });
  expect(castAndUndo(cleric(), guidance)).toEqual({ character: marked(cleric(), null), status: "Concentration on Guidance undone." });
});

test("the undo of a cast that ended another concentration gives back the slot and the old mark; a cast without concentration keeps the mark", () => {
  const start = marked(wizardWarlock(), "hold-person");
  const web: CastAction = { kind: "slot", key: "web", name: "Web", level: 2, group: 2, concentration: true };
  const undone = castAndUndo(start, web);
  expect(undone).toEqual({ character: spend(start, 2, 0), status: "Cast of Web undone." });
  expect(undone.character.play.concentration).toBe("hold-person");
  // Magic Missile needs no concentration, so its cast and its undo do not touch the mark.
  expect(cast(start, missile(1)).character.play.concentration).toBe("hold-person");
  expect(castAndUndo(start, missile(1)).character).toEqual(start);
});
