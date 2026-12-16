// The content format: the schema, the loader, the upgrade of a version, the
// key scheme, and the example records of docs/design/2024-content-format.md.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import examplePack from "./fixtures/example-pack.json" with { type: "json" };
import { isKey, isReference, keyFromName, parseReference } from "./keys.ts";
import { checkReferences, loadPack, type Upgrade } from "./load.ts";
import {
  BackgroundRecord,
  FeatRecord,
  InvocationRecord,
  MagicItemRecord,
  MetamagicRecord,
  MonsterRecord,
  RECORD_TYPES,
  SpeciesRecord,
  SpellRecord,
} from "./schema.ts";

const clone = <T>(value: T): T => structuredClone(value);
const noHooks = new Set<string>();

describe("the example records of the format doc", () => {
  // Each ```json block under "# Example records" is one record.
  const doc = readFileSync(join(import.meta.dirname, "../../../../docs/design/2024-content-format.md"), "utf8");
  const examples = doc.slice(doc.indexOf("# Example records"));
  const blocks = [...examples.matchAll(/```json\n([\s\S]*?)```/g)].map((match) => JSON.parse(match[1]));

  it("has four, and each one is valid for its record type", () => {
    expect(blocks).toHaveLength(4);
    const [species, background, feat, spell] = blocks;
    for (const [schema, record] of [
      [SpeciesRecord, species],
      [BackgroundRecord, background],
      [FeatRecord, feat],
      [SpellRecord, spell],
    ] as const) {
      const result = schema.safeParse(record);
      expect(result.error?.issues ?? []).toEqual([]);
    }
  });

  it("loads in the example pack with no issue, and every reference resolves", () => {
    const { pack, issues } = loadPack(examplePack, { hooks: noHooks });
    expect(issues).toEqual([]);
    expect(pack?.species.map((r) => r.key)).toEqual(["dwarf"]);
    expect(pack?.backgrounds.map((r) => r.key)).toEqual(["soldier"]);
    expect(pack?.feats.map((r) => r.key)).toEqual(["alert", "savage-attacker"]);
    expect(pack?.spells.map((r) => r.key)).toEqual(["fireball"]);
    expect(checkReferences(pack ? [pack] : [])).toEqual([]);
  });

  it("fills an empty list for each record type that the pack leaves out", () => {
    const { pack } = loadPack({ format: "alchemy-content", version: 1, rules: "2024", pack: { id: "hb-1", name: "Mine" } });
    expect(Object.keys(pack ?? {})).toEqual(["format", "version", "rules", "pack", ...RECORD_TYPES]);
    expect(pack?.monsters).toEqual([]);
  });

  it("keeps a record without effects, with its display layer", () => {
    const pack = clone(examplePack);
    delete (pack.species[0] as { effects?: unknown }).effects;
    const loaded = loadPack(pack, { hooks: noHooks }).pack;
    expect(loaded?.species[0].traits).toHaveLength(4);
    expect(loaded?.species[0].effects).toBeUndefined();
  });
});

describe("validation", () => {
  it("refuses what is not a pack", () => {
    expect(loadPack("text").issues).toEqual([{ path: [], message: "A pack is a JSON object", dropped: "pack" }]);
    expect(loadPack({ format: "orcbrew", version: 1 }).issues[0]).toMatchObject({ path: ["format"], dropped: "pack" });
    expect(loadPack({ ...examplePack, rules: "2014" }).issues[0]).toMatchObject({ path: ["rules"], dropped: "pack" });
  });

  it("gives each bad value with its path, and keeps the good records", () => {
    const pack = clone(examplePack) as Record<string, unknown> & typeof examplePack;
    (pack.feats[0] as Record<string, unknown>).category = "heroic";
    (pack.feats[0].effects?.[0] as Record<string, unknown>).value = { read: "Proficiency Bonus" };
    (pack.species[0] as Record<string, unknown>).speed = -5;
    (pack.spells[0] as Record<string, unknown>).key = "Fire Ball";
    pack.extra = [];
    const { pack: loaded, issues } = loadPack(pack, { hooks: noHooks });
    expect(issues.map((issue) => [issue.path.join("."), issue.dropped])).toEqual([
      ["extra", "none"],
      ["species.0.speed", "record"],
      ["feats.0.effects.0.value.read", "record"],
      ["feats.0.category", "record"],
      ["spells.0.key", "record"],
    ]);
    expect(issues.find((issue) => issue.path.join(".") === "spells.0.key")?.message).toBe("A key has lowercase letters, digits and hyphens only");
    // The bad records are dropped. The others load.
    expect(loaded?.species).toEqual([]);
    expect(loaded?.feats.map((r) => r.key)).toEqual(["savage-attacker"]);
    expect(loaded?.backgrounds).toHaveLength(1);
  });

  it("reports two records with one key", () => {
    const pack = clone(examplePack);
    pack.feats.push(clone(pack.feats[0]));
    expect(loadPack(pack, { hooks: noHooks }).issues).toEqual([
      { path: ["feats", 2, "key"], message: 'Two feats records have the key "alert"', dropped: "record" },
    ]);
  });

  it("names the bad field of an effect", () => {
    const pack = clone(examplePack);
    (pack.species[0].effects[3] as Record<string, unknown>).uses = { trait: "stonecunning", amount: 2, recover: [{ on: "dawn", amount: "all" }] };
    expect(loadPack(pack, { hooks: noHooks }).issues.map((issue) => issue.path.join("."))).toEqual(["species.0.effects.3.uses.recover.0.on"]);
  });

  it("validates metamagic records and rejects a cost below 1 or unknown fields", () => {
    const valid = { key: "quickened-spell", name: "Quickened Spell", cost: 2, description: "Change an Action casting time to a Bonus Action." };
    expect(MetamagicRecord.safeParse(valid).success).toBe(true);
    const pack = {
      format: "alchemy-content",
      version: 1,
      rules: "2024",
      pack: { id: "hb-mm", name: "Metamagic" },
      metamagic: [valid, { key: "free-spell", name: "Free Spell", cost: 0 }, { ...valid, key: "extra-field", bonus: true }],
    };
    const { pack: loaded, issues } = loadPack(pack, { hooks: noHooks });
    expect(loaded?.metamagic).toEqual([valid]);
    expect(issues.map((issue) => [issue.path.join("."), issue.dropped])).toEqual([
      ["metamagic.1.cost", "record"],
      ["metamagic.2", "record"],
    ]);
  });

  it("validates invocation records and rejects invalid cantripRequirement, prerequisites, or unknown fields", () => {
    const valid = {
      key: "agonizing-blast",
      name: "Agonizing Blast",
      repeatable: true,
      prerequisites: [{ label: "Warlock level 2", test: { atLeast: [{ read: "classLevels", entry: "srd52:warlock" }, 2] } }],
      cantripRequirement: "damage",
      description: "Add your Charisma modifier to the cantrip's damage rolls.",
    };
    const minimal = { key: "eldritch-mind", name: "Eldritch Mind" };
    expect(InvocationRecord.safeParse(valid).success).toBe(true);
    expect(InvocationRecord.parse(minimal).repeatable).toBe(false);

    const pack = {
      format: "alchemy-content",
      version: 1,
      rules: "2024",
      pack: { id: "hb-inv", name: "Invocations" },
      invocations: [
        valid,
        minimal,
        { key: "bad-req", name: "Bad Req", cantripRequirement: "healing" },
        { key: "bad-prereq", name: "Bad Prereq", prerequisites: [{ label: "", test: { has: "invocations" } }] },
        { ...minimal, key: "extra-field", bonus: 1 },
      ],
    };
    const { pack: loaded, issues } = loadPack(pack, { hooks: noHooks });
    expect(loaded?.invocations.map((i) => i.key)).toEqual(["agonizing-blast", "eldritch-mind"]);
    expect(issues.map((issue) => [issue.path.join("."), issue.dropped])).toEqual([
      ["invocations.2.cantripRequirement", "record"],
      ["invocations.3.prerequisites.0.label", "record"],
      ["invocations.4", "record"],
    ]);
  });

  it("accepts optional dealsDamage and attackRoll booleans on spell records and rejects non-booleans", () => {
    const base = clone(examplePack.spells[0]);
    expect(SpellRecord.safeParse({ ...base, dealsDamage: true, attackRoll: true }).success).toBe(true);
    expect(SpellRecord.safeParse({ ...base, dealsDamage: "yes" }).success).toBe(false);
    expect(SpellRecord.safeParse({ ...base, attackRoll: 1 }).success).toBe(false);
  });

  it("validates monster records with multi-size and optional stat-block fields", () => {
    const minimal = {
      key: "wolf",
      name: "Wolf",
      size: "medium",
      creatureType: "beast",
      challengeRating: 0.25,
      armorClass: 12,
      hitPoints: 11,
      speed: { walk: 40 },
      abilities: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 },
    };
    const full = {
      ...minimal,
      key: "bandit",
      name: "Bandit",
      size: ["medium", "small"],
      creatureType: "humanoid",
      alignment: "neutral",
      hitDice: "2d8 + 2",
      hover: false,
      proficiencyBonus: 2,
      xp: 25,
      savingThrows: { dex: 3 },
      skills: { stealth: 4, perception: 2 },
      damageVulnerabilities: ["fire"],
      damageResistances: ["cold"],
      damageImmunities: ["poison"],
      conditionImmunities: ["poisoned"],
      senses: { darkvision: 60, passivePerception: 12 },
      languages: "Common, Thieves' Cant",
      gear: ["Leather Armor", "Scimitar"],
      traits: [{ key: "pack-tactics", name: "Pack Tactics", text: "Advantage on attack rolls." }],
      actions: [{ key: "scimitar", name: "Scimitar", text: "Melee Attack Roll: +3." }],
      bonusActions: [{ key: "dash", name: "Dash", text: "Move extra speed." }],
      reactions: [{ key: "parry", name: "Parry", text: "Add +2 to AC." }],
      legendaryActions: [{ key: "strike", name: "Strike", text: "Make one attack." }],
    };
    expect(MonsterRecord.safeParse(minimal).success).toBe(true);
    expect(MonsterRecord.safeParse(full).success).toBe(true);
    expect(MonsterRecord.safeParse({ ...minimal, size: ["medium"] }).success).toBe(false);
    expect(MonsterRecord.safeParse({ ...minimal, skills: { flying: 2 } }).success).toBe(false);
    expect(MonsterRecord.safeParse({ ...minimal, senses: { darkvision: 60 } }).success).toBe(false);
    expect(MonsterRecord.safeParse({ ...minimal, extra: true }).success).toBe(false);
  });

  it("validates magic item records and rejects invalid category, rarity, or unknown fields", () => {
    const attuned = {
      key: "cloak-of-protection",
      name: "Cloak of Protection",
      category: "wondrous-item",
      rarity: "uncommon",
      attunement: true,
      attunementRequirement: "by a spellcaster",
      prerequisites: [{ label: "Wizard level 1", test: { atLeast: [{ read: "classLevels", entry: "srd52:wizard" }, 1] } }],
      description: "You gain a +1 bonus to AC and saving throws.",
    };
    const unattuned = {
      key: "goggles-of-night",
      name: "Goggles of Night",
      category: "wondrous-item",
      subtype: "eyewear",
      rarity: "uncommon",
      attunement: false,
    };
    expect(MagicItemRecord.safeParse(attuned).success).toBe(true);
    expect(MagicItemRecord.safeParse(unattuned).success).toBe(true);
    const pack = {
      format: "alchemy-content",
      version: 1,
      rules: "2024",
      pack: { id: "hb-mi", name: "Magic Items" },
      magicItems: [
        attuned,
        unattuned,
        { ...unattuned, key: "bad-cat", category: "trinket" },
        { ...unattuned, key: "bad-rarity", rarity: "mythic" },
        { ...unattuned, key: "extra-field", bonus: 1 },
      ],
    };
    const { pack: loaded, issues } = loadPack(pack, { hooks: noHooks });
    expect(loaded?.magicItems.map((item) => item.key)).toEqual(["cloak-of-protection", "goggles-of-night"]);
    expect(issues.map((issue) => [issue.path.join("."), issue.dropped])).toEqual([
      ["magicItems.2.category", "record"],
      ["magicItems.3.rarity", "record"],
      ["magicItems.4", "record"],
    ]);
  });

  it("checks skill keys against the 18 SRD skills on classes, backgrounds, and skills", () => {
    const pack = {
      format: "alchemy-content",
      version: 1,
      rules: "2024",
      pack: { id: "hb-skills", name: "Skills" },
      classes: [
        {
          key: "bad-class",
          name: "Bad Class",
          hitDie: 8,
          savingThrows: ["str", "con"],
          skills: { choose: 1, from: ["athletics", "not-a-skill"] },
        },
        {
          key: "bad-multi",
          name: "Bad Multi",
          hitDie: 8,
          savingThrows: ["str", "con"],
          skills: { choose: 1, from: ["athletics"] },
          multiclass: { skills: { choose: 1, from: ["bogus-skill"] } },
        },
      ],
      backgrounds: [{ ...clone(examplePack.backgrounds[0]), key: "bad-bg", skills: ["athletics", "jumping"] }],
      skills: [{ key: "jumping", name: "Jumping", ability: "str" }],
    };
    const { pack: loaded, issues } = loadPack(pack, { hooks: noHooks });
    expect(loaded?.classes).toEqual([]);
    expect(loaded?.backgrounds).toEqual([]);
    expect(loaded?.skills).toEqual([]);
    expect(issues.map((issue) => [issue.path.join("."), issue.dropped])).toEqual([
      ["classes.0.skills.from.1", "record"],
      ["classes.1.multiclass.skills.from.0", "record"],
      ["backgrounds.0.skills.1", "record"],
      ["skills.0.key", "record"],
    ]);
  });
});

describe("versions", () => {
  it("refuses a pack of a newer version with a clear message", () => {
    const { pack, issues } = loadPack({ ...examplePack, version: 2 });
    expect(pack).toBeNull();
    expect(issues).toEqual([
      {
        path: ["version"],
        message: "This pack has format version 2, and this app reads version 1 or older. Update the app to load the pack.",
        dropped: "pack",
      },
    ]);
  });

  it("upgrades an older pack one version at a time", () => {
    // A test version 3: version 2 renamed "speed" to "walk", and version 3 renamed it back.
    const calls: number[] = [];
    const upgrades: Record<number, Upgrade> = {
      1: (pack) => {
        calls.push(1);
        const species = (pack.species as Record<string, unknown>[]).map(({ speed, ...rest }) => ({ ...rest, walk: speed }));
        return { ...pack, species };
      },
      2: (pack) => {
        calls.push(2);
        expect(pack.version).toBe(2);
        const species = (pack.species as Record<string, unknown>[]).map(({ walk, ...rest }) => ({ ...rest, speed: walk }));
        return { ...pack, species };
      },
    };
    const { pack, issues } = loadPack(examplePack, { version: 3, upgrades, hooks: noHooks });
    expect(calls).toEqual([1, 2]);
    expect(issues).toEqual([]);
    expect(pack?.version).toBe(3);
    expect(pack?.species[0].speed).toBe(30);
  });

  it("refuses an older pack that no upgrade covers", () => {
    expect(loadPack(examplePack, { version: 2, upgrades: {} }).issues[0].message).toBe("No upgrade from format version 1 to 2");
  });
});

describe("hooks", () => {
  const withHook = () => {
    const pack = clone(examplePack);
    (pack.feats[0].effects as unknown[]).push({ hook: "spell-points", args: { per: "level" } });
    return pack;
  };

  it("keeps the display layer of a record that names an unknown hook, and reports it", () => {
    const { pack, issues } = loadPack(withHook(), { hooks: noHooks });
    expect(issues).toEqual([
      {
        path: ["feats", 0, "effects", 1, "hook"],
        message: 'The engine has no hook "spell-points", so the record loads without its effects',
        dropped: "effects",
      },
    ]);
    expect(pack?.feats[0].traits).toHaveLength(2);
    expect(pack?.feats[0].effects).toBeUndefined();
  });

  it("keeps the effects when the engine has the hook", () => {
    const { pack, issues } = loadPack(withHook(), { hooks: new Set(["spell-points"]) });
    expect(issues).toEqual([]);
    expect(pack?.feats[0].effects).toHaveLength(2);
  });
});

describe("keys and references", () => {
  it("allows lowercase letters, digits and hyphens in a key", () => {
    expect(["fireball", "hb-7k2m9x", "level-20"].every(isKey)).toBe(true);
    expect(["Fireball", "fire_ball", "-fire", "fire--ball", "fire ball", ""].some(isKey)).toBe(false);
  });

  it("reads a reference as a pack id and a key", () => {
    expect(parseReference("srd52:fireball")).toEqual({ pack: "srd52", key: "fireball" });
    expect(parseReference("hb-7k2m9x:fireball")).toEqual({ pack: "hb-7k2m9x", key: "fireball" });
    expect(isReference("fireball")).toBe(false);
    expect(() => parseReference("srd52:")).toThrow("write it as pack:key");
  });

  it("makes a key from a name for a record with no upstream index", () => {
    expect(keyFromName("Agonizing Blast")).toBe("agonizing-blast");
    expect(keyFromName("Thieves' Tools")).toBe("thieves-tools");
    expect(keyFromName("Mask of Many Faces")).toBe("mask-of-many-faces");
    expect(keyFromName("Elven Lineage: Drow")).toBe("elven-lineage-drow");
    expect(isKey(keyFromName("Ölmänn's “Eye”"))).toBe(true);
  });

  it("checks that a reference points to a record of the right type", () => {
    const pack = clone(examplePack);
    pack.backgrounds[0].feat = "srd52:fireball";
    pack.spells[0].classes = ["srd52:sorcerer", "srd52:bard"];
    (pack.backgrounds[0].startingEquipment[0].items as { item: unknown }[])[0].item = "hb-x:spear";
    const loaded = loadPack(pack, { hooks: noHooks }).pack;
    expect(checkReferences(loaded ? [loaded] : [])).toEqual([
      {
        path: ["srd52", "backgrounds", 0, "feat"],
        message: '"srd52:fireball" is a record of spells, and this field needs a record of feats',
        dropped: "none",
      },
      {
        path: ["srd52", "backgrounds", 0, "startingEquipment", 0, "items", 0, "item"],
        message: '"hb-x:spear" refers to the pack "hb-x", which is not loaded',
        dropped: "none",
      },
      { path: ["srd52", "spells", 0, "classes", 1], message: '"srd52:bard" is not a record of classes in "srd52"', dropped: "none" },
    ]);
  });

  it("resolves a reference from a homebrew pack into the built-in pack", () => {
    const srd = loadPack(examplePack, { hooks: noHooks }).pack;
    const homebrew = loadPack(
      {
        format: "alchemy-content",
        version: 1,
        rules: "2024",
        pack: { id: "hb-7k2m9x", name: "My table" },
        backgrounds: [{ ...clone(examplePack.backgrounds[0]), key: "gladiator", name: "Gladiator", feat: "srd52:alert" }],
      },
      { hooks: noHooks },
    ).pack;
    expect(srd && homebrew && checkReferences([srd, homebrew])).toEqual([]);
  });

  it("checks read.entry, has.item, feature keys, multiclass tools, and equipment contents in checkReferences", () => {
    const srd = loadPack(examplePack, { hooks: noHooks }).pack;
    const valid = loadPack(
      {
        format: "alchemy-content",
        version: 1,
        rules: "2024",
        pack: { id: "hb-refs", name: "Refs" },
        classes: [
          {
            key: "scout",
            name: "Scout",
            hitDie: 8,
            savingThrows: ["dex", "wis"],
            skills: { choose: 1, from: ["stealth"] },
            multiclass: { tools: ["srd52:dice"] },
            features: [{ level: 1, key: "keen-eye", name: "Keen Eye", text: "Sharp eyes." }],
          },
        ],
        equipment: [{ key: "kit", name: "Kit", category: "adventuring-gear", contents: [{ item: "srd52:spear", quantity: 1 }] }],
        magicItems: [
          {
            key: "star-blade",
            name: "Star Blade",
            category: "weapon",
            rarity: "rare",
            attunement: false,
            traits: [{ key: "starlight", name: "Starlight", text: "Glows with starlight." }],
          },
        ],
        damageTypes: [{ key: "acid", name: "Acid" }],
        feats: [
          {
            key: "solo-feat",
            name: "Solo Feat",
            category: "general",
            repeatable: true,
            traits: [{ key: "repeatable", name: "Repeatable", text: "You can take this feat more than once." }],
            prerequisites: [
              { label: "Scout 2", test: { atLeast: [{ read: "classLevels", entry: "hb-refs:scout" }, 2] } },
              { label: "Keen Eye", test: { has: "features", item: "hb-refs:scout/keen-eye" } },
              { label: "Stonecunning", test: { has: "features", item: "srd52:dwarf/stonecunning" } },
              { label: "Savage Attacker", test: { has: "features", item: "srd52:savage-attacker/savage-attacker" } },
              { label: "Alert", test: { has: "features", item: "srd52:alert/initiative-proficiency" } },
              { label: "Starlight", test: { has: "features", item: "hb-refs:star-blade/starlight" } },
              { label: "Star Blade", test: { has: "weapons", item: "hb-refs:star-blade" } },
              { label: "Acid Resist", test: { has: "resistances", item: "hb-refs:acid" } },
            ],
          },
        ],
        invocations: [
          {
            key: "eye",
            name: "Eye",
            prerequisites: [{ label: "Solo Feat", test: { has: "features", item: "hb-refs:solo-feat/solo-feat" } }],
          },
          {
            key: "eye-two",
            name: "Eye Two",
            prerequisites: [
              { label: "Eye", test: { has: "invocations", item: "hb-refs:eye" } },
              { label: "Eye feature", test: { has: "features", item: "hb-refs:eye/eye" } },
            ],
          },
        ],
      },
      { hooks: noHooks },
    ).pack;
    expect(srd && valid && checkReferences([srd, valid])).toEqual([]);

    const broken = loadPack(
      {
        format: "alchemy-content",
        version: 1,
        rules: "2024",
        pack: { id: "hb-bad", name: "Bad Refs" },
        classes: [
          {
            key: "broken",
            name: "Broken",
            hitDie: 8,
            savingThrows: ["str", "con"],
            skills: { choose: 1, from: ["athletics"] },
            multiclass: { tools: ["srd52:alert"] },
            levels: [
              {
                level: 2,
                effects: [
                  {
                    add: "speed",
                    value: { read: "classLevels", entry: "srd52:fireball" },
                    when: { has: "resistances", item: "srd52:no-damage" },
                  },
                ],
              },
            ],
          },
        ],
        equipment: [{ key: "bad-pack", name: "Bad Pack", category: "adventuring-gear", contents: [{ item: "missing:item", quantity: 1 }] }],
        magicItems: [{ key: "plain-ring", name: "Plain Ring", category: "ring", rarity: "common", attunement: false }],
        feats: [
          {
            key: "bad-prereqs",
            name: "Bad Prereqs",
            category: "general",
            repeatable: false,
            prerequisites: [
              { label: "Missing trait", test: { has: "features", item: "srd52:dwarf/no-such-trait" } },
              { label: "Bare ref", test: { has: "features", item: "srd52:dwarf" } },
              { label: "Wrong type", test: { has: "features", item: "srd52:fireball/boom" } },
              { label: "Traitless item", test: { has: "features", item: "hb-bad:plain-ring/plain-ring" } },
            ],
          },
        ],
      },
      { hooks: noHooks },
    ).pack;
    expect(srd && broken && checkReferences([srd, broken]).filter((i) => i.path[0] === "hb-bad")).toEqual([
      {
        path: ["hb-bad", "classes", 0, "levels", 0, "effects", 0, "value", "entry"],
        message: '"srd52:fireball" is a record of spells, and this field needs a record of classes',
        dropped: "none",
      },
      {
        path: ["hb-bad", "classes", 0, "levels", 0, "effects", 0, "when", "item"],
        message: '"srd52:no-damage" is not a record of damageTypes in "srd52"',
        dropped: "none",
      },
      {
        path: ["hb-bad", "classes", 0, "multiclass", "tools", 0],
        message: '"srd52:alert" is a record of feats, and this field needs a record of equipment',
        dropped: "none",
      },
      {
        path: ["hb-bad", "feats", 0, "prerequisites", 0, "test", "item"],
        message: '"srd52:dwarf/no-such-trait" names no feature or trait "no-such-trait" on "srd52:dwarf"',
        dropped: "none",
      },
      {
        path: ["hb-bad", "feats", 0, "prerequisites", 1, "test", "item"],
        message: '"srd52:dwarf" must name a feature or trait as "pack:key/trait"',
        dropped: "none",
      },
      {
        path: ["hb-bad", "feats", 0, "prerequisites", 2, "test", "item"],
        message:
          '"srd52:fireball" is a record of spells, and this field needs a record of classes or subclasses or species or backgrounds or feats or invocations or magicItems',
        dropped: "none",
      },
      {
        path: ["hb-bad", "feats", 0, "prerequisites", 3, "test", "item"],
        message: '"hb-bad:plain-ring/plain-ring" names no feature or trait "plain-ring" on "hb-bad:plain-ring"',
        dropped: "none",
      },
      {
        path: ["hb-bad", "equipment", 0, "contents", 0, "item"],
        message: '"missing:item" refers to the pack "missing", which is not loaded',
        dropped: "none",
      },
    ]);
  });
});
