// The link "Open in the Compendium" under the stat block of a creature, in the popup of the forms and in the tab of a form
// (ORC-87, docs/design/wild-shape.md "The panel of a form" and "The tab of the form").
import { Link } from "react-router";
import { entryPath } from "../compendium/list.ts";

/** `packId` is the stored name of the pack of the creature; without it, the creature is of the SRD. */
export const CreatureLink = ({ creatureKey, packId }: { creatureKey: string; packId: string | undefined }) => (
  <p className="border-t border-rule pt-3 font-sans text-[13.5px]">
    <Link
      to={entryPath({ type: "monsters", source: packId === undefined ? "SRD" : { pack: packId }, key: creatureKey })}
      className="underline underline-offset-2 max-[719px]:inline-block max-[719px]:py-2.5"
    >
      Open in the Compendium
    </Link>
  </p>
);
