// Wild Shape as a source of a form (docs/design/wild-shape.md "The limits of a druid", "A form that the character cannot
// take yet", "The cost", "Why Transform is disabled", "The start of a form" and "Undo of a form").
import { beforeAll, expect, test } from "vitest";
import { characterOf, type SavedCharacter } from "../engine/character-2014.ts";
import { engine2014, type MonsterRecord2014 } from "../engine/engine-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { undoChange } from "../engine/play-change.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { inForm } from "../engine/test-form.ts";
import { applied, withPlay, withSpent } from "../engine/test-play.ts";
import { WILD_SHAPE_ID } from "./circle.ts";
import { transformRefusal } from "./source.ts";
import { wildShapeChange, wildShapeOf, wildShapeSource } from "./wild-shape.ts";

beforeAll(() => loadMonsters());

const srd = (key: string) => engine2014().getRecord("monsters", key) as MonsterRecord2014;
const druid = (level: number) => buildCharacter([["druid", level]]);
const shapeOf = (character: SavedCharacter) => wildShapeOf(characterOf(character))!;
const sourceOf = (character: SavedCharacter) => wildShapeSource(shapeOf(character));
const transform = (character: SavedCharacter, key: string, unmerged: string[] = []) => applied(character, wildShapeChange({ creature: srd(key), unmerged }));

test("the highest challenge rating of the limits is the one of the resource at each druid level", () => {
  for (let level = 2; level <= 20; level++) {
    const { boxes, unmet } = sourceOf(druid(level));
    const [, highest] = boxes.find(([label]) => label === "Max CR")!;
    expect(unmet(srd("polar-bear"))).toContain(`You do not meet the requirements for CR 2. Your highest is CR ${highest}.`);
  }
});

test("the header has the limit, the uses and the values of the resource, and no limit at druid level 8", () => {
  expect(sourceOf(druid(2)).line).toBe("Druid 2 · No flying or swimming speed");
  expect(sourceOf(druid(8)).line).toBe("Druid 8");
  expect(sourceOf(druid(20)).boxes).toEqual([
    ["Uses", "Unlimited"],
    ["Max CR", "1"],
    ["Duration", "10 hours"],
  ]);
});

test("a druid 5 has the line and the duration of its level, and a druid 5 and fighter 3 has the limit of the druid level", () => {
  expect(sourceOf(druid(5)).line).toBe("Druid 5 · No flying speed");
  expect(sourceOf(druid(5)).boxes).toContainEqual(["Duration", "2 hours"]);
  const multiclass = sourceOf(
    buildCharacter([
      ["fighter", 3],
      ["druid", 5],
    ]),
  );
  expect(multiclass.line).toBe("Druid 5 · No flying speed");
  expect(multiclass.boxes).toContainEqual(["Max CR", "1/2"]);
});

test("a character with no Wild Shape has none, and a Transform changes nothing", () => {
  const fighter = buildCharacter([["fighter", 3]]);
  expect(wildShapeOf(characterOf(fighter))).toBeNull();
  expect(wildShapeOf(characterOf(druid(1)))).toBeNull();
  expect(transform(fighter, "wolf")).toEqual({ character: fighter, status: "" });
});

test("each limit that a creature is past has its line, and a creature with no challenge rating is not past one", () => {
  const { unmet, allowedLater, gives } = sourceOf(druid(2));
  expect(unmet(srd("wolf"))).toEqual([]);
  expect(unmet(srd("brown-bear"))).toEqual(["You do not meet the requirements for CR 1. Your highest is CR 1/4."]);
  expect(unmet(srd("owl"))).toEqual(["You do not meet the requirements for flying speed. Allowed from druid level 8."]);
  expect(unmet(srd("reef-shark"))).toEqual([
    "You do not meet the requirements for CR 1/2. Your highest is CR 1/4.",
    "You do not meet the requirements for swimming speed. Allowed from druid level 4.",
  ]);
  expect(unmet({ ...srd("polar-bear"), absent: ["challenge"], speed: "40 ft." })).toEqual([]);
  expect(sourceOf(druid(8)).unmet(srd("polar-bear"))).toEqual(["You do not meet the requirements for CR 2. Your highest is CR 1."]);
  expect([srd("brown-bear"), srd("polar-bear")].map(allowedLater)).toEqual([true, false]);
  expect([srd("wolf"), srd("adult-red-dragon"), srd("swarm-of-bats"), { ...srd("wolf"), absent: ["type" as const] }].map(gives)).toEqual([
    true,
    false,
    false,
    false,
  ]);
});

test("the cost names the uses that are left, and a druid 20 has unlimited uses", () => {
  expect(sourceOf(druid(5)).cost("wolf", srd("wolf"))).toEqual({ line: "Spends Wild Shape (2 of 2 left).", refusal: null });
  expect(sourceOf(withSpent(druid(5), [WILD_SHAPE_ID, 2])).cost("wolf", srd("wolf")).refusal).toBe(
    "No uses of Wild Shape left. They come back after a short or long rest.",
  );
  expect(sourceOf(druid(20)).cost("wolf", srd("wolf"))).toEqual({ line: "Your uses of Wild Shape are unlimited.", refusal: null });
});

test("the first reason that applies says why Transform is disabled", () => {
  const cost = { line: "", refusal: "No uses." };
  const paid = { line: "", refusal: null };
  expect(transformRefusal({ atZero: true, cost, inContent: false, seen: false })).toBe("You cannot transform at 0 hit points.");
  expect(transformRefusal({ atZero: false, cost, inContent: false, seen: false })).toBe("No uses.");
  expect(transformRefusal({ atZero: false, cost: paid, inContent: false, seen: false })).toBe("This creature is not in your content.");
  expect(transformRefusal({ atZero: false, cost: paid, inContent: true, seen: false })).toBe("Check this form as seen first.");
  expect(transformRefusal({ atZero: false, cost: paid, inContent: true, seen: true })).toBeNull();
});

test("a Transform spends a use and starts the form with full hit points, and the undo puts back the play state from before", () => {
  const start = withPlay(druid(5), { currentHp: 7, tempHp: 3, concentration: "barkskin" });
  const { character, status, undo } = transform(start, "wolf", ["weapons/quarterstaff"]);
  expect(status).toBe("Transformed: Wolf. Wild Shape −1 (1 left).");
  const { play } = characterOf(character);
  expect(play.spent).toEqual({ [WILD_SHAPE_ID]: 1 });
  expect(play.form).toMatchObject({ source: "wild-shape", unmerged: ["weapons/quarterstaff"], currentHp: null });
  expect(engine2014().formHitPoints(play.form!, 0)).toEqual({ current: 11, max: 11 });
  expect(applied(character, undoChange(undo!))).toEqual({ character: start, status: "Wild Shape undone." });
});

test("Wild Shape again spends a use and gives full hit points, and with no use left it changes nothing", () => {
  const first = transform(withPlay(druid(5), { currentHp: 7 }), "wolf").character;
  const hurt = withPlay(first, { form: { ...first.play.form!, currentHp: 2 } });
  const second = transform(hurt, "wolf");
  expect(second.status).toBe("Transformed: Wolf. Wild Shape −1 (0 left).");
  expect(second.character.play).toMatchObject({ currentHp: 7, form: { currentHp: null } });
  // The undo gives the old form its hit points back.
  expect(applied(second.character, undoChange(second.undo!)).character).toEqual(hurt);
  expect(transform(second.character, "cat")).toEqual({ character: second.character, status: "" });
});

test("Wild Shape in the form of an own spell ends the concentration on that spell", () => {
  const own = withPlay(inForm(druid(5), "giant-ape", { source: "polymorph", ownCast: true }), { concentration: "polymorph" });
  const { status, character } = transform(own, "wolf");
  expect(status).toBe("Transformed: Wolf. Wild Shape −1 (1 left). Concentration on Polymorph ended.");
  expect(character.play).toMatchObject({ concentration: null, form: { source: "wild-shape" } });
});

test("a druid 20 spends nothing", () => {
  const { character, status } = transform(druid(20), "wolf");
  expect(status).toBe("Transformed: Wolf.");
  expect(character.play.spent).toEqual({});
});
