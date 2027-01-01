// The monsters list of the Compendium (ORC-87, docs/design/compendium.md "The monsters"), with no React: the cells, the
// values of the filters and their parts of the address, and the lists that the part "Forms" links to.

import { srdCatalogs } from "../engine/catalogs.ts";
import { capitalized } from "../engine/sheet-text.ts";
import { challengeLabel, creatureTypeWords } from "../engine/stat-block.ts";
import { MOVEMENT, type Movement } from "../forms/form-groups.ts";
import { SIZES } from "../items/facts.ts";
import type { CompendiumIndex, CompendiumItem } from "./index.ts";
import type { Option } from "./item-types.ts";
import { type AddressValues, wordPart, wordsPart, writeAddress } from "./list.ts";

/** The Challenge rating cell: "1/4". Empty when the pack gives none. */
export const challengeText = ({ challenge }: CompendiumItem) => (challenge === undefined ? "" : challengeLabel(challenge));

/** The Type cell: "Beast", "Swarm of Tiny beasts". Empty when the pack gives none. */
export const typeText = ({ creatureType }: CompendiumItem) => (creatureType === undefined ? "" : capitalized(creatureTypeWords(creatureType)));

export const SIZE_OPTIONS: Option[] = SIZES.map((size) => [size, capitalized(size)]);

/** The words of the movements in the address, with their buttons. */
const MOVEMENT_WORDS: Record<string, Movement> = { climb: "Climbs", fly: "Flies", swim: "Swims" };
export const MOVEMENT_OPTIONS: Option[] = Object.entries(MOVEMENT_WORDS);

/** The options of From and of To: "Any", then each challenge rating of the SRD. Only "Any" while the index loads. */
export const ratingOptions = (items: readonly CompendiumItem[]): Option[] => [
  ["", "Any"],
  ...(items.length === 0 ? [] : srdCatalogs().challengeRatings.map(({ value, label }): Option => [String(value), label])),
];

/** The creature types of the monsters, in the order of the names. */
export const creatureTypes = (items: readonly CompendiumItem[]): Option[] =>
  [...new Map(items.flatMap((item) => (item.creatureType === undefined ? [] : [[item.creatureType, typeText(item)] as const])))].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );

const wordsOf = (options: readonly Option[]) => options.map(([word]) => word);

/** The parts of the address of the filter row. The types are those of the items, so the parts change with the index. */
export const monsterAddressParts = (items: readonly CompendiumItem[]) => ({
  "cr-from": wordPart(wordsOf(ratingOptions(items))),
  "cr-to": wordPart(wordsOf(ratingOptions(items))),
  type: wordsPart(wordsOf(creatureTypes(items))),
  size: wordsPart(wordsOf(SIZE_OPTIONS)),
  movement: wordsPart(wordsOf(MOVEMENT_OPTIONS)),
});

export type MonsterAddress = AddressValues<ReturnType<typeof monsterAddressParts>>;

/** Whether the challenge rating is in the two limits. A creature with none is in no limit. */
function inRatings(challenge: number | undefined, from: string, to: string): boolean {
  if (from === "" && to === "") return true;
  return challenge !== undefined && (from === "" || challenge >= Number(from)) && (to === "" || challenge <= Number(to));
}

const oneOf = (picked: readonly string[], word = "") => picked.length === 0 || picked.includes(word);

/** Whether the monster agrees with the filter row: one of the picked types, one of the picked sizes, and each pressed movement. */
export const monsterAgrees = ({ challenge, creatureType, size, speed = "" }: CompendiumItem, address: MonsterAddress): boolean =>
  inRatings(challenge, address["cr-from"], address["cr-to"]) &&
  oneOf(address.type, creatureType) &&
  oneOf(address.size, size?.toLowerCase()) &&
  address.movement.every((word) => MOVEMENT[MOVEMENT_WORDS[word]!]({ speed }));

/** The monsters that a feature or a spell gives as forms: the text of the link of its part "Forms", and the filters of the list. */
interface FormsList {
  text: string;
  filters: (types: string[]) => Partial<MonsterAddress>;
}

const WILD_SHAPE_FORMS: FormsList = { text: "beasts", filters: () => ({ type: ["beast"], "cr-to": "1" }) };

const SPELL_FORMS: Record<string, FormsList> = {
  polymorph: { text: "beasts", filters: () => ({ type: ["beast"] }) },
  "animal-shapes": { text: "beasts", filters: () => ({ type: ["beast"], "cr-to": "4", size: ["tiny", "small", "medium", "large"] }) },
  "true-polymorph": { text: "monsters", filters: () => ({}) },
  shapechange: { text: "monsters", filters: (types) => ({ type: types.filter((type) => type !== "construct" && type !== "undead") }) },
};

/** The text and the address of a link of the part "Forms". */
export interface FormsAddress {
  text: string;
  to: string;
}

function addressOf(index: CompendiumIndex, { text, filters }: FormsList): FormsAddress {
  const monsters = index.items("monsters");
  const params = writeAddress(monsterAddressParts(monsters), new URLSearchParams(), filters(wordsOf(creatureTypes(monsters))));
  return { text, to: `/compendium/monsters${params.size === 0 ? "" : `?${params}`}` };
}

/** The forms of the feature Wild Shape. */
export const wildShapeForms = (index: CompendiumIndex) => addressOf(index, WILD_SHAPE_FORMS);

/** The forms of a spell, or undefined for a spell that gives none. */
export const spellForms = (index: CompendiumIndex, key: string) => (Object.hasOwn(SPELL_FORMS, key) ? addressOf(index, SPELL_FORMS[key]) : undefined);
