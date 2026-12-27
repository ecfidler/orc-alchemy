// The effects of a custom magic item: the modifiers that the form of the old
// app stores.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export"). Port of mods-map and build-modifiers of modifiers.cljc.

import type { MagicItemModifier2014 } from "../../format/srd51-schema.ts";
import type { StoredPath } from "../display.ts";
import { anyItems, isNothing, isStoredMap, type StoredMap, type StoredValue, tag } from "../stored.ts";
import { asAbility, asInt, asKey, asMap, readAt, readValue, report, type StoredItem } from "./item.ts";
import { itemField } from "./magic-item-fields.ts";

const MODIFIERS = itemField("modifiers");
const KEY = tag("orcpub.modifiers/key");
const ARGS = tag("orcpub.modifiers/args");
const ARG_KINDS = ["int-arg", "string-arg", "keyword-arg"].map((kind) => tag(`orcpub.modifiers/${kind}`));

/** Reads the arguments. Undefined when they are wrong, and an empty list when they change nothing. */
type Reader = (args: readonly StoredValue[]) => readonly MagicItemModifier2014[] | undefined;

/** A number that is not 0. */
const number =
  (make: (value: number) => MagicItemModifier2014): Reader =>
  ([arg]) => {
    const value = asInt(arg);
    return value === undefined ? undefined : value === 0 ? [] : [make(value)];
  };

/** A least value: 0 or less changes nothing. */
const least =
  (make: (value: number) => MagicItemModifier2014): Reader =>
  ([arg]) => {
    const value = asInt(arg);
    return value === undefined ? undefined : value <= 0 ? [] : [make(value)];
  };

const key =
  (make: (value: string) => MagicItemModifier2014): Reader =>
  ([arg]) => {
    const value = asKey(arg);
    return value === undefined ? undefined : [make(value)];
  };

type AbilityKey = NonNullable<ReturnType<typeof asAbility>>;

const ability =
  (value: (make: (value: number) => MagicItemModifier2014) => Reader, make: (ability: AbilityKey, value: number) => MagicItemModifier2014): Reader =>
  ([arg, ...rest]) => {
    const read = asAbility(arg);
    return read && value((amount) => make(read, amount))(rest);
  };

const equalsWalking =
  (mode: "fly" | "swim" | "climb"): Reader =>
  () => [{ kind: "speed-equals-walking", mode }];

const READERS: Readonly<Record<string, Reader>> = {
  // The old engine has no maximum for these. 30 is the highest score of the rules.
  ability: ability(number, (of, value) => ({ kind: "ability-increase", ability: of, value, raisesMax: true })),
  "ability-override": ability(least, (of, value) => ({ kind: "ability-minimum", ability: of, value })),
  "saving-throw-bonus": ability(number, (of, value) => ({ kind: "save-bonus", abilities: [of], value })),
  "damage-resistance": key((damageType) => ({ kind: "damage-resistance", damageType })),
  "damage-vulnerability": key((damageType) => ({ kind: "damage-vulnerability", damageType })),
  "damage-immunity": key((damageType) => ({ kind: "damage-immunity", damageType })),
  "condition-immunity": key((condition) => ({ kind: "condition-immunity", condition })),
  darkvision: least((range) => ({ kind: "darkvision", range, mode: "set" })),
  "darkvision-bonus": least((range) => ({ kind: "darkvision", range, mode: "bonus" })),
  speed: number((value) => ({ kind: "speed-bonus", mode: "walk", value })),
  "speed-override": least((value) => ({ kind: "speed-override", mode: "walk", value })),
  "flying-speed-bonus": number((value) => ({ kind: "speed-bonus", mode: "fly", value })),
  "flying-speed-override": least((value) => ({ kind: "speed-override", mode: "fly", value })),
  "flying-speed-equal-to-walking": equalsWalking("fly"),
  "swimming-speed": number((value) => ({ kind: "speed-bonus", mode: "swim", value })),
  "swimming-speed-override": least((value) => ({ kind: "speed-override", mode: "swim", value })),
  "swimming-speed-equal-to-walking": equalsWalking("swim"),
  "climbing-speed": number((value) => ({ kind: "speed-bonus", mode: "climb", value })),
  "climbing-speed-override": least((value) => ({ kind: "speed-override", mode: "climb", value })),
  "climbing-speed-equal-to-walking": equalsWalking("climb"),
};

/** The arguments of a modifier. Each one is a map with one value, by the kind of the value. */
const argsOf = (modifier: StoredMap): StoredValue[] =>
  (anyItems(modifier[ARGS] ?? []) ?? []).map((arg) =>
    isStoredMap(arg) ? (ARG_KINDS.map((kind) => arg[kind]).find((value) => !isNothing(value)) ?? null) : null,
  );

function readModifier(item: StoredItem, path: StoredPath, stored: StoredValue): readonly MagicItemModifier2014[] {
  const modifier = readValue(item, path, stored, "a modifier", asMap);
  if (modifier === undefined) return [];
  const name = asKey(modifier[KEY]) ?? "";
  if (!Object.hasOwn(READERS, name)) {
    report(item, [...path, KEY], "has an effect that the engine does not know, and the engine leaves it out");
    return [];
  }
  const read = READERS[name](argsOf(modifier));
  if (read === undefined) report(item, [...path, ARGS], `has the effect "${name}" with a wrong value, and the engine leaves it out`);
  return read ?? [];
}

/** The modifiers of an item that change something, in their order. */
export function magicItemModifiers(item: StoredItem): MagicItemModifier2014[] {
  const stored = readAt(item, [MODIFIERS], "a list", anyItems) ?? [];
  return stored.flatMap((modifier, i) => readModifier(item, [MODIFIERS, i], modifier));
}
