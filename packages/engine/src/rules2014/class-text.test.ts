// The SRD texts of srd51.json that the Compendium shows (ORC-543): the features of each class, the level tables, the
// texts of the items, and the marked links.

import { describe, expect, it } from "vitest";
import { addClass, emptyCharacter, evaluate, listRecords, loadMonsters, setClassLevel } from "../facade.ts";
import { loadPack2014 } from "../format/srd51-load.ts";
import { getSrd51 } from "./built-in.ts";
import { classTextFeatures2014, withoutLinks2014 } from "./class-text.ts";
import { srd51Catalogs } from "./content.ts";

const OPTS = { rules: "2014" } as const;
const SRD51 = getSrd51();

/** Each feature of the class text with its level, in the order of the text. */
const CLASS_TEXT: Record<string, string> = {
  barbarian:
    "1 Rage, 1 Unarmored Defense, 2 Reckless Attack, 2 Danger Sense, 3 Primal Path, 4 Ability Score Improvement, 5 Extra Attack, 5 Fast Movement, 7 Feral Instinct, 9 Brutal Critical, 11 Relentless Rage, 15 Persistent Rage, 18 Indomitable Might, 20 Primal Champion",
  "path-of-the-berserker": "3 Frenzy, 6 Mindless Rage, 10 Intimidating Presence, 14 Retaliation",
  bard: "1 Spellcasting, 1 Bardic Inspiration, 2 Jack of All Trades, 2 Song of Rest, 3 Bard College, 3 Expertise, 4 Ability Score Improvement, 5 Font of Inspiration, 6 Countercharm, 10 Magical Secrets, 20 Superior Inspiration",
  "college-of-lore": "3 Bonus Proficiencies, 3 Cutting Words, 6 Additional Magical Secrets, 14 Peerless Skill",
  cleric: "1 Spellcasting, 1 Divine Domain, 2 Channel Divinity, 4 Ability Score Improvement, 5 Destroy Undead, 10 Divine Intervention",
  "life-domain": "1 Bonus Proficiency, 1 Disciple of Life, 2 Channel Divinity: Preserve Life, 6 Blessed Healer, 8 Divine Strike, 17 Supreme Healing",
  druid: "1 Druidic, 1 Spellcasting, 2 Wild Shape, 2 Druid Circle, 4 Ability Score Improvement, 18 Timeless Body, 18 Beast Spells, 20 Archdruid",
  "circle-of-the-land": "2 Bonus Cantrip, 2 Natural Recovery, 3 Circle Spells, 6 Land's Stride, 10 Nature's Ward, 14 Nature's Sanctuary",
  fighter: "1 Fighting Style, 1 Second Wind, 2 Action Surge, 3 Martial Archetype, 4 Ability Score Improvement, 5 Extra Attack, 9 Indomitable",
  champion: "3 Improved Critical, 7 Remarkable Athlete, 10 Additional Fighting Style, 15 Superior Critical, 18 Survivor",
  monk: "1 Unarmored Defense, 1 Martial Arts, 2 Ki, 2 Unarmored Movement, 3 Monastic Tradition, 3 Deflect Missiles, 4 Ability Score Improvement, 4 Slow Fall, 5 Extra Attack, 5 Stunning Strike, 6 Ki-Empowered Strikes, 7 Evasion, 7 Stillness of Mind, 10 Purity of Body, 13 Tongue of the Sun and Moon, 14 Diamond Soul, 15 Timeless Body, 18 Empty Body, 20 Perfect Self",
  "way-of-the-open-hand": "3 Open Hand Technique, 6 Wholeness of Body, 11 Tranquility, 17 Quivering Palm",
  paladin:
    "1 Divine Sense, 1 Lay on Hands, 2 Fighting Style, 2 Spellcasting, 2 Divine Smite, 3 Divine Health, 3 Sacred Oath, 4 Ability Score Improvement, 5 Extra Attack, 6 Aura of Protection, 10 Aura of Courage, 11 Improved Divine Smite, 14 Cleansing Touch",
  "oath-of-devotion": "3 Tenets of Devotion, 3 Oath Spells, 3 Channel Divinity, 7 Aura of Devotion, 15 Purity of Spirit, 20 Holy Nimbus",
  ranger:
    "1 Favored Enemy, 1 Natural Explorer, 2 Fighting Style, 2 Spellcasting, 3 Ranger Archetype, 3 Primeval Awareness, 4 Ability Score Improvement, 5 Extra Attack, 8 Land's Stride, 10 Hide in Plain Sight, 14 Vanish, 18 Feral Senses, 20 Foe Slayer",
  hunter: "3 Hunter's Prey, 7 Defensive Tactics, 11 Multiattack, 15 Superior Hunter's Defense",
  rogue:
    "1 Expertise, 1 Sneak Attack, 1 Thieves' Cant, 2 Cunning Action, 3 Roguish Archetype, 4 Ability Score Improvement, 5 Uncanny Dodge, 7 Evasion, 11 Reliable Talent, 14 Blindsense, 15 Slippery Mind, 18 Elusive, 20 Stroke of Luck",
  thief: "3 Fast Hands, 3 Second-Story Work, 9 Supreme Sneak, 13 Use Magic Device, 17 Thief's Reflexes",
  sorcerer: "1 Spellcasting, 1 Sorcerous Origin, 2 Font of Magic, 3 Metamagic, 4 Ability Score Improvement, 20 Sorcerous Restoration",
  "draconic-bloodline": "1 Dragon Ancestor, 1 Draconic Resilience, 6 Elemental Affinity, 14 Dragon Wings, 18 Draconic Presence",
  warlock: "1 Otherworldly Patron, 1 Pact Magic, 2 Eldritch Invocations, 3 Pact Boon, 4 Ability Score Improvement, 11 Mystic Arcanum, 20 Eldritch Master",
  "the-fiend": "1 Expanded Spell List, 1 Dark One's Blessing, 6 Dark One's Own Luck, 10 Fiendish Resilience, 14 Hurl Through Hell",
  wizard: "1 Spellcasting, 1 Arcane Recovery, 2 Arcane Tradition, 4 Ability Score Improvement, 18 Spell Mastery, 20 Signature Spells",
  "school-of-evocation": "2 Evocation Savant, 2 Sculpt Spells, 6 Potent Cantrip, 10 Empowered Evocation, 14 Overchannel",
};

describe("the class texts", () => {
  it.each([...SRD51.classes, ...SRD51.subclasses])("$key: the features of the text", (record) => {
    const listed = classTextFeatures2014(record);
    expect(listed.map(({ level, name }) => `${level} ${name}`).join(", ")).toBe(CLASS_TEXT[record.key]);
    for (const { partOf, level } of record.features ?? []) {
      if (partOf !== undefined) expect(listed.some((feature) => feature.name === partOf && feature.level === level)).toBe(true);
    }
  });

  it.each(SRD51.classes)("$key: 20 rows with a cell for each column", ({ table }) => {
    expect(table?.rows).toHaveLength(20);
    for (const row of table?.rows ?? []) expect(row).toHaveLength(table?.columns.length ?? 0);
  });

  it("the sheet gets the parts of a feature, and no text with a link", () => {
    for (const { key } of SRD51.classes) {
      const { built } = evaluate(setClassLevel(addClass(emptyCharacter("2014"), key, OPTS), key, 20, OPTS), OPTS);
      expect(built.features.filter(({ text }) => text.includes("[["))).toEqual([]);
      if (key !== "monk") continue;
      const names = built.features.map(({ name }) => name);
      expect(names).toEqual(expect.arrayContaining(["Flurry of Blows", "Empty Body: Invisibility"]));
      expect(names).not.toContain("Empty Body");
    }
    expect(withoutLinks2014("the _[[spells:light|light]]_ spell")).toBe("the _light_ spell");
  });
});

describe("the item texts", () => {
  it("each group has items, and each text group is a group", () => {
    const used = new Set(SRD51.equipment.flatMap(({ textGroup }) => textGroup ?? []));
    expect([...used].sort()).toEqual(
      srd51Catalogs({ packs: [SRD51] })
        .equipmentGroups.map(({ key }) => key)
        .sort(),
    );
    expect(SRD51.equipment.filter(({ text, textGroup }) => text && textGroup)).toEqual([]);
  });

  it("each armor of the SRD, each weapon property and each special weapon has a text", () => {
    expect(SRD51.armor.filter(({ text }) => !text).map(({ key }) => key)).toEqual(["spiked-armor"]);
    expect(SRD51.weaponProperties.filter(({ text }) => !text)).toEqual([]);
    expect(SRD51.weapons.filter(({ text }) => text).map(({ key }) => key)).toEqual(
      SRD51.weapons.filter(({ properties }) => properties.includes("special")).map(({ key }) => key),
    );
  });

  it("a pack without the texts and the groups loads", () => {
    const { format, version, rules, pack } = SRD51;
    const loaded = loadPack2014({ format, version, rules, pack: { ...pack, id: "home" }, equipment: [{ key: "lute-2", name: "Lute", category: "tool" }] });
    expect(loaded.issues).toEqual([]);
    expect(loaded.pack?.equipmentGroups).toEqual([]);
  });
});

/** Each string of a value. */
const stringsOf = (value: unknown): string[] =>
  typeof value === "string" ? [value] : typeof value === "object" && value !== null ? Object.values(value).flatMap(stringsOf) : [];

it("each marked link opens a record", async () => {
  await loadMonsters("2014");
  const monsters = listRecords("monsters", { rules: "2014" }).map(({ record }) => record);
  // The Compendium keys a magic item by the key of its base name, such as "weapon-1". No SRD text has a link to one.
  const { spells, armor, weapons, equipment, classes, subclasses, races, subraces, backgrounds, feats, invocations, boons } = SRD51;
  const lists = { spells, armor, weapons, gear: equipment, classes, subclasses, races, subraces, backgrounds, feats, invocations, boons, monsters };
  const opened = new Set(Object.entries(lists).flatMap(([type, records]) => records.map(({ key }) => `${type}:${key}`)));
  const texts = stringsOf([SRD51, monsters]).filter((text) => text.includes("[["));
  const links = texts.flatMap((text) => [...text.matchAll(/\[\[([^|\]]+)\|.+?\]\]/g)].map(([, target]) => target));
  expect(links.length).toBeGreaterThan(400);
  expect(links.filter((target) => !opened.has(target))).toEqual([]);
  expect(texts.filter((text) => withoutLinks2014(text).includes("[["))).toEqual([]);
});
