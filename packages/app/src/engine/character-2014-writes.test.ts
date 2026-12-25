// Tests of what an action leaves alone in the stored entity (character-2014.ts, ORC-543): a value that the read caps or
// converts stays, unless the action changes it.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { setUsesByHand } from "../items/item-changes.ts";
import { characterOf, moveOldUses } from "./character-2014.ts";
import { conditionsChange } from "./conditions.ts";
import { strictValues, tag } from "./content.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { hitDiceChange } from "./hit-dice.ts";
import { hitPointsChange } from "./hit-points.ts";
import { type PlayAction, slotsChange, usesChange } from "./play-change.ts";
import { restChange } from "./rest.ts";
import { sheetOf } from "./sheet.ts";
import { spentCounts } from "./spent.ts";
import { afterActions, playOf, withStored } from "./test-play.ts";

const readText = (name: string) => readFileSync(join(import.meta.dirname, "../../../../fixtures/characters", `${name}.strict.json`), "utf8");
const strictOf = (name: string): StrictEntity => JSON.parse(readText(name));

const HIT_POINTS = "orcpub.dnd.e5.character/current-hit-points";
const EXHAUSTION = "orc-alchemy.play/exhaustion";
const SPENT = "orc-alchemy.play/spent";
const HIT_DICE = "orc-alchemy.play/hit-dice-spent";
const SLOTS = "orcpub.dnd.e5.spells/slots-used";
const slots = (level: number, ...positions: number[]) => ({ [`~:orcpub.dnd.e5.spells/slots-${level}`]: { "~#set": positions } });

/** The value of a key of the record. */
const storedValue = (entity: StrictEntity, key: string) => strictValues(entity)[tag(key)];
const changedBy = (entity: StrictEntity, ...actions: PlayAction[]) => afterActions(entity, actions) as StrictEntity;
/** The entity with stored values, by their keys. */
const having = (entity: StrictEntity, values: Record<string, unknown>) =>
  Object.entries(values).reduce((next, [key, value]) => withStored(next, key, value) as StrictEntity, entity);

const exhaustion = (level: number): PlayAction => conditionsChange({ kind: "exhaustion", level });
const LONG_REST: PlayAction = restChange({ kind: "long", ate: true, dawn: true, back: new Map() });

beforeAll(() => loadEngine());

describe("the hit points of a character with a missing class", () => {
  /** A Fighter 3 and Wizard 2 whose wizard, or each class, is in a pack that is off. */
  const partial = () => JSON.parse(readText("fighter-3-wizard-2").replaceAll("~:wizard", "~:gone")) as StrictEntity;
  const none = () => JSON.parse(readText("fighter-3-wizard-2").replaceAll("~:wizard", "~:gone").replaceAll("~:fighter", "~:lost")) as StrictEntity;
  const maxOf = (entity: StrictEntity) => characterOf(entity).built.maxHitPoints;
  const stored = (entity: StrictEntity, ...actions: PlayAction[]) => storedValue(changedBy(entity, ...actions), HIT_POINTS);

  test("an exhaustion change writes them only when it halves the maximum", () => {
    const max = maxOf(partial());
    const half = Math.floor(max / 2);
    const above = having(partial(), { [HIT_POINTS]: max + 7 });
    expect([1, 3, 4].map((level) => stored(above, exhaustion(level)))).toEqual([max + 7, max + 7, half]);
    expect(stored(having(above, { [EXHAUSTION]: 1 }), exhaustion(0))).toBe(max + 7);
    expect(stored(above, exhaustion(4), exhaustion(3))).toBe(half);
    expect(stored(partial(), exhaustion(1))).toBeUndefined();
    expect(stored(having(partial(), { [HIT_POINTS]: 3 }), exhaustion(4))).toBe(3);
  });

  test("damage and healing write the number, also at the maximum of the other classes", () => {
    const max = maxOf(partial());
    const above = having(partial(), { [HIT_POINTS]: max + 7 });
    expect(stored(above, hitPointsChange({ kind: "damage", amount: 5 }))).toBe(max - 5);
    expect(stored(above, hitPointsChange({ kind: "heal", amount: 5 }))).toBe(max + 7);
    expect(stored(above, hitPointsChange({ kind: "damage", amount: 5 }), hitPointsChange({ kind: "heal", amount: 9 }))).toBe(max);
  });

  test("a long rest gives the maximum as a number, and leaves a higher one", () => {
    const max = maxOf(partial());
    expect(stored(having(partial(), { [HIT_POINTS]: 3 }), LONG_REST)).toBe(max);
    expect(stored(having(partial(), { [HIT_POINTS]: max + 7 }), LONG_REST)).toBe(max + 7);
  });

  test("with no class at all, no action changes them, nor the concentration and the death saves", () => {
    const entity = having(none(), { [HIT_POINTS]: 35, "orc-alchemy.play/concentration": "~:bless" });
    expect(maxOf(entity)).toBe(0);
    const actions: PlayAction[] = [
      exhaustion(1),
      hitPointsChange({ kind: "damage", amount: 5 }),
      hitPointsChange({ kind: "heal", amount: 5 }),
      hitPointsChange({ kind: "set", amount: 5 }),
    ];
    for (const action of [...actions, LONG_REST]) expect(stored(entity, action)).toBe(35);
    for (const action of actions)
      expect(playOf(changedBy(entity, action))).toMatchObject({ concentration: "bless", deathSaves: { successes: 0, failures: 0 } });
  });
});

describe("the hit points of a character whose maximum went down in the builder", () => {
  const above = () => having(strictOf("fighter-20"), { [HIT_POINTS]: 999 });
  const half = () => Math.floor(characterOf(above()).built.maxHitPoints / 2);

  test("stay at an exhaustion change that does not halve the maximum", () => {
    expect(storedValue(changedBy(above(), exhaustion(1), exhaustion(3)), HIT_POINTS)).toBe(999);
  });

  test("are the halved maximum from level 4, and stay there when the level goes down", () => {
    expect(storedValue(changedBy(above(), exhaustion(4)), HIT_POINTS)).toBe(half());
    const atFour = having(above(), { [EXHAUSTION]: 4 });
    expect(storedValue(changedBy(atFour, exhaustion(5)), HIT_POINTS)).toBe(999);
    expect(storedValue(changedBy(atFour, exhaustion(3)), HIT_POINTS)).toBe(half());
    expect(storedValue(changedBy(having(strictOf("fighter-20"), { [EXHAUSTION]: 4 }), exhaustion(3)), HIT_POINTS)).toBe(half());
  });
});

describe("a stored count above its amount", () => {
  const SECOND_WIND = "class/fighter/second-wind";
  const SURGE = "class/fighter/action-surge";
  const fighter = () => having(strictOf("fighter-11"), { [SPENT]: { [SECOND_WIND]: 3 }, [HIT_DICE]: { "~i10": 2, "~i6": 1 } });

  test("stays when another count changes, and goes when its own count comes back", () => {
    const spent = changedBy(fighter(), usesChange(SURGE, 1));
    expect(Object.fromEntries(spentCounts(spent))).toEqual({ [SECOND_WIND]: 3, [SURGE]: 1 });
    expect(Object.fromEntries(spentCounts(changedBy(spent, usesChange(SECOND_WIND, 0))))).toEqual({ [SURGE]: 1 });
  });

  test("stays for the hit dice of a class that is gone", () => {
    expect(storedValue(changedBy(fighter(), hitDiceChange({ kind: "regain", die: 10 })), HIT_DICE)).toEqual({ "~i10": 1, "~i6": 1 });
  });

  test("stays for the slots of a level that does not change", () => {
    const wizard = having(strictOf("wizard-5"), { [SLOTS]: { ...slots(1, 0, 5), ...slots(9, 0) } });
    expect(storedValue(changedBy(wizard, slotsChange(2, 1)), SLOTS)).toEqual({ ...slots(1, 0, 5), ...slots(2, 0), ...slots(9, 0) });
    expect(storedValue(changedBy(wizard, slotsChange(1, 2)), SLOTS)).toEqual({ ...slots(1, 0, 1), ...slots(9, 0) });
    // A long rest gives back every slot, also one that the character does not have now.
    expect(storedValue(changedBy(wizard, LONG_REST), SLOTS)).toBeUndefined();
    expect(changedBy(strictOf("wizard-5"), LONG_REST)).toEqual(strictOf("wizard-5"));
  });
});

describe("the uses set by hand on an item that the SRD 5.1 does not have", () => {
  const DRIFTGLOBE = "other-magic-items/driftglobe";
  const ID = `item/${DRIFTGLOBE}`;
  const withGlobe = () => {
    const held = engine().addInventoryItem(strictOf("fighter-11"), "other-magic-items", "driftglobe") as StrictEntity;
    return setUsesByHand(engine(), held, DRIFTGLOBE, { uses: { amount: 3, recharge: "dawn" } });
  };
  const spentIn = (entity: StrictEntity) => Object.fromEntries(spentCounts(entity));

  test("a click spends one under the id of the item in the record, and gives it back", () => {
    const spent = changedBy(withGlobe(), usesChange(ID, 2));
    expect(spentIn(spent)).toEqual({ [ID]: 2 });
    expect(playOf(spent).spent).toEqual({ "item/custom/driftglobe": 2 });
    expect(spentIn(changedBy(spent, usesChange(ID, 1)))).toEqual({ [ID]: 1 });
    expect(spentIn(changedBy(spent, usesChange(ID, 0)))).toEqual({});
  });

  test("another count leaves it, and a rest gives it back", () => {
    const spent = changedBy(withGlobe(), usesChange(ID, 2), usesChange("class/fighter/action-surge", 1));
    expect(spentIn(spent)).toEqual({ [ID]: 2, "class/fighter/action-surge": 1 });
    expect(sheetOf(spent).character!.play.spent["item/custom/driftglobe"]).toBe(2);
    expect(spentIn(changedBy(spent, restChange({ kind: "dawn", back: new Map([["item/custom/driftglobe", 2]]) })))).toEqual({
      "class/fighter/action-surge": 1,
    });
  });

  test("an import moves the uses of the old app to the id of the item in the record", () => {
    const old = having(withGlobe(), {
      "orcpub.dnd.e5.character/features-used": { "~:orcpub.dnd.e5.units/day": { "~#set": ["Driftglobe Emanation (daylight)-0"] } },
    });
    expect(spentIn(moveOldUses(engine(), old))).toEqual({ [ID]: 1 });
  });
});
