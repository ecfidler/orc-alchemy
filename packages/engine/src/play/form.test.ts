// Spec: docs/design/wild-shape.md ("The life of a form", "Limited actions and
// traits" and "The form in the play state"). The names of the tests are those
// scenarios.

import { describe, expect, it } from "vitest";
import { exportCharacter, importCharacter } from "../orcbrew/index.ts";
import { getSrd51Monsters } from "../rules2014/built-in.ts";
import type { PlayedCharacter } from "./character.ts";
import { endConcentration, setConcentration } from "./concentration.ts";
import { activeConditions, addCondition, playValues, setExhaustion } from "./conditions.ts";
import { changeForm, creatureLimits, type FormStart, formHitPoints, formMayLast, formMayStay, keepForm, setFormSpent, startForm, turnBack } from "./form.ts";
import { hitDice, regainHitDie, spendHitDie } from "./hit-dice.ts";
import { damage, heal, setDeathSaves, setHitPoints } from "./hit-points.ts";
import { longRest, shortRest } from "./rest.ts";
import type { PlayForm, PlayState } from "./state.ts";
import { classCharacter2014, creature, played2014, playedEntity, playOf } from "./testing.ts";

const { monsters = [] } = getSrd51Monsters();
const wolf = creature("wolf");
const ape = creature("giant-ape");

const druid = played2014({ maxHitPoints: 38, hitPointDice: { d8: 8 }, classLevels: { druid: 8 } });
const druid16 = played2014({ maxHitPoints: 99, hitPointDice: { d8: 16 }, classLevels: { druid: 16 } });

type Form = FormStart & { hp?: number };
/** A play state in a form, with these hit points of the form. */
function inForm({ hp, ...start }: Form, changes: Partial<PlayState> = {}, character: PlayedCharacter = druid): PlayState {
  const play = startForm(playOf(character, changes), start);
  return hp === undefined ? play : setHitPoints(play, hp, character);
}
const asWolf = (hp?: number, changes?: Partial<PlayState>, character?: PlayedCharacter) =>
  inForm({ source: "wild-shape", creature: wolf, ...(hp !== undefined && { hp }) }, changes, character);
/** A form from the own cast of a spell, with its mark. */
const ownCast = (source: PlayForm["source"], changes: Partial<PlayState> = {}) =>
  inForm({ source, creature: ape, ownCast: true }, { concentration: source, ...changes });
const hitPointsOf = (play: PlayState) => play.form && formHitPoints(play.form, play.exhaustion);

describe("the start of a form", () => {
  it("has full hit points, nothing spent and only the keys that it needs", () => {
    expect(asWolf()).toEqual({
      ...playOf(druid),
      form: { source: "wild-shape", creature: wolf, currentHp: null, hitDiceSpent: 0, unmerged: [], spent: {} },
    });
    expect(hitPointsOf(asWolf())).toEqual({ current: 11, max: 11 });
  });

  it("leaves out the legendary actions, and for Shapechange the trait Spellcasting", () => {
    const lich = creature("lich");
    const names = (source: PlayForm["source"]) => inForm({ source, creature: lich }).form?.creature.traits?.map(({ name }) => name);
    expect(lich.legendaryActions).toBeDefined();
    expect(inForm({ source: "shapechange", creature: lich }).form?.creature).not.toHaveProperty("legendaryActions");
    expect(names("true-polymorph")).toContain("Spellcasting");
    expect(names("shapechange")).toEqual(names("true-polymorph")?.filter((name) => name !== "Spellcasting"));
    const onlySpells = { ...wolf, traits: [{ name: "Spellcasting", description: "" }] };
    expect(inForm({ source: "shapechange", creature: onlySpells }).form?.creature).not.toHaveProperty("traits");
  });
});

describe("another creature for the form that is on", () => {
  const dragon = { ...wolf, name: "Adult Red Dragon", hitPoints: { ...wolf.hitPoints, mean: 256 } };
  const smaller = { ...wolf, name: "Adult White Dragon", hitPoints: { ...wolf.hitPoints, mean: 200 } };
  const shapechange = (hp?: number) =>
    inForm({ source: "shapechange", creature: dragon, ownCast: true, unmerged: ["cloak"], ...(hp !== undefined && { hp }) }, { concentration: "shapechange" });

  it("Shapechange keeps the hit points, at most the average of the new creature, and the concentration", () => {
    const changed = changeForm(shapechange(100), { creature: smaller });
    expect(hitPointsOf(changed)).toEqual({ current: 100, max: 200 });
    expect(changed).toMatchObject({
      concentration: "shapechange",
      form: { creature: { name: "Adult White Dragon" }, ownCast: true, unmerged: [], hitDiceSpent: 0 },
    });
    expect(hitPointsOf(changeForm(shapechange(), { creature: smaller }))).toEqual({ current: 200, max: 200 });
    // A bigger creature after a smaller one does not raise them.
    expect(hitPointsOf(changeForm(changeForm(shapechange(), { creature: wolf }), { creature: dragon }))).toEqual({ current: 11, max: 256 });
  });

  it("Animal Shapes gives full hit points, also from somebody else, and with no form nothing changes", () => {
    const hurt = inForm({ source: "animal-shapes", creature: ape, hp: 3 }, { concentration: "bless" });
    const changed = changeForm(hurt, { creature: wolf });
    expect(hitPointsOf(changed)).toEqual({ current: 11, max: 11 });
    expect(changed.concentration).toBe("bless");
    expect(changeForm(playOf(druid), { creature: wolf })).toEqual(playOf(druid));
  });
});

describe("a True Polymorph that lasts", () => {
  it("the concentration ends, the form stays, and a new concentration on Bless does not end it", () => {
    const kept = keepForm(ownCast("true-polymorph"));
    expect(kept.concentration).toBeNull();
    expect(kept.form).toMatchObject({ creature: { key: "giant-ape" }, lasting: true });
    expect(kept.form).not.toHaveProperty("ownCast");
    expect(setConcentration(kept, "bless").form).toEqual(kept.form);
    expect(damage(kept, 157, druid).play.form).toBeUndefined();
  });

  it("no other form has it", () => {
    const received = inForm({ source: "true-polymorph", creature: ape }, { concentration: "bless" });
    for (const play of [received, ownCast("polymorph"), keepForm(ownCast("true-polymorph")), playOf(druid)]) {
      expect(keepForm(play)).toBe(play);
      expect(play.form ? formMayLast(play.form) : false).toBe(false);
    }
  });
});

describe("hit points in a form", () => {
  it("a Wolf with 11 hit points and 5 temporary ones takes 8 damage", () => {
    const { play, ...result } = damage(asWolf(11, { tempHp: 5 }), 8, druid);
    expect([play.tempHp, hitPointsOf(play)?.current, play.currentHp]).toEqual([0, 8, 38]);
    expect(result).toMatchObject({ outcome: "hurt", fromTemp: 5, formEnded: null, leftover: 0 });
  });

  it("a druid with 20 of 38 hit points in the form of a Wolf with 5 heals 10", () => {
    const deathSaves = { successes: 1, failures: 1 };
    const play = heal(asWolf(5, { currentHp: 20, deathSaves }), 10, druid);
    expect(hitPointsOf(play)).toEqual({ current: 11, max: 11 });
    expect(play).toMatchObject({ currentHp: 20, deathSaves });
  });

  it("exhaustion goes to 4 for a Brown Bear with 34 hit points, and they do not come back with the maximum", () => {
    const bear = inForm({ source: "wild-shape", creature: creature("brown-bear") });
    const halved = setExhaustion(bear, 4, druid);
    expect(hitPointsOf(halved)).toEqual({ current: 17, max: 17 });
    expect(halved.currentHp).toBe(19);
    expect(hitPointsOf(setExhaustion(halved, 3, druid))).toEqual({ current: 17, max: 34 });
    expect(setExhaustion(bear, 2, druid).form).toBe(bear.form);
  });

  it("the maximum of a Rat with 1 hit point stays 1 at exhaustion 4", () => {
    const rat = inForm({ source: "wild-shape", creature: creature("rat") });
    expect(hitPointsOf(setExhaustion(rat, 4, druid))).toEqual({ current: 1, max: 1 });
  });

  it("the sheet shows the hit points of the form, with no automatic Unconscious", () => {
    const play = asWolf(5, { currentHp: 0 });
    expect(playValues(play, druid)).toMatchObject({ currentHitPoints: 5, maxHitPoints: 11, conditions: [] });
    expect(activeConditions(turnBack(play), druid)).toEqual([{ condition: "unconscious", automatic: true }]);
  });

  it("the Hit Dice are those of the form, with its Constitution modifier", () => {
    const start = asWolf(4, { hitDiceSpent: { d8: 3 } });
    expect(hitDice(start, druid)).toEqual([{ die: "d8", size: 8, total: 2, left: 2 }]);
    const spent = spendHitDie(start, { die: "d8", roll: 2 }, druid);
    expect(spent?.healing).toBe(3);
    expect(spent?.play).toMatchObject({ hitDiceSpent: { d8: 3 }, form: { currentHp: 7, hitDiceSpent: 1 } });
    expect(spent && regainHitDie(spent.play, "d8", druid).form?.hitDiceSpent).toBe(0);
  });

  it("work for a character with no hit point maximum", () => {
    const none = played2014({ maxHitPoints: 0 });
    const play = asWolf(5, {}, none);
    expect(hitPointsOf(heal(play, 3, none))?.current).toBe(8);
    expect(damage(play, 9, none)).toMatchObject({ leftover: 4, outcome: "hurt", play: { currentHp: 0 } });
    expect(setHitPoints(play, 0, none)).not.toHaveProperty("form");
  });
});

describe("at 0 hit points", () => {
  it("a Wolf with 1 hit point and 20 normal hit points takes 10 damage", () => {
    const start = asWolf(1, { currentHp: 20 });
    const { play, ...result } = damage(start, 10, druid);
    expect(play).toEqual(playOf(druid, { currentHp: 11 }));
    expect(result).toMatchObject({ outcome: "hurt", leftover: 9, formEnded: start.form });
  });

  it("40 damage to a Wolf with 1 hit point, 9 normal hit points and a normal maximum of 30", () => {
    const character = played2014({ maxHitPoints: 30 });
    const at = (amount: number) => damage(asWolf(1, { currentHp: 9 }, character), amount, character);
    expect(at(40)).toMatchObject({ outcome: "instant-death", leftover: 39, play: { currentHp: 0, deathSaves: { failures: 3 } } });
    expect(at(39)).toMatchObject({ outcome: "down", leftover: 38 });
  });

  it("no damage is left when the damage is the hit points of the form", () => {
    const { play, outcome, leftover, formEnded } = damage(asWolf(11, { currentHp: 20 }), 11, druid);
    expect({ outcome, leftover, ended: formEnded?.creature.name }).toEqual({ outcome: "hurt", leftover: 0, ended: "Wolf" });
    expect(play).toEqual(playOf(druid, { currentHp: 20 }));
  });

  it("a concentration on Moonbeam from before the form stays, unless the normal hit points drop to 0 too", () => {
    const start = asWolf(1, { currentHp: 20, concentration: "moonbeam" });
    expect(damage(start, 16, druid)).toMatchObject({
      play: { concentration: "moonbeam" },
      concentrationSave: { spell: "moonbeam", dc: 10 },
      concentrationEnded: null,
    });
    // The DC is from the full damage, and not from the 20 that is left.
    expect(damage(asWolf(11, { concentration: "moonbeam" }), 31, druid).concentrationSave?.dc).toBe(15);
    expect(damage(start, 21, druid)).toMatchObject({ outcome: "down", play: { concentration: null }, concentrationSave: null, concentrationEnded: "moonbeam" });
  });

  it("ends the concentration on their own Polymorph, and keeps it on Animal Shapes", () => {
    for (const source of ["polymorph", "true-polymorph", "shapechange"] as const) {
      expect(damage(ownCast(source), 157, druid)).toMatchObject({ play: { concentration: null }, concentrationEnded: source, concentrationSave: null });
    }
    expect(damage(ownCast("animal-shapes"), 157, druid)).toMatchObject({ play: { concentration: "animal-shapes" }, concentrationSave: { dc: 78 } });
  });

  it("Set HP with 0 ends the form with no leftover damage", () => {
    expect(setHitPoints(asWolf(5, { currentHp: 20 }), 0, druid)).toEqual(playOf(druid, { currentHp: 20 }));
    expect(setHitPoints(ownCast("polymorph"), 0, druid)).toEqual(playOf(druid));
  });
});

describe("turn back", () => {
  it("a druid with 20 normal hit points in the form of a Wolf", () => {
    const play = playOf(druid, { currentHp: 20 });
    expect(turnBack(asWolf(3, { currentHp: 20 }))).toEqual(play);
    expect(turnBack(play)).toBe(play);
  });

  it("the mark on their own Animal Shapes stays, and the one on Polymorph ends", () => {
    expect(turnBack(ownCast("animal-shapes"))).toEqual(playOf(druid, { concentration: "animal-shapes" }));
    expect(turnBack(ownCast("polymorph"))).toEqual(playOf(druid));
    expect(turnBack(asWolf(3, { concentration: "bless" })).concentration).toBe("bless");
  });
});

describe("a form that ends by itself", () => {
  it("the player adds Unconscious to a druid in Wild Shape", () => {
    expect(addCondition(asWolf(), "unconscious")).toEqual(playOf(druid, { conditions: ["unconscious"] }));
    expect(addCondition(asWolf(), "stunned").form).toBeDefined();
  });

  it("the player adds Stunned to a Giant Ape from their own Polymorph", () => {
    expect(addCondition(ownCast("polymorph"), "stunned")).toEqual(playOf(druid, { conditions: ["stunned"] }));
    expect(addCondition(ownCast("polymorph"), "prone").form).toBeDefined();
  });

  it("the player adds Unconscious to a Giant Ape from a spell of somebody else", () => {
    const play = addCondition(inForm({ source: "polymorph", creature: ape }, { concentration: "bless" }), "unconscious");
    expect(play).toMatchObject({ concentration: null, form: { source: "polymorph" } });
  });

  it("the concentration ends, also the one of Animal Shapes", () => {
    for (const source of ["polymorph", "animal-shapes"] as const) expect(endConcentration(ownCast(source))).toEqual(playOf(druid));
    const other = asWolf(3, { concentration: "bless" });
    expect(endConcentration(other).form).toBe(other.form);
  });

  it("a lasting form does not end with a concentration", () => {
    const { ownCast: _, ...form } = ownCast("true-polymorph").form as PlayForm;
    const play = playOf(druid, { concentration: "bless", form: { ...form, lasting: true } });
    expect(endConcentration(play)).toEqual({ ...play, concentration: null });
  });

  it("death ends each form", () => {
    for (const play of [asWolf(), ownCast("animal-shapes"), inForm({ source: "polymorph", creature: ape })]) {
      expect(setExhaustion(play, 6, druid)).toEqual(playOf(druid, { currentHp: 19, exhaustion: 6 }));
      const deathSaves = { successes: 0, failures: 3 };
      expect(setDeathSaves(play, deathSaves)).toEqual(playOf(druid, { deathSaves }));
      expect(setDeathSaves(play, { successes: 0, failures: 2 }).form).toBe(play.form);
    }
  });
});

describe("a new form in a form", () => {
  it("a Wolf with 3 hit points transforms into the Wolf again", () => {
    const start = asWolf(3, { currentHp: 20 });
    expect(startForm(start, { source: "wild-shape", creature: wolf })).toEqual(asWolf(undefined, { currentHp: 20 }));
  });

  it("ends the concentration that carried the old form, unless it carries the new one", () => {
    const other = { source: "polymorph", creature: wolf } as const;
    expect(startForm(ownCast("shapechange"), other)).toMatchObject({ concentration: null, form: other });
    expect(startForm(ownCast("shapechange"), { source: "shapechange", creature: wolf, ownCast: true })).toMatchObject({
      concentration: "shapechange",
      form: { ownCast: true, creature: wolf },
    });
  });

  it("a druid in Wild Shape gets a Polymorph from somebody else, and the Giant Ape drops to 0", () => {
    const giantApe = startForm(asWolf(), { source: "polymorph", creature: ape });
    expect(damage(giantApe, hitPointsOf(giantApe)?.max ?? 0, druid).play).toEqual(playOf(druid));
  });
});

describe("conditions in a form", () => {
  it("Prone is on before the form, in it, and after Turn back", () => {
    const wolfForm = asWolf(undefined, { conditions: ["prone"] });
    expect([wolfForm.conditions, turnBack(wolfForm).conditions]).toEqual([["prone"], ["prone"]]);
  });
});

describe("a short rest in a form", () => {
  it("a Wolf with 4 of 11 hit points spends one d8 with the roll 5", () => {
    const start = asWolf(4, { currentHp: 20, hitDiceSpent: { d8: 1 } });
    const play = shortRest(start, druid, { hitDice: [{ die: "d8", roll: 5 }] });
    expect(play).toEqual({ ...start, form: { ...start.form, currentHp: 10, hitDiceSpent: 1 } });
  });

  it("gives back the limited actions with a short rest, and not the others", () => {
    const dragon = inForm({ source: "shapechange", creature: creature("adult-red-dragon") });
    const spent = setFormSpent(setFormSpent(dragon, "Fire Breath", 1), "Legendary Resistance", 2);
    expect(spent.form?.spent).toEqual({ "Fire Breath": 1, "Legendary Resistance": 2 });
    expect(shortRest(spent, druid).form?.spent).toEqual({ "Legendary Resistance": 2 });
  });
});

describe("a long rest in a form", () => {
  const STAY = { ateAndDrank: true, stayInForm: true };

  it("turns a level 8 druid in Wild Shape back, also with the pick to stay", () => {
    const play = asWolf(4, { currentHp: 5 });
    expect(longRest(play, druid, { ateAndDrank: true })).toEqual(playOf(druid));
    expect(longRest(play, druid, STAY)).toEqual(playOf(druid));
    expect(longRest(asWolf(), druid16, { ateAndDrank: true })).toEqual(playOf(druid16));
  });

  it("a level 16 druid stays in the form of the Wolf", () => {
    const start = asWolf(4, { currentHp: 5, hitDiceSpent: { d8: 10 }, exhaustion: 4 }, druid16);
    const play = longRest({ ...start, form: { ...(start.form as PlayForm), hitDiceSpent: 2 } }, druid16, STAY);
    expect(play).toEqual({ ...playOf(druid16, { hitDiceSpent: { d8: 2 }, exhaustion: 3 }), form: { ...asWolf().form, hitDiceSpent: 1 } });
    expect(hitPointsOf(play)).toEqual({ current: 11, max: 11 });
  });

  it("their own True Polymorph becomes a lasting one", () => {
    const { form, concentration } = longRest(ownCast("true-polymorph"), druid, STAY);
    expect(concentration).toBeNull();
    expect(form).toMatchObject({ source: "true-polymorph", lasting: true });
    expect(form).not.toHaveProperty("ownCast");
    expect(longRest(inForm({ source: "true-polymorph", creature: ape }), druid, STAY).form).not.toHaveProperty("lasting");
  });

  it("a lasting True Polymorph stays a lasting one", () => {
    const lasting = longRest(ownCast("true-polymorph"), druid, STAY);
    expect(longRest(lasting, druid, STAY)).toEqual(lasting);
  });

  it("only Wild Shape from druid level 16 and True Polymorph may stay", () => {
    const stays = (source: PlayForm["source"], character: PlayedCharacter) => formMayStay(inForm({ source, creature: wolf }).form as PlayForm, character);
    expect([stays("wild-shape", druid), stays("wild-shape", druid16), stays("true-polymorph", druid)]).toEqual([false, true, true]);
    expect((["polymorph", "shapechange", "animal-shapes"] as const).map((source) => stays(source, druid16))).toEqual([false, false, false]);
  });
});

describe("limited actions and traits", () => {
  const limitOf = (notes: string) => {
    const [limit] = creatureLimits({ actions: [{ name: "Web", description: "", notes }] });
    return limit && [limit.amount, limit.on];
  };

  it.each([
    ["1/Day", [1, "long"]],
    ["3/Day", [3, "long"]],
    ["Recharge 6", [1, "short"]],
    ["Recharge 5-6", [1, "short"]],
    ["Recharge 5–6", [1, "short"]],
    ["Recharge 5—6", [1, "short"]],
    ["Recharges after a Short or Long Rest", [1, "short"]],
    ["1/Turn", undefined],
    ["0/Day", undefined],
    ["3/Day each", undefined],
    ["Hybrid Form Only", undefined],
  ])("reads %s", (notes, limit) => expect(limitOf(notes)).toEqual(limit));

  it("counts the limits of the SRD file", () => {
    const counts: Record<string, number> = {};
    for (const { amount, on } of monsters.flatMap(creatureLimits)) counts[`${amount} ${on}`] = (counts[`${amount} ${on}`] ?? 0) + 1;
    // The 76 are 66 recharges on a roll and 10 "after a Short or Long Rest".
    expect(counts).toEqual({ "1 long": 12, "3 long": 27, "4 long": 2, "1 short": 76 });
  });

  it("the Web of a Giant Spider is spent, and a short rest gives it back", () => {
    const start = inForm({ source: "wild-shape", creature: creature("giant-spider") });
    const spent = setFormSpent(start, "Web", 9);
    expect(spent.form?.spent).toEqual({ Web: 1 });
    expect(shortRest(spent, druid)).toEqual(start);
    expect(setFormSpent(spent, "Web", 0)).toEqual(start);
    expect(setFormSpent(start, "Bite", 1)).toBe(start);
  });
});

describe("the form in the play state", () => {
  const entity = classCharacter2014({ druid: 8 });
  const character = playedEntity(entity);
  const file = (play: unknown) => JSON.stringify({ ...exportCharacter({ entity, play: playOf(character) }), play });

  it("a druid as a Wolf with 5 hit points comes back from a file", () => {
    const play: PlayState = asWolf(5, {}, character);
    const full = { ...play, form: { ...(play.form as PlayForm), keeps: ["int"], shownAc: { armor: null, shield: "shield" }, unmerged: ["a"] } } as PlayState;
    for (const one of [play, full]) {
      const imported = importCharacter(JSON.stringify(exportCharacter({ entity, play: one })));
      expect(imported.play).toEqual(one);
      expect(imported.storedPlay).toEqual({ ...one, currentHp: null });
    }
  });

  it("a version 3 file with no form imports as today", () => {
    const play = playOf(character);
    const imported = importCharacter(file(play));
    expect(imported.play).toEqual(play);
    expect([imported.play, imported.storedPlay].some((one) => "form" in one)).toBe(false);
  });

  it("a form that is not valid is no form, and the rest of the play state stays", () => {
    const play = asWolf(5, { currentHp: 7 }, character);
    const { creature: _, ...noCreature } = play.form as PlayForm;
    for (const form of [null, "wolf", noCreature, { ...play.form, source: "potion" }, { ...play.form, currentHp: 0 }]) {
      const imported = importCharacter(file({ ...play, form }));
      expect([imported.play, imported.storedPlay]).toEqual([playOf(character, { currentHp: 7 }), playOf(character, { currentHp: 7 })]);
      expect("form" in imported.play).toBe(false);
    }
  });

  it("limits the counts of the form", () => {
    const play = inForm({ source: "wild-shape", creature: creature("giant-spider") }, {}, character);
    const form = { ...play.form, currentHp: 99, hitDiceSpent: 9, spent: { Web: 4, Bite: 1 } };
    expect(importCharacter(file({ ...play, form })).play.form).toEqual({ ...form, currentHp: 26, hitDiceSpent: 4, spent: { Web: 1 } });
  });
});
