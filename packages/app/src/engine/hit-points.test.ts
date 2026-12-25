import { beforeAll, describe, expect, test } from "vitest";
import type { PlayedEntity } from "./character-2014.ts";
import { loadEngine } from "./engine.ts";
import type { PlayState } from "./engine-2014.ts";
import { type HitPointAction, hitPointsChange } from "./hit-points.ts";
import { sheetOf } from "./sheet.ts";
import { strictCharacter } from "./test-characters.ts";
import { act, applied, testCharacter, withPlay } from "./test-play.ts";

beforeAll(() => loadEngine());

/** The status text of an action at 26 of 44 hit points. */
const status = (action: HitPointAction, play: Partial<PlayState> = {}) => act(testCharacter({ currentHp: 26, ...play }), hitPointsChange(action)).status;
const damage = (amount: number, play?: Partial<PlayState>) => status({ kind: "damage", amount }, play);

describe("the status texts", () => {
  test("of Damage name the part from the temporary hit points", () => {
    expect(damage(12)).toBe("12 damage.");
    expect(damage(12, { tempHp: 5 })).toBe("12 damage (5 from the temporary hit points).");
    expect(damage(5, { tempHp: 8 })).toBe("5 damage (5 from the temporary hit points).");
    expect(damage(75, { tempHp: 5 })).toBe("75 damage (5 from the temporary hit points): instant death.");
  });

  test("of Damage to 0 say what 0 hit points means; damage of 0 says nothing (ORC-486)", () => {
    expect(damage(30)).toBe("30 damage. 0 hit points: unconscious, make a death save.");
    expect(damage(70)).toBe("70 damage: instant death.");
    expect(damage(0, { tempHp: 4 })).toBe("");
    expect(damage(0, { currentHp: 0, deathSaves: { successes: 1, failures: 1 } })).toBe("");
  });

  test("of Damage at 0 hit points name the failure", () => {
    expect(damage(3, { currentHp: 0, deathSaves: { successes: 1, failures: 1 } })).toBe("3 damage at 0 hit points: one failure.");
    expect(damage(2, { currentHp: 0, deathSaves: { successes: 3, failures: 1 } })).toBe("2 damage: no longer stable, one failure.");
    // A dead character stays at three failures.
    expect(damage(3, { currentHp: 0, deathSaves: { successes: 0, failures: 3 } })).toBe("3 damage.");
  });

  test("of Heal, Set HP and the temporary hit points", () => {
    expect(status({ kind: "heal", amount: 100 })).toBe("100 healed.");
    expect(status({ kind: "set", amount: 20 })).toBe("Hit points set to 20.");
    expect(status({ kind: "set", amount: 60 })).toBe("Hit points set to 44.");
    expect(status({ kind: "set", amount: 0 })).toBe("Hit points set to 0.");
    expect(status({ kind: "set-temp", amount: 3 }, { tempHp: 8 })).toBe("Temporary hit points set to 3.");
    expect(status({ kind: "set-temp", amount: 0 }, { tempHp: 8 })).toBe("Temporary hit points removed.");
    expect(status({ kind: "remove-temp" }, { tempHp: 8 })).toBe("Temporary hit points removed.");
  });

  test("of an amount that is not a whole number of 0 or more count it as one", () => {
    expect(damage(-3)).toBe("");
    expect(damage(2.9)).toBe("2 damage.");
    expect(damage(Number.NaN)).toBe("");
  });
});

const warlock = () => strictCharacter("warlock-10-drow");
const fighter = () => strictCharacter("fighter-11");
/** The stored character and the texts after an action of the popups. */
const apply = (character: PlayedEntity, action: HitPointAction) => applied(character, hitPointsChange(action));

/** The hit point maximum of the engine for the warlock, and its half. */
const full = () => sheetOf(warlock()).baseMaxHitPoints;
const half = () => Math.floor(full() / 2);

describe("the record", () => {
  test("has the current hit points, the temporary hit points and the death saves of the action", () => {
    const character = withPlay(warlock(), { tempHp: 5, currentHp: 20 });
    expect(apply(character, { kind: "damage", amount: 12 })).toEqual({
      character: withPlay(warlock(), { currentHp: 13 }),
      status: "12 damage (5 from the temporary hit points).",
    });
    expect(apply(withPlay(warlock(), { currentHp: 0 }), { kind: "damage", amount: 3 }).character).toEqual(
      withPlay(warlock(), { currentHp: 0, deathSaves: { successes: 0, failures: 1 } }),
    );
  });

  test("has no value for full hit points, and Heal clears the death saves", () => {
    const downed = (character: PlayedEntity) => withPlay(character, { currentHp: 0, deathSaves: { successes: 1, failures: 2 } });
    expect(apply(downed(fighter()), { kind: "heal", amount: 999 }).character).toEqual(fighter());
    expect(apply(downed(fighter()), { kind: "set", amount: 999 }).character).toEqual(fighter());
    // The subrace of the warlock is missing, thus its maximum is not known.
    expect(apply(downed(warlock()), { kind: "heal", amount: 999 }).character).toEqual(withPlay(warlock(), { currentHp: full() }));
  });

  test("keeps the hit points and the death saves after an action on the temporary hit points", () => {
    const character = withPlay(warlock(), { currentHp: 0, deathSaves: { successes: 1, failures: 2 } });
    const set = apply(character, { kind: "set-temp", amount: 6 }).character;
    expect(set).toEqual(withPlay(character, { tempHp: 6 }));
    expect(apply(set, { kind: "remove-temp" }).character).toEqual(character);
  });

  test("has the number at the halved maximum of exhaustion, not full hit points", () => {
    const at = (hp: number) => withPlay(warlock(), { exhaustion: 4, currentHp: hp });
    expect(apply(at(5), { kind: "heal", amount: 999 })).toEqual({ character: at(half()), status: "999 healed." });
    expect(apply(at(5), { kind: "set", amount: 999 })).toEqual({ character: at(half()), status: `Hit points set to ${half()}.` });
    // With no stored value (full), the hit points that show are the halved maximum.
    expect(apply(withPlay(warlock(), { exhaustion: 4 }), { kind: "damage", amount: 2 })).toEqual({ character: at(half() - 2), status: "2 damage." });
    // Instant death: the damage past 0 is the halved maximum or more.
    expect(apply(at(1), { kind: "damage", amount: 1 + half() }).character).toEqual(withPlay(at(0), { deathSaves: { successes: 0, failures: 3 } }));
  });
});

describe("the concentration mark", () => {
  test("Damage gives the note with the DC from the full damage; without a mark or damage, no note", () => {
    const start = withPlay(warlock(), { currentHp: 40 });
    const marked = withPlay(start, { concentration: "bless", tempHp: 10 });
    const hurt = apply(marked, { kind: "damage", amount: 30 });
    expect(hurt.note).toEqual({ spell: "bless", dc: 15 });
    expect(hurt.character).toEqual(withPlay(warlock(), { concentration: "bless", currentHp: 20 }));
    expect(apply(marked, { kind: "damage", amount: 4 }).note).toEqual({ spell: "bless", dc: 10 });
    expect(apply(marked, { kind: "damage", amount: 0 }).note).toBeUndefined();
    expect(apply(marked, { kind: "heal", amount: 5 }).note).toBeUndefined();
    expect(apply(start, { kind: "damage", amount: 30 }).note).toBeUndefined();
  });

  test("ends when Damage or Set HP takes the hit points to 0, with no note (ORC-486)", () => {
    const marked = withPlay(warlock(), { currentHp: 20, concentration: "bless" });
    const down = apply(marked, { kind: "damage", amount: 25, markName: "Benediction" });
    expect(down.character).toEqual(withPlay(warlock(), { currentHp: 0 }));
    expect(down.note).toBeUndefined();
    expect(down.status).toBe("25 damage. 0 hit points: unconscious, make a death save. Concentration on Benediction ended.");
    expect(apply(marked, { kind: "set", amount: 0 })).toEqual({
      character: withPlay(warlock(), { currentHp: 0 }),
      status: "Hit points set to 0. Concentration on Bless ended.",
    });
    // Damage that the temporary hit points take all of keeps the mark.
    expect(apply(withPlay(marked, { tempHp: 30 }), { kind: "damage", amount: 25 }).note).toEqual({ spell: "bless", dc: 12 });
  });
});
