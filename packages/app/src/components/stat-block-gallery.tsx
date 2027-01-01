// The section "Stat block" of the gallery at /dev/ui (ORC-655): the stat block of a creature in each of its places, and
// a homebrew creature with missing parts. The page of the gallery is routes/gallery-page.tsx.
import { AlertNote, Button } from "@orc-alchemy/ui";
import { Examples, type GallerySection } from "@orc-alchemy/ui/gallery";
import type { ComponentProps } from "react";
import type { MonsterRecord2014 } from "../engine/engine-2014.ts";
import type { Creature } from "../engine/monsters.ts";
import { kindLine } from "../engine/stat-block.ts";
import { Framed } from "../items/item-view-gallery.tsx";
import { useMonsters } from "../state/use-monsters.ts";
import { StatBlock } from "./StatBlock.tsx";

/** An invented homebrew beast as the converter of a pack gives it: no Armor Class, no Hit Dice, no Charisma, no senses and no challenge rating. */
export const LANTERN_MOTH: MonsterRecord2014 = {
  key: "lantern-moth",
  name: "Lantern Moth",
  size: "small",
  type: "beast",
  alignment: "",
  armorClass: 10,
  hitPoints: { mean: 9, dieCount: 1, die: 8 },
  speed: "10 ft., fly 40 ft.",
  abilities: { str: 6, dex: 15, con: 10, int: 2, wis: 13, cha: 10 },
  challenge: 0,
  traits: [{ name: "Glow", description: "The moth sheds dim light in a 10-foot radius. It can stop or start the light on its turn." }],
  description: "Travelers in the marsh follow its light, and few of them find the road again.",
  absent: ["armorClass", "hitDice", "cha", "challenge"],
};

const STATES: { label: string; creature: string | MonsterRecord2014; place?: ComponentProps<typeof StatBlock>["place"] }[] = [
  { label: "In the popup of the forms", creature: "wolf" },
  { label: "In the tab of a form", creature: "wolf", place: "tab" },
  { label: "In the Compendium: the legendary actions", creature: "adult-red-dragon", place: "compendium" },
  { label: "Homebrew with missing parts", creature: LANTERN_MOTH },
];

function States({ creatures }: { creatures: readonly Creature[] }) {
  return (
    <Examples>
      {STATES.map(({ label, creature, place }) => {
        const monster = typeof creature === "string" ? creatures.find(({ record }) => record.key === creature)?.record : creature;
        return (
          monster && (
            <Framed key={label} label={label} name={monster.name}>
              <p className="mb-3 italic">{kindLine(monster)}</p>
              <StatBlock monster={monster} place={place} />
            </Framed>
          )
        );
      })}
    </Examples>
  );
}

function StatBlocks() {
  const { creatures, problem, retry } = useMonsters();
  return (
    <>
      {problem !== null && (
        <AlertNote tone="failed">
          {problem}{" "}
          <Button variant="link" onClick={retry}>
            Try again
          </Button>
        </AlertNote>
      )}
      {creatures === undefined ? problem === null && <p role="status">Loading creatures…</p> : <States creatures={creatures} />}
    </>
  );
}

export const STAT_BLOCK_SECTION: GallerySection = { id: "stat-block", title: "Stat block", shows: [], Body: StatBlocks };
