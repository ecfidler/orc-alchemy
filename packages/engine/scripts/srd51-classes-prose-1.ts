// Offline SRD 5.1 class and subclass prose (Barbarian, Bard, Cleric) for packages/engine/content/srd51.json (ORC-240).

import { spellSlotColumns } from "./srd51-classes-helpers.ts";
import type { Srd51ClassProse, Srd51SubclassProse } from "./srd51-classes-prose.ts";

export const SRD51_CLASS_PROSE_1: Readonly<Record<string, Srd51ClassProse>> = {
  barbarian: {
    key: "barbarian",
    name: "Barbarian",
    description:
      "A fierce warrior of primitive background who can enter a battle rage, drawing on primal ferocity, resilience, and unarmored toughness in combat.",
    facts: {
      hitDie: "d12",
      hitPointsAtLevel1: "12 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Strength, Constitution",
      armorAndWeapons: "**Armor:** Light armor, medium armor, [[armor:shield|shields]]\n\n**Weapons:** Simple weapons, martial weapons\n\n**Tools:** None",
      skills: "Choose two from Animal Handling, Athletics, Intimidation, Nature, Perception, and Survival",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a [[weapons:greataxe|greataxe]] or (b) any martial melee weapon\n- (a) two [[weapons:handaxe|handaxes]] or (b) any simple weapon\n- An [[gear:explorers-pack|explorer’s pack]] and four [[weapons:javelin|javelins]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features", "Rages", "Rage Damage"],
      rows: [
        ["1st", "+2", "Rage, Unarmored Defense", "2", "+2"],
        ["2nd", "+2", "Reckless Attack, Danger Sense", "2", "+2"],
        ["3rd", "+2", "Primal Path", "3", "+2"],
        ["4th", "+2", "Ability Score Improvement", "3", "+2"],
        ["5th", "+3", "Extra Attack, Fast Movement", "3", "+2"],
        ["6th", "+3", "Path feature", "4", "+2"],
        ["7th", "+3", "Feral Instinct", "4", "+2"],
        ["8th", "+3", "Ability Score Improvement", "4", "+2"],
        ["9th", "+4", "Brutal Critical (1 die)", "4", "+3"],
        ["10th", "+4", "Path feature", "4", "+3"],
        ["11th", "+4", "Relentless Rage", "4", "+3"],
        ["12th", "+4", "Ability Score Improvement", "5", "+3"],
        ["13th", "+5", "Brutal Critical (2 dice)", "5", "+3"],
        ["14th", "+5", "Path feature", "5", "+3"],
        ["15th", "+5", "Persistent Rage", "5", "+3"],
        ["16th", "+5", "Ability Score Improvement", "5", "+4"],
        ["17th", "+6", "Brutal Critical (3 dice)", "6", "+4"],
        ["18th", "+6", "Indomitable Might", "6", "+4"],
        ["19th", "+6", "Ability Score Improvement", "6", "+4"],
        ["20th", "+6", "Primal Champion", "Unlimited", "+4"],
      ],
    },
    subclassTitle: "Primal Path",
    subclassesText: "",
    features: [
      {
        name: "Rage",
        level: 1,
        text: "In battle, you fight with primal ferocity. On your turn, you can enter a rage as a bonus action.\n\nWhile raging, you gain the following benefits if you aren’t wearing heavy armor:\n\n- You have advantage on Strength checks and Strength saving throws.\n- When you make a melee weapon attack using Strength, you gain a bonus to the damage roll that increases as you gain levels as a barbarian, as shown in the Rage Damage column of the Barbarian table.\n- You have resistance to bludgeoning, piercing, and slashing damage.\n\nIf you are able to cast spells, you can’t cast them or concentrate on them while raging.\n\nYour rage lasts for 1 minute. It ends early if you are knocked unconscious or if your turn ends and you haven’t attacked a hostile creature since your last turn or taken damage since then. You can also end your rage on your turn as a bonus action.\n\nOnce you have raged the number of times shown for your barbarian level in the Rages column of the Barbarian table, you must finish a long rest before you can rage again.",
      },
      {
        name: "Unarmored Defense",
        level: 1,
        text: "While you are not wearing any armor, your Armor Class equals 10 + your Dexterity modifier + your Constitution modifier. You can use a [[armor:shield|shield]] and still gain this benefit.",
      },
      {
        name: "Reckless Attack",
        level: 2,
        text: "Starting at 2nd level, you can throw aside all concern for defense to attack with fierce desperation. When you make your first attack on your turn, you can decide to attack recklessly. Doing so gives you advantage on melee weapon attack rolls using Strength during this turn, but attack rolls against you have advantage until your next turn.",
      },
      {
        name: "Danger Sense",
        level: 2,
        text: "At 2nd level, you gain an uncanny sense of when things nearby aren’t as they should be, giving you an edge when you dodge away from danger.\n\nYou have advantage on Dexterity saving throws against effects that you can see, such as traps and spells. To gain this benefit, you can’t be blinded, deafened, or incapacitated.",
      },
      {
        name: "Primal Path",
        level: 3,
        text: "At 3rd level, you choose a path that shapes the nature of your rage. Choose the [[subclasses:path-of-the-berserker|Path of the Berserker]] or the Path of the Totem Warrior, both detailed at the end of the class description. Your choice grants you features at 3rd level and again at 6th, 10th, and 14th levels.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Extra Attack",
        level: 5,
        text: "Beginning at 5th level, you can attack twice, instead of once, whenever you take the Attack action on your turn.",
      },
      {
        name: "Fast Movement",
        level: 5,
        text: "Starting at 5th level, your speed increases by 10 feet while you aren’t wearing heavy armor.",
      },
      {
        name: "Feral Instinct",
        level: 7,
        text: "By 7th level, your instincts are so honed that you have advantage on initiative rolls.\n\nAdditionally, if you are surprised at the beginning of combat and aren’t incapacitated, you can act normally on your first turn, but only if you enter your rage before doing anything else on that turn.",
      },
      {
        name: "Brutal Critical",
        level: 9,
        text: "Beginning at 9th level, you can roll one additional weapon damage die when determining the extra damage for a critical hit with a melee attack.\n\nThis increases to two additional dice at 13th level and three additional dice at 17th level.",
      },
      {
        name: "Relentless Rage",
        level: 11,
        text: "Starting at 11th level, your rage can keep you fighting despite grievous wounds. If you drop to 0 hit points while you’re raging and don’t die outright, you can make a DC 10 Constitution saving throw. If you succeed, you drop to 1 hit point instead.\n\nEach time you use this feature after the first, the DC increases by 5. When you finish a short or long rest, the DC resets to 10.",
      },
      {
        name: "Persistent Rage",
        level: 15,
        text: "Beginning at 15th level, your rage is so fierce that it ends early only if you fall unconscious or if you choose to end it.",
      },
      {
        name: "Indomitable Might",
        level: 18,
        text: "Beginning at 18th level, if your total for a Strength check is less than your Strength score, you can use that score in place of the total.",
      },
      {
        name: "Primal Champion",
        level: 20,
        text: "At 20th level, you embody the power of the wilds. Your Strength and Constitution scores increase by 4. Your maximum for those scores is now 24.",
      },
    ],
  },
  bard: {
    key: "bard",
    name: "Bard",
    description:
      "An inspiring magician whose power echoes the music of creation, weaving arcane spells, lore, and Bardic Inspiration to bolster allies and confound foes.",
    facts: {
      hitDie: "d8",
      hitPointsAtLevel1: "8 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Dexterity, Charisma",
      armorAndWeapons:
        "**Armor:** Light armor\n\n**Weapons:** Simple weapons, [[weapons:crossbow-hand|hand crossbows]], [[weapons:longsword|longswords]], [[weapons:rapier|rapiers]], [[weapons:shortsword|shortswords]]\n\n**Tools:** Three musical instruments of your choice",
      skills: "Choose any three",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a [[weapons:rapier|rapier]], (b) a [[weapons:longsword|longsword]], or (c) any simple weapon\n- (a) a [[gear:diplomats-pack|diplomat’s pack]] or (b) an [[gear:entertainers-pack|entertainer’s pack]]\n- (a) a [[gear:lute|lute]] or (b) any other musical instrument\n- [[armor:leather|Leather armor]] and a [[weapons:dagger|dagger]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features", "Cantrips Known", "Spells Known", ...spellSlotColumns(9)],
      rows: [
        ["1st", "+2", "Spellcasting, Bardic Inspiration (d6)", "2", "4", "2", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["2nd", "+2", "Jack of All Trades, Song of Rest (d6)", "2", "5", "3", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["3rd", "+2", "Bard College, Expertise", "2", "6", "4", "2", "—", "—", "—", "—", "—", "—", "—"],
        ["4th", "+2", "Ability Score Improvement", "3", "7", "4", "3", "—", "—", "—", "—", "—", "—", "—"],
        ["5th", "+3", "Bardic Inspiration (d8), Font of Inspiration", "3", "8", "4", "3", "2", "—", "—", "—", "—", "—", "—"],
        ["6th", "+3", "Countercharm, Bard College feature", "3", "9", "4", "3", "3", "—", "—", "—", "—", "—", "—"],
        ["7th", "+3", "—", "3", "10", "4", "3", "3", "1", "—", "—", "—", "—", "—"],
        ["8th", "+3", "Ability Score Improvement", "3", "11", "4", "3", "3", "2", "—", "—", "—", "—", "—"],
        ["9th", "+4", "Song of Rest (d8)", "3", "12", "4", "3", "3", "3", "1", "—", "—", "—", "—"],
        ["10th", "+4", "Bardic Inspiration (d10), Expertise, Magical Secrets", "4", "14", "4", "3", "3", "3", "2", "—", "—", "—", "—"],
        ["11th", "+4", "—", "4", "15", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["12th", "+4", "Ability Score Improvement", "4", "15", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["13th", "+5", "Song of Rest (d10)", "4", "16", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["14th", "+5", "Magical Secrets, Bard College feature", "4", "18", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["15th", "+5", "Bardic Inspiration (d12)", "4", "19", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["16th", "+5", "Ability Score Improvement", "4", "19", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["17th", "+6", "Song of Rest (d12)", "4", "20", "4", "3", "3", "3", "2", "1", "1", "1", "1"],
        ["18th", "+6", "Magical Secrets", "4", "22", "4", "3", "3", "3", "3", "1", "1", "1", "1"],
        ["19th", "+6", "Ability Score Improvement", "4", "22", "4", "3", "3", "3", "3", "2", "1", "1", "1"],
        ["20th", "+6", "Superior Inspiration", "4", "22", "4", "3", "3", "3", "3", "2", "2", "1", "1"],
      ],
    },
    subclassTitle: "Bard College",
    subclassesText: "",
    features: [
      {
        name: "Spellcasting",
        level: 1,
        text: "You have learned to untangle and reshape the fabric of reality in harmony with your wishes and music. Your spells are part of your vast repertoire, magic that you can tune to different situations.\n\n### Cantrips\n\nYou know two cantrips of your choice from the bard spell list. You learn additional bard cantrips of your choice at higher levels, as shown in the Cantrips Known column of the Bard table.\n\n### Spell Slots\n\nThe Bard table shows how many spell slots you have to cast your spells of 1st level and higher. To cast one of these spells, you must expend a slot of the spell’s level or higher. You regain all expended spell slots when you finish a long rest.\n\nFor example, if you know the 1st-level spell _[[spells:cure-wounds|cure wounds]]_ and have a 1st-level and a 2nd-level spell slot available, you can cast _[[spells:cure-wounds|cure wounds]]_ using either slot.\n\n### Spells Known of 1st Level and Higher\n\nYou know four 1st-level spells of your choice from the bard spell list.\n\nThe Spells Known column of the Bard table shows when you learn more bard spells of your choice. Each of these spells must be of a level for which you have spell slots, as shown on the table. For instance, when you reach 3rd level in this class, you can learn one new spell of 1st or 2nd level.\n\nAdditionally, when you gain a level in this class, you can choose one of the bard spells you know and replace it with another spell from the bard spell list, which also must be of a level for which you have spell slots.\n\n### Spellcasting Ability\n\nCharisma is your spellcasting ability for your bard spells. Your magic comes from the heart and soul you pour into the performance of your music or oration. You use your Charisma whenever a spell refers to your spellcasting ability. In addition, you use your Charisma modifier when setting the saving throw DC for a bard spell you cast and when making an attack roll with one.\n\n**Spell save DC =** 8 + your proficiency bonus + your Charisma modifier\n\n**Spell attack modifier =** your proficiency bonus + your Charisma modifier\n\n### Ritual Casting\n\nYou can cast any bard spell you know as a ritual if that spell has the ritual tag.\n\n### Spellcasting Focus\n\nYou can use a musical instrument (see “Equipment”) as a spellcasting focus for your bard spells.",
      },
      {
        name: "Bardic Inspiration",
        level: 1,
        text: "You can inspire others through stirring words or music. To do so, you use a bonus action on your turn to choose one creature other than yourself within 60 feet of you who can hear you. That creature gains one Bardic Inspiration die, a d6.\n\nOnce within the next 10 minutes, the creature can roll the die and add the number rolled to one ability check, attack roll, or saving throw it makes. The creature can wait until after it rolls the d20 before deciding to use the Bardic Inspiration die, but must decide before the GM says whether the roll succeeds or fails. Once the Bardic Inspiration die is rolled, it is lost. A creature can have only one Bardic Inspiration die at a time.\n\nYou can use this feature a number of times equal to your Charisma modifier (a minimum of once). You regain any expended uses when you finish a long rest.\n\nYour Bardic Inspiration die changes when you reach certain levels in this class. The die becomes a d8 at 5th level, a d10 at 10th level, and a d12 at 15th level.",
      },
      {
        name: "Jack of All Trades",
        level: 2,
        text: "Starting at 2nd level, you can add half your proficiency bonus, rounded down, to any ability check you make that doesn’t already include your proficiency bonus.",
      },
      {
        name: "Song of Rest",
        level: 2,
        text: "Beginning at 2nd level, you can use soothing music or oration to help revitalize your wounded allies during a short rest. If you or any friendly creatures who can hear your performance regain hit points at the end of the short rest by spending one or more Hit Dice, each of those creatures regains an extra 1d6 hit points.\n\nThe extra hit points increase when you reach certain levels in this class: to 1d8 at 9th level, to 1d10 at 13th level, and to 1d12 at 17th level.",
      },
      {
        name: "Bard College",
        level: 3,
        text: "At 3rd level, you delve into the advanced techniques of a bard college of your choice, such as the [[subclasses:college-of-lore|College of Lore]]. Your choice grants you features at 3rd level and again at 6th and 14th level.",
      },
      {
        name: "Expertise",
        level: 3,
        text: "At 3rd level, choose two of your skill proficiencies. Your proficiency bonus is doubled for any ability check you make that uses either of the chosen proficiencies.\n\nAt 10th level, you can choose another two skill proficiencies to gain this benefit.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Font of Inspiration",
        level: 5,
        text: "Beginning when you reach 5th level, you regain all of your expended uses of Bardic Inspiration when you finish a short or long rest.",
      },
      {
        name: "Countercharm",
        level: 6,
        text: "At 6th level, you gain the ability to use musical notes or words of power to disrupt mind-influencing effects. As an action, you can start a performance that lasts until the end of your next turn. During that time, you and any friendly creatures within 30 feet of you have advantage on saving throws against being frightened or charmed. A creature must be able to hear you to gain this benefit. The performance ends early if you are incapacitated or silenced or if you voluntarily end it (no action required).",
      },
      {
        name: "Magical Secrets",
        level: 10,
        text: "By 10th level, you have plundered magical knowledge from a wide spectrum of disciplines. Choose two spells from any class, including this one. A spell you choose must be of a level you can cast, as shown on the Bard table, or a cantrip.\n\nThe chosen spells count as bard spells for you and are included in the number in the Spells Known column of the Bard table.\n\nYou learn two additional spells from any class at 14th level and again at 18th level.",
      },
      {
        name: "Superior Inspiration",
        level: 20,
        text: "At 20th level, when you roll initiative and have no uses of Bardic Inspiration left, you regain one use.",
      },
    ],
  },
  cleric: {
    key: "cleric",
    name: "Cleric",
    description: "A priestly champion who wields divine magic in service of a higher power, channeling healing, radiant might, and protective blessings.",
    facts: {
      hitDie: "d8",
      hitPointsAtLevel1: "8 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Wisdom, Charisma",
      armorAndWeapons: "**Armor:** Light armor, medium armor, [[armor:shield|shields]]\n\n**Weapons:** Simple weapons\n\n**Tools:** None",
      skills: "Choose two from History, Insight, Medicine, Persuasion, and Religion",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a [[weapons:mace|mace]] or (b) a [[weapons:warhammer|warhammer]] (if proficient)\n- (a) [[armor:scale-mail|scale mail]], (b) [[armor:leather|leather armor]], or (c) [[armor:chain-mail|chain mail]] (if proficient)\n- (a) a [[weapons:crossbow-light|light crossbow]] and 20 [[gear:crossbow-bolt|bolts]] or (b) any simple weapon\n- (a) a [[gear:priests-pack|priest’s pack]] or (b) an [[gear:explorers-pack|explorer’s pack]]\n- A [[armor:shield|shield]] and a [[gear:holy-symbol|holy symbol]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features", "Cantrips Known", ...spellSlotColumns(9)],
      rows: [
        ["1st", "+2", "Spellcasting, Divine Domain", "3", "2", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["2nd", "+2", "Channel Divinity (1/rest), Divine Domain feature", "3", "3", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["3rd", "+2", "—", "3", "4", "2", "—", "—", "—", "—", "—", "—", "—"],
        ["4th", "+2", "Ability Score Improvement", "4", "4", "3", "—", "—", "—", "—", "—", "—", "—"],
        ["5th", "+3", "Destroy Undead (CR 1/2)", "4", "4", "3", "2", "—", "—", "—", "—", "—", "—"],
        ["6th", "+3", "Channel Divinity (2/rest), Divine Domain feature", "4", "4", "3", "3", "—", "—", "—", "—", "—", "—"],
        ["7th", "+3", "—", "4", "4", "3", "3", "1", "—", "—", "—", "—", "—"],
        ["8th", "+3", "Ability Score Improvement, Destroy Undead (CR 1), Divine Domain feature", "4", "4", "3", "3", "2", "—", "—", "—", "—", "—"],
        ["9th", "+4", "—", "4", "4", "3", "3", "3", "1", "—", "—", "—", "—"],
        ["10th", "+4", "Divine Intervention", "5", "4", "3", "3", "3", "2", "—", "—", "—", "—"],
        ["11th", "+4", "Destroy Undead (CR 2)", "5", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["12th", "+4", "Ability Score Improvement", "5", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["13th", "+5", "—", "5", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["14th", "+5", "Destroy Undead (CR 3)", "5", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["15th", "+5", "—", "5", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["16th", "+5", "Ability Score Improvement", "5", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["17th", "+6", "Destroy Undead (CR 4), Divine Domain feature", "5", "4", "3", "3", "3", "2", "1", "1", "1", "1"],
        ["18th", "+6", "Channel Divinity (3/rest)", "5", "4", "3", "3", "3", "3", "1", "1", "1", "1"],
        ["19th", "+6", "Ability Score Improvement", "5", "4", "3", "3", "3", "3", "2", "1", "1", "1"],
        ["20th", "+6", "Divine Intervention improvement", "5", "4", "3", "3", "3", "3", "2", "2", "1", "1"],
      ],
    },
    subclassTitle: "Divine Domain",
    subclassesText: "",
    features: [
      {
        name: "Spellcasting",
        level: 1,
        text: "As a conduit for divine power, you can cast cleric spells.\n\n### Cantrips\n\nAt 1st level, you know three cantrips of your choice from the cleric spell list. You learn additional cleric cantrips of your choice at higher levels, as shown in the Cantrips Known column of the Cleric table.\n\n### Preparing and Casting Spells\n\nThe Cleric table shows how many spell slots you have to cast your spells of 1st level and higher. To cast one of these spells, you must expend a slot of the spell’s level or higher. You regain all expended spell slots when you finish a long rest.\n\nYou prepare the list of cleric spells that are available for you to cast, choosing from the cleric spell list. When you do so, choose a number of cleric spells equal to your Wisdom modifier + your cleric level (minimum of one spell). The spells must be of a level for which you have spell slots.\n\nFor example, if you are a 3rd-level cleric, you have four 1st-level and two 2nd-level spell slots. With a Wisdom of 16, your list of prepared spells can include six spells of 1st or 2nd level, in any combination. If you prepare the 1st-level spell _[[spells:cure-wounds|cure wounds]]_, you can cast it using a 1st-level or 2nd-level slot. Casting the spell doesn’t remove it from your list of prepared spells.\n\nYou can change your list of prepared spells when you finish a long rest. Preparing a new list of cleric spells requires time spent in prayer and meditation: at least 1 minute per spell level for each spell on your list.\n\n### Spellcasting Ability\n\nWisdom is your spellcasting ability for your cleric spells. The power of your spells comes from your devotion to your deity. You use your Wisdom whenever a cleric spell refers to your spellcasting ability. In addition, you use your Wisdom modifier when setting the saving throw DC for a cleric spell you cast and when making an attack roll with one.\n\n**Spell save DC =** 8 + your proficiency bonus + your Wisdom modifier\n\n**Spell attack modifier =** your proficiency bonus + your Wisdom modifier\n\n### Ritual Casting\n\nYou can cast a cleric spell as a ritual if that spell has the ritual tag and you have the spell prepared.\n\n### Spellcasting Focus\n\nYou can use a [[gear:holy-symbol|holy symbol]] (see “Equipment”) as a spellcasting focus for your cleric spells.",
      },
      {
        name: "Divine Domain",
        level: 1,
        text: "Choose one domain related to your deity, such as [[subclasses:life-domain|Life]]. Each domain is detailed at the end of the class description, and each one provides examples of gods associated with it. Your choice grants you domain spells and other features when you choose it at 1st level. It also grants you additional ways to use Channel Divinity when you gain that feature at 2nd level, and additional benefits at 6th, 8th, and 17th levels.\n\n### Domain Spells\n\nEach domain has a list of spells—its domain spells—that you gain at the cleric levels noted in the domain description. Once you gain a domain spell, you always have it prepared, and it doesn’t count against the number of spells you can prepare each day.\n\nIf you have a domain spell that doesn’t appear on the cleric spell list, the spell is nonetheless a cleric spell for you.",
      },
      {
        name: "Channel Divinity",
        level: 2,
        text: "At 2nd level, you gain the ability to channel divine energy directly from your deity, using that energy to fuel magical effects. You start with two such effects: Turn Undead and an effect determined by your domain. Some domains grant you additional effects as you advance in levels, as noted in the domain description.\n\nWhen you use your Channel Divinity, you choose which effect to create. You must then finish a short or long rest to use your Channel Divinity again.\n\nSome Channel Divinity effects require saving throws. When you use such an effect from this class, the DC equals your cleric spell save DC.\n\nBeginning at 6th level, you can use your Channel Divinity twice between rests, and beginning at 18th level, you can use it three times between rests. When you finish a short or long rest, you regain your expended uses.\n\n### Channel Divinity: Turn Undead\n\nAs an action, you present your [[gear:holy-symbol|holy symbol]] and speak a prayer censuring the undead. Each undead that can see or hear you within 30 feet of you must make a Wisdom saving throw. If the creature fails its saving throw, it is turned for 1 minute or until it takes any damage.\n\nA turned creature must spend its turns trying to move as far away from you as it can, and it can’t willingly move to a space within 30 feet of you. It also can’t take reactions. For its action, it can use only the Dash action or try to escape from an effect that prevents it from moving. If there’s nowhere to move, the creature can use the Dodge action.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Destroy Undead",
        level: 5,
        text: "Starting at 5th level, when an undead fails its saving throw against your Turn Undead feature, the creature is instantly destroyed if its challenge rating is at or below a certain threshold, as shown in the Destroy Undead table.\n\n### Destroy Undead\n\n| Cleric Level | Destroys Undead of CR . . . |\n| --- | --- |\n| 5th | 1/2 or lower |\n| 8th | 1 or lower |\n| 11th | 2 or lower |\n| 14th | 3 or lower |\n| 17th | 4 or lower |",
      },
      {
        name: "Divine Intervention",
        level: 10,
        text: "Beginning at 10th level, you can call on your deity to intervene on your behalf when your need is great.\n\nImploring your deity’s aid requires you to use your action. Describe the assistance you seek, and roll percentile dice. If you roll a number equal to or lower than your cleric level, your deity intervenes. The GM chooses the nature of the intervention; the effect of any cleric spell or cleric domain spell would be appropriate.\n\nIf your deity intervenes, you can’t use this feature again for 7 days. Otherwise, you can use it again after you finish a long rest.\n\nAt 20th level, your call for intervention succeeds automatically, no roll required.",
      },
    ],
  },
};

export const SRD51_SUBCLASS_PROSE_1: Readonly<Record<string, Srd51SubclassProse>> = {
  "path-of-the-berserker": {
    key: "path-of-the-berserker",
    classKey: "barbarian",
    name: "Path of the Berserker",
    description:
      "For some barbarians, rage is a means to an end—that end being violence. The Path of the Berserker is a path of untrammeled fury, slick with blood. As you enter the berserker’s rage, you thrill in the chaos of battle, heedless of your own health or well-being.",
    features: [
      {
        name: "Frenzy",
        level: 3,
        text: "Starting when you choose this path at 3rd level, you can go into a frenzy when you rage. If you do so, for the duration of your rage you can make a single melee weapon attack as a bonus action on each of your turns after this one. When your rage ends, you suffer one level of exhaustion (as described in appendix PH-A).",
      },
      {
        name: "Mindless Rage",
        level: 6,
        text: "Beginning at 6th level, you can’t be charmed or frightened while raging. If you are charmed or frightened when you enter your rage, the effect is suspended for the duration of the rage.",
      },
      {
        name: "Intimidating Presence",
        level: 10,
        text: "Beginning at 10th level, you can use your action to frighten someone with your menacing presence. When you do so, choose one creature that you can see within 30 feet of you. If the creature can see or hear you, it must succeed on a Wisdom saving throw (DC equal to 8 + your proficiency bonus + your Charisma modifier) or be frightened of you until the end of your next turn. On subsequent turns, you can use your action to extend the duration of this effect on the frightened creature until the end of your next turn. This effect ends if the creature ends its turn out of line of sight or more than 60 feet away from you.\n\nIf the creature succeeds on its saving throw, you can’t use this feature on that creature again for 24 hours.",
      },
      {
        name: "Retaliation",
        level: 14,
        text: "Starting at 14th level, when you take damage from a creature that is within 5 feet of you, you can use your reaction to make a melee weapon attack against that creature.",
      },
    ],
  },
  "college-of-lore": {
    key: "college-of-lore",
    classKey: "bard",
    name: "College of Lore",
    description:
      "Bards of the College of Lore know something about most things, collecting bits of knowledge from sources as diverse as scholarly tomes and peasant tales. Whether singing folk ballads in taverns or elaborate compositions in royal courts, these bards use their gifts to hold audiences spellbound. When the applause dies down, the audience members might find themselves questioning everything they held to be true, from their faith in the priesthood of the local temple to their loyalty to the king.\n\nThe loyalty of these bards lies in the pursuit of beauty and truth, not in fealty to a monarch or following the tenets of a deity. A noble who keeps such a bard as a herald or advisor knows that the bard would rather be honest than politic.\n\nThe college’s members gather in libraries and sometimes in actual colleges, complete with classrooms and dormitories, to share their lore with one another. They also meet at festivals or affairs of state, where they can expose corruption, unravel lies, and poke fun at self-important figures of authority.",
    features: [
      {
        name: "Bonus Proficiencies",
        level: 3,
        text: "When you join the College of Lore at 3rd level, you gain proficiency with three skills of your choice.",
      },
      {
        name: "Cutting Words",
        level: 3,
        text: "Also at 3rd level, you learn how to use your wit to distract, confuse, and otherwise sap the confidence and competence of others. When a creature that you can see within 60 feet of you makes an attack roll, an ability check, or a damage roll, you can use your reaction to expend one of your uses of Bardic Inspiration, rolling a Bardic Inspiration die and subtracting the number rolled from the creature’s roll. You can choose to use this feature after the creature makes its roll, but before the GM determines whether the attack roll or ability check succeeds or fails, or before the creature deals its damage. The creature is immune if it can’t hear you or if it’s immune to being charmed.",
      },
      {
        name: "Additional Magical Secrets",
        level: 6,
        text: "At 6th level, you learn two spells of your choice from any class. A spell you choose must be of a level you can cast, as shown on the Bard table, or a cantrip. The chosen spells count as bard spells for you but don’t count against the number of bard spells you know.",
      },
      {
        name: "Peerless Skill",
        level: 14,
        text: "Starting at 14th level, when you make an ability check, you can expend one use of Bardic Inspiration. Roll a Bardic Inspiration die and add the number rolled to your ability check. You can choose to do so after you roll the die for the ability check, but before the GM tells you whether you succeed or fail.",
      },
    ],
  },
  "life-domain": {
    key: "life-domain",
    classKey: "cleric",
    name: "Life Domain",
    description:
      "The Life domain focuses on the vibrant positive energy—one of the fundamental forces of the universe—that sustains all life. The gods of life promote vitality and health through healing the sick and wounded, caring for those in need, and driving away the forces of death and undeath. Almost any non-evil deity can claim influence over this domain, particularly agricultural deities (such as Chauntea, Arawai, and Demeter), sun gods (such as Lathander, Pelor, and Re-Horakhty), gods of healing or endurance (such as Ilmater, Mishakal, Apollo, and Diancecht), and gods of home and community (such as Hestia, Hathor, and Boldrei).\n\n### Life Domain Spells\n\n| Cleric Level | Spells |\n| --- | --- |\n| 1st | _[[spells:bless|bless]]_, _[[spells:cure-wounds|cure wounds]]_ |\n| 3rd | _[[spells:lesser-restoration|lesser restoration]]_, _[[spells:spiritual-weapon|spiritual weapon]]_ |\n| 5th | _[[spells:beacon-of-hope|beacon of hope]]_, _[[spells:revivify|revivify]]_ |\n| 7th | _[[spells:death-ward|death ward]]_, _[[spells:guardian-of-faith|guardian of faith]]_ |\n| 9th | _[[spells:mass-cure-wounds|mass cure wounds]]_, _[[spells:raise-dead|raise dead]]_ |",
    features: [
      {
        name: "Bonus Proficiency",
        level: 1,
        text: "When you choose this domain at 1st level, you gain proficiency with heavy armor.",
      },
      {
        name: "Disciple of Life",
        level: 1,
        text: "Also starting at 1st level, your healing spells are more effective. Whenever you use a spell of 1st level or higher to restore hit points to a creature, the creature regains additional hit points equal to 2 + the spell’s level.",
      },
      {
        name: "Channel Divinity: Preserve Life",
        level: 2,
        text: "Starting at 2nd level, you can use your Channel Divinity to heal the badly injured.\n\nAs an action, you present your [[gear:holy-symbol|holy symbol]] and evoke healing energy that can restore a number of hit points equal to five times your cleric level. Choose any creatures within 30 feet of you, and divide those hit points among them. This feature can restore a creature to no more than half of its hit point maximum. You can’t use this feature on an undead or a construct.",
      },
      {
        name: "Blessed Healer",
        level: 6,
        text: "Beginning at 6th level, the healing spells you cast on others heal you as well. When you cast a spell of 1st level or higher that restores hit points to a creature other than you, you regain hit points equal to 2 + the spell’s level.",
      },
      {
        name: "Divine Strike",
        level: 8,
        text: "At 8th level, you gain the ability to infuse your weapon strikes with divine energy. Once on each of your turns when you hit a creature with a weapon attack, you can cause the attack to deal an extra 1d8 radiant damage to the target. When you reach 14th level, the extra damage increases to 2d8.",
      },
      {
        name: "Supreme Healing",
        level: 17,
        text: "Starting at 17th level, when you would normally roll one or more dice to restore hit points with a spell, you instead use the highest number possible for each die. For example, instead of restoring 2d6 hit points to a creature, you restore 12.",
      },
    ],
  },
};
