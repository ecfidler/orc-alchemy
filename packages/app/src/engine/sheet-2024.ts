// The second adapter to the app's Sheet (ORC-238, docs/design/2024-engine.md,
// "The seam to the app"): a character of the 2024 engine. toSheet in
// sheet.ts adapts the 2014 engine. Only the 2024 path loads this module, so
// the 2014 path loads no 2024 code. The names come from the records of the
// content. The spells, the slots and the casters come from the spell values
// of Built2024 (ORC-229).

import { type Built2024, type Content, findRecord, isProficient, type RecordType, referenceTo, SKILLS, SPEED_KINDS, SRD_PACK } from "@orc-alchemy/engine";
import { BUILT_IN } from "@orc-alchemy/engine/2024/built-in";
import { NO_DISADVANTAGE } from "./conditions.ts";
import type { FeatureSource } from "./feature-identity.ts";
import type { KnownSpell, Named, Sheet, SheetFeature, SheetItem, Spellcaster, Spellcasting } from "./sheet.ts";
import { classStyle } from "./sheet-style.ts";
import { ABILITIES, byKey, byName, keyToName } from "./sheet-text.ts";

type Feature2024 = Built2024["features"][number];

/** The key part of a 2024 reference "pack:key". */
const keyPart = (reference: string) => reference.slice(reference.indexOf(":") + 1);

/**
 * The part of the key of a 2024 feature that its id uses: the key without the pack part and without the key of the
 * record that gives the feature. "srd52:barbarian/improved-brutal-strike-13" gives "improved-brutal-strike-13".
 */
const featureKeyPart = (key: string) => {
  const part = keyPart(key);
  return part.slice(part.indexOf("/") + 1);
};

/**
 * The name of a reference from the first record of `types` that has it, or
 * the key part as words when the content has no such record.
 */
function nameOf(content: Content, types: RecordType | readonly RecordType[], reference: string): string {
  for (const type of typeof types === "string" ? [types] : types) {
    const record = findRecord(content, type, reference) as { name?: string } | undefined;
    if (record?.name) return record.name;
  }
  // keyToName drops a "ns/" part only; a 2024 reference is "pack:key".
  return keyToName(keyPart(reference));
}

/** The Shield record: Built2024 says only whether the character uses a shield. */
const SHIELD = referenceTo(SRD_PACK, "shield");

/** Special movement speed kinds in canonical display order. */
const SPECIAL_SPEED_KINDS = SPEED_KINDS.filter((kind) => kind !== "walk");

const REST_NAMES: Record<string, string> = { "short-rest": "Short rest", "long-rest": "Long rest" };

const FEAT_CATEGORY_NAMES: Record<string, string> = {
  origin: "Origin feat",
  general: "General feat",
  "fighting-style": "Fighting Style feat",
  "epic-boon": "Epic Boon feat",
};

/**
 * The Feature source of a 2024 feature, from the record that gives it (features-and-traits.md, "The 2024 mapping"):
 * a class or a subclass gives the kind "class" with the class key, a species or a lineage the kind "race", a
 * background the kind "background", a feat the kind "feat" with the feat key. An Eldritch Invocation gives the kind
 * "class" with the key "warlock", as the 2014 mapping gives to the picks. The keys drop the pack part, so that the ids
 * have the forms of the 2014 ids.
 */
function sourceOf2024(built: Built2024, reference: string): FeatureSource {
  if (built.classes.includes(reference)) return { kind: "class", key: keyPart(reference) };
  const ofSubclass = Object.entries(built.subclasses).find(([, subclass]) => subclass === reference);
  if (ofSubclass) return { kind: "class", key: keyPart(ofSubclass[0]), subclass: keyPart(reference) };
  if (reference === built.species || reference === built.lineage) return { kind: "race" };
  if (reference === built.background) return { kind: "background" };
  if (built.feats.some((feat) => feat.key === reference)) return { kind: "feat", key: keyPart(reference) };
  if (built.invocations.some((invocation) => invocation.key === reference)) return { kind: "class", key: "warlock" };
  return { kind: "other" };
}

/** The id of a feature (features-and-traits.md, "The id of a feature"): `class/<class key>/<name>`, `feat/<feat key>/<name>`, `race/<name>`. */
const featureId = (source: FeatureSource, name: string) => ("key" in source ? `${source.kind}/${source.key}/${name}` : `${source.kind}/${name}`);

/** The 18 skills of the engine, in name order. */
const SKILL_ROWS = Object.entries(SKILLS).map(([key, ability]) => ({ key, name: keyToName(key).replace(" Of ", " of "), ability }));

/**
 * A feature on the sheet. One rule that gives back all uses is the plain `recharge`; else `recover` lists the rules.
 * The source and the level come from the source and the level that the 2024 engine gives. The id is the kind prefix
 * of the source with the key part of the feature key, for example `class/barbarian/improved-brutal-strike-13`. Each
 * 2024 feature is in the traits, so its type is "none". The 2024 mapping makes no group and no cost.
 */
function toFeature(built: Built2024, feature: Feature2024, category: string | undefined): SheetFeature {
  const { uses } = feature;
  const source = sourceOf2024(built, feature.source);
  const sheetFeature: SheetFeature = {
    id: featureId(source, featureKeyPart(feature.key)),
    source,
    level: source.kind === "class" ? (feature.level ?? null) : null,
    type: "none",
    name: feature.name,
    text: feature.summary,
    ...(category ? { category } : {}),
  };
  if (!uses || uses.amount < 1) return sheetFeature;
  const recover = uses.recover.map(({ on, amount }) => ({ rest: REST_NAMES[on] ?? keyToName(on), amount }));
  const plain = recover.length === 1 && recover[0].amount === "all";
  return {
    ...sheetFeature,
    // The 2024 sheet has no play state (sheet-interactivity.md, "Scope"): nothing is spent.
    uses: {
      amount: uses.amount,
      recharge: recover.length === 1 ? recover[0].rest : null,
      units: null,
      name: feature.name,
      spent: 0,
      ...(plain || recover.length === 0 ? {} : { recover }),
    },
  };
}

/** The modifier at the end of a damage roll: "2d6+3" → 3, "1d8-1" → -1, "1d4" → 0. */
const damageModifierOf = (damage: string) => Number(/[+-]\d+$/.exec(damage)?.[0] ?? 0);

const item = (content: Content, reference: string, quantity: number, equipped: boolean): SheetItem => ({
  key: reference,
  name: nameOf(content, "equipment", reference),
  quantity,
  equipped,
});

/** The record types that can give a spell that is always prepared, in the order to look for the name of the source. */
const SPELL_SOURCES: RecordType[] = ["species", "feats", "subclasses", "classes", "backgrounds", "magicItems"];

/** "1/Long rest" for one cast without a slot each Long Rest. */
const castNoteOf = (uses: Built2024["spells"][number]["uses"]) =>
  uses ? `${uses.amount}/${uses.recover.map(({ on }) => REST_NAMES[on] ?? keyToName(on)).join(", ")}` : null;

/**
 * The spellcasting of the sheet (ORC-229): a caster for each caster class and
 * for each source of spells that are always prepared, the slots, and the
 * spells by level. The 2024 sheet has no play state, so no slot is spent.
 */
function toSpellcasting2024(built: Built2024, content: Content): Spellcasting | null {
  if (built.spellcasting.length === 0 && built.spells.length === 0) return null;
  const className = (reference: string) => nameOf(content, "classes", reference);
  const classCasters: Spellcaster[] = built.spellcasting.map((entry) => ({
    name: className(entry.class),
    ability: entry.ability,
    saveDc: entry.saveDc,
    attackBonus: entry.attackBonus,
    prepares: true,
    canPrepare: entry.preparedCount,
  }));
  const sourceName = (reference: string) => nameOf(content, SPELL_SOURCES, reference);
  // The engine gives each spell of a trait the DC and the attack bonus of its ability.
  const traitCasters = new Map<string, Spellcaster>();
  for (const spell of built.spells) {
    const name = sourceName(spell.source);
    traitCasters.set(`${name}/${spell.ability}`, {
      name,
      ability: spell.ability,
      saveDc: spell.saveDc,
      attackBonus: spell.attackBonus,
      prepares: false,
      canPrepare: null,
    });
  }

  const spells: { level: number; spell: KnownSpell }[] = [
    ...built.spellcasting.flatMap((entry) =>
      [...entry.cantrips, ...entry.prepared].map((spell): { level: number; spell: KnownSpell } => ({
        level: spell.level,
        spell: {
          key: spell.spell,
          name: spell.name,
          source: className(entry.class),
          ability: entry.ability,
          prepareKind: spell.level > 0 ? "can-change" : "cantrip",
          ways: [],
          prepared: spell.level > 0,
          castNote: null,
        },
      })),
    ),
    ...built.spells.map((spell): { level: number; spell: KnownSpell } => ({
      level: spell.level,
      spell: {
        key: spell.spell,
        name: spell.name,
        source: sourceName(spell.source),
        ability: spell.ability,
        prepareKind: spell.level > 0 ? "always" : "cantrip",
        ways: [],
        prepared: spell.level > 0,
        castNote: spell.atWill ? "At will" : castNoteOf(spell.uses),
      },
    })),
  ];
  const levels = [...new Set(spells.map(({ level }) => level))].sort((a, b) => a - b);

  return {
    slots: built.spellSlots.map((count, i) => ({ level: i + 1, count, spent: 0 })).filter(({ count }) => count > 0),
    pact: built.pactSlots && { slotLevel: built.pactSlots.level, count: built.pactSlots.count, spent: 0 },
    casters: [...classCasters, ...traitCasters.values()],
    byLevel: levels.map((level) => ({
      level,
      spells: byKey(spells.filter((s) => s.level === level).map((s) => s.spell)),
    })),
    prepareCounts: [],
    // Each 2024 caster class prepares spells from its list; none knows its whole list.
    knownModes: {},
    ...(built.spellcastingBlocked ? { blocked: true as const } : {}),
  };
}

/** The Sheet of a built 2024 character. `content` names the records: the built-in pack unless the character has homebrew. */
export function toSheet2024(built: Built2024, content: Content = BUILT_IN): Sheet {
  const name = (type: RecordType) => (reference: string) => nameOf(content, type, reference);
  const named =
    (type: RecordType) =>
    (reference: string): Named => ({ key: reference, name: nameOf(content, type, reference) });
  const feats = new Map(built.feats.map((feat) => [feat.key, feat]));
  // A feat with several traits gives several features: each names the feat too.
  const featLabel = (feature: Feature2024) => {
    const feat = feats.get(feature.source);
    if (!feat) return undefined;
    const category = FEAT_CATEGORY_NAMES[feat.category] ?? keyToName(feat.category);
    return feature.name === feat.name ? category : `${feat.name}, ${category}`;
  };
  const weaponOf = (reference: string) => built.weapons.find((weapon) => weapon.key === reference);
  const magicItemSet = new Set(built.magicItems);
  const classes = built.classes.map((key) => {
    const subclass = built.subclasses[key];
    return {
      key,
      name: name("classes")(key),
      level: built.classLevels[key] ?? 0,
      hitDie: built.hitDice[key] ?? 0,
      subclass: subclass ? name("subclasses")(subclass) : null,
    };
  });

  return {
    name: built.name || null,
    portrait: null,
    playerName: null,
    factionName: null,
    factionImage: null,
    race: built.species === null ? null : name("species")(built.species),
    subrace: built.lineage === null ? null : keyToName(built.lineage),
    background: built.background === null ? null : name("backgrounds")(built.background),
    alignment: null,
    classes,
    totalLevel: built.totalLevel,
    style: classStyle(classes[0] && keyPart(classes[0].key)),
    xp: null,

    abilities: ABILITIES.map((ability) => ({
      ability,
      score: built.abilities[ability],
      modifier: built.abilityModifiers[ability],
      save: built.saveBonuses[ability],
      saveProficient: built.savingThrowProficiencies.includes(ability),
    })),
    proficiencyBonus: built.proficiencyBonus,
    initiative: built.initiative,
    passivePerception: built.passivePerception,
    skills: SKILL_ROWS.map(({ key, name, ability }) => ({
      key,
      name,
      ability,
      bonus: built.skillBonuses[key as keyof Built2024["skillBonuses"]] ?? 0,
      proficient: built.skillProficiencies.includes(key as Built2024["skillProficiencies"][number]),
      expertise: built.expertise.includes(key as Built2024["expertise"][number]),
    })),

    armorClass: built.armorClass,
    // The 2024 sheet has no play state: its one row is the worn pair, and its AC shows.
    armorClassOptions: [
      {
        armor: built.wornArmor === null ? null : named("equipment")(built.wornArmor),
        shield: built.shield ? named("equipment")(SHIELD) : null,
        ac: built.armorClass,
        worn: built.wornArmor !== null || built.shield,
        shown: true,
      },
    ],
    maxHitPoints: built.maxHitPoints,
    baseMaxHitPoints: built.maxHitPoints,
    currentHitPoints: null,
    // A 2024 character has no play state (sheet-interactivity.md, "Scope").
    tempHitPoints: 0,
    deathSaves: { successes: 0, failures: 0 },
    exhaustion: 0,
    concentration: null,
    inspiration: false,
    conditions: [],
    conditionMenu: [],
    disadvantage: NO_DISADVANTAGE,
    hitDice: Object.entries(built.hitPointDice)
      .map(([die, total]) => ({ die: Number(die.slice(1)), total, left: total }))
      .sort((a, b) => b.die - a.die),
    speeds: [
      { feet: built.speed, label: null },
      ...SPECIAL_SPEED_KINDS.flatMap((kind) => {
        const feet = built.speeds[kind];
        return feet === undefined ? [] : [{ feet, label: keyToName(kind) }];
      }),
    ],
    speedCause: null,
    darkvision: built.darkvision,

    numberOfAttacks: built.attacksPerAction,
    criticalHitMinimum: built.criticalHitMinimum,
    weaponAttacks: byName(
      built.weaponAttacks.map((attack) => {
        const weapon = weaponOf(attack.weapon);
        return {
          key: attack.weapon,
          name: attack.name,
          attackBonus: attack.attackBonus,
          damageModifier: damageModifierOf(attack.damage),
          offHandDamageModifier: null,
          // The Unarmed Strike has no weapon record, and every character has proficiency with it (SRD 5.2.1 p190).
          proficient: weapon ? isProficient(weapon, built.weaponProficiencies) : true,
          damage: { dice: attack.damage, type: name("damageTypes")(attack.damageType) },
          ...(attack.mastery ? { mastery: name("weaponMasteries")(referenceTo(SRD_PACK, attack.mastery)) } : {}),
        };
      }),
    ),
    // The box shows no cantrips for a 2024 character yet.
    cantripAttacks: [],
    specialAttacks: byName(
      built.savingThrowAttacks.map((attack) => ({
        id: featureId({ kind: "other" }, attack.name),
        source: { kind: "other" } as const,
        level: null,
        type: "none" as const,
        name: attack.name,
        text: `DC ${attack.dc} ${name("abilities")(referenceTo(SRD_PACK, attack.save))} saving throw, ${attack.damage} ${name("damageTypes")(attack.damageType)} damage.`,
      })),
    ),

    resistances: built.resistances.map(name("damageTypes")),
    immunities: [],
    conditionImmunities: built.conditionImmunities.map(name("conditions")),
    vulnerabilities: [],

    languages: built.languages.map(name("languages")),
    tools: byName(built.toolProficiencies.map((tool) => ({ ...named("equipment")(tool), bonus: built.proficiencyBonus, expertise: false }))),
    weaponProficiencies: built.weaponProficiencies.map(keyToName),
    armorProficiencies: built.armorTraining.map(keyToName),

    spellcasting: toSpellcasting2024(built, content),

    features: {
      actions: [],
      bonusActions: [],
      reactions: [],
      traits: byName(built.features.map((feature) => toFeature(built, feature, featLabel(feature)))),
    },

    equipment: {
      weapons: byName(
        built.weapons.filter((weapon) => !magicItemSet.has(weapon.key)).map((weapon) => ({ key: weapon.key, name: weapon.name, quantity: 1, equipped: true })),
      ),
      armor: byName([
        ...(built.wornArmor === null ? [] : [item(content, built.wornArmor, 1, true)]),
        ...(built.shield ? [item(content, SHIELD, 1, true)] : []),
      ]),
      magicItems: byName(
        built.magicItems.map((reference) => ({
          key: reference,
          name: weaponOf(reference)?.name ?? nameOf(content, "magicItems", reference),
          quantity: 1,
          equipped: built.attunedItems.includes(reference),
        })),
      ),
      other: byName(built.inventory.map((carried) => item(content, carried.item, carried.quantity, false))),
      treasure: built.gold > 0 ? [{ key: "gp", name: "Gp", quantity: built.gold, equipped: false }] : [],
    },

    details: {
      personalityTraits: [],
      ideals: null,
      bonds: null,
      flaws: null,
      description: null,
      age: null,
      sex: null,
      height: null,
      weight: null,
      hair: null,
      eyes: null,
      skin: null,
      notes: null,
    },
  };
}
