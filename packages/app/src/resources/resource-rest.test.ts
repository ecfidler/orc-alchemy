// The rests with resources (ORC-471, features-and-traits.md "Rests"): the rest rules of each resource, from their
// start level and never more than the spent count; one row for a shared count; the Dawn field of a dawn rule; and the
// counts that Finish writes.
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { dawnStart, dawnUses, longRest, longRestRows, restKinds, shortRest, shortRestRows, validBack } from "../engine/rest.ts";
import { applyRest } from "../engine/rest-apply.ts";
import type { Sheet } from "../engine/sheet.ts";
import { setSpentCounts, spentCounts } from "../engine/spent.ts";
import { ruleBack, rulesAt } from "./resource-rest.ts";
import { clericPaladin, sheetOf, singleClass } from "./test-characters.ts";

beforeAll(() => loadEngine());

const SORCERY = "resource/sorcerer/sorcery-points";
const BARDIC = "resource/bard/bardic-inspiration";
const SHARED = "shared/channel-divinity";

const spend = (entity: StrictEntity, ...counts: [id: string, spent: number][]) => setSpentCounts(engine(), entity, new Map(counts));
const NONE = { dice: [], arcaneRecovery: new Map() };
/** The resource rows of a rest, as label and change. */
const rows = (list: { key: string; label: string; change: string | null }[]) =>
  list.filter((row) => row.key.startsWith("use ")).map(({ label, change }) => [label, change]);
const short = (entity: StrictEntity) => rows(shortRestRows(shortRest(sheetOf(entity)), NONE));
const long = (entity: StrictEntity) => rows(longRestRows(longRest(sheetOf(entity)), { ate: true }));
const afterRest = (entity: StrictEntity, kind: "short" | "long") => {
  const action = kind === "short" ? { kind, ...NONE } : { kind, ate: true, dawn: true, back: new Map() };
  return spentCounts(applyRest(engine(), entity, sheetOf(entity), action).entity);
};

test("the rules of a rest: its own rules; a long rest with no long rest rule takes the short rest rules", () => {
  const rules = [{ rest: "short" as const, amount: 4 }];
  expect(rulesAt(rules, "short")).toEqual(rules);
  expect(rulesAt(rules, "long")).toEqual(rules);
  expect(rulesAt(rules, "dawn")).toEqual([]);
  expect(rulesAt([...rules, { rest: "long", amount: "all" }], "long")).toEqual([{ rest: "long", amount: "all" }]);
  // All, or the number, and never more than the spent count.
  expect([ruleBack({ rest: "short", amount: "all" }, 7), ruleBack(rules[0], 7), ruleBack(rules[0], 3)]).toEqual([7, 4, 3]);
});

test("a sorcerer 20 gets 4 sorcery points at a short rest and all at a long rest; a sorcerer 19 gets none at a short rest", () => {
  const sorcerer = spend(singleClass("sorcerer", 20, "draconic-bloodline"), [SORCERY, 10]);
  expect(short(sorcerer)).toEqual([["Sorcery Points", "+4"]]);
  expect(long(sorcerer)).toEqual([["Sorcery Points", "+10"]]);
  expect(afterRest(sorcerer, "short")).toEqual(new Map([[SORCERY, 6]]));
  expect(afterRest(sorcerer, "long")).toEqual(new Map());
  // The rule gives back no more than the spent count.
  expect(afterRest(spend(sorcerer, [SORCERY, 3]), "short")).toEqual(new Map());
  const lower = spend(singleClass("sorcerer", 19, "draconic-bloodline"), [SORCERY, 10]);
  expect(short(lower)).toEqual([]);
  expect(afterRest(lower, "short")).toEqual(new Map([[SORCERY, 10]]));
});

test("a bard 4 gets no Bardic Inspiration at a short rest, and all at a long rest; a bard 5 gets all at a short rest", () => {
  const bard4 = spend(singleClass("bard", 4, "college-of-lore"), [BARDIC, 2]);
  expect(short(bard4)).toEqual([]);
  expect(afterRest(bard4, "short")).toEqual(new Map([[BARDIC, 2]]));
  expect(long(bard4)).toEqual([["Bardic Inspiration", "+2"]]);
  const bard5 = spend(singleClass("bard", 5, "college-of-lore"), [BARDIC, 2]);
  expect(short(bard5)).toEqual([["Bardic Inspiration", "+2"]]);
  expect(afterRest(bard5, "short")).toEqual(new Map());
});

test("a resource with only a short rest rule comes back at a long rest", () => {
  const druid = spend(singleClass("druid", 2, "circle-of-the-land"), ["resource/druid/wild-shape", 2]);
  expect(long(druid)).toEqual([["Wild Shape", "+2"]]);
  expect(afterRest(druid, "long")).toEqual(new Map());
});

test("a cleric and paladin sees one Channel Divinity row, by the shared count; the replaced engine features have none", () => {
  const character = spend(clericPaladin(), [SHARED, 2]);
  expect(short(character)).toEqual([["Channel Divinity", "+2"]]);
  expect(long(character)).toEqual([["Channel Divinity", "+2"]]);
  expect(shortRest(sheetOf(character)).uses.map((u) => u.id)).toEqual([SHARED]);
  expect(afterRest(character, "short")).toEqual(new Map());
  expect(afterRest(character, "long")).toEqual(new Map());
  // A stored count of an id that no feature has now (the old engine feature) does not change.
  const old = spend(clericPaladin(), [SHARED, 1], ["class/cleric/Channel Divinity", 1]);
  expect(afterRest(old, "short")).toEqual(new Map([["class/cleric/Channel Divinity", 1]]));
});

/** The sheet of a sorcerer 20 whose Sorcery Points have a dawn rule of 3, as a pack resource could. */
function dawnSheet(spent: number): Sheet {
  const sheet = sheetOf(spend(singleClass("sorcerer", 20, "draconic-bloodline"), [SORCERY, spent]));
  const resources = sheet.resources;
  if (!resources) throw new Error("no resources");
  const withDawn = resources.resources.map((r) => (r.id === SORCERY ? { ...r, rest: [{ rest: "dawn" as const, amount: 3 }] } : r));
  return { ...sheet, resources: { ...resources, resources: withDawn } };
}

test("a resource with a dawn rule has a field in the Dawn list that starts at its number and stops at it", () => {
  const sheet = dawnSheet(10);
  expect(restKinds(sheet)).toEqual(["short", "long", "dawn"]);
  const uses = dawnUses(sheet);
  expect(uses).toEqual([{ id: SORCERY, name: "Sorcery Points", spent: 10, back: 3 }]);
  expect(dawnStart(uses)).toEqual(new Map([[SORCERY, 3]]));
  expect(validBack(uses, new Map([[SORCERY, 9]]))).toEqual(new Map([[SORCERY, 3]]));
  // With no rule for the short rest, the count has no row there.
  expect(shortRest(sheet).uses).toEqual([]);
  // The dawn rule also stops at the spent count, and an unspent count is in the list with nothing to give back.
  expect(dawnUses(dawnSheet(2))[0]?.back).toBe(2);
  expect(dawnUses(dawnSheet(0))[0]?.back).toBe(0);
});
