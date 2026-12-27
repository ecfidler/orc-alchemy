import { describe, expect, it } from "vitest";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { loadPack2014 } from "../format/srd51-load.ts";
import { type MagicItemRecord2014, type Pack2014, RECORD_TYPES_2014 } from "../format/srd51-schema.ts";
import { addClass2014, type Entity2014, evaluate2014, itemSpentId, MAX_ATTUNED_ITEMS_2014, select2014, setAbilityScores, setValue2014 } from "./index.ts";

function makePack2014(id: string, magicItems: MagicItemRecord2014[], extra: Partial<Pack2014> = {}): Pack2014 {
  const emptyLists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id, name: `Pack ${id}`, version: "1.0.0" },
    ...emptyLists,
    magicItems,
    exhaustionLevels: [],
    deathSaveRules: [],
    ...extra,
  } as unknown as Pack2014;
}

const TEST_CHARACTER_PACK = makePack2014("test-chars", [], {
  classes: [
    { key: "fighter", name: "Fighter", hitDie: 10 },
    { key: "paladin", name: "Paladin", hitDie: 10 },
    { key: "wizard", name: "Wizard", hitDie: 6 },
  ],
  races: [
    { key: "dwarf", name: "Dwarf", size: "medium", speed: 25 },
    { key: "elf", name: "Elf", size: "medium", speed: 30 },
  ],
});

describe("rules2014 magic items, attunement, item uses, and unresolved reporting", () => {
  it("applies the effects of a 4th attuned item and reports no limit", () => {
    // Construct an entity with 4 attuned magic items via nested attuned selections:
    // 1. Cloak of Protection (+1 AC, +1 saves)
    // 2. Ring of Protection (+1 AC, +1 saves)
    // 3. Belt of Hill Giant Strength (STR min 21)
    // 4. Ioun Stone (Protection) (+1 AC) -> 4th item
    const entity: Entity2014 = {
      selections: [
        {
          key: "other-magic-items",
          options: [
            { key: "cloak-of-protection", selections: [{ key: "attuned", option: { key: "yes" } }] },
            { key: "ring-of-protection", selections: [{ key: "attuned", option: { key: "yes" } }] },
            { key: "belt-of-hill-giant-strength", selections: [{ key: "attuned", option: { key: "yes" } }] },
            { key: "ioun-stone-protection-", selections: [{ key: "attuned", option: { key: "yes" } }] },
          ],
        },
      ],
    };

    const { built, problems } = evaluate2014(entity);
    expect(MAX_ATTUNED_ITEMS_2014).toBe(3);
    expect(built.attunedItems).toEqual(["cloak-of-protection", "ring-of-protection", "belt-of-hill-giant-strength", "ioun-stone-protection-"]);
    expect(problems).toEqual([]);

    // Each item applies: +1 +1 +1 AC (base 10 => 13), STR min 21, +2 saves.
    expect(built.abilities.str).toBe(21);
    expect(built.armorClass).toBe(13);
    expect(built.saveBonuses.dex).toBe(2);
  });

  it("also applies a 4th item that values.attunedItems names", () => {
    const entity: Entity2014 = {
      selections: [
        {
          key: "other-magic-items",
          options: [{ key: "cloak-of-protection" }, { key: "ring-of-protection" }, { key: "amulet-of-health" }, { key: "ioun-stone-protection-" }],
        },
      ],
      values: {
        attunedItems: ["cloak-of-protection", "ring-of-protection", "amulet-of-health", "ioun-stone-protection-"],
      },
    };

    const { built, problems } = evaluate2014(entity);
    expect(built.attunedItems).toEqual(["cloak-of-protection", "ring-of-protection", "amulet-of-health", "ioun-stone-protection-"]);
    expect(built.abilities.con).toBe(19);
    expect(built.armorClass).toBe(13);
    expect(problems).toEqual([]);
  });

  it("replaces the uses of Eyes of Charming with the uses in orc-alchemy.items/facts and resolves all 4 precedence levels", () => {
    const homebrewWand: MagicItemRecord2014 = {
      key: "wand-of-sparks",
      name: "Wand of Sparks",
      list: "other-magic-items",
      type: "wand",
      rarity: "uncommon",
      attunement: false,
      uses: { unit: "charge", amount: 7, recharge: "dawn", recover: "1d6 + 1" },
    };
    const homebrewPack = makePack2014("homebrew-magic", [homebrewWand]);

    let entity: Entity2014 = {
      selections: [],
      values: {
        "orc-alchemy.items/facts": {
          "other-magic-items/eyes-of-charming": { uses: { amount: 5 } },
        },
        customItems: [
          {
            key: "lucky-coin",
            name: "Lucky Coin",
            quantity: 1,
            uses: { unit: "flip", amount: 2, recharge: "long-rest", recover: "all" },
          },
        ],
      },
    };
    entity = select2014(entity, ["other-magic-items"], "eyes-of-charming", { packs: [homebrewPack] });
    entity = select2014(entity, ["other-magic-items"], "wand-of-sparks", { packs: [homebrewPack] });
    entity = select2014(entity, ["equipment"], "healer-s-kit", { packs: [homebrewPack] });

    const { built } = evaluate2014(entity, { packs: [homebrewPack] });

    // Level 1: manual override beats SRD 3 charges on Eyes of Charming.
    const eyes = built.itemUses.find((u) => u.key === "eyes-of-charming");
    expect(eyes).toMatchObject({
      id: itemSpentId("other-magic-items", "eyes-of-charming"),
      source: "manual",
      consumed: false,
      optionIds: [],
    });
    // The uses by hand replace the SRD uses as a whole: no option and no dawn from the source.
    expect(eyes?.uses).toEqual({ unit: "use", amount: 5, recharge: "none", recover: "all" });

    // Level 2: custom item fields.
    const coin = built.itemUses.find((u) => u.key === "lucky-coin");
    expect(coin).toMatchObject({
      id: "item/custom/lucky-coin",
      source: "custom",
      uses: { unit: "flip", amount: 2, recharge: "long-rest", recover: "all" },
    });

    // Level 3: homebrew magic item.
    const wand = built.itemUses.find((u) => u.key === "wand-of-sparks");
    expect(wand).toMatchObject({
      id: "item/other-magic-items/wand-of-sparks",
      source: "homebrew",
      uses: { unit: "charge", amount: 7, recharge: "dawn", recover: "1d6 + 1" },
    });

    // Level 4: built-in SRD data.
    const kit = built.itemUses.find((u) => u.key === "healer-s-kit");
    expect(kit).toMatchObject({
      id: "item/equipment/healer-s-kit",
      source: "srd",
      consumed: false,
      uses: { unit: "use", amount: 10, recharge: "none", recover: "all" },
    });
  });

  it("populates Staff of the Magi charges/options in itemUses and keeps Spell Absorption uncounted in features", () => {
    const opts = { packs: [TEST_CHARACTER_PACK] };
    let entity: Entity2014 = { selections: [] };
    entity = addClass2014(entity, "wizard", opts);
    entity = select2014(entity, ["magic-weapons"], "staff-of-the-magi", opts);
    entity = select2014(entity, ["magic-weapons", "staff-of-the-magi", "attuned"], "yes", opts);

    const { built, problems } = evaluate2014(entity, opts);
    expect(problems).toEqual([]);

    const staffUses = built.itemUses.find((u) => u.key === "staff-of-the-magi");
    expect(staffUses).toBeDefined();
    expect(staffUses?.id).toBe("item/magic-weapons/staff-of-the-magi");
    expect(staffUses?.uses?.amount).toBe(50);
    expect(staffUses?.uses?.recharge).toBe("dawn");
    expect(staffUses?.uses?.recover).toBe("4d6 + 2");
    expect(staffUses?.uses?.options?.length).toBeGreaterThan(5);
    expect(staffUses?.optionIds).toContain("item/magic-weapons/staff-of-the-magi/fireball");

    const absorption = built.features.find((f) => f.id === "staff-of-the-magi/spell-absorption");
    expect(absorption).toMatchObject({
      name: "Spell Absorption",
      source: "staff-of-the-magi",
      section: "reaction",
    });
    expect(absorption?.uses).toBeUndefined();
    expect(built.spellAttackBonus).toBe(2);
  });

  it("reports consumed: true on Potion of healing and 10 uses (recharge: none) on Healer's kit", () => {
    let entity: Entity2014 = { selections: [] };
    entity = select2014(entity, ["equipment"], "potion-of-healing");
    entity = select2014(entity, ["equipment"], "healer-s-kit");

    const { built } = evaluate2014(entity);
    const potion = built.itemUses.find((u) => u.key === "potion-of-healing");
    const kit = built.itemUses.find((u) => u.key === "healer-s-kit");

    expect(potion).toMatchObject({
      id: "item/equipment/potion-of-healing",
      consumed: true,
      source: "srd",
    });
    expect(potion?.uses).toBeUndefined();

    expect(kit).toMatchObject({
      id: "item/equipment/healer-s-kit",
      consumed: false,
      source: "srd",
      uses: { unit: "use", amount: 10, recharge: "none", recover: "all" },
    });
  });

  it("loads a saved character with driftglobe cleanly and reports an unresolved item until a pack defines it", () => {
    const saved: Entity2014 = {
      selections: [{ key: "other-magic-items", options: [{ key: "driftglobe" }] }],
    };

    const withoutPack = evaluate2014(saved);
    expect(withoutPack.problems.some((p) => p.kind === "unknown-choice" && p.path.includes("driftglobe"))).toBe(true);

    const driftglobePack = makePack2014("non-srd-pack", [
      {
        key: "driftglobe",
        name: "Driftglobe",
        list: "other-magic-items",
        type: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        weight: 1,
        uses: { unit: "use", amount: 1, recharge: "dawn", recover: "all", options: [{ name: "Daylight", cost: 1 }] },
      },
    ]);

    const withPack = evaluate2014(saved, { packs: [driftglobePack] });
    expect(withPack.problems).toEqual([]);
    expect(withPack.built.magicItems).toContain("driftglobe");
    expect(withPack.built.itemUses.find((u) => u.key === "driftglobe")?.source).toBe("homebrew");
  });

  it("does not duplicate replaced counted features while keeping uncounted traits in features", () => {
    let entity: Entity2014 = { selections: [] };
    entity = select2014(entity, ["other-magic-items"], "eyes-of-charming");
    entity = select2014(entity, ["other-magic-items", "eyes-of-charming", "attuned"], "yes");
    entity = select2014(entity, ["other-magic-items"], "cape-of-the-mountebank");
    entity = select2014(entity, ["other-magic-items"], "ioun-stone-awareness-");
    entity = select2014(entity, ["other-magic-items", "ioun-stone-awareness-", "attuned"], "yes");
    entity = select2014(entity, ["other-magic-items"], "boots-of-speed");
    entity = select2014(entity, ["other-magic-items", "boots-of-speed", "attuned"], "yes");

    const { built } = evaluate2014(entity);
    expect(built.features.some((f) => f.source === "eyes-of-charming")).toBe(false);
    expect(built.features.some((f) => f.source === "cape-of-the-mountebank")).toBe(false);
    expect(built.features.some((f) => f.source === "ioun-stone-awareness-" && f.uses === undefined)).toBe(true);
    expect(built.features.some((f) => f.source === "boots-of-speed" && f.section === "bonus-action" && f.uses === undefined)).toBe(true);
  });

  it("applies magicalAcBonus on magic shields and armor (and Demon Armor unarmed claws)", () => {
    let entity: Entity2014 = { selections: [] };
    entity = select2014(entity, ["magic-armor"], "demon-armor");
    entity = select2014(entity, ["magic-armor", "demon-armor", "attuned"], "yes");
    entity = select2014(entity, ["magic-armor"], "shield-1");

    const { built } = evaluate2014(entity);
    // Demon Armor: Plate 18 + 1 magic = 19; Shield +1: 2 + 1 magic = +3 => 22 AC.
    expect(built.armorClass).toBe(22);
    expect(built.languages).toContain("abyssal");
    expect(built.weaponAttacks.some((a) => a.name === "Demon Armor Claws" && a.damage === "1d8+1")).toBe(true);
  });

  it("wears magic armor that needs attunement and that values.wornArmor or values.wieldedShield names only when it is attuned", () => {
    const gatedShieldPack = makePack2014("gated-shield", [
      {
        key: "aegis-shield",
        name: "Aegis Shield",
        list: "magic-armor",
        type: "armor",
        rarity: "rare",
        attunement: true,
        armor: { category: "shield", baseAc: 2, dexLimit: null },
        magicalAcBonus: 2,
      },
    ]);
    const opts = { packs: [gatedShieldPack] };

    // The slots of an unattuned Demon Armor and Aegis Shield are empty.
    const unattuned: Entity2014 = {
      selections: [],
      values: { wornArmor: "demon-armor", wieldedShield: "aegis-shield" },
    };
    const builtUnattuned = evaluate2014(unattuned, opts).built;
    expect(builtUnattuned).toMatchObject({ wornArmor: null, shield: null, armorClass: 10 });

    // Once attuned: Plate 18 + 1, and a shield 2 + 2 => 23 AC.
    const attuned = setValue2014(unattuned, "attunedItems", ["demon-armor", "aegis-shield"]);
    expect(evaluate2014(attuned, opts).built.armorClass).toBe(23);
  });

  it("reports the item prerequisites (class, spellcaster, race, alignment) of an attuned item, and applies its effects", () => {
    const opts = { packs: [TEST_CHARACTER_PACK] };

    // Fighter carrying Holy Avenger cannot attune: attuned->yes is unavailable with code "item-prereq".
    let fighter = addClass2014({ selections: [] }, "fighter", opts);
    fighter = select2014(fighter, ["magic-weapons"], "holy-avenger-longsword", opts);
    const fighterEval = evaluate2014(fighter, opts);
    const attunedSel = fighterEval.selections.find((s) => s.actualPath.join("/") === "magic-weapons/holy-avenger-longsword/attuned");
    const yesOpt = attunedSel?.options.find((o) => o.key === "yes");
    expect(yesOpt?.available).toBe(false);
    expect(yesOpt?.unmetPrereqs).toEqual([{ code: "item-prereq", required: ["paladin"], label: "a paladin" }]);

    // Forcing attunement on Staff of the Magi on a Fighter reports a prerequisite problem, and the effects apply.
    const forcedFighter: Entity2014 = {
      selections: [
        ...fighter.selections,
        { key: "magic-weapons", options: [{ key: "staff-of-the-magi", selections: [{ key: "attuned", option: { key: "yes" } }] }] },
      ],
    };
    const forcedEval = evaluate2014(forcedFighter, opts);
    expect(forcedEval.built.attunedItems).toContain("staff-of-the-magi");
    expect(forcedEval.built.spellAttackBonus).toBe(2);
    expect(forcedEval.problems.some((p) => p.kind === "prerequisite" && p.reason.includes("sorcerer"))).toBe(true);

    // Same via values.attunedItems: the effects apply, with a problem.
    const fighterWithValueAttune: Entity2014 = {
      selections: [...fighter.selections, { key: "magic-weapons", options: [{ key: "staff-of-the-magi" }] }],
      values: { attunedItems: ["staff-of-the-magi"] },
    };
    const valueEval = evaluate2014(fighterWithValueAttune, opts);
    expect(valueEval.built.attunedItems).toEqual(["staff-of-the-magi"]);
    expect(valueEval.built.spellAttackBonus).toBe(2);
    expect(valueEval.problems.some((p) => p.kind === "prerequisite" && p.path.includes("staff-of-the-magi"))).toBe(true);

    // Paladin attuning to Holy Avenger succeeds cleanly.
    let paladin = addClass2014({ selections: [] }, "paladin", opts);
    paladin = select2014(paladin, ["magic-weapons"], "holy-avenger-longsword", opts);
    paladin = select2014(paladin, ["magic-weapons", "holy-avenger-longsword", "attuned"], "yes", opts);
    const paladinEval = evaluate2014(paladin, opts);
    expect(paladinEval.problems).toEqual([]);
    expect(paladinEval.built.attunedItems).toContain("holy-avenger-longsword");

    // Alignment (Talisman of Pure Good), race (Dwarven Thrower), and spellcaster (Pearl of Power) prereqs.
    const goodDwarfWizard: Entity2014 = {
      selections: [
        { key: "alignment", option: { key: "lawful-good" } },
        { key: "race", option: { key: "dwarf" } },
        { key: "class", options: [{ key: "wizard", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
        {
          key: "other-magic-items",
          options: [
            { key: "talisman-of-pure-good", selections: [{ key: "attuned", option: { key: "yes" } }] },
            { key: "pearl-of-power", selections: [{ key: "attuned", option: { key: "yes" } }] },
          ],
        },
        { key: "magic-weapons", options: [{ key: "dwarven-thrower", selections: [{ key: "attuned", option: { key: "yes" } }] }] },
      ],
    };
    const goodEval = evaluate2014(goodDwarfWizard, opts);
    expect(goodEval.problems).toEqual([]);
    expect(goodEval.built.attunedItems).toEqual(["talisman-of-pure-good", "pearl-of-power", "dwarven-thrower"]);

    const evilElfFighter: Entity2014 = {
      selections: [
        { key: "alignment", option: { key: "lawful-evil" } },
        { key: "race", option: { key: "elf" } },
        { key: "class", options: [{ key: "fighter", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
      ],
      values: { attunedItems: ["talisman-of-pure-good", "pearl-of-power", "dwarven-thrower"] },
    };
    const CARRIED = [
      { key: "other-magic-items", options: [{ key: "talisman-of-pure-good" }, { key: "pearl-of-power" }] },
      { key: "magic-weapons", options: [{ key: "dwarven-thrower" }] },
    ];
    const evilEval = evaluate2014(evilElfFighter, opts);
    // The character does not have the items, so none is attuned.
    expect(evilEval.built.attunedItems).toEqual([]);
    expect(evilEval.problems.filter((p) => p.kind === "prerequisite")).toEqual([]);

    // With the items, each one is attuned and has its problem.
    const evilWithItems = evaluate2014({ ...evilElfFighter, selections: [...evilElfFighter.selections, ...CARRIED] }, opts);
    expect(evilWithItems.built.attunedItems).toEqual(["talisman-of-pure-good", "pearl-of-power", "dwarven-thrower"]);
    expect(evilWithItems.problems.map((p) => p.path.join("/"))).toEqual(evilWithItems.built.attunedItems.map((key) => `values/attunedItems/${key}`));
  });

  it("loads homebrew packs with orc-alchemy.items/uses and orc-alchemy.items/consumed via loadPack2014 and prioritizes itemFacts over legacy facts", () => {
    const emptyLists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
    const loaded = loadPack2014({
      format: FORMAT,
      version: CURRENT_VERSION,
      rules: "2014",
      pack: { id: "hb-ext-uses", name: "Homebrew Extended Uses" },
      ...emptyLists,
      magicItems: [
        {
          key: "ember-orb",
          name: "Ember Orb",
          list: "other-magic-items",
          type: "wondrous-item",
          rarity: "rare",
          attunement: false,
          "orc-alchemy.items/uses": { unit: "charge", amount: 4, recharge: "dawn", recover: "1d4" },
          "orc-alchemy.items/consumed": false,
        },
        {
          key: "spark-vial",
          name: "Spark Vial",
          list: "other-magic-items",
          type: "potion",
          rarity: "common",
          attunement: false,
          "orc-alchemy.items/consumed": true,
        },
      ],
    });
    expect(loaded.issues).toEqual([]);
    expect(loaded.pack).not.toBeNull();
    const pack = loaded.pack as Pack2014;

    let entity: Entity2014 = {
      selections: [],
      values: {
        "orc-alchemy.items/facts": { "other-magic-items/ember-orb": { uses: { amount: 6 } } },
        itemFacts: { "other-magic-items/ember-orb": { uses: { amount: 9 } } },
      },
    };
    entity = select2014(entity, ["other-magic-items"], "ember-orb", { packs: [pack] });
    entity = select2014(entity, ["other-magic-items"], "spark-vial", { packs: [pack] });

    const { built, problems } = evaluate2014(entity, { packs: [pack] });
    expect(problems).toEqual([]);
    // itemFacts (9) takes precedence over legacy orc-alchemy.items/facts (6).
    expect(built.itemUses.find((u) => u.key === "ember-orb")).toMatchObject({
      source: "manual",
      uses: { unit: "use", amount: 9, recharge: "none", recover: "all" },
    });
    expect(built.itemUses.find((u) => u.key === "spark-vial")).toMatchObject({
      source: "homebrew",
      consumed: true,
    });
  });

  it("boosts Belt of Giant Strength minimum with Hammer of Thunderbolts (+4 STR, capped at 30) and populates grant provenance", () => {
    const base = setAbilityScores({ selections: [] }, { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    const withHillBelt: Entity2014 = {
      ...base,
      selections: [
        ...base.selections,
        {
          key: "other-magic-items",
          options: [
            { key: "belt-of-hill-giant-strength", selections: [{ key: "attuned", option: { key: "yes" } }] },
            { key: "gauntlets-of-ogre-power", selections: [{ key: "attuned", option: { key: "yes" } }] },
          ],
        },
        {
          key: "magic-weapons",
          options: [{ key: "hammer-of-thunderbolts", selections: [{ key: "attuned", option: { key: "yes" } }] }],
        },
      ],
    };
    const hillBuilt = evaluate2014(withHillBelt).built;
    // Hill Giant Belt (21) + Hammer of Thunderbolts (+4) = 25.
    expect(hillBuilt.abilities.str).toBe(25);
    expect(hillBuilt.abilityIncreases.find((inc) => inc.source === "hammer-of-thunderbolts")?.grant).toEqual({
      layer: "built-in",
      recordType: "magicItems",
      recordKey: "hammer-of-thunderbolts",
      choicePath: ["magic-weapons", "hammer-of-thunderbolts"],
    });

    const withStormBelt: Entity2014 = {
      ...base,
      selections: [
        ...base.selections,
        {
          key: "other-magic-items",
          options: [
            { key: "belt-of-storm-giant-strength", selections: [{ key: "attuned", option: { key: "yes" } }] },
            { key: "gauntlets-of-ogre-power", selections: [{ key: "attuned", option: { key: "yes" } }] },
          ],
        },
        {
          key: "magic-weapons",
          options: [{ key: "hammer-of-thunderbolts", selections: [{ key: "attuned", option: { key: "yes" } }] }],
        },
      ],
    };
    // Storm Giant Belt (29) + Hammer of Thunderbolts (+4) capped at 30.
    expect(evaluate2014(withStormBelt).built.abilities.str).toBe(30);
  });
});
