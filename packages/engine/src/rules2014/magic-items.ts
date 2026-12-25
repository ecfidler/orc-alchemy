// 2014 magic items, attunement gating, and modifier conversion (ORC-539,
// ORC-527).

import type { GrantSource, Modifier, Reader } from "../core/modifiers.ts";
import { type Option, option, type Prereq, selection } from "../core/template.ts";
import type { MagicItemModifier2014, MagicItemPrerequisite2014, MagicItemRecord2014 } from "../format/srd51-schema.ts";
import {
  ABILITIES_2014,
  ABILITY_CAP_2014,
  ADD_ORDER_2014,
  type ArmorStats2014,
  BELT_OF_GIANT_STRENGTH_KEYS,
  type Built2014,
  type Feature2014,
  MAX_ABILITY_SCORE,
  type MagicItemList2014,
  m2014,
  SKILLS_2014,
  type Skill2014,
  SPELLCASTER_CLASSES_2014,
  type WeaponStats2014,
} from "./built.ts";
import { type Content2014, findRecord2014, grantFor2014, layerOf2014, recordsOf2014 } from "./content.ts";
import { readItemValue2014 } from "./item-facts.ts";
import { addUnique2014, gated2014 } from "./pool-helpers.ts";

const BELT_OF_GIANT_STRENGTH_SET: ReadonlySet<string> = new Set(BELT_OF_GIANT_STRENGTH_KEYS);

const SPELLCASTER_CLASS_SET_2014: ReadonlySet<string> = new Set(SPELLCASTER_CLASSES_2014);

function matchesAlignmentToken(alignment: string, token: string): boolean {
  if (alignment === token) return true;
  if (token === "good") return alignment.endsWith("-good");
  if (token === "evil") return alignment.endsWith("-evil");
  if (token === "lawful") return alignment.startsWith("lawful-");
  if (token === "chaotic") return alignment.startsWith("chaotic-");
  if (token === "neutral") return alignment === "neutral" || alignment.includes("neutral");
  if (token === "non-good") return !alignment.endsWith("-good");
  if (token === "non-evil") return !alignment.endsWith("-evil");
  if (token === "non-lawful") return !alignment.startsWith("lawful-");
  if (token === "non-chaotic") return !alignment.startsWith("chaotic-");
  return false;
}

function testItemPrereq(prereq: MagicItemPrerequisite2014, subject: Built2014): boolean {
  switch (prereq.kind) {
    case "class":
      return prereq.classes.some((cls) => subject.classes.includes(cls));
    case "spellcaster":
      return (
        subject.spellcasterSources.length > 0 ||
        subject.spellcasting.length > 0 ||
        subject.innateSpells.length > 0 ||
        subject.classes.some((cls) => SPELLCASTER_CLASS_SET_2014.has(cls))
      );
    case "alignment":
      return subject.alignment !== null && prereq.alignments.some((token) => matchesAlignmentToken(subject.alignment as string, token));
    case "race":
      return subject.race !== null && prereq.races.includes(subject.race);
    case "custom":
      return true;
  }
}

/** Returns the structured prerequisites on `record` that `built` fails to satisfy. */
export function failedItemPrereqs2014(record: MagicItemRecord2014, built: Built2014): MagicItemPrerequisite2014[] {
  if (!record.prerequisites?.length) return [];
  return record.prerequisites.filter((prereq) => !testItemPrereq(prereq, built));
}

function toCoreItemPrereq(prereq: MagicItemPrerequisite2014): Prereq<Built2014> {
  const required =
    prereq.kind === "class"
      ? prereq.classes
      : prereq.kind === "race"
        ? prereq.races
        : prereq.kind === "alignment"
          ? prereq.alignments
          : prereq.kind === "spellcaster"
            ? "spellcaster"
            : undefined;
  return {
    label: prereq.label,
    canChoose: (built) => testItemPrereq(prereq, built),
    failure: { code: "item-prereq", ...(required !== undefined ? { required } : {}) },
  };
}

/** Resolves item weight, inheriting base armor or weapon weight when omitted. */
export function resolveMagicItemWeight2014(content: Content2014, record: MagicItemRecord2014): number | undefined {
  if (record.weight !== undefined) return record.weight;
  if (record.baseArmor) {
    const base = findRecord2014(content, "armor", record.baseArmor);
    if (base?.weight !== undefined) return base.weight;
  }
  if (record.baseWeapon) {
    const base = findRecord2014(content, "weapons", record.baseWeapon);
    if (base?.weight !== undefined) return base.weight;
  }
  if (record.baseKey) {
    const base =
      findRecord2014(content, "weapons", record.baseKey) ??
      findRecord2014(content, "armor", record.baseKey) ??
      findRecord2014(content, "equipment", record.baseKey);
    if (base?.weight !== undefined) return base.weight;
  }
  return undefined;
}

/** The name of a magic item without its base item, and the name of the base item. */
export interface MagicItemFamily2014 {
  /** "Flame Tongue" for "Flame Tongue, Greatsword", and "Weapon, +1" for "Longsword +1". */
  name: string;
  /** The name of the weapon, armor or ammunition that the item is made of. None for an item with no base. */
  base?: string;
}

/** The item that the book lists for a record. The content has one record for each base item of a magic weapon or armor. */
export function magicItemFamily2014(content: Content2014, record: MagicItemRecord2014): MagicItemFamily2014 {
  const { baseArmor, baseWeapon, baseKey } = record;
  const armor = baseArmor && findRecord2014(content, "armor", baseArmor);
  const weaponKey = baseWeapon ?? baseKey;
  const weapon = weaponKey && findRecord2014(content, "weapons", weaponKey);
  const ammunition = weaponKey && findRecord2014(content, "equipment", weaponKey);
  const base = (armor || weapon || ammunition || undefined)?.name;
  if (base === undefined) return { name: record.name };
  if (record.name.endsWith(`, ${base}`)) return { name: record.name.slice(0, -base.length - 2), base };
  const bonus = record.name.startsWith(`${base} +`) ? record.name.slice(base.length + 1) : undefined;
  // Only the built-in items have the bonus after the name of the base. The book lists the magic shields as an item of their own.
  if (bonus === undefined || (armor && armor.category === "shield") || layerOf2014(content, record.key, "magicItems").layer !== "built-in")
    return { name: record.name, base };
  return { name: `${armor ? "Armor" : weapon ? "Weapon" : "Ammunition"}, ${bonus}`, base };
}

function attunementGate(record: MagicItemRecord2014): { deps: readonly "attunedItems"[]; when?: (q: Reader<Built2014>) => boolean } {
  if (!record.attunement) return { deps: [] };
  return { deps: ["attunedItems"], when: (q) => q("attunedItems").includes(record.key) };
}

function hasRequiredItems(magicItems: readonly string[], required: readonly string[]): boolean {
  return required.every((req) =>
    req === "belt-of-giant-strength" ? magicItems.some((held) => BELT_OF_GIANT_STRENGTH_SET.has(held)) : magicItems.includes(req),
  );
}

function convertAcModifier(
  record: MagicItemRecord2014,
  mod: Extract<MagicItemModifier2014, { kind: "ac-bonus" }>,
  gate: ReturnType<typeof attunementGate>,
): Modifier<Built2014>[] {
  const out: Modifier<Built2014>[] = [];
  if (mod.baseUnarmoredAc !== undefined) {
    out.push(
      m2014.push(
        "armorClassFormulas",
        {
          key: record.key,
          name: `${record.name} (${mod.baseUnarmoredAc} + DEX)`,
          base: mod.baseUnarmoredAc,
          abilities: ["dex"],
          shield: true,
        },
        { deps: gate.deps, when: gate.when, name: record.name },
      ),
    );
  }
  if (mod.value !== 0) {
    out.push(
      m2014.push(
        "acBonuses",
        { value: mod.value, ...(mod.unarmoredOnly ? { unarmoredOnly: true } : {}), source: record.key },
        { deps: gate.deps, when: gate.when, name: record.name },
      ),
    );
  }
  return out;
}

function convertSpeedModifier(
  record: MagicItemRecord2014,
  mod: Extract<MagicItemModifier2014, { kind: "speed-override" | "speed-bonus" }>,
  gate: ReturnType<typeof attunementGate>,
): Modifier<Built2014> {
  if (mod.mode === "walk") {
    return mod.kind === "speed-override"
      ? m2014.update("speed", (cur) => Math.max(cur, mod.value), { deps: gate.deps, when: gate.when, name: record.name })
      : m2014.add("speed", mod.value, { deps: gate.deps, when: gate.when, order: ADD_ORDER_2014, name: record.name });
  }
  const mode = mod.mode;
  return m2014.update(
    "speeds",
    (cur) => ({ ...cur, [mode]: mod.kind === "speed-override" ? Math.max(cur[mode] ?? 0, mod.value) : (cur[mode] ?? 0) + mod.value }),
    { deps: gate.deps, when: gate.when, name: record.name },
  );
}

/** `modifier` while the character has each of the items `keys`. */
const withRequiredItems = (keys: readonly string[] | undefined, modifier: Modifier<Built2014>): Modifier<Built2014> =>
  keys ? gated2014(modifier, { deps: ["magicItems"], when: (q) => hasRequiredItems(q("magicItems"), keys) }) : modifier;

function convertOneModifier(
  record: MagicItemRecord2014,
  mod: MagicItemModifier2014,
  gate: ReturnType<typeof attunementGate>,
  grant: GrantSource,
): Modifier<Built2014>[] {
  const opts = { deps: gate.deps, when: gate.when, name: record.name };
  switch (mod.kind) {
    case "ac-bonus":
      return convertAcModifier(record, mod, gate);
    case "ability-increase": {
      const cap = mod.max ?? (mod.raisesMax ? MAX_ABILITY_SCORE : ABILITY_CAP_2014);
      return [
        withRequiredItems(
          mod.requiresItems,
          m2014.push("abilityIncreases", { ability: mod.ability, amount: mod.value, max: cap, source: record.key, grant }, opts),
        ),
      ];
    }
    case "ability-minimum":
      return [m2014.push("abilityMinimums", { ability: mod.ability, minimum: mod.value, source: record.key }, opts)];
    case "ability-minimum-boost": {
      return [
        withRequiredItems(
          mod.requiresItems,
          m2014.push("abilityMinimumBoosts", { ability: mod.ability, amount: mod.value, max: mod.max, sources: mod.sources, source: record.key }, opts),
        ),
      ];
    }
    case "save-bonus": {
      const targets = mod.abilities ?? ABILITIES_2014;
      return [
        m2014.update(
          "saveBonuses",
          (cur) => {
            const next = { ...cur };
            for (const ability of targets) next[ability] += mod.value;
            return next;
          },
          { ...opts, order: ADD_ORDER_2014 },
        ),
      ];
    }
    case "save-advantage":
      return [m2014.push("saveAdvantages", { against: mod.against, source: record.key }, opts)];
    case "damage-resistance":
      return [m2014.push("resistances", mod.damageType, opts)];
    case "damage-immunity":
      return [m2014.push("immunities", mod.damageType, opts)];
    case "damage-vulnerability":
      return [m2014.push("vulnerabilities", mod.damageType, opts)];
    case "condition-immunity":
      return [addUnique2014("conditionImmunities", mod.condition, opts)];
    case "skill-bonus": {
      const targets: readonly Skill2014[] = mod.allSkills ? (Object.keys(SKILLS_2014) as Skill2014[]) : (mod.skills ?? []);
      return [
        m2014.update(
          "skillBonuses",
          (cur) => {
            const next = { ...cur };
            for (const skill of targets) next[skill] += mod.value;
            return next;
          },
          { ...opts, order: ADD_ORDER_2014 },
        ),
      ];
    }
    case "speed-override":
    case "speed-bonus":
      return [convertSpeedModifier(record, mod, gate)];
    case "speed-equals-walking":
      return [
        m2014.update("speeds", (speeds, q) => ({ ...speeds, [mod.mode]: Math.max(speeds[mod.mode] ?? 0, q("speed")) }), {
          ...opts,
          deps: [...gate.deps, "speed"],
        }),
      ];
    case "spell-attack-bonus":
      return [m2014.add("spellAttackBonus", mod.value, opts)];
    case "spell-save-dc-bonus":
      return [m2014.add("spellSaveDcBonus", mod.value, opts)];
    case "darkvision":
      return [
        mod.mode === "set"
          ? m2014.update("darkvision", (cur) => Math.max(cur, mod.range), opts)
          : m2014.add("darkvision", mod.range, { ...opts, order: ADD_ORDER_2014 }),
      ];
    case "language":
      return [m2014.push("languages", mod.language, opts)];
    case "armor-proficiency":
      return [m2014.push("armorProficiencies", mod.armor, opts)];
    case "weapon-proficiency":
      return [m2014.push("weaponProficiencies", mod.weapon, opts)];
    case "weapon-damage-bonus":
      return [
        m2014.update(
          "weaponDamageBonuses",
          (cur) => {
            const next = { ...cur };
            for (const weapon of mod.weapons) next[weapon] = (next[weapon] ?? 0) + mod.value;
            return next;
          },
          opts,
        ),
      ];
    case "proficiency-bonus":
      return [m2014.add("proficiencyBonusModifier", mod.value, opts)];
    case "unarmed-attack":
      return [
        m2014.push(
          "unarmedAttacks",
          { name: mod.name, attackBonus: mod.attackBonus, damageBonus: mod.damageBonus, damage: mod.damage, source: record.key },
          opts,
        ),
      ];
  }
}

function magicWeaponModifiers(record: MagicItemRecord2014): Modifier<Built2014>[] {
  if (!record.weapon) return [];
  const w = record.weapon;
  const stats: WeaponStats2014 = {
    key: record.key,
    name: record.name,
    category: w.category ?? "simple",
    melee: w.melee,
    ranged: w.ranged,
    ...(w.damage ? { damage: w.damage } : {}),
    ...(w.versatile ? { versatile: w.versatile } : {}),
    properties: w.properties,
    ...(w.range ? { range: w.range } : {}),
    ...(w.thrownRange ? { thrownRange: w.thrownRange } : {}),
    ...(w.subtype ? { subtype: w.subtype } : {}),
    ...(record.baseWeapon ? { baseWeapon: record.baseWeapon } : {}),
    ...(record.magicalAttackBonus !== undefined ? { magicalAttackBonus: record.magicalAttackBonus } : {}),
    ...(record.magicalDamageBonus !== undefined ? { magicalDamageBonus: record.magicalDamageBonus } : {}),
    ...(record.magicalDamageType !== undefined ? { magicalDamageType: record.magicalDamageType } : {}),
    ...(record.magicalFinesse !== undefined ? { magicalFinesse: record.magicalFinesse } : {}),
  };
  return [m2014.push("weapons", stats, { name: record.name })];
}

/**
 * Carries a magic armor or shield. One that is not in use, because its flag is off or because it needs attunement and is
 * not attuned, stays an AC option with the AC that it gives when the character wears it. `unlessCarried` is for an item
 * that only the stored worn pair names.
 */
export function carryMagicArmor2014(record: MagicItemRecord2014, { unequipped = false, unlessCarried = false } = {}): Modifier<Built2014>[] {
  if (!record.armor) return [];
  const { category, baseAc, dexLimit, strength, stealthDisadvantage } = record.armor;
  const stats: ArmorStats2014 = {
    key: record.key,
    name: record.name,
    category,
    baseAc,
    dexLimit,
    ...(strength !== undefined ? { strength } : {}),
    ...(stealthDisadvantage !== undefined ? { stealthDisadvantage } : {}),
    ...(record.magicalAcBonus !== undefined ? { magicalAcBonus: record.magicalAcBonus } : {}),
  };
  const { deps, when: attuned = () => true } = attunementGate(record);
  return [
    m2014.push("carriedArmors", (q) => (!unequipped && attuned(q) ? stats : { ...stats, equipped: false }), {
      deps,
      ...(unlessCarried ? { when: (q) => !q("carriedArmors").some((armor) => armor.key === record.key), order: ADD_ORDER_2014 } : {}),
      name: record.name,
    }),
  ];
}

function magicTraitModifiers(record: MagicItemRecord2014, gate: ReturnType<typeof attunementGate>): Modifier<Built2014>[] {
  if (!record.traits?.length) return [];
  const replaced = new Set(record.replacesEngineFeatures ?? []);
  const traits: Feature2014[] = record.traits
    .filter((trait) => !replaced.has(trait.id))
    .map((trait) => ({
      id: trait.id,
      name: trait.name,
      text: trait.text,
      source: record.key,
      section: trait.section ?? "trait",
    }));
  if (traits.length === 0) return [];
  return [m2014.update("features", (current) => [...current, ...traits], { deps: gate.deps, when: gate.when, name: record.name })];
}

/** Adds the item to the attuned items, one time. */
export function attuneModifier2014(record: Pick<MagicItemRecord2014, "key" | "name">): Modifier<Built2014> {
  return m2014.push("attunedItems", record.key, { when: (q) => !q("attunedItems").includes(record.key), name: record.name });
}

/** Converts one `MagicItemRecord2014` into a 2014 template option. */
export function magicItemOption2014(content: Content2014, record: MagicItemRecord2014): Option<Built2014> {
  const { layer } = layerOf2014(content, record.key, "magicItems");
  const weight = resolveMagicItemWeight2014(content, record);
  const uses = record["orc-alchemy.items/uses"] ?? record.uses;
  const consumed = record["orc-alchemy.items/consumed"] ?? record.consumed;
  const gate = attunementGate(record);
  const optionGrant = grantFor2014(content, record.key, "magicItems");
  const grantSource: GrantSource = { ...optionGrant, choicePath: [record.list, record.key] };
  const itemPrereqs = (record.prerequisites ?? []).map(toCoreItemPrereq);

  const inUse: Modifier<Built2014>[] = [
    m2014.push("magicItems", record.key, { deps: gate.deps, when: gate.when, name: record.name }),
    ...(!record.armor && record.magicalAcBonus
      ? [m2014.push("acBonuses", { value: record.magicalAcBonus, source: record.key }, { deps: gate.deps, when: gate.when, name: record.name })]
      : []),
    ...(record.modifiers ?? []).flatMap((mod) => convertOneModifier(record, mod, gate, grantSource)),
    ...magicTraitModifiers(record, gate),
  ];
  // The stored flag decides: off gives the row alone, and on attunes an item that needs attunement. With no flag, such an
  // item is in use when the attunement list or its nested selection has it.
  const itemModifiers = (value: unknown): Modifier<Built2014>[] => {
    const { quantity, equipped } = readItemValue2014(value);
    const unequipped = equipped === false;
    return [
      m2014.push(
        "inventory",
        (q) => ({
          key: record.key,
          name: record.name,
          list: record.list,
          quantity,
          ...(weight !== undefined ? { weight } : {}),
          ...(uses ? { uses } : {}),
          ...(consumed !== undefined ? { consumed } : {}),
          equipped: !unequipped && (!gate.when || gate.when(q)),
          layer,
        }),
        { deps: gate.deps },
      ),
      ...magicWeaponModifiers(record),
      ...carryMagicArmor2014(record, { unequipped }),
      ...(record.attunement && equipped ? [attuneModifier2014(record)] : []),
      ...(unequipped ? [] : inUse),
    ];
  };

  const selections = record.attunement
    ? [
        selection<Built2014>({
          key: "attuned",
          name: "Attuned",
          min: 0,
          max: 1,
          options: [
            option<Built2014>({
              key: "yes",
              name: "Attuned",
              modifiers: [attuneModifier2014(record)],
              prereqs: itemPrereqs,
            }),
          ],
        }),
      ]
    : [];

  return option<Built2014>({
    key: record.key,
    name: record.name,
    ...(record.description ? { help: record.description } : {}),
    grant: optionGrant,
    modifiers: [m2014.deferred(itemModifiers, 1)],
    selections,
    prereqs: record.attunement ? [] : itemPrereqs,
  });
}

/** Magic item template options for one of the three 2014 magic-item lists. */
export function magicItemOptionsForList2014(content: Content2014, list: MagicItemList2014): Option<Built2014>[] {
  return recordsOf2014(content, "magicItems")
    .filter(({ record }) => record.list === list)
    .map(({ record }) => magicItemOption2014(content, record));
}
