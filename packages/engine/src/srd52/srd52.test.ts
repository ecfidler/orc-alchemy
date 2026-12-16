// The built-in pack srd52 against SRD 5.2.1 (ORC-224). The fixture is the text of the PDF:
// scripts/extract-srd-text.ts writes it. The pack is the output of scripts/import-srd.ts.

import { describe, expect, it } from "vitest";
import pack from "../../content/srd52.json" with { type: "json" };
import provenance from "../../content/srd52.provenance.json" with { type: "json" };
import monstersPack from "../../content/srd52-monsters.json" with { type: "json" };
import monstersProvenance from "../../content/srd52-monsters.provenance.json" with { type: "json" };
import { CORRECTION_LIST } from "../../scripts/srd-corrections.ts";
import { keyFromName, referenceTo, SRD_PACK } from "../format/keys.ts";
import { loadPack } from "../format/load.ts";
import type { EquipmentRecord, SpellRecord } from "../format/schema.ts";
import { loadContentPack } from "../rules2024/packs.ts";
import srd from "./fixtures/srd-5.2.1-text.json" with { type: "json" };

// The expected value, so the test keeps its own copy and does not import the one of the script.
const ATTRIBUTION =
  "This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.";

const loaded = loadPack(pack);
if (!loaded.pack) throw new Error("The srd52 pack does not load");
const content = loaded.pack;

const loadedMonsters = loadPack(monstersPack);
if (!loadedMonsters.pack) throw new Error("The srd52-monsters pack does not load");
const monstersContent = loadedMonsters.pack;

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const nameOf = (records: { key: string; name: string }[]) => {
  const names = new Map(records.map((r) => [referenceTo(SRD_PACK, r.key), r.name]));
  return (reference: string) => names.get(reference) ?? reference;
};

describe("the srd52 pack", () => {
  it("has the record counts of SRD 5.2.1", () => {
    const counts = Object.fromEntries(
      (["classes", "subclasses", "species", "backgrounds", "feats", "spells", "magicItems", "metamagic", "invocations", "weaponMasteries"] as const).map(
        (type) => [type, content[type].length],
      ),
    );
    expect(counts).toEqual({
      classes: 12,
      subclasses: 12,
      species: 9,
      backgrounds: 4,
      feats: 17,
      spells: 339,
      magicItems: 277,
      metamagic: 10,
      invocations: 28,
      weaponMasteries: 8,
    });
    expect(content.metamagic.every((option) => option.key === keyFromName(option.name))).toBe(true);
    expect(content.invocations.every((invocation) => invocation.key === keyFromName(invocation.name))).toBe(true);
  });

  it("applies SRD 5.2.1 category, subtype, and description corrections to magic items", () => {
    const byKey = new Map(content.magicItems.map((item) => [item.key, item]));
    for (const rod of [
      "immovable-rod",
      "rod-of-absorption",
      "rod-of-alertness",
      "rod-of-lordly-might",
      "rod-of-resurrection",
      "rod-of-rulership",
      "rod-of-security",
    ]) {
      expect(byKey.get(rod)?.category, rod).toBe("rod");
    }
    expect(byKey.get("spell-scroll")?.category).toBe("scroll");
    expect(byKey.get("ammunition-1")).toMatchObject({ subtype: "Any Ammunition", rarity: "uncommon" });
    expect(byKey.get("ammunition-1")?.description).toContain("You have a +1 bonus to attack rolls and damage rolls");
    expect(byKey.get("ammunition-2")).toMatchObject({ subtype: "Any Ammunition", rarity: "rare" });
    expect(byKey.get("ammunition-3")).toMatchObject({ subtype: "Any Ammunition", rarity: "very-rare" });
    for (const variant of [
      "weapon-1",
      "weapon-2",
      "weapon-3",
      "wand-of-the-war-mage-1",
      "wand-of-the-war-mage-2",
      "wand-of-the-war-mage-3",
      "horn-of-valhalla-1",
      "horn-of-valhalla-2",
      "horn-of-valhalla-3",
      "horn-of-valhalla-4",
    ]) {
      expect(byKey.get(variant)?.description, variant).not.toMatch(/^(Common|Uncommon|Rare|Very Rare|Legendary|Artifact) \([^)]+\)/);
    }
    expect(byKey.get("ring-of-spell-storing")?.description).toContain("1d6 - 1 levels");
    expect(byKey.get("rod-of-lordly-might")?.description).not.toContain("grants a+3 bonus");
    expect(byKey.get("rod-of-lordly-might")?.description).toContain("grants a +3 bonus");
  });

  it("loads with no issue, in the schema and in the engine", () => {
    expect(loaded.issues).toEqual([]);
    expect(loadContentPack(pack).issues).toEqual([]);
  });

  it("gives the SRD 5.2.1 attribution, says that the material is changed, and names the upstream commit", () => {
    expect(content.pack).toMatchObject({ id: "srd52", license: "CC-BY-4.0", attribution: ATTRIBUTION, modified: true });
    expect(provenance).toEqual({
      repository: "https://github.com/5e-bits/5e-srd-api",
      commit: "3b6da29a45b3b328c2409cf97a14e2507e291bf8",
      date: expect.stringMatching(/^2026-11-14T/),
      path: "packages/5e-database/src/2024/en",
    });
  });
});

describe("the srd52-monsters pack", () => {
  it("loads with no issue, in the schema and in the engine", () => {
    expect(loadedMonsters.issues).toEqual([]);
    expect(loadContentPack(monstersPack).issues).toEqual([]);
  });

  it("gives the SRD 5.2.1 attribution, says that the material is changed, and names the upstream commit", () => {
    expect(monstersContent.pack).toMatchObject({ id: "srd52-monsters", license: "CC-BY-4.0", attribution: ATTRIBUTION, modified: true });
    expect(monstersProvenance).toEqual({
      repository: "https://github.com/5e-bits/5e-srd-api",
      commit: "3b6da29a45b3b328c2409cf97a14e2507e291bf8",
      date: expect.stringMatching(/^2026-11-14T/),
      path: "packages/5e-database/src/2024/en",
    });
  });

  it("has the monster and beast counts of SRD 5.2.1, including Octopus", () => {
    expect(monstersContent.monsters).toHaveLength(342);
    expect(monstersContent.monsters.filter((m) => m.creatureType === "beast")).toHaveLength(84);
    expect(monstersContent.monsters.filter((m) => m.creatureType === "swarm-of-tiny-beasts")).toHaveLength(6);
    const octopus = monstersContent.monsters.find((m) => m.key === "octopus");
    expect(octopus).toMatchObject({
      name: "Octopus",
      size: "small",
      creatureType: "beast",
      challengeRating: 0,
      armorClass: 12,
      hitPoints: 3,
      speed: { walk: 5, swim: 30 },
    });
  });

  it("preserves usage parentheticals and formatted spellcasting lists without truncated entries", () => {
    const byKey = new Map(monstersContent.monsters.map((m) => [m.key, m]));
    expect(byKey.get("giant-octopus")?.reactions).toContainEqual(expect.objectContaining({ key: "ink-cloud", name: "Ink Cloud (1/Day)" }));
    expect(byKey.get("giant-spider")?.actions).toContainEqual(expect.objectContaining({ key: "web", name: "Web (Recharge 5–6)" }));
    expect(byKey.get("aboleth")?.traits).toContainEqual(
      expect.objectContaining({ key: "legendary-resistance", name: "Legendary Resistance (3/Day, or 4/Day in Lair)" }),
    );
    expect(byKey.get("cloaker")?.bonusActions).toContainEqual(
      expect.objectContaining({ key: "phantasms", name: "Phantasms (Recharges after a Short or Long Rest)" }),
    );
    expect(byKey.get("night-hag")?.actions).toContainEqual(
      expect.objectContaining({ key: "nightmare-haunting-requires-soul-bag", name: "Nightmare Haunting (1/Day; Requires Soul Bag)" }),
    );

    const mageSpellcasting = byKey.get("mage")?.actions?.find((a) => a.key === "spellcasting");
    expect(mageSpellcasting?.text).toContain("At Will: Detect Magic, Light, Mage Armor (Included in AC), Mage Hand, Prestidigitation");
    expect(mageSpellcasting?.text).toContain("2/Day Each: Fireball (level 4 version), Invisibility");
    expect(mageSpellcasting?.text).toContain("1/Day Each: Cone of Cold, Fly");

    const archmageSpellcasting = byKey.get("archmage")?.actions?.find((a) => a.key === "spellcasting");
    expect(archmageSpellcasting?.text).toContain("Lightning Bolt (level 7 version)");
    expect(archmageSpellcasting?.text).toContain("Cone of Cold (level 9 version)");

    const sections = ["traits", "actions", "bonusActions", "reactions", "legendaryActions"] as const;
    const truncatedSpellcasting = monstersContent.monsters.flatMap((m) =>
      sections.flatMap((s) => (m[s] ?? []).filter((t) => t.name === "Spellcasting" && t.text.trim().endsWith(":")).map(() => m.key)),
    );
    expect(truncatedSpellcasting).toEqual([]);
  });
});

// The spell header as the SRD prints it. The pack keeps "Concentration" and "Ritual" as flags.
function spellHeader(spell: SpellRecord, className: (reference: string) => string) {
  const school = capital(spell.school);
  const classes = spell.classes.map(className).join(", ");
  const { verbal, somatic, material } = spell.components;
  return {
    name: spell.name,
    header: `${spell.level === 0 ? `${school} Cantrip` : `Level ${spell.level} ${school}`} (${classes})`,
    castingTime: spell.ritual ? `${spell.castingTime} or Ritual` : spell.castingTime,
    range: spell.range,
    components: [verbal && "V", somatic && "S", material && `M (${material})`].filter(Boolean).join(", "),
    duration: spell.concentration ? `Concentration, ${spell.duration}` : spell.duration,
  };
}

// A typing error in the SRD text itself. The pack has the correct form: p157 has no comma after "Concentration".
const SRD_TYPING_ERRORS: Record<string, Partial<(typeof srd.spells)[number]>> = {
  "Protection from Evil and Good": { duration: "Concentration, up to 10 minutes" },
};

// Upstream writes straight quotes and hyphens where the SRD has curly quotes and dashes.
const straightQuotes = <T extends Record<string, unknown>>(row: T): T =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "string" ? v.replace(/’/g, "'").replace(/—/g, "-") : v])) as T;

describe("the spells against the SRD 5.2.1 text", () => {
  const className = nameOf(content.classes);
  const byName = new Map(content.spells.map((s) => [s.name, s]));

  const spells = srd.spells.map(straightQuotes);

  it("has each spell of the SRD, and no other", () => {
    expect([...byName.keys()].sort()).toEqual(spells.map((s) => s.name).sort());
  });

  it.each(spells.map((s) => [s.name, s] as const))("%s has the header of the SRD", (name, text) => {
    const { page: _, ...expected } = { ...text, ...SRD_TYPING_ERRORS[name] };
    const spell = byName.get(name);
    if (!spell) throw new Error(`No spell ${name}`);
    expect(spellHeader(spell, className)).toEqual(expected);
  });
});

// A weight as the SRD prints it: "2 lb.", "1/4 lb.", or "—".
const weight = (pounds = 0) => (pounds === 0 ? "—" : `${pounds === 0.25 ? "1/4" : pounds} lb.`);
// A cost in the largest coin that gives a whole number.
function cost(gp = 0) {
  const [amount, coin] = gp >= 1 ? [gp, "GP"] : gp >= 0.1 ? [gp * 10, "SP"] : [gp * 100, "CP"];
  return `${Math.round(amount).toLocaleString("en-US")} ${coin}`;
}

function weaponRow(item: EquipmentRecord, propertyName: (reference: string) => string) {
  const weapon = item.weapon;
  if (!weapon) throw new Error(`${item.key} is not a weapon`);
  const dice = (d: { count: number; die: number }) => (d.die === 1 ? `${d.count}` : `${d.count}d${d.die}`);
  const properties = weapon.properties.map((key) => {
    const name = propertyName(referenceTo(SRD_PACK, key));
    if (key === "thrown" || key === "ammunition") return `${name} (Range ${weapon.range?.join("/")})`;
    if (key === "versatile" && weapon.versatile) return `${name} (${dice(weapon.versatile)})`;
    return name;
  });
  return {
    group: `${capital(weapon.category)} ${weapon.ranged ? "Ranged" : "Melee"} Weapons`,
    name: item.name,
    damage: `${dice(weapon.damage)} ${capital(weapon.damage.type)}`,
    properties: properties.join(", ") || "—",
    mastery: capital(weapon.mastery),
    weight: weight(item.weight),
    cost: cost(item.cost),
  };
}

// The format has no field for the kind of ammunition ("Bolt") or for "unless mounted" (the Lance).
const withoutUnmodeled = (properties: string) => properties.replace(/; [A-Z][a-z]+\)/g, ")").replace(" (unless mounted)", "");

function armorRow(item: EquipmentRecord) {
  const armor = item.armor;
  if (!armor) throw new Error(`${item.key} is not armor`);
  const armorClass =
    armor.category === "shield"
      ? `+${armor.base}`
      : armor.dexLimit === 0
        ? `${armor.base}`
        : `${armor.base} + Dex modifier${armor.dexLimit === null ? "" : ` (max ${armor.dexLimit})`}`;
  return {
    group: armor.category === "shield" ? "Shield" : `${capital(armor.category)} Armor`,
    name: item.name,
    armorClass,
    strength: armor.strength ? `Str ${armor.strength}` : "—",
    stealth: armor.stealthDisadvantage ? "Disadvantage" : "—",
    weight: weight(item.weight),
    cost: cost(item.cost),
  };
}

describe("the weapon and armor tables against SRD 5.2.1 p91 and p92", () => {
  const propertyName = nameOf(content.weaponProperties);
  const weapons = content.equipment.filter((e) => e.weapon);
  const armor = content.equipment.filter((e) => e.armor);

  it("has each weapon of the table, in its row", () => {
    expect(weapons.map((w) => weaponRow(w, propertyName)).sort((a, b) => a.name.localeCompare(b.name))).toEqual(
      srd.weapons.map((row) => ({ ...row, properties: withoutUnmodeled(row.properties) })).sort((a, b) => a.name.localeCompare(b.name)),
    );
  });

  it("has each armor of the table, in its row", () => {
    expect(armor.map(armorRow).sort((a, b) => a.name.localeCompare(b.name))).toEqual([...srd.armor].sort((a, b) => a.name.localeCompare(b.name)));
  });
});

describe("the corrections of the upstream data", () => {
  const spellPage = new Map(srd.spells.map((s) => [straightQuotes(s).name, s.page]));
  const records: Record<string, { key: string; name: string }[]> = {
    spell: content.spells,
    class: content.classes,
    condition: content.conditions,
    species: content.species,
    equipment: content.equipment,
    magicItem: content.magicItems,
    language: content.languages,
    feature: content.classes.flatMap((c) => c.features ?? []),
    monster: monstersContent.monsters,
  };

  it.each(CORRECTION_LIST.map((c) => [c.record, c] as const))("%s names a record of the pack and its SRD page", (_, correction) => {
    const [type, key] = correction.record.split(" ");
    const record = records[type]?.find((r) => r.key === key);
    expect(record, correction.record).toBeDefined();
    if (type === "spell") expect(correction.page).toBe(spellPage.get(record?.name ?? ""));
    const item = content.equipment.find((e) => e.key === key);
    if (item?.weapon) expect(correction.page).toBe(91);
    if (item?.armor) expect(correction.page).toBe(92);
  });
});
