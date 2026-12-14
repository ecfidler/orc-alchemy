import { expect, test } from "vitest";
import type { Spellcasting } from "./sheet.ts";
import { cantripAttacks } from "./spell-attacks.ts";
import { spellLookup } from "./spell-records.ts";
import { loadSpellContent } from "./spells.ts";

/** A caster that knows each given cantrip; a race source with no caster numbers knows `raceKeys`. */
const knowing = (keys: string[], raceKeys: string[] = []): Spellcasting => ({
  slots: [],
  pact: null,
  casters: [{ name: "Wizard", ability: "int", saveDc: 14, attackBonus: 6, prepares: true, canPrepare: null }],
  byLevel: [
    {
      level: 0,
      spells: [...keys.map((key) => ({ key, source: "Wizard" })), ...raceKeys.map((key) => ({ key, source: "High Elf" }))].map((spell) => ({
        ...spell,
        name: spell.key,
        ability: "int" as const,
        alwaysPrepared: false,
        prepared: false,
        castNote: null,
      })),
    },
  ],
  knownModes: {},
});

const lookup = async () => spellLookup(await loadSpellContent(), undefined);

test("the attack cantrips of the SRD: a spell attack roll, or a save with damage, from the engine data (ORC-497)", async () => {
  const srd = await loadSpellContent();
  const cantrips = [...srd.values()].filter((spell) => spell.level === 0).map((spell) => spell.key);
  const rows = cantripAttacks(knowing(cantrips), 1, await lookup());
  expect(rows.map((row) => [row.name, row.attackBonus, row.save, row.damage, row.beams])).toEqual([
    ["Acid Splash", null, { ability: "dex", dc: 14 }, "1d6 Acid", null],
    ["Chill Touch", 6, null, "1d8 Necrotic", null],
    ["Eldritch Blast", 6, null, "1d10 Force", 1],
    ["Fire Bolt", 6, null, "1d10 Fire", null],
    ["Poison Spray", null, { ability: "con", dc: 14 }, "1d12 Poison", null],
    ["Produce Flame", 6, null, "1d8 Fire", null],
    ["Ray of Frost", 6, null, "1d8 Cold", null],
    ["Sacred Flame", null, { ability: "dex", dc: 14 }, "1d8 Radiant", null],
    ["Shocking Grasp", 6, null, "1d8 Lightning", null],
    ["Vicious Mockery", null, { ability: "wis", dc: 14 }, "1d4 Psychic", null],
  ]);
});

test("cantrip damage grows at 5th, 11th and 17th character level, and Eldritch Blast gets beams in place of dice", async () => {
  const at = async (level: number) =>
    cantripAttacks(knowing(["sacred-flame", "eldritch-blast"]), level, await lookup()).map((row) => `${row.damage} ×${row.beams ?? 1}`);
  expect(await at(4)).toEqual(["1d10 Force ×1", "1d8 Radiant ×1"]);
  expect(await at(5)).toEqual(["1d10 Force ×2", "2d8 Radiant ×1"]);
  expect(await at(11)).toEqual(["1d10 Force ×3", "3d8 Radiant ×1"]);
  expect(await at(20)).toEqual(["1d10 Force ×4", "4d8 Radiant ×1"]);
});

test("no row for a cantrip of a source with no caster numbers, for one known twice, or before the spells load", async () => {
  const rows = cantripAttacks(knowing(["fire-bolt", "fire-bolt"], ["ray-of-frost"]), 1, await lookup());
  expect(rows.map((row) => row.key)).toEqual(["fire-bolt"]);
  expect(cantripAttacks(knowing(["fire-bolt"]), 1, null)).toEqual([]);
  expect(cantripAttacks(null, 1, await lookup())).toEqual([]);
});
