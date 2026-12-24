// Each SRD class from level 1 to 20 (ORC-596). The character never makes a pick, so each choice of each earlier level is
// open. A choice at a level that the table does not name is an old open choice that counts as new.
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { levelUpChoices } from "./level-up.ts";
import { character, stateOf } from "./test-level-up.ts";

beforeAll(() => loadEngine());

const ASI = "ASI or Feat 1";
const spells = (name: string, n = 1) => `${name} Spells Known ${n}`;
const cantrips = (name: string) => `${name} Cantrips Known 1`;
const [bard, ranger, sorcerer, warlock, wizard] = [spells("Bard"), spells("Ranger"), spells("Sorcerer"), spells("Warlock"), spells("Wizard", 2)];

/**
 * The choices of each level with the number of picks, from the measured tables of ORC-582 (section 1), without the
 * choices that a subclass opens, because this character has none. A level that is not here opens nothing but hit points.
 */
const TABLE: Record<string, Record<number, string[]>> = {
  barbarian: { 3: ["Primal Path 1"], 4: [ASI], 8: [ASI], 12: [ASI], 16: [ASI], 19: [ASI] },
  bard: {
    2: [bard],
    3: ["Bard College 1", "Skill Expertise 2", bard],
    4: [ASI, cantrips("Bard"), bard],
    5: [bard],
    6: [bard],
    7: [bard],
    8: [ASI, bard],
    9: [bard],
    10: ["Skill Expertise 2", cantrips("Bard"), "Bard Magical Secrets 2"],
    11: [bard],
    12: [ASI],
    13: [bard],
    14: ["Bard Magical Secrets 2"],
    15: [bard],
    16: [ASI],
    17: [bard],
    18: ["Bard Magical Secrets 2"],
    19: [ASI],
  },
  cleric: { 4: [ASI, cantrips("Cleric")], 8: [ASI], 10: [cantrips("Cleric")], 12: [ASI], 16: [ASI], 19: [ASI] },
  druid: { 2: ["Druid Circle 1"], 4: [ASI, cantrips("Druid")], 8: [ASI], 10: [cantrips("Druid")], 12: [ASI], 16: [ASI], 19: [ASI] },
  fighter: { 3: ["Martial Archetype 1"], 4: [ASI], 6: [ASI], 8: [ASI], 12: [ASI], 14: [ASI], 16: [ASI], 19: [ASI] },
  monk: { 3: ["Monastic Tradition 1"], 4: [ASI], 8: [ASI], 12: [ASI], 16: [ASI], 19: [ASI] },
  paladin: { 2: ["Fighting Style 1"], 3: ["Sacred Oath 1"], 4: [ASI], 8: [ASI], 12: [ASI], 16: [ASI], 19: [ASI] },
  ranger: {
    2: ["Fighting Style 1", spells("Ranger", 2)],
    3: ["Ranger Archetype 1", ranger],
    4: [ASI],
    5: [ranger],
    6: ["Favored Terrain 1", "Favored Enemy 2 1"],
    7: [ranger],
    8: [ASI],
    9: [ranger],
    10: ["Favored Terrain 1"],
    11: [ranger],
    12: [ASI],
    13: [ranger],
    14: ["Favored Enemy 3 1"],
    15: [ranger],
    16: [ASI],
    17: [ranger],
    19: [ASI, ranger],
  },
  rogue: { 3: ["Roguish Archetype 1"], 4: [ASI], 6: ["Expertise 1"], 8: [ASI], 10: [ASI], 12: [ASI], 16: [ASI], 19: [ASI] },
  sorcerer: {
    2: [sorcerer],
    3: ["Metamagic 2", sorcerer],
    4: [ASI, cantrips("Sorcerer"), sorcerer],
    5: [sorcerer],
    6: [sorcerer],
    7: [sorcerer],
    8: [ASI, sorcerer],
    9: [sorcerer],
    10: ["Metamagic 1", cantrips("Sorcerer"), sorcerer],
    11: [sorcerer],
    12: [ASI],
    13: [sorcerer],
    15: [sorcerer],
    16: [ASI],
    17: ["Metamagic 1", sorcerer],
    19: [ASI],
  },
  warlock: {
    2: [warlock, "Eldritch Invocations 2"],
    3: ["Pact Boon 1", warlock],
    4: [ASI, cantrips("Warlock"), warlock],
    5: [warlock, "Eldritch Invocations 1"],
    6: [warlock],
    7: [warlock, "Eldritch Invocations 1"],
    8: [ASI, warlock],
    9: [warlock, "Eldritch Invocations 1"],
    10: [cantrips("Warlock")],
    11: [warlock, "Mystic Arcanum: Spell Level 6 1"],
    12: [ASI, "Eldritch Invocations 1"],
    13: [warlock, "Mystic Arcanum: Spell Level 7 1"],
    15: [warlock, "Eldritch Invocations 1", "Mystic Arcanum: Spell Level 8 1"],
    16: [ASI],
    17: [warlock, "Mystic Arcanum: Spell Level 9 1"],
    18: ["Eldritch Invocations 1"],
    19: [ASI, warlock],
  },
  wizard: {
    2: ["Arcane Tradition 1", wizard],
    3: [wizard],
    4: [ASI, cantrips("Wizard"), wizard],
    5: [wizard],
    6: [wizard],
    7: [wizard],
    8: [ASI, wizard],
    9: [wizard],
    10: [cantrips("Wizard"), wizard],
    11: [wizard],
    12: [ASI, wizard],
    13: [wizard],
    14: [wizard],
    15: [wizard],
    16: [ASI, wizard],
    17: [wizard],
    18: [wizard, "Spell Mastery Level 1 Spell 1", "Spell Mastery Level 2 Spell 1"],
    19: [ASI, wizard],
    20: [wizard, "Signature Spells 2"],
  },
};

test.each(Object.keys(TABLE))("%s: no level from 2 to 20 counts an old open choice as new", (classKey) => {
  const e = engine();
  const found: Record<number, string[]> = {};
  // The state after one level is the state before the next, and addLevel sets no hit points, so each level takes one
  // evaluate. startLevelUp takes two when it writes the average.
  let before = stateOf(character(classKey, 1));
  for (let level = 2; level <= 20; level++) {
    const after = stateOf(e.addLevel(before.entity, classKey) as StrictEntity);
    const names = levelUpChoices(before.steps, after.steps, []).map(
      ({ selection: { name, remaining } }) => `${name.replace("Ability Score Improvement or Feat", "ASI or Feat")} ${remaining}`,
    );
    if (names.length > 0) found[level] = names.sort();
    before = after;
  }
  const expected = Object.fromEntries(Object.entries(TABLE[classKey]).map(([level, names]) => [level, [...names].sort()]));
  expect(found).toEqual(expected);
});
