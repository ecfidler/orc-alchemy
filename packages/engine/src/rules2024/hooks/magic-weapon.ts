// The hook `magic-weapon`: turns a magic item into a weapon attack on the
// sheet, built from a fixed base weapon (such as Sun Blade on a Longsword), a
// restricted list of base weapons (such as Vorpal Sword), or any loaded weapon
// (such as Weapon, +1). Proficiency and Weapon Mastery inherit from the base
// weapon via `baseWeapon`.

import { z } from "zod";
import { option, selection } from "../../core/template.ts";
import { parseReference } from "../../format/keys.ts";
import { ContentKey, ContentReference, type EquipmentRecord } from "../../format/schema.ts";
import { type Built2024, m, type WeaponStats } from "../built.ts";
import { type Content, findRecord } from "../content.ts";
import { weaponRecords, weaponStatsOf } from "../equipment.ts";
import { RecordError } from "../record-values.ts";
import { defineHook } from "./hook.ts";

function requireWeapon(content: Content, recordRef: string, weaponRef: string): { reference: string; record: EquipmentRecord } {
  const record = findRecord(content, "equipment", weaponRef);
  if (!record?.weapon) throw new RecordError(recordRef, ["effects"], `no weapon "${weaponRef}" is loaded`);
  return { reference: weaponRef, record };
}

export const magicWeaponHook = defineHook({
  name: "magic-weapon",
  args: z
    .strictObject({
      /** Fixed base weapon reference, for example `srd52:longsword`. Mutually exclusive with `weapons`. */
      weapon: ContentReference.optional(),
      /** Restricted list of eligible base weapon references. Mutually exclusive with `weapon`. */
      weapons: z.array(ContentReference).min(1).optional(),
      /** When neither `weapon` nor `weapons` is set, restricts the choice to Melee weapons. */
      melee: z.boolean().default(false),
      attackBonus: z.int().default(0),
      damageBonus: z.int().default(0),
      /** Optional damage type reference override, for example `srd52:radiant`. */
      damageType: ContentReference.optional(),
      /** Optional weapon property keys to append if not already present, for example `["finesse"]`. */
      addProperties: z.array(ContentKey).min(1).optional(),
      /** Optional `[normal, long]` range override in feet. */
      range: z.tuple([z.int().min(0), z.int().min(0)]).optional(),
      /** Optional additional weapon references whose proficiency also counts for this weapon. */
      proficientWith: z.array(ContentReference).min(1).optional(),
    })
    .refine((args) => !(args.weapon && args.weapons), "weapon and weapons cannot both be set"),
  apply: ({ weapon, weapons, melee, attackBonus, damageBonus, damageType, addProperties, range, proficientWith }, call) => {
    if (damageType !== undefined && !findRecord(call.content, "damageTypes", damageType)) {
      throw new RecordError(call.record, ["effects"], `no damage type "${damageType}" is loaded`);
    }
    const extraProficiencies = proficientWith ? [...new Set(proficientWith)].map((ref) => requireWeapon(call.content, call.record, ref).reference) : undefined;
    const itemName = findRecord(call.content, "magicItems", call.record)?.name ?? parseReference(call.record).key;

    const buildStats = (baseRef: string, baseRecord: EquipmentRecord, fixed: boolean): WeaponStats => {
      const base = weaponStatsOf(call.content, baseRef, baseRecord);
      const properties = addProperties ? [...base.properties, ...addProperties.filter((prop) => !base.properties.includes(prop))] : base.properties;
      return {
        ...base,
        key: call.record,
        baseWeapon: baseRef,
        name: fixed ? itemName : `${itemName} (${baseRecord.name})`,
        properties,
        ...(extraProficiencies !== undefined ? { proficientWith: extraProficiencies } : {}),
        ...(damageType !== undefined ? { damageType } : {}),
        ...(range !== undefined ? { range } : {}),
        ...(attackBonus !== 0 ? { attackBonus } : {}),
        ...(damageBonus !== 0 ? { damageBonus } : {}),
      };
    };

    if (weapon !== undefined) {
      const { reference, record } = requireWeapon(call.content, call.record, weapon);
      return { modifiers: [m.push("weapons", buildStats(reference, record, true))], selections: [] };
    }

    const eligible = weapons
      ? [...new Set(weapons)].map((ref) => requireWeapon(call.content, call.record, ref))
      : weaponRecords(call.content).filter(({ record }) => !melee || record.weapon?.ranged === false);

    return {
      modifiers: [],
      selections: [
        selection<Built2024>({
          key: "weapon",
          name: "Weapon",
          min: 1,
          max: 1,
          options: eligible.map(({ reference, record }) =>
            option<Built2024>({
              key: reference,
              name: record.name,
              modifiers: [m.push("weapons", buildStats(reference, record, false))],
            }),
          ),
        }),
      ],
    };
  },
});
