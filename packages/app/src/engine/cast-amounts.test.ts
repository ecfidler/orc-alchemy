import { beforeAll, expect, test } from "vitest";
import { amountText } from "./cast.ts";
import { engine2014, loadEngine2014 } from "./engine-2014.ts";

beforeAll(() => loadEngine2014());

const spell = (key: string) => engine2014().getRecord("spells", key)!;

/**
 * Each SRD spell whose "At Higher Levels" text says "for each slot level
 * above", with the amount at 1 and 2 levels above. "text": the sentence has
 * no amount, more than one, or a number with no unit that the app can show,
 * so the menu shows the text. 65 spells show an amount and 5 show the text.
 */
const EXPECTED: Record<string, string> = {
  "acid-arrow": "+1d4 | +2d4",
  aid: "+5 hit points | +10 hit points",
  "animal-friendship": "+1 beast | +2 beasts",
  "animal-messenger": "+48 hours | +96 hours",
  "animate-dead": "+2 undead creatures | +4 undead creatures",
  "animate-objects": "+2 objects | +4 objects",
  // "the clenched fist … increases by 2d8 and the … grasping hand increases by 2d6": two amounts.
  "arcane-hand": "text",
  bane: "+1 creature | +2 creatures",
  banishment: "+1 creature | +2 creatures",
  bless: "+1 creature | +2 creatures",
  blight: "+1d8 | +2d8",
  "branding-smite": "+1d6 | +2d6",
  "blindness-deafness": "+1 creature | +2 creatures",
  "burning-hands": "+1d6 | +2d6",
  "call-lightning": "+1d10 | +2d10",
  "chain-lightning": "+1 bolt | +2 bolts",
  "charm-person": "+1 creature | +2 creatures",
  "circle-of-death": "+2d6 | +4d6",
  cloudkill: "+1d8 | +2d8",
  "color-spray": "+2d10 | +4d10",
  command: "+1 creature | +2 creatures",
  "cone-of-cold": "+1d8 | +2d8",
  confusion: "+5 feet | +10 feet",
  "conjure-elemental": "+1 challenge rating | +2 challenge rating",
  "conjure-fey": "+1 challenge rating | +2 challenge rating",
  // "10 additional gallons of water, or the size of the cube increases by 5 feet": two amounts.
  "create-or-destroy-water": "text",
  creation: "+5 feet | +10 feet",
  "cure-wounds": "+1d8 | +2d8",
  "delayed-blast-fireball": "+1d6 | +2d6",
  disintegrate: "+3d6 | +6d6",
  "enhance-ability": "+1 creature | +2 creatures",
  // "up to three willing creatures (including you)": no word "additional".
  etherealness: "text",
  "false-life": "+5 temporary hit points | +10 temporary hit points",
  fireball: "+1d6 | +2d6",
  "flame-strike": "+1d6 | +2d6",
  "flaming-sphere": "+1d6 | +2d6",
  fly: "+1 creature | +2 creatures",
  "fog-cloud": "+20 feet | +40 feet",
  "freezing-sphere": "+1d6 | +2d6",
  // "blocks spells of one level higher": no amount.
  "globe-of-invulnerability": "text",
  "glyph-of-warding": "+1d8 | +2d8",
  "guiding-bolt": "+1d6 | +2d6",
  heal: "+10 hit points | +20 hit points",
  "healing-word": "+1d4 | +2d4",
  "heat-metal": "+1d8 | +2d8",
  "hellish-rebuke": "+1d10 | +2d10",
  heroism: "+1 creature | +2 creatures",
  "hold-monster": "+1 creature | +2 creatures",
  "hold-person": "+1 humanoid | +2 humanoids",
  "ice-storm": "+1d8 | +2d8",
  "inflict-wounds": "+1d10 | +2d10",
  "insect-plague": "+1d10 | +2d10",
  invisibility: "+1 creature | +2 creatures",
  "lightning-bolt": "+1d6 | +2d6",
  longstrider: "+1 creature | +2 creatures",
  "magic-circle": "+1 hour | +2 hours",
  "magic-missile": "+1 dart | +2 darts",
  "mass-cure-wounds": "+1d8 | +2d8",
  "mass-healing-word": "+1d4 | +2d4",
  moonbeam: "+1d10 | +2d10",
  "phantasmal-killer": "+1d10 | +2d10",
  "prayer-of-healing": "+1d8 | +2d8",
  "scorching-ray": "+1 ray | +2 rays",
  shatter: "+1d8 | +2d8",
  sleep: "+2d8 | +4d8",
  "spirit-guardians": "+1d8 | +2d8",
  thunderwave: "+1d8 | +2d8",
  "vampiric-touch": "+1d6 | +2d6",
  "wall-of-fire": "+1d8 | +2d8",
  // "increases by 2d6, and the damage from passing through … increases by 1d6": two amounts.
  "wall-of-ice": "text",
  "wall-of-thorns": "+1d8 | +2d8",
};

test("the menu shows the amount of each of the 71 SRD spells that say 'for each slot level above', or else the text", () => {
  const forEach = engine2014()
    .listRecords("spells")
    .flatMap(({ record }) => (/for each slot level above/.test(record.higherLevels ?? "") ? [record] : []));
  expect(forEach).toHaveLength(71);
  const amounts = forEach.map((record) => {
    const at = (levels: number) => amountText(record, record.level, record.level + levels);
    return [record.key, at(1) === "" ? "text" : `${at(1)} | ${at(2)}`];
  });
  expect(Object.fromEntries(amounts)).toEqual(EXPECTED);
});

test("the amount is empty at the spell level, and for a spell with no 'At Higher Levels' text", () => {
  expect(amountText(spell("burning-hands"), 1, 1)).toBe("");
  expect(amountText(spell("misty-step"), 2, 4)).toBe("");
});
