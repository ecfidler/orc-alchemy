// The play state of an imported character (ORC-242): the ids of its spent
// counts, its spell slots and its limits.
// Spec: docs/design/2014-engine.md ("Play-state schema").

import { importCharacter as importOracle, evaluate as oracle } from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { evaluate } from "../facade.ts";
import { exportCharacter, importCharacter } from "./index.ts";
import type { StoredMap } from "./stored.ts";
import { characterNames, EQUIPMENT, readStrict, strictOfClass, withItems, withValues } from "./testing.ts";

const PLAY = "orc-alchemy.play/";
const unit = (name: string) => `~:orcpub.dnd.e5.units/${name}`;
const playOf = (strict: StoredMap, values: Record<string, unknown>) => importCharacter(withValues(strict, values)).play;
const spentOf = (strict: StoredMap, values: Record<string, unknown>) => playOf(strict, values).spent;
const held = { [`${EQUIPMENT}quantity`]: 1, [`${EQUIPMENT}equipped?`]: true };

describe("the values of the app", () => {
  const strict = strictOfClass("fighter", 5);
  const values = {
    "current-hit-points": 12,
    [`${PLAY}temp-hit-points`]: 4,
    [`${PLAY}death-saves`]: { "~:successes": 1, "~:failures": 9 },
    [`${PLAY}hit-dice-spent`]: { "~i10": 9, "~i6": 1 },
    [`${PLAY}concentration`]: "~:bless",
    [`${PLAY}conditions`]: { "~#set": ["~:prone", "~:blinded", "~:sleepy"] },
    [`${PLAY}exhaustion`]: 9,
    [`${PLAY}inspiration`]: true,
  };

  it("reads each one, within its limits", () => {
    expect(playOf(strict, values)).toEqual({
      currentHp: 12,
      tempHp: 4,
      deathSaves: { successes: 1, failures: 3 },
      hitDiceSpent: { d10: 5 },
      spent: {},
      slotsSpent: { regular: {}, pact: 0 },
      concentration: "bless",
      conditions: ["blinded", "prone"],
      exhaustion: 6,
      inspiration: true,
    });
  });

  it("also gives each count as the record has it, with no limit", () => {
    const { storedPlay, hasLimits } = importCharacter(
      withValues(strict, { ...values, "current-hit-points": 999, [`${PLAY}spent`]: { "class/fighter/Second Wind": 3 } }),
    );
    expect(hasLimits).toBe(true);
    expect(storedPlay).toMatchObject({ currentHp: null, hitDiceSpent: { d10: 9, d6: 1 }, spent: { "class/fighter/second-wind": 3 } });
    expect(importCharacter(strictOfClass("artificer", 5)).hasLimits).toBe(false);
  });

  it("gives full hit points for no value, and for a value that is not valid", () => {
    const { built } = evaluate(importCharacter(strict).entity, { rules: "2014" });
    for (const hitPoints of [undefined, null, 2.5, "x", 999]) expect(playOf(strict, { "current-hit-points": hitPoints }).currentHp).toBe(built.maxHitPoints);
    for (const hitPoints of [0, -1]) expect(playOf(strict, { "current-hit-points": hitPoints }).currentHp).toBe(0);
  });

  it("keeps the counts of a character with a missing class", () => {
    const missing = strictOfClass("artificer", 5);
    const slots = { "~:orcpub.dnd.e5.spells/slots-1": [0, 1] };
    const more = { ...values, "orcpub.dnd.e5.spells/slots-used": slots, [`${PLAY}spent`]: { "class/artificer/Flash": 3 } };
    expect(playOf(missing, more)).toMatchObject({
      currentHp: 12,
      hitDiceSpent: { d10: 9, d6: 1 },
      slotsSpent: { regular: { 1: 2 }, pact: 0 },
      spent: { "class/artificer/Flash": 3 },
    });
  });
});

describe("the spent slots", () => {
  const slotsOf = (strict: StoredMap, slots: unknown) => playOf(strict, { "orcpub.dnd.e5.spells/slots-used": slots }).slotsSpent;

  it("splits the positions of a level into the regular slots and the Pact Magic slots after them", () => {
    // 4 slots of level 1, 2 of level 2, and 2 Pact Magic slots of level 3.
    const strict = readStrict("corpus", "mc-paladin-6-warlock-5");
    const { built } = evaluate(importCharacter(strict).entity, { rules: "2014" });
    expect([built.spellSlots.slice(0, 3), built.pactSlots]).toEqual([[4, 2, 0], { count: 2, level: 3 }]);
    const slots = {
      "~:orcpub.dnd.e5.spells/slots-1": { "~#set": [0, 3, 7] },
      "~:orcpub.dnd.e5.spells/slots-2": { "~#set": [1] },
      "~i2": [0],
      "~:slots-3": [1, 2],
    };
    expect(slotsOf(strict, slots)).toEqual({ regular: { 1: 2, 2: 2 }, pact: 1 });
  });

  it("splits them also when the race, but no class, is missing", () => {
    const strict = strictOfClass("warlock", 5, "gone");
    expect(slotsOf(strict, { "~:orcpub.dnd.e5.spells/slots-3": [0, 1] })).toEqual({ regular: {}, pact: 2 });
  });

  it("splits them also when the patron is missing", () => {
    const strict = JSON.parse(JSON.stringify(readStrict("corpus", "mc-paladin-6-warlock-5")).replaceAll("fiend", "gone"));
    expect(importCharacter(strict).unresolved.map(({ kind }) => kind)).toContain("subclass");
    expect(slotsOf(strict, { "~:orcpub.dnd.e5.spells/slots-1": [0, 3], "~:orcpub.dnd.e5.spells/slots-3": [0, 1] })).toEqual({ regular: { 1: 2 }, pact: 2 });
  });
});

describe("the spent uses", () => {
  const fighter = strictOfClass("fighter", 20);

  it("gives the ids of the app the keys of this engine", () => {
    const spent = { "class/fighter/Second Wind": 1, "class/fighter/Indomitable": 9, "class/fighter/Gone": 2, "item/weapons/wand": 3 };
    expect(spentOf(fighter, { [`${PLAY}spent`]: spent })).toEqual({
      "class/fighter/second-wind": 1,
      "class/fighter/indomitable": 3,
      "class/fighter/Gone": 2,
      "item/weapons/wand": 3,
    });
  });

  it("removes the escape of an id", () => {
    expect(spentOf(fighter, { [`${PLAY}spent`]: { "~~custom": 1, "~^odd": 2 } })).toEqual({ "~custom": 1, "^odd": 2 });
  });

  it("gives the uses of a feature to its resource", () => {
    const monk = strictOfClass("monk", 5);
    expect(spentOf(monk, { [`${PLAY}spent`]: { "resource/monk/ki": 2 } })).toEqual({ "resource/monk/ki": 2 });
    expect(spentOf(monk, { [`${PLAY}spent`]: { "class/monk/Ki": 4 } })).toEqual({ "resource/monk/ki": 4 });
    expect(spentOf(monk, { [`${PLAY}spent`]: { "class/monk/Ki": 4, "resource/monk/ki": 2 } })).toEqual({ "resource/monk/ki": 2 });
    const cleric = strictOfClass("cleric", 6);
    expect(spentOf(cleric, { [`${PLAY}spent`]: { "shared/channel-divinity": 9 } })).toEqual({ "shared/channel-divinity": 2 });
  });

  it("reads the counts of the app by the unit and the name", () => {
    const uses = { [unit("rest")]: { "Second Wind": 1, "Lost Feature": 1 }, [unit("long-rest")]: { Indomitable: 2 } };
    const { play, issues } = importCharacter(withValues(fighter, { [`${PLAY}uses-spent`]: uses, "features-used": { [unit("rest")]: ["Action Surge-0"] } }));
    expect(play.spent).toEqual({ "class/fighter/second-wind": 1, "class/fighter/indomitable": 2 });
    expect(issues).toEqual([{ reason: "unknown-feature-uses", name: "Lost Feature", unit: "rest", count: 1 }]);
  });

  it("keeps the uses of a feature that the character does not have under their old key", () => {
    const byName = { [unit("rest")]: { "Second Wind": 1, "Lost Feature": 3 }, [unit("day")]: { Gone: 1 } };
    const kept = importCharacter(withValues(fighter, { [`${PLAY}uses-spent`]: byName }));
    expect(kept.entity.values?.other).toEqual({
      "orc-alchemy.play/uses-spent": { "orcpub.dnd.e5.units/rest": { "Lost Feature": 3 }, "orcpub.dnd.e5.units/day": { Gone: 1 } },
    });
    const file = importCharacter(exportCharacter(kept));
    expect(file.entity).toEqual(kept.entity);

    const circles = { [unit("rest")]: ["Second Wind-0", "Lost Feature-0", "Lost Feature-2", "Gone-0"] };
    const { entity, issues } = importCharacter(withValues(fighter, { "features-used": circles }));
    expect(entity.values?.other).toEqual({
      "orcpub.dnd.e5.character/features-used": { "orcpub.dnd.e5.units/rest": ["Lost Feature-0", "Lost Feature-2", "Gone-0"] },
    });
    // One number is a spent circle, or the uses that are left.
    expect(issues).toEqual([
      { reason: "unknown-feature-uses", name: "Lost Feature", unit: "rest", count: 2 },
      { reason: "unknown-feature-uses", name: "Gone", unit: "rest" },
    ]);
  });

  it("reads one number for each spent circle when the feature has fewer than 5 uses", () => {
    const used = { "~:db/id": 3, [unit("rest")]: { "~#set": ["Action Surge-0", "Action Surge-1", "Action Surge-7"] }, [unit("long-rest")]: ["Indomitable-2"] };
    expect(spentOf(fighter, { "features-used": used })).toEqual({ "class/fighter/action-surge": 2, "class/fighter/indomitable": 1 });
  });

  it("reads the uses that are left when the feature has 5 uses or more", () => {
    const used = (left: string) => ({ "features-used": { [unit("long-rest")]: [`Lay on Hands-${left}`] } });
    const paladin = strictOfClass("paladin", 5);
    expect(spentOf(paladin, used("18"))).toEqual({ "class/paladin/lay-on-hands": 7 });
    expect(spentOf(paladin, used("0"))).toEqual({ "class/paladin/lay-on-hands": 25 });
    expect(spentOf(paladin, used("99"))).toEqual({});
  });

  it("takes the newest of the three forms that a record has", () => {
    const old = { "features-used": { [unit("rest")]: ["Second Wind-0"] } };
    expect(spentOf(fighter, { ...old, [`${PLAY}spent`]: {} })).toEqual({});
    expect(spentOf(fighter, { ...old, [`${PLAY}uses-spent`]: {} })).toEqual({});
    expect(spentOf(fighter, old)).toEqual({ "class/fighter/second-wind": 1 });
  });

  it("gives an old feature of an item to the count of the item", () => {
    const strict = withItems(strictOfClass("fighter", 1), "magic-armor", { "dragon-scale-mail-red": held });
    const withMail = withValues(strict, { "attuned-magic-items": ["~:dragon-scale-mail-red"] });
    const expected = { "item/magic-armor/dragon-scale-mail-red": 1 };
    expect(spentOf(withMail, { "features-used": { [unit("day")]: ["Dragon Scale Mail-0"] } })).toEqual(expected);
    expect(spentOf(withMail, { [`${PLAY}spent`]: { "other/Dragon Scale Mail": 1 } })).toEqual(expected);
  });

  it("reads one spent circle of an old item feature as one use, whatever the quantity", () => {
    const eyes = { "eyes-of-charming": { ...held, [`${EQUIPMENT}quantity`]: 2 } };
    const strict = withValues(withItems(strictOfClass("fighter", 1), "other-magic-items", eyes), { "attuned-magic-items": ["~:eyes-of-charming"] });
    const used = { "features-used": { [unit("day")]: ["Eyes of Charming-0"] } };
    expect(spentOf(strict, used)).toEqual({ "item/other-magic-items/eyes-of-charming": 1 });
  });

  it("limits the count of an item to its amount and its quantity", () => {
    const wands = withItems(strictOfClass("fighter", 1), "other-magic-items", { "wand-of-magic-missiles": { ...held, [`${EQUIPMENT}quantity`]: 2 } });
    const id = "item/other-magic-items/wand-of-magic-missiles";
    expect(spentOf(wands, { [`${PLAY}spent`]: { [id]: 99 } })).toEqual({ [id]: 14 });
  });
});

describe("the uses of Mystic Arcanum", () => {
  const warlock = readStrict("corpus", "srd-warlock-20-half-elf");
  const arcana = evaluate(importCharacter(warlock).entity, { rules: "2014" }).built.spellcasting.flatMap(({ specialSpells }) =>
    specialSpells.flatMap(({ mysticArcanumLevel, source, spell }) => (mysticArcanumLevel ? [`class/warlock/${source}/${spell}`] : [])),
  );
  const spentUses = (count: number) => spentOf(warlock, { [`${PLAY}spent`]: { "class/warlock/Mystic Arcanum": count } });

  it("go from the one count of the old app to the arcanum spells, the lowest level first", () => {
    expect(arcana.length).toBeGreaterThan(1);
    expect(spentUses(1)).toEqual({ [arcana[0] ?? ""]: 1 });
    expect(spentUses(99)).toEqual(Object.fromEntries(arcana.map((id) => [id, 1])));
  });

  it("are limited to one for each spell", () => {
    const [id = ""] = arcana;
    expect(spentOf(warlock, { [`${PLAY}spent`]: { [id]: 5 } })).toEqual({ [id]: 1 });
  });
});

/** The id that the app makes for a feature of the old engine. */
function appId(name: string, [first, key]: readonly string[] = []): string {
  if (first === "class") return `class/${key}/${name}`;
  if (first === "feats") return `feat/${key}/${name}`;
  return `${first === "race" || first === "background" ? first : "other"}/${name}`;
}

it("finds a count for each feature with uses of the old engine", () => {
  const missing = new Set<string>();
  const names = characterNames("corpus").filter((name) => /^(?:srd-.*-(?:11|20)-|mc-)/.test(name));
  for (const name of names) {
    const strict = readStrict("corpus", name);
    const { built } = oracle(importOracle(strict).entity);
    const features = [built.actions, built["bonus-actions"], built.reactions, built.traits].flatMap((list) => list ?? []);
    const limited = features.filter(({ frequency }) => frequency && !String(frequency.units).endsWith("/turn"));
    const uses: Record<string, Record<string, number>> = {};
    for (const { name: feature = "", frequency } of limited) uses[`~:${frequency?.units}`] = { ...uses[`~:${frequency?.units}`], [feature as string]: 1 };
    for (const issue of importCharacter(withValues(strict, { [`${PLAY}uses-spent`]: uses })).issues) missing.add(JSON.stringify(issue));
    const ids = limited.map((feature) => appId(String(feature.name), feature["option-path"]));
    const spent = spentOf(strict, { [`${PLAY}spent`]: Object.fromEntries(ids.map((id) => [id, 1])) });
    for (const id of ids) if (id in spent) missing.add(id);
  }
  expect(names.length).toBeGreaterThan(25);
  expect([...missing]).toEqual([]);
}, 60_000);
