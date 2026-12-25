// Tests of what an action leaves alone in the stored play state (character-2014.ts, ORC-543): a value that the read caps
// stays, unless the action changes it.
import { beforeAll, describe, expect, test } from "vitest";
import { characterOf, type SavedCharacter } from "./character-2014.ts";
import { conditionsChange } from "./conditions.ts";
import { loadEngine } from "./engine.ts";
import { engine2014, type StoredPlay } from "./engine-2014.ts";
import { hitDiceChange } from "./hit-dice.ts";
import { hitPointsChange } from "./hit-points.ts";
import { inspirationChange, type PlayAction, slotsChange, usesChange } from "./play-change.ts";
import { restChange } from "./rest.ts";
import { sameJson } from "./same-json.ts";
import { fromStrict, strictCharacter, strictEntity, withOldValues } from "./test-characters.ts";
import { afterActions, playOf, withPlay } from "./test-play.ts";

const having = withPlay;

/** What the actions change in the stored play state: each changed part. The entity stays the same object. */
function changes(character: SavedCharacter, ...actions: PlayAction[]): Partial<StoredPlay> {
  const { entity, play } = afterActions(character, actions);
  expect(entity).toBe(character.entity);
  return Object.fromEntries(Object.entries(play).filter(([key, part]) => !sameJson(part, character.play[key as keyof StoredPlay])));
}

/** A character of a fixture with keys changed in its text, as with packs that are off. */
const renamed = (name: string, ...names: [from: string, to: string][]) =>
  fromStrict(JSON.parse(names.reduce((text, [from, to]) => text.replaceAll(from, to), JSON.stringify(strictEntity(name)))));

const exhaustion = (level: number): PlayAction => conditionsChange({ kind: "exhaustion", level });
const damage = (amount: number): PlayAction => hitPointsChange({ kind: "damage", amount });
const heal = (amount: number): PlayAction => hitPointsChange({ kind: "heal", amount });
const setTo = (amount: number): PlayAction => hitPointsChange({ kind: "set", amount });
const SURGE_ID = "class/fighter/action-surge";
const LONG_REST: PlayAction = restChange({ kind: "long", ate: true, dawn: true, back: new Map() });

beforeAll(() => loadEngine());

describe("the hit points of a character with a missing class", () => {
  /** A Fighter 3 and Wizard 2 whose wizard, or each class, is in a pack that is off. */
  const partial = () => renamed("fighter-3-wizard-2", ["~:wizard", "~:gone"]);
  const none = () => renamed("fighter-3-wizard-2", ["~:wizard", "~:gone"], ["~:fighter", "~:lost"]);
  const maxOf = (character: SavedCharacter) => characterOf(character).built.maxHitPoints;

  test("an exhaustion change writes them only when it halves the maximum", () => {
    const max = maxOf(partial());
    const half = Math.floor(max / 2);
    const above = having(partial(), { currentHp: max + 7 });
    expect(changes(above, exhaustion(1))).toEqual({ exhaustion: 1 });
    expect(changes(above, exhaustion(3))).toEqual({ exhaustion: 3 });
    expect(changes(above, exhaustion(4))).toEqual({ exhaustion: 4, currentHp: half });
    expect(changes(having(above, { exhaustion: 1 }), exhaustion(0))).toEqual({ exhaustion: 0 });
    expect(changes(above, exhaustion(4), exhaustion(3))).toEqual({ exhaustion: 3, currentHp: half });
    expect(changes(partial(), exhaustion(1))).toEqual({ exhaustion: 1 });
    expect(changes(having(partial(), { currentHp: 3 }), exhaustion(4))).toEqual({ exhaustion: 4 });
  });

  test("damage and healing write the number, also at the maximum of the other classes", () => {
    const max = maxOf(partial());
    const above = having(partial(), { currentHp: max + 7 });
    expect(changes(above, damage(5))).toEqual({ currentHp: max - 5 });
    expect(changes(above, heal(5))).toEqual({});
    expect(changes(above, damage(5), heal(9))).toEqual({ currentHp: max });
  });

  test("a long rest gives the maximum as a number, and leaves a higher one", () => {
    const max = maxOf(partial());
    expect(changes(having(partial(), { currentHp: 3 }), LONG_REST)).toEqual({ currentHp: max });
    expect(changes(having(partial(), { currentHp: max + 7 }), LONG_REST)).toEqual({});
  });

  test("with no class at all, no action changes them, nor the death saves; only a long rest ends the concentration", () => {
    const entity = having(none(), { currentHp: 35, concentration: "bless" });
    expect(maxOf(entity)).toBe(0);
    expect(changes(entity, exhaustion(1))).toEqual({ exhaustion: 1 });
    for (const action of [damage(5), heal(5), setTo(5)]) expect(changes(entity, action)).toEqual({});
    expect(changes(entity, LONG_REST)).toEqual({ concentration: null });
  });
});

describe("the hit points of a character whose maximum went down in the builder", () => {
  const above = () => having(strictCharacter("fighter-20"), { currentHp: 999 });
  const half = () => Math.floor(characterOf(above()).built.maxHitPoints / 2);

  test("stay at an exhaustion change that does not halve the maximum", () => {
    expect(changes(above(), exhaustion(1), exhaustion(3))).toEqual({ exhaustion: 3 });
  });

  test("are the halved maximum from level 4, and stay there when the level goes down", () => {
    expect(changes(above(), exhaustion(4))).toEqual({ exhaustion: 4, currentHp: half() });
    const atFour = having(above(), { exhaustion: 4 });
    expect(changes(atFour, exhaustion(5))).toEqual({ exhaustion: 5 });
    expect(changes(atFour, exhaustion(3))).toEqual({ exhaustion: 3, currentHp: half() });
    expect(changes(having(strictCharacter("fighter-20"), { exhaustion: 4 }), exhaustion(3))).toEqual({ exhaustion: 3, currentHp: half() });
  });

  test("are full after an action that sets them to the maximum", () => {
    for (const action of [heal(1), setTo(999), LONG_REST]) expect(changes(above(), action)).toEqual({ currentHp: null });
    expect(changes(above(), inspirationChange(true))).toEqual({ inspiration: true });
  });

  test("a missing background does not change the maximum, so full hit points stay full", () => {
    const entity = renamed("fighter-11", ['"~:acolyte"', '"~:gone"']);
    expect(characterOf(entity).unresolved.map(({ kind }) => kind)).toContain("background");
    expect(changes(entity, damage(5), heal(5))).toEqual({});
  });
});

describe("a stored count above its amount", () => {
  const SECOND_WIND = "class/fighter/second-wind";
  const SURGE = "class/fighter/action-surge";
  const fighter = () => having(strictCharacter("fighter-11"), { spent: { [SECOND_WIND]: 3 }, hitDiceSpent: { d10: 2, d6: 1 } });

  test("stays when another count changes, and goes when its own count comes back", () => {
    expect(changes(fighter(), usesChange(SURGE, 1))).toEqual({ spent: { [SECOND_WIND]: 3, [SURGE]: 1 } });
    expect(changes(fighter(), usesChange(SURGE, 1), usesChange(SECOND_WIND, 0))).toEqual({ spent: { [SURGE]: 1 } });
  });

  test("stays for the hit dice of a class that is gone", () => {
    expect(changes(fighter(), hitDiceChange({ kind: "regain", die: 10 }))).toEqual({ hitDiceSpent: { d10: 1, d6: 1 } });
  });

  test("stays for the slots of a level that does not change", () => {
    const wizard = having(strictCharacter("wizard-5"), { slotsSpent: { regular: { 1: 6, 9: 1 }, pact: 0 } });
    expect(changes(wizard, slotsChange(2, 1))).toEqual({ slotsSpent: { regular: { 1: 6, 2: 1, 9: 1 }, pact: 0 } });
    expect(changes(wizard, slotsChange(1, 2))).toEqual({ slotsSpent: { regular: { 1: 2, 9: 1 }, pact: 0 } });
    // A long rest gives back every slot, also one that the character does not have now.
    expect(changes(wizard, LONG_REST)).toEqual({ slotsSpent: { regular: {}, pact: 0 } });
    expect(changes(strictCharacter("wizard-5"), LONG_REST)).toEqual({});
  });
});

describe("the uses set by hand on an item that the SRD 5.1 does not have", () => {
  const ID = "item/custom/driftglobe";
  const FACTS = { "other-magic-items/driftglobe": { "~:uses": { "~:amount": 3, "~:recharge": "~:dawn" } } };
  const HELD = { "~:orcpub.entity.strict/key": "~:other-magic-items", "~:orcpub.entity.strict/options": [{ "~:orcpub.entity.strict/key": "~:driftglobe" }] };
  /** An old record that holds a driftglobe with uses, and these stored values. */
  const oldGlobe = (values: Record<string, unknown> = {}) => {
    const strict = withOldValues(strictEntity("fighter-11"), { "orc-alchemy.items/facts": FACTS, ...values });
    const SELECTIONS = "~:orcpub.entity.strict/selections";
    return fromStrict({ ...strict, [SELECTIONS]: [...(strict[SELECTIONS] as object[]), HELD] });
  };

  test("the item is a custom item with its uses, and a click spends one and gives it back", () => {
    const globe = oldGlobe();
    expect(globe.entity.values?.customItems).toMatchObject([{ id: "driftglobe", name: "Driftglobe" }]);
    expect(changes(globe, usesChange(ID, 2))).toEqual({ spent: { [ID]: 2 } });
    expect(changes(globe, usesChange(ID, 2), usesChange(ID, 0))).toEqual({});
  });

  test("the spent count of the old record moves to the id of the custom item", () => {
    const spent = oldGlobe({ "orc-alchemy.play/spent": { "item/other-magic-items/driftglobe": 2 } });
    expect(spent.play.spent).toEqual({ [ID]: 2 });
    expect(playOf(spent).spent).toEqual({ [ID]: 2 });
    expect(changes(spent, usesChange(SURGE_ID, 1), restChange({ kind: "dawn", back: new Map([[ID, 2]]) }))).toEqual({ spent: { [SURGE_ID]: 1 } });
  });

  test("the closed entries and the organization of the old record name the custom item", () => {
    const OLD_ID = "item/other-magic-items/driftglobe";
    const { entity } = oldGlobe({
      "orc-alchemy.sheet/closed": [OLD_ID, "class/fighter/second-wind"],
      "orc-alchemy.sheet/organization": { "~:orders": { race: [`${OLD_ID}/wish`] } },
    });
    expect(entity.values?.other).toEqual({
      "orc-alchemy.sheet/closed": [ID, "class/fighter/second-wind"],
      "orc-alchemy.sheet/organization": { orders: { race: [`${ID}/wish`] } },
    });
  });
});

test("an action on a new character changes only its part", () => {
  const character = { entity: engine2014().emptyCharacter(), play: engine2014().NEW_PLAY };
  expect(changes(character, inspirationChange(true))).toEqual({ inspiration: true });
});
