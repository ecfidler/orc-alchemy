// Spec: docs/design/2014-engine.md ("Spell casting, preparation, and
// upcasting") and docs/design/sheet-interactivity.md ("The calculated
// amount").

import { describe, expect, it } from "vitest";
import { getRecord2014, listRecords2014 } from "../rules2014/evaluate.ts";
import { getRecord as getRecord2024, listRecords as listRecords2024 } from "../rules2024/evaluate.ts";
import { type HigherLevelsText, higherLevels, type Upcast, upcast } from "./upcast.ts";

type SpellText = HigherLevelsText & { level: number };

const textOf = (result: Upcast) => {
  if (result.kind === "dice") return `+${result.added}d${result.die}`;
  return result.kind === "count" ? `+${result.added} ${result.unit}` : result.kind;
};
/** What a spell adds at 1 and at 2 slot levels above its own level. */
const read = (spell: SpellText) => [1, 2].map((above) => textOf(upcast(spell, spell.level + above))).join(" | ");
const spell = (key: string): SpellText => {
  const record = getRecord2014("spells", key);
  if (!record) throw new Error(`No spell ${key}`);
  return record;
};
const amountOf = (text: string) => {
  const higher = higherLevels({ higherLevels: text });
  return higher.kind === "amount" ? higher.amount : null;
};

/** The SRD 5.1 spells that say "for each slot level above", with what they add at 1 and at 2 levels above. */
const EXPECTED: Readonly<Record<string, string>> = {
  "acid-arrow": "+1d4 | +2d4",
  aid: "+5 hit points | +10 hit points",
  "animal-friendship": "+1 beast | +2 beasts",
  "animal-messenger": "+48 hours | +96 hours",
  "animate-dead": "+2 undead creatures | +4 undead creatures",
  "animate-objects": "+2 objects | +4 objects",
  // "the clenched fist … increases by 2d8 and the … grasping hand increases by 2d6": two amounts.
  "arcane-hand": "text | text",
  bane: "+1 creature | +2 creatures",
  banishment: "+1 creature | +2 creatures",
  bless: "+1 creature | +2 creatures",
  blight: "+1d8 | +2d8",
  "blindness-deafness": "+1 creature | +2 creatures",
  "branding-smite": "+1d6 | +2d6",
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
  "create-or-destroy-water": "text | text",
  creation: "+5 feet | +10 feet",
  "cure-wounds": "+1d8 | +2d8",
  "delayed-blast-fireball": "+1d6 | +2d6",
  disintegrate: "+3d6 | +6d6",
  "enhance-ability": "+1 creature | +2 creatures",
  // "up to three willing creatures (including you)": no word "additional".
  etherealness: "text | text",
  "false-life": "+5 temporary hit points | +10 temporary hit points",
  fireball: "+1d6 | +2d6",
  "flame-strike": "+1d6 | +2d6",
  "flaming-sphere": "+1d6 | +2d6",
  fly: "+1 creature | +2 creatures",
  "fog-cloud": "+20 feet | +40 feet",
  "freezing-sphere": "+1d6 | +2d6",
  // "blocks spells of one level higher": no amount.
  "globe-of-invulnerability": "text | text",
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
  "wall-of-ice": "text | text",
  "wall-of-thorns": "+1d8 | +2d8",
};

describe("the higher levels of the SRD 5.1 spells", () => {
  const spells = listRecords2014("spells");

  it("have an amount in 66 of the 71 spells that say 'for each slot level above'", () => {
    const forEach = spells.filter(({ record }) => /for each slot level above/i.test(record.higherLevels ?? ""));
    expect(Object.fromEntries(forEach.map(({ key, record }) => [key, read(record)]))).toEqual(EXPECTED);
    expect(Object.keys(EXPECTED)).toHaveLength(71);
  });

  it("are the text for the 21 other spells", () => {
    const other = spells.filter(({ record }) => record.higherLevels && !/for each slot level above/i.test(record.higherLevels));
    expect(other).toHaveLength(21);
    expect(other.map(({ record }) => higherLevels(record).kind)).toEqual(other.map(() => "text"));
    expect(upcast(spell("magic-weapon"), 4)).toEqual({ kind: "text", text: expect.stringContaining("the bonus increases to +2") });
    expect(higherLevels(spell("misty-step"))).toEqual({ kind: "none" });
  });

  it("give all the dice when the description has one number of dice of that size", () => {
    const totalAt = (key: string, level: number) => {
      const result = upcast(spell(key), level);
      return result.kind === "dice" ? result.total : undefined;
    };
    expect([3, 5].map((level) => totalAt("fireball", level))).toEqual(["8d6", "10d6"]);
    expect(totalAt("cure-wounds", 3)).toBe("3d8");
    expect(totalAt("ice-storm", 5)).toBe("3d8");
    // The arrow does 4d4 damage at once and 2d4 later.
    expect(totalAt("acid-arrow", 3)).toBeNull();
  });
});

const spell2024 = (key: string): SpellText => {
  const record = getRecord2024("spells", `srd52:${key}`);
  if (!record) throw new Error(`No spell ${key}`);
  return record;
};

describe("the higher levels of the SRD 5.2.1 spells", () => {
  it("read the 2024 words", () => {
    expect(upcast(spell2024("fireball"), 5)).toEqual({ kind: "dice", added: 2, die: 6, total: "10d6" });
    expect(read(spell2024("magic-missile"))).toBe("+1 dart | +2 darts");
    expect(read(spell2024("bless"))).toBe("+1 creature | +2 creatures");
    expect(read(spell2024("aid"))).toBe("+5 hit points | +10 hit points");
    expect(read(spell2024("spiritual-weapon"))).toBe("+1d8 | +2d8");
    expect(read(spell2024("hunters-mark"))).toBe("text | text");
    expect(read(spell2024("animate-objects"))).toBe("text | text");
  });

  it("have an amount in all but 6 of the spells that say 'for each spell slot level above'", () => {
    const forEach = listRecords2024("spells").filter(({ record }) => /(?:each|every) (?:spell )?slot level above/i.test(record.higherLevels ?? ""));
    const asText = forEach.filter(({ record }) => higherLevels(record).kind === "text").map(({ record }) => record.name);
    expect(asText).toEqual(["Animate Objects", "Arcane Hand", "Create or Destroy Water", "Etherealness", "Globe of Invulnerability", "Wall of Ice"]);
  });
});

describe("the higher levels in the description of a 2024 spell", () => {
  it("are read after the heading 'Using a Higher-Level Spell Slot'", () => {
    const inDescription = listRecords2024("spells").filter(({ record }) => record.description?.includes("Using a Higher-Level Spell Slot"));
    const names = inDescription.map(({ record }) => record.name).sort();
    expect(names).toEqual(["Cure Wounds", "Dragon's Breath", "Prayer of Healing", "Ray of Sickness", "Shatter", "Thunderwave"]);
    expect(inDescription.map(({ record }) => higherLevels(record).kind)).toEqual(names.map(() => "amount"));
    expect(upcast(spell2024("cure-wounds"), 2)).toEqual({ kind: "dice", added: 2, die: 8, total: "4d8" });
    expect(upcast(spell2024("shatter"), 4)).toEqual({ kind: "dice", added: 2, die: 8, total: "5d8" });
  });
});

describe("the higher levels of a homebrew spell", () => {
  it("are read from the end of the description", () => {
    const description = (heading: string) => `A bolt does 2d12 damage.${heading}The damage increases by 1d12 for each slot level above 2nd.`;
    for (const heading of ["\nAt Higher Levels. ", " At Higher Levels. ", "\n    At Higher Levels: "]) {
      expect(upcast({ description: description(heading), level: 2 }, 4)).toEqual({ kind: "dice", added: 2, die: 12, total: "4d12" });
    }
    expect(higherLevels({ description: "A bolt does 2d12 damage." })).toEqual({ kind: "none" });
  });

  it("count from the level in the text, else from the level of the spell", () => {
    expect(amountOf("When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 2d12 for each slot level above 2nd.")).toEqual(
      {
        kind: "dice",
        count: 2,
        die: 12,
        above: 2,
      },
    );
    expect(textOf(upcast({ higherLevels: "The damage increases by 1d6 for each slot level above 5th.", level: 3 }, 6))).toBe("+1d6");
    expect(textOf(upcast({ higherLevels: "The damage increases by 1d6 for each slot level above.", level: 3 }, 6))).toBe("+3d6");
  });

  it("have the unit of the count, or of its subject", () => {
    expect(amountOf("You create one more beam for each slot level above 1st.")).toEqual({ kind: "count", count: 1, one: "beam", many: "beams", above: 1 });
    expect(amountOf("The range increases by 10 feet for each slot level above 1st.")).toMatchObject({ count: 10, one: "foot", many: "feet" });
    expect(amountOf("The healing increases by 4 for each slot level above 3rd.")).toMatchObject({ count: 4, one: "hit point", many: "hit points" });
  });

  it("stay a text when there is no one amount", () => {
    for (const text of [
      "The bonus increases by 1 for each slot level above 1st.",
      "The damage grows for each slot level above 1st.",
      "The damage increases by 1d6 and the healing by 1d4 for each slot level above 1st.",
      "The damage increases by 1d6 when you cast it at a higher level.",
      "The damage increases by 1d6 for every two slot levels above 2nd.",
    ]) {
      expect(higherLevels({ higherLevels: text })).toEqual({ kind: "text", text });
    }
  });
});
