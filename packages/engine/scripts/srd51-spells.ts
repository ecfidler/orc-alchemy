// Deterministic SRD 5.1 spell converter for packages/engine/content/srd51.json
// (ORC-540, ORC-277). Converts all 319 spells from @pubdoor/dmv/dist/content/spells.json
// with the 10 SRD 5.1 fixes (heroes-feast + 9 rewritten spells restored to CC-BY-4.0
// SRD 5.1 text), explicit concentration/ritual/higherLevels/classes fields, and
// structured attack/save/scaling data for every damage cantrip.

import type { SpellAttackData2014, SpellRecord2014, SpellSchool2014 } from "../src/format/srd51-schema.ts";

type RawRecord = Record<string, unknown>;

/** The 8 SRD 5.1 spellcasting class keys permitted on built-in 2014 spells. */
export const SRD51_CASTER_CLASSES = new Set(["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"]);

const STANDARD_CANTRIP_TIERS = [1, 5, 11, 17];

/** Structured attack, save, damage, and scaling metadata for all 10 SRD 5.1 damage cantrips. */
export const SRD51_CANTRIP_ATTACKS: Readonly<Record<string, SpellAttackData2014>> = {
  "acid-splash": {
    kind: "save",
    save: "dex",
    damage: { count: 1, die: 6, type: "acid" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "chill-touch": {
    kind: "attack",
    attackType: "ranged",
    damage: { count: 1, die: 8, type: "necrotic" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "eldritch-blast": {
    kind: "attack",
    attackType: "ranged",
    damage: { count: 1, die: 10, type: "force" },
    scaling: { mode: "beams", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "fire-bolt": {
    kind: "attack",
    attackType: "ranged",
    damage: { count: 1, die: 10, type: "fire" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "poison-spray": {
    kind: "save",
    save: "con",
    damage: { count: 1, die: 12, type: "poison" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "produce-flame": {
    kind: "attack",
    attackType: "ranged",
    damage: { count: 1, die: 8, type: "fire" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "ray-of-frost": {
    kind: "attack",
    attackType: "ranged",
    damage: { count: 1, die: 8, type: "cold" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "sacred-flame": {
    kind: "save",
    save: "dex",
    damage: { count: 1, die: 8, type: "radiant" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "shocking-grasp": {
    kind: "attack",
    attackType: "melee",
    damage: { count: 1, die: 8, type: "lightning" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
  "vicious-mockery": {
    kind: "save",
    save: "wis",
    damage: { count: 1, die: 4, type: "psychic" },
    scaling: { mode: "dice", perTier: 1, tiers: STANDARD_CANTRIP_TIERS },
  },
};

interface Srd51SpellOverride {
  castingTime?: string;
  range?: string;
  duration?: string;
  materialComponent?: string;
  description: string;
  higherLevels?: string;
}

const HEROES_FEAST_OPENING =
  "You bring forth a great feast, including magnificent food and drink. The feast takes 1 hour to consume and disappears at the end of that time, and the beneficial effects don't set in until this hour is over. Up to twelve other creatures can partake of the feast.";

/**
 * Official CC-BY-4.0 SRD 5.1 text restoring the 9 rewritten ORC-277 spells
 * (verified against 5e-bits/5e-srd-api commit 3b6da29a45b3b328c2409cf97a14e2507e291bf8
 * and SRD 5.1). Embedded directly so import-srd51 stays deterministic and offline.
 */
export const REWRITTEN_SRD51_SPELLS: Readonly<Record<string, Srd51SpellOverride>> = {
  "animal-friendship": {
    castingTime: "1 action",
    range: "30 feet",
    duration: "24 hours",
    materialComponent: "a morsel of food",
    description:
      "This spell lets you convince a beast that you mean it no harm. Choose a beast that you can see within range. It must see and hear you. If the beast's Intelligence is 4 or higher, the spell fails. Otherwise, the beast must succeed on a Wisdom saving throw or be charmed by you for the spell's duration. If you or one of your companions harms the target, the spell ends.",
    higherLevels: "When you cast this spell using a spell slot of 2nd level or higher, you can affect one additional beast for each slot level above 1st.",
  },
  "branding-smite": {
    castingTime: "1 bonus action",
    range: "Self",
    duration: "Concentration, up to 1 minute",
    description:
      "The next time you hit a creature with a weapon attack before this spell ends, the weapon gleams with astral radiance as you strike. The attack deals an extra 2d6 radiant damage to the target, which becomes visible if it's invisible, and the target sheds dim light in a 5-foot radius and can't become invisible until the spell ends.",
    higherLevels: "When you cast this spell using a spell slot of 3rd level or higher, the extra damage increases by 1d6 for each slot level above 2nd.",
  },
  compulsion: {
    castingTime: "1 action",
    range: "30 feet",
    duration: "Concentration, up to 1 minute",
    description: [
      "Creatures of your choice that you can see within range and that can hear you must make a Wisdom saving throw. A target automatically succeeds on this saving throw if it can't be charmed. On a failed save, a target is affected by this spell. Until the spell ends, you can use a bonus action on each of your turns to designate a direction that is horizontal to you. Each affected target must use as much of its movement as possible to move in that direction on its next turn. It can take any action before it moves. After moving in this way, it can make another Wisdom saving throw to try to end the effect.",
      "A target isn't compelled to move into an obviously deadly hazard, such as a fire or a pit, but it will provoke opportunity attacks to move in the designated direction.",
    ].join("\n"),
  },
  counterspell: {
    castingTime: "1 reaction, which you take when you see a creature within 60 feet of you casting a spell",
    range: "60 feet",
    duration: "Instantaneous",
    description:
      "You attempt to interrupt a creature in the process of casting a spell. If the creature is casting a spell of 3rd level or lower, its spell fails and has no effect. If it is casting a spell of 4th level or higher, make an ability check using your spellcasting ability. The DC equals 10 + the spell's level. On a success, the creature's spell fails and has no effect.",
    higherLevels:
      "When you cast this spell using a spell slot of 4th level or higher, the interrupted spell has no effect if its level is less than or equal to the level of the spell slot you used.",
  },
  "find-familiar": {
    castingTime: "1 hour",
    range: "10 feet",
    duration: "Instantaneous",
    materialComponent: "10 gp worth of charcoal, incense, and herbs that must be consumed by fire in a brass brazier",
    description: [
      "You gain the service of a familiar, a spirit that takes an animal form you choose: bat, cat, crab, frog (toad), hawk, lizard, octopus, owl, poisonous snake, fish (quipper), rat, raven, sea horse, spider, or weasel. Appearing in an unoccupied space within range, the familiar has the statistics of the chosen form, though it is a celestial, fey, or fiend (your choice) instead of a beast.",
      "Your familiar acts independently of you, but it always obeys your commands. In combat, it rolls its own initiative and acts on its own turn. A familiar can't attack, but it can take other actions as normal.",
      "When the familiar drops to 0 hit points, it disappears, leaving behind no physical form. It reappears after you cast this spell again.",
      "While your familiar is within 100 feet of you, you can communicate with it telepathically. Additionally, as an action, you can see through your familiar's eyes and hear what it hears until the start of your next turn, gaining the benefits of any special senses that the familiar has. During this time, you are deaf and blind with regard to your own senses.",
      "As an action, you can temporarily dismiss your familiar. It disappears into a pocket dimension where it awaits your summons. Alternatively, you can dismiss it forever. As an action while it is temporarily dismissed, you can cause it to reappear in any unoccupied space within 30 feet of you.",
      "You can't have more than one familiar at a time. If you cast this spell while you already have a familiar, you instead cause it to adopt a new form. Choose one of the forms from the above list. Your familiar transforms into the chosen creature.",
      "Finally, when you cast a spell with a range of touch, your familiar can deliver the spell as if it had cast the spell. Your familiar must be within 100 feet of you, and it must use its reaction to deliver the spell when you cast it. If the spell requires an attack roll, you use your attack modifier for the roll.",
    ].join("\n"),
  },
  goodberry: {
    castingTime: "1 action",
    range: "Touch",
    duration: "Instantaneous",
    materialComponent: "a sprig of mistletoe",
    description: [
      "Up to ten berries appear in your hand and are infused with magic for the duration. A creature can use its action to eat one berry. Eating a berry restores 1 hit point, and the berry provides enough nourishment to sustain a creature for a day.",
      "The berries lose their potency if they have not been consumed within 24 hours of the casting of this spell.",
    ].join("\n"),
  },
  "guardian-of-faith": {
    castingTime: "1 action",
    range: "30 feet",
    duration: "8 hours",
    description: [
      "A Large spectral guardian appears and hovers for the duration in an unoccupied space of your choice that you can see within range. The guardian occupies that space and is indistinct except for a gleaming sword and shield emblazoned with the symbol of your deity.",
      "Any creature hostile to you that moves to a space within 10 feet of the guardian for the first time on a turn must succeed on a Dexterity saving throw. The creature takes 20 radiant damage on a failed save, or half as much damage on a successful one. The guardian vanishes when it has dealt a total of 60 damage.",
    ].join("\n"),
  },
  "hunters-mark": {
    castingTime: "1 bonus action",
    range: "90 feet",
    duration: "Concentration, up to 1 hour",
    description:
      "You choose a creature you can see within range and mystically mark it as your quarry. Until the spell ends, you deal an extra 1d6 damage to the target whenever you hit it with a weapon attack, and you have advantage on any Wisdom (Perception) or Wisdom (Survival) check you make to find it. If the target drops to 0 hit points before this spell ends, you can use a bonus action on a subsequent turn of yours to mark a new creature.",
    higherLevels:
      "When you cast this spell using a spell slot of 3rd or 4th level, you can maintain your concentration on the spell for up to 8 hours. When you use a spell slot of 5th level or higher, you can maintain your concentration on the spell for up to 24 hours.",
  },
  "vicious-mockery": {
    castingTime: "1 action",
    range: "60 feet",
    duration: "Instantaneous",
    description: [
      "You unleash a string of insults laced with subtle enchantments at a creature you can see within range. If the target can hear you (though it need not understand you), it must succeed on a Wisdom saving throw or take 1d4 psychic damage and have disadvantage on the next attack roll it makes before the end of its next turn.",
      "This spell's damage increases by 1d4 when you reach 5th level (2d4), 11th level (3d4), and 17th level (4d4).",
    ].join("\n"),
  },
};

function normalizeDuration(key: string, rawDuration: string): string {
  if (key === "heroes-feast") return "Instantaneous";
  return rawDuration
    .trim()
    .replace(/\.$/, "")
    .replace(/^Concentration\s+up to\b/i, "Concentration, up to");
}

function splitHigherLevels(rawText: string): { description: string; higherLevels?: string } {
  const match = /\s*At Higher Levels[.:]\s*/i.exec(rawText);
  if (!match || match.index === undefined) {
    return { description: rawText.trim() };
  }
  const description = rawText.slice(0, match.index).trim();
  const higherLevels = rawText.slice(match.index + match[0].length).trim();
  return higherLevels ? { description, higherLevels } : { description };
}

function extractComponents(raw: RawRecord, overrideMaterial?: string): SpellRecord2014["components"] {
  const rawComp = (typeof raw.components === "object" && raw.components !== null ? raw.components : {}) as RawRecord;
  const verbal = Boolean(rawComp.verbal);
  const somatic = Boolean(rawComp.somatic);
  const material = Boolean(rawComp.material);
  const rawMaterial = overrideMaterial ?? (typeof rawComp["material-component"] === "string" ? rawComp["material-component"].trim() : undefined);
  return {
    verbal,
    somatic,
    material,
    ...(material && rawMaterial ? { materialComponent: rawMaterial } : {}),
  };
}

/** Converts all 319 DMV SRD 5.1 spell records and attaches class lists and cantrip attack data. */
export function convertSpells(rawList: readonly RawRecord[], spellClassesByKey: Readonly<Record<string, readonly string[]>>): SpellRecord2014[] {
  if ("tsunami" in spellClassesByKey) {
    throw new Error('Non-SRD 5.1 spell "tsunami" must not be present in spell-classes.json');
  }

  return rawList.map((raw): SpellRecord2014 => {
    const key = String(raw.key);
    if (key === "tsunami") {
      throw new Error('Non-SRD 5.1 spell "tsunami" must not be included in srd51.json');
    }

    const classes = spellClassesByKey[key];
    if (!Array.isArray(classes) || classes.length === 0) {
      throw new Error(`SRD 5.1 spell "${key}" has no class list entry`);
    }
    for (const cls of classes) {
      if (!SRD51_CASTER_CLASSES.has(cls)) {
        throw new Error(`SRD 5.1 spell "${key}" references unknown caster class "${cls}"`);
      }
    }

    const override = REWRITTEN_SRD51_SPELLS[key];
    const castingTime = override?.castingTime ?? String(raw["casting-time"]).trim();
    const range = override?.range ?? String(raw.range).trim();
    const duration = override?.duration ?? normalizeDuration(key, String(raw.duration));
    const concentration = /concentration/i.test(duration);
    const ritual = Boolean(raw.ritual);
    const components = extractComponents(raw, override?.materialComponent);

    let description: string;
    let higherLevels: string | undefined;
    if (override) {
      description = override.description;
      higherLevels = override.higherLevels;
    } else {
      const split = splitHigherLevels(String(raw.description));
      description = key === "heroes-feast" ? `${HEROES_FEAST_OPENING}\n${split.description}` : split.description;
      higherLevels = split.higherLevels;
    }

    const attack = SRD51_CANTRIP_ATTACKS[key];
    const record: SpellRecord2014 = {
      key,
      name: String(raw.name).trim(),
      level: Number(raw.level),
      school: String(raw.school) as SpellSchool2014,
      castingTime,
      range,
      components,
      duration,
      concentration,
      ritual,
      description,
      classes: [...classes],
    };
    if (higherLevels) record.higherLevels = higherLevels;
    if (attack) record.attack = attack;
    return record;
  });
}
