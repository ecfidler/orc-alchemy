import { beforeAll, expect, test } from "vitest";
import { optionsOf, type PlayedEntity } from "./character-2014.ts";
import { loadEngine } from "./engine.ts";
import { engine2014, type StoredPlay } from "./engine-2014.ts";
import { dawnRest, dawnStart, type RestAction, restChange } from "./rest.ts";
import { sheetOf } from "./sheet.ts";
import { strictCharacter } from "./test-characters.ts";
import { applied, spendSlots, withPlay, withSpent } from "./test-play.ts";

beforeAll(() => loadEngine());

/** Cleric 6 / paladin 3 / rogue 1 / wizard 1: 3 d10, 7 d8 and 1 d6, Constitution +1, 91 hit points. */
const multiclass = () => strictCharacter("cleric-6-paladin-3-rogue-1-wizard-1");
/** Wizard 3 / warlock 2: Constitution +1, 29 hit points; 2 d8 and 3 d6; 4 1st-level and 2 2nd-level slots, and 2 pact slots. */
const wizardWarlock = () => strictCharacter("wizard-3-warlock-2");

const applyRest = (character: PlayedEntity, action: RestAction) => applied(character, restChange(action));
type DawnBack = Extract<RestAction, { kind: "dawn" }>["back"];
const ARCANE_RECOVERY = "class/wizard/arcane-recovery";
const DIVINE_SENSE = "class/paladin/divine-sense";
const CHANNEL_DIVINITY = "shared/channel-divinity";
const shortRest = (character: PlayedEntity, dice: { die: number; roll: number }[], picks: [number, number][] = []) =>
  applyRest(character, { kind: "short", dice, recovered: new Map([[ARCANE_RECOVERY, new Map(picks)]]) });

test("a short rest spends the dice, heals by the Heal rule, gives back the uses of short-rest and rest, and writes the whole play state at once", () => {
  const start = multiclass();
  const hurt = withPlay(start, { currentHp: 50, deathSaves: { successes: 1, failures: 0 }, tempHp: 3, hitDiceSpent: { d8: 1 } });
  const used = spendSlots(withSpent(hurt, [CHANNEL_DIVINITY, 2], [DIVINE_SENSE, 1]), [1, 2], [2, 1]);
  const result = shortRest(
    used,
    [
      { die: 8, roll: 5 },
      { die: 10, roll: 7 },
    ],
    [[1, 1]],
  );
  expect(result.status).toBe("Short rest finished.");
  // The whole character: the rest changes only the play state.
  const expected = withPlay(start, {
    currentHp: 64,
    tempHp: 3,
    hitDiceSpent: { d10: 1, d8: 2 },
    spent: { [DIVINE_SENSE]: 1, [ARCANE_RECOVERY]: 1 },
    slotsSpent: { regular: { 1: 1, 2: 1 }, pact: 0 },
  });
  expect(result.character).toEqual(expected);
});

test("a long rest gives back the uses of the features by their unit; a Dawn use and the count of an id that no feature has stay", () => {
  const used = withSpent(multiclass(), [CHANNEL_DIVINITY, 1], [DIVINE_SENSE, 2], [ARCANE_RECOVERY, 1]);
  expect(longRest(used, true, false).character).toEqual(withSpent(multiclass(), [ARCANE_RECOVERY, 1]));
  // A short rest gives back no use of the day.
  const dawnOnly = withSpent(multiclass(), [ARCANE_RECOVERY, 1]);
  expect(shortRest(dawnOnly, []).character).toEqual(dawnOnly);
  // The count of an id that no feature has now stays.
  const gone = withSpent(multiclass(), ["class/gone/old-feature", 2], [CHANNEL_DIVINITY, 2], [DIVINE_SENSE, 1], ["class/barbarian/rage", 1]);
  expect(longRest(gone, true, true).character).toEqual(withSpent(multiclass(), ["class/gone/old-feature", 2], ["class/barbarian/rage", 1]));
});

test("the pact slots come back; Arcane Recovery gives back the picked slots and spends its use; the dice stop at full hit points", () => {
  const start = wizardWarlock();
  const used = spendSlots(withPlay(start, { currentHp: 20 }), [1, 3], [2, 2], ["pact", 2]);
  // Each d6 roll of 6 heals 7: 20 + 7 = 27, then the second die stops at the maximum of 29, so the d8 is past full hit points and is not spent.
  const result = shortRest(
    used,
    [
      { die: 6, roll: 6 },
      { die: 6, roll: 6 },
      { die: 8, roll: 1 },
    ],
    [[2, 1]],
  );
  // Full hit points are no number.
  expect(result.character).toEqual(
    withPlay(start, { currentHp: null, hitDiceSpent: { d6: 2 }, spent: { [ARCANE_RECOVERY]: 1 }, slotsSpent: { regular: { 1: 3, 2: 1 }, pact: 0 } }),
  );
});

test("picks that the rules do not allow change nothing: slot levels above the limit, a slot that is not spent, a used Arcane Recovery", () => {
  const start = spendSlots(wizardWarlock(), [1, 1]);
  // Limit 2: one 2nd-level slot is not spent, so it is not a pick; two 1st-level slots are more than the spent one.
  const result = shortRest(
    start,
    [],
    [
      [2, 1],
      [1, 2],
    ],
  );
  expect(result.character).toEqual(withSpent(spendSlots(start, [1, 0]), [ARCANE_RECOVERY, 1]));
  const used = withSpent(start, [ARCANE_RECOVERY, 1]);
  expect(shortRest(used, [], [[1, 1]]).character).toEqual(used);
});

test("a rest that changes nothing keeps the play state as it is", () => {
  const start = multiclass();
  const result = shortRest(start, [{ die: 10, roll: 5 }]);
  expect(result).toEqual({ character: start, status: "Short rest finished." });
  expect(result.character.play).toBe(start.play);
});

test("a short rest keeps the conditions, Unconscious among them, and the concentration mark (ORC-322)", () => {
  const start = withPlay(multiclass(), { conditions: ["poisoned", "restrained", "unconscious"], concentration: "bless" });
  expect(shortRest(start, [])).toEqual({ character: start, status: "Short rest finished." });
});

/**
 * The play state that no rest changes: inspiration, the conditions, and the spent counts of ids that no feature has
 * now, such as a round, minute or hour use of a feature that the character had.
 */
const untouched = (character: PlayedEntity) =>
  withSpent(
    withPlay(character, { inspiration: true, conditions: ["poisoned", "prone"] }),
    ...["round", "minute", "hour"].map((unit): [string, number] => [`other/A ${unit} use`, 1]),
  );

/** Wizard 3 / warlock 2 after a hard day, with the play state that no rest changes. */
function tired() {
  const used = withPlay(untouched(wizardWarlock()), {
    currentHp: 3,
    tempHp: 4,
    deathSaves: { successes: 1, failures: 2 },
    concentration: "bless",
    exhaustion: 2,
    // 1 of 2 d8 and 3 of 3 d6 spent: half of 5 is 2, so the d8 and one d6 come back.
    hitDiceSpent: { d8: 1, d6: 3 },
  });
  return spendSlots(withSpent(used, [ARCANE_RECOVERY, 1]), [1, 2], [2, 1], ["pact", 2]);
}

const longRest = (character: PlayedEntity, ate: boolean, dawn: boolean, back?: DawnBack) =>
  applyRest(character, { kind: "long", ate, dawn, back: back ?? dawnStart(dawnRest(sheetOf(character)).uses) });

test("a long rest writes each change at once and keeps inspiration, the conditions and the round, minute and hour uses", () => {
  const result = longRest(tired(), true, true);
  expect(result.status).toBe("Long rest finished.");
  // The whole character: full hit points, no temporary hit points, death saves, concentration or spent slots; two d6
  // spent; exhaustion 1; the uses of short-rest, rest, long-rest and day back.
  expect(result.character).toEqual(withPlay(untouched(wizardWarlock()), { hitDiceSpent: { d6: 2 }, exhaustion: 1 }));
});

test("a long rest with 'Ate and drank' off keeps the exhaustion level; with 'Dawn came during the rest' off, the Dawn uses stay spent", () => {
  const expected = withSpent(withPlay(untouched(wizardWarlock()), { hitDiceSpent: { d6: 2 }, exhaustion: 2 }), [ARCANE_RECOVERY, 1]);
  expect(longRest(tired(), false, false).character).toEqual(expected);
});

test("the hit dice of a long rest: half the total, at least 1, the largest die first; a long rest at level 1 gives back the one die", () => {
  // All 5 dice spent: 2 come back, both d8.
  const spent = withPlay(wizardWarlock(), { hitDiceSpent: { d8: 2, d6: 3 } });
  expect(longRest(spent, true, true).character).toEqual(withPlay(wizardWarlock(), { hitDiceSpent: { d6: 3 } }));
  const wizard1 = withPlay(strictCharacter("wizard-1"), { currentHp: null });
  expect(longRest(withPlay(wizard1, { hitDiceSpent: { d6: 1 } }), true, true).character).toEqual(wizard1);
});

test("the Dawn dialog gives back the numbers of its fields, up to the spent count, and nothing else", () => {
  const start = tired();
  const [arcane] = dawnRest(sheetOf(start)).uses;
  const dawn = (back: DawnBack) => applyRest(start, { kind: "dawn", back });
  expect(dawn(new Map([[arcane?.id ?? "", 5]]))).toEqual({ character: withSpent(start, [ARCANE_RECOVERY, 0]), status: "Dawn recharge finished." });
  // 0 back changes nothing.
  expect(dawn(new Map([[arcane?.id ?? "", 0]])).character).toEqual(start);
  // A long rest with Dawn and 0 in the field keeps the Dawn use spent.
  expect(longRest(tired(), true, true, new Map([[arcane?.id ?? "", 0]])).character).toEqual(
    withSpent(withPlay(untouched(wizardWarlock()), { hitDiceSpent: { d6: 2 }, exhaustion: 1 }), [ARCANE_RECOVERY, 1]),
  );
});

test("a long rest and a Dawn that change nothing keep the play state as it is", () => {
  const start = untouched(wizardWarlock());
  expect(longRest(start, true, true)).toEqual({ character: start, status: "Long rest finished." });
  expect(applyRest(start, { kind: "dawn", back: new Map() })).toEqual({ character: start, status: "Dawn recharge finished." });
});

test("a long rest at exhaustion level 4: with 'Ate and drank' the hit points go to full; without it, to the halved maximum as a number (ORC-323)", () => {
  const half = Math.floor(sheetOf(wizardWarlock()).maxHitPoints / 2);
  const start = withPlay(wizardWarlock(), { exhaustion: 4, currentHp: 3 });
  expect(longRest(start, true, false).character).toEqual(withPlay(wizardWarlock(), { exhaustion: 3 }));
  const halved = longRest(start, false, false).character;
  expect(halved).toEqual(withPlay(wizardWarlock(), { exhaustion: 4, currentHp: half }));
  // The halved maximum is a number in the play state: it does not come back when the level goes down.
  expect(sheetOf(withPlay(halved, { exhaustion: 3 })).currentHitPoints).toBe(half);
});

test("no rest changes inspiration: a short rest, a long rest and a Dawn keep it set, and keep it off (ORC-324)", () => {
  for (const inspiration of [true, false]) {
    const start = withPlay(tired(), { inspiration });
    const rests = [
      applyRest(start, { kind: "short", dice: [{ die: 8, roll: 5 }], recovered: new Map() }),
      longRest(start, true, true),
      applyRest(start, { kind: "dawn", back: dawnStart(dawnRest(sheetOf(start)).uses) }),
    ];
    expect(rests.map((rest) => rest.character.play.inspiration)).toEqual([inspiration, inspiration, inspiration]);
  }
});

// The uses of items.

const FIRE = "item/magic-weapons/staff-of-fire";
const WEB = "item/other-magic-items/wand-of-web";

/** fighter-20 with a Staff of Fire and a Wand of Web, and these spent counts. `uses` are the uses that the user set on the staff. */
function withStaffAndWand(spent: StoredPlay["spent"], uses?: { recharge: string; recover: number | string }): PlayedEntity {
  const { select, setValue, NEW_PLAY } = engine2014();
  const { entity } = strictCharacter("fighter-20");
  const staff = select(entity, ["magic-weapons"], "staff-of-fire", optionsOf(), { quantity: 1, equipped: false });
  const held = select(staff, ["other-magic-items"], "wand-of-web", optionsOf(), { quantity: 1, equipped: false });
  const facts = { "magic-weapons/staff-of-fire": { uses: { amount: 10, ...uses } } } as NonNullable<typeof held.values>["itemFacts"];
  return { entity: uses ? setValue(held, "itemFacts", facts) : held, play: { ...NEW_PLAY, spent } };
}

/** The spent counts after a rest. */
const spentAfter = (character: PlayedEntity, action: RestAction) => applyRest(character, action).character.play.spent;

test("Dawn gives back the numbers of the items: a roll above its highest result too and up to the spent count, a number up to its number (ORC-563)", () => {
  const back = new Map([
    [FIRE, 8],
    [WEB, 99],
  ]);
  for (const [recover, left] of [
    ["1d3", 2],
    [3, 7],
  ] as const) {
    const character = withStaffAndWand({ [FIRE]: 10, [WEB]: 7 }, { recharge: "dawn", recover });
    expect(dawnStart(dawnRest(sheetOf(character)).uses).get(FIRE)).toBe(3);
    expect(spentAfter(character, { kind: "dawn", back })).toEqual({ [FIRE]: left });
  }
});

test("a long rest with Dawn off changes no Dawn item; with it on, the numbers come back (ORC-563)", () => {
  const character = withStaffAndWand({ [FIRE]: 7, [WEB]: 2 });
  const back = new Map([
    [FIRE, 5],
    [WEB, 2],
  ]);
  expect(spentAfter(character, { kind: "long", ate: true, dawn: false, back })).toEqual({ [FIRE]: 7, [WEB]: 2 });
  expect(spentAfter(character, { kind: "long", ate: true, dawn: true, back })).toEqual({ [FIRE]: 2 });
});

test("a short rest and a long rest give back the item uses of their recharge, with the highest result of a roll (ORC-563)", () => {
  const byHand = (recharge: string) => withStaffAndWand({ [FIRE]: 9 }, { recharge, recover: "1d6" });
  const short = { kind: "short", dice: [], recovered: new Map() } as const;
  const long = { kind: "long", ate: true, dawn: true, back: new Map() } as const;
  expect(spentAfter(byHand("short-rest"), short)).toEqual({ [FIRE]: 3 });
  expect(spentAfter(byHand("short-rest"), long)).toEqual({ [FIRE]: 3 });
  expect(spentAfter(byHand("long-rest"), short)).toEqual({ [FIRE]: 9 });
  expect(spentAfter(byHand("long-rest"), long)).toEqual({ [FIRE]: 3 });
  expect(spentAfter(byHand("7 days"), long)).toEqual({ [FIRE]: 9 });
});

test("the stored count of a removed item does not change (ORC-563)", () => {
  const removed = "item/other-magic-items/wand-of-fear";
  const gone = { [removed]: 4, [`${removed}/fear`]: 1 };
  const character = withStaffAndWand({ ...gone, [WEB]: 2 });
  const back = new Map([
    [WEB, 2],
    [removed, 4],
  ]);
  // Only the count of the Wand of Web goes.
  expect(spentAfter(character, { kind: "dawn", back })).toEqual(gone);
  expect(spentAfter(character, { kind: "long", ate: true, dawn: true, back })).toEqual(gone);
});
