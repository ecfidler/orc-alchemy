// The corrections of the monsters of Pubdoor-clj, from the text of SRD 5.1
// (ORC-642). The source file stays as it was, so the differences are here.
//
// Each correction names what it replaces, and stops the import when the source
// no longer has it. Corrections of one monster apply in the order of the list.

import type { MonsterEntry2014, MonsterRecord2014 } from "../src/format/srd51-monster-schema.ts";

type EntryList = "traits" | "actions" | "legendaryActions";

export type MonsterCorrection = { monster: string } & (
  | { kind: "value"; field: string; from: unknown; to: unknown }
  /** Replaces a phrase that occurs one time in the description. */
  | { kind: "text"; list: EntryList; entry: string; from: string; to: string }
  /** Adds the rest of a description that stops at `end`. `absorbs` names the false entry that has the last part of it. */
  | { kind: "finish"; list: EntryList; entry: string; end: string; rest: string; absorbs?: string }
  /** Makes an entry of its own from the end of a description, where the entry `name` ran into it. */
  | { kind: "split"; list: EntryList; entry: string; name: string }
  | { kind: "rename"; list: EntryList; entry: string; to: string }
  | { kind: "notes"; list: EntryList; entry: string; from: string; to: string }
  | { kind: "add"; list: EntryList; after: string | null; entry: MonsterEntry2014 }
  | { kind: "remove"; list: EntryList; entry: string; description: string }
);

const KEEN_SMELL_GIANT = "The giant has advantage on Wisdom (Perception) checks that rely on smell.";
const SPHINX_WEAPONS = "The sphinx's weapon attacks are magical.";

const VALUES: MonsterCorrection[] = [
  { monster: "bat", kind: "value", field: "hitPoints.die", from: 6, to: 4 },
  { monster: "camel", kind: "value", field: "skills", from: { perception: 3 }, to: undefined },
  { monster: "camel", kind: "value", field: "senses", from: "passive Perception 13", to: "passive Perception 9" },
  {
    monster: "clay-golem",
    kind: "value",
    field: "damageImmunities",
    from: "acid, poison, psychic; bludgeoning,",
    to: "acid, poison, psychic; bludgeoning, piercing, and slashing from nonmagical attacks that aren't adamantine",
  },
  { monster: "giant-weasel", kind: "value", field: "challenge", from: 1, to: 0.125 },
  { monster: "horned-devil", kind: "value", field: "hitPoints.mean", from: 148, to: 178 },
  { monster: "horned-devil", kind: "value", field: "hitPoints.modifier", from: 55, to: 85 },
  { monster: "minotaur-skeleton", kind: "value", field: "abilities.dex", from: 12, to: 11 },
  { monster: "minotaur-skeleton", kind: "value", field: "abilities.int", from: 2, to: 6 },
  { monster: "reef-shark", kind: "value", field: "challenge", from: 1, to: 0.5 },
  { monster: "warhorse-skeleton", kind: "value", field: "name", from: "Warhorse  Skeleton", to: "Warhorse Skeleton" },
];

const CUT_TEXTS: MonsterCorrection[] = [
  {
    monster: "adult-copper-dragon",
    kind: "finish",
    list: "actions",
    entry: "Frightful Presence",
    end: "within 120 feet of the dragon and aware",
    rest: " of it must succeed on a DC 16 Wisdom saving throw or become frightened for 1 minute. A creature can repeat the saving throw at the end of each of its turns, ending the effect on itself on a success. If a creature's saving throw is successful or the effect ends for it, the creature is immune to the dragon's Frightful Presence for the next 24 hours.",
  },
  {
    monster: "adult-white-dragon",
    kind: "finish",
    list: "legendaryActions",
    entry: "Wing Attack",
    end: "Each creature within 10 feet of the dragon",
    rest: " must succeed on a DC 19 Dexterity saving throw or take 13 (2d6 + 6) bludgeoning damage and be knocked prone. The dragon can then fly up to half its flying speed.",
  },
  {
    monster: "air-elemental",
    kind: "finish",
    list: "actions",
    entry: "Whirlwind",
    end: "strikes an object, such as a",
    rest: " wall or floor, the target takes 3 (1d6) bludgeoning damage for every 10 feet it was thrown. If the target is thrown at another creature, that creature must succeed on a DC 13 Dexterity saving throw or take the same damage and be knocked prone.\nIf the saving throw is successful, the target takes half the bludgeoning damage and isn't flung away or knocked prone.",
  },
  {
    monster: "elk",
    kind: "finish",
    list: "traits",
    entry: "Charge",
    end: "then hits it with a ram attack on",
    rest: " the same turn, the target takes an extra 7 (2d6) damage. If the target is a creature, it must succeed on a DC 13 Strength saving throw or be knocked prone.",
  },
  {
    monster: "ettercap",
    kind: "finish",
    list: "actions",
    entry: "Web",
    end: "escaping from the webbing on a success. The effect",
    rest: " also ends if the webbing is destroyed. The webbing has AC 10, 5 hit points, vulnerability to fire damage, and immunity to bludgeoning, poison, and psychic damage.",
  },
  {
    monster: "gibbering-mouther",
    kind: "finish",
    list: "traits",
    entry: "Gibbering",
    end: "to move in a randomly determined",
    rest: " direction.",
    absorbs: "direction",
  },
  {
    monster: "hell-hound",
    kind: "finish",
    list: "traits",
    entry: "Pack Tactics",
    end: "if at least one of the hound's",
    rest: " allies is within 5 feet of the creature and the ally isn't incapacitated.",
  },
  {
    monster: "lich",
    kind: "finish",
    list: "legendaryActions",
    entry: "Disrupt Life",
    end: "within 20 feet of the lich must make a DC 18",
    rest: " Constitution saving throw against this magic, taking 21 (6d6) necrotic damage on a failed save, or half as much damage on a successful one.",
  },
  {
    monster: "merrow",
    kind: "finish",
    list: "actions",
    entry: "Harpoon",
    end: "Hit: 11 (2d6 +",
    rest: " 4) piercing damage.",
    absorbs: "piercing damage",
  },
  {
    monster: "mimic",
    kind: "finish",
    list: "traits",
    entry: "Shapechanger",
    end: "Its statistics are the same in each",
    rest: " form.",
    absorbs: "form",
  },
  {
    monster: "night-hag",
    kind: "finish",
    list: "actions",
    entry: "Change Shape",
    end: "female humanoid, or back into her",
    rest: " true form.",
    absorbs: "true form",
  },
  {
    monster: "treant",
    kind: "finish",
    list: "actions",
    entry: "Animate Trees",
    end: "they have only the Slam action option. An",
    rest: " animated tree acts as an ally of the treant. The tree remains animate for 1 day or until it dies; until the treant dies or is more than 120 feet from the tree; or until the treant takes a bonus action to turn it back into an inanimate tree. The tree then takes root if possible.",
  },
  {
    monster: "weretiger",
    kind: "finish",
    list: "actions",
    entry: "Bite",
    end: "Hit: 8 (1d10 +",
    rest: " 3) piercing damage.",
    absorbs: "piercing damage",
  },
];

const DAMAGED_TEXTS: MonsterCorrection[] = [
  // The end of Acid Breath, all of Slowing Breath and the start of Change Shape are missing. SPLITS makes the entries.
  {
    monster: "ancient-copper-dragon",
    kind: "text",
    list: "actions",
    entry: "Acid Breath",
    from: "Each creature in that line must\nIn a new form,",
    to: "Each creature in that line must make a DC 22 Dexterity saving throw, taking 63 (14d8) acid damage on a failed save, or half as much damage on a successful one.\nSlowing Breath. The dragon exhales gas in a 90-foot cone. Each creature in that area must succeed on a DC 22 Constitution saving throw. On a failed save, the creature can't use reactions, its speed is halved, and it can't make more than one attack on its turn. In addition, the creature can use either an action or a bonus action on its turn, but not both. These effects last for 1 minute. The creature can repeat the saving throw at the end of each of its turns, ending the effect on itself with a successful save.\nChange Shape. The dragon magically polymorphs into a humanoid or beast that has a challenge rating no higher than its own, or back into its true form. It reverts to its true form if it dies. Any equipment it is wearing or carrying is absorbed or borne by the new form (the dragon's choice).\nIn a new form,",
  },
  { monster: "bandit-captain", kind: "text", list: "actions", entry: "Dagger", from: "Hit: 5 (1d4 + 4)", to: "Hit: 5 (1d4 + 3) piercing damage." },
  {
    monster: "behir",
    kind: "text",
    list: "actions",
    entry: "Swallow",
    from: "While swallowed, the target is blinded and restrained, While swallowed, the target is blinded and restrained, it has",
    to: "While swallowed, the target is blinded and restrained, it has",
  },
  {
    monster: "darkmantle",
    kind: "text",
    list: "actions",
    entry: "Darkness Aura",
    from: "(as if concentrating on a spell\nDarkvision",
    to: "(as if concentrating on a spell). Darkvision",
  },
  {
    monster: "doppelganger",
    kind: "text",
    list: "traits",
    entry: "Ambusher",
    from: "The doppelganger has advantage",
    to: "In the first round of a combat, the doppelganger has advantage",
  },
  // The end of Web was also at the end of Bite, in place of its own.
  {
    monster: "ettercap",
    kind: "text",
    list: "actions",
    entry: "Bite",
    from: "at the end of also ends if the webbing is destroyed. The webbing has AC 10, 5 hit points, vulnerability to fire damage, and immunity to bludgeoning, poison, and psychic damage.",
    to: "at the end of each of its turns, ending the effect on itself on a success.",
  },
  {
    monster: "flesh-golem",
    kind: "text",
    list: "traits",
    entry: "Berserk",
    from: "On each of its turns while berserk,",
    to: "Whenever the golem starts its turn with 40 hit points or fewer, roll a d6. On a 6, the golem goes berserk. On each of its turns while berserk,",
  },
  { monster: "giant-frog", kind: "text", list: "actions", entry: "Swallow", from: "against a or smaller target", to: "against a Small or smaller target" },
  { monster: "guard", kind: "text", list: "actions", entry: "Spear", from: "4 (1d6 + piercing damage", to: "4 (1d6 + 1) piercing damage" },
  { monster: "lich", kind: "text", list: "legendaryActions", entry: "Disrupt Life", from: "Each living creature", to: "Each non-undead creature" },
];

const SPLITS: MonsterCorrection[] = [
  { monster: "ancient-copper-dragon", kind: "split", list: "actions", entry: "Acid Breath", name: "Slowing Breath" },
  { monster: "ancient-copper-dragon", kind: "split", list: "actions", entry: "Slowing Breath", name: "Change Shape" },
  { monster: "barbed-devil", kind: "split", list: "traits", entry: "Barbed Hide", name: "Devil's Sight" },
  { monster: "dryad", kind: "split", list: "traits", entry: "Magic Resistance", name: "Speak with Beasts and Plants" },
  { monster: "giant-goat", kind: "split", list: "traits", entry: "Charge", name: "Sure-Footed" },
  { monster: "giant-owl", kind: "split", list: "traits", entry: "Flyby", name: "Keen Hearing and Sight" },
  { monster: "grimlock", kind: "split", list: "traits", entry: "Blind Senses", name: "Keen Hearing and Smell" },
  { monster: "imp", kind: "split", list: "traits", entry: "Shapechanger", name: "Devil's Sight" },
  { monster: "mule", kind: "split", list: "traits", entry: "Beast of Burden", name: "Sure-Footed" },
  { monster: "weretiger", kind: "split", list: "traits", entry: "Shapechanger", name: "Keen Hearing and Smell" },
  { monster: "werewolf", kind: "split", list: "traits", entry: "Shapechanger", name: "Keen Hearing and Smell" },
];

const ENTRIES: MonsterCorrection[] = [
  {
    monster: "black-bear",
    kind: "add",
    list: "actions",
    after: "Multiattack",
    entry: { name: "Bite", description: "Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) piercing damage." },
  },
  {
    monster: "black-bear",
    kind: "add",
    list: "actions",
    after: "Bite",
    entry: { name: "Claws", description: "Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) slashing damage." },
  },
  {
    monster: "young-black-dragon",
    kind: "add",
    list: "actions",
    after: "Claw",
    entry: {
      name: "Acid Breath",
      description:
        "The dragon exhales acid in a 30-foot line that is 5 feet wide. Each creature in that line must make a DC 14 Dexterity saving throw, taking 49 (11d8) acid damage on a failed save, or half as much damage on a successful one.",
      notes: "Recharge 5–6",
    },
  },
  // The trait of the cloud giant was on the next record.
  { monster: "frost-giant", kind: "remove", list: "traits", entry: "Keen Smell", description: KEEN_SMELL_GIANT },
  { monster: "cloud-giant", kind: "add", list: "traits", after: null, entry: { name: "Keen Smell", description: KEEN_SMELL_GIANT } },
  // A trait that was an action.
  { monster: "gynosphinx", kind: "remove", list: "actions", entry: "Magic Weapons", description: SPHINX_WEAPONS },
  { monster: "gynosphinx", kind: "add", list: "traits", after: "Inscrutable", entry: { name: "Magic Weapons", description: SPHINX_WEAPONS } },
];

const STRAY_PERIOD = ["dire-wolf", "giant-weasel", "jackal", "mastiff", "weasel", "winter-wolf", "wolf", "worg"];

const NAMES: MonsterCorrection[] = [
  ...STRAY_PERIOD.map(
    (monster): MonsterCorrection => ({ monster, kind: "rename", list: "traits", entry: "Keen Hearing and Smell.", to: "Keen Hearing and Smell" }),
  ),
  { monster: "vampire", kind: "notes", list: "actions", entry: "Children of the Night", from: "(1/Day)", to: "1/Day" },
];

/** The lines of the spell lists that run on in the line before (ORC-87): each frequency and each spell level starts a line. */
const SPELL_LINES: MonsterCorrection[] = [
  ["planetar", "Innate Spellcasting", "(self only) 3/day each:"],
  ["glabrezu", "Innate Spellcasting", "dispel magic 1/day each:"],
  ["unicorn", "Innate Spellcasting", "pass without trace 1/day each:"],
  ["mummy-lord", "Spellcasting", "dispel magic 4th level"],
  ["mummy-lord", "Spellcasting", "guardian of faith 5th level"],
  ["androsphinx", "Spellcasting", "freedom of movement 5th level"],
  ["androsphinx", "Spellcasting", "greater restoration 6th level"],
  ["archmage", "Spellcasting", "stoneskin* 5th level"],
  ["archmage", "Spellcasting", "wall of force 6th level"],
  ["archmage", "Spellcasting", "mind blank* 9th level"],
].map(([monster, entry, from]) => ({ monster, kind: "text", list: "traits", entry, from, to: from.replace(/ (?=\d)/, "\n") }));

export const MONSTER_CORRECTIONS: MonsterCorrection[] = [...VALUES, ...CUT_TEXTS, ...DAMAGED_TEXTS, ...SPELL_LINES, ...SPLITS, ...ENTRIES, ...NAMES];

function fail(correction: MonsterCorrection, reason: string): never {
  throw new Error(`srd51-monster-corrections: ${correction.monster} (${correction.kind}): ${reason}`);
}

function correctValue(record: MonsterRecord2014, correction: MonsterCorrection & { kind: "value" }): void {
  const path = correction.field.split(".");
  const last = path.pop() as string;
  let target = record as unknown as Record<string, unknown>;
  for (const step of path) target = target[step] as Record<string, unknown>;
  const found = JSON.stringify(target[last]);
  if (found !== JSON.stringify(correction.from)) fail(correction, `${correction.field} is ${found}, not ${JSON.stringify(correction.from)}`);
  if (correction.to === undefined) delete target[last];
  else target[last] = correction.to;
}

function entriesOf(record: MonsterRecord2014, correction: MonsterCorrection & { list: EntryList }): MonsterEntry2014[] {
  const entries = correction.list === "legendaryActions" ? record.legendaryActions?.actions : record[correction.list];
  return entries ?? fail(correction, `the record has no ${correction.list}`);
}

/** The index of the one entry with this name. */
function indexOf(entries: MonsterEntry2014[], name: string, correction: MonsterCorrection): number {
  const found = entries.filter((entry) => entry.name === name).length;
  if (found !== 1) fail(correction, `${found} entries have the name "${name}", not 1`);
  return entries.findIndex((entry) => entry.name === name);
}

function finishText(entries: MonsterEntry2014[], index: number, correction: MonsterCorrection & { kind: "finish" }): void {
  const entry = entries[index] as MonsterEntry2014;
  if (!entry.description.endsWith(correction.end)) fail(correction, `"${correction.entry}" does not end with "${correction.end}"`);
  entry.description += correction.rest;
  if (correction.absorbs === undefined) return;
  const next = entries[index + 1];
  if (next?.name !== correction.absorbs) fail(correction, `the entry after "${correction.entry}" is not "${correction.absorbs}"`);
  entry.description += ` ${next.description}`;
  entries.splice(index + 1, 1);
}

function splitEntry(entries: MonsterEntry2014[], index: number, correction: MonsterCorrection & { kind: "split" }): void {
  const entry = entries[index] as MonsterEntry2014;
  const parts = entry.description.split(new RegExp(`\\s${correction.name}\\. `));
  if (parts.length !== 2) fail(correction, `"${correction.entry}" does not have the text "${correction.name}." one time`);
  const [before, after] = parts as [string, string];
  entry.description = before;
  entries.splice(index + 1, 0, { name: correction.name, description: after });
}

function addEntry(entries: MonsterEntry2014[], correction: MonsterCorrection & { kind: "add" }): void {
  if (entries.some((entry) => entry.name === correction.entry.name)) fail(correction, `the source has "${correction.entry.name}" now`);
  const at = correction.after === null ? 0 : indexOf(entries, correction.after, correction) + 1;
  entries.splice(at, 0, { ...correction.entry });
}

function correctEntry(entries: MonsterEntry2014[], correction: Exclude<MonsterCorrection, { kind: "value" | "add" }>): void {
  const index = indexOf(entries, correction.entry, correction);
  const entry = entries[index] as MonsterEntry2014;
  switch (correction.kind) {
    case "text":
      // `to` can hold `from`, so a source that is already correct needs its own check.
      if (entry.description.split(correction.from).length !== 2 || (correction.to.includes(correction.from) && entry.description.includes(correction.to))) {
        fail(correction, `"${correction.entry}" does not have the wrong text "${correction.from}" one time`);
      }
      entry.description = entry.description.replace(correction.from, () => correction.to);
      return;
    case "finish":
      finishText(entries, index, correction);
      return;
    case "split":
      splitEntry(entries, index, correction);
      return;
    case "rename":
      entry.name = correction.to;
      return;
    case "notes":
      if (entry.notes !== correction.from) fail(correction, `the notes of "${correction.entry}" are "${entry.notes}", not "${correction.from}"`);
      entry.notes = correction.to;
      return;
    case "remove":
      if (entry.description !== correction.description) fail(correction, `"${correction.entry}" has another text`);
      entries.splice(index, 1);
  }
}

/** Gives corrected copies of the records. Throws when a correction does not match its record. */
export function correctMonsters(monsters: readonly MonsterRecord2014[], corrections = MONSTER_CORRECTIONS): MonsterRecord2014[] {
  const corrected = structuredClone(monsters) as MonsterRecord2014[];
  const byKey = new Map(corrected.map((record) => [record.key, record]));
  for (const correction of corrections) {
    const record = byKey.get(correction.monster) ?? fail(correction, "no monster has this key");
    if (correction.kind === "value") correctValue(record, correction);
    else if (correction.kind === "add") addEntry(entriesOf(record, correction), correction);
    else correctEntry(entriesOf(record, correction), correction);
  }
  // A record with no traits has no `traits` list.
  for (const record of corrected) if (record.traits?.length === 0) delete record.traits;
  return corrected;
}
