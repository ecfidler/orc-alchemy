// Lazy on-demand loading, `needsMonsters`, Contract C3 bare keys, DMV typo
// normalization, and edition isolation for `srd51-monsters.json` (ORC-541),
// and the corrections of its content from the SRD 5.1 text (ORC-642).

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { correctMonsters, type MonsterCorrection } from "../../scripts/srd51-monster-corrections.ts";
import {
  addClass,
  emptyCharacter,
  evaluate,
  getRecord,
  isMonstersLoaded,
  isSrd52Loaded,
  listRecords,
  loadMonsters,
  needsMonsters,
  select,
  setClassLevel,
  setPreparedSpells,
} from "../facade.ts";
import { loadPack2014 } from "../format/srd51-load.ts";
import type { MonsterEntry2014, MonsterRecord2014 } from "../format/srd51-monster-schema.ts";
import { SRD51_MONSTERS_PACK } from "../format/srd51-schema.ts";
import { resetMonstersForTest } from "../rules2024/monsters.ts";
import { resetSrd52ForTest } from "../rules2024/srd52-loader.ts";
import { resetMonsters2014ForTest } from "./built-in.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE_DIR = resolve(HERE, "../..");
const OPTS = { rules: "2014" } as const;

function resetAllMonsterAnd2024Caches(): void {
  resetMonsters2014ForTest();
  resetMonstersForTest();
  resetSrd52ForTest();
}

beforeEach(resetAllMonsterAnd2024Caches);
afterEach(resetAllMonsterAnd2024Caches);

describe("On-demand loading and needsMonsters for srd51-monsters.json (2014)", () => {
  it("returns true for Druid 2 without loading srd51-monsters.json (2014-engine.md spec scenario)", () => {
    expect(isMonstersLoaded("2014")).toBe(false);

    const druid1 = addClass(emptyCharacter("2014"), "druid", OPTS);
    expect(needsMonsters(druid1, OPTS)).toBe(false);
    expect(evaluate(druid1, OPTS).built.classLevels.druid).toBe(1);
    expect(isMonstersLoaded("2014")).toBe(false);

    const fighter1 = addClass(emptyCharacter("2014"), "fighter", OPTS);
    expect(needsMonsters(fighter1, OPTS)).toBe(false);
    expect(evaluate(fighter1, OPTS).built.classLevels.fighter).toBe(1);
    expect(isMonstersLoaded("2014")).toBe(false);

    const druid2 = setClassLevel(druid1, "druid", 2, OPTS);
    expect(needsMonsters(druid2, OPTS)).toBe(true);
    expect(isMonstersLoaded("2014")).toBe(false);
    expect(isSrd52Loaded()).toBe(false);
    expect(isMonstersLoaded("2024")).toBe(false);
  });

  it("detects Pact of the Chain, selected find-familiar, and prepared find-familiar without loading monsters", () => {
    let warlock3 = setClassLevel(addClass(emptyCharacter("2014"), "warlock", OPTS), "warlock", 3, OPTS);
    expect(needsMonsters(warlock3, OPTS)).toBe(false);
    warlock3 = select(warlock3, ["class", "warlock", "levels", "level-3", "pact-boon"], "pact-of-the-chain", OPTS);
    expect(needsMonsters(warlock3, OPTS)).toBe(true);
    expect(isMonstersLoaded("2014")).toBe(false);

    let wiz = addClass(emptyCharacter("2014"), "wizard", OPTS);
    expect(needsMonsters(wiz, OPTS)).toBe(false);
    const wizSelected = select(wiz, ["class", "wizard", "wizard-spells-known"], "find-familiar", OPTS);
    expect(needsMonsters(wizSelected, OPTS)).toBe(true);
    expect(isMonstersLoaded("2014")).toBe(false);

    wiz = setPreparedSpells(wiz, "wizard", ["find-familiar"]);
    expect(needsMonsters(wiz, OPTS)).toBe(true);
    expect(isMonstersLoaded("2014")).toBe(false);
  });

  it("loads and caches srd51-monsters.json on loadMonsters('2014') without touching 2024 packs", async () => {
    expect(listRecords("races", OPTS)).toHaveLength(9);
    expect(isMonstersLoaded("2014")).toBe(false);

    const loaded = await loadMonsters("2014");
    expect(isMonstersLoaded("2014")).toBe(true);
    expect(loaded.pack.id).toBe(SRD51_MONSTERS_PACK);
    expect(loaded.monsters).toHaveLength(317);
    expect(await loadMonsters("2014")).toBe(loaded);

    expect(isSrd52Loaded()).toBe(false);
    expect(isMonstersLoaded("2024")).toBe(false);
  });
});

describe("SRD 5.1 monsters catalog (317 monsters, bare DMV keys, and typo normalization)", () => {
  it("validates srd51-monsters.json with zero issues and matches all 317 @pubdoor/dmv bare keys 1-to-1", async () => {
    const raw = JSON.parse(readFileSync(resolve(ENGINE_DIR, "content/srd51-monsters.json"), "utf8")) as unknown;
    const validated = loadPack2014(raw);
    expect(validated.pack).not.toBeNull();
    expect(validated.issues).toEqual([]);

    const dmvMonsters = JSON.parse(readFileSync(resolve(ENGINE_DIR, "scripts/srd51-source/monsters.json"), "utf8")) as { key: string }[];
    await loadMonsters("2014");
    const listed = listRecords("monsters", OPTS);
    expect(listed).toHaveLength(317);
    expect(listed.map((m) => m.key).sort()).toEqual(dmvMonsters.map((m) => m.key).sort());
    expect(listed.every((m) => !m.key.includes(":"))).toBe(true);
  });

  it("returns structured stat blocks via getRecord including normalized DMV skill and trait typos", async () => {
    await loadMonsters("2014");

    const aboleth = getRecord("monsters", "aboleth", OPTS);
    expect(aboleth).toMatchObject({
      key: "aboleth",
      name: "Aboleth",
      size: "large",
      type: "aberration",
      challenge: 10,
      armorClass: 17,
    });
    expect(aboleth?.traits?.length).toBeGreaterThan(0);
    expect(aboleth?.actions?.length).toBeGreaterThan(0);
    expect(aboleth?.legendaryActions?.actions.length).toBeGreaterThan(0);

    const wolf = getRecord("monsters", "wolf", OPTS);
    expect(wolf).toMatchObject({
      key: "wolf",
      name: "Wolf",
      size: "medium",
      type: "beast",
      challenge: 0.25,
      armorClass: 13,
    });
    expect(wolf?.traits?.some((t) => t.name.startsWith("Keen Hearing and Smell"))).toBe(true);
    expect(wolf?.traits?.some((t) => t.name === "Pack Tactics")).toBe(true);

    // Normalized top-level `persuasion`/`stealth` DMV typos into `skills`
    const greenDragon = getRecord("monsters", "adult-green-dragon", OPTS);
    expect(greenDragon?.skills?.persuasion).toBeTypeOf("number");
    expect(greenDragon?.skills?.stealth).toBeTypeOf("number");
    expect(greenDragon?.legendaryActions?.actions.length).toBeGreaterThan(0);

    expect(getRecord("monsters", "spy", OPTS)?.skills?.persuasion).toBeTypeOf("number");
    expect(getRecord("monsters", "succubus-incubus", OPTS)?.skills?.stealth).toBeTypeOf("number");

    // Normalized DMV singular `trait` key on `flying-snake` into `traits`
    const flyingSnake = getRecord("monsters", "flying-snake", OPTS);
    expect(flyingSnake?.traits?.map((t) => t.name)).toContain("Flyby");
  });
});

describe("The corrections of the monsters from the SRD 5.1 text (ORC-642)", () => {
  let monsters: MonsterRecord2014[];

  beforeEach(async () => {
    monsters = (await loadMonsters("2014")).monsters;
  });

  function monster(key: string): MonsterRecord2014 {
    const record = monsters.find((m) => m.key === key);
    if (!record) throw new Error(`No monster ${key}`);
    return record;
  }

  function entriesOf(record: MonsterRecord2014): MonsterEntry2014[] {
    return [...(record.traits ?? []), ...(record.actions ?? []), ...(record.reactions ?? []), ...(record.legendaryActions?.actions ?? [])];
  }

  const names = (entries: MonsterEntry2014[] | undefined) => entries?.map((entry) => entry.name);

  it("gives the black bear, the giant weasel and the reef shark their challenge ratings and attacks", () => {
    expect(monster("black-bear").challenge).toBe(0.5);
    expect(monster("black-bear").actions).toEqual([
      { name: "Multiattack", description: "The bear makes two attacks: one with its bite and one with its claws." },
      { name: "Bite", description: "Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) piercing damage." },
      { name: "Claws", description: "Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) slashing damage." },
    ]);
    expect(monster("giant-weasel").challenge).toBe(0.125);
    expect(monster("giant-weasel").actions).toEqual([
      { name: "Bite", description: "Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 5 (1d4 + 3) piercing damage." },
    ]);
    expect(monster("reef-shark").challenge).toBe(0.5);
    expect(monster("reef-shark").actions).toEqual([
      { name: "Bite", description: "Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 6 (1d8 + 2) piercing damage." },
    ]);
  });

  it.each([
    ["adult-copper-dragon", "Frightful Presence", "the creature is immune to the dragon's Frightful Presence for the next 24 hours."],
    ["adult-white-dragon", "Wing Attack", "The dragon can then fly up to half its flying speed."],
    ["air-elemental", "Whirlwind", "the target takes half the bludgeoning damage and isn't flung away or knocked prone."],
    ["elk", "Charge", "it must succeed on a DC 13 Strength saving throw or be knocked prone."],
    ["ettercap", "Bite", "at the end of each of its turns, ending the effect on itself on a success."],
    ["ettercap", "Web", "and immunity to bludgeoning, poison, and psychic damage."],
    ["gibbering-mouther", "Gibbering", "within its reach or does nothing if it can't make such an attack."],
    ["hell-hound", "Pack Tactics", "the hound's allies is within 5 feet of the creature and the ally isn't incapacitated."],
    ["lich", "Disrupt Life", "taking 21 (6d6) necrotic damage on a failed save, or half as much damage on a successful one."],
    ["merrow", "Harpoon", "or be pulled up to 20 feet toward the merrow."],
    ["mimic", "Shapechanger", "the same in each form. Any equipment it is wearing or carrying isn't transformed. It reverts to its true form if it dies."],
    ["night-hag", "Change Shape", "She reverts to her true form if she dies."],
    ["treant", "Animate Trees", "The tree then takes root if possible."],
    [
      "weretiger",
      "Bite",
      "Hit: 8 (1d10 + 3) piercing damage. If the target is a humanoid, it must succeed on a DC 13 Constitution saving throw or be cursed with weretiger lycanthropy.",
    ],
  ])("ends the text of %s, %s, as the SRD does", (key, name, ending) => {
    const text = entriesOf(monster(key)).find((entry) => entry.name === name)?.description ?? "";
    expect(text.slice(-ending.length)).toBe(ending);
  });

  it("gives each trait its own entry in the SRD order", () => {
    expect(names(monster("mule").traits)).toEqual(["Beast of Burden", "Sure-Footed"]);
    expect(names(monster("giant-goat").traits)).toEqual(["Charge", "Sure-Footed"]);
    expect(names(monster("giant-owl").traits)).toEqual(["Flyby", "Keen Hearing and Sight"]);
    expect(names(monster("imp").traits)).toEqual(["Shapechanger", "Devil's Sight", "Magic Resistance"]);
    expect(names(monster("cloud-giant").traits)).toEqual(["Keen Smell", "Innate Spellcasting"]);
    expect(monster("frost-giant").traits).toBeUndefined();
    expect(names(monster("gynosphinx").traits)).toEqual(["Inscrutable", "Magic Weapons", "Spellcasting"]);
    expect(names(monster("ancient-copper-dragon").actions)?.slice(-4)).toEqual(["Breath Weapons", "Acid Breath", "Slowing Breath", "Change Shape"]);
  });

  it("has no entry name that is a part of a sentence", () => {
    const wrong = monsters.flatMap((m) =>
      entriesOf(m)
        .filter((entry) => !/^[A-Z].*[^.:,\s]$/.test(entry.name))
        .map((entry) => `${m.key}: ${entry.name}`),
    );
    expect(wrong).toEqual([]);
  });

  it('has no broken hyphen, such as "90- foot" (ORC-87)', () => {
    const text = JSON.stringify(monsters);
    expect(text).not.toMatch(/-\u2011|\d- foot/);
    expect(text).toContain("in a 5- to 20-foot radius");
  });

  it("has no text that stops in the middle of a sentence or has an open bracket", () => {
    const open = monsters.flatMap((m) =>
      entriesOf(m)
        .filter(({ description }) => description.split("(").length !== description.split(")").length)
        .map((entry) => `${m.key}: ${entry.name}`),
    );
    expect(open).toEqual([]);

    // A spell list has no period at its end, and an introduction has a colon. The others here are whole sentences without their period.
    const noPeriod = monsters.flatMap((m) =>
      entriesOf(m)
        .filter((entry) => !/[.:)]$/.test(entry.description) && !entry.name.includes("Spellcasting"))
        .map((entry) => `${m.key}: ${entry.name}`),
    );
    expect(noPeriod.sort()).toEqual([
      "archmage: Dagger",
      "cloaker: Moan",
      "couatl: Magic Weapons",
      "octopus: Water Breathing",
      "steam-mephit: Death Burst",
      "violet-fungus: Rotting Touch",
    ]);
  });

  it.each<[string, MonsterCorrection]>([
    ["value", { monster: "wolf", kind: "value", field: "challenge", from: 1, to: 0.25 }],
    ["text", { monster: "wolf", kind: "text", list: "actions", entry: "Bite", from: "no such text", to: "text" }],
    ["text that is already correct", { monster: "guard", kind: "text", list: "actions", entry: "Spear", from: "(1d6 + 1)", to: "4 (1d6 + 1)" }],
    ["end", { monster: "wolf", kind: "finish", list: "actions", entry: "Bite", end: "knocked", rest: " prone." }],
    ["false entry", { monster: "wolf", kind: "finish", list: "traits", entry: "Keen Hearing and Smell", end: "smell.", rest: "", absorbs: "form" }],
    ["run-in entry", { monster: "wolf", kind: "split", list: "traits", entry: "Pack Tactics", name: "Keen Sight" }],
    ["name", { monster: "wolf", kind: "rename", list: "traits", entry: "Keen Hearing and Smell.", to: "Keen Hearing and Smell" }],
    ["notes", { monster: "vampire", kind: "notes", list: "actions", entry: "Children of the Night", from: "(1/Day)", to: "1/Day" }],
    ["new entry", { monster: "wolf", kind: "add", list: "actions", after: null, entry: { name: "Bite", description: "A bite." } }],
    ["removed entry", { monster: "wolf", kind: "remove", list: "actions", entry: "Bite", description: "A bite." }],
    ["monster", { monster: "no-such-monster", kind: "value", field: "challenge", from: 1, to: 2 }],
  ])("refuses a correction when its %s does not match the source", (_what, correction) => {
    expect(() => correctMonsters(monsters, [correction])).toThrow(`srd51-monster-corrections: ${correction.monster} (${correction.kind})`);
  });
});
