// Offline SRD 5.1 Compendium prose for Acolyte background, Grappler feat,
// all 32 Eldritch Invocations, and all 3 Pact Boons (ORC-541).

import type { BackgroundFacts2014, ProseBlock2014, ProseTrait2014 } from "../src/format/srd51-origin-schema.ts";

export interface Srd51BackgroundProse {
  blocks: ProseBlock2014[];
  facts: BackgroundFacts2014;
  feature: ProseTrait2014;
  characteristics: ProseBlock2014[];
}

export interface Srd51InvocationProse {
  prerequisiteText?: string;
  blocks: ProseBlock2014[];
}

export const SRD51_ACOLYTE_PROSE: Srd51BackgroundProse = {
  blocks: [
    "You have spent your life in the service of a temple to a specific god or pantheon of gods. You act as an intermediary between the realm of the holy and the mortal world, performing sacred rites and offering sacrifices in order to conduct worshipers into the presence of the divine. You are not necessarily a [[classes:cleric|cleric]]—performing sacred rites is not the same thing as channeling divine power.",
    'Choose a god, a pantheon of gods, or some other quasi-divine being from among those listed in "Fantasy-Historical Pantheons" or those specified by your GM, and work with your GM to detail the nature of your religious service. Were you a lesser functionary in a temple, raised from childhood to assist the priests in the sacred rites? Or were you a high priest who suddenly experienced a call to serve your god in a different way? Perhaps you were the leader of a small cult outside of any established temple structure, or even an occult group that served a fiendish master that you now deny.',
  ],
  facts: {
    skills: "Insight, Religion",
    languages: "Two of your choice",
    equipment:
      "A [[gear:holy-symbol|holy symbol]] (a gift to you when you entered the priesthood), a [[gear:prayer-book|prayer book]] or [[gear:prayer-wheel|prayer wheel]], 5 sticks of [[gear:incense|incense]], [[gear:vestements|vestments]], a set of [[gear:clothes-common|common clothes]], and a [[gear:pouch|pouch]] containing 15 gp",
  },
  feature: {
    name: "Shelter of the Faithful",
    text: [
      "As an acolyte, you command the respect of those who share your faith, and you can perform the religious ceremonies of your deity. You and your adventuring companions can expect to receive free healing and care at a temple, shrine, or other established presence of your faith, though you must provide any material components needed for spells. Those who share your religion will support you (but only you) at a modest lifestyle.",
      "You might also have ties to a specific temple dedicated to your chosen deity or pantheon, and you have a residence there. This could be the temple where you used to serve, if you remain on good terms with it, or a temple where you have found a new home. While near your temple, you can call upon the priests for assistance, provided the assistance you ask for is not hazardous and you remain in good standing with your temple.",
    ],
  },
  characteristics: [
    "Acolytes are shaped by their experience in temples or other religious communities. Their study of the history and tenets of their faith and their relationships to temples, shrines, or hierarchies affect their mannerisms and ideals. Their flaws might be some hidden hypocrisy or heretical idea, or an ideal or bond taken to an extreme.",
    {
      table: {
        columns: ["d8", "Personality Trait"],
        rows: [
          ["1", "I idolize a particular hero of my faith, and constantly refer to that person’s deeds and example."],
          ["2", "I can find common ground between the fiercest enemies, empathizing with them and always working toward peace."],
          ["3", "I see omens in every event and action. The gods try to speak to us, we just need to listen"],
          ["4", "Nothing can shake my optimistic attitude."],
          ["5", "I quote (or misquote) sacred texts and proverbs in almost every situation."],
          ["6", "I am tolerant (or intolerant) of other faiths and respect (or condemn) the worship of other gods."],
          ["7", "I’ve enjoyed fine food, drink, and high society among my temple’s elite. Rough living grates on me."],
          ["8", "I’ve spent so long in the temple that I have little practical experience dealing with people in the outside world."],
        ],
      },
    },
    {
      table: {
        columns: ["d6", "Ideal"],
        rows: [
          ["1", "Tradition. The ancient traditions of worship and sacrifice must be preserved and upheld. (Lawful)"],
          ["2", "Charity. I always try to help those in need, no matter what the personal cost. (Good)"],
          ["3", "Change. We must help bring about the changes the gods are constantly working in the world. (Chaotic)"],
          ["4", "Power. I hope to one day rise to the top of my faith’s religious hierarchy. (Lawful)"],
          ["5", "Faith. I trust that my deity will guide my actions. I have faith that if I work hard, things will go well. (Lawful)"],
          ["6", "Aspiration. I seek to prove myself worthy of my god’s favor by matching my actions against his or her teachings. (Any)"],
        ],
      },
    },
    {
      table: {
        columns: ["d6", "Bond"],
        rows: [
          ["1", "I would die to recover an ancient relic of my faith that was lost long ago."],
          ["2", "I will someday get revenge on the corrupt temple hierarchy who branded me a heretic."],
          ["3", "I owe my life to the priest who took me in when my parents died."],
          ["4", "Everything I do is for the common people."],
          ["5", "I will do anything to protect the temple where I served."],
          ["6", "I seek to preserve a sacred text that my enemies consider heretical and seek to destroy."],
        ],
      },
    },
    {
      table: {
        columns: ["d6", "Flaw"],
        rows: [
          ["1", "I judge others harshly, and myself even more severely."],
          ["2", "I put too much trust in those who wield power within my temple’s hierarchy."],
          ["3", "My piety sometimes leads me to blindly trust those that profess faith in my god."],
          ["4", "I am inflexible in my thinking."],
          ["5", "I am suspicious of strangers and expect the worst of them."],
          ["6", "Once I pick a goal, I become obsessed with it to the detriment of everything else in my life."],
        ],
      },
    },
  ],
};

export const SRD51_GRAPPLER_PROSE: { prerequisiteText: string; blocks: ProseBlock2014[] } = {
  prerequisiteText: "Strength 13 or higher",
  blocks: [
    "You’ve developed the skills necessary to hold your own in close-quarters grappling. You gain the following benefits:",
    {
      list: [
        "You have advantage on attack rolls against a creature you are grappling.",
        "You can use your action to try to pin a creature grappled by you. To do so, make another grapple check. If you succeed, you and the creature are both restrained until the grapple ends.",
      ],
    },
  ],
};

export const SRD51_INVOCATION_PROSE: Readonly<Record<string, Srd51InvocationProse>> = {
  "agonizing-blast": {
    prerequisiteText: "_[[spells:eldritch-blast|eldritch blast]]_ cantrip",
    blocks: ["When you cast _[[spells:eldritch-blast|eldritch blast]]_, add your Charisma modifier to the damage it deals on a hit."],
  },
  "armor-of-shadows": {
    blocks: ["You can cast _[[spells:mage-armor|mage armor]]_ on yourself at will, without expending a spell slot or material components."],
  },
  "ascendant-step": {
    prerequisiteText: "9th level",
    blocks: ["You can cast _[[spells:levitate|levitate]]_ on yourself at will, without expending a spell slot or material components."],
  },
  "beast-speech": {
    blocks: ["You can cast _[[spells:speak-with-animals|speak with animals]]_ at will, without expending a spell slot."],
  },
  "beguiling-influence": {
    blocks: ["You gain proficiency in the Deception and Persuasion skills."],
  },
  "bewitching-whispers": {
    prerequisiteText: "7th level",
    blocks: ["You can cast _[[spells:compulsion|compulsion]]_ once using a warlock spell slot. You can’t do so again until you finish a long rest."],
  },
  "book-of-ancient-secrets": {
    prerequisiteText: "[[boons:pact-of-the-tome|Pact of the Tome]] feature",
    blocks: [
      "You can now inscribe magical rituals in your Book of Shadows. Choose two 1st-level spells that have the ritual tag from any class’s spell list (the two needn’t be from the same list). The spells appear in the book and don’t count against the number of spells you know. With your Book of Shadows in hand, you can cast the chosen spells as rituals. You can’t cast the spells except as rituals, unless you’ve learned them by some other means. You can also cast a warlock spell you know as a ritual if it has the ritual tag.",
      "On your adventures, you can add other ritual spells to your Book of Shadows. When you find such a spell, you can add it to the book if the spell’s level is equal to or less than half your warlock level (rounded up) and if you can spare the time to transcribe the spell. For each level of the spell, the transcription process takes 2 hours and costs 50 gp for the rare inks needed to inscribe it.",
    ],
  },
  "chains-of-carceri": {
    prerequisiteText: "15th level, [[boons:pact-of-the-chain|Pact of the Chain]] feature",
    blocks: [
      "You can cast _[[spells:hold-monster|hold monster]]_ at will—targeting a celestial, fiend, or elemental—without expending a spell slot or material components. You must finish a long rest before you can use this invocation on the same creature again.",
    ],
  },
  "devils-sight": {
    blocks: ["You can see normally in darkness, both magical and nonmagical, to a distance of 120 feet."],
  },
  "dreadful-word": {
    prerequisiteText: "7th level",
    blocks: ["You can cast _[[spells:confusion|confusion]]_ once using a warlock spell slot. You can’t do so again until you finish a long rest."],
  },
  "eldritch-sight": {
    blocks: ["You can cast _[[spells:detect-magic|detect magic]]_ at will, without expending a spell slot."],
  },
  "eldritch-spear": {
    prerequisiteText: "_[[spells:eldritch-blast|eldritch blast]]_ cantrip",
    blocks: ["When you cast _[[spells:eldritch-blast|eldritch blast]]_, its range is 300 feet."],
  },
  "eyes-of-the-rune-keeper": {
    blocks: ["You can read all writing."],
  },
  "fiendish-vigor": {
    blocks: [
      "You can cast _[[spells:false-life|false life]]_ on yourself at will as a 1st-level spell, without expending a spell slot or material components.",
    ],
  },
  "gaze-of-two-minds": {
    blocks: [
      "You can use your action to touch a willing humanoid and perceive through its senses until the end of your next turn. As long as the creature is on the same plane of existence as you, you can use your action on subsequent turns to maintain this connection, extending the duration until the end of your next turn. While perceiving through the other creature’s senses, you benefit from any special senses possessed by that creature, and you are blinded and deafened to your own surroundings.",
    ],
  },
  lifedrinker: {
    prerequisiteText: "12th level, [[boons:pact-of-the-blade|Pact of the Blade]] feature",
    blocks: ["When you hit a creature with your pact weapon, the creature takes extra necrotic damage equal to your Charisma modifier (minimum 1)."],
  },
  "mask-of-many-faces": {
    blocks: ["You can cast _[[spells:disguise-self|disguise self]]_ at will, without expending a spell slot."],
  },
  "master-of-myriad-forms": {
    prerequisiteText: "15th level",
    blocks: ["You can cast _[[spells:alter-self|alter self]]_ at will, without expending a spell slot."],
  },
  "minions-of-chaos": {
    prerequisiteText: "9th level",
    blocks: [
      "You can cast _[[spells:conjure-elemental|conjure elemental]]_ once using a warlock spell slot. You can’t do so again until you finish a long rest.",
    ],
  },
  "mire-the-mind": {
    prerequisiteText: "5th level",
    blocks: ["You can cast _[[spells:slow|slow]]_ once using a warlock spell slot. You can’t do so again until you finish a long rest."],
  },
  "misty-visions": {
    blocks: ["You can cast _[[spells:silent-image|silent image]]_ at will, without expending a spell slot or material components."],
  },
  "one-with-shadows": {
    prerequisiteText: "5th level",
    blocks: ["When you are in an area of dim light or darkness, you can use your action to become invisible until you move or take an action or a reaction."],
  },
  "otherworldly-leap": {
    prerequisiteText: "9th level",
    blocks: ["You can cast _[[spells:jump|jump]]_ on yourself at will, without expending a spell slot or material components."],
  },
  "repelling-blast": {
    prerequisiteText: "_[[spells:eldritch-blast|eldritch blast]]_ cantrip",
    blocks: [
      "When you hit a creature with _[[spells:eldritch-blast|eldritch blast]]_, you can push the creature up to 10 feet away from you in a straight line.",
    ],
  },
  "sculptor-of-flesh": {
    prerequisiteText: "7th level",
    blocks: ["You can cast _[[spells:polymorph|polymorph]]_ once using a warlock spell slot. You can’t do so again until you finish a long rest."],
  },
  "sign-of-ill-omen": {
    prerequisiteText: "5th level",
    blocks: ["You can cast _[[spells:bestow-curse|bestow curse]]_ once using a warlock spell slot. You can’t do so again until you finish a long rest."],
  },
  "thief-of-five-fates": {
    blocks: ["You can cast _[[spells:bane|bane]]_ once using a warlock spell slot. You can’t do so again until you finish a long rest."],
  },
  "thirsting-blade": {
    prerequisiteText: "5th level, [[boons:pact-of-the-blade|Pact of the Blade]] feature",
    blocks: ["You can attack with your pact weapon twice, instead of once, whenever you take the Attack action on your turn."],
  },
  "visions-of-distant-realms": {
    prerequisiteText: "15th level",
    blocks: ["You can cast _[[spells:arcane-eye|arcane eye]]_ at will, without expending a spell slot."],
  },
  "voice-of-the-chain-master": {
    prerequisiteText: "[[boons:pact-of-the-chain|Pact of the Chain]] feature",
    blocks: [
      "You can communicate telepathically with your familiar and perceive through your familiar’s senses as long as you are on the same plane of existence. Additionally, while perceiving through your familiar’s senses, you can also speak through your familiar in your own voice, even if your familiar is normally incapable of speech.",
    ],
  },
  "whispers-of-the-grave": {
    prerequisiteText: "9th level",
    blocks: ["You can cast _[[spells:speak-with-dead|speak with dead]]_ at will, without expending a spell slot."],
  },
  "witch-sight": {
    prerequisiteText: "15th level",
    blocks: [
      "You can see the true form of any shapechanger or creature concealed by illusion or transmutation magic while the creature is within 30 feet of you and within line of sight.",
    ],
  },
};

export const SRD51_BOON_PROSE: Readonly<Record<string, ProseBlock2014[]>> = {
  "pact-of-the-chain": [
    "You learn the _[[spells:find-familiar|find familiar]]_ spell and can cast it as a ritual. The spell doesn’t count against your number of spells known.",
    "When you cast the spell, you can choose one of the normal forms for your familiar or one of the following special forms: imp, pseudodragon, quasit, or sprite.",
    "Additionally, when you take the Attack action, you can forgo one of your own attacks to allow your familiar to make one attack of its own with its reaction.",
  ],
  "pact-of-the-blade": [
    "You can use your action to create a pact weapon in your empty hand. You can choose the form that this melee weapon takes each time you create it. You are proficient with it while you wield it. This weapon counts as magical for the purpose of overcoming resistance and immunity to nonmagical attacks and damage.",
    "Your pact weapon disappears if it is more than 5 feet away from you for 1 minute or more. It also disappears if you use this feature again, if you dismiss the weapon (no action required), or if you die.",
    "You can transform one magic weapon into your pact weapon by performing a special ritual while you hold the weapon. You perform the ritual over the course of 1 hour, which can be done during a short rest. You can then dismiss the weapon, shunting it into an extradimensional space, and it appears whenever you create your pact weapon thereafter. You can’t affect an artifact or a sentient weapon in this way. The weapon ceases being your pact weapon if you die, if you perform the 1-hour ritual on a different weapon, or if you use a 1-hour ritual to break your bond to it. The weapon appears at your feet if it is in the extradimensional space when the bond breaks.",
  ],
  "pact-of-the-tome": [
    "Your patron gives you a grimoire called a Book of Shadows. When you gain this feature, choose three cantrips from any class’s spell list (the three needn’t be from the same list). While the book is on your person, you can cast those cantrips at will. They don’t count against your number of cantrips known. If they don’t appear on the warlock spell list, they are nonetheless warlock spells for you.",
    "If you lose your Book of Shadows, you can perform a 1-hour ceremony to receive a replacement from your patron. This ceremony can be performed during a short or long rest, and it destroys the previous book. The book turns to ash when you die.",
  ],
};
