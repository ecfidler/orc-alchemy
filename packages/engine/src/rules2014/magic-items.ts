// 2014 magic items, attunement gating, modifier conversion, and 4-level item
// uses resolution (ORC-539, ORC-527).

import type { GrantSource, Modifier, OptionModifier, Reader } from "../core/modifiers.ts";
import { nameToKey, type Option, option, type Prereq, selection } from "../core/template.ts";
import type { ItemUses, MAGIC_ITEM_LISTS_2014, MagicItemModifier2014, MagicItemPrerequisite2014, MagicItemRecord2014 } from "../format/srd51-schema.ts";
import {
  ABILITIES_2014,
  ABILITY_CAP_2014,
  ADD_ORDER_2014,
  type ArmorStats2014,
  BELT_OF_GIANT_STRENGTH_KEYS,
  type Built2014,
  type Feature2014,
  type InventoryItem2014,
  type ItemFactOverride2014,
  type ItemUsesEntry2014,
  type ItemUsesSource2014,
  MAX_ABILITY_SCORE,
  MAX_ATTUNED_ITEMS_2014,
  m2014,
  SKILLS_2014,
  type Skill2014,
  SPELLCASTER_CLASSES_2014,
  type WeaponStats2014,
} from "./built.ts";
import { type Content2014, findRecord2014, grantFor2014, layerOf2014, recordsOf2014 } from "./content.ts";
import { parseQuantity } from "./equipment.ts";

export type MagicItemList2014 = (typeof MAGIC_ITEM_LISTS_2014)[number];

/** Stable spent-count ID for an item: `item/<list>/<key>`. */
export function itemSpentId(list: string, key: string): string {
  return `item/${list}/${key}`;
}

/** Stable spent-count ID for one named item action/option: `item/<list>/<key>/<option>`. */
export function itemOptionSpentId(list: string, key: string, optionName: string): string {
  return `item/${list}/${key}/${nameToKey(optionName)}`;
}

const BELT_OF_GIANT_STRENGTH_SET: ReadonlySet<string> = new Set(BELT_OF_GIANT_STRENGTH_KEYS);

const SPELLCASTER_CLASS_SET_2014: ReadonlySet<string> = new Set(SPELLCASTER_CLASSES_2014);

/** Built fields read when evaluating structured magic-item prerequisites. */
export const ITEM_PREREQ_DEPS_2014 = ["classes", "spellcasterSources", "alignment", "race"] as const;

type PrereqSubject = Pick<Built2014, (typeof ITEM_PREREQ_DEPS_2014)[number]> & Partial<Pick<Built2014, "spellcasting" | "innateSpells">>;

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

function testItemPrereq(prereq: MagicItemPrerequisite2014, subject: PrereqSubject): boolean {
  switch (prereq.kind) {
    case "class":
      return prereq.classes.some((cls) => subject.classes.includes(cls));
    case "spellcaster":
      return (
        subject.spellcasterSources.length > 0 ||
        (subject.spellcasting?.length ?? 0) > 0 ||
        (subject.innateSpells?.length ?? 0) > 0 ||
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

/** Returns true when `q` satisfies every structured prerequisite on `record`. */
export function meetsItemPrereqs2014(record: MagicItemRecord2014, q: Reader<Built2014>): boolean {
  if (!record.prerequisites?.length) return true;
  const subject: PrereqSubject = {
    classes: q("classes"),
    spellcasterSources: q("spellcasterSources"),
    alignment: q("alignment"),
    race: q("race"),
  };
  return record.prerequisites.every((prereq) => testItemPrereq(prereq, subject));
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
      const reqs = mod.requiresItems;
      return [
        m2014.push(
          "abilityIncreases",
          { ability: mod.ability, amount: mod.value, max: cap, source: record.key, grant },
          {
            deps: reqs ? [...gate.deps, "magicItems"] : gate.deps,
            when: (q) => (!gate.when || gate.when(q)) && (!reqs || hasRequiredItems(q("magicItems"), reqs)),
            name: record.name,
          },
        ),
      ];
    }
    case "ability-minimum":
      return [m2014.push("abilityMinimums", { ability: mod.ability, minimum: mod.value, source: record.key }, opts)];
    case "ability-minimum-boost": {
      const reqs = mod.requiresItems;
      return [
        m2014.push(
          "abilityMinimumBoosts",
          { ability: mod.ability, amount: mod.value, max: mod.max, sources: mod.sources, source: record.key },
          {
            deps: reqs ? [...gate.deps, "magicItems"] : gate.deps,
            when: (q) => (!gate.when || gate.when(q)) && (!reqs || hasRequiredItems(q("magicItems"), reqs)),
            name: record.name,
          },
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
  const buildStats = (active: boolean): WeaponStats2014 => ({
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
    ...(active && record.magicalAttackBonus !== undefined ? { magicalAttackBonus: record.magicalAttackBonus } : {}),
    ...(active && record.magicalDamageBonus !== undefined ? { magicalDamageBonus: record.magicalDamageBonus } : {}),
    ...(active && record.magicalDamageType !== undefined ? { magicalDamageType: record.magicalDamageType } : {}),
    ...(active && record.magicalFinesse !== undefined ? { magicalFinesse: record.magicalFinesse } : {}),
  });
  return [
    m2014.push("weapons", (q) => buildStats(!record.attunement || q("attunedItems").includes(record.key)), {
      deps: record.attunement ? ["attunedItems"] : [],
      name: record.name,
    }),
  ];
}

/** Builds `ArmorStats2014` for a magic armor/shield record, gating `magicalAcBonus` on `active`. */
export function magicArmorStats2014(record: MagicItemRecord2014, active: boolean): ArmorStats2014 {
  const a = record.armor as NonNullable<MagicItemRecord2014["armor"]>;
  return {
    key: record.key,
    name: record.name,
    category: a.category,
    baseAc: a.baseAc,
    dexLimit: a.dexLimit,
    ...(a.strength !== undefined ? { strength: a.strength } : {}),
    ...(a.stealthDisadvantage !== undefined ? { stealthDisadvantage: a.stealthDisadvantage } : {}),
    ...(active && record.magicalAcBonus !== undefined ? { magicalAcBonus: record.magicalAcBonus } : {}),
  };
}

function magicArmorModifiers(record: MagicItemRecord2014): Modifier<Built2014>[] {
  if (!record.armor) return [];
  const deps = record.attunement ? (["attunedItems"] as const) : ([] as const);
  const stats = (q: Reader<Built2014>) => magicArmorStats2014(record, !record.attunement || q("attunedItems").includes(record.key));
  if (record.armor.category === "shield") {
    return [
      m2014.set("shield", record.key, { name: record.name }),
      m2014.set("shieldStats", stats, { deps, name: record.name }),
      m2014.push("carriedArmors", stats, { deps, name: record.name }),
    ];
  }
  return [
    m2014.set("wornArmor", record.key, { name: record.name }),
    m2014.set("wornArmorStats", stats, { deps, name: record.name }),
    m2014.push("carriedArmors", stats, { deps, name: record.name }),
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

function attunementLimitPrereq(key: string): Prereq<Built2014> {
  return {
    label: `at most ${MAX_ATTUNED_ITEMS_2014} attuned magic items`,
    canChoose: (built) => built.attunedItems.length < MAX_ATTUNED_ITEMS_2014,
    stillValid: (built) => built.attunedItems.includes(key) || !built.attunedRequests.includes(key),
    failure: { code: "attunement-limit" },
  };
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

  const modifiers: OptionModifier<Built2014>[] = [
    m2014.push("magicItems", record.key, { name: record.name }),
    m2014.deferred(
      (value) =>
        m2014.push("inventory", {
          key: record.key,
          name: record.name,
          list: record.list,
          quantity: parseQuantity(value),
          ...(weight !== undefined ? { weight } : {}),
          ...(uses ? { uses } : {}),
          ...(consumed !== undefined ? { consumed } : {}),
          equipped: true,
          layer,
        }),
      1,
    ),
    ...magicWeaponModifiers(record),
    ...magicArmorModifiers(record),
    ...(!record.armor && record.magicalAcBonus
      ? [m2014.push("acBonuses", { value: record.magicalAcBonus, source: record.key }, { deps: gate.deps, when: gate.when, name: record.name })]
      : []),
    ...(record.modifiers ?? []).flatMap((mod) => convertOneModifier(record, mod, gate, grantSource)),
    ...magicTraitModifiers(record, gate),
  ];

  const attunedRequestModifier = record.prerequisites?.length
    ? m2014.push("attunedRequests", record.key, {
        deps: ITEM_PREREQ_DEPS_2014,
        when: (q) => meetsItemPrereqs2014(record, q),
        name: record.name,
      })
    : m2014.push("attunedRequests", record.key, { name: record.name });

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
              modifiers: [attunedRequestModifier],
              prereqs: [attunementLimitPrereq(record.key), ...itemPrereqs],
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
    modifiers,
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

// 4-level item-uses precedence resolution (ORC-527).

function lookupManualFact(facts: Readonly<Record<string, ItemFactOverride2014>> | undefined, list: string, key: string): ItemFactOverride2014 | undefined {
  if (!facts) return undefined;
  return facts[itemSpentId(list, key)] ?? facts[`${list}/${key}`] ?? facts[key];
}

function mergeUsesOverride(base: ItemUses | undefined, override: ItemFactOverride2014["uses"]): ItemUses | undefined {
  if (override === null) return undefined;
  if (override === undefined) return base;
  return {
    unit: override.unit ?? base?.unit ?? "charge",
    amount: override.amount ?? base?.amount ?? 1,
    recharge: override.recharge ?? base?.recharge ?? "dawn",
    recover: override.recover ?? base?.recover ?? "all",
    ...(override.options !== undefined ? { options: override.options } : base?.options ? { options: base.options } : {}),
  };
}

function baseUsesSource(item: InventoryItem2014): ItemUsesSource2014 {
  if (item.custom) return "custom";
  if (item.layer && item.layer !== "built-in") return "homebrew";
  return "srd";
}

/**
 * Resolves `ItemUsesEntry2014` rows across all inventory items using the strict
 * 4-level precedence settled in ORC-527:
 * 1. Character manual override (`orc-alchemy.items/facts` / `itemFacts`)
 * 2. Custom item fields
 * 3. Homebrew magic item keys (`orc-alchemy.items/uses` / record uses)
 * 4. Built-in SRD 5.1 data
 */
export function resolveItemUses(inventory: readonly InventoryItem2014[], manualFacts?: Readonly<Record<string, ItemFactOverride2014>>): ItemUsesEntry2014[] {
  const entries: ItemUsesEntry2014[] = [];
  const seen = new Set<string>();

  for (const item of inventory) {
    const id = itemSpentId(item.list, item.key);
    if (seen.has(id)) continue;

    const manual = lookupManualFact(manualFacts, item.list, item.key);
    const hasManual = manual !== undefined && (manual.uses !== undefined || manual.consumed !== undefined);
    const uses = hasManual ? mergeUsesOverride(item.uses, manual.uses) : item.uses;
    const consumed = hasManual && manual.consumed !== undefined ? manual.consumed : (item.consumed ?? false);

    if (uses === undefined && !consumed) continue;
    seen.add(id);

    const optionIds = (uses?.options ?? []).map((opt) => itemOptionSpentId(item.list, item.key, opt.name));
    entries.push({
      id,
      list: item.list,
      key: item.key,
      name: item.name,
      ...(uses !== undefined ? { uses } : {}),
      consumed,
      source: hasManual ? "manual" : baseUsesSource(item),
      optionIds,
    });
  }

  return entries;
}
