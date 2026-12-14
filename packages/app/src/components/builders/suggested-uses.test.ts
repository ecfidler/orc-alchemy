// The text rules of suggested uses (ORC-206, docs/design/homebrew-forms.md,
// "Suggested uses", "Rules"), on the test pack and on the variants that
// each rule accepts.
import { describe, expect, test } from "vitest";
import { type FeatureContext, readFeatureText } from "./suggested-uses.ts";
import { CASES, fixed, RULES_PACK, SUGGESTION_PACK } from "./test-suggestion-pack.ts";
import { suggestedFrequency } from "./uses.ts";

const uses = (text: string, context?: FeatureContext) => {
  const reading = readFeatureText(text, context)?.uses ?? null;
  return reading === null ? null : reading.kind === "hint" ? "hint" : reading.uses;
};
const type = (text: string) => readFeatureText(text)?.type?.type ?? null;

describe("the test pack", () => {
  test.each([...SUGGESTION_PACK, ...RULES_PACK].map((f) => [f.name, f] as const))("%s", (_, feature) => {
    const context = { name: feature.name, resources: feature.resources };
    expect(uses(feature.description, context)).toEqual(feature.uses);
    expect(readFeatureText(feature.description, context)?.type?.type ?? null).toBe(feature.type);
    const reading = readFeatureText(feature.description, context);
    if (feature.uses === null && feature.type === null) expect(reading).toBeNull();
    if (feature.phrase !== undefined) {
      const { phrase, sentence, quote } = reading!.uses!.match;
      expect(feature.description.slice(phrase.start, phrase.end)).toBe(feature.phrase);
      expect(feature.description.slice(sentence.start, sentence.end)).toBe(quote);
      expect(sentence.start).toBeLessThanOrEqual(phrase.start);
      expect(sentence.end).toBeGreaterThanOrEqual(phrase.end);
    }
  });

  test("has a feature for each case: each rule, each case that is not read, the hints and the types", () => {
    const covered = new Set([...SUGGESTION_PACK, ...RULES_PACK].flatMap((f) => f.covers));
    expect(CASES.filter((c) => !covered.has(c))).toEqual([]);
  });
});

describe("uses rules", () => {
  test("can't use it again until a long rest: 1 / long rest, with the variants of the phrase", () => {
    for (const text of [
      "Once you use this feature, you can't use it again until you finish a long rest.",
      "Once you use this trait, you cannot use this trait again until you complete a long rest.",
      "After you do so, you can’t do so again until you finish a long rest.",
      "You must finish a long rest before you can use it again.",
    ])
      expect(uses(text), text).toEqual(fixed(1, "long-rest"));
  });

  test("a short or long rest is a short rest; a short rest is a short rest", () => {
    expect(uses("You can't use it again until you finish a short or long rest.")).toEqual(fixed(1, "short-rest"));
    expect(uses("You can't use it again until you finish a short rest.")).toEqual(fixed(1, "short-rest"));
    expect(uses("You must finish a short or long rest before you can use this feature again.")).toEqual(fixed(1, "short-rest"));
  });

  test("a number of times equal to your proficiency bonus, with the rest in the same or the next sentence", () => {
    expect(uses("You can use it a number of times equal to your proficiency bonus, and regain all uses on a short or long rest.")).toEqual({
      amount: { kind: "prof" },
      unit: "short-rest",
    });
    expect(uses("You can use it a number of times equal to your proficiency bonus. You regain all expended uses when you finish a long rest.")).toEqual({
      amount: { kind: "prof" },
      unit: "long-rest",
    });
  });

  test("a number of times equal to an ability modifier: each of the six abilities", () => {
    for (const [word, ability] of [
      ["Strength", "str"],
      ["Dexterity", "dex"],
      ["Constitution", "con"],
      ["Intelligence", "int"],
      ["Wisdom", "wis"],
      ["Charisma", "cha"],
    ])
      expect(uses(`You can do this a number of times equal to your ${word} modifier (minimum of once). You regain them when you finish a long rest.`)).toEqual({
        amount: { kind: "ability", ability },
        unit: "long-rest",
      });
  });

  test("once / twice / n times per day, a day or each day", () => {
    expect(uses("You can cast it once per day.")).toEqual(fixed(1, "day"));
    expect(uses("You can do this twice a day.")).toEqual(fixed(2, "day"));
    expect(uses("You can do this three times each day.")).toEqual(fixed(3, "day"));
    expect(uses("You can do this 4 times per day.")).toEqual(fixed(4, "day"));
  });

  test("use it once / twice / three times, then a rest", () => {
    expect(uses("You can use it once, and you regain the use when you finish a long rest.")).toEqual(fixed(1, "long-rest"));
    expect(uses("You can use this feature twice. You regain all expended uses when you finish a short or long rest.")).toEqual(fixed(2, "short-rest"));
    expect(uses("You can use your Channel Divinity three times between short rests.")).toEqual(fixed(3, "short-rest"));
  });
});

describe("cases that are not read", () => {
  test("a + n sum is a hint, not a suggestion", () => {
    expect(uses("You can use it a number of times equal to your Wisdom modifier + 1. You regain all uses on a long rest.")).toBe("hint");
    expect(uses("You can use it a number of times equal to your proficiency bonus plus 2 per long rest.")).toBe("hint");
    expect(uses("You can use it a number of times equal to 1 + your Charisma modifier per long rest.")).toBe("hint");
  });

  test("a + n later in the sentence is a hint; a minimum in parentheses is not a + n", () => {
    expect(uses("You can use it a number of times equal to your Wisdom modifier, plus one, and regain them on a long rest.")).toBe("hint");
    expect(uses("You can use it a number of times equal to your Wisdom modifier (minimum of 1) + 2. You regain them on a long rest.")).toBe("hint");
    expect(uses("You can use it a number of times equal to your Wisdom modifier - 1 per long rest.")).toBe("hint");
    expect(uses("You can use it a number of times equal to your Wisdom modifier (minimum of 1). You regain them on a long rest.")).toEqual({
      amount: { kind: "ability", ability: "wis" },
      unit: "long-rest",
    });
    expect(uses("You can use it a number of times equal to your proficiency bonus (a minimum of once) per long rest.")).toEqual({
      amount: { kind: "prof" },
      unit: "long-rest",
    });
  });

  test("a level amount is a hint, not a suggestion", () => {
    expect(uses("You can use it a number of times equal to your paladin level per long rest.")).toBe("hint");
    expect(uses("You can use it a number of times equal to half your level per long rest.")).toBe("hint");
    expect(uses("You can use it a number of times equal to twice your proficiency bonus per long rest.")).toBe("hint");
  });

  test("a rest phrase alone gives nothing", () => {
    expect(readFeatureText("When you finish a long rest, you gain 5 temporary hit points.")).toBeNull();
    expect(readFeatureText("You need only 4 hours of sleep to finish a long rest.")).toBeNull();
  });

  test("once per turn gives nothing, also as a count after use", () => {
    expect(readFeatureText("Once per turn, you can deal an extra 1d6 damage.")).toBeNull();
    expect(readFeatureText("You can use it once on each of your turns.")).toBeNull();
    expect(readFeatureText("You can use it twice per round.")).toBeNull();
  });

  test("a count with no rest that the rules read is a hint", () => {
    expect(uses("You can use it twice.")).toBe("hint");
    expect(uses("You can use it twice before the next dawn.")).toBe("hint");
  });
});

describe("hints", () => {
  test("two rules with different uses give a hint, with the place of the first", () => {
    const text = "You can use it twice per day. You can't use it again until you finish a long rest.";
    const reading = readFeatureText(text)!.uses!;
    expect(reading).toMatchObject({ kind: "hint", reason: "conflict" });
    expect(reading.match.quote).toBe("You can use it twice per day.");
  });

  test("a rule that is read and an amount that is not give a hint", () => {
    expect(uses("Once you use this feature, you must finish a short or long rest before you can use it again. At 17th level, you can use it twice.")).toBe(
      "hint",
    );
  });

  test("two rules with the same uses give one suggestion, at the first of them", () => {
    const text = "You can't use it again until you finish a long rest. You can use it once per long rest.";
    const reading = readFeatureText(text)!.uses!;
    expect(reading).toMatchObject({ kind: "suggestion", uses: fixed(1, "long-rest") });
    expect(reading.match.quote).toBe("You can't use it again until you finish a long rest.");
  });

  test("text that names uses with no amount is a hint", () => {
    expect(uses("You regain all expended uses when you finish a long rest.")).toBe("hint");
    expect(uses("It recovers its uses at dawn.")).toBe("hint");
    expect(uses("You can do this several times per day.")).toBe("hint");
    expect(readFeatureText("You regain all expended uses at dawn.")!.uses).toMatchObject({ kind: "hint", reason: "unclear" });
  });

  test("a hint phrase does not change a suggestion", () => {
    expect(uses("You can use this feature twice. You regain all expended uses when you finish a long rest.")).toEqual(fixed(2, "long-rest"));
  });
});

describe("type rules", () => {
  test("one type: action, bonus action or reaction, with each phrase", () => {
    expect(type("As an action, you can roar.")).toBe("action");
    expect(type("You can use your action to roar.")).toBe("action");
    expect(type("You can take the Dash action as a bonus action.")).toBe("b-action");
    expect(type("You can use a bonus action to hide.")).toBe("b-action");
    expect(type("When you are hit, you can use your reaction to halve the damage.")).toBe("reaction");
    expect(type("You can parry as a reaction.")).toBe("reaction");
    expect(type("As an action you roar. As an action you can stop.")).toBe("action");
  });

  test("two types give no type; no type phrase gives none", () => {
    expect(type("As a bonus action you can start, and you stop as an action.")).toBeNull();
    expect(type("You can use your reaction, or use your action.")).toBeNull();
    expect(type("You have advantage on saving throws against poison.")).toBeNull();
    // A bare "bonus action" or "reaction" counts as a second type only in a sentence with a type phrase (ORC-479).
    expect(type("You raise your shield as an action or a bonus action.")).toBeNull();
    expect(type("As an action, you mark a foe. The foe can't take reactions.")).toBe("action");
    // "bonus action" holds "action", and "the Dash action" names no type.
    expect(type("You can take the Dash action as a bonus action.")).toBe("b-action");
    expect(type("You can use a bonus action to hide. You can't hide as a bonus action twice.")).toBe("b-action");
  });

  test("a type with no uses gives a reading with the type only", () => {
    const text = "Your skin hardens.\nAs a bonus action, you can harden it more.";
    const reading = readFeatureText(text)!;
    expect(reading.uses).toBeNull();
    expect(reading.type!.match.quote).toBe("As a bonus action, you can harden it more.");
    expect(text.slice(reading.type!.match.phrase.start, reading.type!.match.phrase.end)).toBe("As a bonus action");
  });
});

describe("the matched sentence and the place of the phrase", () => {
  test("the phrase is in its sentence; the places count from the start of the text, in the text as written", () => {
    const text = "Brine Blessing.  Once you use this feature, you CAN’T use it again until you finish a Long Rest. Then rest.";
    const { match } = readFeatureText(text)!.uses!;
    expect(match.quote).toBe("Once you use this feature, you CAN’T use it again until you finish a Long Rest.");
    expect(text.slice(match.phrase.start, match.phrase.end)).toBe("CAN’T use it again until you finish a Long Rest");
  });

  test("empty text gives nothing", () => {
    expect(readFeatureText("")).toBeNull();
    expect(readFeatureText("   \n ")).toBeNull();
  });
});

describe("the rules of ORC-479", () => {
  test("a limit for one target: on, against or upon in the thing gives no match; the use of the feature stays", () => {
    expect(uses("You can't use it on the same target again until you finish a long rest.")).toBeNull();
    expect(uses("You can't use this feature against that creature again until you finish a long rest.")).toBeNull();
    const text =
      "You can't use this feature upon that creature again until you finish a long rest. Once you use this feature, you can't use it again until you finish a long rest.";
    const reading = readFeatureText(text)!.uses!;
    expect(reading).toMatchObject({ kind: "suggestion", uses: fixed(1, "long-rest") });
    expect(reading.match.quote).toBe("Once you use this feature, you can't use it again until you finish a long rest.");
  });

  test("your <name> feature counts only for the feature of that name; with no name the match counts", () => {
    const text = "You can use your Wild Change feature twice, and you regain all expended uses when you finish a short rest.";
    expect(uses(text, { name: "Wild Change" })).toEqual(fixed(2, "short-rest"));
    expect(uses(text, { name: "Greater Change" })).toBe("hint");
    expect(uses(text)).toEqual(fixed(2, "short-rest"));
    expect(uses("You can't use your Wild Change feature again until you finish a long rest.", { name: "Other" })).toBeNull();
  });

  test("two matches of one rule give a hint; two rules with the same uses stay a suggestion", () => {
    expect(readFeatureText("You can cast light once per day. You can cast darkness once per day.")!.uses).toMatchObject({ kind: "hint", reason: "conflict" });
    expect(uses("You can't use it again until you finish a long rest. You can use it once per long rest.")).toEqual(fixed(1, "long-rest"));
  });

  test("a pool gives no plain use and no type in a class or subclass; in other items it keeps them", () => {
    const resources = { resources: true };
    expect(
      readFeatureText("You have 4 superiority dice. As a bonus action, you regain one, but you can't do so again until you finish a short rest.", resources),
    ).toBeNull();
    const focus = "You have a pool of focus points equal to your level. You can't use it again until you finish a long rest.";
    expect(readFeatureText(focus, resources)).toBeNull();
    expect(uses(focus)).toEqual(fixed(1, "long-rest"));
    expect(uses("You have 3 luck points. You can't use it again until you finish a long rest.", { name: "Lucky" })).toEqual(fixed(1, "long-rest"));
  });

  test("extra hit points and more hit dice are not a pool: the plain use stays", () => {
    const resources = { resources: true };
    expect(uses("You gain 10 extra hit points. You can't use it again until you finish a long rest.", resources)).toEqual(fixed(1, "long-rest"));
    expect(uses("You have 2 more hit dice. You can't use it again until you finish a long rest.", resources)).toEqual(fixed(1, "long-rest"));
  });

  test("type: using your action, bonus action or reaction; a phrase before Surge is not a type", () => {
    expect(type("By using your reaction, you halve the damage.")).toBe("reaction");
    expect(type("Using your bonus action, you dash.")).toBe("b-action");
    expect(type("You can use your Action Surge twice. As a bonus action, you can shout.")).toBe("b-action");
    expect(type("You can use your bonus action surge.")).toBeNull();
  });

  test("the more shapes: enter and capture, the third person with they, and must finish before they can", () => {
    expect(uses("Once you enter the trance, you can't enter it again until you finish a long rest.")).toEqual(fixed(1, "long-rest"));
    expect(uses("You can't capture another again until you finish a short rest.")).toBeNull();
    expect(uses("Once you capture a soul, you can't capture one again until you finish a long rest.")).toEqual(fixed(1, "long-rest"));
    expect(uses("The bard can't use it again until they finish a long rest.")).toEqual(fixed(1, "long-rest"));
    expect(uses("The druid must finish a long rest before they can use it again.")).toEqual(fixed(1, "long-rest"));
  });

  test("cast it once without a spell slot needs regain the ability", () => {
    expect(uses("You can cast it once without a spell slot. You can't cast it at a higher level.")).toBeNull();
    expect(uses("You can cast misty step once without expending a spell slot. You regain the ability to do so when you finish a short or long rest.")).toEqual(
      fixed(1, "short-rest"),
    );
  });

  test("a line break before a word in capitals ends a sentence; before a word in lower case it does not", () => {
    const reading = readFeatureText("Your skin hardens\nAs a bonus action, you can\nharden it more.")!;
    expect(reading.type!.match.quote).toBe("As a bonus action, you can\nharden it more.");
  });

  test("a count by level: the first step is the level of the feature; a lower or equal level, or a different unit, is a hint", () => {
    const text = "Once you use this feature, you can't use it again until you finish a long rest. At 17th level, you can use it twice between long rests.";
    expect(uses(text, { level: 3 })).toEqual({
      amount: { kind: "fixed", n: 1 },
      unit: "long-rest",
      steps: [
        { from: 3, value: 1 },
        { from: 17, value: 2 },
      ],
    });
    expect(uses(text.replace("17th", "2nd"), { level: 3 })).toBe("hint");
    expect(uses(text.replace("between long rests", "between short rests"))).toBe("hint");
    expect(
      uses("Once you use this feature, you must finish a short or long rest before you can use it again. At 17th level, you can use it twice before a rest."),
    ).toEqual({
      amount: { kind: "fixed", n: 1 },
      unit: "short-rest",
      steps: [
        { from: 1, value: 1 },
        { from: 17, value: 2 },
      ],
    });
  });

  test("the rest of the turn is not a rest", () => {
    expect(uses("You can use it twice, for the rest of the turn.")).toBe("hint");
  });
});

describe("the frequency of a suggestion", () => {
  const LONG = "~:orcpub.dnd.e5.units/long-rest";
  test("is what the uses control writes for the same choice", () => {
    expect(suggestedFrequency(fixed(1, "short-rest"))).toEqual({ "~:units": "~:orcpub.dnd.e5.units/short-rest", "~:amount": 1 });
    expect(suggestedFrequency(fixed(2, "day"))).toEqual({ "~:units": "~:orcpub.dnd.e5.units/day", "~:amount": 2 });
    expect(suggestedFrequency({ amount: { kind: "prof" }, unit: "long-rest" })).toEqual({ "~:units": LONG, "~:amount": { "~:prof-bonus": true } });
    expect(suggestedFrequency({ amount: { kind: "ability", ability: "wis" }, unit: "long-rest" })).toEqual({
      "~:units": LONG,
      "~:amount": { "~:ability": "~:wis", "~:min": 1 },
    });
  });
});
