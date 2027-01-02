// The pack of the option text tests (ORC-604): a fighter subclass with features and a choice of its own, the choice with
// the texts of its options, and a pact boon.
import type { Homebrew } from "./engine-2014.ts";
import { toEdn } from "./test-edn.ts";

export const RUNE_PACK = "Rune Pack";

const RUNES = {
  "~:orcpub.dnd.e5/subclasses": {
    "~:rune-path": {
      "~:key": "~:rune-path",
      "~:name": "Rune Path",
      "~:class": "~:fighter",
      "~:option-pack": RUNE_PACK,
      "~:help": "You learn the runes of the giants.",
      "~:traits": [
        { "~:name": "Rune Ward", "~:level": 7, "~:description": "A rune guards you." },
        { "~:name": "Rune Lore", "~:level": 3, "~:description": "You read each rune." },
      ],
      "~:level-selections": [{ "~:type": "~:rune-gift", "~:level": 3, "~:num": 1 }],
    },
  },
  "~:orcpub.dnd.e5/selections": {
    "~:rune-gift": {
      "~:key": "~:rune-gift",
      "~:name": "Rune Gift",
      "~:option-pack": RUNE_PACK,
      // Archery is also an SRD option of the fighter: the pack gives no text for it.
      "~:options": [{ "~:name": "Fire Rune", "~:description": "Your weapon burns." }, { "~:name": "Archery" }],
    },
  },
  "~:orcpub.dnd.e5/boons": {
    "~:pact-of-the-rune": { "~:key": "~:pact-of-the-rune", "~:name": "Pact of the Rune", "~:option-pack": RUNE_PACK, "~:description": "You get a rune." },
  },
};

export const RUNE_PACKS = { [RUNE_PACK]: RUNES } as unknown as Homebrew;

/** The pack as the text of an .orcbrew file. */
export const runeOrcbrew = () => toEdn(RUNES);

/** The record of a homebrew subclass that gives a fighter or a rogue spells, as a wizard of a third of its levels. */
export const casterSubclass = (key: string, name: string, classKey: "fighter" | "rogue", pack: string) => ({
  "~:key": `~:${key}`,
  "~:name": name,
  "~:option-pack": pack,
  "~:class": `~:${classKey}`,
  "~:spellcasting": { "~:level-factor": 3 },
});
