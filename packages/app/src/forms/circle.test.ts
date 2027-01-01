// The Wild Shape limits of a druid circle on the sheet (ORC-660, docs/design/wild-shape.md "The limits of a circle", "The
// limits of a druid", "A form that the character cannot take yet" and "The cost").
import { beforeAll, expect, test } from "vitest";
import { weatherCircle, weatherPlugin } from "../components/builders/test-wild-shape-pack.ts";
import { type Character2014, characterOf } from "../engine/character-2014.ts";
import { type Content, engine2014, type MonsterRecord2014, type StoredMap } from "../engine/engine-2014.ts";
import { creaturesOf, loadMonsters } from "../engine/monsters.ts";
import { toSheet } from "../engine/sheet.ts";
import { applied, withSpent } from "../engine/test-play.ts";
import { circleOf, WILD_SHAPE_ID, wildShapeFacts } from "./circle.ts";
import { type FormQuery, formGroups, NO_QUERY, rowsIn, startOfList } from "./form-groups.ts";
import type { SeenForm } from "./seen-forms.ts";
import { circleDruid, circlePlugin, contentOf, otherForm } from "./test-circle.ts";
import { wildShapeChange, wildShapeOf, wildShapeSource } from "./wild-shape.ts";

beforeAll(() => loadMonsters());

const srd = (key: string) => engine2014().getRecord("monsters", key) as MonsterRecord2014;
const WOLF = { key: "wolf", name: "Wolf" };
const sourceOf = (character: Character2014) => wildShapeSource(wildShapeOf(character)!);
const druidOf = (content: Content, level: number, ...others: [string, number][]) => characterOf(circleDruid(content, level, ...others), content);
const maxCr = (character: Character2014) =>
  toSheet(character)
    .resources?.resources.find(({ id }) => id === WILD_SHAPE_ID)
    ?.facts.find((f) => f.label === "Max CR")?.value;

/** The list of a druid of the circle: its groups with their rows, and how it opens. */
function listOf(
  level: number,
  { limits, seen = [], checking = false, query }: { limits?: StoredMap; seen?: SeenForm[]; checking?: boolean; query?: Partial<FormQuery> } = {},
) {
  const content = contentOf(circlePlugin(limits));
  const source = sourceOf(druidOf(content, level));
  const list = { source, creatures: creaturesOf(content, {}), seen };
  const groups = formGroups({ ...list, checking }, { ...NO_QUERY, ...query });
  return { source, groups, list, outline: groups.map((group) => [group.heading.text, ...rowsIn(group).map(({ name }) => name)]) };
}

test("the limit of the circle by druid level is the number of the fact, of the popup and of the line; below its first row the limit of the druid applies", () => {
  const content = contentOf(circlePlugin({ "~:limits": [{ "~:from": 6, "~:value": 2 }] }));
  const expected: [number, string][] = [
    [2, "1/4"],
    [5, "1/2"],
    [6, "2"],
    [20, "2"],
  ];
  for (const [level, value] of expected) {
    const character = druidOf(content, level);
    expect(maxCr(character)).toBe(value);
    expect(sourceOf(character).boxes).toContainEqual(["Max CR", value]);
    expect(sourceOf(character).unmet({ ...srd("polar-bear"), challenge: 3, speed: "40 ft." })).toEqual([
      `You do not meet the requirements for CR 3. Your highest is CR ${value}.`,
    ]);
  }
  // Only the druid levels count.
  expect(maxCr(druidOf(content, 5, ["fighter", 3]))).toBe("1/2");
});

test("a circle with no row of a limit keeps the one of the druid, and the limits win over a fact Max CR of its pack", () => {
  const character = druidOf(contentOf(circlePlugin({ "~:limits": [] })), 8);
  expect(maxCr(character)).toBe("1");
  const duration = { label: "Duration", value: "4 hours" };
  expect(wildShapeFacts([{ label: "Max CR", value: "5" }, duration], 8, circleOf(character))).toEqual([{ label: "Max CR", value: "1" }, duration]);
});

test("the circle does not change the levels of flying and swimming, and a form that a later row allows is a form of a higher level", () => {
  const { source } = listOf(2);
  expect(source.unmet(srd("giant-eagle"))).toEqual(["You do not meet the requirements for flying speed. Allowed from druid level 8."]);
  expect(source.unmet(srd("polar-bear"))).toEqual([
    "You do not meet the requirements for CR 2. Your highest is CR 1.",
    "You do not meet the requirements for swimming speed. Allowed from druid level 4.",
  ]);
  expect([srd("polar-bear"), srd("mammoth")].map(source.allowedLater)).toEqual([true, true]);
  expect(source.allowedLater({ ...srd("mammoth"), challenge: 7 })).toBe(false);
});

test("a pack or a circle that is off, a circle with no limits and a character with no circle have none", () => {
  const content = contentOf(circlePlugin());
  const { entity } = circleDruid(content, 10);
  const circleIn = (plugin: StoredMap) => circleOf(characterOf({ entity }, contentOf(plugin)));
  expect(circleIn(circlePlugin())?.name).toBe("Circle of the Weathervane");
  expect(circleIn({ ...circlePlugin(), "~:disabled?": true })).toBeNull();
  expect(circleIn(circlePlugin({}, { "~:disabled?": true }))).toBeNull();

  expect(circleIn(weatherPlugin(weatherCircle([])))).toBeNull();
  expect(circleOf(characterOf({ entity }))).toBeNull();
  // The last pack with the circle counts, as in the engine.
  const both: Content = { homebrew: { One: circlePlugin(), Two: circlePlugin({ "~:other-forms": [] }) } };
  expect(circleOf(characterOf({ entity }, both))?.otherForms).toEqual([]);
});

test("the other forms are the first group, open and with no box, in and out of the check mode, and not in another group", () => {
  const both = { "~:other-forms": [otherForm("wolf", "Wolf", 2, 1), otherForm("air-elemental", "Air Elemental", 10, 2)] };
  expect(listOf(10, { limits: both, seen: [WOLF, { key: "cat", name: "Cat" }] }).outline).toEqual([
    ["Circle of the Weathervane", "Air Elemental", "Wolf"],
    ["CR 0", "Cat"],
  ]);
  const { groups } = listOf(10, { limits: both, checking: true });
  expect(groups[0]).toMatchObject({
    closes: false,
    parts: [
      {
        rows: [
          { name: "Air Elemental", ofCircle: true },
          { name: "Wolf", ofCircle: true },
        ],
      },
    ],
  });
  expect(
    groups
      .slice(1)
      .flatMap(rowsIn)
      .some(({ key, ofCircle }) => ofCircle || key === "wolf"),
  ).toBe(false);
  expect(listOf(10, { limits: both, query: { text: "ELEM" } }).outline).toEqual([["Circle of the Weathervane", "Air Elemental"]]);
  expect(listOf(10, { limits: both, query: { movements: ["Flies"] } }).outline).toEqual([["Circle of the Weathervane", "Air Elemental"]]);
});

test("below its level an other form is a form of a higher level at its uses, with the line of the circle only", () => {
  const { outline, source, groups } = listOf(9, { seen: [WOLF] });
  expect(outline).toEqual([
    ["CR 1/4", "Wolf"],
    ["Forms available at higher levels (1)", "Air Elemental"],
  ]);
  expect(rowsIn(groups[1]!)[0]?.ofCircle).toBe(true);
  expect(source.unmet(srd("air-elemental"))).toEqual(["From Circle of the Weathervane, at druid level 10."]);
  expect(source.cost("air-elemental", srd("air-elemental")).line).toBe("Spends 2 uses of Wild Shape (2 of 2 left).");
  expect(source.gives(srd("fire-elemental"))).toBe(false);
});

test("below its level a beast that the normal rules allow follows them: a box, one use, and its heading", () => {
  const limits = { "~:other-forms": [otherForm("wolf", "Wolf", 10, 2)] };
  const { source, outline } = listOf(5, { limits, seen: [WOLF] });
  expect(outline).toEqual([["CR 1/4", "Wolf"]]);
  expect(source.circle?.statusOf("wolf", srd("wolf"))).toBeNull();
  expect(source.cost("wolf", srd("wolf")).line).toBe("Spends Wild Shape (2 of 2 left).");
  expect(listOf(5, { limits }).outline).toEqual([]);
  expect(listOf(10, { limits }).source.cost("wolf", srd("wolf")).line).toBe("Spends 2 uses of Wild Shape (2 of 2 left).");
});

test("a beast that the normal rules allow at a later level before its row is an ordinary form of a higher level until the row", () => {
  const limits = { "~:limits": [], "~:other-forms": [otherForm("brown-bear", "Brown Bear", 10, 2)] };
  const bear = srd("brown-bear");
  const { source, outline } = listOf(2, { limits, seen: [{ key: "brown-bear", name: "Brown Bear" }] });
  expect(outline).toEqual([["Forms available at higher levels (1)", "Brown Bear"]]);
  expect(source.circle?.statusOf("brown-bear", bear)).toBeNull();
  expect(source.unmet(bear)).toEqual(["You do not meet the requirements for CR 1. Your highest is CR 1/4."]);
  expect(source.cost("brown-bear", bear).line).toBe("Spends Wild Shape (2 of 2 left).");
  // Not seen, it shows in the check mode only.
  expect(listOf(2, { limits }).outline).toEqual([]);
  expect(listOf(10, { limits }).source.cost("brown-bear", bear).line).toBe("Spends 2 uses of Wild Shape (2 of 2 left).");
});

test("an other form that the content does not have is a row of the circle from its level on, and is not there below it", () => {
  const limits = { "~:other-forms": [otherForm("fog-stag", "Fog Stag", 6, 1)] };
  const seen = [{ key: "fog-stag", name: "Fog Stag" }];
  const { groups, outline } = listOf(6, { limits, seen });
  expect(outline).toEqual([["Circle of the Weathervane", "Fog Stag"]]);
  expect(rowsIn(groups[0]!)[0]).not.toHaveProperty("creature");
  expect(listOf(6, { limits, query: { movements: ["Flies"] } }).outline).toEqual([]);
  expect(listOf(5, { limits }).outline).toEqual([]);
  // A seen one stays a seen form.
  expect(listOf(5, { limits, seen }).outline).toEqual([["--", "Fog Stag"]]);
});

test("the popup opens in the check mode with no seen form, and at the wanted form before the current one, also in a closed group", () => {
  const start = (level: number, seen: SeenForm[], ...wanted: (string | undefined)[]) => {
    const { selected, ...others } = startOfList(listOf(level, { seen }).list, ...wanted);
    return { ...others, selected: selected?.name };
  };
  expect(start(10, [])).toEqual({ checking: true, opened: [], selected: "Air Elemental" });
  expect(start(10, [WOLF], undefined, "wolf")).toEqual({ checking: false, opened: [], selected: "Wolf" });
  expect(start(10, [WOLF], "air-elemental", "wolf").selected).toBe("Air Elemental");
  expect(start(9, [WOLF], "air-elemental")).toEqual({ checking: false, opened: ["later"], selected: "Air Elemental" });
  expect(start(9, [WOLF], "fog-stag", "wolf").selected).toBe("Wolf");
});

test("a form for 2 uses spends them in one step, and not with one left; a druid 20 spends nothing", () => {
  const content = contentOf(circlePlugin());
  const change = wildShapeChange({ creature: srd("air-elemental"), unmerged: [] });
  const druid = circleDruid(content, 10);
  const { character, status, undo } = applied(druid, change, content);
  expect(status).toBe("Transformed: Air Elemental. Wild Shape −2 (0 left).");
  expect(character.play.spent).toEqual({ [WILD_SHAPE_ID]: 2 });
  expect(undo?.play).toEqual(characterOf(druid, content).play);
  const last = withSpent(druid, [WILD_SHAPE_ID, 1]);
  expect(sourceOf(characterOf(last, content)).cost("air-elemental", srd("air-elemental")).refusal).toBe(
    "This form requires 2 uses of Wild Shape. You have 1 left.",
  );
  expect(applied(last, change, content)).toEqual({ character: last, status: "" });
  const none = withSpent(druid, [WILD_SHAPE_ID, 2]);
  expect(sourceOf(characterOf(none, content)).cost("air-elemental", srd("air-elemental")).refusal).toBe(
    "No uses of Wild Shape left. They come back after a short or long rest.",
  );
  const archdruid = applied(circleDruid(content, 20), change, content);
  expect(archdruid.status).toBe("Transformed: Air Elemental.");
  expect(archdruid.character.play.spent).toEqual({});
});

test("the features that the limits name have the forms that their button opens, by the first creature whose level is reached", () => {
  const limits = {
    "~:other-forms": [otherForm("fire-elemental", "Fire Elemental", 14, 2, "Storm Forms"), otherForm("air-elemental", "Air Elemental", 10, 2, " Storm Forms ")],
  };
  const content = contentOf(circlePlugin(limits));
  const formsAt = (level: number) =>
    Object.fromEntries(
      Object.values(toSheet(druidOf(content, level)).resources!.features)
        .flat()
        .filter(({ cost }) => cost)
        .map(({ name, forms }) => [name, forms]),
    );
  expect(formsAt(10)).toEqual({ "Drift Form": { uses: 1 }, "Calm the Herd": undefined, "Storm Forms": { creature: "air-elemental", uses: 2 } });
});
