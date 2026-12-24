// 2014 equipment, armor, shield, weapons, treasure options, and pure coin
// mutations (ORC-539, ORC-528).

import { MutationError } from "../core/mutations.ts";
import { type Option, option } from "../core/template.ts";
import type { ArmorRecord2014, EquipmentRecord2014, WeaponRecord2014 } from "../format/srd51-schema.ts";
import { normalizeCoins } from "./base-rules.ts";
import {
  type ArmorStats2014,
  type Built2014,
  COIN_KEYS,
  type Coins,
  type CoinType,
  type Entity2014,
  type InventoryItem2014,
  m2014,
  type WeaponStats2014,
} from "./built.ts";
import { type Content2014, findRecord2014, grantFor2014, layerOf2014, recordsOf2014 } from "./content.ts";

/** Parses a positive integer option value quantity, defaulting to 1. */
export function parseQuantity(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 1;
}

/** Converts an `ArmorRecord2014` into `ArmorStats2014`. */
export function armorStatsOf2014(record: ArmorRecord2014): ArmorStats2014 {
  return {
    key: record.key,
    name: record.name,
    category: record.category,
    baseAc: record.baseAc,
    dexLimit: record.dexLimit,
    ...(record.strength !== undefined ? { strength: record.strength } : {}),
    ...(record.stealthDisadvantage !== undefined ? { stealthDisadvantage: record.stealthDisadvantage } : {}),
  };
}

/** Converts a `WeaponRecord2014` into `WeaponStats2014`. */
export function weaponStatsOf2014(record: WeaponRecord2014): WeaponStats2014 {
  return {
    key: record.key,
    name: record.name,
    category: record.category,
    melee: record.melee,
    ranged: record.ranged,
    ...(record.damage ? { damage: record.damage } : {}),
    ...(record.versatile ? { versatile: record.versatile } : {}),
    properties: record.properties,
    ...(record.range ? { range: record.range } : {}),
    ...(record.thrownRange ? { thrownRange: record.thrownRange } : {}),
    ...(record.subtype ? { subtype: record.subtype } : {}),
  };
}

/** All armor options from `content` (including shields, matching DMV's `"armor"` list). */
export function armorOptions2014(content: Content2014): Option<Built2014>[] {
  return recordsOf2014(content, "armor").map(({ key, record }) => {
    const stats = armorStatsOf2014(record);
    const { layer } = layerOf2014(content, key, "armor");
    const equipMods =
      record.category === "shield"
        ? [m2014.set("shield", key), m2014.set("shieldStats", stats)]
        : [m2014.set("wornArmor", key), m2014.set("wornArmorStats", stats)];
    return option<Built2014>({
      key,
      name: record.name,
      grant: grantFor2014(content, key, "armor"),
      modifiers: [
        ...equipMods,
        m2014.push("carriedArmors", stats),
        m2014.deferred(
          (value) =>
            m2014.push("inventory", {
              key,
              name: record.name,
              list: "armor",
              quantity: parseQuantity(value),
              ...(record.weight !== undefined ? { weight: record.weight } : {}),
              equipped: true,
              layer,
            }),
          1,
        ),
      ],
    });
  });
}

/** Weapon options from `content`. */
export function weaponOptions2014(content: Content2014): Option<Built2014>[] {
  return recordsOf2014(content, "weapons").map(({ key, record }) => {
    const stats = weaponStatsOf2014(record);
    const { layer } = layerOf2014(content, key, "weapons");
    return option<Built2014>({
      key,
      name: record.name,
      grant: grantFor2014(content, key, "weapons"),
      modifiers: [
        m2014.push("weapons", stats),
        m2014.deferred(
          (value) =>
            m2014.push("inventory", {
              key,
              name: record.name,
              list: "weapons",
              quantity: parseQuantity(value),
              ...(record.weight !== undefined ? { weight: record.weight } : {}),
              equipped: true,
              layer,
            }),
          1,
        ),
      ],
    });
  });
}

/** Expands an equipment pack into its zero-weight container row plus weighted content rows. */
export function expandPackRows2014(
  content: Content2014,
  record: EquipmentRecord2014,
  quantity: number,
  layer: InventoryItem2014["layer"],
): InventoryItem2014[] {
  const rows: InventoryItem2014[] = [
    {
      key: record.key,
      name: record.name,
      list: "equipment",
      quantity,
      weight: 0,
      isPackContainer: true,
      layer,
    },
  ];
  for (const [contentKey, count] of Object.entries(record.contents ?? {})) {
    const equip = findRecord2014(content, "equipment", contentKey);
    const weapon = equip ? undefined : findRecord2014(content, "weapons", contentKey);
    const armor = equip || weapon ? undefined : findRecord2014(content, "armor", contentKey);
    const weight = equip?.weight ?? weapon?.weight ?? armor?.weight;
    const contentLayer = equip ? layerOf2014(content, contentKey, "equipment").layer : layer;
    rows.push({
      key: contentKey,
      name: equip?.name ?? weapon?.name ?? armor?.name ?? contentKey,
      list: "equipment",
      quantity: count * quantity,
      ...(weight !== undefined ? { weight } : {}),
      ...(equip?.uses ? { uses: equip.uses } : {}),
      ...(equip?.consumed !== undefined ? { consumed: equip.consumed } : {}),
      source: record.key,
      layer: contentLayer,
    });
  }
  return rows;
}

/** Equipment options from `content`, expanding pack contents with 0 weight on the container row. */
export function equipmentOptions2014(content: Content2014): Option<Built2014>[] {
  return recordsOf2014(content, "equipment").map(({ key, record }) => {
    const { layer } = layerOf2014(content, key, "equipment");
    return option<Built2014>({
      key,
      name: record.name,
      grant: grantFor2014(content, key, "equipment"),
      modifiers: [
        m2014.deferred((value) => {
          const quantity = parseQuantity(value);
          if (record.category === "pack" && record.contents) {
            const rows = expandPackRows2014(content, record, quantity, layer);
            return m2014.update("inventory", (items) => [...items, ...rows]);
          }
          return m2014.push("inventory", {
            key,
            name: record.name,
            list: "equipment",
            quantity,
            ...(record.weight !== undefined ? { weight: record.weight } : {}),
            ...(record.uses ? { uses: record.uses } : {}),
            ...(record.consumed !== undefined ? { consumed: record.consumed } : {}),
            layer,
          });
        }, 1),
      ],
    });
  });
}

function isCoinKey(key: string): key is CoinType {
  return (COIN_KEYS as readonly string[]).includes(key);
}

/** Treasure options (5 coin types and 6 gem types) from `content`. */
export function treasureOptions2014(content: Content2014): Option<Built2014>[] {
  return recordsOf2014(content, "treasure").map(({ key, record }) => {
    const { layer } = layerOf2014(content, key, "treasure");
    if (record.kind === "coin" && isCoinKey(key)) {
      return option<Built2014>({
        key,
        name: record.name,
        grant: grantFor2014(content, key, "treasure"),
        modifiers: [
          m2014.deferred(
            (value) =>
              m2014.update("coins", (current) => {
                const coins = normalizeCoins(current);
                return { ...coins, [key]: coins[key] + parseQuantity(value) };
              }),
            1,
          ),
        ],
      });
    }
    return option<Built2014>({
      key,
      name: record.name,
      grant: grantFor2014(content, key, "treasure"),
      modifiers: [
        m2014.deferred(
          (value) =>
            m2014.push("inventory", {
              key,
              name: record.name,
              list: "treasure",
              quantity: parseQuantity(value),
              weight: 0,
              layer,
            }),
          1,
        ),
      ],
    });
  });
}

// Pure coin mutations (ORC-528).

function validateCoinCount(coin: CoinType, amount: unknown): number {
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0) {
    throw new MutationError(`Coin count for "${coin}" must be a non-negative integer, got ${String(amount)}`);
  }
  return amount;
}

/** Sets coin counts on `entity`. Refuses negative or non-integer counts with `MutationError`. */
export function setCoins(entity: Entity2014, coins: Partial<Coins>): Entity2014 {
  const current = normalizeCoins(entity.values?.coins);
  const next: Coins = { ...current };
  for (const key of COIN_KEYS) {
    if (coins[key] !== undefined) {
      next[key] = validateCoinCount(key, coins[key]);
    }
  }
  return { ...entity, values: { ...entity.values, coins: next } };
}

/** Adds non-negative integer coin deltas to `entity`. */
export function addCoins(entity: Entity2014, delta: Partial<Coins>): Entity2014 {
  const current = normalizeCoins(entity.values?.coins);
  const next: Coins = { ...current };
  for (const key of COIN_KEYS) {
    if (delta[key] !== undefined) {
      next[key] = current[key] + validateCoinCount(key, delta[key]);
    }
  }
  return { ...entity, values: { ...entity.values, coins: next } };
}

/**
 * Subtracts non-negative integer coin deltas from `entity`.
 * Refuses with `MutationError` if any coin type would drop below 0, leaving all
 * coin counts unchanged (never auto-converts across denominations).
 */
export function subtractCoins(entity: Entity2014, delta: Partial<Coins>): Entity2014 {
  const current = normalizeCoins(entity.values?.coins);
  const next: Coins = { ...current };
  for (const key of COIN_KEYS) {
    if (delta[key] === undefined) continue;
    const amount = validateCoinCount(key, delta[key]);
    if (current[key] - amount < 0) {
      throw new MutationError(`Cannot subtract ${amount} ${key}: character only has ${current[key]} ${key}`);
    }
    next[key] = current[key] - amount;
  }
  return { ...entity, values: { ...entity.values, coins: next } };
}
