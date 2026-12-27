// Offline SRD 5.1 (2014) Eldritch Invocations and Pact Boons builder for
// packages/engine/content/srd51.json (ORC-541).

import type { BoonRecord2014, ClassSpellGrant2014, InvocationPrereq2014, InvocationRecord2014 } from "../src/format/srd51-origin-schema.ts";
import { INVOCATION_FACTS } from "./srd51-feature-facts.ts";
import { SRD51_BOON_PROSE, SRD51_INVOCATION_PROSE } from "./srd51-origins-prose-2.ts";

function atWillGrant(spell: string, castNote: string, level?: number): ClassSpellGrant2014 {
  return { spell, ...(level !== undefined ? { level } : {}), atWill: true, usesPactSlot: false, castNote };
}

function pactSlotGrant(spell: string): ClassSpellGrant2014 {
  return {
    spell,
    usesPactSlot: true,
    uses: { amount: 1, recharge: "long-rest" },
    castNote: "Once per long rest using a warlock spell slot",
  };
}

function invocation(
  key: string,
  name: string,
  extra: Partial<Omit<InvocationRecord2014, "key" | "name" | "blocks" | "prerequisiteText">> & { prerequisites?: InvocationPrereq2014 } = {},
): InvocationRecord2014 {
  const prose = SRD51_INVOCATION_PROSE[key];
  if (!prose) throw new Error(`Missing SRD 5.1 prose for invocation "${key}"`);
  return {
    key,
    name,
    ...(prose.prerequisiteText ? { prerequisiteText: prose.prerequisiteText } : {}),
    blocks: prose.blocks,
    ...(INVOCATION_FACTS[key] ? { facts: INVOCATION_FACTS[key] } : {}),
    ...extra,
  };
}

export function buildSrd51Invocations(): InvocationRecord2014[] {
  return [
    invocation("agonizing-blast", "Agonizing Blast", {
      prerequisites: { cantrip: "eldritch-blast" },
      cantripDamageBonuses: [{ spell: "eldritch-blast", ability: "cha", source: "Agonizing Blast" }],
    }),
    invocation("armor-of-shadows", "Armor of Shadows", {
      spellGrants: [atWillGrant("mage-armor", "On yourself at will, without expending a spell slot or material components")],
    }),
    invocation("ascendant-step", "Ascendant Step", {
      prerequisites: { minWarlockLevel: 9 },
      spellGrants: [atWillGrant("levitate", "On yourself at will, without expending a spell slot or material components")],
    }),
    invocation("beast-speech", "Beast Speech", {
      spellGrants: [atWillGrant("speak-with-animals", "At will, without expending a spell slot")],
    }),
    invocation("beguiling-influence", "Beguiling Influence", {
      skillProficiencies: ["deception", "persuasion"],
    }),
    invocation("bewitching-whispers", "Bewitching Whispers", {
      prerequisites: { minWarlockLevel: 7 },
      spellGrants: [pactSlotGrant("compulsion")],
    }),
    invocation("book-of-ancient-secrets", "Book of Ancient Secrets", {
      prerequisites: { pactBoon: "pact-of-the-tome" },
      choices: [
        {
          selectionKey: "book-of-ancient-secrets-rituals",
          name: "Book of Ancient Secrets Rituals",
          level: 3,
          min: 2,
          max: 2,
          multiselect: true,
          tags: ["spells"],
          optionPool: { kind: "spells", exactLevel: 1, anyClass: true, ritualOnly: true },
        },
      ],
    }),
    invocation("chains-of-carceri", "Chains of Carceri", {
      prerequisites: { minWarlockLevel: 15, pactBoon: "pact-of-the-chain" },
      spellGrants: [
        atWillGrant(
          "hold-monster",
          "At will targeting a celestial, fiend, or elemental (once per long rest per creature), without expending a spell slot or material components",
        ),
      ],
    }),
    invocation("devils-sight", "Devil's Sight", { darkvision: 120 }),
    invocation("dreadful-word", "Dreadful Word", {
      prerequisites: { minWarlockLevel: 7 },
      spellGrants: [pactSlotGrant("confusion")],
    }),
    invocation("eldritch-sight", "Eldritch Sight", {
      spellGrants: [atWillGrant("detect-magic", "At will, without expending a spell slot")],
    }),
    invocation("eldritch-spear", "Eldritch Spear", {
      prerequisites: { cantrip: "eldritch-blast" },
    }),
    invocation("eyes-of-the-rune-keeper", "Eyes of the Rune Keeper"),
    invocation("fiendish-vigor", "Fiendish Vigor", {
      spellGrants: [atWillGrant("false-life", "On yourself at will as a 1st-level spell, without expending a spell slot or material components", 1)],
    }),
    invocation("gaze-of-two-minds", "Gaze of Two Minds", { section: "action" }),
    invocation("lifedrinker", "Lifedrinker", {
      prerequisites: { minWarlockLevel: 12, pactBoon: "pact-of-the-blade" },
    }),
    invocation("mask-of-many-faces", "Mask of Many Faces", {
      spellGrants: [atWillGrant("disguise-self", "At will, without expending a spell slot")],
    }),
    invocation("master-of-myriad-forms", "Master of Myriad Forms", {
      prerequisites: { minWarlockLevel: 15 },
      spellGrants: [atWillGrant("alter-self", "At will, without expending a spell slot")],
    }),
    invocation("minions-of-chaos", "Minions of Chaos", {
      prerequisites: { minWarlockLevel: 9 },
      spellGrants: [pactSlotGrant("conjure-elemental")],
    }),
    invocation("mire-the-mind", "Mire the Mind", {
      prerequisites: { minWarlockLevel: 5 },
      spellGrants: [pactSlotGrant("slow")],
    }),
    invocation("misty-visions", "Misty Visions", {
      spellGrants: [atWillGrant("silent-image", "At will, without expending a spell slot or material components")],
    }),
    invocation("one-with-shadows", "One with Shadows", {
      prerequisites: { minWarlockLevel: 5 },
      section: "action",
    }),
    invocation("otherworldly-leap", "Otherworldly Leap", {
      prerequisites: { minWarlockLevel: 9 },
      spellGrants: [atWillGrant("jump", "On yourself at will, without expending a spell slot or material components")],
    }),
    invocation("repelling-blast", "Repelling Blast", {
      prerequisites: { cantrip: "eldritch-blast" },
    }),
    invocation("sculptor-of-flesh", "Sculptor of Flesh", {
      prerequisites: { minWarlockLevel: 7 },
      spellGrants: [pactSlotGrant("polymorph")],
    }),
    invocation("sign-of-ill-omen", "Sign of Ill Omen", {
      prerequisites: { minWarlockLevel: 5 },
      spellGrants: [pactSlotGrant("bestow-curse")],
    }),
    invocation("thief-of-five-fates", "Thief of Five Fates", {
      spellGrants: [pactSlotGrant("bane")],
    }),
    invocation("thirsting-blade", "Thirsting Blade", {
      prerequisites: { minWarlockLevel: 5, pactBoon: "pact-of-the-blade" },
      attacksPerAction: 2,
    }),
    invocation("visions-of-distant-realms", "Visions of Distant Realms", {
      prerequisites: { minWarlockLevel: 15 },
      spellGrants: [atWillGrant("arcane-eye", "At will, without expending a spell slot")],
    }),
    invocation("voice-of-the-chain-master", "Voice of the Chain Master", {
      prerequisites: { pactBoon: "pact-of-the-chain" },
    }),
    invocation("whispers-of-the-grave", "Whispers of the Grave", {
      prerequisites: { minWarlockLevel: 9 },
      spellGrants: [atWillGrant("speak-with-dead", "At will, without expending a spell slot")],
    }),
    invocation("witch-sight", "Witch Sight", {
      prerequisites: { minWarlockLevel: 15 },
    }),
  ];
}

export function buildSrd51Boons(): BoonRecord2014[] {
  return [
    {
      key: "pact-of-the-chain",
      name: "Pact of the Chain",
      blocks: SRD51_BOON_PROSE["pact-of-the-chain"],
      spellGrants: [
        {
          spell: "find-familiar",
          level: 1,
          ritualOnly: true,
          castNote: "Ritual; doesn’t count against spells known",
        },
      ],
    },
    {
      key: "pact-of-the-blade",
      name: "Pact of the Blade",
      section: "action",
      blocks: SRD51_BOON_PROSE["pact-of-the-blade"],
    },
    {
      key: "pact-of-the-tome",
      name: "Pact of the Tome",
      blocks: SRD51_BOON_PROSE["pact-of-the-tome"],
      choices: [
        {
          selectionKey: "book-of-shadows-cantrips",
          name: "Book of Shadows Cantrips",
          level: 3,
          min: 3,
          max: 3,
          multiselect: true,
          tags: ["spells"],
          optionPool: { kind: "spells", cantripsOnly: true, anyClass: true },
        },
      ],
    },
  ];
}
