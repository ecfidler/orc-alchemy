// Offline SRD 5.1 class and subclass prose (Druid, Fighter, Monk) for packages/engine/content/srd51.json (ORC-240).

import { spellSlotColumns } from "./srd51-classes-helpers.ts";
import type { Srd51ClassProse, Srd51SubclassProse } from "./srd51-classes-prose.ts";

export const SRD51_CLASS_PROSE_2: Readonly<Record<string, Srd51ClassProse>> = {
  druid: {
    key: "druid",
    name: "Druid",
    description:
      "A priest of the Old Faith, wielding the powers of nature—moonlight and plant growth, fire and lightning—and adopting animal forms through Wild Shape.",
    facts: {
      hitDie: "d8",
      hitPointsAtLevel1: "8 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Intelligence, Wisdom",
      armorAndWeapons:
        "**Armor:** Light armor, medium armor, [[armor:shield|shields]] (druids will not wear armor or use [[armor:shield|shields]] made of metal)\n\n**Weapons:** [[weapons:club|Clubs]], [[weapons:dagger|daggers]], [[weapons:dart|darts]], [[weapons:javelin|javelins]], [[weapons:mace|maces]], [[weapons:quarterstaff|quarterstaffs]], [[weapons:scimitar|scimitars]], [[weapons:sickle|sickles]], [[weapons:sling|slings]], [[weapons:spear|spears]]\n\n**Tools:** [[gear:herbalism-kit|Herbalism kit]]",
      skills: "Choose two from Arcana, Animal Handling, Insight, Medicine, Nature, Perception, Religion, and Survival",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a wooden [[armor:shield|shield]] or (b) any simple weapon\n- (a) a [[weapons:scimitar|scimitar]] or (b) any simple melee weapon\n- [[armor:leather|Leather armor]], an [[gear:explorers-pack|explorer’s pack]], and a druidic focus",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features", "Cantrips Known", ...spellSlotColumns(9)],
      rows: [
        ["1st", "+2", "Druidic, Spellcasting", "2", "2", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["2nd", "+2", "Wild Shape, Druid Circle", "2", "3", "—", "—", "—", "—", "—", "—", "—", "—"],
        ["3rd", "+2", "—", "2", "4", "2", "—", "—", "—", "—", "—", "—", "—"],
        ["4th", "+2", "Wild Shape improvement, Ability Score Improvement", "3", "4", "3", "—", "—", "—", "—", "—", "—", "—"],
        ["5th", "+3", "—", "3", "4", "3", "2", "—", "—", "—", "—", "—", "—"],
        ["6th", "+3", "Druid Circle feature", "3", "4", "3", "3", "—", "—", "—", "—", "—", "—"],
        ["7th", "+3", "—", "3", "4", "3", "3", "1", "—", "—", "—", "—", "—"],
        ["8th", "+3", "Wild Shape improvement, Ability Score Improvement", "3", "4", "3", "3", "2", "—", "—", "—", "—", "—"],
        ["9th", "+4", "—", "3", "4", "3", "3", "3", "1", "—", "—", "—", "—"],
        ["10th", "+4", "Druid Circle feature", "4", "4", "3", "3", "3", "2", "—", "—", "—", "—"],
        ["11th", "+4", "—", "4", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["12th", "+4", "Ability Score Improvement", "4", "4", "3", "3", "3", "2", "1", "—", "—", "—"],
        ["13th", "+5", "—", "4", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["14th", "+5", "Druid Circle feature", "4", "4", "3", "3", "3", "2", "1", "1", "—", "—"],
        ["15th", "+5", "—", "4", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["16th", "+5", "Ability Score Improvement", "4", "4", "3", "3", "3", "2", "1", "1", "1", "—"],
        ["17th", "+6", "—", "4", "4", "3", "3", "3", "2", "1", "1", "1", "1"],
        ["18th", "+6", "Timeless Body, Beast Spells", "4", "4", "3", "3", "3", "3", "1", "1", "1", "1"],
        ["19th", "+6", "Ability Score Improvement", "4", "4", "3", "3", "3", "3", "2", "1", "1", "1"],
        ["20th", "+6", "Archdruid", "4", "4", "3", "3", "3", "3", "2", "2", "1", "1"],
      ],
    },
    subclassTitle: "Druid Circle",
    subclassesText: "",
    features: [
      {
        name: "Druidic",
        level: 1,
        text: "You know Druidic, the secret language of druids. You can speak the language and use it to leave hidden messages. You and others who know this language automatically spot such a message. Others spot the message’s presence with a successful DC 15 Wisdom (Perception) check but can’t decipher it without magic.",
      },
      {
        name: "Spellcasting",
        level: 1,
        text: "Drawing on the divine essence of nature itself, you can cast spells to shape that essence to your will.\n\n### Cantrips\n\nAt 1st level, you know two cantrips of your choice from the druid spell list. You learn additional druid cantrips of your choice at higher levels, as shown in the Cantrips Known column of the Druid table.\n\n### Preparing and Casting Spells\n\nThe Druid table shows how many spell slots you have to cast your spells of 1st level and higher. To cast one of these druid spells, you must expend a slot of the spell’s level or higher. You regain all expended spell slots when you finish a long rest.\n\nYou prepare the list of druid spells that are available for you to cast, choosing from the druid spell list. When you do so, choose a number of druid spells equal to your Wisdom modifier + your druid level (minimum of one spell). The spells must be of a level for which you have spell slots.\n\nFor example, if you are a 3rd-level druid, you have four 1st-level and two 2nd-level spell slots. With a Wisdom of 16, your list of prepared spells can include six spells of 1st or 2nd level, in any combination. If you prepare the 1st-level spell _[[spells:cure-wounds|cure wounds]]_, you can cast it using a 1st-level or 2nd-level slot. Casting the spell doesn’t remove it from your list of prepared spells.\n\nYou can also change your list of prepared spells when you finish a long rest. Preparing a new list of druid spells requires time spent in prayer and meditation: at least 1 minute per spell level for each spell on your list.\n\n### Spellcasting Ability\n\nWisdom is your spellcasting ability for your druid spells, since your magic draws upon your devotion and attunement to nature. You use your Wisdom whenever a spell refers to your spellcasting ability. In addition, you use your Wisdom modifier when setting the saving throw DC for a druid spell you cast and when making an attack roll with one.\n\n**Spell save DC =** 8 + your proficiency bonus + your Wisdom modifier\n\n**Spell attack modifier =** your proficiency bonus + your Wisdom modifier\n\n### Ritual Casting\n\nYou can cast a druid spell as a ritual if that spell has the ritual tag and you have the spell prepared.\n\n### Spellcasting Focus\n\nYou can use a druidic focus (see “Equipment”) as a spellcasting focus for your druid spells.\n\n### Sacred Plants and Wood\n\nA druid holds certain plants to be sacred, particularly alder, ash, birch, elder, hazel, holly, juniper, mistletoe, oak, rowan, willow, and yew. Druids often use such plants as part of a spellcasting focus, incorporating lengths of oak or yew or sprigs of mistletoe.\n\nSimilarly, a druid uses such woods to make other objects, such as weapons and [[armor:shield|shields]]. Yew is associated with death and rebirth, so weapon handles for [[weapons:scimitar|scimitars]] or [[weapons:sickle|sickles]] might be fashioned from it. Ash is associated with life and oak with strength. These woods make excellent hafts or whole weapons, such as [[weapons:club|clubs]] or [[weapons:quarterstaff|quarterstaffs]], as well as [[armor:shield|shields]]. Alder is associated with air, and it might be used for thrown weapons, such as [[weapons:dart|darts]] or [[weapons:javelin|javelins]].\n\nDruids from regions that lack the plants described here have chosen other plants to take on similar uses. For instance, a druid of a desert region might value the yucca tree and cactus plants.",
      },
      {
        name: "Wild Shape",
        level: 2,
        text: "Starting at 2nd level, you can use your action to magically assume the shape of a beast that you have seen before. You can use this feature twice. You regain expended uses when you finish a short or long rest.\n\nYour druid level determines the beasts you can transform into, as shown in the Beast Shapes table. At 2nd level, for example, you can transform into any beast that has a challenge rating of 1/4 or lower that doesn’t have a flying or swimming speed.\n\n### Beast Shapes\n\n| Level | Max. CR | Limitations | Example |\n| --- | --- | --- | --- |\n| 2nd | 1/4 | No flying or swimming speed | [[monsters:wolf|Wolf]] |\n| 4th | 1/2 | No flying speed | [[monsters:crocodile|Crocodile]] |\n| 8th | 1 | — | [[monsters:giant-eagle|Giant eagle]] |\n\nYou can stay in a beast shape for a number of hours equal to half your druid level (rounded down). You then revert to your normal form unless you expend another use of this feature. You can revert to your normal form earlier by using a bonus action on your turn. You automatically revert if you fall unconscious, drop to 0 hit points, or die.\n\nWhile you are transformed, the following rules apply:\n\n- Your game statistics are replaced by the statistics of the beast, but you retain your alignment, personality, and Intelligence, Wisdom, and Charisma scores. You also retain all of your skill and saving throw proficiencies, in addition to gaining those of the creature. If the creature has the same proficiency as you and the bonus in its stat block is higher than yours, use the creature’s bonus instead of yours. If the creature has any legendary or lair actions, you can’t use them.\n- When you transform, you assume the beast’s hit points and Hit Dice. When you revert to your normal form, you return to the number of hit points you had before you transformed. However, if you revert as a result of dropping to 0 hit points, any excess damage carries over to your normal form. For example, if you take 10 damage in animal form and have only 1 hit point left, you revert and take 9 damage. As long as the excess damage doesn’t reduce your normal form to 0 hit points, you aren’t knocked unconscious.\n- You can’t cast spells, and your ability to speak or take any action that requires hands is limited to the capabilities of your beast form. Transforming doesn’t break your concentration on a spell you’ve already cast, however, or prevent you from taking actions that are part of a spell, such as _[[spells:call-lightning|call lightning]]_, that you’ve already cast.\n- You retain the benefit of any features from your class, race, or other source and can use them if the new form is physically capable of doing so. However, you can’t use any of your special senses, such as darkvision, unless your new form also has that sense.\n- You choose whether your equipment falls to the ground in your space, merges into your new form, or is worn by it. Worn equipment functions as normal, but the GM decides whether it is practical for the new form to wear a piece of equipment, based on the creature’s shape and size. Your equipment doesn’t change size or shape to match the new form, and any equipment that the new form can’t wear must either fall to the ground or merge with it. Equipment that merges with the form has no effect until you leave the form.",
      },
      {
        name: "Druid Circle",
        level: 2,
        text: "At 2nd level, you choose to identify with a circle of druids, such as the [[subclasses:circle-of-the-land|Circle of the Land]]. Your choice grants you features at 2nd level and again at 6th, 10th, and 14th level.\n\n### Druids and the Gods\n\nSome druids venerate the forces of nature themselves, but most druids are devoted to one of the many nature deities worshiped in the multiverse (the lists of gods in appendix PH-B include many such deities). The worship of these deities is often considered a more ancient tradition than the faiths of clerics and urbanized peoples.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Timeless Body",
        level: 18,
        text: "Starting at 18th level, the primal magic that you wield causes you to age more slowly. For every 10 years that pass, your body ages only 1 year.",
      },
      {
        name: "Beast Spells",
        level: 18,
        text: "Beginning at 18th level, you can cast many of your druid spells in any shape you assume using Wild Shape. You can perform the somatic and verbal components of a druid spell while in a beast shape, but you aren’t able to provide material components.",
      },
      {
        name: "Archdruid",
        level: 20,
        text: "At 20th level, you can use your Wild Shape an unlimited number of times.\n\nAdditionally, you can ignore the verbal and somatic components of your druid spells, as well as any material components that lack a cost and aren’t consumed by a spell. You gain this benefit in both your normal shape and your beast shape from Wild Shape.",
      },
    ],
  },
  fighter: {
    key: "fighter",
    name: "Fighter",
    description: "A master of martial combat, skilled with a variety of weapons and armor, combining disciplined technique, endurance, and relentless attacks.",
    facts: {
      hitDie: "d10",
      hitPointsAtLevel1: "10 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Strength, Constitution",
      armorAndWeapons: "**Armor:** All armor, [[armor:shield|shields]]\n\n**Weapons:** Simple weapons, martial weapons\n\n**Tools:** None",
      skills: "Choose two skills from Acrobatics, Animal Handling, Athletics, History, Insight, Intimidation, Perception, and Survival",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) [[armor:chain-mail|chain mail]] or (b) [[armor:leather|leather armor]], [[weapons:longbow|longbow]], and 20 [[gear:arrow|arrows]]\n- (a) a martial weapon and a [[armor:shield|shield]] or (b) two martial weapons\n- (a) a [[weapons:crossbow-light|light crossbow]] and 20 [[gear:crossbow-bolt|bolts]] or (b) two [[weapons:handaxe|handaxes]]\n- (a) a [[gear:dungeoneers-pack|dungeoneer’s pack]] or (b) an [[gear:explorers-pack|explorer’s pack]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Features"],
      rows: [
        ["1st", "+2", "Fighting Style, Second Wind"],
        ["2nd", "+2", "Action Surge (one use)"],
        ["3rd", "+2", "Martial Archetype"],
        ["4th", "+2", "Ability Score Improvement"],
        ["5th", "+3", "Extra Attack"],
        ["6th", "+3", "Ability Score Improvement"],
        ["7th", "+3", "Martial Archetype feature"],
        ["8th", "+3", "Ability Score Improvement"],
        ["9th", "+4", "Indomitable (one use)"],
        ["10th", "+4", "Martial Archetype feature"],
        ["11th", "+4", "Extra Attack (2)"],
        ["12th", "+4", "Ability Score Improvement"],
        ["13th", "+5", "Indomitable (two uses)"],
        ["14th", "+5", "Ability Score Improvement"],
        ["15th", "+5", "Martial Archetype feature"],
        ["16th", "+5", "Ability Score Improvement"],
        ["17th", "+6", "Action Surge (two uses), Indomitable (three uses)"],
        ["18th", "+6", "Martial Archetype feature"],
        ["19th", "+6", "Ability Score Improvement"],
        ["20th", "+6", "Extra Attack (3)"],
      ],
    },
    subclassTitle: "Martial Archetype",
    subclassesText:
      "Different fighters choose different approaches to perfecting their fighting prowess. The martial archetype you choose to emulate reflects your approach.",
    features: [
      {
        name: "Fighting Style",
        level: 1,
        text: "You adopt a particular style of fighting as your specialty. Choose one of the following options. You can’t take a Fighting Style option more than once, even if you later get to choose again.\n\n### Archery\n\nYou gain a +2 bonus to attack rolls you make with ranged weapons.\n\n### Defense\n\nWhile you are wearing armor, you gain a +1 bonus to AC.\n\n### Dueling\n\nWhen you are wielding a melee weapon in one hand and no other weapons, you gain a +2 bonus to damage rolls with that weapon.\n\n### Great Weapon Fighting\n\nWhen you roll a 1 or 2 on a damage die for an attack you make with a melee weapon that you are wielding with two hands, you can reroll the die and must use the new roll, even if the new roll is a 1 or a 2. The weapon must have the two-handed or versatile property for you to gain this benefit.\n\n### Protection\n\nWhen a creature you can see attacks a target other than you that is within 5 feet of you, you can use your reaction to impose disadvantage on the attack roll. You must be wielding a [[armor:shield|shield]].\n\n### Two-Weapon Fighting\n\nWhen you engage in two-weapon fighting, you can add your ability modifier to the damage of the second attack.",
      },
      {
        name: "Second Wind",
        level: 1,
        text: "You have a limited well of stamina that you can draw on to protect yourself from harm. On your turn, you can use a bonus action to regain hit points equal to 1d10 + your fighter level. Once you use this feature, you must finish a short or long rest before you can use it again.",
      },
      {
        name: "Action Surge",
        level: 2,
        text: "Starting at 2nd level, you can push yourself beyond your normal limits for a moment. On your turn, you can take one additional action on top of your regular action and a possible bonus action.\n\nOnce you use this feature, you must finish a short or long rest before you can use it again. Starting at 17th level, you can use it twice before a rest, but only once on the same turn.",
      },
      {
        name: "Martial Archetype",
        level: 3,
        text: "At 3rd level, you choose an archetype that you strive to emulate in your combat styles and techniques, such as [[subclasses:champion|Champion]]. The archetype you choose grants you features at 3rd level and again at 7th, 10th, 15th, and 18th level.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 6th, 8th, 12th, 14th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Extra Attack",
        level: 5,
        text: "Beginning at 5th level, you can attack twice, instead of once, whenever you take the Attack action on your turn.\n\nThe number of attacks increases to three when you reach 11th level in this class and to four when you reach 20th level in this class.",
      },
      {
        name: "Indomitable",
        level: 9,
        text: "Beginning at 9th level, you can reroll a saving throw that you fail. If you do so, you must use the new roll, and you can’t use this feature again until you finish a long rest.\n\nYou can use this feature twice between long rests starting at 13th level and three times between long rests starting at 17th level.",
      },
    ],
  },
  monk: {
    key: "monk",
    name: "Monk",
    description: "A master of martial arts, harnessing the power of the body in pursuit of physical and spiritual perfection through ki and unarmored speed.",
    facts: {
      hitDie: "d8",
      hitPointsAtLevel1: "8 + your Constitution modifier",
    },
    proficiencies: {
      savingThrows: "Strength, Dexterity",
      armorAndWeapons:
        "**Armor:** None\n\n**Weapons:** Simple weapons, [[weapons:shortsword|shortswords]]\n\n**Tools:** Choose one type of artisan’s tools or one musical instrument",
      skills: "Choose two from Acrobatics, Athletics, History, Insight, Religion, and Stealth",
      startingEquipment:
        "You start with the following equipment, in addition to the equipment granted by your background:\n\n- (a) a [[weapons:shortsword|shortsword]] or (b) any simple weapon\n- (a) a [[gear:dungeoneers-pack|dungeoneer’s pack]] or (b) an [[gear:explorers-pack|explorer’s pack]]\n- 10 [[weapons:dart|darts]]",
    },
    table: {
      columns: ["Level", "Proficiency Bonus", "Martial Arts", "Ki Points", "Unarmored Movement", "Features"],
      rows: [
        ["1st", "+2", "1d4", "—", "—", "Unarmored Defense, Martial Arts"],
        ["2nd", "+2", "1d4", "2", "+10 ft.", "Ki, Unarmored Movement"],
        ["3rd", "+2", "1d4", "3", "+10 ft.", "Monastic Tradition, Deflect Missiles"],
        ["4th", "+2", "1d4", "4", "+10 ft.", "Ability Score Improvement, Slow Fall"],
        ["5th", "+3", "1d6", "5", "+10 ft.", "Extra Attack, Stunning Strike"],
        ["6th", "+3", "1d6", "6", "+15 ft.", "Ki-Empowered Strikes, Monastic Tradition feature"],
        ["7th", "+3", "1d6", "7", "+15 ft.", "Evasion, Stillness of Mind"],
        ["8th", "+3", "1d6", "8", "+15 ft.", "Ability Score Improvement"],
        ["9th", "+4", "1d6", "9", "+15 ft.", "Unarmored Movement improvement"],
        ["10th", "+4", "1d6", "10", "+20 ft.", "Purity of Body"],
        ["11th", "+4", "1d8", "11", "+20 ft.", "Monastic Tradition feature"],
        ["12th", "+4", "1d8", "12", "+20 ft.", "Ability Score Improvement"],
        ["13th", "+5", "1d8", "13", "+20 ft.", "Tongue of the Sun and Moon"],
        ["14th", "+5", "1d8", "14", "+25 ft.", "Diamond Soul"],
        ["15th", "+5", "1d8", "15", "+25 ft.", "Timeless Body"],
        ["16th", "+5", "1d8", "16", "+25 ft.", "Ability Score Improvement"],
        ["17th", "+6", "1d10", "17", "+25 ft.", "Monastic Tradition feature"],
        ["18th", "+6", "1d10", "18", "+30 ft.", "Empty Body"],
        ["19th", "+6", "1d10", "19", "+30 ft.", "Ability Score Improvement"],
        ["20th", "+6", "1d10", "20", "+30 ft.", "Perfect Self"],
      ],
    },
    subclassTitle: "Monastic Tradition",
    subclassesText:
      "Three traditions of monastic pursuit are common in the monasteries scattered across the multiverse. Most monasteries practice one tradition exclusively, but a few honor the three traditions and instruct each monk according to his or her aptitude and interest. All three traditions rely on the same basic techniques, diverging as the student grows more adept. Thus, a monk need choose a tradition only upon reaching 3rd level.",
    features: [
      {
        name: "Unarmored Defense",
        level: 1,
        text: "Beginning at 1st level, while you are wearing no armor and not wielding a [[armor:shield|shield]], your AC equals 10 + your Dexterity modifier + your Wisdom modifier.",
      },
      {
        name: "Martial Arts",
        level: 1,
        text: "At 1st level, your practice of martial arts gives you mastery of combat styles that use unarmed strikes and monk weapons, which are [[weapons:shortsword|shortswords]] and any simple melee weapons that don’t have the two-handed or heavy property.\n\nYou gain the following benefits while you are unarmed or wielding only monk weapons and you aren’t wearing armor or wielding a [[armor:shield|shield]]:\n\n- You can use Dexterity instead of Strength for the attack and damage rolls of your unarmed strikes and monk weapons.\n- You can roll a d4 in place of the normal damage of your unarmed strike or monk weapon. This die changes as you gain monk levels, as shown in the Martial Arts column of the Monk table.\n- When you use the Attack action with an unarmed strike or a monk weapon on your turn, you can make one unarmed strike as a bonus action. For example, if you take the Attack action and attack with a [[weapons:quarterstaff|quarterstaff]], you can also make an unarmed strike as a bonus action, assuming you haven’t already taken a bonus action this turn.\n\nCertain monasteries use specialized forms of the monk weapons. For example, you might use a [[weapons:club|club]] that is two lengths of wood connected by a short chain (called a nunchaku) or a [[weapons:sickle|sickle]] with a shorter, straighter blade (called a kama). Whatever name you use for a monk weapon, you can use the game statistics provided for the weapon.",
      },
      {
        name: "Ki",
        level: 2,
        text: "Starting at 2nd level, your training allows you to harness the mystic energy of ki. Your access to this energy is represented by a number of ki points. Your monk level determines the number of points you have, as shown in the Ki Points column of the Monk table.\n\nYou can spend these points to fuel various ki features. You start knowing three such features: Flurry of Blows, Patient Defense, and Step of the Wind. You learn more ki features as you gain levels in this class.\n\nWhen you spend a ki point, it is unavailable until you finish a short or long rest, at the end of which you draw all of your expended ki back into yourself. You must spend at least 30 minutes of the rest meditating to regain your ki points.\n\nSome of your ki features require your target to make a saving throw to resist the feature’s effects. The saving throw DC is calculated as follows:\n\n**Ki save DC =** 8 + your proficiency bonus + your Wisdom modifier\n\n### Flurry of Blows\n\nImmediately after you take the Attack action on your turn, you can spend 1 ki point to make two unarmed strikes as a bonus action.\n\n### Patient Defense\n\nYou can spend 1 ki point to take the Dodge action as a bonus action on your turn.\n\n### Step of the Wind\n\nYou can spend 1 ki point to take the Disengage or Dash action as a bonus action on your turn, and your jump distance is doubled for the turn.",
      },
      {
        name: "Unarmored Movement",
        level: 2,
        text: "Starting at 2nd level, your speed increases by 10 feet while you are not wearing armor or wielding a [[armor:shield|shield]]. This bonus increases when you reach certain monk levels, as shown in the Monk table.\n\nAt 9th level, you gain the ability to move along vertical surfaces and across liquids on your turn without falling during the move.",
      },
      {
        name: "Monastic Tradition",
        level: 3,
        text: "When you reach 3rd level, you commit yourself to a monastic tradition, such as the [[subclasses:way-of-the-open-hand|Way of the Open Hand]]. Your tradition grants you features at 3rd level and again at 6th, 11th, and 17th level.",
      },
      {
        name: "Deflect Missiles",
        level: 3,
        text: "Starting at 3rd level, you can use your reaction to deflect or catch the missile when you are hit by a ranged weapon attack. When you do so, the damage you take from the attack is reduced by 1d10 + your Dexterity modifier + your monk level.\n\nIf you reduce the damage to 0, you can catch the missile if it is small enough for you to hold in one hand and you have at least one hand free. If you catch a missile in this way, you can spend 1 ki point to make a ranged attack with the weapon or piece of ammunition you just caught, as part of the same reaction. You make this attack with proficiency, regardless of your weapon proficiencies, and the missile counts as a monk weapon for the attack, which has a normal range of 20 feet and a long range of 60 feet.",
      },
      {
        name: "Ability Score Improvement",
        level: 4,
        text: "When you reach 4th level, and again at 8th, 12th, 16th, and 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can’t increase an ability score above 20 using this feature.",
      },
      {
        name: "Slow Fall",
        level: 4,
        text: "Beginning at 4th level, you can use your reaction when you fall to reduce any falling damage you take by an amount equal to five times your monk level.",
      },
      {
        name: "Extra Attack",
        level: 5,
        text: "Beginning at 5th level, you can attack twice, instead of once, whenever you take the Attack action on your turn.",
      },
      {
        name: "Stunning Strike",
        level: 5,
        text: "Starting at 5th level, you can interfere with the flow of ki in an opponent’s body. When you hit another creature with a melee weapon attack, you can spend 1 ki point to attempt a stunning strike. The target must succeed on a Constitution saving throw or be stunned until the end of your next turn.",
      },
      {
        name: "Ki-Empowered Strikes",
        level: 6,
        text: "Starting at 6th level, your unarmed strikes count as magical for the purpose of overcoming resistance and immunity to nonmagical attacks and damage.",
      },
      {
        name: "Evasion",
        level: 7,
        text: "At 7th level, your instinctive agility lets you dodge out of the way of certain area effects, such as a blue dragon’s lightning breath or a _[[spells:fireball|fireball]]_ spell. When you are subjected to an effect that allows you to make a Dexterity saving throw to take only half damage, you instead take no damage if you succeed on the saving throw, and only half damage if you fail.",
      },
      {
        name: "Stillness of Mind",
        level: 7,
        text: "Starting at 7th level, you can use your action to end one effect on yourself that is causing you to be charmed or frightened.",
      },
      {
        name: "Purity of Body",
        level: 10,
        text: "At 10th level, your mastery of the ki flowing through you makes you immune to disease and poison.",
      },
      {
        name: "Tongue of the Sun and Moon",
        level: 13,
        text: "Starting at 13th level, you learn to touch the ki of other minds so that you understand all spoken languages. Moreover, any creature that can understand a language can understand what you say.",
      },
      {
        name: "Diamond Soul",
        level: 14,
        text: "Beginning at 14th level, your mastery of ki grants you proficiency in all saving throws.\n\nAdditionally, whenever you make a saving throw and fail, you can spend 1 ki point to reroll it and take the second result.",
      },
      {
        name: "Timeless Body",
        level: 15,
        text: "At 15th level, your ki sustains you so that you suffer none of the frailty of old age, and you can’t be aged magically. You can still die of old age, however. In addition, you no longer need food or water.",
      },
      {
        name: "Empty Body",
        level: 18,
        text: "Beginning at 18th level, you can use your action to spend 4 ki points to become invisible for 1 minute. During that time, you also have resistance to all damage but force damage.\n\nAdditionally, you can spend 8 ki points to cast the _[[spells:astral-projection|astral projection]]_ spell, without needing material components. When you do so, you can’t take any other creatures with you.",
      },
      {
        name: "Perfect Self",
        level: 20,
        text: "At 20th level, when you roll for initiative and have no ki points remaining, you regain 4 ki points.",
      },
    ],
  },
};

export const SRD51_SUBCLASS_PROSE_2: Readonly<Record<string, Srd51SubclassProse>> = {
  "circle-of-the-land": {
    key: "circle-of-the-land",
    classKey: "druid",
    name: "Circle of the Land",
    description:
      "The Circle of the Land is made up of mystics and sages who safeguard ancient knowledge and rites through a vast oral tradition. These druids meet within sacred circles of trees or standing stones to whisper primal secrets in Druidic. The circle’s wisest members preside as the chief priests of communities that hold to the Old Faith and serve as advisors to the rulers of those folk. As a member of this circle, your magic is influenced by the land where you were initiated into the circle’s mysterious rites.",
    features: [
      {
        name: "Bonus Cantrip",
        level: 2,
        text: "When you choose this circle at 2nd level, you learn one additional druid cantrip of your choice.",
      },
      {
        name: "Natural Recovery",
        level: 2,
        text: "Starting at 2nd level, you can regain some of your magical energy by sitting in meditation and communing with nature. During a short rest, you choose expended spell slots to recover. The spell slots can have a combined level that is equal to or less than half your druid level (rounded up), and none of the slots can be 6th level or higher. You can’t use this feature again until you finish a long rest.\n\nFor example, when you are a 4th-level druid, you can recover up to two levels worth of spell slots. You can recover either a 2nd-level slot or two 1st-level slots.",
      },
      {
        name: "Circle Spells",
        level: 3,
        text: "Your mystical connection to the land infuses you with the ability to cast certain spells. At 3rd, 5th, 7th, and 9th level you gain access to circle spells connected to the land where you became a druid. Choose that land—arctic, coast, desert, forest, grassland, mountain, or swamp—and consult the associated list of spells.\n\nOnce you gain access to a circle spell, you always have it prepared, and it doesn’t count against the number of spells you can prepare each day. If you gain access to a spell that doesn’t appear on the druid spell list, the spell is nonetheless a druid spell for you.\n\n### Arctic\n\n| Druid Level | Circle Spells |\n| --- | --- |\n| 3rd | _[[spells:hold-person|hold person]]_, _[[spells:spike-growth|spike growth]]_ |\n| 5th | _[[spells:sleet-storm|sleet storm]]_, _[[spells:slow|slow]]_ |\n| 7th | _[[spells:freedom-of-movement|freedom of movement]]_, _[[spells:ice-storm|ice storm]]_ |\n| 9th | _[[spells:commune-with-nature|commune with nature]]_, _[[spells:cone-of-cold|cone of cold]]_ |\n\n### Coast\n\n| Druid Level | Circle Spells |\n| --- | --- |\n| 3rd | _[[spells:mirror-image|mirror image]]_, _[[spells:misty-step|misty step]]_ |\n| 5th | _[[spells:water-breathing|water breathing]]_, _[[spells:water-walk|water walk]]_ |\n| 7th | _[[spells:control-water|control water]]_, _[[spells:freedom-of-movement|freedom of movement]]_ |\n| 9th | _[[spells:conjure-elemental|conjure elemental]]_, _[[spells:scrying|scrying]]_ |\n\n### Desert\n\n| Druid Level | Circle Spells |\n| --- | --- |\n| 3rd | _[[spells:blur|blur]]_, _[[spells:silence|silence]]_ |\n| 5th | _[[spells:create-food-and-water|create food and water]]_, _[[spells:protection-from-energy|protection from energy]]_ |\n| 7th | _[[spells:blight|blight]]_, _[[spells:hallucinatory-terrain|hallucinatory terrain]]_ |\n| 9th | _[[spells:insect-plague|insect plague]]_, _[[spells:wall-of-stone|wall of stone]]_ |\n\n### Forest\n\n| Druid Level | Circle Spells |\n| --- | --- |\n| 3rd | _[[spells:barkskin|barkskin]]_, _[[spells:spider-climb|spider climb]]_ |\n| 5th | _[[spells:call-lightning|call lightning]]_, _[[spells:plant-growth|plant growth]]_ |\n| 7th | _[[spells:divination|divination]]_, _[[spells:freedom-of-movement|freedom of movement]]_ |\n| 9th | _[[spells:commune-with-nature|commune with nature]]_, _[[spells:tree-stride|tree stride]]_ |\n\n### Grassland\n\n| Druid Level | Circle Spells |\n| --- | --- |\n| 3rd | _[[spells:invisibility|invisibility]]_, _[[spells:pass-without-trace|pass without trace]]_ |\n| 5th | _[[spells:daylight|daylight]]_, _[[spells:haste|haste]]_ |\n| 7th | _[[spells:divination|divination]]_, _[[spells:freedom-of-movement|freedom of movement]]_ |\n| 9th | _[[spells:dream|dream]]_, _[[spells:insect-plague|insect plague]]_ |\n\n### Mountain\n\n| Druid Level | Circle Spells |\n| --- | --- |\n| 3rd | _[[spells:spider-climb|spider climb]]_, _[[spells:spike-growth|spike growth]]_ |\n| 5th | _[[spells:lightning-bolt|lightning bolt]]_, _[[spells:meld-into-stone|meld into stone]]_ |\n| 7th | _[[spells:stone-shape|stone shape]]_, _[[spells:stoneskin|stoneskin]]_ |\n| 9th | _[[spells:passwall|passwall]]_, _[[spells:wall-of-stone|wall of stone]]_ |\n\n### Swamp\n\n| Druid Level | Circle Spells |\n| --- | --- |\n| 3rd | _[[spells:acid-arrow|acid arrow]]_, _[[spells:darkness|darkness]]_ |\n| 5th | _[[spells:water-walk|water walk]]_, _[[spells:stinking-cloud|stinking cloud]]_ |\n| 7th | _[[spells:freedom-of-movement|freedom of movement]]_, _[[spells:locate-creature|locate creature]]_ |\n| 9th | _[[spells:insect-plague|insect plague]]_, _[[spells:scrying|scrying]]_ |",
      },
      {
        name: "Land’s Stride",
        level: 6,
        text: "Starting at 6th level, moving through nonmagical difficult terrain costs you no extra movement. You can also pass through nonmagical plants without being slowed by them and without taking damage from them if they have thorns, spines, or a similar hazard.\n\nIn addition, you have advantage on saving throws against plants that are magically created or manipulated to impede movement, such those created by the _[[spells:entangle|entangle]]_ spell.",
      },
      {
        name: "Nature’s Ward",
        level: 10,
        text: "When you reach 10th level, you can’t be charmed or frightened by elementals or fey, and you are immune to poison and disease.",
      },
      {
        name: "Nature’s Sanctuary",
        level: 14,
        text: "When you reach 14th level, creatures of the natural world sense your connection to nature and become hesitant to attack you. When a beast or plant creature attacks you, that creature must make a Wisdom saving throw against your druid spell save DC. On a failed save, the creature must choose a different target, or the attack automatically misses. On a successful save, the creature is immune to this effect for 24 hours. The creature is aware of this effect before it makes its attack against you.",
      },
    ],
  },
  champion: {
    key: "champion",
    classKey: "fighter",
    name: "Champion",
    description:
      "The archetypal Champion focuses on the development of raw physical power honed to deadly perfection. Those who model themselves on this archetype combine rigorous training with physical excellence to deal devastating blows.",
    features: [
      {
        name: "Improved Critical",
        level: 3,
        text: "Beginning when you choose this archetype at 3rd level, your weapon attacks score a critical hit on a roll of 19 or 20.",
      },
      {
        name: "Remarkable Athlete",
        level: 7,
        text: "Starting at 7th level, you can add half your proficiency bonus (round up) to any Strength, Dexterity, or Constitution check you make that doesn’t already use your proficiency bonus.\n\nIn addition, when you make a running long jump, the distance you can cover increases by a number of feet equal to your Strength modifier.",
      },
      {
        name: "Additional Fighting Style",
        level: 10,
        text: "At 10th level, you can choose a second option from the Fighting Style class feature.",
      },
      {
        name: "Superior Critical",
        level: 15,
        text: "Starting at 15th level, your weapon attacks score a critical hit on a roll of 18–20.",
      },
      {
        name: "Survivor",
        level: 18,
        text: "At 18th level, you attain the pinnacle of resilience in battle. At the start of each of your turns, you regain hit points equal to 5 + your Constitution modifier if you have no more than half of your hit points left. You don’t gain this benefit if you have 0 hit points.",
      },
    ],
  },
  "way-of-the-open-hand": {
    key: "way-of-the-open-hand",
    classKey: "monk",
    name: "Way of the Open Hand",
    description:
      "Monks of the Way of the Open Hand are the ultimate masters of martial arts combat, whether armed or unarmed. They learn techniques to push and trip their opponents, manipulate ki to heal damage to their bodies, and practice advanced meditation that can protect them from harm.",
    features: [
      {
        name: "Open Hand Technique",
        level: 3,
        text: "Starting when you choose this tradition at 3rd level, you can manipulate your enemy’s ki when you harness your own. Whenever you hit a creature with one of the attacks granted by your Flurry of Blows, you can impose one of the following effects on that target:\n\n- It must succeed on a Dexterity saving throw or be knocked prone.\n- It must make a Strength saving throw. If it fails, you can push it up to 15 feet away from you.\n- It can’t take reactions until the end of your next turn.",
      },
      {
        name: "Wholeness of Body",
        level: 6,
        text: "At 6th level, you gain the ability to heal yourself. As an action, you can regain hit points equal to three times your monk level. You must finish a long rest before you can use this feature again.",
      },
      {
        name: "Tranquility",
        level: 11,
        text: "Beginning at 11th level, you can enter a special meditation that surrounds you with an aura of peace. At the end of a long rest, you gain the effect of a _[[spells:sanctuary|sanctuary]]_ spell that lasts until the start of your next long rest (the spell can end early as normal). The saving throw DC for the spell equals 8 + your Wisdom modifier + your proficiency bonus.",
      },
      {
        name: "Quivering Palm",
        level: 17,
        text: "At 17th level, you gain the ability to set up lethal vibrations in someone’s body. When you hit a creature with an unarmed strike, you can spend 3 ki points to start these imperceptible vibrations, which last for a number of days equal to your monk level. The vibrations are harmless unless you use your action to end them. To do so, you and the target must be on the same plane of existence. When you use this action, the creature must make a Constitution saving throw. If it fails, it is reduced to 0 hit points. If it succeeds, it takes 10d10 necrotic damage.\n\nYou can have only one creature under the effect of this feature at a time. You can choose to end the vibrations harmlessly without using an action.",
      },
    ],
  },
};
