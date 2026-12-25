import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { FIRE, fighter as fighter20, inventoryTestHooks, itemSheet, WEB, withStaffAndWand } from "../components/test-inventory.tsx";
import { setUsesByHand } from "../items/item-changes.ts";
import { clericPaladin, singleClass, wizardDruid } from "../resources/test-characters.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import type { Built2014 } from "./engine-2014.ts";
import { setConcentration, setCurrentHitPoints, setDeathSaves, setExhaustion, setHitDiceSpent, setTempHitPoints } from "./play.ts";
import { slotsChange } from "./play-change.ts";
import {
  canPickSlot,
  canSpendDie,
  dawnBack,
  dawnChangesNothing,
  dawnReserve,
  dawnRest,
  dawnStart,
  diceLeft,
  healingOf,
  longRest,
  longRestChangesNothing,
  longRestPicks,
  longRestReserve,
  longRestRows,
  nothingChanges,
  type RestRow,
  restKinds,
  type SpentDie,
  shortRest,
  shortRestPicks,
  shortRestRows,
  signed,
  slotLevelSum,
  withoutOtherPicks,
} from "./rest.ts";
import { type Sheet, sheetOf } from "./sheet.ts";
import type { SlotGroup } from "./spells.ts";
import { setSpentCounts } from "./spent.ts";
import { afterActions, testCharacter, withOldSpent, withSpent } from "./test-play.ts";

beforeAll(() => loadEngine());
inventoryTestHooks();

const read = (file: string): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, file), "utf8"));
/** Cleric 6 / paladin 3 / rogue 1 / wizard 1: 3 d10, 7 d8 and 1 d6, Constitution +1, 91 hit points; Channel Divinity of two classes. */
const multiclass = () => read("../../e2e/cleric-6-paladin-3-rogue-1-wizard-1.strict.json");
/** Wizard 3 / warlock 2: 2 d8 and 3 d6; 4 1st-level and 2 2nd-level slots, and 2 pact slots of the 1st level. */
const wizardWarlock = () => read("../../e2e/wizard-3-warlock-2.strict.json");
/** Wizard 5: 5 d6; slots of the 1st to the 3rd level. */
const wizard5 = () => read("../../../../fixtures/characters/wizard-5.strict.json");
/** Fighter 5: Second Wind and Action Surge, which come back at a rest; 40 of 54 hit points. */
const fighter = () => read("../../../../fixtures/characters/fighter-5.strict.json");

const ARCANE_RECOVERY = "class/wizard/arcane-recovery";
const spendSlots = (entity: StrictEntity, spent: [group: SlotGroup, n: number][]) =>
  afterActions(
    entity,
    spent.map(([group, n]) => slotsChange(group, n)),
  );

/** The sheet of a character with these resources in place of its own ones, for the counts that no SRD character has. */
function sheetWith(entity: StrictEntity, resources: (Pick<Built2014["resources"][number], "id" | "name" | "rest"> & { max: number; spent: number })[]): Sheet {
  const sheet = sheetOf(entity);
  const base = testCharacter().built;
  const [resource] = sheetOf(singleClass("monk", 5, "way-of-the-open-hand")).character?.built.resources ?? [];
  if (!resource) throw new Error("no resource");
  const built = { ...(sheet.character?.built ?? base), resources: resources.map((r) => ({ ...resource, ...r, replaces: [] })) };
  const spent = { ...sheet.character?.play.spent, ...Object.fromEntries(resources.map((r) => [r.id, r.spent])) };
  return { ...sheet, resources: undefined, character: testCharacter({ ...sheet.character?.play, spent }, built) };
}

const NONE = { dice: [], recovered: new Map() };

/** The rows without their keys. */
const plain = (rows: RestRow[]) => rows.map(({ label, change }) => ({ label, change }));

test("the Rest menu has Short rest and Long rest, and Dawn only with one feature or more with Dawn uses", () => {
  expect(restKinds(sheetOf(fighter()))).toEqual(["short", "long"]);
  // Arcane Recovery comes back at dawn, also when it is not spent.
  expect(restKinds(sheetOf(wizard5()))).toEqual(["short", "long", "dawn"]);
});

test("a short rest reads the dice, the healing of a die and the spent uses of the features with the unit short-rest or rest by id", () => {
  const e = engine();
  let entity = setCurrentHitPoints(e, multiclass(), 50);
  entity = setHitDiceSpent(e, entity, new Map([[8, 2]]));
  // A record saved before ORC-467: the shared Channel Divinity count of the cleric (2 uses) and of the paladin (1 use)
  // reads the one count of the old key. The shared count gives one use, and the replaced engine features give none.
  entity = withOldSpent(entity, "orcpub.dnd.e5.units/rest", "Channel Divinity", 2);
  // A use of the group long-rest does not come back.
  entity = withOldSpent(entity, "orcpub.dnd.e5.units/long-rest", "Divine Sense", 1);
  const rest = shortRest(sheetOf(entity));
  expect(rest.uses).toEqual([{ id: "shared/channel-divinity", name: "Channel Divinity", spent: 2, back: 2, most: 2 }]);
  expect(rest.recoveries).toEqual([{ featureId: ARCANE_RECOVERY, name: "Arcane Recovery", limit: 1, slots: [] }]);
  expect(diceLeft(rest, [{ die: 6, roll: 2 }])).toEqual([
    { die: 10, total: 3, left: 3 },
    { die: 8, total: 7, left: 5 },
    { die: 6, total: 1, left: 0 },
  ]);
  expect(healingOf(rest, { die: 8, roll: 5 })).toBe(6);
});

test("Arcane Recovery is not in a short rest when its use is spent, or without the feature", () => {
  const spent = withSpent(wizard5(), ARCANE_RECOVERY, 1);
  expect(shortRest(sheetOf(spent)).recoveries).toEqual([]);
  expect(shortRest(sheetOf(fighter())).recoveries).toEqual([]);
});

test("the picks of Arcane Recovery: the sum of the levels stays at the limit or below, and only spent slots come back", () => {
  const recovery = {
    featureId: ARCANE_RECOVERY,
    name: "Arcane Recovery",
    limit: 3,
    slots: [
      { level: 1, spent: 2 },
      { level: 2, spent: 1 },
      { level: 3, spent: 1 },
    ],
  };
  const picks = (...entries: [number, number][]) => new Map(entries);
  expect(canPickSlot(recovery, picks(), 3)).toBe(true);
  expect(canPickSlot(recovery, picks([2, 1]), 1)).toBe(true);
  expect(canPickSlot(recovery, picks([2, 1]), 2)).toBe(false);
  expect(canPickSlot(recovery, picks([2, 1], [1, 1]), 1)).toBe(false);
  expect(canPickSlot(recovery, picks([1, 2]), 1)).toBe(false);
  expect(canPickSlot(recovery, picks(), 4)).toBe(false);
  expect(slotLevelSum(picks([1, 2], [3, 1]))).toBe(5);
});

test("the user can spend a die while one is left and the hit points after the spent dice are below the maximum", () => {
  // The fighter 5 has 54 hit points and 5 d10.
  const at = (hp: number, spent = 0) => shortRest(sheetOf(setHitDiceSpent(engine(), setCurrentHitPoints(engine(), fighter(), hp), new Map([[10, spent]]))));
  const rolls = (...numbers: number[]): SpentDie[] => numbers.map((roll) => ({ die: 10, roll }));
  expect(canSpendDie(at(20, 3), rolls(1), 10)).toBe(true);
  // No die left.
  expect(canSpendDie(at(20, 3), rolls(1, 1), 10)).toBe(false);
  // Full hit points, from the dice or from the start.
  expect(canSpendDie(at(44), rolls(10), 10)).toBe(false);
  expect(canSpendDie(shortRest(sheetOf(setCurrentHitPoints(engine(), fighter(), null))), [], 10)).toBe(false);
  // A size that the character does not have.
  expect(canSpendDie(at(20), [], 8)).toBe(false);
});

test("the rows of 'This rest will change' are a fixed set; counts have a sign and the hit points an arrow", () => {
  const e = engine();
  let entity = setCurrentHitPoints(e, multiclass(), 50);
  // One use of the shared Channel Divinity count is spent: one row (ORC-471).
  entity = setSpentCounts(e, entity, new Map([["shared/channel-divinity", 1]]));
  entity = spendSlots(entity, [[1, 2]]);
  const r = shortRest(sheetOf(entity));
  expect(plain(shortRestRows(r, NONE))).toEqual([
    { label: "Hit points", change: null },
    { label: "Hit dice (d10)", change: null },
    { label: "Hit dice (d8)", change: null },
    { label: "Hit dice (d6)", change: null },
    { label: "Channel Divinity", change: "+1" },
    { label: "1st-level slots", change: null },
    { label: "Arcane Recovery", change: null },
  ]);
  const picked = shortRestRows(r, {
    dice: [
      { die: 8, roll: 5 },
      { die: 8, roll: 2 },
      { die: 6, roll: 4 },
    ],
    recovered: new Map([[ARCANE_RECOVERY, new Map([[1, 1]])]]),
  });
  expect(plain(picked)).toEqual([
    { label: "Hit points", change: "50 → 64 / 91" },
    { label: "Hit dice (d10)", change: null },
    { label: "Hit dice (d8)", change: "−2" },
    { label: "Hit dice (d6)", change: "−1" },
    { label: "Channel Divinity", change: "+1" },
    { label: "1st-level slots", change: "+1" },
    { label: "Arcane Recovery", change: "−1" },
  ]);
  expect(picked.map((row) => row.label)).toEqual(shortRestRows(r, NONE).map((row) => row.label));
});

test("a rested character has no row, and the pact slots have one row with all of them", () => {
  expect(shortRestRows(shortRest(sheetOf(withSpent(wizard5(), ARCANE_RECOVERY, 1))), NONE)).toEqual([]);
  // Full hit points: no row for the hit points and the dice. The wizard has Arcane Recovery and no spent slot: only its use row.
  const warlock = spendSlots(wizardWarlock(), [["pact", 1]]);
  expect(plain(shortRestRows(shortRest(sheetOf(warlock)), NONE))).toEqual([
    { label: "Pact Magic slots", change: "+1" },
    { label: "Arcane Recovery", change: null },
  ]);
});

test("Natural Recovery of the druid recovers slots as Arcane Recovery does, with its own name", () => {
  const druid = spendSlots(singleClass("druid", 5, "circle-of-the-land"), [
    [1, 2],
    [2, 1],
  ]);
  const rest = shortRest(sheetOf(druid));
  const [recovery] = rest.recoveries;
  expect(recovery).toEqual({
    featureId: "subclass/druid/circle-of-the-land/natural-recovery",
    name: "Natural Recovery",
    limit: 3,
    slots: [
      { level: 1, spent: 2 },
      { level: 2, spent: 1 },
    ],
  });
  const recovered = new Map([[recovery!.featureId, new Map([[2, 1]])]]);
  expect(plain(shortRestRows(rest, { dice: [], recovered }))).toEqual([
    { label: "1st-level slots", change: null },
    { label: "2nd-level slots", change: "+1" },
    { label: "Natural Recovery", change: "−1" },
  ]);
});

test("a wizard with Circle of the Land has both recoveries, and a slot that one gives back is not there for the other", () => {
  const both = spendSlots(wizardDruid(), [[1, 1]]);
  const rest = shortRest(sheetOf(both));
  expect(rest.recoveries.map(({ name }) => name)).toEqual(["Arcane Recovery", "Natural Recovery"]);
  const [arcane, natural] = rest.recoveries;
  const recovered = new Map([[arcane!.featureId, new Map([[1, 1]])]]);
  expect(canPickSlot(withoutOtherPicks(natural!, new Map()), new Map(), 1)).toBe(true);
  expect(canPickSlot(withoutOtherPicks(natural!, recovered), new Map(), 1)).toBe(false);
  expect(plain(shortRestRows(rest, { dice: [], recovered }))).toEqual([
    { label: "1st-level slots", change: "+1" },
    { label: "Arcane Recovery", change: "−1" },
    { label: "Natural Recovery", change: null },
  ]);
});

test("signed counts use the minus sign U+2212", () => {
  expect([signed(2), signed(0), signed(-1)]).toEqual(["+2", "+0", "−1"]);
});

test("two uses with the same name give two rows, each with its own id", () => {
  const back = { name: "Second Wind", max: 1, spent: 1, rest: [{ rest: "short", amount: "all" }] } as const;
  const sheet = sheetWith(fighter(), [
    { id: "other/Second Wind", ...back },
    { id: "class/fighter/second-wind-2", ...back },
  ]);
  const rows = shortRestRows(shortRest(sheet), NONE).filter((row) => row.label === "Second Wind");
  expect(rows.map((row) => row.change)).toEqual(["+1", "+1"]);
  expect(new Set(rows.map((row) => row.key)).size).toBe(2);
  // The keys of a long rest are also unique.
  const long = longRestRows(longRest(sheet), { ate: true });
  expect(new Set(long.map((row) => row.key)).size).toBe(long.length);
});

/** Wizard 3 / warlock 2 after a hard day: each value that a long rest changes, and the values that it must not change. */
function tired() {
  const e = engine();
  let entity = setCurrentHitPoints(e, wizardWarlock(), 3);
  entity = setTempHitPoints(e, entity, 4);
  entity = setDeathSaves(e, entity, { successes: 1, failures: 2 });
  entity = setConcentration(e, entity, "bless");
  entity = setExhaustion(e, entity, 2);
  entity = setHitDiceSpent(
    e,
    entity,
    new Map([
      [8, 1],
      [6, 3],
    ]),
  );
  entity = withSpent(entity, ARCANE_RECOVERY, 1);
  return spendSlots(entity, [
    [1, 2],
    [2, 1],
    ["pact", 2],
  ]);
}

test("a long rest reads each value that it changes, and lists them in a fixed set of rows", () => {
  const resource = (name: string, max: number, spent: number, rest: "short" | "long" | "dawn" | null) => ({
    id: `other/${name}`,
    name,
    max,
    spent,
    rest: rest ? [{ rest, amount: "all" as const }] : [],
  });
  const sheet = sheetWith(tired(), [
    resource("Action Surge", 1, 1, "short"),
    resource("Divine Sense", 3, 1, "long"),
    resource("Bardic Inspiration", 3, 0, "long"),
    resource("Rage of the round", 1, 1, null),
    resource("Wand of Magic Missiles", 7, 3, "dawn"),
  ]);
  const rest = longRest(sheet);
  expect(rest.dawn.map(({ name, spent }) => [name, spent])).toEqual([
    ["Arcane Recovery", 1],
    ["Wand of Magic Missiles", 3],
  ]);
  const rows = (ate: boolean) => longRestRows(rest, { ate }).map(({ label, change }) => [label, change]);
  expect(rows(true)).toEqual([
    ["Hit points", "3 → 29 / 29"],
    ["Temporary hit points", "4 → 0"],
    ["1st-level slots", "+2"],
    ["2nd-level slots", "+1"],
    ["Pact Magic slots", "+2"],
    ["Action Surge", "+1"],
    ["Divine Sense", "+1"],
    ["Hit dice (d8)", "+1"],
    ["Hit dice (d6)", "+1"],
    ["Death saves", "cleared"],
    ["Concentration", "cleared"],
    ["Exhaustion", "2 → 1"],
  ]);
  // "Ate and drank" off: the Exhaustion row stays, with no change.
  expect(rows(false).at(-1)).toEqual(["Exhaustion", null]);
  expect(rows(false).map(([label]) => label)).toEqual(rows(true).map(([label]) => label));
  expect(longRestPicks(rest)).toBe(true);
});

/** A fighter with two uses that come back at dawn: the Wand with 3 of 7 spent, and the Cape with none spent. */
const wandAndCape = () =>
  sheetWith(fighter(), [
    { id: "other/Wand", name: "Wand", max: 7, spent: 3, rest: [{ rest: "dawn", amount: "all" }] },
    { id: "other/Cape", name: "Cape", max: 1, spent: 0, rest: [{ rest: "dawn", amount: "all" }] },
    { id: "other/Boots", name: "Boots", max: 1, spent: 1, rest: [{ rest: "long", amount: "all" }] },
  ]);

test("the Dawn list has each use that comes back at dawn, spent or not; the fields start at the spent count and stop at it", () => {
  const { uses } = dawnRest(wandAndCape());
  expect(uses.map(({ name, spent, most }) => [name, spent, most])).toEqual([
    ["Wand", 3, 3],
    ["Cape", 0, 0],
  ]);
  expect([...dawnStart(uses)]).toEqual([
    ["other/Wand", 3],
    ["other/Cape", 0],
  ]);
});

test("the Dawn dialog: an empty field gives back 0; it changes nothing with no use back; it keeps the line's space only with a spent use", () => {
  const rest = dawnRest(wandAndCape());
  const { uses } = rest;
  const empty = new Map([["other/Wand", null]]);
  expect([...dawnBack(new Map([...empty, ["other/Cape", 1]]))]).toEqual([
    ["other/Wand", 0],
    ["other/Cape", 1],
  ]);
  expect(dawnChangesNothing(rest, dawnStart(uses))).toBe(false);
  expect(dawnChangesNothing(rest, dawnBack(empty))).toBe(true);
  // Cape is not spent, so a number for it gives nothing back.
  expect(dawnChangesNothing(rest, new Map([...dawnBack(empty), ["other/Cape", 1]]))).toBe(true);
  expect(dawnReserve(uses)).toBe(true);
  expect(dawnReserve(uses.filter((u) => u.name === "Cape"))).toBe(false);
  expect(dawnReserve([])).toBe(false);
});

test("a rest that changes nothing says so: a rested long rest, one with its checkboxes off, and a short rest with no picks", () => {
  const e = engine();
  // The fighter has 40 of 54 hit points: full hit points are no value.
  const rested = longRest(sheetOf(setCurrentHitPoints(e, fighter(), null)));
  expect(longRestRows(rested, { ate: true })).toEqual([]);
  expect(longRestChangesNothing(rested, { ate: true, dawn: true, back: new Map() })).toBe(true);
  expect(longRestPicks(rested)).toBe(false);
  // Exhaustion and a spent Dawn use: something changes only with a checkbox on and a number above 0.
  const wizard = longRest(sheetOf(withSpent(setExhaustion(e, setCurrentHitPoints(e, wizard5(), null), 1), ARCANE_RECOVERY, 1)));
  const back = dawnStart(wizard.dawn);
  expect(longRestChangesNothing(wizard, { ate: true, dawn: false, back })).toBe(false);
  expect(longRestChangesNothing(wizard, { ate: false, dawn: true, back })).toBe(false);
  expect(longRestChangesNothing(wizard, { ate: false, dawn: true, back: dawnBack(new Map([[ARCANE_RECOVERY, null]])) })).toBe(true);
  expect(longRestChangesNothing(wizard, { ate: false, dawn: false, back })).toBe(true);
  // The dialog keeps the space of the line only when the picks can take the rest to nothing and back.
  expect(longRestReserve(wizard)).toBe(true);
  expect(longRestReserve(rested)).toBe(false);
  // The hit points always come back, so the line is never needed.
  expect(longRestReserve(longRest(sheetOf(setExhaustion(e, setCurrentHitPoints(e, wizard5(), 10), 1))))).toBe(false);
  // A short rest with only rows that wait for a pick.
  const short = shortRestRows(shortRest(sheetOf(setCurrentHitPoints(e, fighter(), 10))), NONE);
  expect(short.length).toBeGreaterThan(0);
  expect(nothingChanges(short)).toBe(true);
  expect(shortRestPicks(shortRest(sheetOf(setCurrentHitPoints(e, fighter(), 10))))).toBe(true);
  // Channel Divinity always comes back, so the line is never needed.
  expect(shortRestPicks(shortRest(sheetOf(withSpent(setCurrentHitPoints(e, multiclass(), 10), "shared/channel-divinity", 1))))).toBe(false);
});

test("the Long rest row Hit points goes to the maximum after the rest: 'Ate and drank' from level 4 to 3 shows the full maximum (ORC-323)", () => {
  const e = engine();
  const full = sheetOf(wizard5()).maxHitPoints;
  const half = Math.floor(full / 2);
  const row = (rest: ReturnType<typeof longRest>, ate: boolean) => longRestRows(rest, { ate }).find((r) => r.key === "hit points")?.change;
  // At level 4 with full hit points, the sheet shows the halved maximum.
  const four = longRest(sheetOf(setExhaustion(e, wizard5(), 4)));
  expect(row(four, true)).toBe(`${half} → ${full} / ${full}`);
  // "Ate and drank" off: the row stays, with no change.
  expect(row(four, false)).toBeNull();
  expect(longRestRows(four, { ate: false }).map((r) => r.key)).toEqual(longRestRows(four, { ate: true }).map((r) => r.key));
  // From level 5 to 4, the maximum stays halved.
  const five = longRest(sheetOf(setCurrentHitPoints(e, setExhaustion(e, wizard5(), 5), 3)));
  expect(row(five, true)).toBe(`3 → ${half} / ${half}`);
  expect(row(five, false)).toBe(`3 → ${half} / ${half}`);
});

test("at 0 hit points a long rest has no note and no block: the usual rows, and the rest heals to the maximum and clears the death saves", () => {
  const e = engine();
  const max = sheetOf(fighter()).maxHitPoints;
  for (const failures of [2, 3]) {
    const rest = longRest(sheetOf(setDeathSaves(e, setCurrentHitPoints(e, fighter(), 0), { successes: 1, failures })));
    // The same set of rows as a rest at 1 hit point with the same death saves: 0 hit points add no row.
    const atOne = longRest(sheetOf(setDeathSaves(e, setCurrentHitPoints(e, fighter(), 1), { successes: 1, failures })));
    expect(longRestRows(rest, { ate: true }).map((row) => row.key)).toEqual(longRestRows(atOne, { ate: true }).map((row) => row.key));
    expect(plain(longRestRows(rest, { ate: true }))).toEqual([
      { label: "Hit points", change: `0 → ${max} / ${max}` },
      { label: "Death saves", change: "cleared" },
    ]);
    // Nothing stops the rest: it changes something, with no checkbox to pick.
    expect(longRestChangesNothing(rest, { ate: true, dawn: true, back: new Map() })).toBe(false);
    expect([longRestPicks(rest), longRestReserve(rest)]).toEqual([false, false]);
  }
});

test("the Dawn list has the uses of the items; the Dawn field of an item starts at the highest roll (ORC-563)", () => {
  const entity = withStaffAndWand([FIRE, 9], [WEB, 2]);
  const dawnOnly = setUsesByHand(engine(), entity, "magic-weapons/staff-of-fire", {
    uses: { amount: 10, recharge: "dawn", recover: "1d6 + 1" },
    consumable: undefined,
  });
  const { uses } = dawnRest(itemSheet(dawnOnly));
  expect(uses.map(({ name, spent, back, most, roll }) => [name, spent, back, most, roll])).toEqual([
    ["Staff Of Fire", 9, 7, 9, "1d6 + 1"],
    ["Wand Of Web", 2, 2, 2, "1d6 + 1"],
  ]);
  expect(longRest(itemSheet(dawnOnly)).dawn).toEqual(uses);
  // A Dawn use is not a row of the long rest.
  expect(longRest(itemSheet(dawnOnly)).uses.map((use) => use.id)).not.toContain(FIRE);
});

test("a roll of an item that gives back 0 keeps its Dawn field while a use is spent, and has the row 'No change' at a rest (ORC-563)", () => {
  const byHand = (recharge: string, spent = 3) =>
    itemSheet(
      setUsesByHand(engine(), withStaffAndWand([FIRE, spent]), "magic-weapons/staff-of-fire", {
        uses: { amount: 10, recharge, recover: "1d4 − 4" },
        consumable: undefined,
      }),
    );
  const staff = (sheet: Sheet) => {
    const rest = dawnRest(sheet);
    return { ...rest, uses: rest.uses.filter(({ id }) => id === FIRE) };
  };
  const zero = staff(byHand("dawn"));
  expect(dawnReserve(zero.uses)).toBe(true);
  expect(dawnChangesNothing(zero, dawnStart(zero.uses))).toBe(true);
  expect(dawnChangesNothing(zero, new Map([[FIRE, 1]]))).toBe(false);
  expect(dawnReserve(staff(byHand("dawn", 0)).uses)).toBe(false);
  expect(longRestReserve(longRest(byHand("dawn")))).toBe(true);
  expect(longRestRows(longRest(byHand("long-rest")), { ate: true })).toContainEqual({ key: `use ${FIRE}`, label: "Staff Of Fire", change: null });
});

test("the Rest menu has Dawn when only an item has Dawn uses, spent or not (ORC-563)", () => {
  expect(restKinds(sheetOf(fighter20()))).toEqual(["short", "long"]);
  expect(restKinds(itemSheet(withStaffAndWand()))).toEqual(["short", "long", "dawn"]);
});

// The resources (ORC-471, features-and-traits.md "Rests").

/** The rows of the uses of a rest, as label and change. */
const useRows = (rows: RestRow[]) => rows.filter((row) => row.key.startsWith("use ")).map(({ label, change }) => [label, change]);

test("a resource has the row of its rule at each rest: a sorcerer 20 gets 4 sorcery points at a short rest and all at a long rest", () => {
  const sheet = (level: number) => sheetOf(withSpent(singleClass("sorcerer", level, "draconic-bloodline"), "resource/sorcerer/sorcery-points", 10));
  expect(useRows(shortRestRows(shortRest(sheet(20)), NONE))).toEqual([["Sorcery Points", "+4"]]);
  expect(useRows(longRestRows(longRest(sheet(20)), { ate: true }))).toEqual([["Sorcery Points", "+10"]]);
  expect(useRows(shortRestRows(shortRest(sheet(19)), NONE))).toEqual([]);
});

test("a cleric and paladin sees one Channel Divinity row, by the shared count", () => {
  const sheet = sheetOf(withSpent(clericPaladin(), "shared/channel-divinity", 2));
  expect(useRows(shortRestRows(shortRest(sheet), NONE))).toEqual([["Channel Divinity", "+2"]]);
  expect(useRows(longRestRows(longRest(sheet), { ate: true }))).toEqual([["Channel Divinity", "+2"]]);
});

test("a resource with a dawn rule has a field in the Dawn list that starts at its number and stops at it", () => {
  const dawn = (spent: number) => sheetWith(fighter(), [{ id: "other/Points", name: "Points", max: 20, spent, rest: [{ rest: "dawn", amount: 3 }] }]);
  expect(restKinds(dawn(10))).toEqual(["short", "long", "dawn"]);
  expect(dawnRest(dawn(10)).uses).toEqual([{ id: "other/Points", name: "Points", spent: 10, back: 3, most: 3 }]);
  expect([dawn(2), dawn(0)].map((sheet) => dawnRest(sheet).uses[0]?.back)).toEqual([2, 0]);
});
