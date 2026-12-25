// Offline SRD 5.1 class and subclass prose (Paladin, Ranger, Rogue) for packages/engine/content/srd51.json (ORC-240).

import { spellSlotColumns } from "./srd51-classes-helpers.ts";
import type { Srd51ClassProse, Srd51SubclassProse } from "./srd51-classes-prose.ts";

export const SRD51_CLASS_PROSE_3: Readonly<Record<string, Srd51ClassProse>> = {
  paladin: {
    key: "paladin",
    name: "Paladin",
    description: "A holy warrior bound to a sacred oath, blending martial prowess, protective auras, divine healing, and radiant smites against evil.",
    facts: {
      hitDie: "d10",
      hitPointsAtLevel1: "10 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Wisdom, Charisma",
      armorAndWeapons: "**Armor:** All armor, [[armor:shield|shields]]\n\n**Weapons:** Simple weapons, martial weapons\n\n**Tools:** None",
      skills: "Choose two from Athletics, Insight, Intimidation, Medicine, Persuasion, and Religion",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a martial weapon and a [[armor:shield|shield]] or (b) two martial weapons\n- (a) five [[weapons:javelin|javelins]] or (b) any simple melee weapon\n- (a) a [[gear:priests-pack|priest’s pack]] or (b) an [[gear:explorers-pack|explorer’s pack]]\n- [[armor:chain-mail|Chain mail]] and a [[gear:holy-symbol|holy symbol]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features", ...spellSlotColumns(5)],
      rows: [
        ["1st", "+2", "Divine Sense, Lay on Hands", "—", "—", "—", "—", "—"],
        ["2nd", "+2", "Fighting Style, Spellcasting, Divine Smite", "2", "—", "—", "—", "—"],
        ["3rd", "+2", "Divine Health, Sacred Oath", "3", "—", "—", "—", "—"],
        ["4th", "+2", "Ability Score Improvement", "3", "—", "—", "—", "—"],
        ["5th", "+3", "Extra Attack", "4", "2", "—", "—", "—"],
        ["6th", "+3", "Aura of Protection", "4", "2", "—", "—", "—"],
        ["7th", "+3", "Sacred Oath feature", "4", "3", "—", "—", "—"],
        ["8th", "+3", "Ability Score Improvement", "4", "3", "—", "—", "—"],
        ["9th", "+4", "—", "4", "3", "2", "—", "—"],
        ["10th", "+4", "Aura of Courage", "4", "3", "2", "—", "—"],
        ["11th", "+4", "Improved Divine Smite", "4", "3", "3", "—", "—"],
        ["12th", "+4", "Ability Score Improvement", "4", "3", "3", "—", "—"],
        ["13th", "+5", "—", "4", "3", "3", "1", "—"],
        ["14th", "+5", "Cleansing Touch", "4", "3", "3", "1", "—"],
        ["15th", "+5", "Sacred Oath feature", "4", "3", "3", "2", "—"],
        ["16th", "+5", "Ability Score Improvement", "4", "3", "3", "2", "—"],
        ["17th", "+6", "—", "4", "3", "3", "3", "1"],
        ["18th", "+6", "Aura improvements", "4", "3", "3", "3", "1"],
        ["19th", "+6", "Ability Score Improvement", "4", "3", "3", "3", "2"],
        ["20th", "+6", "Sacred Oath feature", "4", "3", "3", "3", "2"],
      ],
    },
    subclassTitle: "Sacred Oath",
    subclassesText:
      "Becoming a paladin involves taking vows that commit the paladin to the cause of righteousness, an active path of fighting wickedness. The final oath, taken when he or she reaches 3rd level, is the culmination of all the paladin’s training. Some characters with this class don’t consider themselves true paladins until they have reached 3rd level and made this oath. For others, the actual swearing of the oath is a formality, an official stamp on what has always been true in the paladin’s heart.",
    features: [
      {
        name: "Divine Sense",
        level: 1,
        text: "The presence of strong evil registers on your senses like a noxious odor, and powerful good rings like heavenly music in your ears. As an action, you can open your awareness to detect such forces. Until the end of your next turn, you know the location of any celestial, fiend, or undead within 60 feet of you that is not behind total cover. You know the type (celestial, fiend, or undead) of any being whose presence you sense, but not its identity (the vampire Count Strahd von Zarovich, for instance). Within the same radius, you also detect the presence of any place or object that has been consecrated or desecrated, as with the _[[spells:hallow|hallow]]_ spell.\n\nYou can use this feature a number of times equal to 1 + your Charisma modifier. When you finish a long rest, you regain all expended uses.",
      },
      {
        name: "Lay on Hands",
        level: 1,
        text: "Your blessed touch can heal wounds. You have a pool of healing power that replenishes when you take a long rest. With that pool, you can restore a total number of hit points equal to your paladin level × 5.\n\nAs an action, you can touch a creature and draw power from the pool to restore a number of hit points to that creature, up to the maximum amount remaining in your pool.\n\nAlternatively, you can expend 5 hit points from your pool of healing to cure the target of one disease or neutralize one poison affecting it. You can cure multiple diseases and neutralize multiple poisons with a single use of Lay on Hands, expending hit points separately for each one.\n\nThis feature has no effect on undead and constructs.",
      },
      {
        name: "Fighting Style",
        level: 2,
        text: "At 2nd level, you adopt a style of fighting as your specialty. Choose one of the following options. You can’t take a Fighting Style option more than once, even if you later get to choose again.\n\n### Defense\n\nWhile you are wearing armor, you gain a +1 bonus to AC.\n\n### Dueling\n\nWhen you are wielding a melee weapon in one hand and no other weapons, you gain a +2 bonus to damage rolls with that weapon.\n\n### Great Weapon Fighting\n\nWhen you roll a 1 or 2 on a damage die for an attack you make with a melee weapon that you are wielding with two hands, you can reroll the die and must use the new roll. The weapon must have the two-handed or versatile property for you to gain this benefit.\n\n### Protection\n\nWhen a creature you can see attacks a target other than you that is within 5 feet of you, you can use your reaction to impose disadvantage on the attack roll. You must be wielding a [[armor:shield|shield]].",
      },
      {
        name: "Spellcasting",
        level: 2,
        text: "By 2nd level, you have learned to draw on divine magic through meditation and prayer to cast spells as a [[classes:cleric|cleric]] does.\n\n### Preparing and Casting Spells\n\nThe Paladin table shows how many spell slots you have to cast your spells. To cast one of your paladin spells of 1st level or higher, you must expend a slot of the spell’s level or higher. You regain all expended spell slots when you finish a long rest.\n\nYou prepare the list of paladin spells that are available for you to cast, choosing from the paladin spell list. When you do so, choose a number of paladin spells equal to your Charisma modifier + half your paladin level, rounded down (minimum of one spell). The spells must be of a level for which you have spell slots.\n\nFor example, if you are a 5th-level paladin, you have four 1st-level and two 2nd-level spell slots. With a Charisma of 14, your list of prepared spells can include four spells of 1st or 2nd level, in any combination. If you prepare the 1st-level spell _[[spells:cure-wounds|cure wounds]]_, you can cast it using a 1st-level or a 2nd-level slot. Casting the spell doesn’t remove it from your list of prepared spells.\n\nYou can change your list of prepared spells when you finish a long rest. Preparing a new list of paladin spells requires time spent in prayer and meditation: at least 1 minute per spell level for each spell on your list.\n\n### Spellcasting Ability\n\nCharisma is your spellcasting ability for your paladin spells, since their power derives from the strength of your convictions. You use your Charisma whenever a spell refers to your spellcasting ability. In addition, you use your Charisma modifier when setting the saving throw DC for a paladin spell you cast and when making an attack roll with one.\n\n**Spell save DC =** 8 + your proficiency bonus + your Charisma modifier\n\n**Spell attack modifier =** your proficiency bonus + your Charisma modifier\n\n### Spellcasting Focus\n\nYou can use a [[gear:holy-symbol|holy symbol]] as a spellcasting focus for your paladin spells.",
      },
      {
        name: "Divine Smite",
        level: 2,
        text: "Starting at 2nd level, when you hit a creature with a melee weapon attack, you can expend one spell slot to deal radiant damage to the target, in addition to the weapon’s damage. The extra damage is 2d8 for a 1st-level spell slot, plus 1d8 for each spell level higher than 1st, to a maximum of 5d8. The damage increases by 1d8 if the target is an undead or a fiend.",
      },
      {
        name: "Divine Health",
        level: 3,
        text: "By 3rd level, the divine magic flowing through you makes you immune to disease.",
      },
      {
        name: "Sacred Oath",
        level: 3,
        text: "When you reach 3rd level, you swear the oath that binds you as a paladin forever. Up to this time you have been in a preparatory stage, committed to the path but not yet sworn to it. Now you choose an oath, such as the [[subclasses:oath-of-devotion|Oath of Devotion]].\n\nYour choice grants you features at 3rd level and again at 7th, 15th, and 20th level. Those features include oath spells and the Channel Divinity feature.\n\n### Oath Spells\n\nEach oath has a list of associated spells. You gain access to these spells at the levels specified in the oath description. Once you gain access to an oath spell, you always have it prepared. Oath spells don’t count against the number of spells you can prepare each day.\n\nIf you gain an oath spell that doesn’t appear on the paladin spell list, the spell is nonetheless a paladin spell for you.\n\n### Channel Divinity\n\nYour oath allows you to channel divine energy to fuel magical effects. Each Channel Divinity option provided by your oath explains how to use it.\n\nWhen you use your Channel Divinity, you choose which option to use. You must then finish a short or long rest to use your Channel Divinity again.\n\nSome Channel Divinity effects require saving throws. When you use such an effect from this class, the DC equals your paladin spell save DC.\n\n### Breaking Your Oath\n\nA paladin tries to hold to the highest standards of conduct, but even the most virtuous paladin is fallible. Sometimes the right path proves too demanding, sometimes a situation calls for the lesser of two evils, and sometimes the heat of emotion causes a paladin to transgress his or her oath.\n\nA paladin who has broken a vow typically seeks absolution from a [[classes:cleric|cleric]] who shares his or her faith or from another paladin of the same order. The paladin might spend an all-night vigil in prayer as a sign of penitence, or undertake a fast or similar act of self-denial. After a rite of confession and forgiveness, the paladin starts fresh.\n\nIf a paladin willfully violates his or her oath and shows no sign of repentance, the consequences can be more serious. At the GM’s discretion, an impenitent paladin might be forced to abandon this class and adopt another.",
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
        name: "Aura of Protection",
        level: 6,
        text: "Starting at 6th level, whenever you or a friendly creature within 10 feet of you must make a saving throw, the creature gains a bonus to the saving throw equal to your Charisma modifier (with a minimum bonus of +1). You must be conscious to grant this bonus.\n\nAt 18th level, the range of this aura increases to 30 feet.",
      },
      {
        name: "Aura of Courage",
        level: 10,
        text: "Starting at 10th level, you and friendly creatures within 10 feet of you can’t be frightened while you are conscious.\n\nAt 18th level, the range of this aura increases to 30 feet.",
      },
      {
        name: "Improved Divine Smite",
        level: 11,
        text: "By 11th level, you are so suffused with righteous might that all your melee weapon strikes carry divine power with them. Whenever you hit a creature with a melee weapon, the creature takes an extra 1d8 radiant damage. If you also use your Divine Smite with an attack, you add this damage to the extra damage of your Divine Smite.",
      },
      {
        name: "Cleansing Touch",
        level: 14,
        text: "Beginning at 14th level, you can use your action to end one spell on yourself or on one willing creature that you touch.\n\nYou can use this feature a number of times equal to your Charisma modifier (a minimum of once). You regain expended uses when you finish a long rest.",
      },
    ],
  },
  ranger: {
    key: "ranger",
    name: "Ranger",
    description:
      "A warrior who uses martial prowess and nature magic to combat threats on the edges of civilization, excelling at tracking, survival, and ambushes.",
    facts: {
      hitDie: "d10",
      hitPointsAtLevel1: "10 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Strength, Dexterity",
      armorAndWeapons: "**Armor:** Light armor, medium armor, [[armor:shield|shields]]\n\n**Weapons:** Simple weapons, martial weapons\n\n**Tools:** None",
      skills: "Choose three from Animal Handling, Athletics, Insight, Investigation, Nature, Perception, Stealth, and Survival",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) [[armor:scale-mail|scale mail]] or (b) [[armor:leather|leather armor]]\n- (a) two [[weapons:shortsword|shortswords]] or (b) two simple melee weapons\n- (a) a [[gear:dungeoneers-pack|dungeoneer’s pack]] or (b) an [[gear:explorers-pack|explorer’s pack]]\n- A [[weapons:longbow|longbow]] and a [[gear:quiver|quiver]] of 20 [[gear:arrow|arrows]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features", "Spells Known", ...spellSlotColumns(5)],
      rows: [
        ["1st", "+2", "Favored Enemy, Natural Explorer", "—", "—", "—", "—", "—", "—"],
        ["2nd", "+2", "Fighting Style, Spellcasting", "2", "2", "—", "—", "—", "—"],
        ["3rd", "+2", "Ranger Archetype, Primeval Awareness", "3", "3", "—", "—", "—", "—"],
        ["4th", "+2", "Ability Score Improvement", "3", "3", "—", "—", "—", "—"],
        ["5th", "+3", "Extra Attack", "4", "4", "2", "—", "—", "—"],
        ["6th", "+3", "Favored Enemy and Natural Explorer improvements", "4", "4", "2", "—", "—", "—"],
        ["7th", "+3", "Ranger Archetype feature", "5", "4", "3", "—", "—", "—"],
        ["8th", "+3", "Ability Score Improvement, Land’s Stride", "5", "4", "3", "—", "—", "—"],
        ["9th", "+4", "—", "6", "4", "3", "2", "—", "—"],
        ["10th", "+4", "Natural Explorer improvement, Hide in Plain Sight", "6", "4", "3", "2", "—", "—"],
        ["11th", "+4", "Ranger Archetype feature", "7", "4", "3", "3", "—", "—"],
        ["12th", "+4", "Ability Score Improvement", "7", "4", "3", "3", "—", "—"],
        ["13th", "+5", "—", "8", "4", "3", "3", "1", "—"],
        ["14th", "+5", "Favored Enemy improvement, Vanish", "8", "4", "3", "3", "1", "—"],
        ["15th", "+5", "Ranger Archetype feature", "9", "4", "3", "3", "2", "—"],
        ["16th", "+5", "Ability Score Improvement", "9", "4", "3", "3", "2", "—"],
        ["17th", "+6", "—", "10", "4", "3", "3", "3", "1"],
        ["18th", "+6", "Feral Senses", "10", "4", "3", "3", "3", "1"],
        ["19th", "+6", "Ability Score Improvement", "11", "4", "3", "3", "3", "2"],
        ["20th", "+6", "Foe Slayer", "11", "4", "3", "3", "3", "2"],
      ],
    },
    subclassTitle: "Ranger Archetype",
    subclassesText: "A classic expression of the ranger ideal is the [[subclasses:hunter|Hunter]].",
    features: [
      {
        name: "Favored Enemy",
        level: 1,
        text: "Beginning at 1st level, you have significant experience studying, tracking, hunting, and even talking to a certain type of enemy.\n\nChoose a type of favored enemy: aberrations, beasts, celestials, constructs, dragons, elementals, fey, fiends, giants, monstrosities, oozes, plants, or undead. Alternatively, you can select two races of humanoid (such as gnolls and orcs) as favored enemies.\n\nYou have advantage on Wisdom (Survival) checks to track your favored enemies, as well as on Intelligence checks to recall information about them.\n\nWhen you gain this feature, you also learn one language of your choice that is spoken by your favored enemies, if they speak one at all.\n\nYou choose one additional favored enemy, as well as an associated language, at 6th and 14th level. As you gain levels, your choices should reflect the types of monsters you have encountered on your adventures.",
      },
      {
        name: "Natural Explorer",
        level: 1,
        text: "You are particularly familiar with one type of natural environment and are adept at traveling and surviving in such regions. Choose one type of favored terrain: arctic, coast, desert, forest, grassland, mountain, or swamp. When you make an Intelligence or Wisdom check related to your favored terrain, your proficiency bonus is doubled if you are using a skill that you’re proficient in.\n\nWhile traveling for an hour or more in your favored terrain, you gain the following benefits:\n\n- Difficult terrain doesn’t slow your group’s travel.\n- Your group can’t become lost except by magical means.\n- Even when you are engaged in another activity while traveling (such as foraging, navigating, or tracking), you remain alert to danger.\n- If you are traveling alone, you can move stealthily at a normal pace.\n- When you forage, you find twice as much food as you normally would.\n- While tracking other creatures, you also learn their exact number, their sizes, and how long ago they passed through the area.\n\nYou choose additional favored terrain types at 6th and 10th level.",
      },
      {
        name: "Fighting Style",
        level: 2,
        text: "At 2nd level, you adopt a particular style of fighting as your specialty. Choose one of the following options. You can’t take a Fighting Style option more than once, even if you later get to choose again.\n\n### Archery\n\nYou gain a +2 bonus to attack rolls you make with ranged weapons.\n\n### Defense\n\nWhile you are wearing armor, you gain a +1 bonus to AC.\n\n### Dueling\n\nWhen you are wielding a melee weapon in one hand and no other weapons, you gain a +2 bonus to damage rolls with that weapon.\n\n### Two-Weapon Fighting\n\nWhen you engage in two-weapon fighting, you can add your ability modifier to the damage of the second attack.",
      },
      {
        name: "Spellcasting",
        level: 2,
        text: "By the time you reach 2nd level, you have learned to use the magical essence of nature to cast spells, much as a [[classes:druid|druid]] does.\n\n### Spell Slots\n\nThe Ranger table shows how many spell slots you have to cast your spells of 1st level and higher. To cast one of these spells, you must expend a slot of the spell’s level or higher. You regain all expended spell slots when you finish a long rest.\n\nFor example, if you know the 1st-level spell _[[spells:animal-friendship|animal friendship]]_ and have a 1st-level and a 2nd-level spell slot available, you can cast _[[spells:animal-friendship|animal friendship]]_ using either slot.\n\n### Spells Known of 1st Level and Higher\n\nYou know two 1st-level spells of your choice from the ranger spell list.\n\nThe Spells Known column of the Ranger table shows when you learn more ranger spells of your choice. Each of these spells must be of a level for which you have spell slots. For instance, when you reach 5th level in this class, you can learn one new spell of 1st or 2nd level.\n\nAdditionally, when you gain a level in this class, you can choose one of the ranger spells you know and replace it with another spell from the ranger spell list, which also must be of a level for which you have spell slots.\n\n### Spellcasting Ability\n\nWisdom is your spellcasting ability for your ranger spells, since your magic draws on your attunement to nature. You use your Wisdom whenever a spell refers to your spellcasting ability. In addition, you use your Wisdom modifier when setting the saving throw DC for a ranger spell you cast and when making an attack roll with one.\n\n**Spell save DC =** 8 + your proficiency bonus + your Wisdom modifier\n\n**Spell attack modifier =** your proficiency bonus + your Wisdom modifier",
      },
      {
        name: "Ranger Archetype",
        level: 3,
        text: "At 3rd level, you choose an archetype that you strive to emulate, such as the [[subclasses:hunter|Hunter]]. Your choice grants you features at 3rd level and again at 7th, 11th, and 15th level.",
      },
      {
        name: "Primeval Awareness",
        level: 3,
        text: "Beginning at 3rd level, you can use your action and expend one ranger spell slot to focus your awareness on the region around you. For 1 minute per level of the spell slot you expend, you can sense whether the following types of creatures are present within 1 mile of you (or within up to 6 miles if you are in your favored terrain): aberrations, celestials, dragons, elementals, fey, fiends, and undead. This feature doesn’t reveal the creatures’ location or number.",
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
        name: "Land’s Stride",
        level: 8,
        text: "Starting at 8th level, moving through nonmagical difficult terrain costs you no extra movement. You can also pass through nonmagical plants without being slowed by them and without taking damage from them if they have thorns, spines, or a similar hazard.\n\nIn addition, you have advantage on saving throws against plants that are magically created or manipulated to impede movement, such those created by the _[[spells:entangle|entangle]]_ spell.",
      },
      {
        name: "Hide in Plain Sight",
        level: 10,
        text: "Starting at 10th level, you can spend 1 minute creating camouflage for yourself. You must have access to fresh mud, dirt, plants, soot, and other naturally occurring materials with which to create your camouflage.\n\nOnce you are camouflaged in this way, you can try to hide by pressing yourself up against a solid surface, such as a tree or wall, that is at least as tall and wide as you are. You gain a +10 bonus to Dexterity (Stealth) checks as long as you remain there without moving or taking actions. Once you move or take an action or a reaction, you must camouflage yourself again to gain this benefit.",
      },
      {
        name: "Vanish",
        level: 14,
        text: "Starting at 14th level, you can use the Hide action as a bonus action on your turn. Also, you can’t be tracked by nonmagical means, unless you choose to leave a trail.",
      },
      {
        name: "Feral Senses",
        level: 18,
        text: "At 18th level, you gain preternatural senses that help you fight creatures you can’t see. When you attack a creature you can’t see, your inability to see it doesn’t impose disadvantage on your attack rolls against it.\n\nYou are also aware of the location of any invisible creature within 30 feet of you, provided that the creature isn’t hidden from you and you aren’t blinded or deafened.",
      },
      {
        name: "Foe Slayer",
        level: 20,
        text: "At 20th level, you become an unparalleled hunter of your enemies. Once on each of your turns, you can add your Wisdom modifier to the attack roll or the damage roll of an attack you make against one of your favored enemies. You can choose to use this feature before or after the roll, but before any effects of the roll are applied.",
      },
    ],
  },
  rogue: {
    key: "rogue",
    name: "Rogue",
    description:
      "A scoundrel who uses stealth and trickery to overcome obstacles and enemies, relying on sharp skills, cunning mobility, and deadly Sneak Attacks.",
    facts: {
      hitDie: "d8",
      hitPointsAtLevel1: "8 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Dexterity, Intelligence",
      armorAndWeapons:
        "**Armor:** Light armor\n\n**Weapons:** Simple weapons, [[weapons:crossbow-hand|hand crossbows]], [[weapons:longsword|longswords]], [[weapons:rapier|rapiers]], [[weapons:shortsword|shortswords]]\n\n**Tools:** [[gear:thieves-tools|Thieves’ tools]]",
      skills:
        "Choose four from Acrobatics, Athletics, Deception, Insight, Intimidation, Investigation, Perception, Performance, Persuasion, Sleight of Hand, and Stealth",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a [[weapons:rapier|rapier]] or (b) a [[weapons:shortsword|shortsword]]\n- (a) a [[weapons:shortbow|shortbow]] and [[gear:quiver|quiver]] of 20 [[gear:arrow|arrows]] or (b) a [[weapons:shortsword|shortsword]]\n- (a) a [[gear:burglars-pack|burglar’s pack]], (b) a [[gear:dungeoneers-pack|dungeoneer’s pack]], or (c) an [[gear:explorers-pack|explorer’s pack]]\n- (a) [[armor:leather|Leather armor]], two [[weapons:dagger|daggers]], and [[gear:thieves-tools|thieves’ tools]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Sneak Attack", "Features"],
      rows: [
        ["1st", "+2", "1d6", "Expertise, Sneak Attack, Thieves’ Cant"],
        ["2nd", "+2", "1d6", "Cunning Action"],
        ["3rd", "+2", "2d6", "Roguish Archetype"],
        ["4th", "+2", "2d6", "Ability Score Improvement"],
        ["5th", "+3", "3d6", "Uncanny Dodge"],
        ["6th", "+3", "3d6", "Expertise"],
        ["7th", "+3", "4d6", "Evasion"],
        ["8th", "+3", "4d6", "Ability Score Improvement"],
        ["9th", "+4", "5d6", "Roguish Archetype feature"],
        ["10th", "+4", "5d6", "Ability Score Improvement"],
        ["11th", "+4", "6d6", "Reliable Talent"],
        ["12th", "+4", "6d6", "Ability Score Improvement"],
        ["13th", "+5", "7d6", "Roguish Archetype feature"],
        ["14th", "+5", "7d6", "Blindsense"],
        ["15th", "+5", "8d6", "Slippery Mind"],
        ["16th", "+5", "8d6", "Ability Score Improvement"],
        ["17th", "+6", "9d6", "Roguish Archetype feature"],
        ["18th", "+6", "9d6", "Elusive"],
        ["19th", "+6", "10d6", "Ability Score Improvement"],
        ["20th", "+6", "10d6", "Stroke of Luck"],
      ],
    },
    subclassTitle: "Roguish Archetype",
    subclassesText:
      "Rogues have many features in common, including their emphasis on perfecting their skills, their precise and deadly approach to combat, and their increasingly quick reflexes. But different rogues steer those talents in varying directions, embodied by the rogue archetypes. Your choice of archetype is a reflection of your focus—not necessarily an indication of your chosen profession, but a description of your preferred techniques.",
    features: [
      {
        name: "Expertise",
        level: 1,
        text: "At 1st level, choose two of your skill proficiencies, or one of your skill proficiencies and your proficiency with [[gear:thieves-tools|thieves’ tools]]. Your proficiency bonus is doubled for any ability check you make that uses either of the chosen proficiencies.\n\nAt 6th level, you can choose two more of your proficiencies (in skills or with [[gear:thieves-tools|thieves’ tools]]) to gain this benefit.",
      },
      {
        name: "Sneak Attack",
        level: 1,
        text: "Beginning at 1st level, you know how to strike subtly and exploit a foe’s distraction. Once per turn, you can deal an extra 1d6 damage to one creature you hit with an attack if you have advantage on the attack roll. The attack must use a finesse or a ranged weapon.\n\nYou don’t need advantage on the attack roll if another enemy of the target is within 5 feet of it, that enemy isn’t incapacitated, and you don’t have disadvantage on the attack roll.\n\nThe amount of the extra damage increases as you gain levels in this class, as shown in the Sneak Attack column of the Rogue table.",
      },
      {
        name: "Thieves’ Cant",
        level: 1,
        text: "During your rogue training you learned thieves’ cant, a secret mix of dialect, jargon, and code that allows you to hide messages in seemingly normal conversation. Only another creature that knows thieves’ cant understands such messages. It takes four times longer to convey such a message than it does to speak the same idea plainly.\n\nIn addition, you understand a set of secret signs and symbols used to convey short, simple messages, such as whether an area is dangerous or the territory of a thieves’ guild, whether loot is nearby, or whether the people in an area are easy marks or will provide a safe house for thieves on the run.",
      },
      {
        name: "Cunning Action",
        level: 2,
        text: "Starting at 2nd level, your quick thinking and agility allow you to move and act quickly. You can take a bonus action on each of your turns in combat. This action can be used only to take the Dash, Disengage, or Hide action.",
      },
      {
        name: "Roguish Archetype",
        level: 3,
        text: "At 3rd level, you choose an archetype that you emulate in the exercise of your rogue abilities, such as [[subclasses:thief|Thief]]. Your archetype choice grants you features at 3rd level and then again at 9th, 13th, and 17th level.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 10th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Uncanny Dodge",
        level: 5,
        text: "Starting at 5th level, when an attacker that you can see hits you with an attack, you can use your reaction to halve the attack’s damage against you.",
      },
      {
        name: "Evasion",
        level: 7,
        text: "Beginning at 7th level, you can nimbly dodge out of the way of certain area effects, such as a red dragon’s fiery breath or an _[[spells:ice-storm|ice storm]]_ spell. When you are subjected to an effect that allows you to make a Dexterity saving throw to take only half damage, you instead take no damage if you succeed on the saving throw, and only half damage if you fail.",
      },
      {
        name: "Reliable Talent",
        level: 11,
        text: "By 11th level, you have refined your chosen skills until they approach perfection. Whenever you make an ability check that lets you add your proficiency bonus, you can treat a d20 roll of 9 or lower as a 10.",
      },
      {
        name: "Blindsense",
        level: 14,
        text: "Starting at 14th level, if you are able to hear, you are aware of the location of any hidden or invisible creature within 10 feet of you.",
      },
      {
        name: "Slippery Mind",
        level: 15,
        text: "By 15th level, you have acquired greater mental strength. You gain proficiency in Wisdom saving throws.",
      },
      {
        name: "Elusive",
        level: 18,
        text: "Beginning at 18th level, you are so evasive that attackers rarely gain the upper hand against you. No attack roll has advantage against you while you aren’t incapacitated.",
      },
      {
        name: "Stroke of Luck",
        level: 20,
        text: "At 20th level, you have an uncanny knack for succeeding when you need to. If your attack misses a target within range, you can turn the miss into a hit. Alternatively, if you fail an ability check, you can treat the d20 roll as a 20.\n\nOnce you use this feature, you can’t use it again until you finish a short or long rest.",
      },
    ],
  },
};

export const SRD51_SUBCLASS_PROSE_3: Readonly<Record<string, Srd51SubclassProse>> = {
  "oath-of-devotion": {
    key: "oath-of-devotion",
    classKey: "paladin",
    name: "Oath of Devotion",
    description:
      "The Oath of Devotion binds a paladin to the loftiest ideals of justice, virtue, and order. Sometimes called cavaliers, white knights, or holy warriors, these paladins meet the ideal of the knight in shining armor, acting with honor in pursuit of justice and the greater good. They hold themselves to the highest standards of conduct, and some, for better or worse, hold the rest of the world to the same standards. Many who swear this oath are devoted to gods of law and good and use their gods’ tenets as the measure of their devotion. They hold angels—the perfect servants of good—as their ideals, and incorporate images of angelic wings into their helmets or coats of arms.",
    features: [
      {
        name: "Tenets of Devotion",
        level: 3,
        text: "Though the exact words and strictures of the Oath of Devotion vary, paladins of this oath share these tenets.\n\n**Honesty.** Don’t lie or cheat. Let your word be your promise.\n\n**Courage.** Never fear to act, though caution is wise.\n\n**Compassion.** Aid others, protect the weak, and punish those who threaten them. Show mercy to your foes, but temper it with wisdom.\n\n**Honor.** Treat others with fairness, and let your honorable deeds be an example to them. Do as much good as possible while causing the least amount of harm.\n\n**Duty.** Be responsible for your actions and their consequences, protect those entrusted to your care, and obey those who have just authority over you.",
      },
      {
        name: "Oath Spells",
        level: 3,
        text: "You gain oath spells at the paladin levels listed.\n\n### Oath of Devotion Spells\n\n| Paladin Level | Spells |\n| --- | --- |\n| 3rd | _[[spells:protection-from-evil-and-good|protection from evil and good]]_, _[[spells:sanctuary|sanctuary]]_ |\n| 5th | _[[spells:lesser-restoration|lesser restoration]]_, _[[spells:zone-of-truth|zone of truth]]_ |\n| 9th | _[[spells:beacon-of-hope|beacon of hope]]_, _[[spells:dispel-magic|dispel magic]]_ |\n| 13th | _[[spells:freedom-of-movement|freedom of movement]]_, _[[spells:guardian-of-faith|guardian of faith]]_ |\n| 17th | _[[spells:commune|commune]]_, _[[spells:flame-strike|flame strike]]_ |",
      },
      {
        name: "Channel Divinity",
        level: 3,
        text: "When you take this oath at 3rd level, you gain the following two Channel Divinity options.\n\n**Sacred Weapon.** As an action, you can imbue one weapon that you are holding with positive energy, using your Channel Divinity. For 1 minute, you add your Charisma modifier to attack rolls made with that weapon (with a minimum bonus of +1). The weapon also emits bright light in a 20-foot radius and dim light 20 feet beyond that. If the weapon is not already magical, it becomes magical for the duration.\n\nYou can end this effect on your turn as part of any other action. If you are no longer holding or carrying this weapon, or if you fall unconscious, this effect ends.\n\n**Turn the Unholy.** As an action, you present your [[gear:holy-symbol|holy symbol]] and speak a prayer censuring fiends and undead, using your Channel Divinity. Each fiend or undead that can see or hear you within 30 feet of you must make a Wisdom saving throw. If the creature fails its saving throw, it is turned for 1 minute or until it takes damage.\n\nA turned creature must spend its turns trying to move as far away from you as it can, and it can’t willingly move to a space within 30 feet of you. It also can’t take reactions. For its action, it can use only the Dash action or try to escape from an effect that prevents it from moving. If there’s nowhere to move, the creature can use the Dodge action.",
      },
      {
        name: "Aura of Devotion",
        level: 7,
        text: "Starting at 7th level, you and friendly creatures within 10 feet of you can’t be charmed while you are conscious.\n\nAt 18th level, the range of this aura increases to 30 feet.",
      },
      {
        name: "Purity of Spirit",
        level: 15,
        text: "Beginning at 15th level, you are always under the effects of a _[[spells:protection-from-evil-and-good|protection from evil and good]]_ spell.",
      },
      {
        name: "Holy Nimbus",
        level: 20,
        text: "At 20th level, as an action, you can emanate an aura of sunlight. For 1 minute, bright light shines from you in a 30-foot radius, and dim light shines 30 feet beyond that.\n\nWhenever an enemy creature starts its turn in the bright light, the creature takes 10 radiant damage.\n\nIn addition, for the duration, you have advantage on saving throws against spells cast by fiends or undead.\n\nOnce you use this feature, you can’t use it again until you finish a long rest.",
      },
    ],
  },
  hunter: {
    key: "hunter",
    classKey: "ranger",
    name: "Hunter",
    description:
      "Emulating the Hunter archetype means accepting your place as a bulwark between civilization and the terrors of the wilderness. As you walk the Hunter’s path, you learn specialized techniques for fighting the threats you face, from rampaging ogres and hordes of orcs to towering giants and terrifying dragons.",
    features: [
      {
        name: "Hunter’s Prey",
        level: 3,
        text: "At 3rd level, you gain one of the following features of your choice.\n\n**Colossus Slayer.** Your tenacity can wear down the most potent foes. When you hit a creature with a weapon attack, the creature takes an extra 1d8 damage if it’s below its hit point maximum. You can deal this extra damage only once per turn.\n\n**Giant Killer.** When a Large or larger creature within 5 feet of you hits or misses you with an attack, you can use your reaction to attack that creature immediately after its attack, provided that you can see the creature.\n\n**Horde Breaker.** Once on each of your turns when you make a weapon attack, you can make another attack with the same weapon against a different creature that is within 5 feet of the original target and within range of your weapon.",
      },
      {
        name: "Defensive Tactics",
        level: 7,
        text: "At 7th level, you gain one of the following features of your choice.\n\n**Escape the Horde.** Opportunity attacks against you are made with disadvantage.\n\n**Multiattack Defense.** When a creature hits you with an attack, you gain a +4 bonus to AC against all subsequent attacks made by that creature for the rest of the turn.\n\n**Steel Will.** You have advantage on saving throws against being frightened.",
      },
      {
        name: "Multiattack",
        level: 11,
        text: "At 11th level, you gain one of the following features of your choice.\n\n**Volley.** You can use your action to make a ranged attack against any number of creatures within 10 feet of a point you can see within your weapon’s range. You must have ammunition for each target, as normal, and you make a separate attack roll for each target.\n\n**Whirlwind Attack.** You can use your action to make a melee attack against any number of creatures within 5 feet of you, with a separate attack roll for each target.",
      },
      {
        name: "Superior Hunter’s Defense",
        level: 15,
        text: "At 15th level, you gain one of the following features of your choice.\n\n**Evasion.** When you are subjected to an effect, such as a red dragon’s fiery breath or a _[[spells:lightning-bolt|lightning bolt]]_ spell, that allows you to make a Dexterity saving throw to take only half damage, you instead take no damage if you succeed on the saving throw, and only half damage if you fail.\n\n**Stand Against the Tide.** When a hostile creature misses you with a melee attack, you can use your reaction to force that creature to repeat the same attack against another creature (other than itself) of your choice.\n\n**Uncanny Dodge.** When an attacker that you can see hits you with an attack, you can use your reaction to halve the attack’s damage against you.",
      },
    ],
  },
  thief: {
    key: "thief",
    classKey: "rogue",
    name: "Thief",
    description:
      "You hone your skills in the larcenous arts. Burglars, bandits, cutpurses, and other criminals typically follow this archetype, but so do rogues who prefer to think of themselves as professional treasure seekers, explorers, delvers, and investigators. In addition to improving your agility and stealth, you learn skills useful for delving into ancient ruins, reading unfamiliar languages, and using magic items you normally couldn’t employ.",
    features: [
      {
        name: "Fast Hands",
        level: 3,
        text: "Starting at 3rd level, you can use the bonus action granted by your Cunning Action to make a Dexterity (Sleight of Hand) check, use your [[gear:thieves-tools|thieves’ tools]] to disarm a trap or open a lock, or take the Use an Object action.",
      },
      {
        name: "Second-Story Work",
        level: 3,
        text: "When you choose this archetype at 3rd level, you gain the ability to climb faster than normal; climbing no longer costs you extra movement.\n\nIn addition, when you make a running jump, the distance you cover increases by a number of feet equal to your Dexterity modifier.",
      },
      {
        name: "Supreme Sneak",
        level: 9,
        text: "Starting at 9th level, you have advantage on a Dexterity (Stealth) check if you move no more than half your speed on the same turn.",
      },
      {
        name: "Use Magic Device",
        level: 13,
        text: "By 13th level, you have learned enough about the workings of magic that you can improvise the use of items even when they are not intended for you. You ignore all class, race, and level requirements on the use of magic items.",
      },
      {
        name: "Thief’s Reflexes",
        level: 17,
        text: "When you reach 17th level, you have become adept at laying ambushes and quickly escaping danger. You can take two turns during the first round of any combat. You take your first turn at your normal initiative and your second turn at your initiative minus 10. You can’t use this feature when you are surprised.",
      },
    ],
  },
};
