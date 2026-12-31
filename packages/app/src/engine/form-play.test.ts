// What a creature does in play (ORC-662, docs/design/wild-shape.md "The attacks", "Limited actions and traits" and "Merged
// items"): its attacks as rows, its other actions, its limits, and the changes of the circles and of the items.
import { beforeAll, expect, test } from "vitest";
import { engine2014, type MonsterRecord2014 } from "./engine-2014.ts";
import { formActions, formItemsChange, formSpentChange, withItemMerged } from "./form-play.ts";
import { loadMonsters } from "./monsters.ts";
import { restChange } from "./rest.ts";
import { buildCharacter } from "./test-characters.ts";
import { inForm } from "./test-form.ts";
import { applied } from "./test-play.ts";

beforeAll(() => loadMonsters());

const creature = (key: string, parts: Partial<MonsterRecord2014> = {}) => ({ ...(engine2014().getRecord("monsters", key) as MonsterRecord2014), ...parts });
const actionsOf = (key: string, parts?: Partial<MonsterRecord2014>) => formActions({ creature: creature(key, parts), spent: {} });
const druid = () => buildCharacter([["druid", 5]]);

test("an attack has its printed numbers and the rest of its text", () => {
  const [bite] = actionsOf("wolf").attacks;
  expect(bite).toMatchObject({ entry: { name: "Bite" }, attackBonus: 4, damage: [{ dice: "2d4+2", type: "Piercing" }] });
  expect(bite?.rest).toMatch(/^Reach 5 ft., one target. If the target is a creature, it must succeed on a DC 11 /);
});

test("a second damage follows the first one, and Multiattack is not an attack", () => {
  const { attacks, others } = actionsOf("adult-red-dragon");
  expect(attacks.find(({ entry }) => entry.name === "Bite")?.damage).toEqual([
    { dice: "2d10+8", type: "Piercing" },
    { dice: "2d6", type: "Fire" },
  ]);
  expect(others.map(({ name }) => name)).toContain("Multiattack");
});

test("an attack that cannot be read is under the table with its full text", () => {
  const claws = { name: "Claws", description: "A big swipe." };
  expect(actionsOf("wolf", { actions: [claws] })).toMatchObject({ attacks: [], others: [claws] });
});

test("a limit in the notes has circles, and a limit in the name has none", () => {
  expect(actionsOf("giant-spider").limits).toEqual([{ name: "Web", amount: 1, spent: 0 }]);
  expect(actionsOf("giant-spider", { actions: [{ name: "Web (Recharge 5–6)", description: "It shoots a web." }] }).limits).toEqual([]);
});

test("a spent circle is in the form, and a short rest gives it back", () => {
  const spider = applied(inForm(druid(), "giant-spider"), formSpentChange("Web", 1)).character;
  expect(spider.play?.form?.spent).toEqual({ Web: 1 });
  const rested = applied(spider, restChange({ kind: "short", dice: [], recovered: new Map() })).character;
  expect(rested.play?.form?.spent.Web ?? 0).toBe(0);
});

test("the items of the form change only in a form", () => {
  const wolf = applied(inForm(druid(), "wolf"), formItemsChange(["ring", "shield"])).character;
  expect(wolf.play?.form?.unmerged).toEqual(["ring", "shield"]);
  expect(withItemMerged(wolf.play!, "ring").form?.unmerged).toEqual(["shield"]);
  const none = {};
  expect(withItemMerged(none, "ring")).toBe(none);
});
