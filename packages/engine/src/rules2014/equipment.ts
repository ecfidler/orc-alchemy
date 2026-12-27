// 2014 equipment, armor, shield, weapons, treasure options, and pure coin
// mutations (ORC-539, ORC-528).

import { optionsAt } from "../core/entity.ts";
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
import { isCoinKey } from "./constants.ts";
import { type Content2014, findRecord2014, grantFor2014, layerOf2014, recordsOf2014 } from "./content.ts";
import { readItemValue2014 } from "./item-facts.ts";
import { putItemQuantity } from "./starting-equipment.ts";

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
    return option<Built2014>({
      key,
      name: record.name,
      grant: grantFor2014(content, key, "armor"),
      modifiers: [
        m2014.push("carriedArmors", stats),
        m2014.deferred(
          (value) =>
            m2014.push("inventory", {
              key,
              name: record.name,
              list: "armor",
              ...readItemValue2014(value),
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
              ...(record.weight !== undefined ? { weight: record.weight } : {}),
              equipped: true,
              ...readItemValue2014(value),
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
          const { quantity, starting } = readItemValue2014(value);
          if (record.category === "pack" && record.contents) {
            const rows = expandPackRows2014(content, record, quantity, layer).map((row) => (row.isPackContainer && starting ? { ...row, starting } : row));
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
            ...(starting ? { starting } : {}),
            layer,
          });
        }, 1),
      ],
    });
  });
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
                return { ...coins, [key]: coins[key] + readItemValue2014(value).quantity };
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
              quantity: readItemValue2014(value).quantity,
              weight: 0,
              layer,
            }),
          1,
        ),
      ],
    });
  });
}

// The coins are items of the treasure list, as DMV stores them (ORC-528, ORC-619).

function validateCoinCount(coin: CoinType, amount: unknown): number {
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0) {
    throw new MutationError(`Coin count for "${coin}" must be a non-negative integer, got ${String(amount)}`);
  }
  return amount;
}

/** The coins that the entity stores. The coins of a starting equipment pick are not in it. */
export function storedCoins2014(entity: Pick<Entity2014, "selections">): Coins {
  const coins = normalizeCoins(undefined);
  for (const { key, value } of optionsAt(entity, ["treasure"])) if (isCoinKey(key)) coins[key] += readItemValue2014(value).quantity;
  return coins;
}

/** Writes the count that `next` gives for each coin of `amounts`. All counts are checked before the first write. */
function writeCoins(entity: Entity2014, amounts: Partial<Coins>, next: (current: number, amount: number, coin: CoinType) => number): Entity2014 {
  const current = storedCoins2014(entity);
  const counts = COIN_KEYS.flatMap((coin) =>
    amounts[coin] === undefined ? [] : [[coin, next(current[coin], validateCoinCount(coin, amounts[coin]), coin)] as const],
  );
  return counts.reduce((result, [coin, count]) => (count === current[coin] ? result : putItemQuantity(result, "treasure", coin, count)), entity);
}

/** Sets coin counts on `entity`. Refuses negative or non-integer counts with `MutationError`. */
export function setCoins(entity: Entity2014, coins: Partial<Coins>): Entity2014 {
  return writeCoins(entity, coins, (_, amount) => amount);
}

/** Adds non-negative integer coin deltas to `entity`. */
export function addCoins(entity: Entity2014, delta: Partial<Coins>): Entity2014 {
  return writeCoins(entity, delta, (current, amount) => current + amount);
}

/**
 * Subtracts non-negative integer coin deltas from `entity`.
 * Refuses with `MutationError` if any coin type would drop below 0, leaving all
 * coin counts unchanged (never auto-converts across denominations).
 */
export function subtractCoins(entity: Entity2014, delta: Partial<Coins>): Entity2014 {
  return writeCoins(entity, delta, (current, amount, coin) => {
    if (current < amount) throw new MutationError(`Cannot subtract ${amount} ${coin}: character only has ${current} ${coin}`);
    return current - amount;
  });
}
