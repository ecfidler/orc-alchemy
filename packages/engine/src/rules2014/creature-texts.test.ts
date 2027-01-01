// The strict readers of the texts of a stat block (docs/design/wild-shape.md "How the numbers are made").

import { describe, expect, it } from "vitest";
import { getSrd51Monsters } from "./built-in.ts";
import { DAMAGE_TYPES_2014 } from "./constants.ts";
import {
  contentFor2014,
  isCreatureAttack2014,
  readCreatureAttack2014,
  readCreatureConditions2014,
  readCreatureDamageTypes2014,
  readCreatureSenses2014,
  readCreatureSpeed2014,
  srd51Catalogs,
} from "./index.ts";

const { monsters = [] } = getSrd51Monsters();
const BITE = "Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage.";

describe("the speed of a creature", () => {
  it("has the walking speed, the other speeds and the hover", () => {
    expect(readCreatureSpeed2014("30 ft., climb 20 ft., fly 60 ft. (hover)")).toEqual({ walk: 30, speeds: { climb: 20, fly: 60 }, hover: true });
    expect(readCreatureSpeed2014("40 ft.")).toEqual({ walk: 40, speeds: {} });
  });

  it("can have spaces at the ends and capital letters", () => {
    expect(readCreatureSpeed2014(" 0 Ft., Swim 40 ft. ")).toEqual({ walk: 0, speeds: { swim: 40 } });
  });

  it.each(["", "fast", "30 ft", "30ft.", "30 ft. (40 ft. in wolf form)", "30 ft., 20 ft.", "30 ft., fly 60 ft., fly 20 ft.", "fly 60 ft."])(
    "does not read %j",
    (text) => expect(readCreatureSpeed2014(text)).toBeNull(),
  );

  it("is read for each SRD creature but the lycanthropes with a second speed", () => {
    const missed = monsters.filter(({ speed }) => !readCreatureSpeed2014(speed)).map(({ key }) => key);
    expect(missed).toEqual(["werebear", "wereboar", "weretiger", "werewolf"]);
  });
});

describe("the senses of a creature", () => {
  it("have their range and their note, and the passive Perception", () => {
    expect(readCreatureSenses2014("blindsight 60 ft. (blind beyond this radius), Darkvision 30 ft., Passive Perception 14 ")).toEqual({
      senses: { blindsight: { range: 60, note: "blind beyond this radius" }, darkvision: { range: 30 } },
      passivePerception: 14,
    });
    expect(readCreatureSenses2014("")).toEqual({ senses: {} });
  });

  it.each(["keen", "blindsight 30 ft. or 10 ft. while deafened", "darkvision 60", "passive Perception 14, darkvision 60 ft."])("does not read %j", (text) =>
    expect(readCreatureSenses2014(text)).toBeNull(),
  );

  it("are read for each SRD creature but the grimlock", () => {
    expect(monsters.filter(({ senses = "" }) => !readCreatureSenses2014(senses)).map(({ key }) => key)).toEqual(["grimlock"]);
  });
});

describe("the attack of a creature", () => {
  it("has its numbers as printed and the rest of the text", () => {
    expect(readCreatureAttack2014(`${BITE} If the target is a creature, it must succeed.`)).toEqual({
      kind: "melee",
      with: "weapon",
      attackBonus: 4,
      reach: "reach 5 ft.",
      target: "one target",
      damage: { average: 7, dice: "2d4+2", type: "piercing" },
      rest: "If the target is a creature, it must succeed.",
    });
    expect(readCreatureAttack2014(BITE)?.rest).toBe("");
  });

  it("can be thrown, have a flat damage and have a second damage", () => {
    const text =
      "MELEE or Ranged Spell Attack: −1 to hit, reach 5 ft. or range 20/60 ft., one creature. Hit: 1 Piercing damage plus 7 (2d6 – 1) fire damage, and it burns.";
    expect(readCreatureAttack2014(` ${text} `)).toEqual({
      kind: "melee-or-ranged",
      with: "spell",
      attackBonus: -1,
      reach: "reach 5 ft. or range 20/60 ft.",
      target: "one creature",
      damage: { average: 1, type: "piercing" },
      extraDamage: { average: 7, dice: "2d6-1", type: "fire" },
      rest: "and it burns.",
    });
  });

  it("leaves a second damage with a condition in the text", () => {
    const text = BITE.replace("damage.", "damage plus 3 (1d6) fire damage if the target is prone.");
    expect(readCreatureAttack2014(text)).toMatchObject({ rest: "plus 3 (1d6) fire damage if the target is prone." });
    expect(readCreatureAttack2014(text)).not.toHaveProperty("extraDamage");
  });

  it("that cannot be read is told apart from an entry that is no attack", () => {
    const web = "Ranged Weapon Attack: +5 to hit, range 30/60 ft., one creature. Hit: The target is restrained by webbing.";
    expect([isCreatureAttack2014(web), readCreatureAttack2014(web)]).toEqual([true, null]);
    expect([isCreatureAttack2014("Claws. A big swipe."), readCreatureAttack2014("Claws. A big swipe.")]).toEqual([false, null]);
    expect(readCreatureAttack2014(BITE.replace("piercing", "sharp"))).toBeNull();
  });

  it("is read for each SRD attack but the ones with another wording", () => {
    const entries = monsters.flatMap(({ key, traits = [], actions = [], reactions = [], legendaryActions }) =>
      [...traits, ...actions, ...reactions, ...(legendaryActions?.actions ?? [])].map(({ name, description }) => ({ id: `${key}/${name}`, description })),
    );
    const attacks = entries.filter(({ description }) => isCreatureAttack2014(description));
    const missed = attacks.filter(({ description }) => !readCreatureAttack2014(description)).map(({ id }) => id);
    expect(attacks).toHaveLength(514);
    expect(missed.toSorted()).toEqual([
      "aboleth/Tail",
      "bandit/Light Crossbow",
      "bugbear/Javelin",
      "druid/Quarterstaff",
      "dryad/Club",
      "ettercap/Web",
      "giant-spider/Web",
      "gladiator/Spear",
      "guardian-naga/Spit Poison",
      "lamia/Intoxicating Touch",
      "roper/Tendril",
      "rug-of-smothering/Smother",
      "salamander/Spear",
      "scout/Longbow",
      "vampire/Bite",
      "violet-fungus/Rotting Touch",
      "wererat/Bite",
    ]);
  });
});

describe("the defenses of a creature", () => {
  it("have the damage types of the SRD catalog", () => {
    expect(
      srd51Catalogs(contentFor2014({}))
        .damageTypes.map(({ key }) => key)
        .toSorted(),
    ).toEqual(DAMAGE_TYPES_2014);
  });

  it("are keys, and a part with a condition is one text as printed", () => {
    expect(readCreatureDamageTypes2014("Cold, fire; bludgeoning, piercing, and slashing from nonmagical attacks ")).toEqual([
      "cold",
      "fire",
      "bludgeoning, piercing, and slashing from nonmagical attacks",
    ]);
    expect(readCreatureConditions2014("charmed, Exhaustion")).toEqual(["charmed", "exhaustion"]);
    expect(readCreatureDamageTypes2014(undefined)).toEqual([]);
  });

  it("give only texts with a condition besides the keys, in all the SRD lists", () => {
    const damage = monsters.flatMap((one) => [one.damageResistances, one.damageImmunities, one.damageVulnerabilities].flatMap(readCreatureDamageTypes2014));
    const texts = [...new Set(damage.filter((part) => part.includes(" ")))];
    expect(texts.filter((text) => !/nonmagical|magic weapons|from spells/.test(text))).toEqual([]);
    expect(damage.filter((part) => !part.includes(" ") && !/^[a-z]+$/.test(part))).toEqual([]);
    expect(monsters.flatMap((one) => readCreatureConditions2014(one.conditionImmunities)).filter((part) => !/^[a-z]+$/.test(part))).toEqual([]);
  });
});
