// Spec: docs/design/2014-engine.md ("Spell casting, preparation, and
// upcasting") and docs/design/spells-panel.md ("Preparing spells").

import { describe, expect, it } from "vitest";
import { setPreparedSpells } from "../rules2014/spell-helpers.ts";
import { preparedStatus, prepareKind } from "./prepare.ts";
import { classCharacter2014, classCharacter2024, played2014, played2024, playedEntity, playedEntity2024 } from "./testing.ts";

const CLERIC_5 = classCharacter2014({ cleric: 5 });
/** Spells of the Cleric list that are not Life Domain spells. */
const CHANGEABLE = ["command", "bane", "guiding-bolt", "healing-word", "aid", "hold-person", "silence", "bestow-curse", "clairvoyance"];
const cleric = (spells: readonly string[]) => playedEntity(setPreparedSpells(CLERIC_5, "cleric", spells));

describe("the prepared spells of a class", () => {
  it("are over the limit with 5 changeable spells and a limit of 4, and the Domain spells do not count", () => {
    const { built } = cleric(CHANGEABLE.slice(0, 5));
    const character = played2014({ ...built, spellcasting: built.spellcasting.map((caster) => ({ ...caster, preparedCount: 4 })) });
    expect(prepareKind(character, { key: "bless", level: 1, source: "cleric" })).toBe("always");
    expect(prepareKind(character, { key: "command", level: 1, source: "cleric" })).toBe("can-change");
    expect(preparedStatus(character)).toEqual([{ classKey: "cleric", prepared: 5, limit: 4, status: "over", remove: 1, left: -1 }]);
  });

  it("are under or at the limit of a level 5 Cleric with Wisdom 16", () => {
    expect(preparedStatus(cleric([]))).toEqual([{ classKey: "cleric", prepared: 0, limit: 8, status: "under", remove: 0, left: 8 }]);
    expect(preparedStatus(cleric(CHANGEABLE.slice(0, 8)))[0]).toMatchObject({ prepared: 8, status: "at", left: 0 });
    expect(preparedStatus(cleric(CHANGEABLE))[0]).toMatchObject({ prepared: 9, status: "over", remove: 1 });
  });

  it("do not count a stored Domain spell", () => {
    expect(preparedStatus(cleric(["bless", "command"]))[0].prepared).toBe(1);
  });

  it("have no limit when the class has none", () => {
    const { built } = cleric(CHANGEABLE);
    const character = played2014({ ...built, spellcasting: built.spellcasting.map(({ preparedCount: _, ...caster }) => caster) });
    expect(preparedStatus(character)).toEqual([{ classKey: "cleric", prepared: 9, limit: null, status: "no-limit", remove: 0, left: null }]);
  });

  it("are at most the spells of a spellbook", () => {
    const { built } = playedEntity(classCharacter2014({ wizard: 1 }));
    const wizard = (prepared: readonly string[]) =>
      played2014({
        ...built,
        spellcasting: built.spellcasting.map((caster) => ({ ...caster, spells: ["sleep"], spellbook: ["sleep"], prepared, preparedCount: 3 })),
      });
    expect(preparedStatus(wizard([]))[0]).toMatchObject({ prepared: 0, status: "under", left: 1 });
    expect(preparedStatus(wizard(["sleep"]))[0]).toMatchObject({ prepared: 1, status: "under", left: 0 });
  });

  it("have a status for each class that prepares, in the order of the classes", () => {
    const character = playedEntity(setPreparedSpells(classCharacter2014({ cleric: 3, wizard: 2, sorcerer: 1 }), "cleric", ["command", "aid"]));
    expect(preparedStatus(character).map(({ classKey, prepared }) => [classKey, prepared])).toEqual([
      ["cleric", 2],
      ["wizard", 0],
    ]);
  });
});

describe("the prepare kind", () => {
  it("is known or a cantrip for a class or a race that does not prepare", () => {
    const warlock = playedEntity(classCharacter2014({ warlock: 5 }, [["race", "tiefling"]]));
    expect(preparedStatus(warlock)).toEqual([]);
    const kinds = [
      { key: "hex", level: 1, source: "warlock" },
      { key: "hellish-rebuke", level: 1, source: "tiefling" },
      { key: "eldritch-blast", level: 0, source: "warlock" },
    ].map((spell) => prepareKind(warlock, spell));
    expect(kinds).toEqual(["known", "known", "cantrip"]);
  });

  it("is always for a spell that a 2024 record gives, and can-change for the spells of a class", () => {
    const ranger = playedEntity2024(classCharacter2024("srd52:ranger", 5));
    expect(prepareKind(ranger, { key: "srd52:hunters-mark", level: 1, source: "srd52:ranger" })).toBe("always");
    const { spell } = ranger.built.spellcasting[0].prepared[0];
    expect(prepareKind(ranger, { key: spell, level: 1, source: "srd52:ranger" })).toBe("can-change");
    expect(prepareKind(ranger, { key: "srd52:guidance", level: 0, source: "srd52:druid" })).toBe("cantrip");
  });
});

describe("the prepared spells of a 2024 class", () => {
  it("have the count of the class table", () => {
    const { built } = playedEntity2024(classCharacter2024("srd52:cleric", 5));
    const [entry] = built.spellcasting;
    const status = (count: number) => preparedStatus(played2024({ ...built, spellcasting: [{ ...entry, prepared: entry.prepared.slice(0, count) }] }))[0];
    expect(entry.preparedCount).toBe(9);
    expect(status(9)).toEqual({ classKey: "srd52:cleric", prepared: 9, limit: 9, status: "at", remove: 0, left: 0 });
    expect(status(7)).toMatchObject({ status: "under", left: 2 });
  });
});
