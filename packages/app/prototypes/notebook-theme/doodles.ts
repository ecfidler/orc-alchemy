// PROTOTYPE, throwaway: the doodles in the margin, chosen from the facts on the sheet. No player picks them and nothing is saved.
import type { Sheet, WeaponAttack } from "../../src/engine/sheet.ts";

export type DoodleSource = "Weapon" | "Race" | "Subclass" | "Spell" | "Tool or gear" | "Background" | "Armor";
export type Doodle = { icon: string; from: string; source: DoodleSource };

type Rules = readonly (readonly [words: RegExp, ...icons: string[]])[];

/** The rules read the words of a name, not a key, so the content of a pack gets doodles too: "Waraxe of Doom" is an axe. */
const WEAPON: Rules = [
  [/bow|sling/i, "bow"],
  [/axe/i, "axe"],
  [/hammer|mace|maul|club|flail|morningstar/i, "hammer"],
  [/staff|rod|wand/i, "staff"],
  [/spear|javelin|lance|pike|trident|halberd|glaive|dart/i, "spear"],
  [/great ?sword|scimitar|rapier/i, "swords"],
  [/sword|dagger|knife|sickle/i, "dagger"],
];
const RACE: Rules = [
  [/half-elf/i, "leaf", "moon"],
  [/half-orc|\borc|goliath/i, "arm"],
  [/drow|elf|eladrin/i, "moon", "leaf"],
  [/dwarf|duergar/i, "mug"],
  [/gnome|warforged|autognome/i, "gear"],
  [/halfling|kender/i, "foot"],
  [/tiefling/i, "horns"],
  [/dragon|kobold|lizard/i, "dragon"],
  [/aarakocra|owlin|kenku|aasimar/i, "feather"],
  [/tabaxi|leonin/i, "cat"],
  [/triton|genasi|tortle/i, "fish"],
  [/human/i, "compass"],
];
const SUBCLASS: Rules = [
  [/evocation|light|fire|sun/i, "flame"],
  [/life|grave|mercy/i, "heart"],
  [/berserker|battle|champion|war|valor|swords/i, "swords"],
  [/thief|trickster|mastermind/i, "key"],
  [/assassin|shadow|gloom/i, "mask"],
  [/land|ancients|nature/i, "tree"],
  [/moon/i, "moon", "paw"],
  [/spore/i, "mushroom"],
  [/hunter|beast|totem/i, "paw"],
  [/lore|knowledge|scribes/i, "feather"],
  [/open hand/i, "arm"],
  [/devotion|glory/i, "sun"],
  [/fiend|vengeance/i, "horns", "flame"],
  [/draconic|dragon/i, "dragon"],
  [/necromancy|undead|death|undying/i, "skull"],
  [/storm|tempest/i, "bolt"],
  [/wild|chaos/i, "dice"],
  [/divination|great old one|aberrant/i, "eye"],
  [/illusion|phantom/i, "ghost"],
  [/divine soul|celestial/i, "feather"],
];
const SPELL: Rules = [
  [/fire|flame|burning|scorching/i, "flame"],
  [/lightning|thunder|storm|shocking/i, "bolt"],
  [/ice|frost|cold|snow/i, "snowflake"],
  [/web|spider/i, "spider"],
  [/invisib|spirit|ghost/i, "ghost"],
  [/dead|death|blight|toll|chill touch/i, "skull"],
  [/see |sight|eye|detect|scry|clairvoyance/i, "eye"],
  [/moonbeam|sleep|dream/i, "moon"],
  [/beast|animal|polymorph|familiar/i, "paw", "cat"],
  [/plant|tree|bark|entangle|goodberry|spike growth/i, "tree"],
  [/water|tidal/i, "drop"],
  [/heal|cure|aid|bless|restoration|revivify/i, "heart"],
  [/haste|slow|time/i, "hourglass"],
  [/fly|feather/i, "feather"],
  [/light|sun|dawn/i, "sun"],
  [/identify|locate|comprehend/i, "magnifier"],
];
const GEAR: Rules = [
  [/thieves/i, "key", "mask"],
  [/herbalism|alchemist|poisoner|potion/i, "potion"],
  [/drum/i, "drum"],
  [/lute|lyre|viol/i, "lute"],
  [/flute|horn|pipe|shawm/i, "note"],
  [/smith|mason|carpenter|cobbler/i, "hammer"],
  [/tinker/i, "gear", "hammer"],
  [/cartographer|navigator/i, "compass"],
  [/dice|card/i, "dice"],
  [/spellbook/i, "book"],
  [/crystal|gem|orb/i, "gem"],
  [/lantern/i, "lantern"],
  [/totem|quiver/i, "arrow", "bow"],
  [/bomb|powder/i, "bomb"],
  [/ink/i, "feather"],
  [/bell/i, "bell"],
  [/torch/i, "flame"],
];
const BACKGROUND: Rules = [
  [/acolyte|priest/i, "candle", "bell"],
  [/sage|scholar|investigator/i, "magnifier"],
  [/criminal|charlatan|spy/i, "mask", "dice"],
  [/sailor|pirate|fisher/i, "anchor"],
  [/soldier|mercenary|guard/i, "swords", "shield"],
  [/noble|courtier|knight/i, "crown"],
  [/hermit/i, "mushroom"],
  [/entertainer/i, "note", "lute"],
  [/artisan/i, "hammer"],
  [/outlander|folk/i, "tree"],
  [/urchin/i, "cat"],
];
const ARMOR: Rules = [[/shield/i, "shield"]];

const averageOf = ({ damage = "", versatileDamage = damage }: WeaponAttack) => {
  const [, dice, sides] = versatileDamage.match(/(\d+)d(\d+)/) ?? [0, 0, 0];
  return (+dice * (+sides + 1)) / 2;
};

/** The facts that can give a doodle, the best of each source first. */
function factsOf(sheet: Sheet): [DoodleSource, Rules, string[]][] {
  const levels = (sheet.spellcasting?.byLevel ?? []).toReversed().flatMap((group) => group.spells);
  const spells = [...levels.filter((spell) => spell.prepared), ...levels.filter((spell) => !spell.prepared && spell.prepareKind !== "can-change")];
  const weapons = sheet.weaponAttacks.toSorted((a, b) => averageOf(b) - averageOf(a));
  return [
    ["Weapon", WEAPON, weapons.map((weapon) => weapon.name)],
    ["Race", RACE, [sheet.subrace, sheet.race].filter((name) => name !== null)],
    ["Subclass", SUBCLASS, sheet.classes.toSorted((a, b) => b.level - a.level).flatMap((one) => one.subclass ?? [])],
    ["Spell", SPELL, spells.map((spell) => spell.name)],
    ["Tool or gear", GEAR, [...sheet.tools, ...sheet.equipment.other].map((item) => item.name)],
    ["Background", BACKGROUND, sheet.background ? [sheet.background] : []],
    ["Armor", ARMOR, sheet.equipment.armor.filter((item) => item.equipped).map((item) => item.name)],
  ];
}

/**
 * Up to six doodles, one from each source. No icon comes twice, and the class icon stays out, because the photo and the
 * sticker have it. A character with few facts has few doodles: nothing fills the empty places.
 */
export function doodlesFor(sheet: Sheet, classIcon: string): Doodle[] {
  const used = new Set([classIcon]);
  const found: Doodle[] = [];
  for (const [source, rules, names] of factsOf(sheet)) {
    const match = names
      .flatMap((from) => rules.filter(([words]) => words.test(from)).flatMap(([, ...icons]) => icons.map((icon) => ({ icon, from, source }))))
      .find(({ icon }) => !used.has(icon));
    if (!match) continue;
    used.add(match.icon);
    found.push(match);
  }
  return found.slice(0, 6);
}
