// The marked links on the spells in the texts of the monsters (ORC-87, docs/design/compendium.md "The monsters").
import { expect, test } from "vitest";
import { linkSpells } from "../../scripts/srd51-monster-links.ts";
import { listRecords, loadMonsters } from "../facade.ts";
import type { MonsterRecord2014 } from "../format/srd51-monster-schema.ts";

const texts = ({ traits = [], actions = [], legendaryActions }: MonsterRecord2014) =>
  [...traits, ...actions, ...(legendaryActions?.actions ?? [])].map(({ description }) => description).join("\n");

test("36 monsters of the SRD cast spells, and each has marked links on its spells", async () => {
  await loadMonsters("2014");
  const monsters = listRecords("monsters", { rules: "2014" }).map(({ record }) => record as MonsterRecord2014);
  const marked = monsters.filter((monster) => texts(monster).includes("[[spells:")).map(({ key }) => key);
  const casters = monsters.filter(({ traits = [] }) => traits.some(({ name }) => /^(Innate )?Spellcasting/.test(name))).map(({ key }) => key);
  expect(marked).toHaveLength(36);
  expect(marked).toEqual(casters);
  expect(texts(monsters.find(({ key }) => key === "mage")!)).toContain(
    "3rd level (3 slots): [[spells:counterspell|counterspell]], [[spells:fireball|fireball]]",
  );
});

test("the import stops when a monster of the hand list does not have its spell", () => {
  expect(() => linkSpells([], [{ key: "scrying", name: "Scrying" }])).toThrow('"Shielded Mind" of couatl does not have the spell scrying');
});
