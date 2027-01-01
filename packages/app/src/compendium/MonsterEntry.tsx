// The parts of a monster entry, and the link of the part "Forms" (ORC-87, docs/design/compendium.md "The monsters").

import { useMemo } from "react";
import { Link } from "react-router";
import { StatBlock } from "../components/StatBlock.tsx";
import { engine2014 } from "../engine/engine-2014.ts";
import { packMonster } from "../engine/monsters.ts";
import { kindLine } from "../engine/stat-block.ts";
import { type CompendiumIndex, type CompendiumItem, isPack } from "./index.ts";
import type { FormsAddress } from "./monster-list.ts";

/** The stat block of a monster of the index: the record of the SRD, or the record that the engine makes of a pack monster. */
function recordOf({ source, key, packKey = key, record }: CompendiumItem) {
  return isPack(source) && record ? packMonster(source.pack, packKey, key, record) : engine2014().getRecord("monsters", key);
}

/** The line with the size, the type and the alignment, and the stat block. The spells in the text of an SRD monster are links. */
export function MonsterParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const monster = useMemo(() => recordOf(item), [item]);
  if (monster === undefined) return null;
  const kind = kindLine(monster);
  const { traits, actions, reactions, legendaryActions, description } = monster;
  const noText = !(traits?.length || actions?.length || reactions?.length || legendaryActions || description);
  return (
    <div className="max-w-[44rem]">
      {kind && <p className="mb-3 italic">{kind}</p>}
      <StatBlock monster={monster} place="compendium" index={item.source === "SRD" ? index : undefined} />
      {noText && <p className="mt-3">The pack gives no text for this monster.</p>}
    </div>
  );
}

/** The link of the part "Forms" to the monsters that a feature or a spell gives as forms. */
export const FormsLink = ({ text, to }: FormsAddress) => (
  <p>
    <Link to={to} className="underline">
      {text}
    </Link>
  </p>
);
