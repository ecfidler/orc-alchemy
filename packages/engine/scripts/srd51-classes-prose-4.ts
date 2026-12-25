// Offline SRD 5.1 class and subclass prose (Sorcerer, Warlock, Wizard) for packages/engine/content/srd51.json (ORC-240).

import { spellSlotColumns } from "./srd51-classes-helpers.ts";
import type { Srd51ClassProse, Srd51SubclassProse } from "./srd51-classes-prose.ts";

export const SRD51_CLASS_PROSE_4: Readonly<Record<string, Srd51ClassProse>> = {
  sorcerer: {
    key: "sorcerer",
    name: "Sorcerer",
    description: "A spellcaster who draws on inherent magic from a gift or bloodline, shaping arcane spells through Sorcery Points and Metamagic.",
    facts: {
      hitDie: "d6",
      hitPointsAtLevel1: "6 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Constitution, Charisma",
      armorAndWeapons:
        "**Armor:** None\n\n**Weapons:** [[weapons:dagger|Daggers]], [[weapons:dart|darts]], [[weapons:sling|slings]], [[weapons:quarterstaff|quarterstaffs]], [[weapons:crossbow-light|light crossbows]]\n\n**Tools:** None",
      skills: "Choose two from Arcana, Deception, Insight, Intimidation, Persuasion, and Religion",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a [[weapons:crossbow-light|light crossbow]] and 20 [[gear:crossbow-bolt|bolts]] or (b) any simple weapon\n- (a) a [[gear:component-pouch|component pouch]] or (b) an arcane focus\n- (a) a [[gear:dungeoneers-pack|dungeoneer’s pack]] or (b) an [[gear:explorers-pack|explorer’s pack]]\n- Two [[weapons:dagger|daggers]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Sorcery Points", "Features", "Cantrips Known", "Spells Known", ...spellSlotColumns(9)],
      rows: [
        ["1st", "+2", "—", "Spellcasting, Sorcerous Origin", "4", "2", "2", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["2nd", "+2", "2", "Font of Magic", "4", "3", "3", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["3rd", "+2", "3", "Metamagic", "4", "4", "4", "2", "—", "—", "—", "—", "—", "—", "—"],
        ["4th", "+2", "4", "Ability Score Improvement", "5", "5", "4", "3", "—", "—", "—", "—", "—", "—", "—"],
        ["5th", "+3", "5", "—", "5", "6", "4", "3", "2", "—", "—", "—", "—", "—", "—"],
        ["6th", "+3", "6", "Sorcerous Origin feature", "5", "7", "4", "3", "3", "—", "—", "—", "—", "—", "—"],
        ["7th", "+3", "7", "—", "5", "8", "4", "3", "3", "1", "—", "—", "—", "—", "—"],
        ["8th", "+3", "8", "Ability Score Improvement", "5", "9", "4", "3", "3", "2", "—", "—", "—", "—", "—"],
        ["9th", "+4", "9", "—", "5", "10", "4", "3", "3", "3", "1", "—", "—", "—", "—"],
        ["10th", "+4", "10", "Metamagic", "6", "11", "4", "3", "3", "3", "2", "—", "—", "—", "—"],
        ["11th", "+4", "11", "—", "6", "12", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["12th", "+4", "12", "Ability Score Improvement", "6", "12", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["13th", "+5", "13", "—", "6", "13", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["14th", "+5", "14", "Sorcerous Origin feature", "6", "13", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["15th", "+5", "15", "—", "6", "14", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["16th", "+5", "16", "Ability Score Improvement", "6", "14", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["17th", "+6", "17", "Metamagic", "6", "15", "4", "3", "3", "3", "2", "1", "1", "1", "1"],
        ["18th", "+6", "18", "Sorcerous Origin feature", "6", "15", "4", "3", "3", "3", "3", "1", "1", "1", "1"],
        ["19th", "+6", "19", "Ability Score Improvement", "6", "15", "4", "3", "3", "3", "3", "2", "1", "1", "1"],
        ["20th", "+6", "20", "Sorcerous Restoration", "6", "15", "4", "3", "3", "3", "3", "2", "2", "1", "1"],
      ],
    },
    subclassTitle: "Sorcerous Origin",
    subclassesText: "Different sorcerers claim different origins for their innate magic, such as a [[subclasses:draconic-bloodline|draconic bloodline]].",
    features: [
      {
        name: "Spellcasting",
        level: 1,
        text: "An event in your past, or in the life of a parent or ancestor, left an indelible mark on you, infusing you with arcane magic. This font of magic, whatever its origin, fuels your spells.\n\n### Cantrips\n\nAt 1st level, you know four cantrips of your choice from the sorcerer spell list. You learn additional sorcerer cantrips of your choice at higher levels, as shown in the Cantrips Known column of the Sorcerer table.\n\n### Spell Slots\n\nThe Sorcerer table shows how many spell slots you have to cast your spells of 1st level and higher. To cast one of these sorcerer spells, you must expend a slot of the spell’s level or higher. You regain all expended spell slots when you finish a long rest.\n\nFor example, if you know the 1st-level spell _[[spells:burning-hands|burning hands]]_ and have a 1st-level and a 2nd-level spell slot available, you can cast _[[spells:burning-hands|burning hands]]_ using either slot.\n\n### Spells Known of 1st Level and Higher\n\nYou know two 1st-level spells of your choice from the sorcerer spell list.\n\nThe Spells Known column of the Sorcerer table shows when you learn more sorcerer spells of your choice. Each of these spells must be of a level for which you have spell slots. For instance, when you reach 3rd level in this class, you can learn one new spell of 1st or 2nd level.\n\nAdditionally, when you gain a level in this class, you can choose one of the sorcerer spells you know and replace it with another spell from the sorcerer spell list, which also must be of a level for which you have spell slots.\n\n### Spellcasting Ability\n\nCharisma is your spellcasting ability for your sorcerer spells, since the power of your magic relies on your ability to project your will into the world. You use your Charisma whenever a spell refers to your spellcasting ability. In addition, you use your Charisma modifier when setting the saving throw DC for a sorcerer spell you cast and when making an attack roll with one.\n\n**Spell save DC =** 8 + your proficiency bonus + your Charisma modifier\n\n**Spell attack modifier =** your proficiency bonus + your Charisma modifier\n\n### Spellcasting Focus\n\nYou can use an arcane focus as a spellcasting focus for your sorcerer spells.",
      },
      {
        name: "Sorcerous Origin",
        level: 1,
        text: "Choose a sorcerous origin, which describes the source of your innate magical power, such as [[subclasses:draconic-bloodline|Draconic Bloodline]].\n\nYour choice grants you features when you choose it at 1st level and again at 6th, 14th, and 18th level.",
      },
      {
        name: "Font of Magic",
        level: 2,
        text: "At 2nd level, you tap into a deep wellspring of magic within yourself. This wellspring is represented by sorcery points, which allow you to create a variety of magical effects.\n\n### Sorcery Points\n\nYou have 2 sorcery points, and you gain more as you reach higher levels, as shown in the Sorcery Points column of the Sorcerer table. You can never have more sorcery points than shown on the table for your level. You regain all spent sorcery points when you finish a long rest.\n\n### Flexible Casting\n\nYou can use your sorcery points to gain additional spell slots, or sacrifice spell slots to gain additional sorcery points. You learn other ways to use your sorcery points as you reach higher levels.\n\n**Creating Spell Slots.** You can transform unexpended sorcery points into one spell slot as a bonus action on your turn. The Creating Spell Slots table shows the cost of creating a spell slot of a given level. You can create spell slots no higher in level than 5th.\n\nAny spell slot you create with this feature vanishes when you finish a long rest.\n\n### Creating Spell Slots\n\n| Spell Slot Level | Sorcery Point Cost |\n| --- | --- |\n| 1st | 2 |\n| 2nd | 3 |\n| 3rd | 5 |\n| 4th | 6 |\n| 5th | 7 |\n\n**Converting a Spell Slot to Sorcery Points.** As a bonus action on your turn, you can expend one spell slot and gain a number of sorcery points equal to the slot’s level.",
      },
      {
        name: "Metamagic",
        level: 3,
        text: "At 3rd level, you gain the ability to twist your spells to suit your needs. You gain two of the following Metamagic options of your choice. You gain another one at 10th and 17th level.\n\nYou can use only one Metamagic option on a spell when you cast it, unless otherwise noted.\n\n### Careful Spell\n\nWhen you cast a spell that forces other creatures to make a saving throw, you can protect some of those creatures from the spell’s full force. To do so, you spend 1 sorcery point and choose a number of those creatures up to your Charisma modifier (minimum of one creature). A chosen creature automatically succeeds on its saving throw against the spell.\n\n### Distant Spell\n\nWhen you cast a spell that has a range of 5 feet or greater, you can spend 1 sorcery point to double the range of the spell.\n\nWhen you cast a spell that has a range of touch, you can spend 1 sorcery point to make the range of the spell 30 feet.\n\n### Empowered Spell\n\nWhen you roll damage for a spell, you can spend 1 sorcery point to reroll a number of the damage dice up to your Charisma modifier (minimum of one). You must use the new rolls.\n\nYou can use Empowered Spell even if you have already used a different Metamagic option during the casting of the spell.\n\n### Extended Spell\n\nWhen you cast a spell that has a duration of 1 minute or longer, you can spend 1 sorcery point to double its duration, to a maximum duration of 24 hours.\n\n### Heightened Spell\n\nWhen you cast a spell that forces a creature to make a saving throw to resist its effects, you can spend 3 sorcery points to give one target of the spell disadvantage on its first saving throw made against the spell.\n\n### Quickened Spell\n\nWhen you cast a spell that has a casting time of 1 action, you can spend 2 sorcery points to change the casting time to 1 bonus action for this casting.\n\n### Subtle Spell\n\nWhen you cast a spell, you can spend 1 sorcery point to cast it without any somatic or verbal components.\n\n### Twinned Spell\n\nWhen you cast a spell that targets only one creature and doesn’t have a range of self, you can spend a number of sorcery points equal to the spell’s level to target a second creature in range with the same spell (1 sorcery point if the spell is a cantrip).\n\nTo be eligible, a spell must be incapable of targeting more than one creature at the spell’s current level. For example, _[[spells:magic-missile|magic missile]]_ and _[[spells:scorching-ray|scorching ray]]_ aren’t eligible, but _[[spells:ray-of-frost|ray of frost]]_ is.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Sorcerous Restoration",
        level: 20,
        text: "At 20th level, you regain 4 expended sorcery points whenever you finish a short rest.",
      },
    ],
  },
  warlock: {
    key: "warlock",
    name: "Warlock",
    description: "A wielder of magic that is derived from a bargain with an extraplanar entity, combining Pact Magic, Eldritch Invocations, and a Pact Boon.",
    facts: {
      hitDie: "d8",
      hitPointsAtLevel1: "8 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Wisdom, Charisma",
      armorAndWeapons: "**Armor:** Light armor\n\n**Weapons:** Simple weapons\n\n**Tools:** None",
      skills: "Choose two skills from Arcana, Deception, History, Intimidation, Investigation, Nature, and Religion",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a [[weapons:crossbow-light|light crossbow]] and 20 [[gear:crossbow-bolt|bolts]] or (b) any simple weapon\n- (a) a [[gear:component-pouch|component pouch]] or (b) an arcane focus\n- (a) a [[gear:scholars-pack|scholar’s pack]] or (b) a [[gear:dungeoneers-pack|dungeoneer’s pack]]\n- [[armor:leather|Leather armor]], any simple weapon, and two [[weapons:dagger|daggers]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features", "Cantrips Known", "Spells Known", "Spell Slots", "Slot Level", "Invocations Known"],
      rows: [
        ["1st", "+2", "Otherworldly Patron, Pact Magic", "2", "2", "1", "1st", "—"],
        ["2nd", "+2", "Eldritch Invocations", "2", "3", "2", "1st", "2"],
        ["3rd", "+2", "Pact Boon", "2", "4", "2", "2nd", "2"],
        ["4th", "+2", "Ability Score Improvement", "3", "5", "2", "2nd", "2"],
        ["5th", "+3", "—", "3", "6", "2", "3rd", "3"],
        ["6th", "+3", "Otherworldly Patron feature", "3", "7", "2", "3rd", "3"],
        ["7th", "+3", "—", "3", "8", "2", "4th", "4"],
        ["8th", "+3", "Ability Score Improvement", "3", "9", "2", "4th", "4"],
        ["9th", "+4", "—", "3", "10", "2", "5th", "5"],
        ["10th", "+4", "Otherworldly Patron feature", "4", "10", "2", "5th", "5"],
        ["11th", "+4", "Mystic Arcanum (6th level)", "4", "11", "3", "5th", "5"],
        ["12th", "+4", "Ability Score Improvement", "4", "11", "3", "5th", "6"],
        ["13th", "+5", "Mystic Arcanum (7th level)", "4", "12", "3", "5th", "6"],
        ["14th", "+5", "Otherworldly Patron feature", "4", "12", "3", "5th", "6"],
        ["15th", "+5", "Mystic Arcanum (8th level)", "4", "13", "3", "5th", "7"],
        ["16th", "+5", "Ability Score Improvement", "4", "13", "3", "5th", "7"],
        ["17th", "+6", "Mystic Arcanum (9th level)", "4", "14", "4", "5th", "7"],
        ["18th", "+6", "—", "4", "14", "4", "5th", "8"],
        ["19th", "+6", "Ability Score Improvement", "4", "15", "4", "5th", "8"],
        ["20th", "+6", "Eldritch Master", "4", "15", "4", "5th", "8"],
      ],
    },
    subclassTitle: "Otherworldly Patron",
    subclassesText:
      "The beings that serve as patrons for warlocks are mighty inhabitants of other planes of existence—not gods, but almost godlike in their power. Various patrons give their warlocks access to different powers and invocations, and expect significant favors in return.\n\nSome patrons collect warlocks, doling out mystic knowledge relatively freely or boasting of their ability to bind mortals to their will. Other patrons bestow their power only grudgingly, and might make a pact with only one warlock. Warlocks who serve the same patron might view each other as allies, siblings, or rivals.",
    features: [
      {
        name: "Otherworldly Patron",
        level: 1,
        text: "At 1st level, you have struck a bargain with an otherworldly being of your choice: the Archfey, [[subclasses:the-fiend|the Fiend]], or the Great Old One, each of which is detailed at the end of the class description. Your choice grants you features at 1st level and again at 6th, 10th, and 14th level.",
      },
      {
        name: "Pact Magic",
        level: 1,
        text: "Your arcane research and the magic bestowed on you by your patron have given you facility with spells.\n\n### Cantrips\n\nYou know two cantrips of your choice from the warlock spell list. You learn additional warlock cantrips of your choice at higher levels, as shown in the Cantrips Known column of the Warlock table.\n\n### Spell Slots\n\nThe Warlock table shows how many spell slots you have. The table also shows what the level of those slots is; all of your spell slots are the same level. To cast one of your warlock spells of 1st level or higher, you must expend a spell slot. You regain all expended spell slots when you finish a short or long rest.\n\nFor example, when you are 5th level, you have two 3rd-level spell slots. To cast the 1st-level spell _[[spells:thunderwave|thunderwave]]_, you must spend one of those slots, and you cast it as a 3rd-level spell.\n\n### Spells Known of 1st Level and Higher\n\nAt 1st level, you know two 1st-level spells of your choice from the warlock spell list.\n\nThe Spells Known column of the Warlock table shows when you learn more warlock spells of your choice of 1st level and higher. A spell you choose must be of a level no higher than what’s shown in the table’s Slot Level column for your level. When you reach 6th level, for example, you learn a new warlock spell, which can be 1st, 2nd, or 3rd level.\n\nAdditionally, when you gain a level in this class, you can choose one of the warlock spells you know and replace it with another spell from the warlock spell list, which also must be of a level for which you have spell slots.\n\n### Spellcasting Ability\n\nCharisma is your spellcasting ability for your warlock spells, so you use your Charisma whenever a spell refers to your spellcasting ability. In addition, you use your Charisma modifier when setting the saving throw DC for a warlock spell you cast and when making an attack roll with one.\n\n**Spell save DC =** 8 + your proficiency bonus + your Charisma modifier\n\n**Spell attack modifier =** your proficiency bonus + your Charisma modifier\n\n### Spellcasting Focus\n\nYou can use an arcane focus as a spellcasting focus for your warlock spells.",
      },
      {
        name: "Eldritch Invocations",
        level: 2,
        text: "In your study of occult lore, you have unearthed eldritch invocations, fragments of forbidden knowledge that imbue you with an abiding magical ability.\n\nAt 2nd level, you gain two eldritch invocations of your choice. Your invocation options are detailed at the end of the class description. When you gain certain warlock levels, you gain additional invocations of your choice, as shown in the Invocations Known column of the Warlock table.\n\nAdditionally, when you gain a level in this class, you can choose one of the invocations you know and replace it with another invocation that you could learn at that level.\n\nIf an eldritch invocation has prerequisites, you must meet them to learn it. You can learn the invocation at the same time that you meet its prerequisites. A level prerequisite refers to your level in this class.",
      },
      {
        name: "Pact Boon",
        level: 3,
        text: "At 3rd level, your otherworldly patron bestows a gift upon you for your loyal service. You gain one of the following features of your choice.\n\n**Pact of the Chain** You learn the _[[spells:find-familiar|find familiar]]_ spell and can cast it as a ritual. The spell doesn’t count against your number of spells known.\n\nWhen you cast the spell, you can choose one of the normal forms for your familiar or one of the following special forms: imp, pseudodragon, quasit, or sprite.\n\nAdditionally, when you take the Attack action, you can forgo one of your own attacks to allow your familiar to make one attack of its own with its reaction.\n\n**Pact of the Blade** You can use your action to create a pact weapon in your empty hand. You can choose the form that this melee weapon takes each time you create it. You are proficient with it while you wield it. This weapon counts as magical for the purpose of overcoming resistance and immunity to nonmagical attacks and damage.\n\nYour pact weapon disappears if it is more than 5 feet away from you for 1 minute or more. It also disappears if you use this feature again, if you dismiss the weapon (no action required), or if you die.\n\nYou can transform one magic weapon into your pact weapon by performing a special ritual while you hold the weapon. You perform the ritual over the course of 1 hour, which can be done during a short rest. You can then dismiss the weapon, shunting it into an extradimensional space, and it appears whenever you create your pact weapon thereafter. You can’t affect an artifact or a sentient weapon in this way. The weapon ceases being your pact weapon if you die, if you perform the 1-hour ritual on a different weapon, or if you use a 1-hour ritual to break your bond to it. The weapon appears at your feet if it is in the extradimensional space when the bond breaks.\n\n**Pact of the Tome** Your patron gives you a grimoire called a Book of Shadows. When you gain this feature, choose three cantrips from any class’s spell list (the three needn’t be from the same list). While the book is on your person, you can cast those cantrips at will. They don’t count against your number of cantrips known. If they don’t appear on the warlock spell list, they are nonetheless warlock spells for you.\n\nIf you lose your Book of Shadows, you can perform a 1-hour ceremony to receive a replacement from your patron. This ceremony can be performed during a short or long rest, and it destroys the previous book. The book turns to ash when you die.\n\n### Your Pact Boon\n\nEach Pact Boon option produces a special creature or an object that reflects your patron’s nature.\n\n**Pact of the Chain.** Your familiar is more cunning than a typical familiar. Its default form can be a reflection of your patron, with imps and quasits tied to [[subclasses:the-fiend|the Fiend]].\n\n**Pact of the Blade.** If you serve [[subclasses:the-fiend|the Fiend]], your weapon could be an axe made of black metal and adorned with decorative flames.\n\n**Pact of the Tome.** Your Book of Shadows could be a weighty tome bound in demon hide studded with iron, holding spells of conjuration and a wealth of forbidden lore about the sinister regions of the cosmos, a gift of [[subclasses:the-fiend|the Fiend]].",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Mystic Arcanum",
        level: 11,
        text: "At 11th level, your patron bestows upon you a magical secret called an arcanum. Choose one 6th-level spell from the warlock spell list as this arcanum.\n\nYou can cast your arcanum spell once without expending a spell slot. You must finish a long rest before you can do so again.\n\nAt higher levels, you gain more warlock spells of your choice that can be cast in this way: one 7th-level spell at 13th level, one 8th-level spell at 15th level, and one 9th-level spell at 17th level. You regain all uses of your Mystic Arcanum when you finish a long rest.",
      },
      {
        name: "Eldritch Master",
        level: 20,
        text: "At 20th level, you can draw on your inner reserve of mystical power while entreating your patron to regain expended spell slots. You can spend 1 minute entreating your patron for aid to regain all your expended spell slots from your Pact Magic feature. Once you regain spell slots with this feature, you must finish a long rest before you can do so again.",
      },
    ],
  },
  wizard: {
    key: "wizard",
    name: "Wizard",
    description:
      "A scholarly magic-user capable of manipulating the structures of reality through disciplined study, an expansive spellbook, and arcane traditions.",
    facts: {
      hitDie: "d6",
      hitPointsAtLevel1: "6 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Intelligence, Wisdom",
      armorAndWeapons:
        "**Armor:** None\n\n**Weapons:** [[weapons:dagger|Daggers]], [[weapons:dart|darts]], [[weapons:sling|slings]], [[weapons:quarterstaff|quarterstaffs]], [[weapons:crossbow-light|light crossbows]]\n\n**Tools:** None",
      skills: "Choose two from Arcana, History, Insight, Investigation, Medicine, and Religion",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a [[weapons:quarterstaff|quarterstaff]] or (b) a [[weapons:dagger|dagger]]\n- (a) a [[gear:component-pouch|component pouch]] or (b) an arcane focus\n- (a) a [[gear:scholars-pack|scholar’s pack]] or (b) an [[gear:explorers-pack|explorer’s pack]]\n- A [[gear:spellbook|spellbook]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features", "Cantrips Known", ...spellSlotColumns(9)],
      rows: [
        ["1st", "+2", "Spellcasting, Arcane Recovery", "3", "2", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["2nd", "+2", "Arcane Tradition", "3", "3", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["3rd", "+2", "—", "3", "4", "2", "—", "—", "—", "—", "—", "—", "—"],
        ["4th", "+2", "Ability Score Improvement", "4", "4", "3", "—", "—", "—", "—", "—", "—", "—"],
        ["5th", "+3", "—", "4", "4", "3", "2", "—", "—", "—", "—", "—", "—"],
        ["6th", "+3", "Arcane Tradition feature", "4", "4", "3", "3", "—", "—", "—", "—", "—", "—"],
        ["7th", "+3", "—", "4", "4", "3", "3", "1", "—", "—", "—", "—", "—"],
        ["8th", "+3", "Ability Score Improvement", "4", "4", "3", "3", "2", "—", "—", "—", "—", "—"],
        ["9th", "+4", "—", "4", "4", "3", "3", "3", "1", "—", "—", "—", "—"],
        ["10th", "+4", "Arcane Tradition feature", "5", "4", "3", "3", "3", "2", "—", "—", "—", "—"],
        ["11th", "+4", "—", "5", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["12th", "+4", "Ability Score Improvement", "5", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["13th", "+5", "—", "5", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["14th", "+5", "Arcane Tradition feature", "5", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["15th", "+5", "—", "5", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["16th", "+5", "Ability Score Improvement", "5", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["17th", "+6", "—", "5", "4", "3", "3", "3", "2", "1", "1", "1", "1"],
        ["18th", "+6", "Spell Mastery", "5", "4", "3", "3", "3", "3", "1", "1", "1", "1"],
        ["19th", "+6", "Ability Score Improvement", "5", "4", "3", "3", "3", "3", "2", "1", "1", "1"],
        ["20th", "+6", "Signature Spell", "5", "4", "3", "3", "3", "3", "2", "2", "1", "1"],
      ],
    },
    subclassTitle: "Arcane Tradition",
    subclassesText:
      "The study of wizardry is ancient, stretching back to the earliest mortal discoveries of magic. It is firmly established in fantasy gaming worlds, with various traditions dedicated to its complex study.\n\nThe most common arcane traditions in the multiverse revolve around the schools of magic. Wizards through the ages have cataloged thousands of spells, grouping them into eight categories called schools. In some places, these traditions are literally schools. In other institutions, the schools are more like academic departments, with rival faculties competing for students and funding. Even wizards who train apprentices in the solitude of their own towers use the division of magic into schools as a learning device, since the spells of each school require mastery of different techniques.",
    features: [
      {
        name: "Spellcasting",
        level: 1,
        text: "As a student of arcane magic, you have a [[gear:spellbook|spellbook]] containing spells that show the first glimmerings of your true power.\n\n### Cantrips\n\nAt 1st level, you know three cantrips of your choice from the wizard spell list. You learn additional wizard cantrips of your choice at higher levels, as shown in the Cantrips Known column of the Wizard table.\n\n### Spellbook\n\nAt 1st level, you have a [[gear:spellbook|spellbook]] containing six 1st-level wizard spells of your choice. Your [[gear:spellbook|spellbook]] is the repository of the wizard spells you know, except your cantrips, which are fixed in your mind.\n\n### Preparing and Casting Spells\n\nThe Wizard table shows how many spell slots you have to cast your spells of 1st level and higher. To cast one of these spells, you must expend a slot of the spell’s level or higher. You regain all expended spell slots when you finish a long rest.\n\nYou prepare the list of wizard spells that are available for you to cast. To do so, choose a number of wizard spells from your [[gear:spellbook|spellbook]] equal to your Intelligence modifier + your wizard level (minimum of one spell). The spells must be of a level for which you have spell slots.\n\nFor example, if you’re a 3rd-level wizard, you have four 1st-level and two 2nd-level spell slots. With an Intelligence of 16, your list of prepared spells can include six spells of 1st or 2nd level, in any combination, chosen from your [[gear:spellbook|spellbook]]. If you prepare the 1st-level spell _[[spells:magic-missile|magic missile]]_, you can cast it using a 1st-level or a 2nd-level slot. Casting the spell doesn’t remove it from your list of prepared spells.\n\nYou can change your list of prepared spells when you finish a long rest. Preparing a new list of wizard spells requires time spent studying your [[gear:spellbook|spellbook]] and memorizing the incantations and gestures you must make to cast the spell: at least 1 minute per spell level for each spell on your list.\n\n### Spellcasting Ability\n\nIntelligence is your spellcasting ability for your wizard spells, since you learn your spells through dedicated study and memorization. You use your Intelligence whenever a spell refers to your spellcasting ability. In addition, you use your Intelligence modifier when setting the saving throw DC for a wizard spell you cast and when making an attack roll with one.\n\n**Spell save DC =** 8 + your proficiency bonus + your Intelligence modifier\n\n**Spell attack modifier =** your proficiency bonus + your Intelligence modifier\n\n### Ritual Casting\n\nYou can cast a wizard spell as a ritual if that spell has the ritual tag and you have the spell in your [[gear:spellbook|spellbook]]. You don’t need to have the spell prepared.\n\n### Spellcasting Focus\n\nYou can use an arcane focus as a spellcasting focus for your wizard spells.\n\n### Learning Spells of 1st Level and Higher\n\nEach time you gain a wizard level, you can add two wizard spells of your choice to your [[gear:spellbook|spellbook]] for free. Each of these spells must be of a level for which you have spell slots, as shown on the Wizard table. On your adventures, you might find other spells that you can add to your [[gear:spellbook|spellbook]] (see the “Your Spellbook” sidebar).\n\n### Your Spellbook\n\nThe spells that you add to your [[gear:spellbook|spellbook]] as you gain levels reflect the arcane research you conduct on your own, as well as intellectual breakthroughs you have had about the nature of the multiverse. You might find other spells during your adventures. You could discover a spell recorded on a scroll in an evil wizard’s chest, for example, or in a dusty tome in an ancient library.\n\n**Copying a Spell into the Book.** When you find a wizard spell of 1st level or higher, you can add it to your [[gear:spellbook|spellbook]] if it is of a spell level you can prepare and if you can spare the time to decipher and copy it.\n\nCopying that spell into your [[gear:spellbook|spellbook]] involves reproducing the basic form of the spell, then deciphering the unique system of notation used by the wizard who wrote it. You must practice the spell until you understand the sounds or gestures required, then transcribe it into your [[gear:spellbook|spellbook]] using your own notation.\n\nFor each level of the spell, the process takes 2 hours and costs 50 gp. The cost represents material components you expend as you experiment with the spell to master it, as well as the fine inks you need to record it. Once you have spent this time and money, you can prepare the spell just like your other spells.\n\n**Replacing the Book.** You can copy a spell from your own [[gear:spellbook|spellbook]] into another book—for example, if you want to make a backup copy of your [[gear:spellbook|spellbook]]. This is just like copying a new spell into your [[gear:spellbook|spellbook]], but faster and easier, since you understand your own notation and already know how to cast the spell. You need spend only 1 hour and 10 gp for each level of the copied spell.\n\nIf you lose your [[gear:spellbook|spellbook]], you can use the same procedure to transcribe the spells that you have prepared into a new [[gear:spellbook|spellbook]]. Filling out the remainder of your [[gear:spellbook|spellbook]] requires you to find new spells to do so, as normal. For this reason, many wizards keep backup [[gear:spellbook|spellbooks]] in a safe place.\n\n**The Book’s Appearance.** Your [[gear:spellbook|spellbook]] is a unique compilation of spells, with its own decorative flourishes and margin notes. It might be a plain, functional leather volume that you received as a gift from your master, a finely bound gilt-edged tome you found in an ancient library, or even a loose collection of notes scrounged together after you lost your previous [[gear:spellbook|spellbook]] in a mishap.",
      },
      {
        name: "Arcane Recovery",
        level: 1,
        text: "You have learned to regain some of your magical energy by studying your [[gear:spellbook|spellbook]]. Once per day when you finish a short rest, you can choose expended spell slots to recover. The spell slots can have a combined level that is equal to or less than half your wizard level (rounded up), and none of the slots can be 6th level or higher.\n\nFor example, if you’re a 4th-level wizard, you can recover up to two levels worth of spell slots. You can recover either a 2nd-level spell slot or two 1st-level spell slots.",
      },
      {
        name: "Arcane Tradition",
        level: 2,
        text: "When you reach 2nd level, you choose an arcane tradition, shaping your practice of magic through one of eight schools, such as [[subclasses:school-of-evocation|Evocation]].\n\nYour choice grants you features at 2nd level and again at 6th, 10th, and 14th level.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Spell Mastery",
        level: 18,
        text: "At 18th level, you have achieved such mastery over certain spells that you can cast them at will. Choose a 1st-level wizard spell and a 2nd-level wizard spell that are in your [[gear:spellbook|spellbook]]. You can cast those spells at their lowest level without expending a spell slot when you have them prepared. If you want to cast either spell at a higher level, you must expend a spell slot as normal.\n\nBy spending 8 hours in study, you can exchange one or both of the spells you chose for different spells of the same levels.",
      },
      {
        name: "Signature Spells",
        level: 20,
        text: "When you reach 20th level, you gain mastery over two powerful spells and can cast them with little effort. Choose two 3rd-level wizard spells in your [[gear:spellbook|spellbook]] as your signature spells. You always have these spells prepared, they don’t count against the number of spells you have prepared, and you can cast each of them once at 3rd level without expending a spell slot. When you do so, you can’t do so again until you finish a short or long rest.\n\nIf you want to cast either spell at a higher level, you must expend a spell slot as normal.",
      },
    ],
  },
};

export const SRD51_SUBCLASS_PROSE_4: Readonly<Record<string, Srd51SubclassProse>> = {
  "draconic-bloodline": {
    key: "draconic-bloodline",
    classKey: "sorcerer",
    name: "Draconic Bloodline",
    description:
      "Your innate magic comes from draconic magic that was mingled with your blood or that of your ancestors. Most often, sorcerers with this origin trace their descent back to a mighty sorcerer of ancient times who made a bargain with a dragon or who might even have claimed a dragon parent. Some of these bloodlines are well established in the world, but most are obscure. Any given sorcerer could be the first of a new bloodline, as a result of a pact or some other exceptional circumstance.",
    features: [
      {
        name: "Dragon Ancestor",
        level: 1,
        text: "At 1st level, you choose one type of dragon as your ancestor. The damage type associated with each dragon is used by features you gain later.\n\n### Draconic Ancestry\n\n| Dragon | Damage Type |\n| --- | --- |\n| Black | Acid |\n| Blue | Lightning |\n| Brass | Fire |\n| Bronze | Lightning |\n| Copper | Acid |\n| Gold | Fire |\n| Green | Poison |\n| Red | Fire |\n| Silver | Cold |\n| White | Cold |\n\nYou can speak, read, and write Draconic. Additionally, whenever you make a Charisma check when interacting with dragons, your proficiency bonus is doubled if it applies to the check.",
      },
      {
        name: "Draconic Resilience",
        level: 1,
        text: "As magic flows through your body, it causes physical traits of your dragon ancestors to emerge. At 1st level, your hit point maximum increases by 1 and increases by 1 again whenever you gain a level in this class.\n\nAdditionally, parts of your skin are covered by a thin sheen of dragon-like scales. When you aren’t wearing armor, your AC equals 13 + your Dexterity modifier.",
      },
      {
        name: "Elemental Affinity",
        level: 6,
        text: "Starting at 6th level, when you cast a spell that deals damage of the type associated with your draconic ancestry, you can add your Charisma modifier to one damage roll of that spell. At the same time, you can spend 1 sorcery point to gain resistance to that damage type for 1 hour.",
      },
      {
        name: "Dragon Wings",
        level: 14,
        text: "At 14th level, you gain the ability to sprout a pair of dragon wings from your back, gaining a flying speed equal to your current speed. You can create these wings as a bonus action on your turn. They last until you dismiss them as a bonus action on your turn.\n\nYou can’t manifest your wings while wearing armor unless the armor is made to accommodate them, and clothing not made to accommodate your wings might be destroyed when you manifest them.",
      },
      {
        name: "Draconic Presence",
        level: 18,
        text: "Beginning at 18th level, you can channel the dread presence of your dragon ancestor, causing those around you to become awestruck or frightened. As an action, you can spend 5 sorcery points to draw on this power and exude an aura of awe or fear (your choice) to a distance of 60 feet. For 1 minute or until you lose your concentration (as if you were casting a concentration spell), each hostile creature that starts its turn in this aura must succeed on a Wisdom saving throw or be charmed (if you chose awe) or frightened (if you chose fear) until the aura ends. A creature that succeeds on this saving throw is immune to your aura for 24 hours.",
      },
    ],
  },
  "the-fiend": {
    key: "the-fiend",
    classKey: "warlock",
    name: "The Fiend",
    description:
      "You have made a pact with a fiend from the lower planes of existence, a being whose aims are evil, even if you strive against those aims. Such beings desire the corruption or destruction of all things, ultimately including you. Fiends powerful enough to forge a pact include demon lords such as Demogorgon, Orcus, Fraz’Urb-luu, and Baphomet; archdevils such as Asmodeus, Dispater, Mephistopheles, and Belial; pit fiends and balors that are especially mighty; and ultroloths and other lords of the yugoloths.",
    features: [
      {
        name: "Expanded Spell List",
        level: 1,
        text: "The Fiend lets you choose from an expanded list of spells when you learn a warlock spell. The following spells are added to the warlock spell list for you.\n\n### Fiend Expanded Spells\n\n| Spell Level | Spells |\n| --- | --- |\n| 1st | _[[spells:burning-hands|burning hands]]_, _[[spells:command|command]]_ |\n| 2nd | _[[spells:blindness-deafness|blindness/deafness]]_, _[[spells:scorching-ray|scorching ray]]_ |\n| 3rd | _[[spells:fireball|fireball]]_, _[[spells:stinking-cloud|stinking cloud]]_ |\n| 4th | _[[spells:fire-shield|fire shield]]_, _[[spells:wall-of-fire|wall of fire]]_ |\n| 5th | _[[spells:flame-strike|flame strike]]_, _[[spells:hallow|hallow]]_ |",
      },
      {
        name: "Dark One’s Blessing",
        level: 1,
        text: "Starting at 1st level, when you reduce a hostile creature to 0 hit points, you gain temporary hit points equal to your Charisma modifier + your warlock level (minimum of 1).",
      },
      {
        name: "Dark One’s Own Luck",
        level: 6,
        text: "Starting at 6th level, you can call on your patron to alter fate in your favor. When you make an ability check or a saving throw, you can use this feature to add a d10 to your roll. You can do so after seeing the initial roll but before any of the roll’s effects occur.\n\nOnce you use this feature, you can’t use it again until you finish a short or long rest.",
      },
      {
        name: "Fiendish Resilience",
        level: 10,
        text: "Starting at 10th level, you can choose one damage type when you finish a short or long rest. You gain resistance to that damage type until you choose a different one with this feature. Damage from magical weapons or silver weapons ignores this resistance.",
      },
      {
        name: "Hurl Through Hell",
        level: 14,
        text: "Starting at 14th level, when you hit a creature with an attack, you can use this feature to instantly transport the target through the lower planes. The creature disappears and hurtles through a nightmare landscape.\n\nAt the end of your next turn, the target returns to the space it previously occupied, or the nearest unoccupied space. If the target is not a fiend, it takes 10d10 psychic damage as it reels from its horrific experience.\n\nOnce you use this feature, you can’t use it again until you finish a long rest.",
      },
    ],
  },
  "school-of-evocation": {
    key: "school-of-evocation",
    classKey: "wizard",
    name: "School of Evocation",
    description:
      "You focus your study on magic that creates powerful elemental effects such as bitter cold, searing flame, rolling thunder, crackling lightning, and burning acid. Some evokers find employment in military forces, serving as artillery to blast enemy armies from afar. Others use their spectacular power to protect the weak, while some seek their own gain as bandits, adventurers, or aspiring tyrants.",
    features: [
      {
        name: "Evocation Savant",
        level: 2,
        text: "Beginning when you select this school at 2nd level, the gold and time you must spend to copy an evocation spell into your [[gear:spellbook|spellbook]] is halved.",
      },
      {
        name: "Sculpt Spells",
        level: 2,
        text: "Beginning at 2nd level, you can create pockets of relative safety within the effects of your evocation spells. When you cast an evocation spell that affects other creatures that you can see, you can choose a number of them equal to 1 + the spell’s level. The chosen creatures automatically succeed on their saving throws against the spell, and they take no damage if they would normally take half damage on a successful save.",
      },
      {
        name: "Potent Cantrip",
        level: 6,
        text: "Starting at 6th level, your damaging cantrips affect even creatures that avoid the brunt of the effect. When a creature succeeds on a saving throw against your cantrip, the creature takes half the cantrip’s damage (if any) but suffers no additional effect from the cantrip.",
      },
      {
        name: "Empowered Evocation",
        level: 10,
        text: "Beginning at 10th level, you can add your Intelligence modifier to one damage roll of any wizard evocation spell you cast.",
      },
      {
        name: "Overchannel",
        level: 14,
        text: "Starting at 14th level, you can increase the power of your simpler spells. When you cast a wizard spell of 1st through 5th level that deals damage, you can deal maximum damage with that spell.\n\nThe first time you do so, you suffer no adverse effect. If you use this feature again before you finish a long rest, you take 2d12 necrotic damage for each level of the spell, immediately after you cast it. Each time you use this feature again before finishing a long rest, the necrotic damage per spell level increases by 1d12. This damage ignores resistance and immunity.",
      },
    ],
  },
};
