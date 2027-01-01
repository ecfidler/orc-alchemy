// proficientSaves2014 and proficientSkills2014 repeat the proficiency rules of RULES_2014 for a form (form.ts). With no
// other bonus, the two give the same numbers.

import { describe, expect, it } from "vitest";
import type { Reader } from "../core/modifiers.ts";
import { classCharacter2014 } from "../play/testing.ts";
import { proficientSaves2014, proficientSkills2014 } from "./base-rules.ts";
import { type Built2014, type Entity2014, evaluate2014 } from "./index.ts";

/** A level 7 fighter that is a Champion: the autofill picks the one subclass of the SRD. */
const champion = classCharacter2014({ fighter: 7 });

describe("the saves and the skills from the proficiencies alone", () => {
  it.each<[string, Entity2014, (built: Built2014) => boolean]>([
    ["proficiency", classCharacter2014({ wizard: 5 }), (built) => built.skillProficiencies.length > 0 && built.savingThrowProficiencies.length > 0],
    ["expertise", classCharacter2014({ rogue: 6 }), (built) => built.expertise.length > 0],
    ["Jack of All Trades", classCharacter2014({ bard: 5 }), (built) => built.jackOfAllTrades],
    ["Remarkable Athlete", champion, (built) => built.remarkableAthlete],
  ])("are those of the character with %s", (_, entity, has) => {
    const { built } = evaluate2014(entity);
    const read: Reader<Built2014> = (key) => built[key];
    expect(has(built)).toBe(true);
    expect(proficientSaves2014(read)).toEqual(built.saveBonuses);
    expect(proficientSkills2014(read)).toEqual(built.skillBonuses);
  });
});
