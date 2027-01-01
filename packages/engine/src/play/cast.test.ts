// Spec: docs/design/2014-engine.md ("Concentration" and "Spell casting,
// preparation, and upcasting") and docs/design/sheet-interactivity.md
// ("Casting a spell").

import { describe, expect, it } from "vitest";
import type { ClassSpellcasting2014 } from "../rules2014/built.ts";
import { getRecord2014, listRecords2014 } from "../rules2014/evaluate.ts";
import { select2014 } from "../rules2014/lifecycle.ts";
import { setPreparedSpells } from "../rules2014/spell-helpers.ts";
import { getRecord as getRecord2024 } from "../rules2024/evaluate.ts";
import { type CastableSpell, type CastPick, castEligibility, castSpell } from "./cast.ts";
import type { PlayedCharacter } from "./character.ts";
import { startForm } from "./form.ts";
import { slotPools, spendSlot } from "./slots.ts";
import type { PlayState } from "./state.ts";
import { classCharacter2014, classCharacter2024, creature, played2014, played2024, playedEntity, playedEntity2024, playOf } from "./testing.ts";

const spell = (key: string): CastableSpell => {
  const record = getRecord2014("spells", key);
  if (!record) throw new Error(`No spell ${key}`);
  return record;
};
const spell2024 = (key: string): CastableSpell => {
  const record = getRecord2024("spells", `srd52:${key}`);
  if (!record) throw new Error(`No spell ${key}`);
  return { ...record, key: `srd52:${key}` };
};

const caster = (fields: Partial<ClassSpellcasting2014>): ClassSpellcasting2014 => ({
  classKey: "sorcerer",
  ability: "cha",
  progression: "full",
  saveDc: 15,
  attackBonus: 7,
  knownMode: "schedule",
  maxSpellLevel: 5,
  cantrips: [],
  spells: [],
  prepared: [],
  alwaysPrepared: [],
  ritualOnly: [],
  atWill: [],
  specialSpells: [],
  ...fields,
});

/** A character with slots of levels 1 to 5, and two Pact Magic slots of level 2. */
const casting = (fields: Partial<ClassSpellcasting2014>, more: Parameters<typeof played2014>[0] = {}) =>
  played2014({ maxHitPoints: 30, spellSlots: [4, 3, 3, 0, 2, 0, 0, 0, 0], pactSlots: { count: 2, level: 2 }, spellcasting: [caster(fields)], ...more });
const spentSlots = (regular: Record<string, number>, pact = 0) => ({ slotsSpent: { regular, pact } });
const slot = (level: number): CastPick => ({ kind: "slot", slot: { kind: "regular", level } });
const PACT: CastPick = { kind: "slot", slot: { kind: "pact" } };
const uses = (id: string): CastPick => ({ kind: "uses", id });

/** The ways of a spell as short texts: "slot 3: 2 left". */
const waysOf = (play: PlayState, character: PlayedCharacter, of: CastableSpell) =>
  castEligibility(play, character, of).ways.map((way) => {
    if (way.kind === "free") return `free: ${way.reason}`;
    if (way.kind === "uses") return `uses ${way.id} at ${way.level}: ${way.left} left${way.pactSlotsLeft === null ? "" : `, ${way.pactSlotsLeft} pact slots`}`;
    return `${way.pool} ${way.level}: ${way.left} left`;
  });

const expectCast = (result: ReturnType<typeof castSpell>) => {
  if (!result.ok) throw new Error(`Not cast: ${result.reason}`);
  return result;
};

describe("a cast with a spell slot", () => {
  const sorcerer = casting({ spells: ["fireball", "magic-missile", "invisibility", "bless", "hold-person"] });

  it("spends the slot, gives the dice, and gives the play state before it", () => {
    const wizard = casting({ classKey: "wizard", knownMode: "acquire", spells: ["fireball"], spellbook: ["fireball"], prepared: ["fireball"] });
    const play = playOf(wizard, spentSlots({ 5: 1 }));
    const result = expectCast(castSpell(play, wizard, spell("fireball"), slot(5)));
    expect(result.play).toEqual({ ...play, slotsSpent: { regular: { 5: 2 }, pact: 0 } });
    expect(result).toMatchObject({ level: 5, upcast: { kind: "dice", added: 2, die: 6, total: "10d6" }, concentrationEnded: null });
    expect(result.undo).toBe(play);
  });

  it("can use the slots of its level and higher, then the Pact Magic slots", () => {
    expect(waysOf(playOf(sorcerer, spentSlots({ 2: 3 })), sorcerer, spell("magic-missile"))).toEqual([
      "regular 1: 4 left",
      "regular 2: 0 left",
      "regular 3: 3 left",
      "regular 5: 2 left",
      "pact 2: 2 left",
    ]);
    expect(waysOf(playOf(sorcerer), sorcerer, spell("fireball"))).toEqual(["regular 3: 3 left", "regular 5: 2 left"]);
  });

  it("spends a Pact Magic slot apart from the regular ones", () => {
    const result = expectCast(castSpell(playOf(sorcerer), sorcerer, spell("magic-missile"), PACT));
    expect(result).toMatchObject({ level: 2, upcast: { kind: "count", added: 1, unit: "dart" }, play: spentSlots({}, 1) });
  });

  it("has a no-slots reason when no slot of the level or higher is left", () => {
    const play = playOf(sorcerer, spentSlots({ 3: 3, 5: 2 }));
    expect(castEligibility(play, sorcerer, spell("fireball")).refusal).toBe("no-slots");
    expect(castSpell(play, sorcerer, spell("fireball"), slot(3))).toEqual({ ok: false, reason: "no-slots" });
    const noSlots = casting({ spells: ["fireball"] }, { spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0], pactSlots: null });
    expect(castEligibility(playOf(noSlots), noSlots, spell("fireball"))).toEqual({ ways: [], refusal: "no-slots" });
  });

  it("refuses a pool that is spent or that cannot cast the spell, also when another one is open", () => {
    const play = playOf(sorcerer, spentSlots({ 3: 3 }));
    const reasonOf = (pick: CastPick) => castSpell(play, sorcerer, spell("fireball"), pick);
    expect(reasonOf(slot(3))).toEqual({ ok: false, reason: "no-slots" });
    for (const pick of [slot(1), slot(4), PACT, uses("a"), { kind: "free" } as const]) expect(reasonOf(pick)).toEqual({ ok: false, reason: "no-such-way" });
  });

  it("needs a known and prepared spell", () => {
    const cleric = casting({ classKey: "cleric", knownMode: "all", spells: ["bless", "bane"], prepared: ["bless"], alwaysPrepared: ["cure-wounds"] });
    const refusalOf = (key: string) => castEligibility(playOf(cleric), cleric, spell(key)).refusal;
    expect([refusalOf("bless"), refusalOf("cure-wounds"), refusalOf("bane"), refusalOf("fireball")]).toEqual([null, null, "not-prepared", "unknown"]);
  });

  it("is not possible in 2024 armor without training", () => {
    const wizard = playedEntity2024(classCharacter2024("srd52:wizard", 5));
    const [known] = wizard.built.spellcasting[0].prepared;
    const prepared = spell2024(known.spell.slice("srd52:".length));
    expect(castEligibility(playOf(wizard), wizard, prepared).refusal).toBeNull();
    const blocked = played2024({ ...wizard.built, spellcastingBlocked: true });
    expect(castEligibility(playOf(blocked), blocked, prepared)).toEqual({ ways: [], refusal: "blocked" });
  });
});

describe("the concentration of a cast", () => {
  const sorcerer = casting({ cantrips: ["guidance"], spells: ["bless", "hold-person", "magic-missile"] });
  const blessed = playOf(sorcerer, { concentration: "bless" });

  it("reports a conflict and changes nothing without confirmation", () => {
    expect(castSpell(blessed, sorcerer, spell("hold-person"), slot(2))).toEqual({ ok: false, reason: "concentration", spell: "bless" });
  });

  it("moves to the new spell with confirmation, and comes back with the undo", () => {
    const result = expectCast(castSpell(blessed, sorcerer, spell("hold-person"), slot(2), { endConcentration: true }));
    expect(result).toMatchObject({ concentrationEnded: "bless", play: { concentration: "hold-person", ...spentSlots({ 2: 1 }) } });
    expect(result.undo).toEqual(blessed);
  });

  it("has no conflict for the same spell, and for a spell without concentration", () => {
    expect(expectCast(castSpell(blessed, sorcerer, spell("bless"), slot(1))).play.concentration).toBe("bless");
    expect(expectCast(castSpell(blessed, sorcerer, spell("magic-missile"), slot(1))).play.concentration).toBe("bless");
    expect(expectCast(castSpell(playOf(sorcerer), sorcerer, spell("bless"), slot(1))).play.concentration).toBe("bless");
  });

  it("ends the form that the old concentration carried, also for the same spell", () => {
    const wolf = startForm(blessed, { source: "polymorph", creature: creature("wolf"), ownCast: true });
    const castInForm = (key: string, pick: CastPick) => expectCast(castSpell(wolf, sorcerer, spell(key), pick, { endConcentration: true }));
    expect(castInForm("hold-person", slot(2)).play).not.toHaveProperty("form");
    expect(castInForm("bless", slot(1)).play).not.toHaveProperty("form");
    expect(castInForm("magic-missile", slot(1)).play.form).toBe(wolf.form);
  });

  it("starts with a cantrip, which spends nothing", () => {
    const result = expectCast(castSpell(playOf(sorcerer), sorcerer, spell("guidance"), { kind: "free" }));
    expect(result.play).toEqual(playOf(sorcerer, { concentration: "guidance" }));
  });

  it("reports a spent slot before the conflict", () => {
    const play = { ...blessed, ...spentSlots({ 2: 3, 3: 3, 5: 2 }, 2) };
    expect(castSpell(play, sorcerer, spell("hold-person"), slot(2))).toEqual({ ok: false, reason: "no-slots" });
  });
});

describe("a cast with no slot", () => {
  it("is free for a cantrip, an at-will spell and a ritual-only spell", () => {
    const warlock = casting({ cantrips: ["light"], atWill: ["mage-armor"], ritualOnly: ["alarm"] });
    const freeOf = (key: string) => waysOf(playOf(warlock), warlock, spell(key));
    expect([freeOf("light"), freeOf("mage-armor"), freeOf("alarm")]).toEqual([["free: cantrip"], ["free: at-will"], ["free: ritual"]]);
    expect(expectCast(castSpell(playOf(warlock), warlock, spell("alarm"), { kind: "free" })).play).toEqual(playOf(warlock));
  });

  it("is a ritual for a prepared 2024 Ritual spell, which can use a slot too", () => {
    const cleric = playedEntity2024(classCharacter2024("srd52:cleric", 5));
    const [entry] = cleric.built.spellcasting;
    const augury = { spell: "srd52:augury", name: "Augury", level: 2, ritual: true, concentration: false };
    const prepared = played2024({ ...cleric.built, spells: [], spellcasting: [{ ...entry, prepared: [augury] }] });
    expect(waysOf(playOf(prepared), prepared, spell2024("augury"))).toEqual(["free: ritual", "regular 2: 3 left", "regular 3: 2 left"]);
  });

  it("is a ritual for a spell of a 2024 spellbook that is not prepared", () => {
    const wizard = playedEntity2024(classCharacter2024("srd52:wizard", 5));
    const [entry] = wizard.built.spellcasting;
    if (!entry.spellbook) throw new Error("No spellbook");
    const mark = (key: string, ritual: boolean) => ({ spell: `srd52:${key}`, name: key, level: 1, ritual, concentration: false });
    const spellbook = { ...entry.spellbook, spells: [mark("alarm", true), mark("shield", false)], ritualSpells: [mark("alarm", true)] };
    const character = played2024({ ...wizard.built, spells: [], spellcasting: [{ ...entry, prepared: [], spellbook }] });
    expect(waysOf(playOf(character), character, spell2024("alarm"))).toEqual(["free: ritual"]);
    expect(castEligibility(playOf(character), character, spell2024("shield"))).toEqual({ ways: [], refusal: "not-prepared" });
  });
});

describe("a spell with its own uses", () => {
  const warlock = playedEntity(classCharacter2014({ warlock: 13 }, [["race", "tiefling"]]));

  it("spends the use of its Mystic Arcanum, and no slot", () => {
    const [sixth, seventh] = warlock.built.spellcasting[0].specialSpells.filter((entry) => entry.mysticArcanumLevel);
    const id = `class/warlock/mystic-arcanum-spell-level-6/${sixth.spell}`;
    const arcanum = { ...spell(sixth.spell), concentration: false };
    const result = expectCast(castSpell(playOf(warlock), warlock, arcanum, uses(id)));
    expect(result.play).toEqual(playOf(warlock, { spent: { [id]: 1 } }));
    expect(castEligibility(result.play, warlock, arcanum).refusal).toBe("no-uses");
    expect(castSpell(result.play, warlock, arcanum, uses(id))).toEqual({ ok: false, reason: "no-uses" });
    expect(castEligibility(result.play, warlock, spell(seventh.spell)).refusal).toBeNull();
  });

  it("spends the use of its invocation and a Pact Magic slot", () => {
    const cost = {
      featureId: "class/warlock/invocation/thief",
      featureName: "Thief of Five Fates",
      usesPactSlot: true,
      uses: { amount: 1, recharge: "long-rest" },
    };
    const special = { spell: "bane", source: "thief", level: 1, uses: { amount: 1, recharge: "long-rest" }, invocationCost: cost };
    const character = casting({ classKey: "warlock", specialSpells: [special as ClassSpellcasting2014["specialSpells"][number]] });
    const play = playOf(character);
    const bane = spell("bane");
    expect(waysOf(play, character, bane)).toEqual([`uses ${cost.featureId} at 2: 1 left, 2 pact slots`]);
    const result = expectCast(castSpell(play, character, bane, uses(cost.featureId)));
    expect(result.play).toEqual({ ...play, ...spentSlots({}, 1), spent: { [cost.featureId]: 1 }, concentration: "bane" });
    expect(result).toMatchObject({ level: 2, undo: play });
    const refusalOf = (changes: Partial<PlayState>) => castEligibility(playOf(character, changes), character, bane).refusal;
    expect(refusalOf(spentSlots({}, 2))).toBe("no-pact-slot");
    expect(refusalOf({ spent: { [cost.featureId]: 1 } })).toBe("no-uses");
    // The reason is the one of the picked way, also when a slot is open or when the slots are spent too.
    const alsoKnown = casting({ spells: ["bane"], specialSpells: character.built.spellcasting[0].specialSpells });
    const reasonOf = (changes: Partial<PlayState>) => castSpell(playOf(alsoKnown, changes), alsoKnown, bane, uses(cost.featureId));
    expect(reasonOf(spentSlots({}, 2))).toEqual({ ok: false, reason: "no-pact-slot" });
    expect(reasonOf({ spent: { [cost.featureId]: 1 } })).toEqual({ ok: false, reason: "no-uses" });
    expect(reasonOf({ ...spentSlots({ 1: 4, 2: 3, 3: 3, 5: 2 }, 2), spent: { [cost.featureId]: 1 } })).toEqual({ ok: false, reason: "no-uses" });
  });

  it("has a use for each SRD invocation that needs a Pact Magic slot", () => {
    const empty = classCharacter2014({ warlock: 1 });
    const base = { ...empty, selections: empty.selections.filter(({ key }) => key !== "class") };
    const costly = listRecords2014("invocations").filter(({ record }) => record.spellGrants?.some(({ usesPactSlot }) => usesPactSlot));
    expect(costly).toHaveLength(7);
    for (const { key, record } of costly) {
      const levels = Array.from({ length: 9 }, (_, i) => ({ key: `level-${i + 1}` }));
      const picks = [
        { key: "levels", options: levels },
        { key: "eldritch-invocations", options: [{ key }] },
      ];
      const character = playedEntity({ ...base, selections: [...base.selections, { key: "class", options: [{ key: "warlock", selections: picks }] }] });
      const id = `class/warlock/invocation/${key}`;
      const [grant] = record.spellGrants ?? [];
      const result = expectCast(castSpell(playOf(character), character, spell(grant.spell), uses(id)));
      expect(result).toMatchObject({ level: 5, play: { ...spentSlots({}, 1), spent: { [id]: 1 } } });
    }
  });

  it("casts a race spell at its own level", () => {
    const rebuke = spell("hellish-rebuke");
    const id = "innate/tiefling/hellish-rebuke";
    const tiefling = playedEntity(classCharacter2014({ fighter: 5 }, [["race", "tiefling"]]));
    expect(waysOf(playOf(tiefling), tiefling, rebuke)).toEqual([`uses ${id} at 2: 1 left`]);
    expect(expectCast(castSpell(playOf(tiefling), tiefling, rebuke, uses(id)))).toMatchObject({ level: 2, upcast: { total: "3d10" } });
    // A caster has slots of level 2, and the spell of the race does not use them.
    const cleric = playedEntity(classCharacter2014({ cleric: 5 }, [["race", "tiefling"]]));
    expect(waysOf(playOf(cleric), cleric, rebuke)).toEqual([`uses ${id} at 2: 1 left`]);
    expect(castEligibility(playOf(cleric, { spent: { [id]: 1 } }), cleric, rebuke).refusal).toBe("no-uses");
  });

  it("can use a slot too: Signature Spells in 2014, and a granted spell in 2024", () => {
    const special = { spell: "fireball", source: "signature-spells", alwaysPrepared: true, uses: { amount: 1, recharge: "short-rest" as const } };
    const wizard = casting({ classKey: "wizard", knownMode: "acquire", alwaysPrepared: ["fireball"], specialSpells: [special] });
    const id = "class/wizard/signature-spells/fireball";
    expect(waysOf(playOf(wizard), wizard, spell("fireball"))).toEqual([`uses ${id} at 3: 1 left`, "regular 3: 3 left", "regular 5: 2 left"]);
    const ranger = playedEntity2024(classCharacter2024("srd52:ranger", 5));
    const mark = waysOf(playOf(ranger), ranger, spell2024("hunters-mark"));
    expect(mark[0]).toMatch(/^uses spell\/srd52:ranger\/srd52:hunters-mark at 1: \d left$/);
    expect(mark).toContain("regular 1: 4 left");
  });
});

describe("a spell of one source", () => {
  const innate = { spell: "bane", spellLevel: 1, ability: "cha", source: "tiefling", saveDc: 13, attackBonus: 5 } as const;
  const both = casting({ spells: ["bane"] }, { innateSpells: [{ ...innate, uses: { amount: 1, units: "orcpub.dnd.e5.units/long-rest" } }] as never });
  const ways = (source?: string) => waysOf(playOf(both), both, { ...spell("bane"), givenBy: source });

  it("has only the ways of that source: the class key, or the record that gives it", () => {
    expect(ways("sorcerer")).toEqual(
      ["slot 1", "slot 2", "slot 3", "slot 5"]
        .map((name) => expect.stringContaining(name.replace("slot", "regular")))
        .concat(expect.stringContaining("pact 2")),
    );
    expect(ways("tiefling")).toEqual(["uses innate/tiefling/bane at 1: 1 left"]);
    expect(ways()).toEqual([...ways("tiefling"), ...ways("sorcerer")]);
    expect(castEligibility(playOf(both), both, { ...spell("bane"), givenBy: "wizard" })).toEqual({ ways: [], refusal: "unknown" });
  });
});

describe("a cantrip that a feature gives", () => {
  it("is free, as a cantrip of the class list", () => {
    const special = { spell: "guidance", spellLevel: 0, source: "class/warlock/pact-of-the-tome" } as unknown as ClassSpellcasting2014["specialSpells"][number];
    const warlock = casting({ classKey: "warlock", specialSpells: [special] });
    expect(waysOf(playOf(warlock), warlock, spell("guidance"))).toEqual(["free: cantrip"]);
  });
});

describe("a feature with a slot cost", () => {
  it("spends a slot in the same way: Divine Smite", () => {
    const paladin = playedEntity(classCharacter2014({ paladin: 5 }));
    expect(paladin.built.features.find(({ id }) => id === "class/paladin/divine-smite")?.cost).toEqual({ kind: "slot" });
    expect(slotPools(playOf(paladin), paladin)).toEqual([
      { kind: "regular", level: 1, total: 4, left: 4 },
      { kind: "regular", level: 2, total: 2, left: 2 },
    ]);
    const smite = spendSlot(playOf(paladin), { kind: "regular", level: 2 }, paladin);
    expect(smite?.slotsSpent).toEqual({ regular: { 2: 1 }, pact: 0 });
    const spent = playOf(paladin, spentSlots({ 2: 2 }));
    expect(spendSlot(spent, { kind: "regular", level: 2 }, paladin)).toBeNull();
    expect(spendSlot(spent, { kind: "pact" }, paladin)).toBeNull();
  });

  it("can spend a Pact Magic slot, apart from the regular ones", () => {
    const character = playedEntity(classCharacter2014({ paladin: 5, warlock: 5 }));
    expect(spendSlot(playOf(character), { kind: "pact" }, character)).toEqual(playOf(character, spentSlots({}, 1)));
    expect(spendSlot(playOf(character), { kind: "regular", level: 3 }, character)).toBeNull();
  });
});

describe("a real 2014 character", () => {
  it("casts a prepared spell of the Cleric list", () => {
    const entity = setPreparedSpells(select2014(classCharacter2014({ cleric: 3 }), ["race"], "human"), "cleric", ["guiding-bolt"]);
    const cleric = playedEntity(entity);
    expect(castEligibility(playOf(cleric), cleric, spell("guiding-bolt")).refusal).toBeNull();
    expect(castEligibility(playOf(cleric), cleric, spell("command")).refusal).toBe("not-prepared");
  });
});
