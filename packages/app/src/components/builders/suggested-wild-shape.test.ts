// The rules for the suggested Wild Shape limits (ORC-658; docs/design/homebrew-forms.md, "Rules for the Wild Shape
// limits"): the limit, the other forms, what gives nothing, and the names of the features that the save writes. The
// circles and their texts are invented for these tests.
import { beforeAll, describe, expect, test } from "vitest";
import { loadEngine2014, type StoredMap } from "../../engine/engine-2014.ts";
import { type CreatureName, NO_CREATURES } from "../../engine/monsters.ts";
import { canNameForms, readWildShape, suggestWildShape, withFormSources } from "./suggested-wild-shape.ts";
import { wildShapeQuote, wildShapeText } from "./wild-shape-form.ts";

beforeAll(() => loadEngine2014());

const PART = "~:orc-alchemy.content/wild-shape";
const CREATURES: CreatureName[] = [
  "Air Elemental",
  "Earth Elemental",
  "Fire Elemental",
  "Bat",
  "Swarm of Bats",
  "Wolf",
  "Dire Wolf",
  "Giant Elk",
  "Elk",
  "Beast",
  "Will-o'-Wisp",
  "Shadow",
  "Eagle",
].map((name) => ({ key: name.toLowerCase().replace(/\W+/g, "-"), name }));

type Feature = [name: string, level: number | undefined, text: string];
const circle = (features: Feature[], more: StoredMap = {}): StoredMap => ({
  "~:class": "~:druid",
  "~:name": "Circle of the Weathervane",
  "~:traits": features.map(([name, level, description]) => ({
    "~:name": name,
    ...(level === undefined ? {} : { "~:level": level }),
    "~:description": description,
  })),
  ...more,
});
/** What the text of one feature gives, in the words of the yellow line, or null. */
const reads = (text: string, level = 2, name = "Weather Shape") => {
  const [suggestion] = suggestWildShape(circle([[name, level, text]]), CREATURES);
  return suggestion ? wildShapeText(suggestion) : null;
};
const DRIFT =
  "You can use Wild Shape to transform into a beast with a challenge rating as high as 1. At 6th level, it is your druid level divided by 3, rounded down.";
const STEPS = "CR 1 from level 2, CR 2 from level 6, CR 3 from level 9, CR 4 from level 12, CR 5 from level 15, CR 6 from level 18";

describe("the limit", () => {
  test("a number, then a share of the druid level, gives a row for each level where the result changes", () => {
    expect(reads(DRIFT)).toBe(STEPS);
    // In two features, each gives its own rows.
    const two = suggestWildShape(
      circle([
        ["Drift Form", 2, "Your Wild Shape can have a challenge rating as high as 1."],
        ["Gale Form", 6, "You can transform into a beast with a challenge rating as high as your druid level divided by 3, rounded down."],
      ]),
      CREATURES,
    );
    expect(two.map(wildShapeText)).toEqual(["CR 1 from level 2", STEPS.replace("CR 1 from level 2, ", "")]);
  });

  test.each([
    ["You can Wild Shape into a beast of challenge rating 1/2 or lower.", "CR 1/2 from level 2"],
    ["You can use Wild Shape to become a beast with a challenge rating of one or less.", "CR 1 from level 2"],
    ["When you use Wild Shape, choose a beast of CR 1 or lower.", "CR 1 from level 2"],
    ["When you use Wild Shape, you can choose a beast you have seen that has a CR of up to 2.", "CR 2 from level 2"],
    ["The maximum challenge rating for your Wild Shape becomes 1.", "CR 1 from level 2"],
    ["The maximum challenge rating of your Wild Shape is 1 instead of 1/4.", "CR 1 from level 2"],
    ["You can assume the shape of a beast with a maximum challenge rating of 3 with your Wild Shape.", "CR 3 from level 2"],
    [
      "You can Wild Shape into beasts of challenge rating 1 or lower. This increases to 2 at 8th level and 3 at 12th level.",
      "CR 1 from level 2, CR 2 from level 8, CR 3 from level 12",
    ],
    [
      "Your Wild Shape can have a challenge rating as high as 1. At 5th level, the rating becomes 2, and at 10th level it becomes 3.",
      "CR 1 from level 2, CR 2 from level 5, CR 3 from level 10",
    ],
    [
      "You can transform into a beast with a challenge rating as high as 1 at 2nd level, 2 at 6th level, and 3 at 9th level.",
      "CR 1 from level 2, CR 2 from level 6, CR 3 from level 9",
    ],
    ["Your maximum Wild Shape challenge rating is 1 at 2nd level and 2 at 6th level.", "CR 1 from level 2, CR 2 from level 6"],
    ["With Wild Shape you can transform into stronger beasts: CR 1 at 2nd level, CR 2 at 6th level.", "CR 1 from level 2, CR 2 from level 6"],
    [
      "With Wild Shape you can become a beast with a maximum challenge rating equal to your druid level divided by 3.",
      "CR 1 from level 3, CR 2 from level 6, CR 3 from level 9, CR 4 from level 12, CR 5 from level 15, CR 6 from level 18",
    ],
    [`${DRIFT.replace("At 6th", "You keep your own voice. At 6th")}`, STEPS],
    [
      "Your Wild Shape can have a challenge rating as high as 1. You gain temporary hit points when you do. At 6th level, this is equal to your druid level.",
      "CR 1 from level 2",
    ],
    [
      "Your Wild Shape can have a challenge rating as high as 1. Your attacks deal extra damage. This increases to your druid level at 10th level.",
      "CR 1 from level 2",
    ],
    ["Your Wild Shape can have a challenge rating as high as 1. Its AC is 13. At 6th level, that becomes half your druid level.", "CR 1 from level 2"],
    ["Your Wild Shape can have a challenge rating as high as 1. You gain a claw. At 6th level, this is equal to your druid level.", "CR 1 from level 2"],
    [
      "Your Wild Shape can have a challenge rating as high as 1. Your bite deals 1d6 damage. At 6th level, it is one-third of your druid level.",
      "CR 1 from level 2",
    ],
    [`${DRIFT.replace("At 6th", "You can do this as a bonus action. At 6th")}`, STEPS],
    ["Your Wild Shape now includes beasts of challenge rating 1 or lower.", "CR 1 from level 2"],
    ["Your Wild Shape options include beasts with a challenge rating of 1 or lower.", "CR 1 from level 2"],
    ["Your allies cheer, and the maximum challenge rating of your Wild Shape is 1.", "CR 1 from level 2"],
    ["You can transform into a beast of up to CR 2.", "CR 2 from level 2"],
    ["You can transform into a beast of up to challenge rating 2.", "CR 2 from level 2"],
    ["Your Wild Shape can have a challenge rating as high as your druid level divided by 3, rounded down (minimum of 1).", STEPS],
    [
      "Your Wild Shape can have a challenge rating as high as your druid level divided by 3 (rounded down, minimum CR of 1/2).",
      STEPS.replace("CR 1 from level 2", "CR 1/2 from level 2, CR 1 from level 3"),
    ],
    ["Starting at 4th level, you can turn into a beast with a challenge rating as high as 1.", "CR 1 from level 4"],
    [
      "Your Wild Shape can have a challenge rating as high as one-third of your druid level, rounded down.",
      "CR 1 from level 3, CR 2 from level 6, CR 3 from level 9, CR 4 from level 12, CR 5 from level 15, CR 6 from level 18",
    ],
    [
      "With Wild Shape you can become a beast with a challenge rating equal to half your druid level (rounded down) or lower.",
      "CR 1 from level 2, CR 2 from level 4, CR 3 from level 6, CR 4 from level 8, CR 5 from level 10, CR 6 from level 12, CR 7 from level 14, CR 8 from level 16, CR 9 from level 18, CR 10 from level 20",
    ],
    // The rating does not change at level 6.
    ["Your Wild Shape can have a challenge rating as high as 1. It becomes 1 at 6th level. It becomes 2 at 8th level.", "CR 1 from level 2, CR 2 from level 8"],
  ])("%s", (text, expected) => expect(reads(text)).toBe(expected));

  test("a bracket with a full stop in it does not end the sentence, and the next sentence goes on", () => {
    const text =
      "You can transform into a beast with a challenge rating as high as 1 (you ignore the Max. CR column of the table). At 6th level, it is your druid level divided by 3, rounded down.";
    expect(reads(text)).toBe(STEPS);
    expect(wildShapeQuote(suggestWildShape(circle([["Drift", 2, text]]), NO_CREATURES)[0])).toBe(text);
  });

  test("a feature with no Wild Shape in it gives a limit only for a transformation into a beast; no level is level 2", () => {
    const [s] = suggestWildShape(circle([["Drift", undefined, "You can turn into a beast of challenge rating 1 or lower."]]), NO_CREATURES);
    expect(s.limits).toEqual([{ from: 2, value: 1 }]);
    expect(s.matches.map(({ quote, phrase }) => quote.slice(phrase.start, phrase.end))).toEqual(["challenge rating 1 or lower"]);
  });
});

test("a number goes on only right after the limit, and a share of the level goes on after another sentence too", () => {
  expect(reads("Your Wild Shape can have a challenge rating as high as 1. You gain a claw. It increases to 2 at 8th level.")).toBe("CR 1 from level 2");
});

describe("the other forms", () => {
  test.each([
    ["You can expend two uses of Wild Shape to transform into an air elemental.", "Air Elemental from level 10, 2 uses"],
    [
      "You can spend 2 uses of your Wild Shape to become an air elemental, an earth elemental or a fire elemental.",
      "Air Elemental from level 10, 2 uses; Earth Elemental from level 10, 2 uses; Fire Elemental from level 10, 2 uses",
    ],
    [
      "You can use Wild Shape to become your choice of an air elemental or an earth elemental.",
      "Air Elemental from level 10, 1 use; Earth Elemental from level 10, 1 use",
    ],
    [
      "You can use Wild Shape to transform into your choice of an air elemental or an earth elemental.",
      "Air Elemental from level 10, 1 use; Earth Elemental from level 10, 1 use",
    ],
    [
      "You can use Wild Shape to become an air elemental or earth elemental of your choice.",
      "Air Elemental from level 10, 1 use; Earth Elemental from level 10, 1 use",
    ],
    ["You can use Wild Shape to become an air elemental—or an earth elemental.", "Air Elemental from level 10, 1 use; Earth Elemental from level 10, 1 use"],
    ["You can use Wild Shape to become an air elemental – or an earth elemental.", "Air Elemental from level 10, 1 use; Earth Elemental from level 10, 1 use"],
    ["You can expend two uses of Wild Shape as a bonus action, transforming into an air elemental.", "Air Elemental from level 10, 2 uses"],
    ["You can, as an action, transform into an air elemental with your Wild Shape.", "Air Elemental from level 10, 1 use"],
    ["Your Wild Shape can take the form of an eagle.", "Eagle from level 10, 1 use"],
    ["You can use Wild Shape to become an eagle that glows, or a wolf which howls.", "Eagle from level 10, 1 use; Wolf from level 10, 1 use"],
    ["You can use Wild Shape to become an eagle even in the dark.", "Eagle from level 10, 1 use"],
    ["You can use Wild Shape once per day to transform into an eagle.", "Eagle from level 10, 1 use"],
    ["You can use another use of Wild Shape to transform into an eagle.", "Eagle from level 10, 1 use"],
    ["You can use Wild Shape while underwater to become an eagle.", "Eagle from level 10, 1 use"],
    ["You can spend two uses instead of one to transform into an air elemental with Wild Shape.", "Air Elemental from level 10, 2 uses"],
    ["You can expend both uses of Wild Shape to transform into an air elemental.", "Air Elemental from level 10, 2 uses"],
    ["You can expend both of your uses of Wild Shape to transform into an air elemental.", "Air Elemental from level 10, 2 uses"],
    ["When you use Wild Shape, you can transform into an air elemental.", "Air Elemental from level 10, 1 use"],
    ["When you use Wild Shape you can transform into a Large elk.", "Elk from level 10, 1 use"],
    ["When you use Wild Shape, you can take on the form of a swarm of bats.", "Swarm of Bats from level 10, 1 use"],
    ["You can Wild Shape into dire wolfs or giant elks at 14th level.", "Dire Wolf from level 14, 1 use; Giant Elk from level 14, 1 use"],
    ["With Wild Shape you can change into a will-o’-wisp.", "Will-o'-Wisp from level 10, 1 use"],
    ["Instead of transforming into a beast, you can use Wild Shape to turn into an earth elemental.", "Earth Elemental from level 10, 1 use"],
    ["You can use Wild Shape to become an air elemental rather than a wolf.", "Air Elemental from level 10, 1 use"],
  ])("%s", (text, expected) => expect(reads(text, 10)).toBe(expected));

  test("a feature can give a limit and other forms", () => {
    const text = "Your Wild Shape can have a challenge rating as high as 1. It lasts an hour. You can also use it to turn into an air elemental.";
    expect(reads(text)).toBe("CR 1 from level 2; Air Elemental from level 2, 1 use");
    const [s] = suggestWildShape(circle([["Drift", 2, text]]), CREATURES);
    expect(wildShapeQuote(s)).toBe("Your Wild Shape can have a challenge rating as high as 1. … You can also use it to turn into an air elemental.");
  });

  test("the creatures are necessary only for a circle whose text can name one", () => {
    const forms = circle([["Storm Forms", 10, "You can expend two uses of Wild Shape to transform into an air elemental."]]);
    expect(canNameForms(forms)).toBe(true);
    expect(canNameForms({ ...forms, "~:class": "~:monk" })).toBe(false);
    expect(canNameForms({ ...forms, [PART]: {} })).toBe(false);
    expect(canNameForms(circle([["Drift", 2, DRIFT]]))).toBe(false);
  });
});

describe("what gives nothing", () => {
  test.each([
    "You can expend a use of Wild Shape to calm a beast.",
    "You can expend a use of Wild Shape to calm a beast of challenge rating 1 or lower.",
    "You can expend a use of Wild Shape to charm a beast you can see with a challenge rating as high as 1.",
    "As an action, you can expend a use of Wild Shape and summon a wolf of CR 1 or lower.",
    "You can expend a use of Wild Shape to banish a beast that has a challenge rating of 2 or lower.",
    "When you transform into a beast, you can conjure a beast of challenge rating 1 or lower.",
    "While in Wild Shape, beasts of CR 1 or lower can't attack you.",
    "You can expend a use of Wild Shape to take on a starry form, rather than transforming into a beast.",
    "You can expend a use of Wild Shape to summon your spirit, rather than assuming a beast form.",
    "You can expend a use of Wild Shape to take on a starry form, rather than transforming into a wolf.",
    "You can summon a guardian when you use Wild Shape. It has a challenge rating as high as 1.",
    "In your beast form from Wild Shape a foe with a challenge rating of 1 or lower drops to 0 hit points.",
    "When you use Wild Shape, a willing ally can transform into a wolf.",
    "When you use Wild Shape, a willing ally can transform into a beast with a challenge rating as high as 1.",
    "While you are transformed into a wolf by Wild Shape, you can see in the dark.",
    "When you can, as an action, transform into a wolf with Wild Shape, you gain 5 hit points.",
    "With Wild Shape you can touch a willing ally, transforming into a wolf.",
    "You can howl once you use Wild Shape to transform into a wolf.",
    "When you transform into a wolf with Wild Shape, you gain 5 hit points.",
    "When you use Wild Shape to transform into a wolf, you gain 5 hit points.",
    "With Wild Shape you can turn into a beast, such as a wolf or an elk.",
    "When you use Wild Shape, you become a shadow of the storm.",
    "When you use Wild Shape, you can turn into the wind, and an eagle carries your voice.",
    "When you use Wild Shape, you regain 2 hit points. This increases to 3 at 8th level.",
    "You can't use Wild Shape to protect a wolf.",
    "While in Wild Shape, you gain the senses of a wolf.",
    "You can expend a use of Wild Shape to force a creature to transform into a wolf.",
  ])("%s", (text) => expect(reads(text)).toBeNull());

  test("a feature that has nothing to do with Wild Shape", () => {
    expect(reads("In your dreams you become a wolf.", 2, "Dream Walk")).toBeNull();
    expect(reads("This increases to 2 uses at 6th level.", 2, "Dream Walk")).toBeNull();
  });

  test("a subclass of another class, and one with a stored part, also an empty one", () => {
    expect(suggestWildShape(circle([["Drift", 2, DRIFT]], { "~:class": "~:monk" }), CREATURES)).toEqual([]);
    expect(suggestWildShape(circle([["Drift", 2, DRIFT]], { [PART]: { "~:limits": [], "~:other-forms": [] } }), CREATURES)).toEqual([]);
    // The form reads the other features while it is open.
    expect(readWildShape(circle([["Drift", 2, DRIFT]], { [PART]: {} }), CREATURES)).toHaveLength(1);
  });
});

test("the save names the features that give the limit and each other form, from the current features", () => {
  const row = { "~:key": "~:air-elemental", "~:name": "Air Elemental", "~:from": 10, "~:uses": 2 };
  const own = { "~:key": "~:mist-hound", "~:name": "Mist Hound", "~:from": 6, "~:uses": 1 };
  const features: Feature[] = [
    ["Drift Form", 2, DRIFT],
    ["Calm the Herd", 6, "You can expend a use of Wild Shape to calm a beast."],
    ["Storm Forms", 10, "You can expend two uses of Wild Shape to transform into an air elemental."],
  ];
  const part = { "~:limits": [{ "~:from": 6, "~:value": 2 }], "~:other-forms": [{ ...row, "~:feature": "Old Name" }, own] };
  const saved = withFormSources(circle(features, { [PART]: part }));
  expect(saved[PART]).toEqual({
    "~:limits": [{ "~:from": 6, "~:value": 2 }],
    "~:other-forms": [{ ...row, "~:feature": "Storm Forms" }, own],
    "~:features": ["Drift Form"],
  });
  expect(withFormSources(saved)).toEqual(saved);
  // With no limit row, no feature is the source of one.
  expect(withFormSources({ ...saved, [PART]: { ...part, "~:limits": [], "~:features": ["Drift Form"] } })[PART]).not.toHaveProperty("~:features");
  const none = circle(features);
  expect(withFormSources(none)).toBe(none);
  const monk = { ...saved, "~:class": "~:monk" };
  expect(withFormSources(monk)).toBe(monk);
});

test("a feature is the source of a row only for its full name, with the other creatures of the text not known", () => {
  const sourceOf = (name: string, text: string) => {
    const row = { "~:key": "~:it", "~:name": name, "~:from": 2, "~:uses": 1 };
    const saved = withFormSources(circle([["Herd Shape", 2, `You can use Wild Shape to ${text}.`]], { [PART]: { "~:limits": [], "~:other-forms": [row] } }));
    return (saved[PART] as Record<string, StoredMap[]>)["~:other-forms"][0]["~:feature"];
  };
  expect(sourceOf("Elk", "transform into a giant elk")).toBeUndefined();
  expect(sourceOf("Bat", "transform into a swarm of bats")).toBeUndefined();
  expect(sourceOf("Giant Elk", "transform into a giant elk")).toBe("Herd Shape");
  expect(sourceOf("Swarm of Bats", "transform into a swarm of bats")).toBe("Herd Shape");
  expect(sourceOf("Elk", "transform into a Large elk")).toBe("Herd Shape");
  expect(sourceOf("Fire Elemental", "become an air elemental, an earth elemental or a fire elemental")).toBe("Herd Shape");
});
