// The resources on the sheet (ORC-469, features-and-traits.md, "The resource control", "The All tab" and "Spent uses
// move to the id"): the entries of the section Resources, the spent counts, the old count, the tag and the toast.
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { setFeatureUsesSpent } from "../engine/play.ts";
import { setFeatureSpent } from "../engine/spent.ts";
import { costStatus, optionResource, resourceEntries, restTag, sheetSpentFeatures } from "./sheet-resources.ts";
import { clericPaladin, monk20, sheetOf, singleClass } from "./test-characters.ts";

beforeAll(() => loadEngine());

const VALUES = "~:orcpub.entity.strict/values";
const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
const SHARED = "shared/channel-divinity";
const KI = "resource/monk/ki";

/** The write of a cost button or of the resource count, as routes.tsx makes it. */
const write = (entity: StrictEntity, id: string, spent: number) => setFeatureSpent(engine(), entity, sheetSpentFeatures(sheetOf(entity)), id, spent);

test("a monk 20 has one Ki entry with 20 ki points, and its count changes by the id of the resource", () => {
  let entity = monk20();
  const sheet = sheetOf(entity);
  const [entry, ...rest] = resourceEntries(sheet);
  expect(rest).toEqual([]);
  expect([entry.resource.name, entry.count.id, entry.count.amount, entry.spent, entry.resource.unit.many]).toEqual(["Ki", KI, 20, 0, "ki points"]);
  expect(restTag(entry.resource.rest)).toEqual(["Short rest"]);
  const flurry = sheet.resources?.features.bonusActions.find((f) => f.name === "Flurry of Blows");
  expect(flurry && optionResource(flurry, sheet.resources)?.id).toBe(KI);
  entity = write(entity, KI, 3);
  entity = write(entity, KI, 4);
  expect(sheetOf(entity).resources?.spent[KI]).toBe(4);
  expect(valuesOf(entity)["~:orc-alchemy.play/spent"]).toEqual({ [KI]: 4 });
});

test("a cleric 6 / paladin 4 has one Channel Divinity entry, with the shared count and the text of the cleric", () => {
  const sheet = sheetOf(clericPaladin());
  const entries = resourceEntries(sheet);
  const cleric = sheet.resources?.resources.find((r) => r.classKey === "cleric");
  expect(entries.map((e) => [e.resource.name, e.count.id, e.count.amount])).toEqual([["Channel Divinity", SHARED, 2]]);
  expect(entries[0].resource.text).toBe(cleric?.text);
  // Both classes' options spend from the shared count.
  const options = Object.values(sheet.resources?.features ?? {})
    .flat()
    .filter((f) => f.group?.kind === "resource");
  expect(new Set(options.map((f) => optionResource(f, sheet.resources)?.count.id))).toEqual(new Set([SHARED]));
  expect(options.map((f) => f.source.kind === "class" && f.source.key)).toEqual(expect.arrayContaining(["cleric", "paladin"]));
});

test("the order of the section Resources is the order of the class tabs: the highest class level first", () => {
  // A bard 3 / monk 5 shows Ki first, the monk being the higher class.
  const e = engine();
  let entity = singleClass("bard", 3, "college-of-lore");
  entity = e.addClass(entity, "monk") as StrictEntity;
  for (let n = 2; n <= 5; n++) entity = e.addLevel(entity, "monk") as StrictEntity;
  expect(resourceEntries(sheetOf(entity)).map((entry) => entry.resource.name)).toEqual(["Ki", "Bardic Inspiration"]);
  // A character with no resource has no entry.
  expect(resourceEntries(sheetOf(singleClass("fighter", 5, "champion")))).toEqual([]);
});

test("a record saved before ORC-467 reads the old count of the replaced feature; the first write moves it to the shared id", () => {
  const old = setFeatureUsesSpent(engine(), clericPaladin(), "orcpub.dnd.e5.units/rest", "Channel Divinity", 1);
  const before = JSON.stringify(old);
  expect(sheetOf(old).resources?.spent[SHARED]).toBe(1);
  // Opening the sheet writes nothing.
  expect(JSON.stringify(old)).toBe(before);
  // A cost button of 1 spends from the old count: 2 spent, under the shared id only, and the old key goes.
  const moved = write(old, SHARED, 2);
  const values = valuesOf(moved);
  expect(values["~:orc-alchemy.play/spent"]).toEqual({ [SHARED]: 2 });
  expect(values["~:orc-alchemy.play/uses-spent"]).toBeUndefined();
  expect(sheetOf(moved).resources?.spent[SHARED]).toBe(2);
  // The move of a write of another count keeps the old count under the shared id.
  const other = setFeatureSpent(engine(), old, sheetSpentFeatures(sheetOf(old)), "class/paladin/Divine Sense", 1);
  expect(valuesOf(other)["~:orc-alchemy.play/spent"]).toEqual({ [SHARED]: 1, "class/paladin/Divine Sense": 1 });
});

test("the tag shows the rest rules in effect, short rest first, with a number when the rule is not all", () => {
  expect(
    restTag([
      { rest: "long", amount: "all" },
      { rest: "short", amount: 4, from: 20 },
    ]),
  ).toEqual(["Short rest (4)", "Long rest"]);
  expect(restTag([])).toBeUndefined();
  // Sorcerous Restoration starts at level 20: a sorcerer 19 shows only the long rest.
  const tags = [19, 20].map((level) => {
    const sheet = sheetOf(singleClass("sorcerer", level, "draconic-bloodline"));
    return restTag(sheet.resources?.resources[0].rest ?? []);
  });
  expect(tags).toEqual([["Long rest"], ["Short rest (4)", "Long rest"]]);
});

test("the text of the status toast after a cost button", () => {
  const ki = { one: "ki point", many: "ki points" };
  expect(costStatus("Flurry of Blows", 1, ki, 5)).toBe("Flurry of Blows: 1 ki point spent, 5 left.");
  expect(costStatus("Quivering Palm", 3, ki, 0)).toBe("Quivering Palm: 3 ki points spent, 0 left.");
  expect(costStatus("Wild Shape", 1, { one: "use", many: "uses" }, "unlimited")).toBe("Wild Shape: 1 use spent.");
});
